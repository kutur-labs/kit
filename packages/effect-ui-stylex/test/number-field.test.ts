// NumberField on the server, with no browser: the label in the scrub area, the input between
// its two buttons, and the states that change their looks.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field } from "../src/design/looks.ts";
import { Seats } from "./app/seats.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Seats.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Seats, props), ({ html }) => {
    const all = elements(html);

    return {
      all,
      label: withText(all, "Seats"),
      input: withAttribute(all, "inputmode"),
      decrease: withAttribute(all, "aria-label", "Decrease"),
      increase: withAttribute(all, "aria-label", "Increase"),
    };
  });

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

// Whether a look reaches an element: a later look in the same call may replace some of its
// properties, as a state does.
const some = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).some((token) => element.classes.includes(token));

describe("NumberField", () => {
  it.effect("draws the label in the scrub area over the group of the input and its buttons", () =>
    Effect.gen(function* () {
      const { label, input, decrease, increase } = yield* page({ value: 3 });
      const group = input.ancestors[0];
      const scrub = label.ancestors[0];

      expect(group?.attributes.get("role")).toBe("group");
      expect(decrease.ancestors[0]).toBe(group);
      expect(increase.ancestors[0]).toBe(group);
      expect(scrub?.tag).toBe("span");
      expect(scrub?.classes).not.toEqual([]);
      expect(group?.classes).not.toEqual([]);
      expect(some(input, field.box)).toBe(true);
      expect(input.attributes.get("value")).toBe("3");
      expect(label.attributes.get("for")).toBe(input.attributes.get("id"));
      // The buttons step from the pointer alone: the arrow keys do it from the input.
      expect([decrease.attributes.get("tabindex"), increase.attributes.get("tabindex")]).toEqual([
        "-1",
        "-1",
      ]);
      expect(decrease.classes).not.toEqual(input.classes);
    }),
  );

  it.effect("marks the button whose bound the number is at, and dims both when read-only", () =>
    Effect.gen(function* () {
      const atMax = yield* page({ value: 5 });
      const between = yield* page({ value: 3 });
      const readOnly = yield* page({ value: 3, readOnly: true });

      expect(atMax.increase.attributes.has("data-disabled")).toBe(true);
      expect(atMax.decrease.attributes.has("data-disabled")).toBe(false);
      expect(between.increase.attributes.has("data-disabled")).toBe(false);
      expect(has(between.increase, control.disabled)).toBe(false);
      expect(has(readOnly.increase, control.disabled)).toBe(true);
      expect(has(readOnly.decrease, control.disabled)).toBe(true);
      expect(has(readOnly.input, control.disabled)).toBe(false);
    }),
  );

  it.effect("draws the danger edge on an invalid field, and dims a disabled one", () =>
    Effect.gen(function* () {
      const valid = yield* page({ value: 3 });
      const invalid = yield* page({ value: null, invalid: true });
      const disabled = yield* page({ value: 3, disabled: true });

      expect(has(valid.input, field.invalid)).toBe(false);
      expect(has(invalid.input, field.invalid)).toBe(true);
      expect(invalid.input.attributes.get("aria-invalid")).toBe("true");
      expect(has(disabled.input, control.disabled)).toBe(true);
      expect(has(disabled.decrease, control.disabled)).toBe(true);
    }),
  );
});
