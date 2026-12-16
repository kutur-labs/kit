// The boundary between the core and the binding for effect/ui. Only the modules under
// src/effect-ui import effect/ui, at run time or in types, and no other module of the package
// imports one of those: an app of another renderer that imports the core loads nothing of
// effect/ui, and its checker reads none of its declarations.
//
// The imports are read off each file's syntax tree, with the parser the build uses: an
// `import type`, a re-export, an `import("…")` in a type and a dynamic import are imports
// here, and the name of the module in a comment or a sentence is not.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { Predicate, Schema } from "effect";
import { parseSync, Visitor } from "vite";
import { describe, expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");

const binding = "src/effect-ui/";

// What a file imports, as its specifiers are written.
const importsOf = (file: string): ReadonlyArray<string> => {
  const parsed = parseSync(file, readFileSync(path.join(root, file), "utf8"));

  if (parsed.errors.length > 0) throw new Error(`${file} does not parse.`);

  const found = [
    ...parsed.module.staticImports.map((entry) => entry.moduleRequest.value),
    ...parsed.module.staticExports.flatMap((entry) =>
      entry.entries.flatMap((member) =>
        member.moduleRequest === null ? [] : [member.moduleRequest.value],
      ),
    ),
  ];

  // What the module record leaves out: an import in a type, and one made when the code runs.
  // An import whose specifier is made when it runs names no file here: the evaluators import
  // the style modules they are given, which are an app's.
  const named = (source: { readonly type: string; readonly value?: unknown }): void => {
    if (source.type === "Literal" && Predicate.isString(source.value)) found.push(source.value);
  };

  new Visitor({
    ImportExpression: (node) => {
      named(node.source);
    },
    TSImportType: (node) => {
      named(node.source);
    },
  }).visit(parsed.program);

  return found;
};

const filesOf = (directory: string): ReadonlyArray<string> =>
  readdirSync(path.join(root, directory), { recursive: true, withFileTypes: true }).flatMap(
    (entry) =>
      entry.isFile() && entry.name.endsWith(".ts")
        ? [path.relative(root, path.join(entry.parentPath, entry.name))]
        : [],
  );

const sources = [...filesOf("src"), "client.d.ts"];

const graph = new Map(sources.map((file) => [file, importsOf(file)]));

const isEffectUi = (specifier: string): boolean =>
  specifier === "effect/ui" || specifier.startsWith("effect/ui/");

// A relative specifier as the file it names. The sources import each other by file name.
const resolved = (from: string, specifier: string): string | undefined =>
  specifier.startsWith(".") ? path.join(path.dirname(from), specifier) : undefined;

// The first chain of imports from a file to one that imports effect/ui or is the binding's,
// as the files it passes through: `undefined` where there is none.
const reaches = (file: string, seen = new Set<string>()): ReadonlyArray<string> | undefined => {
  if (seen.has(file)) return undefined;

  seen.add(file);

  if (file.startsWith(binding)) return [file];

  for (const specifier of graph.get(file) ?? []) {
    if (isEffectUi(specifier)) return [file, specifier];

    const next = resolved(file, specifier);
    const chain = next === undefined ? undefined : reaches(next, seen);

    if (chain !== undefined) return [file, ...chain];
  }

  return undefined;
};

// What the package exports, as its sources: the modules a consumer can import.
const manifest = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ exports: Schema.Record(Schema.String, Schema.String) })),
)(readFileSync(path.join(root, "package.json"), "utf8"));

const entries = Object.entries(manifest.exports).map(
  ([subpath, source]) => [subpath, path.normalize(source)] as const,
);

// What loading a file loads: the modules it imports for a value. An import of types is gone
// when the file is built.
const loadsOf = (file: string): ReadonlyArray<string> => {
  const parsed = parseSync(file, readFileSync(path.join(root, file), "utf8"));

  return [
    ...parsed.module.staticImports.flatMap((entry) =>
      entry.entries.length === 0 || entry.entries.some((member) => !member.isType)
        ? [entry.moduleRequest.value]
        : [],
    ),
    ...parsed.module.staticExports.flatMap((entry) =>
      entry.entries.flatMap((member) =>
        member.moduleRequest === null || member.isType ? [] : [member.moduleRequest.value],
      ),
    ),
  ];
};

// Every source a file loads, itself among them.
const loaded = (file: string, seen = new Set<string>()): ReadonlySet<string> => {
  if (seen.has(file)) return seen;

  seen.add(file);

  for (const specifier of loadsOf(file)) {
    const next = resolved(file, specifier);

    if (next !== undefined) loaded(next, seen);
  }

  return seen;
};

// The imports a graph of literals cannot follow: `import(name)`, and a module required through
// `createRequire`.
const unfollowed = (file: string): ReadonlyArray<string> => {
  const parsed = parseSync(file, readFileSync(path.join(root, file), "utf8"));
  const found: Array<string> = [];

  new Visitor({
    ImportExpression: (node) => {
      if (node.source.type !== "Literal") found.push(`${file}: import of a computed specifier`);
    },
  }).visit(parsed.program);

  return [
    ...found,
    ...(graph.get(file) ?? []).flatMap((specifier) =>
      specifier === "node:module" || specifier === "module" ? [`${file}: ${specifier}`] : [],
    ),
  ];
};

describe("what the graph of imports cannot follow", () => {
  // The Playwright host loads the bundled page program by a specifier it makes when it runs, so
  // that Vite, which transforms the module for Vitest's page too, does not bundle it there.
  it("is in the two evaluators and the audit's Playwright host alone", () => {
    expect(sources.flatMap((file) => unfollowed(file))).toEqual([
      "src/Audit.ts: import of a computed specifier",
      "src/internal/evaluator-node.ts: import of a computed specifier",
      "src/internal/evaluator-node.ts: node:module",
      "src/internal/evaluator-vite.ts: node:module",
    ]);
  });

  it("is reached by no entry a view or a style module imports", () => {
    const evaluators = ["src/internal/evaluator-node.ts", "src/internal/evaluator-vite.ts"];

    const reaching = entries
      .filter(([, source]) => evaluators.some((evaluator) => loaded(source).has(evaluator)))
      .map(([subpath]) => subpath);

    expect(reaching).toEqual(["./vite"]);
  });
});

it("keeps Effect CLI and Schema out of Vite config loading", () => {
  const dependencies = (entry: string) =>
    [...loaded(entry)].flatMap((file) =>
      loadsOf(file).filter((name) => name.startsWith("effect/cli/") || name === "effect/Schema"),
    );

  expect(dependencies("src/bin.ts")).toEqual(
    expect.arrayContaining(["effect/cli/Command", "effect/Schema"]),
  );
  expect(dependencies("src/Vite.ts")).toEqual([]);
});

describe("the colors a build reads", () => {
  // The evaluator of colors and the check of contrast are the build's: no part of a page, and a
  // style module that makes a look loads neither. The compiler alone imports the check.
  it.each(["src/internal/color.ts", "src/internal/contrast.ts", "src/internal/owed.ts"])(
    "%s is loaded by the plugin's entry alone",
    (module) => {
      expect(
        entries.filter(([, source]) => loaded(source).has(module)).map(([subpath]) => subpath),
      ).toEqual(["./vite"]);
    },
  );

  // The checks of what else a reader is owed read the app as the check of contrast does.
  it.each([
    ["src/internal/contrast.ts", ["src/internal/compiler.ts", "src/internal/owed.ts"]],
    ["src/internal/owed.ts", ["src/internal/compiler.ts"]],
  ])("are checked by %s, which the compiler alone imports", (module, importers) => {
    expect(
      sources.filter((file) =>
        (graph.get(file) ?? []).some((specifier) => resolved(file, specifier) === module),
      ),
    ).toEqual(importers);
  });
});

describe("what a view loads with the binding", () => {
  it("is the core's runtime alone: the drawing, the error and the join of two overrides", () => {
    const files = ["src/effect-ui/Style.ts", "src/effect-ui/Render.ts"].flatMap((file) => [
      ...loaded(file),
    ]);

    expect([...new Set(files)].sort()).toEqual([
      "src/Drawing.ts",
      "src/StyleError.ts",
      "src/effect-ui/Render.ts",
      "src/effect-ui/Style.ts",
      "src/internal/drawable.ts",
      "src/internal/none.ts",
    ]);
  });

  it("is none of the modules a style module is written with", () => {
    const authoring = ["src/Look.ts", "src/Css.ts", "src/Recipe.ts", "src/internal/properties.ts"];

    expect(
      sources
        .filter((file) => file.startsWith(binding))
        .flatMap((file) => authoring.filter((module) => loaded(file).has(module))),
    ).toEqual([]);
  });
});

describe("the core and the binding for effect/ui", () => {
  it("exports the binding under ./effect-ui, and the core beside it", () => {
    expect(entries.filter(([, source]) => source.startsWith(binding))).toEqual([
      ["./effect-ui/Render", "src/effect-ui/Render.ts"],
      ["./effect-ui/Style", "src/effect-ui/Style.ts"],
    ]);
    // Every other export is a source this test reads.
    expect(entries.filter(([, source]) => !graph.has(source))).toEqual([]);
  });

  it.each(
    [...entries, ["the command", "src/bin.ts"] as const].filter(
      ([, source]) => !source.startsWith(binding),
    ),
  )("%s reaches nothing of effect/ui, in its imports or its types", (_, source) => {
    expect(reaches(source)).toBeUndefined();
  });

  it("holds every source outside the binding to that, exported or not", () => {
    expect(
      sources.filter((file) => !file.startsWith(binding)).flatMap((file) => reaches(file) ?? []),
    ).toEqual([]);
  });

  // The two above pass for a reader that finds no import at all. This one fails for it: the
  // binding does import effect/ui, its seal in types alone, and its `Style` reaches the core.
  it("reads the binding's imports, those of types among them", () => {
    expect(reaches("src/effect-ui/internal/sealed.ts", new Set())).toBeDefined();
    expect((graph.get("src/effect-ui/internal/sealed.ts") ?? []).filter(isEffectUi)).toEqual([
      "effect/ui/html/Html",
      "effect/ui/View",
    ]);
    expect((graph.get("src/effect-ui/Render.ts") ?? []).filter(isEffectUi)).toEqual([
      "effect/ui/Renderer",
      "effect/ui/MessageLog",
    ]);
    expect(graph.get("src/effect-ui/Style.ts")).toContain("../Drawing.ts");
    // A file the graph does not hold would be read as one that imports nothing.
    expect(
      [...graph].flatMap(([file, specifiers]) =>
        specifiers.flatMap((specifier) => {
          const next = resolved(file, specifier);

          return next === undefined || graph.has(next) ? [] : [`${file} -> ${specifier}`];
        }),
      ),
    ).toEqual([]);
  });
});

describe("the audit", () => {
  const isAudit = (file: string) =>
    file === "src/Audit.ts" || file.startsWith("src/internal/audit/");

  // Test code: an app that imports any other module of the package loads none of it.
  it("is loaded by its own entry alone", () => {
    expect(
      entries.filter(([, source]) => [...loaded(source)].some(isAudit)).map(([subpath]) => subpath),
    ).toEqual(["./Audit"]);
  });

  // The page's program is bundled whole into the script a page is given: of the package's other
  // modules it takes the color math and what a flash is, which the build's checks share.
  it("runs a page program that imports nothing of the package but the audit's, color.ts and flash.ts", () => {
    const page = sources.filter((file) => file.startsWith("src/internal/audit/page/"));

    const outside = page.flatMap((file) =>
      (graph.get(file) ?? []).flatMap((specifier) => {
        const next = resolved(file, specifier);

        return next === undefined ||
          isAudit(next) ||
          next === "src/internal/color.ts" ||
          next === "src/internal/flash.ts"
          ? []
          : [`${file} -> ${next}`];
      }),
    );

    expect(page.length).toBeGreaterThan(10);
    expect(outside).toEqual([]);
  });
});
