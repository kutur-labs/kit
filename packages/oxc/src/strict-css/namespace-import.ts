import { type ESTree, defineRule } from "@oxlint/plugins";

import { isPath, posixPath } from "../rules/module-sources.ts";

// @kutur-kit/strict-css refuses namespace imports and re-exports of style modules as SC103.
const styleModule = /\.css\.[cm]?[jt]s$/;

// Strip query or fragment suffixes (`./page.css.ts?v=2`), keeping a leading `#` alias intact.
const query = /(?!^)[?#].*$/;

// Non-package aliases (`@/`, `~/`, `$lib/`, `#`). Other bare specifiers may name a package.
const alias = /^(?:@\/|[^\w@./\\!-])/;

const inNodeModules = /(?:^|\/)node_modules\//;

const declarationFile = /\.d\.[cm]?ts$/;

const namesStyleModule = (written: string) => {
  const specifier = written.replace(query, "");

  return (
    styleModule.test(specifier) &&
    (isPath(specifier) || alias.test(specifier)) &&
    !inNodeModules.test(posixPath(specifier))
  );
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
    const isChecked = () =>
      !styleModule.test(context.filename) && !declarationFile.test(context.filename);

    const reports = ({ parent, source }: ESTree.ImportDeclaration | ESTree.ExportAllDeclaration) =>
      parent.type === "Program" && isChecked() && namesStyleModule(source.value);

    return {
      ImportDeclaration(declaration) {
        if (declaration.importKind === "type" || !reports(declaration)) return;

        for (const node of declaration.specifiers) {
          if (node.type === "ImportNamespaceSpecifier") {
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
