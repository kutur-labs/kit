import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import { pruneCache, restoresSuite } from "./turbo-cache.ts";

const node = (taskId: string, status: string, command = "vitest run") => ({
  taskId,
  task: taskId.slice(taskId.indexOf("#") + 1),
  command,
  cache: { status },
});

const dryRun = (...tasks: ReadonlyArray<ReturnType<typeof node>>) => JSON.stringify({ tasks });

await test("a suite is restored only when each task that runs something is cached", () => {
  const nothing = node("tsconfig#build", "MISS", "<NONEXISTENT>");
  const build = node("ui#build", "HIT");

  assert.equal(restoresSuite(dryRun(nothing, build, node("ui#test:browser", "HIT"))).cached, true);
  assert.deepEqual(restoresSuite(dryRun(nothing, build, node("ui#test:browser", "MISS"))), {
    cached: false,
    tasks: 2,
    missed: ["ui#test:browser"],
  });
  assert.equal(
    restoresSuite(dryRun(node("ui#build", "MISS"), node("ui#test:browser", "HIT"))).cached,
    false,
  );
});

await test("a dry run that lists no test is not a cached suite", () => {
  assert.equal(restoresSuite(dryRun()).cached, false);
  assert.equal(restoresSuite(dryRun(node("ui#build", "HIT"))).cached, false);
  assert.throws(() => restoresSuite("turbo 2.11.17"));
  assert.throws(() => restoresSuite(dryRun(node("ui#test:browser", "SKIPPED"))));
});

await test("a job keeps the entries its runs used, and saves only when one is new", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/turbo-cache-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "cache"));
  await mkdir(join(root, "runs"));
  const files = (hash: string) => [`${hash}-manifest.json`, `${hash}-meta.json`, `${hash}.tar.zst`];
  const old = files("aaaa");
  const build = files("bbbb");
  const suite = files("cccc");
  const restored = new Set([...old, ...build, ""]);

  const summary = (name: string, ...hashes: ReadonlyArray<string>) =>
    writeFile(
      join(root, "runs", `${name}.json`),
      JSON.stringify({ tasks: hashes.map((hash) => ({ hash })) }),
    );

  for (const file of [...old, ...build]) await writeFile(join(root, "cache", file), "");
  await assert.rejects(pruneCache(root, restored), /No run summary/u);
  assert.deepEqual(await readdir(join(root, "cache")).then((names) => names.sort()), [
    ...old,
    ...build,
  ]);

  await summary("build", "bbbb");
  assert.equal((await pruneCache(root, restored)).changed, false);

  for (const file of suite) await writeFile(join(root, "cache", file), "");
  await summary("suite", "bbbb", "cccc");
  assert.equal((await pruneCache(root, restored)).changed, true);
  assert.deepEqual(await readdir(join(root, "cache")).then((names) => names.sort()), [
    ...build,
    ...suite,
  ]);
});
