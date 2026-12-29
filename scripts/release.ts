import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";

import { readChangesets } from "@changesets/read";
import { getPackages } from "@manypkg/get-packages";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { parse, type SemVer } from "semver";

// Every package has one release channel, so the plan is refused for a prerelease or for another tag
// than `latest`, which `changeset pre enter` would bring back.
const readPlan = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      version: Schema.Literal(1),
      plan: Schema.Array(
        Schema.Array(
          Schema.Struct({
            kind: Schema.Literal("publish"),
            name: Schema.String,
            version: Schema.String.check(Schema.isPattern(/^\d+\.\d+\.\d+$/)),
            access: Schema.Literal("public"),
            tag: Schema.Literal("latest"),
          }),
        ),
      ),
    }),
  ),
  { onExcessProperty: "error" },
);

// What a push to main has the release workflow do. Pending changesets go into the version pull
// request and nothing is published until it is merged. `json` is the plan `changeset publish-plan`
// writes: the public packages whose version is not in the registry. It is read whatever the count:
// in prerelease mode the notes of a merged version pull request stay in .changeset/pre and are
// counted here, while changesets/action leaves them out.
export function releaseSteps(changesets: number, json: string) {
  const { plan } = readPlan(json);

  return {
    changesets: changesets > 0,
    publish: changesets === 0 && plan.some((group) => group.length > 0),
  };
}

const compareIdentifier = (a: string | number, b: string | number): number => {
  if (a === b) return 0;

  const aText = String(a);
  const bText = String(b);
  const aNum = /^\d+$/.test(aText);
  const bNum = /^\d+$/.test(bText);

  if (aNum && bNum) {
    const aBig = BigInt(aText);
    const bBig = BigInt(bText);

    return aBig < bBig ? -1 : aBig > bBig ? 1 : 0;
  }

  if (aNum !== bNum) return aNum ? -1 : 1;

  return aText < bText ? -1 : 1;
};

// `semver` compares prerelease identifiers through `Number`, which loses precision past
// `Number.MAX_SAFE_INTEGER`. Comparing parsed prerelease fields with `BigInt` keeps SemVer 11
// exact for large numeric identifiers too.
const isLower = (left: SemVer, right: SemVer): boolean => {
  const main = left.compareMain(right);

  if (main !== 0) return main < 0;

  if (left.prerelease.length === 0) return false;

  if (right.prerelease.length === 0) return true;

  const length = Math.max(left.prerelease.length, right.prerelease.length);

  for (let i = 0; i < length; i++) {
    const a = left.prerelease[i];
    const b = right.prerelease[i];

    if (a === undefined || b === undefined) return a === undefined;

    const order = compareIdentifier(a, b);

    if (order !== 0) return order < 0;
  }

  return false;
};

// The tags that a release has passed: those that point below `latest`, in semver's order. A publish
// moves only the tag it publishes under, so an `alpha` stays where it was when a stable version goes
// past it, and `<package>@alpha` then installs a version older than `latest`. A prerelease ahead of
// `latest` keeps its tag.
export function passedTags(tags: Readonly<Record<string, string>>): ReadonlyArray<string> {
  const latest = parse(tags["latest"]);

  if (latest === null) return [];

  return Object.entries(tags).flatMap(([tag, version]) => {
    const parsed = parse(version);

    return parsed !== null && isLower(parsed, latest) ? [tag] : [];
  });
}

const run = promisify(execFile);

// The longest that the whole command may take, in seconds, by one clock. The job's limit also has
// to hold a build and a publish.
export const defaultTimeLimit = 300;

// The longest that one read or one call to npm may take, in seconds. npm sets no limit of its own on
// the request for GitHub's identity token. A removal that hangs ends here with time left for the
// read that says whether the registry took it.
export const defaultCallLimit = 60;

const removeCacheScript =
  'import { rmSync } from "node:fs"; rmSync(process.argv[1], { recursive: true, force: true, maxRetries: 5 });';

// Removes an npm cache directory in a child process that the CLI can kill and unref at the shared
// deadline, so retries or slow removal cannot hold the command open past its limit.
export const defaultCleanCache = (cache: string, signal: AbortSignal): Promise<void> => {
  if (signal.aborted) return Promise.resolve();

  return new Promise<void>((resolve) => {
    const child = spawn(
      process.execPath,
      ["--input-type=module", "-e", removeCacheScript, "--", cache],
      { stdio: "ignore" },
    );

    let settled = false;

    const settle = () => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      resolve();
    };

    const onAbort = () => {
      child.kill();
      child.unref();
      settle();
    };

    child.once("close", settle);
    child.once("error", settle);
    signal.addEventListener("abort", onAbort, { once: true });
  });
};

export interface TagOptions {
  readonly registry: string;
  readonly dryRun: boolean;
  readonly timeLimit: number;
  readonly callLimit: number;
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly cleanCache?: (cache: string, signal: AbortSignal) => Promise<void>;
}

type Options = Required<TagOptions>;

class Unread extends Data.TaggedError("Unread")<{
  readonly status: number | undefined;
  readonly answer: string;
}> {}

// This command requires a valid `latest` to compare versions, so an answer without one is rejected.
const TagList = Schema.StructWithRest(
  Schema.Struct({
    latest: Schema.String.check(
      Schema.makeFilter((version) => parse(version) !== null || "Expected a version"),
    ),
  }),
  [Schema.Record(Schema.String, Schema.String)],
);

// `fetch` gives its reason, such as a refused connection, as the cause of its error.
const messages = (error: Error): string =>
  error.cause instanceof Error ? `${error.message}: ${messages(error.cause)}` : error.message;

// Asks the registry itself for the tags of a package, at the address that it does not cache. What
// npm prints is no ground for a removal: npm answers from its disk where the network fails, and
// hides what looks like a secret in a version. Anyone may read these tags, so the request holds no
// credentials. Each read runs in a scope so an unread response closes its connection right away.
const readTags = Effect.fnUntraced(
  function* ({ registry }: Options, name: string) {
    const client = HttpClient.withScope(yield* HttpClient.HttpClient);

    const response = yield* client.get(
      `${registry.replace(/\/$/, "")}/-/package/${encodeURIComponent(name)}/dist-tags`,
    );

    const { status } = response;

    return status === 200
      ? yield* HttpClientResponse.schemaBodyJson(TagList)(response)
      : yield* new Unread({ status, answer: `The registry answered ${status}.` });
  },
  Effect.scoped,
  Effect.catchTags({
    HttpClientError: ({ reason }) =>
      Effect.fail(new Unread({ status: undefined, answer: messages(reason) })),
    SchemaError: (error) =>
      Effect.fail(
        new Unread({
          status: undefined,
          answer: `Its answer is no list of tags: ${error.message}`,
        }),
      ),
  }),
  (read, { callLimit }) =>
    Effect.timeoutOrElse(read, {
      duration: Duration.seconds(callLimit),
      orElse: () =>
        Effect.fail(
          new Unread({
            status: undefined,
            answer: `The registry did not answer within ${callLimit} seconds.`,
          }),
        ),
    }),
);

const readFailure = Schema.decodeUnknownOption(
  Schema.Struct({
    stdout: Schema.fromJsonString(
      Schema.Struct({ error: Schema.Struct({ code: Schema.String, summary: Schema.String }) }),
    ),
  }),
);

class Unremoved extends Data.TaggedError("Unremoved")<{
  readonly code: string | undefined;
  readonly answer: string;
}> {}

// Has npm remove a tag, since npm is what takes the workflow's identity to the registry.
//
// npm looks the tag up before it removes it, and where that request fails it takes an answer from
// its cache. Each call therefore gets a cache of its own, empty, so that no earlier answer stands
// in for a failed request.
//
// npm would ask the registry that its configuration gives for the package's scope (or for a
// configured default scope on an unscoped package) before the one of --registry, so the scope is
// pinned or cleared too: the initial request goes where the tags were read. npm's
// `make-fetch-happen` client still follows redirects on `DELETE` for 301, 302, 307 and 308
// (rewriting only 303, and `POST` on 301 or 302, to `GET`). --workspaces=false keeps npm from
// taking the configuration of a workspace in a directory above. --fetch-retries=0 disables retries,
// so npm makes each request once: by itself it would repeat one that failed after waits that come
// to more than a minute. The arguments follow `--`, so that npm takes no tag for an option.
const removeTag = (
  { registry, callLimit, cwd, env }: Options,
  name: string,
  tag: string,
  scheduleCleanup: (cache: string) => void,
) => {
  const [, scope] = /^(@[^/]+)\//.exec(name) ?? [];
  const scratchpad = join(cwd, "scratchpad");

  const runNpm = (cache: string) =>
    Effect.tryPromise({
      try: (signal) =>
        run(
          "npm",
          [
            "dist-tag",
            "--json",
            "--fetch-retries=0",
            "--workspaces=false",
            `--cache=${cache}`,
            `--registry=${registry}`,
            ...(scope === undefined ? ["--scope="] : [`--${scope}:registry=${registry}`]),
            "--",
            "rm",
            name,
            tag,
          ],
          { cwd, env, signal },
        ),
      catch: (error) => {
        const failure = Option.getOrUndefined(readFailure(error))?.stdout.error;

        return new Unremoved({
          code: failure?.code,
          answer: failure ? `${failure.code}: ${failure.summary}` : String(error),
        });
      },
    }).pipe(
      Effect.timeoutOrElse({
        duration: Duration.seconds(callLimit),
        orElse: () =>
          Effect.fail(
            new Unremoved({
              code: undefined,
              answer: `npm did not end within ${callLimit} seconds.`,
            }),
          ),
      }),
    );

  // Keep cache creation interruptible so the shared deadline does not wait for filesystem setup,
  // while handing any late-created directory to best-effort cleanup.
  return Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      let created: string | undefined;
      let handedOff = false;
      let abortSignal: AbortSignal | undefined;

      const cleanupLateCache = () => {
        if (created === undefined || handedOff) return;
        handedOff = true;
        scheduleCleanup(created);
      };

      const cache = yield* restore(
        Effect.tryPromise({
          try: async (signal) => {
            abortSignal = signal;
            signal.addEventListener("abort", cleanupLateCache, { once: true });
            await mkdir(scratchpad, { recursive: true });

            if (signal.aborted) throw new Error("Cache directory creation was interrupted.");

            const dir = await mkdtemp(join(scratchpad, "npm-cache-"));
            created = dir;

            if (signal.aborted) {
              cleanupLateCache();
              throw new Error("Cache directory creation was interrupted.");
            }

            return dir;
          },
          catch: (error) => {
            abortSignal?.removeEventListener("abort", cleanupLateCache);

            return new Unremoved({
              code: undefined,
              answer: `Could not create npm's cache directory: ${
                error instanceof Error ? messages(error) : String(error)
              }`,
            });
          },
        }),
      );

      handedOff = true;
      abortSignal?.removeEventListener("abort", cleanupLateCache);

      // Start best-effort cleanup without waiting here, so slow removal cannot push a received
      // npm error past `callLimit` or the command's deadline.
      return yield* restore(runNpm(cache)).pipe(
        Effect.ensuring(Effect.sync(() => scheduleCleanup(cache))),
      );
    }),
  );
};

// Waits for started cache removals only until the shared deadline; when the enclosing scope closes
// right afterward, `Effect.abortSignal` aborts so the cleanup helper kills and unrefs its child
// process and the CLI exits promptly without holding open handles.
const waitWithinDeadline = Effect.fnUntraced(function* (
  cleanups: ReadonlyArray<Promise<void>>,
  deadline: bigint,
) {
  if (cleanups.length === 0) return;

  const remainingNanos = deadline - (yield* Clock.monotonicTimeNanos);

  if (remainingNanos <= 0n) return;

  const remainingMs = Math.min(Math.ceil(Number(remainingNanos) / 1_000_000), 2_147_483_647);

  yield* Effect.promise(async () => {
    const timerController = new AbortController();

    try {
      await Promise.race([
        Promise.all(cleanups),
        sleep(remainingMs, undefined, { signal: timerController.signal }).catch(() => undefined),
      ]);
    } finally {
      timerController.abort();
    }
  });
});

// The registry's answers for a package it does not know: the first in a scope, the second outside.
// It gives no other sign, so a package that it knows is skipped too where it answers so by mistake.
// Its passed tags then stay until the next release, and the log says that the package was skipped.
const unknown = new Set([401, 404]);

// Every code that npm gives an answer of 401 or 403, which say that the caller may not do this. The
// `www-authenticate` header or the body of a 401 can turn its E401 into EOTP or EAUTHIP. Where the
// registry gives this workflow no token, npm leaves existing credentials untouched; on a runner
// with none, it sends the change unauthenticated and can fail with E401.
const refusals = new Set(["E401", "E403", "EOTP", "EAUTHIP"]);

const howToAllow = (name: string) =>
  `\n  Check that "Allow npm dist-tag" is selected for release.yml under Trusted publishing in the settings of ${name} on npmjs.com.`;

const tagsToLog = (
  dryRun: boolean,
  due: ReadonlyArray<string>,
  tried: ReadonlyMap<string, string | undefined>,
): ReadonlyArray<string> => {
  if (dryRun) return due;

  const [tag] = due;

  return tag === undefined || tried.has(tag) ? [] : [tag];
};

// Removes the passed tags of one package, or prints them alone, and returns what went wrong. Each
// removal follows a read, and the last read shows that no passed tag is left. That read decides
// where a removal failed too: npm can fail after the registry has removed the tag. A refusal ends
// the package at once.
const removePassedTags = Effect.fnUntraced(function* (
  options: Options,
  name: string,
  deadline: bigint,
) {
  // What the last read showed.
  let passed: ReadonlyArray<string> | undefined;

  // What went wrong with each removal that npm was asked for, by tag, until a read shows it gone.
  const tried = new Map<string, string | undefined>();
  const cleanups: Array<Promise<void>> = [];
  const cleanupSignal = yield* Effect.abortSignal;

  const scheduleCleanup = (cache: string) => {
    cleanups.push(
      Promise.resolve()
        .then(() => options.cleanCache(cache, cleanupSignal))
        .catch(() => undefined),
    );
  };

  const withFailures = (problem: string) =>
    [
      problem,
      ...[...tried].flatMap(([tag, failure]) =>
        failure === undefined ? [] : [`  Before that, the removal of ${tag} failed. ${failure}`],
      ),
    ].join("\n");

  const removeEach = Effect.gen(function* () {
    for (;;) {
      const tags = yield* readTags(options, name);

      const due = passedTags(tags);

      passed = due;

      for (const tag of tried.keys()) if (!due.includes(tag)) tried.set(tag, undefined);

      yield* Effect.forEach(tagsToLog(options.dryRun, due, tried), (item) =>
        Console.log(`${name}: remove ${item} ${tags[item]}, latest is ${tags.latest}`),
      );

      const [tag] = due;

      if (options.dryRun || tag === undefined) return undefined;

      const notRemoved = `- ${name}: ${due.join(", ")} not removed.`;

      if (tried.has(tag))
        return `${notRemoved} ${tried.get(tag) ?? "npm took the removal, but the registry still has the tag."}`;

      const failure = yield* removeTag(options, name, tag, scheduleCleanup).pipe(
        Effect.as(undefined),
        Effect.catchTag("Unremoved", Effect.succeed),
      );

      if (failure?.code !== undefined && refusals.has(failure.code))
        return `${notRemoved} ${failure.answer}${howToAllow(name)}`;

      tried.set(tag, failure?.answer);
    }
  });

  const timedOut = () =>
    withFailures(
      `- ${name}: the ${options.timeLimit} seconds of the command ran out ${
        passed === undefined
          ? "before its tags were read."
          : `with ${passed.join(", ")} there at the last read.`
      }`,
    );

  const now = yield* Clock.monotonicTimeNanos;

  const result =
    now >= deadline
      ? timedOut()
      : yield* removeEach.pipe(
          Effect.catchTag("Unread", ({ status, answer }) =>
            passed === undefined && status !== undefined && unknown.has(status)
              ? Effect.as(
                  Console.log(
                    `${name}: skipped, the registry knows no public package of this name`,
                  ),
                  undefined,
                )
              : Effect.succeed(withFailures(`- ${name}: its tags could not be read. ${answer}`)),
          ),
          Effect.timeoutOrElse({
            duration: Duration.nanos(deadline - now),
            orElse: () => Effect.sync(timedOut),
          }),
        );

  yield* waitWithinDeadline(cleanups, deadline);

  return result;
}, Effect.scoped);

class Undiscovered extends Data.TaggedError("Undiscovered")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

// Removes the passed tags of each public package. What fails for one does not hold up the others,
// and the error names each.
//
// No removal is tried again. A passed tag that stays does no more harm than before the run, and the
// same job run again publishes nothing and comes back to it, as does the next release. One
// deadline starts before workspace discovery and bounds it together with every package's work; when
// it runs out, what npm or the registry is then asked is given up.
//
// npm cannot remove a tag on the condition that it still points where it did. One that another
// publisher moves between the read and the removal is removed all the same. Only release.yml
// publishes these packages, one run at a time.
export async function tags(options: TagOptions) {
  const resolved: Options = {
    registry: options.registry,
    dryRun: options.dryRun,
    timeLimit: options.timeLimit,
    callLimit: options.callLimit,
    cwd: resolve(options.cwd ?? process.cwd()),
    env: options.env ?? process.env,
    cleanCache: options.cleanCache ?? defaultCleanCache,
  };

  const answers = await Effect.runPromise(
    Effect.gen(function* () {
      const limit = Duration.seconds(resolved.timeLimit);
      const deadline = (yield* Clock.monotonicTimeNanos) + Duration.toNanosUnsafe(limit);

      const { packages } = yield* Effect.tryPromise({
        try: () => getPackages(resolved.cwd),
        catch: (cause) =>
          new Undiscovered({
            message: cause instanceof Error ? messages(cause) : String(cause),
            cause,
          }),
      }).pipe(
        Effect.timeoutOrElse({
          duration: limit,
          orElse: () =>
            Effect.fail(
              new Undiscovered({
                message: `The ${resolved.timeLimit} seconds of the command ran out while reading workspace packages.`,
              }),
            ),
        }),
      );

      return yield* Effect.forEach(
        packages.filter(({ packageJson }) => !packageJson.private),
        ({ packageJson: { name } }) => removePassedTags(resolved, name, deadline),
        { concurrency: "unbounded" },
      );
    }).pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.provideService(FetchHttpClient.RequestInit, {
        cache: "no-store",
        redirect: "error",
      }),
    ),
  );

  const problems = answers.filter((answer) => answer !== undefined);

  if (problems.length > 0)
    throw new Error(
      [
        "The tags that a release has passed are not all removed:",
        ...problems,
        "When that is put right, run the failed job again.",
      ].join("\n"),
    );
}

// Prints the steps as the lines GITHUB_OUTPUT takes. The CLI's own output goes to stderr.
async function pending() {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/pending-");
  const file = join(dir, "plan.json");

  try {
    execFileSync("changeset", ["publish-plan", "--output", file], { stdio: ["ignore", 2, 2] });
    const changes = await readChangesets(process.cwd());
    const steps = releaseSteps(changes.length, await readFile(file, "utf8"));

    for (const [name, value] of Object.entries(steps))
      process.stdout.write(`${name}=${String(value)}\n`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const readLimit = Schema.decodeUnknownSync(Schema.FiniteFromString.check(Schema.isGreaterThan(0)));

if (import.meta.main) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      registry: { type: "string", default: "https://registry.npmjs.org" },
      "time-limit": { type: "string", default: String(defaultTimeLimit) },
      "call-limit": { type: "string", default: String(defaultCallLimit) },
    },
  });

  if (positionals.length !== 1) throw new Error("Expected pending or tags");

  const [command] = positionals;

  if (command === "pending") await pending();
  else if (command === "tags")
    await tags({
      registry: values.registry,
      dryRun: values["dry-run"],
      timeLimit: readLimit(values["time-limit"]),
      callLimit: readLimit(values["call-limit"]),
    });
  else throw new Error("Expected pending or tags");
}
