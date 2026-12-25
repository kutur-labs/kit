import { type ESTree, type SourceCode, defineRule } from "@oxlint/plugins";

import { isPath, posixPath } from "../rules/module-sources.ts";

// @kutur-kit/strict-css refuses this as `SC103 BuildOnlyImport`, whatever the module exports.
// What it accepts is not reported: an import only types read, which is gone before the compiler
// sees the module, and `export *` and `import()`, which it refuses by what the module exports.

// A style module's file, as the compiler's `include` option matches it by default.
const styleModule = /\.css\.[cm]?[jt]s$/;

// `./page.css.ts?v=2` is the style module still. A `#` that starts a specifier is an alias's.
const query = /(?!^)[?#].*$/;

// The queries that ask Vite for the file's text, its address or a worker in place of the module, as
// the compiler reads them.
const asset = /[?&](?:raw|url|inline|no-inline|worker|sharedworker)(?:[&=]|$)/;

// The prefixes of an alias that no package's name can have. Any other specifier that is no path
// may name a package, whose modules are style modules only where the build compiles it.
const alias = /^(?:@\/|~\/|#)/;

const namesStyleModule = (specifier: string) =>
  styleModule.test(specifier.replace(query, "")) &&
  !asset.test(specifier) &&
  (isPath(specifier) || alias.test(specifier)) &&
  !/(?:^|\/)node_modules\//.test(posixPath(specifier));

// JavaScript has no import that only types read: Vite keeps each one, read or not.
const javascript = /\.[cm]?jsx?$/;

const declarationFile = /\.d\.[cm]?ts$/;

// The places where a namespace's name is read by types alone: a qualified name, `typeof`, the
// clauses that name an interface, and the computed names of members that no build writes.
const typeParents = new Set<ESTree.Node["type"]>([
  "TSAbstractMethodDefinition",
  "TSAbstractPropertyDefinition",
  "TSClassImplements",
  "TSInterfaceHeritage",
  "TSMethodSignature",
  "TSPropertySignature",
  "TSQualifiedName",
  "TSTypeQuery",
]);

// Whether anything but types reads a name that `node` declares.
const isReadByValue = (sourceCode: SourceCode, node: ESTree.Node): boolean =>
  sourceCode
    .getDeclaredVariables(node)
    .some(({ references }) =>
      references.some(({ identifier }) => !isReadByTypes(sourceCode, identifier)),
    );

const isReadByTypes = (sourceCode: SourceCode, node: ESTree.Node): boolean => {
  const { parent } = node;

  if (parent === null) return false;

  // `looks.card`, of a value, of a type or of `import card = looks.card`.
  if (
    parent.type === "MemberExpression" ||
    (parent.type === "TSQualifiedName" && parent.parent.type === "TSImportEqualsDeclaration")
  ) {
    return isReadByTypes(sourceCode, parent);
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

  // `declare class Card extends looks.Base {}`.
  if (parent.type === "ClassDeclaration") return parent.declare === true;

  // The computed name of a member that is declared alone, or in a class that is.
  if (parent.type === "PropertyDefinition" || parent.type === "MethodDefinition") {
    const { parent: declaration } = parent.parent;

    return (
      (parent.type === "PropertyDefinition" && parent.declare === true) ||
      (declaration?.type === "ClassDeclaration" && declaration.declare === true)
    );
  }

  return typeParents.has(parent.type);
};

export const namespaceImport = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow a style module of @kutur-kit/strict-css taken as a namespace outside a style module: the build refuses it.",
    },
    schema: [],
    messages: {
      import:
        'Import what this module draws by name, as `import { card } from "{{source}}"`, or its types with `import type`. The build of @kutur-kit/strict-css refuses a style module imported as a namespace (SC103), since a compiled one does not hold every export.',
      export:
        'Hand on by name what a view draws, as `export { card } from "{{source}}"`, or make this module a style module (*.css.ts), which hands on anything. The build of @kutur-kit/strict-css refuses a namespace of a style module here (SC103), since a compiled one does not hold every export.',
    },
  },
  createOnce(context) {
    // A build reads no declaration file, and nothing inside `declare module`.
    const reports = ({ parent, source }: ESTree.ImportDeclaration | ESTree.ExportAllDeclaration) =>
      parent.type === "Program" &&
      namesStyleModule(source.value) &&
      !styleModule.test(context.filename) &&
      !declarationFile.test(context.filename);

    return {
      ImportDeclaration(declaration) {
        if (declaration.importKind === "type" || !reports(declaration)) return;

        for (const node of declaration.specifiers) {
          if (
            node.type === "ImportNamespaceSpecifier" &&
            (javascript.test(context.filename) || isReadByValue(context.sourceCode, node))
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
    };
  },
});
