import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import * as Schema from "effect/Schema";

import { pruneCache } from "./turbo-cache.ts";
import { readWorkflow } from "./workflow-yaml.ts";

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
      const workflow = await readWorkflow(join(directory, file), Workflow);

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
