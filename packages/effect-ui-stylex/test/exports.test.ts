// Every module of src/components and src/design is an entry of the package under its own name,
// and so are the mechanism's modules an app imports and src/testing.ts: `exports` names its
// source for the workspace, and `publishConfig.exports` its build, types first. A component added
// without both is missing from the published package, which test:packed finds much later.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");

// The modules of a directory of src/, as `[name, path under src/]`.
const modulesOf = (directory: string) =>
  readdirSync(path.join(root, "src", directory))
    .filter((file) => file.endsWith(".ts"))
    .map((file) => {
      const name = file.slice(0, -".ts".length);

      return [name, `${directory}/${name}`] as const;
    });

// The mechanism keeps audit.ts behind /testing and internal/ to itself, so its entries are named.
const mechanism = ["compiled", "style", "vite"].map((name) => [name, `mechanism/${name}`] as const);

const modules = [
  ...modulesOf("components"),
  ...modulesOf("design"),
  ...mechanism,
  ["testing", "testing"] as const,
].sort(([one], [other]) => (one < other ? -1 : 1));

// The stylesheet ships as source: no build writes it.
const stylesheet = ["./reset.css", "./src/mechanism/reset.css"] as const;

const Built = Schema.Struct({ types: Schema.String, default: Schema.String });

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    exports: Schema.Record(Schema.String, Schema.String),
    publishConfig: Schema.Struct({
      exports: Schema.Record(Schema.String, Schema.Union([Schema.String, Built])),
    }),
  }),
);

const manifest = Schema.decodeSync(Manifest)(readFileSync(path.join(root, "package.json"), "utf8"));

it("exports every module of src/ from its source", () => {
  expect(modulesOf("mechanism").map(([name]) => name)).toEqual(
    expect.arrayContaining(mechanism.map(([name]) => name)),
  );
  expect(manifest.exports).toEqual(
    Object.fromEntries([
      ...modules.map(([name, file]) => [`./${name}`, `./src/${file}.ts`]),
      stylesheet,
    ]),
  );
});

it("publishes every module of src/ from its build, types first", () => {
  const built = Object.entries(manifest.publishConfig.exports).filter(
    ([name]) => name !== stylesheet[0],
  );

  expect(manifest.publishConfig.exports[stylesheet[0]]).toBe(stylesheet[1]);
  expect(built).toEqual(
    modules.map(([name, file]) => [
      `./${name}`,
      { types: `./dist/${file}.d.ts`, default: `./dist/${file}.js` },
    ]),
  );
  expect(built.map(([, entry]) => Object.keys(entry))).toEqual(
    modules.map(() => ["types", "default"]),
  );
});
