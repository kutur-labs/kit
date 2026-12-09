import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

const FORBIDDEN_SYMBOL_NAME = "shape";

function containsForbiddenSymbolName(name: string): boolean {
  return name.toLowerCase().includes(FORBIDDEN_SYMBOL_NAME);
}

/** Return whether an identifier names a statically accessed member owned by another value. */
function isBorrowedMemberName(node: ESTree.Node): boolean {
  const parent = node.parent;
  if (parent === null || parent.type !== "MemberExpression") return false;
  return parent.property === node && parent.computed === false;
}

// CSS and SVG properties whose names contain "shape", as a style object, React and SVG write them.
const CSS_PROPERTY = /^(?:shape(?:Outside|Margin|ImageThreshold|Rendering)|corner(?:Top|Right|Bottom|Left|Start|End|Block|Inline)*Shape)$/;

/** Return whether an identifier is a key or attribute that names a CSS or SVG property. */
function isCssPropertyName(node: ESTree.Node & { name: string }): boolean {
  const parent = node.parent;
  if (parent === null || !CSS_PROPERTY.test(node.name)) return false;
  if (parent.type === "JSXAttribute") return parent.name === node;
  return (
    (parent.type === "Property" || parent.type === "TSPropertySignature") &&
    parent.key === node &&
    parent.computed === false
  );
}

// CSS functions whose names contain "shape". A module that writes CSS exports a constructor of one
// under the function's own name, as `Css.shape` writes `shape()`.
const CSS_FUNCTION = /^shape$/;

/** Return whether an identifier is the exported binding of a constructor named for a CSS function. */
function isCssFunctionName(node: ESTree.Node & { name: string }): boolean {
  const parent = node.parent;
  if (parent === null || !CSS_FUNCTION.test(node.name)) return false;
  if (parent.type === "VariableDeclarator") {
    const declaration = parent.parent;
    return (
      parent.id === node &&
      declaration?.type === "VariableDeclaration" &&
      declaration.parent?.type === "ExportNamedDeclaration"
    );
  }
  return (
    parent.type === "FunctionDeclaration" &&
    parent.id === node &&
    parent.parent?.type === "ExportNamedDeclaration"
  );
}

/** Ban the case-insensitive substring "shape" in every JavaScript and TypeScript symbol name. */
export const noForbiddenTermInSymbolNamesRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        'Disallow the case-insensitive substring "shape" in JavaScript, TypeScript, private, and JSX symbol names.',
    },
    messages: {
      forbiddenSymbolName:
        'Rename symbol "{{name}}" for its domain role; "shape" describes structure rather than ownership.',
    },
  },
  createOnce(context) {
    const reportForbiddenSymbolName = (node: ESTree.Node & { name: string }) => {
      if (
        !containsForbiddenSymbolName(node.name) ||
        isBorrowedMemberName(node) ||
        isCssPropertyName(node) ||
        isCssFunctionName(node)
      ) {
        return;
      }
      context.report({
        node,
        messageId: "forbiddenSymbolName",
        data: { name: node.name },
      });
    };

    return {
      Identifier: reportForbiddenSymbolName,
      PrivateIdentifier: reportForbiddenSymbolName,
      JSXIdentifier: reportForbiddenSymbolName,
    };
  },
});
