import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";

import { readChangesets } from "@changesets/read";
import { getPackages } from "@manypkg/get-packages";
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

// The longest that one call to npm may take, in seconds. npm sets no limit of its own on the request
// for GitHub's identity token.
export const defaultCallLimit = 60;

interface Options {
  readonly registry: string;
  readonly dryRun: boolean;
  readonly callLimit: number;
}

const readFailure = Schema.decodeUnknownOption(
  Schema.Struct({
    stdout: Schema.fromJsonString(
      Schema.Struct({ error: Schema.Struct({ code: Schema.String, summary: Schema.String }) }),
    ),
  }),
);

const wasCutOff = Schema.is(Schema.Struct({ killed: Schema.Literal(true) }));

// Runs `npm dist-tag`, which asks at the address of the package's tags. The registry does not cache
// that address, as it does the package's document. npm makes each request once: by itself it would
// repeat one that failed after waits that come to more than a minute. The arguments follow `--`, so
// that npm takes no tag for an option.
async function distTag(
  { registry, callLimit }: Options,
  args: ReadonlyArray<string>,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  try {
    const { stdout } = await run(
      "npm",
      ["dist-tag", "--json", "--fetch-retries", "0", "--registry", registry, "--", ...args],
      { env, timeout: callLimit * 1000 },
    );

    return { stdout, code: undefined, answer: undefined };
  } catch (error) {
    if (wasCutOff(error))
      return {
        stdout: "",
        code: undefined,
        answer: `npm did not end within ${callLimit} seconds.`,
      };

    const failure = Option.getOrUndefined(readFailure(error))?.stdout.error;

    return {
      stdout: "",
      code: failure?.code,
      answer: failure ? `${failure.code}: ${failure.summary}` : String(error),
    };
  }
}

// `npm dist-tag ls` prints a `tag: version` to a line, with --json too.
const parseTags = (output: string) =>
  Object.fromEntries(
    output
      .trim()
      .split("\n")
      .map((line) => {
        const end = line.lastIndexOf(": ");

        return [line.slice(0, end), line.slice(end + 2)];
      }),
  );

// Anyone may read the tags of a public package, so npm reads them without the address that it gets
// its identity from: a trusted publisher that may not change tags could be refused the read too.
//
// Every package has a `latest`, so an answer without one is not a list of tags.
async function readTags(options: Options, name: string) {
  const { stdout, code, answer } = await distTag(options, ["ls", name], {
    ...process.env,
    ACTIONS_ID_TOKEN_REQUEST_URL: undefined,
  });

  if (answer !== undefined) return { tags: undefined, code, answer };

  const tags = parseTags(stdout);

  return valid(tags["latest"]) === null
    ? { tags: undefined, code, answer: `There is no latest version in ${JSON.stringify(tags)}.` }
    : { tags, code, answer };
}

// The registry's answers for a package it does not know: the first in a scope, the second outside.
// It gives no other sign, so a package that it knows is skipped too where it answers so by mistake.
// Its passed tags then stay until the next release, and the log says that the package was skipped.
const unknown = new Set(["E401", "E404"]);

// npm's answers to a change that it does not allow. E401 is one because npm does not say so where
// the registry gives this workflow no token, and sends the change without credentials.
const refusals = new Set(["E401", "E403", "EOTP"]);

const howToAllow = (name: string) =>
  `\n  Check that "Allow npm dist-tag" is selected for release.yml under Trusted publishing in the settings of ${name} on npmjs.com.`;

const describe = (name: string, tag: string, tags: Readonly<Record<string, string>>) =>
  `${name}: remove ${tag} ${tags[tag]}, latest is ${tags["latest"]}\n`;

// Removes the passed tags of one package, or prints them alone, and returns what went wrong. Each
// removal follows a read, and the last read shows that no passed tag is left. That read decides
// where a removal failed too: npm can fail after the registry has removed the tag. A refusal ends
// the package at once.
async function removePassedTags(options: Options, name: string) {
  // What went wrong with each removal that npm was asked for, by tag.
  const tried = new Map<string, string | undefined>();

  for (;;) {
    const { tags, code, answer } = await readTags(options, name);

    if (tried.size === 0 && code !== undefined && unknown.has(code)) {
      process.stdout.write(`${name}: skipped, npm knows no public package of this name\n`);

      return undefined;
    }

    if (tags === undefined)
      return [
        `- ${name}: its tags could not be read. ${answer}`,
        ...[...tried].flatMap(([tag, failure]) =>
          failure === undefined ? [] : [`  Before that, the removal of ${tag} failed. ${failure}`],
        ),
      ].join("\n");

    const passed = passedTags(tags);
    const [tag] = passed;

    if (tried.size === 0)
      process.stdout.write(passed.map((due) => describe(name, due, tags)).join(""));

    if (options.dryRun || tag === undefined) return undefined;

    const notRemoved = `- ${name}: ${passed.join(", ")} not removed.`;

    if (tried.has(tag))
      return `${notRemoved} ${tried.get(tag) ?? "npm took the removal, but the registry still has the tag."}`;

    const removal = await distTag(options, ["rm", name, tag]);

    if (removal.code !== undefined && refusals.has(removal.code))
      return `${notRemoved} ${removal.answer}${howToAllow(name)}`;

    tried.set(tag, removal.answer);
  }
}

// Removes the passed tags of each public package. What fails for one does not hold up the others,
// and the error names each.
//
// No removal is tried again. A passed tag that stays does no more harm than before the run, and the
// same job run again publishes nothing and comes back to it, as does the next release. The packages
// go side by side and each call to npm ends at the limit, so one with a single passed tag takes
// three times that at most.
//
// npm cannot remove a tag on the condition that it still points where it did. One that another
// publisher moves between the read and the removal is removed all the same. Only release.yml
// publishes these packages, one run at a time.
async function tags(options: Options) {
  const { packages } = await getPackages(process.cwd());

  const answers = await Promise.all(
    packages
      .filter(({ packageJson }) => !packageJson.private)
      .map(({ packageJson: { name } }) => removePassedTags(options, name)),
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

// Node takes a limit of 0 for none.
const readLimit = Schema.decodeUnknownSync(Schema.FiniteFromString.check(Schema.isGreaterThan(0)));

if (import.meta.main) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      registry: { type: "string", default: "https://registry.npmjs.org" },
      "call-limit": { type: "string", default: String(defaultCallLimit) },
    },
  });

  const [command] = positionals;

  if (command === "pending") await pending();
  else if (command === "tags")
    await tags({
      registry: values.registry,
      dryRun: values["dry-run"],
      callLimit: readLimit(values["call-limit"]),
    });
  else throw new Error("Expected pending or tags");
}
