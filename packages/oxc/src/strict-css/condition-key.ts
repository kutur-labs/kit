import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { isAuthoringCall, objectsIn } from "./calls.ts";

// A condition's text: a state (`:hover`), a query (`@min-width:48rem`), an attribute
// (`[data-open]`), a mark (`~within(row)`) or a negation (`!:hover`). `::before` is a
// pseudo-element, which is a key of a look and no condition.
const condition = /^(?:[@[~!]|:(?!:))/;

export const conditionKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a branch of @kutur-kit/strict-css to be keyed by a value of Cond, not by the condition's text.",
    },
    schema: [],
    messages: {
      text: "Key this branch with the value Cond makes, as `[Cond.hover]` or `[facts.states.open]`. The text typed by hand is the same condition, and what its constructor checks of a mark or of an @supports value is then met when the style module runs, not here.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        if (!isAuthoringCall(node, imports)) return;

        for (const object of objectsIn(node.arguments)) {
          for (const property of object.properties) {
            if (
              property.type === "Property" &&
              !property.computed &&
              condition.test(keyOf(property) ?? "")
            ) {
              context.report({ node: property.key, messageId: "text" });
            }
          }
        }
      },
    };
  },
});
