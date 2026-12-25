import type { ESTree, Visitor } from "@oxlint/plugins";

/**
 * A place where a file names another module, with the specifier as written. `named` is true for
 * an import declaration that binds named exports alone, as `import { a, type B } from "./c.ts"`.
 */
export type ModuleSource = Readonly<{ source: string; node: ESTree.Node; named: boolean }>;

// A literal, or a template without expressions, which names a module as a literal does. A literal
// that is no string, as in `import(1)`, reads as text that names no module.
export const textOf = (node: ESTree.Node | undefined) => {
  if (node?.type === "Literal") return String(node.value);

  return node?.type === "TemplateLiteral" && node.expressions.length === 0
    ? (node.quasis[0]?.value.cooked ?? undefined)
    : undefined;
};

/** Whether a node is `import.meta`. */
export const isImportMeta = (node: ESTree.Node) =>
  node.type === "MetaProperty" && node.meta.name === "import" && node.property.name === "meta";

/** The name of a member read with a dot, as `glob` in `import.meta.glob`. */
export const memberName = (node: ESTree.Node) =>
  node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier"
    ? node.property.name
    : undefined;

// Vite's and Node's loaders on `import.meta`. A glob names every file it matches.
const metaLoaders = new Set(["glob", "resolve"]);

// The Vitest and Jest calls that load or replace a module by its specifier.
const testLoaders = new Set([
  "doMock",
  "doUnmock",
  "importActual",
  "importMock",
  "mock",
  "requireActual",
  "requireMock",
  "unmock",
]);

const testRunners = new Set(["jest", "vi", "vitest"]);

/**
 * Whether a call's first argument names a module: `require`, `require.resolve`, a function
 * `createRequire` returns, `import.meta.glob`, `import.meta.resolve`, and the loaders of `vi` and
 * `jest`.
 */
const loads = (callee: ESTree.Node): boolean => {
  if (callee.type === "Identifier") return callee.name === "require";

  if (callee.type === "CallExpression") {
    return callee.callee.type === "Identifier" && callee.callee.name === "createRequire";
  }

  const name = memberName(callee);

  if (callee.type !== "MemberExpression" || name === undefined) return false;

  const { object } = callee;

  if (isImportMeta(object)) return metaLoaders.has(name);

  if (object.type === "Identifier" && testRunners.has(object.name)) return testLoaders.has(name);

  return name === "resolve" && loads(object);
};

/**
 * A visitor that hands `visit` every module a file names with a literal: static and type-only
 * imports, re-exports, `import()`, `import("…")` types, `import x = require("…")`, the calls
 * `loads` lists and `new URL("…", import.meta.url)`. `import.meta.glob` hands each of its
 * patterns as written, so a rule reads `./*.ts` as a module named `*`. A specifier computed at
 * run time names no module a rule can read.
 */
export const moduleSources = (visit: (found: ModuleSource) => void): Visitor => {
  const found = (node: ESTree.Node | undefined | null, named = false) => {
    const source = textOf(node ?? undefined);

    if (node !== undefined && node !== null && source !== undefined) {
      visit({ source, node, named });
    }
  };

  return {
    ImportDeclaration(node) {
      found(
        node.source,
        node.specifiers.length > 0 &&
          node.specifiers.every(
            (specifier) =>
              specifier.type === "ImportSpecifier" &&
              (specifier.imported.type === "Literal"
                ? specifier.imported.value
                : specifier.imported.name) !== "default",
          ),
      );
    },
    ExportNamedDeclaration(node) {
      found(node.source);
    },
    ExportAllDeclaration(node) {
      found(node.source);
    },
    ImportExpression(node) {
      found(node.source);
    },
    TSImportType(node) {
      found(node.source);
    },
    TSExternalModuleReference(node) {
      found(node.expression);
    },
    CallExpression(node) {
      if (!loads(node.callee)) return;

      const [first] = node.arguments;

      // `import.meta.glob` takes one pattern or a list of them.
      for (const argument of first?.type === "ArrayExpression" ? first.elements : [first]) {
        found(argument);
      }
    },
    NewExpression(node) {
      const [path, base] = node.arguments;

      if (
        node.callee.type === "Identifier" &&
        node.callee.name === "URL" &&
        base !== undefined &&
        memberName(base) === "url" &&
        base.type === "MemberExpression" &&
        isImportMeta(base.object)
      ) {
        found(path);
      }
    },
  };
};

/** A file name with `/` between its segments, whichever the platform wrote. */
export const posixPath = (path: string) => path.replaceAll("\\", "/");

// A path from the root of a file system: `/a`, `C:/a`, or either as a `file:` URL.
const absolute = /^(?:file:\/\/)?(?:\/(?=[A-Za-z]:\/))?(\/|[A-Za-z]:\/)/;

/** Whether a specifier is a path from the importing file, not a package or an alias. */
export const isRelative = (specifier: string) => /^\.\.?(?:[/\\]|$)/.test(specifier);

/** Whether a specifier is a path from the root of a file system, as a path or a `file:` URL. */
export const isAbsolute = (specifier: string) => absolute.test(posixPath(specifier));

/** Whether a specifier names a file by its path, not a package or an alias. */
export const isPath = (specifier: string) => isRelative(specifier) || isAbsolute(specifier);

/**
 * The file a path specifier names from `file`, both with `/` between segments. The segments are
 * joined as text, so a path with a Windows drive resolves like any other. An absolute specifier
 * names the same file from any `file`.
 */
export const resolveFrom = (file: string, specifier: string) => {
  const path = posixPath(specifier);
  const [prefix, root] = absolute.exec(path) ?? [];

  const from =
    prefix === undefined || root === undefined
      ? [...file.split("/").slice(0, -1), ...path.split("/")]
      : `${root}${path.slice(prefix.length)}`.split("/");

  const segments: Array<string> = [];

  for (const segment of from) {
    if (segment === "..") segments.pop();
    else if (segment !== "." && (segment !== "" || segments.length === 0)) segments.push(segment);
  }

  return segments.join("/");
};
