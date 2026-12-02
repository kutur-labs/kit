// Every module of src/ is an entry of the package: `exports` names its source for the workspace,
// and `publishConfig.exports` its build, types first. A component added without both is missing
// from the published package, which test:packed finds much later.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");

const modules = readdirSync(path.join(root, "src"))
  .filter((file) => file.endsWith(".ts"))
  .map((file) => file.slice(0, -".ts".length))
  .sort();

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    exports: Schema.Record(Schema.String, Schema.String),
    publishConfig: Schema.Struct({
      exports: Schema.Record(
        Schema.String,
        Schema.Struct({ types: Schema.String, default: Schema.String }),
      ),
    }),
  }),
);

const manifest = Schema.decodeSync(Manifest)(readFileSync(path.join(root, "package.json"), "utf8"));

it("exports every module of src/ from its source", () => {
  expect(manifest.exports).toEqual(
    Object.fromEntries(modules.map((name) => [`./${name}`, `./src/${name}.ts`])),
  );
});

it("publishes every module of src/ from its build, types first", () => {
  expect(Object.entries(manifest.publishConfig.exports)).toEqual(
    modules.map((name) => [
      `./${name}`,
      { types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` },
    ]),
  );
  expect(Object.values(manifest.publishConfig.exports).map((entry) => Object.keys(entry))).toEqual(
    modules.map(() => ["types", "default"]),
  );
});
