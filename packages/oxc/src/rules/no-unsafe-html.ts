import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

const unsafeProperties: ReadonlySet<string> = new Set(["innerHTML", "outerHTML"]);

const unsafeMethods: ReadonlySet<string> = new Set([
  "insertAdjacentHTML",
  "createContextualFragment",
]);

const documentWriteMethods: ReadonlySet<string> = new Set(["write", "writeln"]);

const propertyNameOf = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed) return node.property.type === "Identifier" ? node.property.name : undefined;

  return node.property.type === "Literal" ? String(node.property.value) : undefined;
};

const isDocumentReference = (node: ESTree.Expression): boolean =>
  (node.type === "Identifier" && node.name === "document") ||
  (node.type === "MemberExpression" && propertyNameOf(node) === "document");

export const noUnsafeHtml = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow DOM and JSX sinks that parse raw HTML strings.",
    },
    schema: [],
    messages: {
      property:
        "Assignment to `{{name}}` parses raw HTML and opens an XSS sink. Fix: set `textContent`, build DOM nodes or render through a component.",
      call: "Call to `{{name}}` parses raw HTML and opens an XSS sink. Fix: build DOM nodes or render through a component.",
      jsx: "`dangerouslySetInnerHTML` renders raw HTML and opens an XSS sink. Fix: render structured elements instead.",
    },
  },
  createOnce(context) {
    return {
      AssignmentExpression(node) {
        if (node.left.type !== "MemberExpression") return;

        const name = propertyNameOf(node.left);

        if (name !== undefined && unsafeProperties.has(name)) {
          context.report({ node, messageId: "property", data: { name } });
        }
      },
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression") return;

        const method = propertyNameOf(node.callee);

        if (method === undefined) return;

        if (unsafeMethods.has(method)) {
          context.report({ node, messageId: "call", data: { name: method } });

          return;
        }

        if (documentWriteMethods.has(method) && isDocumentReference(node.callee.object)) {
          context.report({ node, messageId: "call", data: { name: `document.${method}` } });
        }
      },
      JSXAttribute(node) {
        if (node.name.type === "JSXIdentifier" && node.name.name === "dangerouslySetInnerHTML") {
          context.report({ node, messageId: "jsx" });
        }
      },
    };
  },
});
