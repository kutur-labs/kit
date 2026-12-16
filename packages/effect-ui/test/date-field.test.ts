// DateField on the server, with no browser: its input drawn as `Input` draws its own, in a Field,
// as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";

import { DateField, DateFieldInput } from "../src/components/date-field.ts";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "../src/components/field.ts";
import { Input } from "../src/components/input.ts";
import { done, drawn } from "./draw.ts";
import { properties, valueOf, withAttribute, withText } from "./html.ts";

interface Shown {
  readonly invalid?: boolean;
  readonly disabled?: boolean;
  readonly placeholder?: string;
}

const trip = (shown: Shown = {}) =>
  Effect.map(
    drawn((h) =>
      Field(h, {
        props: { invalid: shown.invalid, disabled: shown.disabled, described: true },
        view: (field) =>
          DateField(h, {
            props: {
              value: DateTime.makeUnsafe("2026-11-18T00:00:00Z"),
              locale: "en-GB",
              name: "back",
              disabled: field.disabled,
            },
            onEmit: { Committed: done },
            view: (dateField) => {
              const input = DateFieldInput(h, dateField, {
                part: field.control,
                invalid: field.invalid,
              });

              return FieldRoot(h, field).children(
                FieldLabel(h, field).children("Return"),
                shown.placeholder === undefined
                  ? input
                  : input.attr("placeholder", shown.placeholder),
                FieldDescription(h, field).children("The day you fly home."),
                FieldError(h, field)?.children("Pick a day after the trip starts."),
              );
            },
          }),
      }),
    ),
    (all) => {
      const input = withAttribute(all, "id", withText(all, "Return").attributes.get("for") ?? "");

      // effect/ui/kit holds the input and the hidden one beside it in an element of its own.
      return { all, input, box: input.ancestors.find(({ classes }) => classes.length > 0) };
    },
  );

describe("DateField", () => {
  it.effect("draws the input as an Input is drawn, with the date and the locale's pattern", () =>
    Effect.gen(function* () {
      const { all, input, box } = yield* trip();

      const plain = withAttribute(
        yield* drawn((h) => Input(h, { props: { value: "" } }).attr("name", "plain")),
        "name",
        "plain",
      );

      expect(input.tag).toBe("input");
      expect(box?.tag).toBe("span");
      // Every class of an Input's, and the digits' one width over them.
      expect(input.classes).toEqual(expect.arrayContaining([...plain.classes]));
      expect(valueOf(plain, "font-variant-numeric")).toBeUndefined();
      expect(valueOf(input, "font-variant-numeric")).toBe("tabular-nums");
      expect(input.attributes.get("value")).toBe("18/11/2026");
      expect(input.attributes.get("placeholder")).toBe("dd/mm/yyyy");
      // The form's value is the ISO date, in a hidden input effect/ui/kit draws beside it.
      expect(withAttribute(all, "name", "back").attributes.get("value")).toBe("2026-11-18");
    }),
  );

  it.effect("shows a placeholder the caller chains in place of the pattern", () =>
    Effect.gen(function* () {
      const { input } = yield* trip({ placeholder: "Day, month, year" });

      expect(input.attributes.get("placeholder")).toBe("Day, month, year");
    }),
  );

  it.effect("takes a Field's verdict, and dims a disabled input, which stays disabled", () =>
    Effect.gen(function* () {
      const plain = yield* trip();
      const invalid = yield* trip({ invalid: true });
      const disabled = yield* trip({ disabled: true });

      expect(plain.input.attributes.has("aria-invalid")).toBe(false);
      expect(invalid.input.attributes.get("aria-invalid")).toBe("true");
      // The danger edge is a theme of the input's shadow, in place of the edge it has at rest.
      expect(invalid.input.classes).not.toEqual(plain.input.classes);
      expect(properties(plain.input)).not.toContain("opacity");
      expect(valueOf(disabled.input, "opacity")).toBe(".5");
      expect(disabled.input.attributes.has("disabled")).toBe(true);
    }),
  );
});
