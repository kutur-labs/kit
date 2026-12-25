import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import * as Schema from "effect/Schema";

import { pendingChangesets, releaseSteps, versionPackages, selectTags } from "./release.ts";

await test("stable patches and linked alphas can ship together without replaying old notes", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/channels-");
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = (file: string, value: string) => writeFile(join(root, file), value);
  const get = (file: string) => readFile(join(root, file), "utf8");
  await mkdir(join(root, ".changeset/pre"), { recursive: true });
  await put("package.json", JSON.stringify({ name: "fixture", private: true }));
  await put("pnpm-workspace.yaml", "packages:\n  - packages/*\n");
  await put(
    ".changeset/config.json",
    JSON.stringify({
      fixed: [["access", "audit"]],
      changelog: "@changesets/cli/changelog",
      format: false,
    }),
  );
  await put(".changeset/pre.json", JSON.stringify({ mode: "pre", tag: "alpha" }));

  for (const name of ["ui", "access", "audit"]) {
    await mkdir(join(root, "packages", name), { recursive: true });
    await put(
      "packages/" + name + "/package.json",
      JSON.stringify({ name, version: name === "ui" ? "0.1.0" : "0.1.0-alpha.6" }),
    );
  }

  await put(".changeset/pre/old.md", "---\naccess: minor\n---\nOld note");
  await put(".changeset/ui.md", "---\nui: patch\n---\nNew button");
  await put(".changeset/access.md", "---\naccess: patch\n---\nNew permission");
  await versionPackages(root);

  const parse = Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
  );

  const version = async (name: string) =>
    parse(await get("packages/" + name + "/package.json")).version;

  assert.equal(await version("ui"), "0.1.1");
  assert.equal(await version("access"), "0.1.0-alpha.7");
  assert.equal(await version("audit"), "0.1.0-alpha.7");
  assert.match(await get("packages/ui/CHANGELOG.md"), /New button/);
  assert.doesNotMatch(await get("packages/access/CHANGELOG.md"), /Old note/);
  assert.match(await get(".changeset/pre/access.md"), /New permission/);
  await assert.rejects(get(".changeset/ui.md"), { code: "ENOENT" });
  await put(".changeset/mixed.md", "---\nui: patch\naudit: patch\n---\nBoth");
  await assert.rejects(versionPackages(root), /mixed.md/);
  assert.equal(await version("ui"), "0.1.1");
});

await test("publish tags follow the version even when the registry suggests the opposite", () => {
  const plan = [
    [{ kind: "publish", access: "public", name: "ui", version: "0.1.0", tag: "alpha" }],
    [
      {
        kind: "publish",
        access: "public",
        name: "strict",
        version: "0.2.0-alpha.3",
        tag: "latest",
      },
    ],
  ];

  const result = selectTags(JSON.stringify({ version: 1, plan }));
  assert.deepEqual(
    result.plan.flat().map((pkg) => pkg.tag),
    ["latest", "alpha"],
  );
});

await test("archived prerelease notes are not pending, and a new changeset is", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/pending-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, ".changeset/pre"), { recursive: true });
  await writeFile(join(root, ".changeset/pre/old.md"), "---\naccess: minor\n---\nOld note");
  assert.deepEqual(await pendingChangesets(root), []);

  await writeFile(join(root, ".changeset/access.md"), "---\naccess: patch\n---\nNew permission");
  assert.deepEqual(
    (await pendingChangesets(root)).map(({ id }) => id),
    ["access"],
  );
});

await test("a release is verified and published only once its version pull request is merged", () => {
  const plan = (...names: string[]) =>
    JSON.stringify({
      version: 1,
      plan: names.map((name) => [
        { kind: "publish", access: "public", name, version: "0.1.1", tag: "latest" },
      ]),
    });

  assert.deepEqual(releaseSteps(0, plan("ui")), { changesets: false, publish: true });
  assert.deepEqual(releaseSteps(0, plan()), { changesets: false, publish: false });
  assert.deepEqual(releaseSteps(1, plan("ui")), { changesets: true, publish: false });
});
