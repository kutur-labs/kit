import { type ESTree, defineRule } from "@oxlint/plugins";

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

// The places where a namespace's name is read by types alone: a qualified name, `typeof`, and the
// clauses that name an interface.
const typeParents = new Set<ESTree.Node["type"]>([
  "TSClassImplements",
  "TSInterfaceHeritage",
  "TSQualifiedName",
  "TSTypeQuery",
]);

const isReadByTypes = ({ parent }: ESTree.Node): boolean => {
  if (parent === null) return false;

  if (parent.type === "MemberExpression") return isReadByTypes(parent);

  // `export { type looks }` and `export type { looks }`.
  if (parent.type === "ExportSpecifier") {
    return (
      parent.exportKind === "type" ||
      (parent.parent.type === "ExportNamedDeclaration" && parent.parent.exportKind === "type")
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
    const reports = (source: ESTree.StringLiteral) =>
      namesStyleModule(source.value) && !styleModule.test(context.filename);

    return {
      ImportDeclaration({ importKind, source, specifiers }) {
        if (importKind === "type" || !reports(source)) return;

        for (const node of specifiers) {
          if (
            node.type === "ImportNamespaceSpecifier" &&
            context.sourceCode
              .getDeclaredVariables(node)
              .some(({ references }) =>
                references.some(({ identifier }) => !isReadByTypes(identifier)),
              )
          ) {
            context.report({ node, messageId: "import", data: { source: source.value } });
          }
        }
      },
      ExportAllDeclaration(node) {
        if (node.exported !== null && node.exportKind !== "type" && reports(node.source)) {
          context.report({ node, messageId: "export", data: { source: node.source.value } });
        }
      },
    };
  },
});
