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

// The docs are in English, so a word is ASCII letters and digits. Any other letter, mark or numeral
// gives no verdict (undefined). Neither does a parenthesis, since whether its text is compared
// depends on that text, nor a character reference, which the parser leaves as written.
// Punctuation, symbols and emoji only part words. For symbols that is this rule's choice, made to
// report less: WCAG's Understanding 2.5.3 counts mathematical expressions such as A>B as labels.
const words = (written: string) => {
  const found = written
    // The frame of a keycap, which leaves its digit: 1️⃣ is read as 1. Another enclosing mark stays
    // with its letter, as in i⃝, and gives no verdict.
    .replace(/(?<=[0-9#*]\uFE0F?)\u20E3/gu, "")
    // What draws nothing, such as a soft hyphen or the selector in an emoji.
    .replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    // Unicode counts one emoji, U+2139, as a letter.
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .match(/[\p{L}\p{M}\p{N}()]+|&#?\w+;/gu);

  // NFKC makes digits of ２ and ②, but not of ❷ or ½. One such as ② or ² is read only where it
  // stands alone, since 10² is not 102.
  const read = (found ?? []).map((word) =>
    /^[A-Za-z\p{Nd}]+$|^\p{No}$/u.test(word) ? word.normalize("NFKC").toLowerCase() : word,
  );

  return read.every((word) => /^[a-z0-9]+$/u.test(word)) ? read : undefined;
};

// The words of the text stand in the label in order and next to each other, as in ACT rule 2ee8b8.
// That rule leaves abbreviations out, so a word of letters may be the start of the label's word:
// "Mon" is in "Monday", but "Art" is not in "Start", nor "2" in "Page 12".
const contains = (name: readonly string[], text: readonly string[]) =>
  name.some((_, start) =>
    text.every((word, at) => {
      const named = name[start + at];

      return /[0-9]/u.test(word) ? named === word : named?.startsWith(word) === true;
    }),
  );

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

        // Without a word, the text is a symbol such as ×. So is a letter alone, such as the X of a
        // close button. A digit is a label.
        if (/^[a-z]?$/u.test(text.join(" "))) return false;

        return !contains(name, text);
      },
    ),
    "no-paste-block": check("Remove the onPaste handler that only cancels paste.", blocksPaste),
  },
});
