import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { exportOf, type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { drawnOf } from "./components.ts";
import { elementOf } from "./parts.ts";

const stylex = "@stylexjs/stylex";

// `stylex.attrs(...)` or `stylex.props(...)`, whose result holds a class.
const isStylexAttributes = (node: ESTree.Node, imports: Imports) => {
  const runtime = node.type === "CallExpression" ? exportOf(node.callee, imports, stylex) : "";

  return runtime === "attrs" || runtime === "props";
};

// Whether the argument of `.attrs(...)` holds a class: `stylex.attrs(...)` itself, or an object
// with a `class` key or a spread of `stylex.attrs(...)`.
const holdsClass = (argument: ESTree.Node | undefined, imports: Imports) => {
  if (argument === undefined) return false;

  if (isStylexAttributes(argument, imports)) return true;

  return (
    argument.type === "ObjectExpression" &&
    argument.properties.some((property) =>
      property.type === "Property"
        ? keyOf(property) === "class"
        : isStylexAttributes(property.argument, imports),
    )
  );
};

// A call that sets an element's class: `.class(...)`, `.attr("class", ...)` or `.attrs(...)`
// with a class in it. Effect UI's `class` is `attr("class", ...)`, so each replaces the class the
// builder had.
const setsClass = (node: ESTree.Node, imports: Imports): node is ESTree.CallExpression => {
  if (node.type !== "CallExpression") return false;

  const { callee } = node;
  const [first] = node.arguments;

  const method =
    callee.type === "MemberExpression" && !callee.computed && callee.property.type === "Identifier"
      ? callee.property.name
      : undefined;

  if (method === "attr") return first?.type === "Literal" && first.value === "class";

  if (method === "attrs") return holdsClass(first, imports);

  return method === "class";
};

// What a builder is written as, under what only changes its type or guards a missing one.
const unwrapped = (node: ESTree.Node | undefined): ESTree.Node | undefined =>
  node?.type === "ChainExpression" || node?.type === "TSNonNullExpression"
    ? unwrapped(node.expression)
    : node;

export const classRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep one class call per element, and pass styles for a drawn element as its style option.",
    },
    schema: [],
    messages: {
      look: "Pass these styles as the `style` option of {{drawn}}, which applies them after its look in one stylex.attrs call. Effect UI keeps the last class a builder gets, so this call replaces the look {{drawn}} drew.",
      element:
        "Pass these styles as the `style` option of {{drawn}}. It sets the class of the element it is given, so the class this element has is replaced.",
      oneCall:
        "Pass every style of this element to one stylex.attrs(...) call, conditions included. Effect UI keeps the last class a builder gets, so this call replaces the class before it, and StyleX resolves two styles that set one property only within one call.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // The call before `node` in the chain of one element: the receiver of a method, as `h.div` in
    // `h.div.children(...)`, or the builder a part or a view function took.
    const before = (node: ESTree.CallExpression) => {
      const { callee } = node;
      const isChained = callee.type === "MemberExpression" && callee.object.type !== "Identifier";

      return unwrapped(isChained ? callee.object : elementOf(context.sourceCode, node));
    };

    // The drawn function that made the builder `node` evaluates to: `Button` for `Button(h)`, for
    // what is chained on it and for a part that took it, as `dialog.trigger(Button(h))`.
    const drawnBy = (node: ESTree.Node | undefined): string | undefined => {
      if (node?.type !== "CallExpression") return undefined;

      return drawnOf(node.callee, imports) ?? drawnBy(before(node));
    };

    // The call in the chain of `node` that sets its class, if one does.
    const classCallIn = (node: ESTree.Node | undefined): ESTree.CallExpression | undefined => {
      if (node?.type !== "CallExpression") return undefined;

      return setsClass(node, imports) ? node : classCallIn(before(node));
    };

    const nameOf = (node: ESTree.CallExpression) =>
      node.callee.type === "MemberExpression" ? node.callee.property : node;

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        const drawn = drawnOf(node.callee, imports);

        // The element a drawn function is given: its look replaces a class set on it.
        if (drawn !== undefined) {
          const given = classCallIn(unwrapped(elementOf(context.sourceCode, node)));

          if (given !== undefined) {
            context.report({ node: nameOf(given), messageId: "element", data: { drawn } });
          }

          return;
        }

        if (!setsClass(node, imports)) return;

        const earlier = before(node);
        const look = drawnBy(earlier);

        // At the method's name: the call itself starts where the element's whole chain does.
        if (look !== undefined) {
          context.report({ node: nameOf(node), messageId: "look", data: { drawn: look } });
        } else if (classCallIn(earlier) !== undefined) {
          context.report({ node: nameOf(node), messageId: "oneCall" });
        }
      },
    };
  },
});
