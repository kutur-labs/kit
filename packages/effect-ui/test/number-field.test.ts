// NumberField on the server, with no browser: the label in the scrub area, the input between
// its two buttons, and the states that change what they are drawn with.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Field } from "../src/components/field.ts";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
} from "../src/components/number-field.ts";
import { done, drawn, type Message } from "./draw.ts";
import {
  added,
  properties,
  rules,
  type Rendered,
  valueOf,
  withAttribute,
  withText,
} from "./html.ts";
import { Seats } from "./usage/number-field.ts";

const named = (all: ReadonlyArray<Rendered>) => ({
  all,
  input: withAttribute(all, "inputmode"),
  decrease: withAttribute(all, "aria-label", "Decrease"),
  increase: withAttribute(all, "aria-label", "Increase"),
});

type Props = Parameters<typeof NumberField<Message, never>>[1]["props"];

const field = (
  props: Props,
  options: { readonly invalid?: boolean; readonly off?: boolean } = {},
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      NumberField(h, {
        props,
        onEmit: { Updated: done, Committed: () => undefined },
        view: (numberField) =>
          NumberFieldRoot(h, numberField).children(
            NumberFieldGroup(h, numberField).children(
              NumberFieldDecrement(h, numberField, { disabled: options.off }),
              NumberFieldInput(h, numberField, { invalid: options.invalid }),
              NumberFieldIncrement(h, numberField),
            ),
          ),
      }),
    ),
    named,
  );

describe("NumberField", () => {
  it.effect("draws the label in the scrub area over the group of the input and its buttons", () =>
    Effect.gen(function* () {
      const { all, input, decrease, increase } = named(yield* drawn((h) => Seats(h, 3, done)));
      const label = withText(all, "Seats");
      const group = input.ancestors[0];

      expect(group?.attributes.get("role")).toBe("group");
      expect([decrease.ancestors[0], increase.ancestors[0]]).toEqual([group, group]);
      expect(label.ancestors[0]?.tag).toBe("span");
      expect(input.attributes.get("value")).toBe("3");
      expect(label.attributes.get("for")).toBe(input.attributes.get("id"));
      // The buttons name the input they step, by the id the caller gave it.
      expect(decrease.attributes.get("aria-controls")).toBe("seats");
      // They step from the pointer alone: the arrow keys do it from the input.
      expect([decrease, increase].map((button) => button.attributes.get("tabindex"))).toEqual([
        "-1",
        "-1",
      ]);
    }),
  );

  it.effect(
    "says which way to drag with the scrub area's cursor, and not on a field that takes none",
    () =>
      Effect.gen(function* () {
        const scrubArea = (props: Props, direction?: "horizontal" | "vertical") =>
          Effect.map(
            drawn((h: Html.H<Message>) =>
              NumberField(h, {
                props,
                onEmit: { Updated: done, Committed: () => undefined },
                view: (numberField) =>
                  NumberFieldScrubArea(h, numberField, { direction }).children("Seats"),
              }),
            ),
            (all) => withText(all, "Seats"),
          );

        const across = yield* scrubArea({ value: 3 });
        const down = yield* scrubArea({ value: 3 }, "vertical");
        const locked = yield* scrubArea({ value: 3, readOnly: true });

        expect(valueOf(across, "cursor")).toBe("ew-resize");
        expect(valueOf(down, "cursor")).toBe("ns-resize");
        expect(valueOf(locked, "cursor")).toBe("auto");
        // effect/ui/kit takes the touch and the selection inline, and no look sets either.
        expect(across.attributes.get("style")).toContain("touch-action:none");
        expect(properties(across)).not.toContain("touch-action");
      }),
  );

  it.effect("leaves a button's selection to effect/ui/kit, which writes it inline", () =>
    Effect.gen(function* () {
      const { decrease } = yield* field({ value: 3 });

      expect(decrease.attributes.get("style")).toContain("user-select:none");
      expect(properties(decrease)).not.toContain("user-select");
    }),
  );

  it.effect("lays the input over the whole group and a button over each of its caps", () =>
    Effect.gen(function* () {
      const { input, decrease, increase } = yield* field({ value: 3 });

      expect(valueOf(input, "grid-column-start")).toBe("1");
      expect(valueOf(input, "grid-column-end")).toBe("-1");
      expect(valueOf(decrease, "grid-column-start")).toBe("1");
      expect(valueOf(increase, "grid-column-start")).toBe("3");
      expect([input, decrease, increase].map((each) => valueOf(each, "grid-row-start"))).toEqual([
        "1",
        "1",
        "1",
      ]);
      // The number is in the middle, in digits of one width.
      expect(valueOf(input, "text-align")).toBe("center");
      expect(valueOf(input, "font-variant-numeric")).toBe("tabular-nums");
      // A button shows the pointer by its color alone.
      expect(valueOf(decrease, "background-color")).toBe("transparent");
      expect(
        rules(decrease)
          .filter(({ declares }) => declares.some((each) => each.startsWith("background-color:")))
          .map(({ when }) => when),
      ).toEqual([""]);
    }),
  );

  it.effect("dims the button whose bound the number is at, by the state effect/ui/kit writes", () =>
    Effect.gen(function* () {
      const atMax = yield* field({ value: 5, max: 5 });
      const between = yield* field({ value: 3, max: 5 });

      const whileDisabled = (button: Rendered) =>
        rules(button)
          .filter(({ when }) => when === ":where([data-disabled])")
          .flatMap(({ declares }) => declares)
          .sort();

      expect(atMax.increase.attributes.has("data-disabled")).toBe(true);
      expect(atMax.decrease.attributes.has("data-disabled")).toBe(false);
      expect(between.increase.attributes.has("data-disabled")).toBe(false);
      expect(whileDisabled(atMax.increase)).toEqual(["opacity:.5", "pointer-events:none"]);
      // No prop of the recipe says so: the button is drawn as the one beside it.
      expect(atMax.increase.classes).toEqual(between.increase.classes);
    }),
  );

  it.effect("dims both buttons of a read-only field, and one taken out of use alone", () =>
    Effect.gen(function* () {
      const plain = yield* field({ value: 3 });
      const readOnly = yield* field({ value: 3, readOnly: true });
      const one = yield* field({ value: 3 }, { off: true });

      expect(valueOf(plain.decrease, "opacity")).toBeUndefined();
      expect(
        [readOnly.decrease, readOnly.increase].map((each) => valueOf(each, "opacity")),
      ).toEqual([".5", ".5"]);
      expect(properties(readOnly.input)).not.toContain("opacity");
      expect(valueOf(one.decrease, "opacity")).toBe(".5");
      expect(valueOf(one.increase, "opacity")).toBeUndefined();
    }),
  );

  it.effect("edges an invalid field, and dims a disabled one with its buttons", () =>
    Effect.gen(function* () {
      const valid = yield* field({ value: 3 });
      const invalid = yield* field({ value: null }, { invalid: true });
      const disabled = yield* field({ value: 3, disabled: true });

      expect(invalid.input.classes).not.toEqual(valid.input.classes);
      // Besides, it themes the ring's color token with the danger color: one custom property more.
      expect(added(invalid.input, valid.input)).toEqual([expect.stringMatching(/^--/)]);
      expect(added(valid.input, invalid.input)).toEqual([]);
      expect(valueOf(disabled.input, "opacity")).toBe(".5");
      expect(valueOf(disabled.decrease, "opacity")).toBe(".5");
    }),
  );

  it.effect("goes through a field's control first, where it is given as `part`", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Field(h, {
          props: { invalid: true },
          view: (parts) =>
            NumberField(h, {
              props: { value: 3 },
              onEmit: { Updated: done, Committed: () => undefined },
              view: (numberField) =>
                NumberFieldGroup(h, numberField).children(
                  NumberFieldDecrement(h, numberField),
                  NumberFieldInput(h, numberField, { part: parts.control }),
                ),
            }),
        }),
      );

      const input = withAttribute(all, "inputmode");

      // The field's part wrote its verdict and its id, which the button names.
      expect(input.attributes.get("aria-invalid")).toBe("true");
      expect(withAttribute(all, "aria-label", "Decrease").attributes.get("aria-controls")).toBe(
        input.attributes.get("id"),
      );
    }),
  );
});
