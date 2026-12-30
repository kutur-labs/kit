import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { delimiter, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import { releaseSteps } from "./release.ts";
import { readWorkflow } from "./workflow-yaml.ts";

const runFile = promisify(execFile);
const script = resolve("scripts/release.ts");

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
  // Every version is in the registry until the version pull request raises some.
  assert.deepEqual(releaseSteps(4, planOf()), { changesets: true, publish: false });
});

// In prerelease mode the notes of a merged version pull request are still counted.
await test("a prerelease and a tag other than latest are refused, with changesets or without", () => {
  for (const changesets of [0, 1]) {
    assert.throws(() => releaseSteps(changesets, planOf(ui, { ...ui, tag: "alpha" })), /\["tag"\]/);
    assert.throws(
      () => releaseSteps(changesets, planOf(ui, { ...ui, version: "0.2.0-alpha.0" })),
      /\["version"\]/,
    );
  }
});

await test("the pending command prints the outputs that the plan job hands on", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/release-test-");
  t.after(() => rm(root, { recursive: true, force: true }));

  const changeset = join(root, "bin/changeset");
  await mkdir(dirname(changeset), { recursive: true });
  await mkdir(join(root, ".changeset"));

  // Stands in for `changeset publish-plan --output <file>`, which asks the registry through pnpm.
  await writeFile(
    changeset,
    [
      "#!/bin/sh",
      '[ $# -eq 3 ] && [ "$1 $2" = "publish-plan --output" ] || exit 64',
      `printf '%s' '${planOf(ui)}' > "$3"`,
    ].join("\n"),
    { mode: 0o755 },
  );

  const env: NodeJS.ProcessEnv = {
    PATH: [resolve(root, "bin"), dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter),
    HOME: root,
  };

  const result = await runFile(process.execPath, [script, "pending"], { cwd: root, env });
  assert.equal(result.stdout, "changesets=false\npublish=true\n");

  await assert.rejects(
    runFile(process.execPath, [script, "nothing"], { cwd: root, env }),
    /Expected pending/,
  );
  await assert.rejects(
    runFile(process.execPath, [script, "pending", "extra"], { cwd: root, env }),
    /Expected pending/,
  );
});

const { jobs } = await readWorkflow(
  ".github/workflows/release.yml",
  Schema.Struct({
    jobs: Schema.Record(
      Schema.String,
      Schema.Struct({
        needs: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
        if: Schema.optional(Schema.String),
        outputs: Schema.optional(Schema.Record(Schema.String, Schema.String)),
        environment: Schema.optional(Schema.String),
        permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
        steps: Schema.optional(Schema.Array(Schema.Record(Schema.String, Schema.Unknown))),
      }),
    ),
  }),
);

// With no outputs, nothing would be published and the run would be green.
await test("the plan job hands on what the pending command prints", () => {
  assert.deepEqual(jobs["plan"]?.outputs, {
    publish: "${{ steps.pending.outputs.publish }}",
  });
  assert.equal(jobs["verify"]?.if, "needs.plan.outputs.publish == 'true'");
  assert.deepEqual(
    jobs["plan"]?.steps?.find(({ id }) => id === "pending"),
    {
      id: "pending",
      shell: "bash",
      run: 'pnpm exec node scripts/release.ts pending | tee -a "$GITHUB_OUTPUT"',
    },
  );
});

await test("the publish job runs trusted publishing without a dist-tag cleanup step", () => {
  const { publish } = jobs;
  const steps = publish?.steps ?? [];
  const action = steps.findIndex(({ uses }) => String(uses).startsWith("changesets/action@"));

  assert.deepEqual(publish?.needs, ["plan", "verify"]);
  assert.equal(publish.if, "needs.plan.outputs.publish == 'true'");
  assert.equal(publish.environment, "npm");
  assert.equal(publish.permissions?.["id-token"], "write");

  const publishStep = Schema.decodeUnknownSync(
    Schema.Struct({
      id: Schema.String,
      if: Schema.optional(Schema.Unknown),
      with: Schema.Struct({ "publish-script": Schema.String }),
    }),
  )(steps[action]);

  assert.equal(publishStep.id, "publish");
  assert.equal(publishStep.if, undefined);
  assert.equal(publishStep.with["publish-script"], "pnpm release:publish");
  assert.deepEqual(steps.slice(action + 1), []);
});
