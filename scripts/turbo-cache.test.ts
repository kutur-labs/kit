import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  truncate,
  utimes,
  writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";

import * as Yaml from "effect/encoding/Yaml";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import {
  browserSetup,
  changedFiles,
  discardDamagedEntries,
  expireEntries,
  needsBrowsers,
  pruneCache,
} from "./turbo-cache.ts";

const directory = async (t: TestContext) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/turbo-cache-");
  t.after(() => rm(root, { recursive: true, force: true }));

  return root;
};

const node = (taskId: string, status: string, command = "vitest run") => ({
  taskId,
  task: taskId.slice(taskId.indexOf("#") + 1),
  command,
  cache: { status },
});

const dryRun = (...tasks: ReadonlyArray<ReturnType<typeof node>>) => JSON.stringify({ tasks });

const cachedSuite = dryRun(
  node("tsconfig#build", "MISS", "<NONEXISTENT>"),
  node("ui#build", "HIT"),
  node("ui#test:browser", "HIT"),
);

await test("a suite does without browsers only when each task that runs something is cached", () => {
  assert.deepEqual(needsBrowsers(cachedSuite, []), {
    needed: false,
    reason: "Turbo's cache holds every task (2)",
  });

  const missed = needsBrowsers(
    dryRun(node("ui#build", "HIT"), node("ui#test:browser", "MISS")),
    [],
  );

  assert.equal(missed.needed, true);
  assert.match(missed.reason, /lacks 1 of 2 tasks: ui#test:browser$/u);
  assert.equal(
    needsBrowsers(dryRun(node("ui#build", "MISS"), node("ui#test:browser", "HIT")), []).needed,
    true,
  );
});

await test("a dry run that lists no test or cannot be read is not a cached suite", () => {
  assert.equal(needsBrowsers(dryRun(), []).needed, true);
  assert.deepEqual(needsBrowsers(dryRun(node("ui#build", "HIT")), []), {
    needed: true,
    reason: "Turbo's dry run lists no test",
  });
  assert.throws(() => needsBrowsers("turbo 2.11.17", []));
  assert.throws(() => needsBrowsers(dryRun(node("ui#test:browser", "SKIPPED")), []));
});

// With every suite cached no leg would run the browsers action, and one that the pull request broke
// would fail on main first.
await test("a pull request that changes how browsers are set up installs them for a cached suite", async () => {
  for (const file of [
    ".github/actions/browsers/action.yml",
    ".github/actions/setup/action.yml",
    ".github/workflows/ci.yml",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "scripts/turbo-cache.ts",
  ]) {
    assert.deepEqual(needsBrowsers(cachedSuite, ["README.md", file]), {
      needed: true,
      reason: `the pull request changes ${file}`,
    });
  }

  for (const file of ["packages/effect-ui/package.json", ".github/workflows/release.yml"]) {
    assert.equal(needsBrowsers(cachedSuite, [file]).needed, false, file);
  }

  // A file that moves must take its place in the list with it.
  for (const path of browserSetup) await stat(path);
});

await test("the change set is the pull request's own, and needs its merge commit", async (t) => {
  const root = await directory(t);

  const git = (...args: ReadonlyArray<string>) =>
    execFileSync("git", ["-c", "user.name=kit", "-c", "user.email=kit@localhost", ...args], {
      cwd: join(root, "origin"),
      encoding: "utf8",
    }).trim();

  const commit = async (file: string, message: string) => {
    await writeFile(join(root, "origin", file), message);
    git("add", "--all");
    git("-c", "commit.gpgSign=false", "commit", "--quiet", "--no-verify", "--message", message);

    return git("rev-parse", "HEAD");
  };

  await mkdir(join(root, "origin"));
  git("init", "--quiet", "--initial-branch=main");
  await commit("action.yml", "first");
  git("checkout", "--quiet", "-b", "pull");
  await commit("one.ts", "one");
  git("mv", "action.yml", "moved.yml");
  const head = await commit("two.ts", "two");
  git("checkout", "--quiet", "main");
  await commit("base.ts", "the base branch moved on");
  git("-c", "commit.gpgSign=false", "merge", "--quiet", "--no-ff", "--no-verify", "pull");

  const clone = (depth: number) => {
    const to = join(root, `depth-${depth}`);
    execFileSync("git", [
      "clone",
      "--quiet",
      `--depth=${depth}`,
      `file://${join(process.cwd(), root, "origin")}`,
      to,
    ]);

    return to;
  };

  const checkout = clone(2);
  assert.deepEqual(changedFiles(head, checkout), ["action.yml", "moved.yml", "one.ts", "two.ts"]);
  assert.throws(() => changedFiles(git("rev-parse", "main^1"), checkout), /is not the merge/u);
  // Without the parents Git would call every file of the merge new, or HEAD no merge at all.
  assert.throws(() => changedFiles(head, clone(1)), /is not the merge/u);
});

const files = (hash: string) => [`${hash}-manifest.json`, `${hash}-meta.json`, `${hash}.tar.zst`];

const stale = "a".repeat(16);

const build = "b".repeat(16);

const suite = "c".repeat(16);

const turboDirectory = async (t: TestContext, ...hashes: ReadonlyArray<string>) => {
  const root = await directory(t);
  await mkdir(join(root, "cache"));
  await mkdir(join(root, "runs"));

  for (const file of hashes.flatMap(files)) await writeFile(join(root, "cache", file), "");

  let run = 0;

  return {
    root,
    cached: async () => (await readdir(join(root, "cache"))).sort(),
    summarize: (...tasks: ReadonlyArray<object>) =>
      writeFile(join(root, "runs", `${(run += 1)}.json`), JSON.stringify({ tasks })),
  };
};

const ran = (hash: string, status: "HIT" | "MISS") => ({
  ...node(`ui#${hash}`, status),
  hash,
  resolvedTaskDefinition: { cache: true },
});

await test("a job keeps the entries that any of its runs used", async (t) => {
  const { root, cached, summarize } = await turboDirectory(t, stale, build, suite);
  await summarize(ran(build, "HIT"));
  await summarize(ran(suite, "MISS"));

  assert.deepEqual(await pruneCache(root, 2), { changed: true });
  assert.deepEqual(await cached(), [...files(build), ...files(suite)]);
});

// A task whose restored entry had expired runs and writes files of the same names. If they passed
// for the ones restored, nothing would be saved, and the task would run in every later job too.
await test("a job saves when a task ran, though its entry was restored too", async (t) => {
  const restored = await turboDirectory(t, build, suite);
  await restored.summarize(ran(build, "HIT"), ran(suite, "HIT"));
  assert.deepEqual(await pruneCache(restored.root, 1), { changed: false });

  const expired = await turboDirectory(t, build, suite);
  await expired.summarize(ran(build, "HIT"), ran(suite, "MISS"));
  assert.deepEqual(await pruneCache(expired.root, 1), { changed: true });
});

await test("a task that Turbo never caches is no reason to save", async (t) => {
  const { root, summarize } = await turboDirectory(t, build);
  await summarize(
    ran(build, "HIT"),
    { ...ran(suite, "MISS"), command: "<NONEXISTENT>" },
    { ...ran(suite, "MISS"), resolvedTaskDefinition: { cache: false } },
  );

  assert.deepEqual(await pruneCache(root, 1), { changed: false });
});

await test("nothing is deleted when a summary or an entry's files are missing", async (t) => {
  const { root, cached, summarize } = await turboDirectory(t, stale, build);
  await summarize(ran(build, "MISS"));
  await assert.rejects(pruneCache(root, 2), /left 1 run summaries .* 2 times/u);

  await summarize(ran(suite, "MISS"));
  await assert.rejects(pruneCache(root, 2), new RegExp(`no files of ui#${suite}`, "u"));

  await writeFile(join(root, "cache", `${suite}.tar.gz`), "");
  await assert.rejects(pruneCache(root, 2), /not named as Turbo/u);
  assert.deepEqual(await cached(), [...files(stale), ...files(build), `${suite}.tar.gz`]);
});

// Turbo itself says which entries it can restore, so an upgrade that changes what it needs of one
// fails here.
await test("an entry is deleted exactly where Turbo would run its task instead", async (t) => {
  const root = await directory(t);
  const turbo = join(root, ".turbo");
  const pristine = join(root, "pristine");
  // Not pnpm, which adds itself to the lockfile, and that is part of the task's hash.
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "scratch",
      packageManager: "npm@11.0.0",
      scripts: { test: "node --print 1 > out.txt" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({ name: "scratch", lockfileVersion: 3, packages: {} }),
  );
  await writeFile(
    join(root, "turbo.json"),
    JSON.stringify({
      agentGuidance: false,
      // In a linked worktree Turbo would otherwise use the main one's cache.
      cacheDir: ".turbo/cache",
      tasks: { test: { inputs: ["package.json"], outputs: ["out.txt"] } },
    }),
  );

  // Whether Turbo ran the task, rather than restore it.
  const runs = async () => {
    await rm(join(turbo, "runs"), { recursive: true, force: true });
    execFileSync(
      resolve("node_modules/.bin/turbo"),
      ["run", "test", "--summarize", `--cwd=${root}`],
      { env: { ...process.env, TURBO_FORCE: "false" }, stdio: "pipe" },
    );

    return (await pruneCache(turbo, 1)).changed;
  };

  assert.equal(await runs(), true);
  await cp(join(turbo, "cache"), pristine, { recursive: true });
  const names = (await readdir(pristine)).sort();
  const [manifest = "", metadata = "", archive = ""] = names;
  const hash = archive.replace(".tar.zst", "");
  assert.deepEqual(names, files(hash));

  const cut = (file: string, left: number) => (cache: string) => truncate(join(cache, file), left);
  const { size } = await stat(join(pristine, archive));

  for (const [damage, usable, apply] of [
    ["nothing", true, async () => {}],
    ["no manifest", true, (cache) => rm(join(cache, manifest))],
    ["a manifest cut short", true, cut(manifest, 20)],
    ["no metadata", false, (cache) => rm(join(cache, metadata))],
    ["metadata cut short", false, cut(metadata, 20)],
    ["an empty archive", false, cut(archive, 0)],
    ["an archive that lacks its last byte", false, cut(archive, size - 1)],
    ["no archive", false, (cache) => rm(join(cache, archive))],
  ] satisfies ReadonlyArray<[string, boolean, (cache: string) => Promise<void>]>) {
    const cache = join(turbo, "cache");
    await rm(cache, { recursive: true });
    await rm(join(root, "out.txt"));
    await cp(pristine, cache, { recursive: true });
    await apply(cache);

    const restored = join(root, "restored");
    await rm(restored, { recursive: true, force: true });
    await cp(cache, join(restored, "cache"), { recursive: true });

    assert.equal(await runs(), !usable, `Turbo, given ${damage}`);
    assert.deepEqual(await discardDamagedEntries(restored), usable ? [] : [hash], damage);
    assert.equal((await readdir(join(restored, "cache"))).includes(archive), usable, damage);
  }
});

await test("an entry is reused for a week after it was written", async (t) => {
  const { root, cached } = await turboDirectory(t, stale, build);
  const now = 1_800_000_000_000;
  // In seconds, as utimes takes them.
  const daysAgo = (days: number) => now / 1000 - days * 24 * 60 * 60;

  for (const file of files(build)) {
    await utimes(join(root, "cache", file), daysAgo(6.9), daysAgo(6.9));
  }

  // Turbo wrote the manifest again when a job restored the entry.
  for (const [index, file] of files(stale).entries()) {
    await utimes(join(root, "cache", file), daysAgo(7.1), daysAgo(index === 0 ? 0 : 7.1));
  }

  assert.deepEqual(await expireEntries(root, now), [stale]);
  assert.deepEqual(await cached(), files(build));
  // A job that restored nothing has no directory yet.
  assert.deepEqual(await expireEntries(join(root, "none"), now), []);
});

const Workflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      steps: Schema.optional(
        Schema.Array(
          Schema.Struct({
            id: Schema.optional(Schema.String),
            if: Schema.optional(Schema.Unknown),
            uses: Schema.optional(Schema.String),
            with: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
          }),
        ),
      ),
    }),
  ),
});

// Whether a job restores Turbo's cache, and whether it saves it. The save is the job's last step,
// so it is after every Turbo command, and after each step whose failure must leave nothing saved.
const cacheUse = ({ jobs }: typeof Workflow.Type) =>
  Object.entries(jobs).map(([job, { steps = [] }]) => {
    const setup = steps.filter(({ uses }) => uses === "./.github/actions/setup");
    const last = steps.at(-1);

    return {
      job,
      restores: setup.some((step) => step.with?.["turbo-cache"] !== "false"),
      saves:
        last?.uses === "./.github/actions/save-turbo-cache" &&
        last.if === undefined &&
        setup.some(
          ({ id }) =>
            id !== undefined &&
            last.with?.["key"] === `\${{ steps.${id}.outputs.turbo-cache-key }}`,
        ),
    };
  });

await test("each job that restores Turbo's cache saves it in its last step", async () => {
  const directory = ".github/workflows";

  const jobs = await Promise.all(
    (await readdir(directory)).map(async (file) => {
      // oxlint-disable-next-line effecttsgo/unstable-api-usage -- effect is pinned, so its parser changes only in a pull request that runs this test.
      const parsed = Yaml.parse(await readFile(join(directory, file), "utf8"));
      const workflow = Schema.decodeUnknownSync(Workflow)(Result.getOrThrow(parsed));

      return cacheUse(workflow).map((use) => ({ file, ...use }));
    }),
  ).then((lists) => lists.flat());

  assert.ok(jobs.some(({ restores, saves }) => restores && saves));
  assert.deepEqual(
    jobs.filter(({ restores, saves }) => restores !== saves),
    [],
    'End the job with the save-turbo-cache action, or give the setup action turbo-cache: "false".',
  );
});

await test("a job that forgets to save Turbo's cache, or may skip it, is noticed", () => {
  const job = (...steps: ReadonlyArray<object>) => cacheUse({ jobs: { job: { steps } } })[0]?.saves;

  const setup = { id: "setup", uses: "./.github/actions/setup" };

  const save = {
    uses: "./.github/actions/save-turbo-cache",
    with: { key: "${{ steps.setup.outputs.turbo-cache-key }}", runs: 1 },
  };

  assert.equal(job(setup, { run: "pnpm check" }, save), true);
  assert.equal(job(setup, { run: "pnpm check" }), false);
  assert.equal(job(setup, save, { run: "pnpm check" }), false);
  assert.equal(job(setup, { ...save, if: "always()" }), false);
  assert.equal(job({ uses: setup.uses }, save), false);
});
