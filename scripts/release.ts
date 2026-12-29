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

const readFailure = Schema.decodeUnknownOption(
  Schema.Struct({
    stdout: Schema.fromJsonString(
      Schema.Struct({ error: Schema.Struct({ code: Schema.String, summary: Schema.String }) }),
    ),
  }),
);

// Runs `npm dist-tag`, which asks at the address of the package's tags. The registry does not cache
// that address, as it does the package's document. npm makes each request once: by itself it would
// repeat one that failed after waits that come to more than a minute.
async function distTag(
  registry: string,
  args: ReadonlyArray<string>,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  try {
    const { stdout } = await run(
      "npm",
      ["dist-tag", ...args, "--json", "--fetch-retries", "0", "--registry", registry],
      { env, timeout: 60_000 },
    );

    return { stdout, code: undefined, answer: undefined };
  } catch (error) {
    const failure = Option.getOrUndefined(readFailure(error))?.stdout.error;

    return {
      stdout: "",
      code: failure?.code,
      answer: failure ? `${failure.code}: ${failure.summary}` : String(error),
    };
  }
}

// Anyone may read the tags of a public package, so npm reads them without the address that it gets
// its identity from: a trusted publisher that may not change tags could be refused the read too.
const listTags = (registry: string, name: string) =>
  distTag(registry, ["ls", name], { ...process.env, ACTIONS_ID_TOKEN_REQUEST_URL: undefined });

// `npm dist-tag ls` prints a `tag: version` to a line, with --json too.
const readTags = (output: string) =>
  Object.fromEntries(
    output
      .trim()
      .split("\n")
      .map((line) => {
        const end = line.lastIndexOf(": ");

        return [line.slice(0, end), line.slice(end + 2)];
      }),
  );

// The registry's answers for a package it does not know: the first in a scope, the second outside.
const unknown = new Set(["E401", "E404"]);

// npm's answers to a change that it does not allow. E401 is one because npm does not say so where
// the registry gives this workflow no token, and sends the change without credentials.
const refusals = new Set(["E401", "E403", "EOTP"]);

// Removes a tag, or returns npm's answer where it did not.
async function removeTag(registry: string, name: string, tag: string) {
  const { code, answer } = await distTag(registry, ["rm", name, tag]);

  return code !== undefined && refusals.has(code)
    ? `${answer}\n  Check that "Allow npm dist-tag" is selected for release.yml under Trusted publishing in the settings of ${name} on npmjs.com.`
    : answer;
}

const describe = (name: string, tag: string, tags: Readonly<Record<string, string>>) =>
  `${name}: remove ${tag} ${tags[tag]}, latest is ${tags["latest"]}\n`;

// Removes the passed tags of one package, or prints them alone, and returns what went wrong. Each
// removal follows a read, and the last read shows that no passed tag is left.
async function removePassedTags(registry: string, name: string, dryRun: boolean) {
  const removed = new Set<string>();

  for (;;) {
    const read = await listTags(registry, name);

    if (removed.size === 0 && read.code !== undefined && unknown.has(read.code)) {
      process.stdout.write(`${name}: not in the registry\n`);

      return undefined;
    }

    if (read.answer !== undefined) return `- ${name}: its tags could not be read. ${read.answer}`;

    const tags = readTags(read.stdout);
    const passed = passedTags(tags);
    const [tag] = passed;

    if (removed.size === 0)
      process.stdout.write(passed.map((due) => describe(name, due, tags)).join(""));

    if (dryRun || tag === undefined) return undefined;

    const answer = removed.has(tag)
      ? "npm took the removal, but the registry still has the tag."
      : await removeTag(registry, name, tag);

    if (answer !== undefined) return `- ${name}: ${passed.join(", ")} not removed. ${answer}`;

    removed.add(tag);
  }
}

// Removes the passed tags of each public package. What fails for one does not hold up the others,
// and the error names each.
//
// Nothing is tried again. A passed tag that stays does no more harm than before the run, and the
// same job run again publishes nothing and comes back to it, as does the next release. The packages
// go side by side and each call to npm ends after a minute, so one with a single passed tag takes
// three minutes at most.
//
// npm cannot remove a tag on the condition that it still points where it did. One that another
// publisher moves between the read and the removal is removed all the same. Only release.yml
// publishes these packages, one run at a time.
async function tags(registry: string, dryRun: boolean) {
  const { packages } = await getPackages(process.cwd());

  const answers = await Promise.all(
    packages
      .filter(({ packageJson }) => !packageJson.private)
      .map(({ packageJson: { name } }) => removePassedTags(registry, name, dryRun)),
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

if (import.meta.main) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      registry: { type: "string", default: "https://registry.npmjs.org" },
    },
  });

  const [command] = positionals;

  if (command === "pending") await pending();
  else if (command === "tags") await tags(values.registry, values["dry-run"]);
  else throw new Error("Expected pending or tags");
}
