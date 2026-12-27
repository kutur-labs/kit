// The legs of ci.yml's `browser` job: what each runs of its package's scripts. Turbo passes over a
// task that the package has no script for, so a leg that names one would pass having run nothing.
import assert from "node:assert/strict";
import { glob, readFile } from "node:fs/promises";
import { test } from "node:test";

import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const Leg = Schema.Struct({ suite: Schema.String, filter: Schema.String, tasks: Schema.String });

const Workflow = Schema.Struct({
  jobs: Schema.Struct({
    browser: Schema.Struct({
      strategy: Schema.Struct({ matrix: Schema.Struct({ include: Schema.Array(Leg) }) }),
    }),
  }),
});

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    scripts: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

const legs = (await readWorkflow(".github/workflows/ci.yml", Workflow)).jobs.browser.strategy.matrix
  .include;

// The scripts of each package of the workspace, by the filter that names it.
const scripts = new Map<string, Readonly<Record<string, string>>>();

for await (const file of glob("{packages,apps}/*/package.json")) {
  const { name, scripts: own = {} } = Schema.decodeSync(Manifest)(await readFile(file, "utf8"));

  scripts.set(`--filter=${name}`, own);
}

const runs = legs.flatMap(({ suite, filter, tasks }) =>
  tasks.split(" ").map((task) => ({ suite, filter, task })),
);

await test("each leg runs scripts of its package, and no two legs run one", () => {
  assert.ok(runs.length > 0);
  assert.deepEqual(
    runs.filter(({ filter, task }) => scripts.get(filter)?.[task] === undefined),
    [],
  );

  const named = runs.map(({ filter, task }) => `${filter} ${task}`);

  assert.deepEqual(
    named.filter((run, index) => named.indexOf(run) !== index),
    [],
  );
});

// packages/effect-ui/test/parts.test.ts holds that the parts and the dev-server tests are the
// package's whole `test:browser`.
await test("ui's legs run each part of its browser suite, its dev-server tests and its packed test", () => {
  const filter = "--filter=@kutur-kit/ui";
  const own = Object.keys(scripts.get(filter) ?? {});

  assert.deepEqual(
    runs
      .filter((run) => run.filter === filter)
      .map(({ task }) => task)
      .sort(),
    [
      ...own.filter((script) => /^test:browser:part-\d+$/.test(script)),
      "test:browser:dev",
      "test:packed",
    ].sort(),
  );
});
