import assert from "node:assert/strict";
import { test } from "node:test";

import { releaseSteps } from "./release.ts";

const planOf = (...releases: Array<{ name: string; version: string; tag: string }>) =>
  JSON.stringify({
    version: 1,
    plan: releases.map((release) => [{ kind: "publish", access: "public", ...release }]),
  });

const ui = { name: "ui", version: "0.1.1", tag: "latest" };

await test("a release is verified and published only once its version pull request is merged", () => {
  assert.deepEqual(releaseSteps(0, planOf(ui)), { changesets: false, publish: true });
  assert.deepEqual(releaseSteps(0, planOf()), { changesets: false, publish: false });
  assert.deepEqual(releaseSteps(1, planOf(ui)), { changesets: true, publish: false });
});

await test("a prerelease and a tag other than latest are not published", () => {
  assert.throws(() => releaseSteps(0, planOf(ui, { ...ui, tag: "alpha" })), /\["tag"\]/);
  assert.throws(
    () => releaseSteps(0, planOf(ui, { ...ui, version: "0.2.0-alpha.0" })),
    /\["version"\]/,
  );
});
