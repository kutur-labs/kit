import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";

import { applyReleasePlan } from "@changesets/apply-release-plan";
import { assembleReleasePlan } from "@changesets/assemble-release-plan";
import { readConfig } from "@changesets/config";
import { readChangesets } from "@changesets/read";
import { getPackages } from "@manypkg/get-packages";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { gt, rcompare } from "semver";

const readPre = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ mode: Schema.Literal("pre"), tag: Schema.Literal("alpha") }),
  ),
);

const readPlan = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      version: Schema.Literal(1),
      plan: Schema.Array(
        Schema.Array(
          Schema.Struct({
            kind: Schema.Literal("publish"),
            name: Schema.String,
            version: Schema.String,
            access: Schema.Literal("public"),
            tag: Schema.String,
          }),
        ),
      ),
    }),
  ),
  { onExcessProperty: "error" },
);

const isAlpha = (version: string) => /^\d+\.\d+\.\d+-alpha\.\d+$/.test(version);

const isStable = (version: string) => /^\d+\.\d+\.\d+$/.test(version);

function channel(version: string) {
  if (isAlpha(version)) return "alpha";

  if (isStable(version)) return "latest";
  throw new Error(`Unsupported release version ${version}`);
}

// Notes of prereleases already versioned stay in .changeset/pre, and are read with the rest.
export async function pendingChangesets(root: string) {
  const changes = await readChangesets(root);

  return changes.filter(({ id }) => !id.startsWith("pre/"));
}

export async function versionPackages(root: string) {
  const workspace = await getPackages(root);
  const { config, errors } = await readConfig(workspace.rootDir, workspace);

  if (errors) throw new Error(errors.join("\n"));
  const pre = readPre(await readFile(join(root, ".changeset/pre.json"), "utf8"));

  const channels = new Map(
    workspace.packages
      .filter((pkg) => !pkg.packageJson.private)
      .map(({ packageJson: { name, version } }) => [
        name,
        version === "0.0.0" ? "alpha" : channel(version),
      ]),
  );

  const pending: Record<"latest" | "alpha", Awaited<ReturnType<typeof readChangesets>>> = {
    latest: [],
    alpha: [],
  };

  for (const change of await pendingChangesets(root)) {
    const tags = new Set(change.releases.map(({ name }) => channels.get(name)));

    if (tags.has(undefined)) throw new Error(`Unknown or private package in ${change.id}.md`);

    if (tags.size > 1)
      throw new Error(`Split ${change.id}.md into separate stable and alpha changesets`);
    pending[tags.has("alpha") ? "alpha" : "latest"].push(change);
  }

  // Check both plans before consuming any files, including implicit dependent bumps.
  const plans = (["latest", "alpha"] as const).map((tag) => {
    const plan = assembleReleasePlan(
      pending[tag],
      workspace,
      config,
      tag === "alpha" ? pre : undefined,
    );

    for (const release of plan.releases) {
      if (release.type !== "none" && channels.get(release.name) !== tag)
        throw new Error(`Cross-channel dependency bump for ${release.name}`);
    }

    return plan;
  });

  for (const plan of plans) {
    if (plan.changesets.length) await applyReleasePlan(plan, workspace, config);
  }
}

export function selectTags(json: string) {
  const data = readPlan(json);

  return {
    ...data,
    plan: data.plan.map((group) =>
      group.map((entry) => ({ ...entry, tag: channel(entry.version) })),
    ),
  };
}

/** What the registry has of a package. A package it does not know has no version and no tag. */
export interface RegistryPackage {
  readonly name: string;
  readonly versions: ReadonlyArray<string>;
  readonly tags: Readonly<Record<string, string>>;
}

/** Moves a tag to the version `to`, or removes it where there is none. */
export interface TagOperation {
  readonly name: string;
  readonly tag: "latest" | "alpha";
  readonly from: string | undefined;
  readonly to: string | undefined;
}

// What brings a package's tags in step with its versions. `latest` is the highest stable version,
// or the highest of all where none is stable: npm keeps no package without it. `alpha` is the
// highest alpha, and is there only while no stable version is higher. Other tags are left alone.
//
// The registry can serve a list of versions from before a publish. `published` adds what this run
// has published, and the tags add what they point at: each publish moves a tag, and the tags are
// read as they are now. So an old list cannot move a tag back.
export function tagOperations(
  { name, versions, tags }: RegistryPackage,
  published: ReadonlyArray<string>,
): ReadonlyArray<TagOperation> {
  const known = [...versions, ...published, ...Object.values(tags)].sort(rcompare);
  const stable = known.find(isStable);
  const alpha = known.find(isAlpha);
  const ahead = alpha !== undefined && (stable === undefined || gt(alpha, stable));

  return [
    { name, tag: "latest" as const, from: tags["latest"], to: stable ?? known[0] },
    { name, tag: "alpha" as const, from: tags["alpha"], to: ahead ? alpha : undefined },
  ].filter(({ from, to }) => from !== to);
}

const run = promisify(execFile);

const readNpmFailure = Schema.decodeUnknownOption(
  Schema.Struct({
    stdout: Schema.fromJsonString(
      Schema.Struct({
        error: Schema.Struct({ code: Schema.optional(Schema.String), summary: Schema.String }),
      }),
    ),
  }),
);

const npmTimeout = 30_000;

interface NpmError {
  readonly code: string | undefined;
  readonly message: string;
}

// What npm prints, or why it failed. npm makes each request once: by itself it waits for more than
// a minute where the registry answers 5xx, and `keepTags` tries again anyway.
async function npm(
  registry: string,
  args: ReadonlyArray<string>,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  try {
    const { stdout } = await run(
      "npm",
      [...args, "--json", "--fetch-retries", "0", "--registry", registry],
      { env, timeout: npmTimeout },
    );

    return { stdout, error: undefined };
  } catch (error) {
    const failure = Option.getOrUndefined(readNpmFailure(error))?.stdout.error;

    return {
      stdout: "",
      error: {
        code: failure?.code,
        message: failure
          ? `npm answered ${failure.code ?? "an error"}: ${failure.summary}`
          : `npm gave no answer. ${String(error)}`,
      },
    };
  }
}

// npm prints a list of one as the version alone.
const readVersions = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
);

// What `npm dist-tag ls` prints, a `tag: version` to a line. --json changes only its errors.
function readTags(output: string) {
  return Object.fromEntries(
    output
      .trim()
      .split("\n")
      .map((line) => {
        const [tag, version, ...rest] = line.split(": ");

        if (!tag || !version || rest.length > 0) throw new Error(`npm lists no tag in "${line}"`);

        return [tag, version];
      }),
  );
}

// The registry's cache can keep the list of versions for five minutes. `npm dist-tag ls` asks at
// the tags' own address, which is not cached.
//
// A package is unknown only where both addresses say so: 404 for the versions and 401 for the
// tags. `npm view` alone also answers E404 where `latest` names a version that the list lacks.
//
// In a workflow `npm dist-tag` identifies itself, and a trusted publisher that may not manage tags
// could be refused what anyone may read. So it reads without the address it gets its identity from.
async function readPackage(registry: string, name: string): Promise<RegistryPackage> {
  const env = { ...process.env, ACTIONS_ID_TOKEN_REQUEST_URL: undefined };

  const [versions, tags] = await Promise.all([
    npm(registry, ["view", name, "versions"], env),
    npm(registry, ["dist-tag", "ls", name], env),
  ]);

  if (versions.error?.code === "E404" && ["E401", "E404"].includes(tags.error?.code ?? ""))
    return { name, versions: [], tags: {} };

  const error = versions.error ?? tags.error;

  if (error) throw new Error(`npm cannot read ${name}: ${error.message}`);

  return { name, versions: [readVersions(versions.stdout)].flat(), tags: readTags(tags.stdout) };
}

const npmRegistry = "https://registry.npmjs.org";

const packageOperations = async (
  name: string,
  published: ReadonlyMap<string, string>,
  registry: string,
) => {
  const version = published.get(name);

  return tagOperations(await readPackage(registry, name), version === undefined ? [] : [version]);
};

/** The operations that `names` need, by what the registry has and `published`, name to version. */
export async function dueOperations(
  names: ReadonlyArray<string>,
  published: ReadonlyMap<string, string>,
  registry = npmRegistry,
) {
  const operations = names.map((name) => packageOperations(name, published, registry));

  return (await Promise.all(operations)).flat();
}

const describe = ({ name, tag, from, to }: TagOperation) =>
  `${name}: ${tag} ${from ?? "(none)"} -> ${to ?? "(removed)"}`;

export interface TagTime {
  /** How long to go on trying, in milliseconds. The first try is made in any case. */
  readonly patience: number;
  /** The time between two tries, in milliseconds. */
  readonly pause: number;
}

/** What a read of one package gave: the operations it needs, or why there was no answer. */
interface Reading {
  readonly operations: ReadonlyArray<TagOperation>;
  readonly unread: string | undefined;
}

// npm's answers that waiting does not change. They come from a registry that knows who asks. E401
// is not one of them: npm does not say so where it got no credentials, and the change then goes out
// without them.
const isRefusal = (code: string | undefined) => code === "E403" || code === "EOTP";

// The lines on a package that is not in step. `answers` has npm's last answer to each change that
// was tried. Where the tags could not be read, the changes that npm did not take are all there is.
function report(
  name: string,
  { operations, unread }: Reading,
  answers: ReadonlyMap<string, NpmError | undefined>,
) {
  const outcome = (change: string) => {
    const error = answers.get(change);

    if (error) return `  ${error.message}`;

    return answers.has(change)
      ? "  npm took the change, but the registry does not show it."
      : "  It was not tried.";
  };

  const failed = [...answers].flatMap(([change, error]) => (error ? [change] : []));
  const changes = unread === undefined ? operations.map(describe) : failed;
  const lines = changes.flatMap((change) => [`- ${change}`, outcome(change)]);

  if (unread !== undefined) lines.push(`- ${name}: its tags are not known. ${unread}`);

  const codes = changes.flatMap((change) => {
    const error = answers.get(change);

    return error ? [error.code] : [];
  });

  if (codes.length === 0) return lines;

  const place = `for release.yml in the trusted publisher settings of ${name}: https://www.npmjs.com/package/${name}/access`;

  if (codes.some(isRefusal))
    return [...lines, `  npm needs "Allow npm dist-tag" selected ${place}`];

  if (codes.includes("E401"))
    lines.push(
      "  E401 means that npm had no valid credentials: it could not get them, or no trusted publisher matches this workflow and environment.",
    );

  return [...lines, `  Check too that "Allow npm dist-tag" is selected ${place}`];
}

// Brings the tags of one package in step, and returns what is left to report. What was applied is
// read back, and tried again while it is not there: the registry may not serve a version yet that
// was just published. A read that fails is tried again too.
async function keepPackage(
  name: string,
  published: ReadonlyMap<string, string>,
  registry: string,
  { patience, pause }: TagTime,
): Promise<ReadonlyArray<string>> {
  const deadline = performance.now() + patience;
  const answers = new Map<string, NpmError | undefined>();
  let refused = false;

  const read = async (): Promise<Reading> => {
    try {
      return { operations: await packageOperations(name, published, registry), unread: undefined };
    } catch (error) {
      return { operations: [], unread: String(error) };
    }
  };

  const apply = async (operation: TagOperation) => {
    const { tag, to } = operation;
    const change = describe(operation);
    process.stdout.write(`${change}\n`);

    const { error } = await npm(
      registry,
      to === undefined ? ["dist-tag", "rm", name, tag] : ["dist-tag", "add", `${name}@${to}`, tag],
    );

    answers.set(change, error);
    refused = error !== undefined && isRefusal(error.code);
  };

  for (let reading = await read(); ; await setTimeout(pause)) {
    for (const operation of reading.operations) if (!refused) await apply(operation);

    if (reading.operations.length > 0 || reading.unread !== undefined) reading = await read();

    if (reading.operations.length === 0 && reading.unread === undefined) return [];

    if (refused || performance.now() + pause >= deadline) return report(name, reading, answers);
  }
}

/**
 * Applies the operations that `names` need, and reads the tags back until none is left. It starts
 * no new try after five minutes, and `npmTimeout` ends the last one within two more. A package that
 * fails does not hold up the others, and the error reports each one that is not in step.
 */
export async function keepTags(
  names: ReadonlyArray<string>,
  published: ReadonlyMap<string, string>,
  registry = npmRegistry,
  time: TagTime = { patience: 5 * 60_000, pause: 15_000 },
) {
  const left = await Promise.all(names.map((name) => keepPackage(name, published, registry, time)));

  if (left.every((lines) => lines.length === 0)) return;

  throw new Error(
    [
      "npm's tags are not in step with the versions:",
      ...left.flat(),
      "Run the job again when this is put right, or let the next push to main set the tags.",
    ].join("\n"),
  );
}

// Whether a run that publishes nothing has tags to set. A failed read counts as yes, so that the
// job which sets them reads again and is the one that fails.
async function tagsDue(names: ReadonlyArray<string>, registry: string) {
  try {
    const operations = await dueOperations(names, new Map(), registry);

    for (const operation of operations) process.stderr.write(`${describe(operation)}\n`);

    return operations.length > 0;
  } catch (error) {
    process.stderr.write(`${String(error)}\n`);

    return true;
  }
}

/**
 * What a push to main has the release workflow do. Pending changesets go into the version pull
 * request and nothing is published until it is merged, as changesets/action decides by the same
 * count. `json` is the plan `changeset publish-plan` writes: the public packages whose version is
 * not in the registry. `tags` asks for the job that sets the tags of `names`. A run that publishes
 * sets them after the publish, so there they are not read.
 */
export async function releaseSteps(
  changesets: number,
  json: string,
  names: ReadonlyArray<string>,
  registry = npmRegistry,
) {
  const publish = changesets === 0 && readPlan(json).plan.some((group) => group.length > 0);

  return {
    changesets: changesets > 0,
    publish,
    tags: !publish && (await tagsDue(names, registry)),
  };
}

async function publicPackages(root: string) {
  const { packages } = await getPackages(root);

  return packages.flatMap(({ packageJson }) => (packageJson.private ? [] : [packageJson.name]));
}

const readPublished = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(Schema.Struct({ name: Schema.String, version: Schema.String })),
  ),
);

// `json` is what changesets/action says it published. An empty string fails here, since an output
// that the action does not have reads as one.
async function tags(dryRun: boolean, registry: string | undefined, json = "[]") {
  const names = await publicPackages(process.cwd());

  const published = new Map(
    readPublished(json).map(({ name, version }) => [name, version] as const),
  );

  if (dryRun) {
    for (const operation of await dueOperations(names, published, registry))
      process.stdout.write(`${describe(operation)}\n`);
  } else await keepTags(names, published, registry);
}

// Prints the steps as the lines GITHUB_OUTPUT takes. The CLI's own output goes to stderr, and so do
// the tags that are out of step.
async function pending(registry: string | undefined) {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/pending-");
  const file = join(dir, "plan.json");

  try {
    execFileSync("changeset", ["publish-plan", "--output", file], { stdio: ["ignore", 2, 2] });
    const changes = await pendingChangesets(process.cwd());

    const steps = await releaseSteps(
      changes.length,
      await readFile(file, "utf8"),
      await publicPackages(process.cwd()),
      registry,
    );

    for (const [name, value] of Object.entries(steps))
      process.stdout.write(`${name}=${String(value)}\n`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function publish(preview: boolean) {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/publish-");
  const file = join(dir, "plan.json");
  const changeset = (...args: string[]) => execFileSync("changeset", args, { stdio: "inherit" });

  try {
    changeset("publish-plan", "--output", file);
    const data = selectTags(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify(data));
    process.stdout.write(JSON.stringify(data.plan, null, 2) + "\n");
    changeset("pack", "--from-publish-plan", file, "--out-dir", dir);

    if (!preview) changeset("publish", "--from-pack-dir", dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { "dry-run": { type: "boolean", default: false }, registry: { type: "string" } },
  });

  const [command, argument] = positionals;

  if (command === "version") await versionPackages(process.cwd());
  else if (command === "preview" || command === "publish") await publish(command === "preview");
  else if (command === "pending") await pending(values.registry);
  else if (command === "tags") await tags(values["dry-run"], values.registry, argument);
  else throw new Error("Expected version, pending, preview, publish or tags");
}
