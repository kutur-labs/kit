// TimeField on the server, with no browser: its input drawn as `Input` draws its own, in a Field,
// as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field } from "../src/design/looks.ts";
import { Meeting } from "./app/meeting.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Meeting.props.Type;

const page = (props: Partial<Props>) =>
  Effect.map(HtmlServer.renderToHtml(Meeting, { start: "14:30", ...props }), ({ html }) => {
    const all = elements(html);
    const label = withText(all, "Starts at");
    const input = withAttribute(all, "id", label.attributes.get("for") ?? "");

    return { all, input, box: input.ancestors.find((element) => element.classes.length > 0) };
  });

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

describe("TimeField", () => {
  it.effect("draws the input as a field, with the time and the locale's pattern", () =>
    Effect.gen(function* () {
      const { all, input, box } = yield* page({});
      const twelve = yield* page({ locale: "en-US" });

      expect(input.tag).toBe("input");
      expect(has(input, field.box)).toBe(true);
      expect(box?.tag).toBe("span");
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
