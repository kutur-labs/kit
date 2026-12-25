import fs from "node:fs";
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
import { type ViteGlob, canTake, filesOf } from "./vite-glob.ts";

// @kutur-kit/strict-css refuses this as `SC103 BuildOnlyImport`, whatever the module exports.
// test/strict-css-namespace-import.test.ts holds the rule to what `vite build` refuses, and lists the
// forms where the two differ: those reported beside a build that passes, and those left alone.
// `export *` and `import()`, which the compiler refuses by what the module exports, are not reported.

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

  if (!isRelative(specifier) || !specifier.endsWith(".css") || fs.existsSync(file))
    return specifier;

  return `${specifier}${extensions.find((extension) => fs.existsSync(`${file}${extension}`)) ?? ""}`;
};

const namesStyleModule = (filename: string, written: string) => {
  const specifier = withExtension(filename, written.replace(query, ""));

  return (
    styleModule.test(specifier) &&
    (isPath(specifier) || alias.test(specifier)) &&
    !inNodeModules.test(posixPath(specifier))
  );
};

const inNodeModules = /(?:^|\/)node_modules\//;

// JavaScript has no import that only types read, and Vite hands a .cts file on with its types: each
// import stays, read or not.
const keepsEveryImport = /\.(?:[cm]?jsx?|cts)$/;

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
  node.type === "TSInstantiationExpression" ||
  node.type === "TSNonNullExpression" ||
  node.type === "TSSatisfiesExpression" ||
  node.type === "TSTypeAssertion"
    ? untyped(node.expression)
    : node;

// A value with what its types add around it.
const typed = (node: ESTree.Node): ESTree.Node =>
  node.parent === null || untyped(node.parent) === node.parent ? node : typed(node.parent);

type LiteralValue = string | number | bigint | boolean | RegExp | null | undefined;

// What an option of a glob is given, which Vite takes as a literal alone. A minifier's `!0` is one.
const literalOf = (written: ESTree.Node): LiteralValue => {
  const node = untyped(written);

  if (node.type === "UnaryExpression" && node.operator === "!") {
    const negated = literalOf(node.argument);

    return negated === undefined ? undefined : !negated;
  }

  return node.type === "Literal" ? node.value : textOf(node);
};

// Of an option written twice the last is the one.
const optionOf = (options: ESTree.Node | undefined, name: string) => {
  const given = options === undefined ? undefined : untyped(options);
  let option: LiteralValue;

  for (const property of given?.type === "ObjectExpression" ? given.properties : []) {
    if (property.type !== "Property") continue;

    const { computed, key } = property;
    const written = !computed && key.type === "Identifier" ? key.name : textOf(untyped(key));

    if (written === name) option = literalOf(property.value);
  }

  return option;
};

// Whether an eager glob takes each module as a namespace: it names no export, where an empty name
// is none and the older option `as` takes the default one.
const takesNamespace = (options: ESTree.Node | undefined) => {
  const as = optionOf(options, "as");
  const name = optionOf(options, "import") || (as === "raw" || as === "url" ? "default" : "*");

  return optionOf(options, "eager") === true && name === "*";
};

// Whether a glob is all that `Object.keys` is given: Vite then writes the paths and no import.
const isReadForKeys = (glob: ESTree.CallExpression) => {
  const { parent: call } = typed(glob);

  if (call?.type !== "CallExpression" || call.optional || call.arguments.length !== 1) return false;

  const callee = untyped(call.callee);

  if (callee.type !== "MemberExpression" || callee.optional || memberName(callee) !== "keys") {
    return false;
  }

  const object = untyped(callee.object);

  return object.type === "Identifier" && object.name === "Object";
};

const styleEndings = ["js", "ts", "mjs", "mts", "cjs", "cts"].map((each) => `.css.${each}`);

// Whether the import that Vite writes for a file a glob matches is one of a style module. It names
// the file by its path from the linted one, where a `#` starts a fragment, and is resolved to the
// file a symbolic link points to.
const isStyleFile = (filename: string, file: string) => {
  const directory = path.dirname(filename);
  const named = path.relative(directory, file).replace(query, "");
  const resolved = path.resolve(directory, named);

  return styleModule.test(fs.existsSync(resolved) ? fs.realpathSync(resolved) : named);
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
      unlocated:
        'Name the export this glob takes, as `import: "card"`, write its patterns relative to this file, or leave style modules out with "!**/*.css.*". From this file alone, "{{source}}" may match a style module, and the build of @kutur-kit/strict-css refuses the namespace that an eager glob makes of one (SC103).',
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
            (keepsEveryImport.test(context.filename) ||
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
      CallExpression(call) {
        const [patterns, options] = call.arguments;
        const callee = untyped(call.callee);

        if (
          memberName(callee) !== "glob" ||
          callee.type !== "MemberExpression" ||
          !isImportMeta(untyped(callee.object)) ||
          // Vite leaves a call with `?.` as it is.
          call.optional ||
          callee.optional ||
          !takesNamespace(options) ||
          isReadForKeys(call) ||
          !isRead()
        ) {
          return;
        }

        const given = patterns === undefined ? undefined : untyped(patterns);

        const written = (given?.type === "ArrayExpression" ? given.elements : [given]).flatMap(
          (node) => {
            const source = node === null || node === undefined ? undefined : textOf(untyped(node));

            return node === null || node === undefined || source === undefined
              ? []
              : [{ node, source }];
          },
        );

        const glob: ViteGlob = {
          filename: context.filename,
          patterns: written.map(({ source }) => source),
          base: String(optionOf(options, "base") || ""),
          exhaustive: optionOf(options, "exhaustive") === true,
          caseSensitive: optionOf(options, "caseSensitive") !== false,
        };

        const files = filesOf(glob);

        for (const [index, { node, source }] of written
          .filter(({ source }) => !source.startsWith("!"))
          .entries()) {
          if (files === undefined) {
            if (canTake(glob, source, styleEndings)) {
              context.report({ node, messageId: "unlocated", data: { source } });
            }
          } else if (files[index]?.some((file) => isStyleFile(context.filename, file)) === true) {
            context.report({ node, messageId: "glob", data: { source } });
          }
        }
      },
    };
  },
});
