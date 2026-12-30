import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const Leg = Schema.Struct({
  suite: Schema.String,
  filter: Schema.String,
  tasks: Schema.String,
  browsers: Schema.String,
});

const Workflow = Schema.Struct({
  jobs: Schema.Struct({
    browser: Schema.Struct({
      strategy: Schema.Struct({ matrix: Schema.Struct({ include: Schema.Array(Leg) }) }),
    }),
    gallery: Schema.Struct({
      strategy: Schema.Struct({ matrix: Schema.Struct({ part: Schema.Array(Schema.String) }) }),
    }),
    "strict-css-mutation": Schema.Struct({
      env: Schema.Struct({ INSTALLED_BROWSERS: Schema.String }),
      steps: Schema.Array(Schema.Struct({ run: Schema.optional(Schema.String) })),
    }),
  }),
});

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    scripts: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

const TurboConfig = Schema.fromJsonString(
  Schema.Struct({
    tasks: Schema.optional(
      Schema.Record(
        Schema.String,
        Schema.Struct({ env: Schema.optional(Schema.Array(Schema.String)) }),
      ),
    ),
  }),
);

const workflow = await readWorkflow(".github/workflows/ci.yml", Workflow);

const packages = new Map<
  string,
  Readonly<{
    scripts: Record<string, string>;
    turbo: Readonly<Record<string, { readonly env?: ReadonlyArray<string> | undefined }>>;
  }>
>();

for await (const file of glob("{packages,apps}/*/package.json")) {
  const { name, scripts = {} } = Schema.decodeSync(Manifest)(await readFile(file, "utf8"));
  const turboPath = path.join(path.dirname(file), "turbo.json");

  const turbo = existsSync(turboPath)
    ? (Schema.decodeSync(TurboConfig)(await readFile(turboPath, "utf8")).tasks ?? {})
    : {};

  packages.set(`--filter=${name}`, { scripts, turbo });
}

const mutationRun = workflow.jobs["strict-css-mutation"].steps
  .map((step) => step.run)
  .find((run) => run?.includes("turbo run "));

const checks = [
  ...workflow.jobs.browser.strategy.matrix.include.flatMap(({ suite, filter, tasks }) =>
    tasks.split(" ").map((task) => ({ label: suite, filter, task })),
  ),
  ...workflow.jobs.gallery.strategy.matrix.part.map((part) => ({
    label: `gallery (${part})`,
    filter: "--filter=@kutur-kit/effect-ui-gallery",
    task: `test:browser:${part}`,
  })),
  ...(mutationRun === undefined
    ? []
    : [
        {
          label: "strict-css-mutation",
          filter: "--filter=@kutur-kit/strict-css",
          task: "test:mutation",
        },
      ]),
];

await test("every browser and mutation CI leg references existing package scripts with INSTALLED_BROWSERS", () => {
  assert.ok(mutationRun?.includes("test:mutation"), "strict-css-mutation must run test:mutation");
  assert.ok(checks.length > 0);

  for (const { label, filter, task } of checks) {
    const pkg = packages.get(filter);
    assert.ok(pkg !== undefined, `${label}: unknown package filter ${filter}`);
    assert.ok(
      pkg.scripts[task] !== undefined,
      `${label}: ${filter} has no package.json script ${task}`,
    );
    assert.ok(
      pkg.turbo[task]?.env?.includes("INSTALLED_BROWSERS") === true,
      `${label}: ${filter} turbo.json task ${task} must declare INSTALLED_BROWSERS in env`,
    );
  }
});
