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

// The rule gives no verdict on a text or a label where the words or their equality are a guess:
// - Whether a text in parentheses is compared depends on the text.
// - The parser leaves a character reference as written.
// - Letters without case (\p{Lo}) include those of Chinese, Japanese and Thai, which set no spaces
//   between words. A format character (\p{Cf}), such as a soft hyphen, can join or part words.
// - NFKC makes a digit of ① but not of ❶, and JavaScript offers nothing else that reads a numeral
//   outside 0-9.
// - İ is the capital of i in Turkish but not in English.
const undecided = /[\(\)\p{Lo}\p{Cf}İ]|[\p{N}--[0-9]]|&#?\w+;/v;

// Emoji, punctuation and symbols only part words. For symbols that is this rule's choice, made to
// report less: WCAG's Understanding 2.5.3 counts mathematical expressions such as A>B as labels, and
// this rule does not see their signs. Unicode counts parts of an emoji as marks (U+FE0F, U+20E3)
// and one emoji, U+2139, as a letter, so those are removed by name.
const words = (written: string): readonly string[] | undefined => {
  const text = written.normalize("NFC");

  return undecided.test(text)
    ? undefined
    : (text
        .replace(/[\p{Variation_Selector}\p{Me}]/gu, "")
        .replace(/\p{Extended_Pictographic}/gu, " ")
        .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? []);
};

// JavaScript has no case folding. After NFKD, these three steps give two letters one form where
// Unicode's full case folding does: the first maps ẞ to ß and the second ß to SS. They also give ı
// the form of i. Each word is folded alone, since the form of a sigma depends on what surrounds it.
const fold = (word: string) => word.normalize("NFKD").toLowerCase().toUpperCase().toLowerCase();

// The words of the text, in order and next to each other, as ACT rule 2ee8b8 compares them: "art"
// is not in "Start", nor "2" in "Page 12".
const contains = (name: readonly string[], text: readonly string[]) => {
  const folded = name.map(fold);

  return folded.some((_, start) => text.every((word, at) => fold(word) === folded[start + at]));
};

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
        if (text.length === 0 || /^\p{L}$/u.test(text.join(" "))) return false;

        return !contains(name, text);
      },
    ),
    "no-paste-block": check("Remove the onPaste handler that only cancels paste.", blocksPaste),
  },
});
