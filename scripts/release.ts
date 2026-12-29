import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";

import { readChangesets } from "@changesets/read";
import { getPackages } from "@manypkg/get-packages";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { lt, valid } from "semver";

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

// The tags that a release has passed: those that point below `latest`, in semver's order. A publish
// moves only the tag it publishes under, so an `alpha` stays where it was when a stable version goes
// past it, and `<package>@alpha` then installs a version older than `latest`. A prerelease ahead of
// `latest` keeps its tag.
export function passedTags(tags: Readonly<Record<string, string>>): ReadonlyArray<string> {
  const latest = valid(tags["latest"]);

  if (latest === null) return [];

  return Object.entries(tags).flatMap(([tag, version]) =>
    valid(version) !== null && lt(version, latest) ? [tag] : [],
  );
}

const run = promisify(execFile);

// The longest that the whole command may take, in seconds, by one clock. The job's limit also has
// to hold a build and a publish.
export const defaultTimeLimit = 300;

// The longest that one read or one call to npm may take, in seconds. npm sets no limit of its own on
// the request for GitHub's identity token. A removal that hangs ends here with time left for the
// read that says whether the registry took it.
export const defaultCallLimit = 60;

interface Options {
  readonly registry: string;
  readonly dryRun: boolean;
  readonly timeLimit: number;
  readonly callLimit: number;
}

class Unread extends Data.TaggedError("Unread")<{
  readonly status: number | undefined;
  readonly answer: string;
}> {}

// Every package has a `latest`, so an answer without one is not a list of tags.
const TagList = Schema.StructWithRest(
  Schema.Struct({
    latest: Schema.String.check(
      Schema.makeFilter((version) => valid(version) !== null || "Expected a version"),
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
// credentials.
const readTags = Effect.fnUntraced(
  function* ({ registry }: Options, name: string) {
    const response = yield* HttpClient.get(
      `${registry.replace(/\/$/, "")}/-/package/${encodeURIComponent(name)}/dist-tags`,
    );

    const { status } = response;

    return status === 200
      ? yield* HttpClientResponse.schemaBodyJson(TagList)(response)
      : yield* new Unread({ status, answer: `The registry answered ${status}.` });
  },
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
// npm would ask the registry that its configuration gives for the scope before the one of
// --registry, so the scope is given too: the tag goes where it was read. --workspaces=false keeps
// npm from taking the configuration of a workspace in a directory above. npm makes each request
// once: by itself it would repeat one that failed after waits that come to more than a minute. The
// arguments follow `--`, so that npm takes no tag for an option.
const removeTag = ({ registry, callLimit }: Options, name: string, tag: string) => {
  const [, scope] = /^(@[^/]+)\//.exec(name) ?? [];

  return Effect.acquireUseRelease(
    Effect.promise(async () => {
      await mkdir("scratchpad", { recursive: true });

      return mkdtemp("scratchpad/npm-cache-");
    }),
    (cache) =>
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
              ...(scope === undefined ? [] : [`--${scope}:registry=${registry}`]),
              "--",
              "rm",
              name,
              tag,
            ],
            { signal },
          ),
        catch: (error) => {
          const failure = Option.getOrUndefined(readFailure(error))?.stdout.error;

          return new Unremoved({
            code: failure?.code,
            answer: failure ? `${failure.code}: ${failure.summary}` : String(error),
          });
        },
      }),
    // An npm that was stopped can still be writing here. What is then left is an ignored directory.
    (cache) =>
      Effect.ignore(
        Effect.tryPromise(() => rm(cache, { recursive: true, force: true, maxRetries: 5 })),
      ),
  ).pipe(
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
};

// The registry's answers for a package it does not know: the first in a scope, the second outside.
// It gives no other sign, so a package that it knows is skipped too where it answers so by mistake.
// Its passed tags then stay until the next release, and the log says that the package was skipped.
const unknown = new Set([401, 404]);

// Every code that npm gives an answer of 401 or 403, which say that the caller may not do this. The
// `www-authenticate` header or the body of a 401 can turn its E401 into EOTP or EAUTHIP. E401 is
// also what comes where the registry gives this workflow no token: npm does not say so, and sends
// the change without credentials.
const refusals = new Set(["E401", "E403", "EOTP", "EAUTHIP"]);

const howToAllow = (name: string) =>
  `\n  Check that "Allow npm dist-tag" is selected for release.yml under Trusted publishing in the settings of ${name} on npmjs.com.`;

// Removes the passed tags of one package, or prints them alone, and returns what went wrong. Each
// removal follows a read, and the last read shows that no passed tag is left. That read decides
// where a removal failed too: npm can fail after the registry has removed the tag. A refusal ends
// the package at once.
const removePassedTags = Effect.fnUntraced(function* (options: Options, name: string) {
  // What the last read showed.
  let passed: ReadonlyArray<string> | undefined;

  // What went wrong with each removal that npm was asked for, by tag, until a read shows it gone.
  const tried = new Map<string, string | undefined>();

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

      yield* Effect.forEach(passed === undefined ? due : [], (tag) =>
        Console.log(`${name}: remove ${tag} ${tags[tag]}, latest is ${tags.latest}`),
      );

      passed = due;

      for (const tag of tried.keys()) if (!due.includes(tag)) tried.set(tag, undefined);
      const [tag] = due;

      if (options.dryRun || tag === undefined) return undefined;

      const notRemoved = `- ${name}: ${due.join(", ")} not removed.`;

      if (tried.has(tag))
        return `${notRemoved} ${tried.get(tag) ?? "npm took the removal, but the registry still has the tag."}`;

      const failure = yield* removeTag(options, name, tag).pipe(
        Effect.as(undefined),
        Effect.catchTag("Unremoved", Effect.succeed),
      );

      if (failure?.code !== undefined && refusals.has(failure.code))
        return `${notRemoved} ${failure.answer}${howToAllow(name)}`;

      tried.set(tag, failure?.answer);
    }
  });

  return yield* removeEach.pipe(
    Effect.catchTag("Unread", ({ status, answer }) =>
      passed === undefined && status !== undefined && unknown.has(status)
        ? Effect.as(
            Console.log(`${name}: skipped, the registry knows no public package of this name`),
            undefined,
          )
        : Effect.succeed(withFailures(`- ${name}: its tags could not be read. ${answer}`)),
    ),
    Effect.timeoutOrElse({
      duration: Duration.seconds(options.timeLimit),
      orElse: () =>
        Effect.sync(() =>
          withFailures(
            `- ${name}: the ${options.timeLimit} seconds of the command ran out ${
              passed === undefined
                ? "before its tags were read."
                : `with ${passed.join(", ")} there at the last read.`
            }`,
          ),
        ),
    }),
  );
});

// Removes the passed tags of each public package. What fails for one does not hold up the others,
// and the error names each.
//
// No removal is tried again. A passed tag that stays does no more harm than before the run, and the
// same job run again publishes nothing and comes back to it, as does the next release. The packages
// start side by side, so the time limit of each runs out at the same moment, and what npm or the
// registry is then asked is given up.
//
// npm cannot remove a tag on the condition that it still points where it did. One that another
// publisher moves between the read and the removal is removed all the same. Only release.yml
// publishes these packages, one run at a time.
async function tags(options: Options) {
  const { packages } = await getPackages(process.cwd());

  const answers = await Effect.runPromise(
    Effect.forEach(
      packages.filter(({ packageJson }) => !packageJson.private),
      ({ packageJson: { name } }) => removePassedTags(options, name),
      { concurrency: "unbounded" },
    ).pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.provideService(FetchHttpClient.RequestInit, { cache: "no-store" }),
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
