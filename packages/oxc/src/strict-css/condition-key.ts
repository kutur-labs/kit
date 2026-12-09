import { defineRule, type ESTree } from "@oxlint/plugins";

import { type Imported, importsOf, keyOf } from "../rules/imports.ts";
import { aliasesIn, isAuthoringCall, objectsIn, textIn, textOf } from "./calls.ts";

// A condition's text: a state (`:hover`), a query (`@min-width:48rem`), an attribute
// (`[data-open]`), a mark (`~within(row)`) or a negation (`!:hover`). `::before` is a
// pseudo-element, which is a key of a look and no condition.
const condition = /^(?:[@[~!]|:(?!:))/;

// A pseudo-element with a name in it: a highlight's, a part's or a view transition's. Its key is
// made from the name by `Highlight.pseudoElement`, `ShadowPart.pseudoElement` or
// `ViewTransition.pseudoElement`.
const named = /^::(?:highlight|part|view-transition-(?:group|group-children|image-pair|old|new))\(/;

export const conditionKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a branch of @kutur-kit/strict-css to be keyed by a value of Cond, not by the condition's text, and a pseudo-element with a name by its constructor.",
    },
    schema: [],
    messages: {
      text: "Key this branch with the value Cond makes, as `[Cond.hover]` or `[facts.states.open]`. The text typed by hand is the same condition, and what its constructor checks of a mark or of an @supports value is then met when the style module runs, not here.",
      named:
        'Key this pseudo-element with the value its constructor makes from a name: `[Highlight.pseudoElement(hit)]`, `[ShadowPart.pseudoElement(label)]` or `[ViewTransition.pseudoElement(hero, "old")]`. The name a script or an element reads is then the one the look draws, and a transition is one that was made.',
    },
  },
  createOnce(context) {
    let imports = new Map<string, Imported>();
    // The names bound to a text, wherever in the module: a key computed from one is the text.
    let texts = new Map<string, string>();
    let computed: Array<readonly [name: string, key: ESTree.Node]> = [];

    return {
      Program(program) {
        imports = new Map(importsOf(program));
        texts = new Map();
        computed = [];
      },
      // A constructor under another name is the constructor: `const make = Look.make`.
      VariableDeclarator(node) {
        for (const [name, imported] of aliasesIn(node, imports)) imports.set(name, imported);

        const text = textIn(node);

        if (text !== undefined) texts.set(...text);
      },
      CallExpression(node) {
        if (!isAuthoringCall(node, imports)) return;

        const properties = objectsIn(node.arguments).flatMap((object) => object.properties);

        for (const property of properties) {
          if (property.type !== "Property") continue;

          // `[":hover"]` is the text in brackets, and `[hover]` may be a name for it.
          const written = property.computed ? textOf(property.key) : keyOf(property);

          if (condition.test(written ?? "")) {
            context.report({ node: property.key, messageId: "text" });
          } else if (named.test(written ?? "")) {
            context.report({ node: property.key, messageId: "named" });
          } else if (property.computed && property.key.type === "Identifier") {
            computed.push([property.key.name, property.key]);
          }
        }
      },
      // A name may be bound after the look that reads it is written, in a function called later.
      "Program:exit"() {
        for (const [name, key] of computed) {
          if (!imports.has(name) && condition.test(texts.get(name) ?? "")) {
            context.report({ node: key, messageId: "text" });
          } else if (!imports.has(name) && named.test(texts.get(name) ?? "")) {
            context.report({ node: key, messageId: "named" });
          }
        }
      },
    };
  },
});
