// CheckboxGroup on the server, with no browser: the group around its checkboxes.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { CheckboxGroup, CheckboxGroupRoot } from "../src/components/checkbox-group.ts";
import { Checkbox, CheckboxRoot } from "../src/components/checkbox.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute } from "./html.ts";
import { Topics } from "./usage/checkbox-group.ts";

const group = (
  props: { readonly disabled?: boolean },
  options: Parameters<typeof CheckboxGroupRoot<Message>>[2] = {},
) =>
  drawn((h: Html.H<Message>) =>
    CheckboxGroup(h, {
      props: { value: ["a"], ...props },
      onEmit: { Updated: done },
      view: (parts) =>
        CheckboxGroupRoot(h, parts, options).children(
          ["a", "b"].map((value) =>
            Checkbox(h, {
              key: value,
              props: { id: value, value },
              view: (checkbox) => CheckboxRoot(h, checkbox),
            }),
          ),
        ),
    }),
  );

describe("CheckboxGroup", () => {
  it.effect("draws a group named by its heading, with a box ticked for each value it holds", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) => Topics(h, ["security"], done));
      const root = withAttribute(all, "role", "group");
      const boxes = all.filter((element) => element.attributes.get("role") === "checkbox");

      expect(root.attributes.get("aria-labelledby")).toBe("topics");
      expect(boxes.map((box) => box.attributes.get("aria-checked"))).toEqual(["false", "true"]);
      expect(boxes.every((box) => box.ancestors.includes(root))).toBe(true);
    }),
  );

  it.effect("stands the rows one under the other, and side by side with `inline`", () =>
    Effect.gen(function* () {
      const column = withAttribute(yield* group({}), "role", "group");
      const row = withAttribute(yield* group({}, { inline: true }), "role", "group");

      expect(valueOf(column, "display")).toBe("flex");
      expect(valueOf(column, "flex-direction")).toBe("column");
      expect(properties(column)).not.toContain("flex-wrap");
      expect(valueOf(row, "flex-direction")).toBe("row");
      expect(valueOf(row, "flex-wrap")).toBe("wrap");
    }),
  );

  it.effect("dims each box of a disabled group, and nothing of the group itself", () =>
    Effect.gen(function* () {
      const enabled = yield* group({});
      const disabled = yield* group({ disabled: true });

      const boxes = (all: typeof enabled) =>
        all.filter((element) => element.attributes.get("role") === "checkbox");

      expect(boxes(disabled).map((box) => valueOf(box, "opacity"))).toEqual([".5", ".5"]);
      expect(boxes(enabled).flatMap(properties)).not.toContain("opacity");
      expect(withAttribute(disabled, "role", "group").classes).toEqual(
        withAttribute(enabled, "role", "group").classes,
      );
    }),
  );

  it.effect("sets the size of its boxes, where it is given one", () =>
    Effect.gen(function* () {
      const plain = properties(withAttribute(yield* group({}), "role", "group"));
      const small = properties(withAttribute(yield* group({}, { size: "sm" }), "role", "group"));
      const themed = small.filter((property) => !plain.includes(property));

      expect(themed).not.toEqual([]);
      expect(themed.every((property) => property.startsWith("--"))).toBe(true);
    }),
  );
});
