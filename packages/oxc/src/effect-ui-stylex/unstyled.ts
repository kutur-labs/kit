import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf } from "../rules/imports.ts";
import { styledBy, themedIn, upstreamOf } from "./components.ts";

export const unstyled = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require @effect/ui-kit components to be drawn through their @kutur-kit/effect-ui-stylex function.",
    },
    schema: [],
    messages: {
      styled:
        "Draw a styled {{name}} in place of @effect/ui-kit's: {{name}} from {{themed}}, or for a look of your own the result of {{styled}}({{name}}, styles) from @kutur-kit/effect-ui-stylex, called once at module scope. Both take the arguments {{name}} takes, and add each part's styles for its state and the CSS @effect/ui-kit leaves to the app, such as a dialog backdrop that covers the page. Keep {{name}} itself where a call names the component, such as Story.parts or givenChild.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    return {
      Program(program) {
        imports = importsOf(program);
      },
      // Only a call draws the component. Passed on as a value it names the component, to `styled`
      // itself, `Story.parts`, a Scene's `givenChild` or `$.send`.
      CallExpression(node) {
        const name = upstreamOf(node.callee, imports);

        if (name === undefined) return;

        context.report({
          node: node.callee,
          messageId: "styled",
          data: { name, styled: styledBy.get(name) ?? "", themed: themedIn(name) },
        });
      },
    };
  },
});
