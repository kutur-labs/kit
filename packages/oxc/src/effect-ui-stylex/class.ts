import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { exportOf, type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { kit } from "./components.ts";
import { elementOf } from "./parts.ts";

const isSx = (node: ESTree.Node, imports: Imports) =>
  node.type === "CallExpression" && exportOf(node.callee, imports, kit) === "sx";

// Whether a class token can hold what `sx(...)` returned: the call, or one behind a condition, as
// in `isOpen && sx(styles.open)`.
const holdsSx = (node: ESTree.Node, imports: Imports): boolean => {
  if (node.type === "LogicalExpression") {
    return holdsSx(node.left, imports) || holdsSx(node.right, imports);
  }

  if (node.type === "ConditionalExpression") {
    return holdsSx(node.consequent, imports) || holdsSx(node.alternate, imports);
  }

  return isSx(node, imports);
};

// A call that sets an element's class: `.class(...)`, `.attr("class", ...)` or
// `.attrs({ class: ... })`. Effect UI's `class` is `attr("class", ...)`, so each replaces the
// class the builder had.
const setsClass = (node: ESTree.Node): node is ESTree.CallExpression => {
  if (node.type !== "CallExpression") return false;

  const { callee } = node;
  const [first] = node.arguments;

  const method =
    callee.type === "MemberExpression" && !callee.computed && callee.property.type === "Identifier"
      ? callee.property.name
      : undefined;

  if (method === "attr") return first?.type === "Literal" && first.value === "class";

  if (method === "attrs") {
    return (
      first?.type === "ObjectExpression" &&
      first.properties.some(
        (property) => property.type === "Property" && keyOf(property) === "class",
      )
    );
  }

  return method === "class";
};

export const classRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep one class call per element, with its StyleX styles in one sx(...) call, and no stylex.props.",
    },
    schema: [],
    messages: {
      oneCall:
        "Pass every style of this element to one sx(...) call, conditions included. StyleX resolves properties that two styles set only within one call; between two calls the stylesheet's order picks.",
      oneClass:
        "Pass every class of this element to one .class(...) call. Effect UI keeps the last class a builder gets, so this call replaces the classes before it. A styled part adds its own class when the element is built and keeps it either way.",
      stylexRuntime:
        "Use sx(...) from @kutur-kit/effect-ui-stylex, which returns the class for .class(...). A styled part resolves the classes sx made with its own styles; a class from stylex.props or stylex.attrs stays beside them, and the stylesheet's order picks between the two for a property both set.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // The call before `node` in the chain of one element: the receiver of a method, as `h.div` in
    // `h.div.children(...)`, or the builder a part or a view function took.
    const before = (node: ESTree.CallExpression) => {
      const { callee } = node;
      const isChained = callee.type === "MemberExpression" && callee.object.type !== "Identifier";

      return isChained ? callee.object : elementOf(context.sourceCode, node);
    };

    // Whether the builder `node` evaluates to already has a class.
    const hasClass = (node: ESTree.Node | undefined): boolean =>
      node?.type === "CallExpression" && (setsClass(node) || hasClass(before(node)));

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        const runtime = exportOf(node.callee, imports, "@stylexjs/stylex");

        // A result the code throws away, as in a compile guard, reaches no element.
        if (
          (runtime === "props" || runtime === "attrs") &&
          node.parent.type !== "ExpressionStatement"
        ) {
          context.report({ node, messageId: "stylexRuntime" });
        }

        if (!setsClass(node)) return;

        // At the method's name: the call itself starts where the element's whole chain does.
        if (hasClass(before(node))) {
          const at = node.callee.type === "MemberExpression" ? node.callee.property : node;

          context.report({ node: at, messageId: "oneClass" });
        }

        const calls = node.arguments.filter((token) => holdsSx(token, imports));

        for (const token of calls.slice(1)) context.report({ node: token, messageId: "oneCall" });
      },
    };
  },
});
