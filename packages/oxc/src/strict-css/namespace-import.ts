import { existsSync } from "node:fs";
import path from "node:path";

import { type Context, type ESTree, type SourceCode, defineRule } from "@oxlint/plugins";

import {
  isImportMeta,
  isPath,
  isRelative,
  memberName,
  posixPath,
  textOf,
} from "../rules/module-sources.ts";

// @kutur-kit/strict-css refuses this as `SC103 BuildOnlyImport`, whatever the module exports.
// test/strict-css-namespace-import.test.ts holds the rule to what the compiler refuses. `export *`
// and `import()`, which it refuses by what the module exports, are not reported.

// A style module's file, as the compiler's `include` option matches it by default.
const styleModule = /\.css\.[cm]?[jt]s$/;

// `./page.css.ts?v=2` is the style module still, and so is `./page.css.ts?raw`: the compiler reads
// the file an import names. A `#` that starts a specifier is an alias's.
const query = /(?!^)[?#].*$/;

// The start of an alias that no package's name can have, and not the `!` of a pattern that a glob
// leaves out. Any other specifier that is no path may name a package, whose modules are style
// modules only where the build compiles it.
const alias = /^(?:@\/|[^\w@./\\!-])/;

// The extensions Vite adds to a path that names no file, in its order.
const extensions = [".mjs", ".js", ".mts", ".ts"];

// The file a path names without its last extension, as `./page.css` names page.css.ts beside no
// page.css.
const withExtension = (filename: string, specifier: string) => {
  const file = path.resolve(path.dirname(filename), specifier);

  if (!isRelative(specifier) || !specifier.endsWith(".css") || existsSync(file)) return specifier;

  return `${specifier}${extensions.find((extension) => existsSync(`${file}${extension}`)) ?? ""}`;
};

const namesStyleModule = (filename: string, written: string) => {
  const specifier = withExtension(filename, written.replace(query, ""));

  return (
    styleModule.test(specifier) &&
    (isPath(specifier) || alias.test(specifier)) &&
    !/(?:^|\/)node_modules\//.test(posixPath(specifier))
  );
};

// JavaScript has no import that only types read: Vite keeps each one, read or not.
const javascript = /\.[cm]?jsx?$/;

const declarationFile = /\.d\.[cm]?ts$/;

// The places where a namespace's name is read by types alone: `typeof`, the clauses that name an
// interface, and the computed names of members that no build writes.
const typeParents = new Set<ESTree.Node["type"]>([
  "TSAbstractMethodDefinition",
  "TSAbstractPropertyDefinition",
  "TSClassImplements",
  "TSInterfaceHeritage",
  "TSMethodSignature",
  "TSPropertySignature",
  "TSTypeQuery",
  "TSTypeReference",
]);

// Whether anything but types reads a name that `node` declares.
const isReadByValue = (sourceCode: SourceCode, node: ESTree.Node): boolean =>
  sourceCode
    .getDeclaredVariables(node)
    .some(({ references }) =>
      references.some(({ identifier }) => !isReadByTypes(sourceCode, identifier)),
    );

// What reads a value, unless it is declared alone.
const declarable = new Set<ESTree.Node["type"]>([
  "ClassDeclaration",
  "MethodDefinition",
  "PropertyDefinition",
]);

// Whether a node is declared alone, by itself or by what it stands in.
const isDeclaredAlone = (node: ESTree.Node | null): boolean =>
  node !== null && (("declare" in node && node.declare === true) || isDeclaredAlone(node.parent));

// The whole of the name that a name with a dot is the start of.
const qualifiedName = (name: ESTree.TSQualifiedName): ESTree.TSQualifiedName =>
  name.parent.type === "TSQualifiedName" ? qualifiedName(name.parent) : name;

const isReadByTypes = (sourceCode: SourceCode, node: ESTree.Node): boolean => {
  const { parent } = node;

  if (parent === null) return false;

  // `looks.card`, of a value or an interface's base.
  if (parent.type === "MemberExpression") return isReadByTypes(sourceCode, parent);

  // `looks.a.b`, of a type or of `import b = looks.a.b`.
  if (parent.type === "TSQualifiedName") {
    const whole = qualifiedName(parent);

    return whole.parent.type !== "TSImportEqualsDeclaration" || isReadByTypes(sourceCode, whole);
  }

  // The alias holds the value where a value reads it, and always where it is exported or in a
  // namespace, for which Vite keeps the import whatever reads the alias.
  if (parent.type === "TSImportEqualsDeclaration") {
    return parent.parent.type === "Program" && !isReadByValue(sourceCode, parent);
  }

  // `export { type looks }` and `export type { looks }`.
  if (parent.type === "ExportSpecifier") {
    return (
      parent.exportKind === "type" ||
      (parent.parent.type === "ExportNamedDeclaration" && parent.parent.exportKind === "type")
    );
  }

  // `declare class Card extends looks.Base {}`, and the computed name of a member that is declared
  // alone. Vite keeps an accessor's, declared or not.
  return typeParents.has(parent.type) || (declarable.has(parent.type) && isDeclaredAlone(parent));
};

// A value without what its types add, which is gone before Vite reads a glob.
const untyped = (node: ESTree.Node): ESTree.Node =>
  node.type === "TSAsExpression" ||
  node.type === "TSSatisfiesExpression" ||
  node.type === "TSNonNullExpression"
    ? untyped(node.expression)
    : node;

// What an option of a glob is given, which Vite takes as a literal alone. A minifier's `!0` is one.
const literalOf = (written: ESTree.Node) => {
  const node = untyped(written);

  if (node.type === "UnaryExpression" && node.operator === "!") {
    return node.argument.type === "Literal" ? !node.argument.value : undefined;
  }

  return node.type === "Literal" ? node.value : textOf(node);
};

const optionOf = (options: ESTree.Node | undefined, name: string) => {
  const given = options === undefined ? undefined : untyped(options);

  for (const property of given?.type === "ObjectExpression" ? given.properties : []) {
    if (property.type !== "Property") continue;

    const key = property.key.type === "Identifier" ? property.key.name : textOf(property.key);

    if (key === name) return literalOf(property.value);
  }

  return undefined;
};

// Each pattern that one with lists stands for, as `./{a,b}.css.{ts,js}`.
const patternsIn = (pattern: string): ReadonlyArray<string> => {
  const [, start = "", list, end = ""] = /^(.*?)\{([^{}]*)\}(.*)$/.exec(pattern) ?? [];

  return list === undefined
    ? [pattern]
    : list.split(",").flatMap((part) => patternsIn(`${start}${part}${end}`));
};

const keepsImports = ({ options: [options] }: Context) =>
  !(options instanceof Object && "verbatimModuleSyntax" in options) ||
  options["verbatimModuleSyntax"] !== false;

export const namespaceImport = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow a style module of @kutur-kit/strict-css taken as a namespace outside a style module: the build refuses it.",
    },
    // `verbatimModuleSyntax` as the app's tsconfig.json sets it: off, Vite takes an import that
    // nothing or only types read out of a TypeScript file.
    schema: [
      {
        type: "object",
        properties: { verbatimModuleSyntax: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ verbatimModuleSyntax: true }],
    messages: {
      import:
        'Import what this module draws by name, as `import { card } from "{{source}}"`, or its types with `import type`. The build of @kutur-kit/strict-css refuses a style module imported as a namespace (SC103), since a compiled one does not hold every export.',
      export:
        'Hand on by name what a view draws, as `export { card } from "{{source}}"`, or make this module a style module (*.css.ts), which hands on anything. The build of @kutur-kit/strict-css refuses a namespace of a style module here (SC103), since a compiled one does not hold every export.',
      glob: 'Name the export this glob takes, as `import: "card"`. The build of @kutur-kit/strict-css refuses the namespace that an eager glob makes of each style module "{{source}}" matches (SC103), since a compiled one does not hold every export.',
    },
  },
  createOnce(context) {
    // A build reads no declaration file.
    const isRead = () =>
      !styleModule.test(context.filename) && !declarationFile.test(context.filename);

    // Nor anything inside `declare module`.
    const reports = ({ parent, source }: ESTree.ImportDeclaration | ESTree.ExportAllDeclaration) =>
      parent.type === "Program" && isRead() && namesStyleModule(context.filename, source.value);

    return {
      ImportDeclaration(declaration) {
        if (declaration.importKind === "type" || !reports(declaration)) return;

        for (const node of declaration.specifiers) {
          if (
            node.type === "ImportNamespaceSpecifier" &&
            (javascript.test(context.filename) ||
              keepsImports(context) ||
              isReadByValue(context.sourceCode, node))
          ) {
            context.report({
              node,
              messageId: "import",
              data: { source: declaration.source.value },
            });
          }
        }
      },
      ExportAllDeclaration(node) {
        if (node.exported !== null && node.exportKind !== "type" && reports(node)) {
          context.report({ node, messageId: "export", data: { source: node.source.value } });
        }
      },
      CallExpression({ callee: called, arguments: [patterns, options], optional }) {
        const callee = untyped(called);

        if (
          memberName(callee) !== "glob" ||
          callee.type !== "MemberExpression" ||
          !isImportMeta(callee.object) ||
          // Vite leaves a call with `?.` as it is.
          optional ||
          callee.optional ||
          optionOf(options, "eager") !== true ||
          // Vite takes an empty name as none.
          ![undefined, "", "*"].some((name) => name === optionOf(options, "import")) ||
          !isRead()
        ) {
          return;
        }

        const given = patterns === undefined ? undefined : untyped(patterns);

        for (const node of given?.type === "ArrayExpression" ? given.elements : [given]) {
          const source = node === null || node === undefined ? undefined : textOf(untyped(node));

          if (
            node !== null &&
            node !== undefined &&
            source !== undefined &&
            patternsIn(source).some((pattern) => namesStyleModule(context.filename, pattern))
          ) {
            context.report({ node, messageId: "glob", data: { source } });
          }
        }
      },
    };
  },
});
