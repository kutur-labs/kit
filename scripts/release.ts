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

// What a push to main has the release workflow do. Pending changesets go into the version pull
// request and nothing is published until it is merged, as changesets/action decides by the same
// count. `json` is the plan `changeset publish-plan` writes: the public packages whose version is
// not in the registry. `tagsDue` says whether npm's tags are out of step. A run that publishes sets
// them after the publish, so `tags` asks for the job that sets them in every other run.
export function releaseSteps(changesets: number, json: string, tagsDue: boolean) {
  const publish = changesets === 0 && readPlan(json).plan.some((group) => group.length > 0);

  return { changesets: changesets > 0, publish, tags: tagsDue && !publish };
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

// What npm prints, or the error it reports. Where npm itself does not run, this throws.
async function npm(registry: string, ...args: ReadonlyArray<string>) {
  try {
    return { ...(await run("npm", [...args, "--json", "--registry", registry])), error: undefined };
  } catch (error) {
    const failure = readNpmFailure(error);

    if (Option.isNone(failure)) throw error;

    return { stdout: "", error: failure.value.stdout.error };
  }
}

// npm prints a list of one as the version alone.
const readVersions = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
);

// What `npm dist-tag ls` prints, a `tag: version` to a line. With --json it prints
// the same text as one string.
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
// the tags' own address, which is not cached. That address answers 401 for a package that does not
// exist, so the versions are asked for first.
//
// In a workflow `npm dist-tag` identifies itself, and a trusted publisher that may not manage tags
// could be refused what anyone may read. So it reads without the address it gets its identity from.
async function readPackage(registry: string, name: string): Promise<RegistryPackage> {
  const { stdout, error } = await npm(registry, "view", name, "versions", "--prefer-online");

  if (error?.code === "E404") return { name, versions: [], tags: {} };

  if (error) throw new Error(`npm cannot read ${name}: ${error.summary}`);

  const list = await run("npm", ["dist-tag", "ls", name, "--registry", registry], {
    env: { ...process.env, ACTIONS_ID_TOKEN_REQUEST_URL: undefined },
  });

  return { name, versions: [readVersions(stdout)].flat(), tags: readTags(list.stdout) };
}

const npmRegistry = "https://registry.npmjs.org";

/** The operations that `names` need, by what the registry has and `published`, name to version. */
export async function dueOperations(
  names: ReadonlyArray<string>,
  published: ReadonlyMap<string, string>,
  registry = npmRegistry,
) {
  const packages = await Promise.all(names.map((name) => readPackage(registry, name)));

  return packages.flatMap((state) => {
    const version = published.get(state.name);

    return tagOperations(state, version === undefined ? [] : [version]);
  });
}

const describe = ({ name, tag, from, to }: TagOperation) =>
  `${name}: ${tag} ${from ?? "(none)"} -> ${to ?? "(removed)"}`;

// npm's codes for a caller who may not do this. Waiting does not change the answer.
const refusals = new Set(["E401", "E403", "ENEEDAUTH", "EOTP"]);

export interface TagOptions {
  readonly registry: string;
  /** How often to apply what is due before the registry has to show it. */
  readonly attempts: number;
  /** The time between two attempts, in milliseconds. */
  readonly pause: number;
}

/**
 * Applies the operations that `names` need, and reads the tags back until none is left. The
 * registry may not serve a version yet that was just published, so it is given five minutes, and
 * what failed is tried again. A package whose operation npm refuses does not hold up the others.
 *
 * In a workflow npm gets its credentials by itself, for one package at a time. Where it gets none
 * it does not say so, and the registry refuses the operation.
 */
export async function keepTags(
  names: ReadonlyArray<string>,
  published: ReadonlyMap<string, string>,
  { registry, attempts, pause }: TagOptions = {
    registry: npmRegistry,
    attempts: 20,
    pause: 15_000,
  },
) {
  const answers = new Map<string, string>();
  const refused = new Map<string, TagOperation>();

  const due = () =>
    dueOperations(
      names.filter((name) => !refused.has(name)),
      published,
      registry,
    );

  const apply = async (operation: TagOperation) => {
    const { name, tag, to } = operation;

    if (refused.has(name)) return;
    const change = describe(operation);
    process.stdout.write(`${change}\n`);

    const { error } =
      to === undefined
        ? await npm(registry, "dist-tag", "rm", name, tag)
        : await npm(registry, "dist-tag", "add", `${name}@${to}`, tag);

    answers.set(
      change,
      error
        ? `npm answered ${error.code ?? "an error"}: ${error.summary}`
        : "npm took the change, but the registry does not show it.",
    );

    if (refusals.has(error?.code ?? "")) refused.set(name, operation);
  };

  let operations = await due();

  for (let attempt = 1; operations.length > 0 && attempt <= attempts; attempt += 1) {
    if (attempt > 1) await setTimeout(pause);

    for (const operation of operations) await apply(operation);
    operations = await due();
  }

  const left = [...refused.values(), ...operations];

  if (left.length === 0) return;

  throw new Error(
    [
      "npm's tags are not in step with the versions:",
      ...left.flatMap((operation) => [
        `- ${describe(operation)}`,
        `  ${answers.get(describe(operation))}`,
        `  npm needs "Allow npm dist-tag" selected for release.yml in the trusted publisher settings of ${operation.name}: https://www.npmjs.com/package/${operation.name}/access`,
      ]),
      "Run the job again when this is put right, or let the next push to main set the tags.",
    ].join("\n"),
  );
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
async function tags(dryRun: boolean, json = "[]") {
  const names = await publicPackages(process.cwd());

  const published = new Map(
    readPublished(json).map(({ name, version }) => [name, version] as const),
  );

  if (dryRun) {
    for (const operation of await dueOperations(names, published))
      process.stdout.write(`${describe(operation)}\n`);
  } else await keepTags(names, published);
}

// Prints the steps as the lines GITHUB_OUTPUT takes. The CLI's own output goes to stderr, and so do
// the tags that are out of step.
async function pending() {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/pending-");
  const file = join(dir, "plan.json");

  try {
    execFileSync("changeset", ["publish-plan", "--output", file], { stdio: ["ignore", 2, 2] });
    const changes = await pendingChangesets(process.cwd());
    const operations = await dueOperations(await publicPackages(process.cwd()), new Map());

    for (const operation of operations) process.stderr.write(`${describe(operation)}\n`);

    const steps = releaseSteps(changes.length, await readFile(file, "utf8"), operations.length > 0);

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
    options: { "dry-run": { type: "boolean", default: false } },
  });

  const [command, argument] = positionals;

  if (command === "version") await versionPackages(process.cwd());
  else if (command === "preview" || command === "publish") await publish(command === "preview");
  else if (command === "pending") await pending();
  else if (command === "tags") await tags(values["dry-run"], argument);
  else throw new Error("Expected version, pending, preview, publish or tags");
}
