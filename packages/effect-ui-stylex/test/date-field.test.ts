// DateField on the server, with no browser: its input drawn as `Input` draws its own, in a Field,
// as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field } from "../src/design/looks.ts";
import { Trip } from "./app/trip.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Trip.props.Type;

const page = (props: Partial<Props>) =>
  Effect.map(
    HtmlServer.renderToHtml(Trip, { back: "2026-11-18", due: null, open: false, ...props }),
    ({ html }) => {
      const all = elements(html);
      const label = withText(all, "Return");
      const input = withAttribute(all, "id", label.attributes.get("for") ?? "");

      return { all, input, box: input.ancestors.find((element) => element.classes.length > 0) };
    },
  );

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

describe("DateField", () => {
  it.effect("draws the input as a field, with the date and the locale's pattern", () =>
    Effect.gen(function* () {
      const { all, input, box } = yield* page({});

      expect(input.tag).toBe("input");
      expect(has(input, field.box)).toBe(true);
      expect(box?.tag).toBe("span");
      expect(input.attributes.get("value")).toBe("18/11/2026");
      expect(input.attributes.get("placeholder")).toBe("dd/mm/yyyy");
      // The form's value is the ISO date, in a hidden input effect/ui/kit draws beside it.
      expect(withAttribute(all, "name", "back").attributes.get("value")).toBe("2026-11-18");
    }),
  );

  it.effect("takes a Field's verdict, and dims a disabled input, which stays disabled", () =>
    Effect.gen(function* () {
      const plain = yield* page({});
      const invalid = yield* page({ invalid: true });
      const disabled = yield* page({ disabled: true });

      expect(has(plain.input, field.invalid)).toBe(false);
      expect(has(invalid.input, field.invalid)).toBe(true);
      expect(invalid.input.attributes.get("aria-invalid")).toBe("true");
      expect(has(plain.input, control.disabled)).toBe(false);
      expect(has(disabled.input, control.disabled)).toBe(true);
      expect(disabled.input.attributes.has("disabled")).toBe(true);
    }),
  );
});
