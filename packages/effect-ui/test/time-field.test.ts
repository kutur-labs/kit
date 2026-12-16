// TimeField on the server, with no browser: its input drawn as `Input` draws its own, in a Field,
// as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "../src/components/field.ts";
import { TimeField, TimeFieldInput, TimeOfDay } from "../src/components/time-field.ts";
import { ClockIcon } from "../src/design/icons.ts";
import { done, drawn } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";

interface Shown {
  readonly locale?: string;
  readonly clock?: boolean;
  readonly invalid?: boolean;
  readonly disabled?: boolean;
}

const meeting = (shown: Shown = {}) =>
  Effect.map(
    drawn((h) =>
      Field(h, {
        props: { invalid: shown.invalid, disabled: shown.disabled, described: true },
        view: (field) =>
          TimeField(h, {
            props: {
              value: TimeOfDay.make("14:30"),
              locale: shown.locale ?? "en-GB",
              name: "start",
              disabled: field.disabled,
            },
            onEmit: { Committed: done },
            view: (timeField) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Starts at"),
                TimeFieldInput(h, timeField, {
                  part: field.control,
                  invalid: field.invalid,
                  leading: shown.clock === true ? ClockIcon(h) : undefined,
                }),
                FieldDescription(h, field).children("When the call begins."),
                FieldError(h, field)?.children("Pick a time within opening hours."),
              ),
          }),
      }),
    ),
    (all) => {
      const input = withAttribute(
        all,
        "id",
        withText(all, "Starts at").attributes.get("for") ?? "",
      );

      // effect/ui/kit holds the input and the hidden one beside it in an element of its own.
      return { all, input, box: input.ancestors.find(({ classes }) => classes.length > 0) };
    },
  );

describe("TimeField", () => {
  it.effect("draws the input as a field, with the time and the locale's pattern", () =>
    Effect.gen(function* () {
      const { all, input, box } = yield* meeting();
      const twelve = yield* meeting({ locale: "en-US" });

      expect(input.tag).toBe("input");
      expect(box?.tag).toBe("span");
      expect(properties(input)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      // The digits keep one width, so a time does not shift as it is typed.
      expect(valueOf(input, "font-variant-numeric")).toBe("tabular-nums");
      expect(input.attributes.get("value")).toBe("14:30");
      expect(input.attributes.get("placeholder")).toBe("hh:mm");
      // A locale that counts twelve hours writes the time and its pattern with the half of the day.
      expect(twelve.input.attributes.get("value")).toMatch(/^2:30\sPM$/);
      expect(twelve.input.attributes.get("placeholder")).toBe("hh:mm am");
      // The form's value is the time as `<input type="time">` submits it, in a hidden input
      // effect/ui/kit draws beside it.
      expect(withAttribute(all, "name", "start").attributes.get("value")).toBe("14:30");
    }),
  );

  it.effect("draws an icon in the start cap, and starts the text behind it", () =>
    Effect.gen(function* () {
      const bare = yield* meeting();
      const clock = yield* meeting({ clock: true });

      if (bare.box === undefined || clock.box === undefined) {
        throw new Error("The input is in no box.");
      }

      const glyphs = (all: typeof bare.all, box: typeof bare.input) =>
        within(all, box).filter(({ tag }) => tag === "svg");

      expect(glyphs(bare.all, bare.box)).toEqual([]);
      expect(glyphs(clock.all, clock.box)).toHaveLength(1);
      // The clock comes before the input, in the box's start cap.
      expect(within(clock.all, clock.box).findIndex(({ tag }) => tag === "svg")).toBeLessThan(
        within(clock.all, clock.box).indexOf(clock.input),
      );
      expect(valueOf(clock.input, "padding-inline-start")).toBeDefined();
      expect(valueOf(clock.input, "padding-inline-start")).not.toBe(
        valueOf(clock.input, "padding-inline-end"),
      );
      expect(valueOf(bare.input, "padding-inline-start")).toBeUndefined();
    }),
  );

  it.effect("takes a Field's verdict, and dims a disabled input, which stays disabled", () =>
    Effect.gen(function* () {
      const plain = yield* meeting();
      const invalid = yield* meeting({ invalid: true });
      const disabled = yield* meeting({ disabled: true });

      expect(plain.input.attributes.has("aria-invalid")).toBe(false);
      expect(invalid.input.attributes.get("aria-invalid")).toBe("true");
      expect(invalid.input.classes).not.toEqual(plain.input.classes);
      expect(properties(plain.input)).not.toContain("opacity");
      expect(valueOf(disabled.input, "opacity")).toBe(".5");
      expect(disabled.input.attributes.has("disabled")).toBe(true);
    }),
  );
});
