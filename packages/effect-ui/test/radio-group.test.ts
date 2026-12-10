// RadioGroup on the server, with no browser: the rings, the dot of the picked one and the
// group's states.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { RadioGroup, RadioGroupRadio, RadioGroupRoot } from "../src/components/radio-group.ts";
import { done, drawn, type Message } from "./draw.ts";
import {
  added,
  properties,
  type Rendered,
  rules,
  valueOf,
  valuesWhen,
  withAttribute,
  within,
} from "./html.ts";
import { Plan } from "./usage/radio-group.ts";

const items = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro", disabled: true },
  { value: "team", label: "Team", readOnly: true },
] as const;

type Props = Omit<Parameters<typeof RadioGroup<Message, never>>[1]["props"], "items">;

const group = (props: Props, options: Parameters<typeof RadioGroupRoot<Message>>[2] = {}) =>
  drawn((h: Html.H<Message>) =>
    RadioGroup(h, {
      props: { items, ...props },
      onEmit: { Picked: done },
      view: (parts) =>
        RadioGroupRoot(h, parts, options).children(
          items.map((item) => RadioGroupRadio(h, parts, item).key(item.value).id(item.value)),
        ),
    }),
  );

const radio = (all: ReadonlyArray<Rendered>, value: string) => withAttribute(all, "id", value);

describe("RadioGroup", () => {
  it.effect("draws a round ring for each radio, the picked one filled around its dot", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) => Plan(h, "pro", done));
      const picked = radio(all, "plan-pro");
      const other = radio(all, "plan-hobby");
      const dots = (ring: Rendered) => within(all, ring).filter(({ tag }) => tag === "span");

      expect(withAttribute(all, "role", "radiogroup").attributes.get("aria-labelledby")).toBe(
        "plan",
      );
      expect(valueOf(other, "border-radius")).toBe("9999px");
      expect(picked.attributes.get("aria-checked")).toBe("true");
      // A filled ring is drawn in the system's selection colors under forced colors, and keeps no
      // colors of its own.
      expect(valuesWhen(picked, "background-color", "(forced-colors:active)")).toEqual([
        "Highlight",
      ]);
      expect(valuesWhen(other, "background-color", "(forced-colors:active)")).toEqual([]);
      expect(properties(picked)).not.toContain("forced-color-adjust");
      expect(valueOf(picked, "background-color")).not.toBe(valueOf(other, "background-color"));
      expect(dots(picked)).toHaveLength(1);
      expect(dots(other)).toHaveLength(0);
    }),
  );

  it.effect(
    "hides the dot on its first frame and while it leaves, and shrinks it where motion is welcome",
    () =>
      Effect.gen(function* () {
        const all = yield* drawn((h) => Plan(h, "pro", done));
        const [dot] = within(all, radio(all, "plan-pro")).filter(({ tag }) => tag === "span");
        const drawnWith = dot === undefined ? [] : rules(dot);

        const under = (property: string, value: string) =>
          drawnWith
            .filter(({ declares }) => declares.includes(`${property}:${value}`))
            .map(({ when }) => when)
            .sort();

        expect(dot === undefined ? undefined : valueOf(dot, "opacity")).toBe("1");
        expect(under("opacity", "0")).toEqual([
          ":where([data-ending-style])",
          ":where([data-starting-style])",
        ]);
        expect(under("scale", ".4")).toEqual([
          "@media not (prefers-reduced-motion:reduce) :where([data-ending-style])",
          "@media not (prefers-reduced-motion:reduce) :where([data-starting-style])",
        ]);
      }),
  );

  it.effect("edges every ring of an invalid group, and dims a disabled one", () =>
    Effect.gen(function* () {
      const plain = yield* group({ value: null });
      const invalid = yield* group({ value: null, invalid: true });
      const disabled = yield* group({ value: null, disabled: true });

      // The danger edge takes the place of the ring's own, in the same properties.
      expect(radio(invalid, "free").classes).not.toEqual(radio(plain, "free").classes);
      // Besides, it themes the ring's color token with the danger color: one custom property more.
      expect(added(radio(invalid, "free"), radio(plain, "free"))).toEqual([
        expect.stringMatching(/^--/),
      ]);
      expect(added(radio(plain, "free"), radio(invalid, "free"))).toEqual([]);
      expect(properties(radio(plain, "free"))).not.toContain("opacity");
      expect(items.map(({ value }) => valueOf(radio(disabled, value), "opacity"))).toEqual([
        ".5",
        ".5",
        ".5",
      ]);
    }),
  );

  it.effect("dims a disabled item alone, and marks a read-only one", () =>
    Effect.gen(function* () {
      const all = yield* group({ value: "free" });

      expect(valueOf(radio(all, "pro"), "opacity")).toBe(".5");
      expect(properties(radio(all, "team"))).not.toContain("opacity");
      expect(valueOf(radio(all, "free"), "cursor")).toBe("pointer");
      expect(valueOf(radio(all, "team"), "cursor")).toBe("default");

      const readOnly = yield* group({ value: "free", readOnly: true });

      expect(valueOf(radio(readOnly, "free"), "cursor")).toBe("default");
    }),
  );

  it.effect("stands the rows one under the other, and side by side with `inline`", () =>
    Effect.gen(function* () {
      const column = withAttribute(yield* group({ value: null }), "role", "radiogroup");

      const row = withAttribute(
        yield* group({ value: null }, { inline: true }),
        "role",
        "radiogroup",
      );

      expect(valueOf(column, "flex-direction")).toBe("column");
      expect(valueOf(row, "flex-direction")).toBe("row");
      expect(valueOf(row, "flex-wrap")).toBe("wrap");
    }),
  );
});
