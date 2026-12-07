// Every component of src/components is an entry of the package under its own name, and its
// style module under that name with `.css`: an app's style module reads a component's recipes
// and contracts there. So are the design's modules, the preset and src/testing.ts. `exports`
// names each one's source for the workspace, and `publishConfig.exports` its build, types first.
// A component added without both is missing from the published package.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");

// A component's two modules, as `[name, path under src/]`.
const components = readdirSync(path.join(root, "src/components"))
  .filter((file) => file.endsWith(".ts"))
  .map((file) => {
    const name = file.slice(0, -".ts".length);

    return [name, `components/${name}`] as const;
  });

// The design's entries are named: a style module is entered without its `.css`.
const design = [
  ["conds", "design/conds.css"],
  ["facts", "design/facts.css"],
  ["icons", "design/icons"],
  ["looks", "design/looks.css"],
  ["tokens", "design/tokens.css"],
] as const;

const modules = [
  ...components,
  ...design,
  ["testing", "testing"] as const,
  ["vite", "vite"] as const,
].sort(([one], [other]) => (one < other ? -1 : 1));

// The reset stylesheet ships as source, and the compiled stylesheet is the build's.
const stylesheets = [
  ["./reset.css", "./src/reset.css"],
  ["./strict.css", "./dist/strict.css"],
] as const;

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

const isStylesheet = (name: string) => stylesheets.some(([entry]) => entry === name);

it("has a style module beside every component", () => {
  const views = components.filter(([name]) => !name.endsWith(".css")).map(([name]) => name);

  expect(views).not.toEqual([]);
  expect(components.map(([name]) => name)).toEqual(
    expect.arrayContaining(views.map((name) => `${name}.css`)),
  );
});

it("exports every module from its source", () => {
  expect(manifest.exports).toEqual(
    Object.fromEntries([
      ...modules.map(([name, file]) => [`./${name}`, `./src/${file}.ts`]),
      ...stylesheets,
    ]),
  );
});

it("publishes every module from its build, types first", () => {
  const built = Object.entries(manifest.publishConfig.exports).filter(
    ([name]) => !isStylesheet(name),
  );

  for (const [name, file] of stylesheets) expect(manifest.publishConfig.exports[name]).toBe(file);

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
