import type { ESTree } from "@oxlint/plugins";

import { definePlugin, defineRule } from "@oxlint/plugins";

type Element = ESTree.JSXElement;

const attribute = (element: Element, name: string) =>
  element.openingElement.attributes.find(
    (item): item is ESTree.JSXAttribute => item.type === "JSXAttribute" && item.name.name === name,
  );

const literal = (element: Element, name: string) => {
  const value = attribute(element, name)?.value;

  return value?.type === "Literal" ? String(value.value) : undefined;
};

const check = (
  message: string,
  violates: (element: Element, tag: string) => boolean,
  includeLink = false,
) =>
  defineRule({
    meta: { type: "problem", schema: [], messages: { violation: message } },
    createOnce(context) {
      return {
        JSXElement(node) {
          const { name, attributes } = node.openingElement;

          if (
            name.type !== "JSXIdentifier" ||
            (!/^[a-z]/u.test(name.name) && !(includeLink && name.name === "Link"))
          )
            return;

          if (attributes.some((item) => item.type === "JSXSpreadAttribute")) return;

          if (violates(node, name.name))
            context.report({ node: node.openingElement, messageId: "violation" });
        },
      };
    },
  });

const classes = (message: string, violates: (tokens: readonly string[]) => boolean) =>
  check(
    message,
    (element) => {
      const value = literal(element, "className");

      return value !== undefined && !attribute(element, "style") && violates(value.split(/\s+/u));
    },
    true,
  );

const blocksPaste = (element: Element) => {
  const handler = attribute(element, "onPaste")?.value;

  if (handler?.type !== "JSXExpressionContainer") return false;
  const fn = handler.expression;

  if (fn.type !== "ArrowFunctionExpression" && fn.type !== "FunctionExpression") return false;
  const [event] = fn.params;

  if (event?.type !== "Identifier") return false;
  const body = fn.body;

  const statement =
    body?.type === "BlockStatement" && body.body.length === 1 ? body.body[0] : undefined;

  const call = statement?.type === "ExpressionStatement" ? statement.expression : body;

  return (
    call?.type === "CallExpression" &&
    call.callee.type === "MemberExpression" &&
    call.callee.object.type === "Identifier" &&
    call.callee.object.name === event.name &&
    !call.callee.computed &&
    call.callee.property.name === "preventDefault"
  );
};

// WCAG 2.5.3 compares neither case, punctuation nor symbols. Unicode counts parts of an emoji as
// marks (U+FE0F, U+20E3) and one emoji, U+2139, as a letter, so those are removed by name. A
// digit in a circle is that digit. Only letters and digits are normalized, since NFKC spells a
// symbol such as № out as letters. Whether a text in parentheses is compared depends on the text,
// and the parser leaves a character reference as written, so a text with either gives no verdict.
const words = (text: string) =>
  /[()]|&#?\w+;/u.test(text)
    ? undefined
    : (
        text
          .replace(/[\p{Variation_Selector}\p{Me}]/gu, "")
          .replace(/\p{Extended_Pictographic}/gu, " ")
          .replace(/[\p{L}\p{M}\p{N}]+/gu, (word) => word.normalize("NFKC"))
          .toLowerCase()
          .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? []
      ).join(" ");

export default definePlugin({
  meta: { name: "docs" },
  rules: {
    "dynamic-viewport": classes(
      "Use min-h-dvh so the page fits when mobile browser controls are visible.",
      (tokens) => tokens.includes("min-h-screen") && !tokens.includes("min-h-dvh"),
    ),
    "label-in-name": check(
      "Include the visible text in aria-label so voice commands can use it.",
      (element, tag) => {
        if ((tag !== "button" && tag !== "a") || attribute(element, "aria-labelledby"))
          return false;
        const label = literal(element, "aria-label");
        const [child] = element.children;

        // An empty aria-label names nothing, so the text is the name.
        if (!label?.trim() || element.children.length !== 1 || child?.type !== "JSXText")
          return false;

        const name = words(label);
        const text = words(child.value);

        if (name === undefined || text === undefined) return false;

        // A letter alone is a symbol, such as the X of a close button. A digit is a label.
        return !/^\p{L}$/u.test(text) && !name.includes(text);
      },
    ),
    "no-paste-block": check("Remove the onPaste handler that only cancels paste.", blocksPaste),
  },
});
