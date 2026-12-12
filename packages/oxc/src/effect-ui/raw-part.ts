import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf } from "../rules/imports.ts";
import { variableOf } from "../rules/scope.ts";
import { boundBy, drawnFunction, drawnOf, drawnParts, libraryExportOf } from "./components.ts";
import { elementOf, partOf } from "./parts.ts";

// The parts that are behaviour alone where the library has no function for them: they take any
// drawn button.
const pressable: ReadonlySet<string> = new Set(["trigger", "close"]);

// A part of that name that is no button: a context menu opens over its trigger, which is any
// area of the page.
const areas: ReadonlySet<string> = new Set(["ContextMenu.trigger"]);

export const rawPart = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow a part of a drawn component on a bare element where a drawn function exists.",
    },
    schema: [],
    messages: {
      drawn:
        "Draw this part with {{drawn}}(h, {{parts}}) from {{module}}, and chain its children on the result. On a bare element {{parts}}.{{part}}(...) has none of the component's look, and none of the CSS the part needs to work.",
      bound:
        "Draw this part with {{drawn}}(h, {{parts}}).{{part}}(…) from {{module}}, and chain its children on the result. On a bare element {{parts}}.{{part}}(...) has none of the component's look, and none of the CSS the part needs to work.",
      button:
        "Give {{parts}}.{{part}}(...) a drawn button, as {{parts}}.{{part}}(Button(h)). The part is behaviour alone, so a bare element stays unstyled.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    const isParameter = (node: ESTree.Node) =>
      node.type === "Identifier" &&
      (variableOf(context.sourceCode, node)?.defs ?? []).some(({ type }) => type === "Parameter");

    // Whether a part's element is a bare builder of the view's `h`, such as `h.div`,
    // `h.div.attrs(...)` or `h.button.key(id)`, under any other part applied to it. An element
    // that a drawn function or the app's own function made, or a variable holds, is not one.
    const isBare = (node: ESTree.Node | undefined): boolean => {
      if (node === undefined) return false;

      if (node.type === "MemberExpression") return isParameter(node.object);

      if (node.type !== "CallExpression" || node.callee.type !== "MemberExpression") return false;

      const { object } = node.callee;

      if (object.type !== "Identifier") return isBare(object);

      // Another component's part around the element, as `tooltip.trigger(h.button)`.
      if (partOf(context.sourceCode, node) !== undefined) {
        return isBare(elementOf(context.sourceCode, node));
      }

      // `h.div(child)`.
      return isParameter(object);
    };

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        const part = partOf(context.sourceCode, node);

        if (part === undefined || node.callee.type !== "MemberExpression") return;

        const component = libraryExportOf(part.owner.callee, imports);
        const drawn = component === undefined ? undefined : drawnParts.get(component.name);

        if (component === undefined || drawn === undefined) return;

        const element = elementOf(context.sourceCode, node);

        if (
          element === undefined ||
          (element.type === "CallExpression" && drawnOf(element.callee, imports) !== undefined) ||
          !isBare(element)
        ) {
          return;
        }

        const parts = node.callee.object.type === "Identifier" ? node.callee.object.name : "parts";

        if (drawn.includes(part.name)) {
          const bound = boundBy.get(component.name);

          context.report({
            node: node.callee.property,
            messageId: bound === undefined ? "drawn" : "bound",
            data: {
              drawn: bound ?? drawnFunction(component.name, part.name),
              module: component.module,
              part: part.name,
              parts,
            },
          });
        } else if (pressable.has(part.name) && !areas.has(`${component.name}.${part.name}`)) {
          context.report({
            node: node.callee.property,
            messageId: "button",
            data: { part: part.name, parts },
          });
        }
      },
    };
  },
});
