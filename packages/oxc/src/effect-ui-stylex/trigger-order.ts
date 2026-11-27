import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf } from "../rules/imports.ts";
import { drawnBy } from "./components.ts";
import { partOf, takerOf } from "./parts.ts";

/**
 * The triggers that have only `data-popup-open` to read `popupOpen` from, by component: their
 * element gets no `aria-expanded`. A view function, such as `PreviewCardTrigger`, has no parts and
 * is listed with `undefined`. A test holds the list against the core's readers.
 */
export const followers: ReadonlyMap<string, string | undefined> = new Map([
  ["PreviewCard", "trigger"],
  ["PreviewCardTrigger", undefined],
  ["Tooltip", "trigger"],
]);

/**
 * The parts that write `data-popup-open` for a popup of their own and read `popupOpen` from their
 * `aria-expanded`, so a follower applied after them leaves their state right. The parts that
 * write the attribute and read it back, such as a Menu's `contextTrigger` and a Combobox's
 * `clear`, are in neither list: no order is right for them.
 */
export const writers: ReadonlyMap<string, ReadonlyArray<string | undefined>> = new Map([
  ["AlertDialog", ["trigger"]],
  ["Autocomplete", ["trigger"]],
  ["Combobox", ["trigger"]],
  ["DatePicker", ["trigger"]],
  ["Dialog", ["trigger"]],
  ["DialogTrigger", [undefined]],
  ["Drawer", ["trigger"]],
  ["Menu", ["trigger", "submenuTrigger"]],
  ["MenuTrigger", [undefined]],
  ["Popover", ["trigger"]],
  ["PopoverTrigger", [undefined]],
  ["Select", ["trigger"]],
]);

export const triggerOrder = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a Tooltip's or a PreviewCard's trigger to be applied after another popup's trigger on the same element.",
    },
    schema: [],
    messages: {
      last: "Apply {{follower}} last, around {{writer}} and not inside it. A tooltip's and a preview card's trigger read popupOpen from data-popup-open, and {{writer}} then writes that attribute for its own popup, so this trigger's styles follow the other popup.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // The component a call applies a part of, with the part: `Dialog` and `trigger` for
    // `dialog.trigger(...)`, and `PopoverTrigger` with no part for a call of that view function.
    const appliedBy = (call: ESTree.CallExpression) => {
      const part = partOf(context.sourceCode, call);

      return {
        component: drawnBy(context.sourceCode, (part?.owner ?? call).callee, imports),
        part: part?.name,
      };
    };

    const isFollower = (call: ESTree.CallExpression) => {
      const { component = "", part } = appliedBy(call);

      return followers.has(component) && followers.get(component) === part;
    };

    const isWriter = (call: ESTree.CallExpression) => {
      const { component = "", part } = appliedBy(call);

      return writers.get(component)?.includes(part) === true;
    };

    // The next call that takes the element `node` draws: one that takes it as its builder, or the
    // method chained on it, as `.children(...)`.
    const next = (node: ESTree.CallExpression) => {
      const { parent } = node;

      return parent.type === "MemberExpression" &&
        parent.object === node &&
        parent.parent.type === "CallExpression" &&
        parent.parent.callee === parent
        ? parent.parent
        : takerOf(context.sourceCode, node);
    };

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        if (!isFollower(node)) return;

        for (let outer = next(node); outer !== undefined; outer = next(outer)) {
          if (isWriter(outer)) {
            context.report({
              node,
              messageId: "last",
              data: {
                follower: context.sourceCode.getText(node.callee),
                writer: context.sourceCode.getText(outer.callee),
              },
            });

            return;
          }
        }
      },
    };
  },
});
