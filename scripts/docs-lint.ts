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

const classes = (message: string, violates: (tokens: readonly string[], tag: string) => boolean) =>
  check(
    message,
    (element, tag) => {
      const value = literal(element, "className");

      return (
        value !== undefined && !attribute(element, "style") && violates(value.split(/\s+/u), tag)
      );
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

const normalize = (text: string) => text.trim().replace(/\s+/gu, " ").toLowerCase();

export default definePlugin({
  meta: { name: "docs" },
  rules: {
    "dynamic-viewport": classes(
      "Use min-h-dvh so the page fits when mobile browser controls are visible.",
      (tokens) => tokens.includes("min-h-screen") && !tokens.includes("min-h-dvh"),
    ),
    "minmax-fr-tracks": classes(
      "Use minmax(0,1fr) for flexible grid columns so long content cannot widen the grid.",
      (tokens) =>
        tokens.some((token) => /(?:^|:)grid-cols-\[(?:[^\]]*_)?1fr(?:_[^\]]*)?\]$/u.test(token)),
    ),
    "reduced-motion-scroll": classes(
      "Use motion-safe:scroll-smooth or add motion-reduce:scroll-auto.",
      (tokens) => tokens.includes("scroll-smooth") && !tokens.includes("motion-reduce:scroll-auto"),
    ),
    "visible-focus": classes(
      "Keep the focus outline or add a visible focus style such as focus-visible:ring-2.",
      (tokens, tag) =>
        ["a", "button", "input", "select", "textarea"].includes(tag) &&
        tokens.some((token) => /^(?:focus(?:-visible)?:)?outline-none$/u.test(token)) &&
        tokens.every((token) => !/^focus(?:-visible)?:(?!outline-none$)/u.test(token)),
    ),
    "label-in-name": check(
      "Include the visible text in aria-label so voice commands can use it.",
      (element, tag) => {
        if ((tag !== "button" && tag !== "a") || attribute(element, "aria-labelledby"))
          return false;
        const label = literal(element, "aria-label");
        const [child] = element.children;

        return (
          label !== undefined &&
          element.children.length === 1 &&
          child?.type === "JSXText" &&
          !normalize(label).includes(normalize(child.value))
        );
      },
    ),
    "stable-live-region": check(
      "Keep the live region mounted and conditionally render its contents so updates are announced.",
      (element, tag) => {
        const parent = element.parent;

        if (
          parent.type !== "LogicalExpression" ||
          parent.operator !== "&&" ||
          parent.right !== element
        )
          return false;

        return attribute(element, "aria-live")
          ? literal(element, "aria-live") === "polite"
          : literal(element, "role") === "status" ||
              (tag === "output" && !attribute(element, "role"));
      },
    ),
    "no-paste-block": check("Remove the onPaste handler that only cancels paste.", blocksPaste),
  },
});
