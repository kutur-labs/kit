import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { keyOf } from "../rules/imports.ts";

// The attribute and the DOM properties that hold an element's class.
const names: ReadonlySet<string> = new Set(["class", "className", "classList"]);

const textOf = (node: ESTree.Node | undefined) =>
  node?.type === "Literal" ? String(node.value) : undefined;

/**
 * Whether a call of a builder's method sets the element's class: `.class(…)`,
 * `.attr("class", …)`, `.prop("className", …)`, and `.attrs({ class: … })` or `.props({ … })`
 * with one of those keys.
 */
const setsClass = (call: ESTree.CallExpression): boolean => {
  const { callee } = call;

  if (callee.type !== "MemberExpression" || callee.computed) return false;

  if (callee.property.type !== "Identifier") return false;

  const method = callee.property.name;
  const [first] = call.arguments;

  if (method === "class") return true;

  if (method === "attr" || method === "prop") return names.has(textOf(first) ?? "");

  return (
    (method === "attrs" || method === "props") &&
    first?.type === "ObjectExpression" &&
    first.properties.some(
      (property) => property.type === "Property" && names.has(keyOf(property) ?? ""),
    )
  );
};

// The call a chained call is made on: `h.div.class("a")` for `h.div.class("a").id("x")`.
const before = (call: ESTree.CallExpression): ESTree.CallExpression | undefined => {
  const { callee } = call;

  return callee.type === "MemberExpression" && callee.object.type === "CallExpression"
    ? callee.object
    : undefined;
};

export const elementClass = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Set an element's class in one call of its chain." },
    schema: [],
    messages: {
      twice:
        "Set this element's class once, as .class(a, b). An earlier call of this chain sets it too: `class` adds its tokens to what is there and `attr` replaces it, so what the element ends with is the order of the two calls.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (!setsClass(node)) return;

        for (let earlier = before(node); earlier !== undefined; earlier = before(earlier)) {
          if (setsClass(earlier)) {
            context.report({ node: node.callee, messageId: "twice" });

            return;
          }
        }
      },
    };
  },
});
