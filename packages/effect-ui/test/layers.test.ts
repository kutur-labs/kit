// The package is one, so its layers are held here: the design knows no component, what draws
// nothing (the preset, the audit and what they share) knows neither, and a component reaches
// another by the names it exports. The lint rule `effect-ui-stylex-layers` held the same.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const src = path.join(import.meta.dirname, "../src");

const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((file) =>
  file.endsWith(".ts"),
);

// The layer of a module by its place under `src`.
const layerOf = (file: string) =>
  file.startsWith("design/")
    ? "design"
    : file.startsWith("components/")
      ? "component"
      : "mechanism";

// Each import and re-export of a module that names a file: how it is written, and the file.
const importsOf = (file: string) =>
  Array.from(
    readFileSync(path.join(src, file), "utf8").matchAll(
      /^(import|export)\s+((?:type\s+)?(?:\*\s+as\s+\w+|\w+|\{[^}]*\}|\*))?\s*(?:from\s+)?"(\.[^"]*)";$/gm,
    ),
    ([, keyword = "", names = "", source = ""]) => ({
      file,
      keyword,
      names,
      target: path.join(path.dirname(file), source),
    }),
  );

const all = files.flatMap(importsOf);

const crossing = (from: string, to: string) =>
  all
    .filter(({ file, target }) => layerOf(file) === from && layerOf(target) === to)
    .map(({ file, target }) => `${file} -> ${target}`);

describe("the layers of src", () => {
  it("reads the imports of every module", () => {
    expect(files.length).toBeGreaterThan(90);
    expect(all.length).toBeGreaterThan(200);
    expect(crossing("component", "design").length).toBeGreaterThan(40);
  });

  it("keeps the design from the components", () => {
    expect(crossing("design", "component")).toEqual([]);
  });

  it("keeps what draws nothing from the design and the components", () => {
    expect([...crossing("mechanism", "design"), ...crossing("mechanism", "component")]).toEqual([]);
  });

  // No namespace, default or side-effect import, and no `export *`: what a component takes of
  // another, or hands on of it, is named where it is taken. A style module hands on a recipe
  // another component's element is drawn with, as an accordion's trigger is a collapsible's.
  it("has a component take from another by name", () => {
    expect(
      all
        .filter(
          ({ file, target, keyword, names }) =>
            layerOf(file) === "component" &&
            layerOf(target) === "component" &&
            // A view module and its own style module are one component.
            target.replace(/\.css\.ts$/, ".ts") !== file.replace(/\.css\.ts$/, ".ts") &&
            (!/^(?:type\s+)?\{/.test(names) || (keyword === "export" && !file.endsWith(".css.ts"))),
        )
        .map(({ file, target, names }) => `${file}: ${names} from ${target}`),
    ).toEqual([]);
  });
});
