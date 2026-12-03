// OTPField on the server, with no browser: a row of slots, each a field's box.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field } from "../src/design/looks.ts";
import { Code } from "./app/code.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

type Props = typeof Code.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Code, props), ({ html }) => {
    const all = elements(html);
    const root = withAttribute(all, "role", "group");

    return {
      root,
      slots: all.filter((element) => element.tag === "input" && element.ancestors[0] === root),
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

describe("OTPField", () => {
  it.effect("draws a slot for each character, each a field's box, in a row", () =>
    Effect.gen(function* () {
      const { root, slots } = yield* page({ value: "" });
      const visible = slots.filter((slot) => !slot.attributes.has("aria-hidden"));

      expect(root.classes).not.toEqual([]);
      expect(visible).toHaveLength(6);
      expect(visible.every((slot) => some(slot, field.box))).toBe(true);
      // The first slot takes the field's id, which the label's `for` names.
      expect(visible[0]?.attributes.get("id")).toBe("code");
    }),
  );

  it.effect("draws the danger edge on every slot of an invalid code, and dims a disabled one", () =>
    Effect.gen(function* () {
      const valid = yield* page({ value: "" });
      const invalid = yield* page({ value: "12", invalid: true });
      const disabled = yield* page({ value: "12", disabled: true });

      expect(valid.slots.some((slot) => has(slot, field.invalid))).toBe(false);
      expect(invalid.slots.filter((slot) => has(slot, field.invalid))).toHaveLength(6);
      expect(disabled.slots.filter((slot) => has(slot, control.disabled))).toHaveLength(6);
    }),
  );
});
