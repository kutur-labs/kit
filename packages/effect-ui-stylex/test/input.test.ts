// Input on the server, with no browser: the box it draws around the input and what it puts in
// the caps, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { Input, InputClear, type InputOptions } from "../src/components/input.ts";
import { Check, Chevron } from "../src/design/icons.ts";
import { control, field, sizes } from "../src/design/looks.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

const own = stylex.create({
  narrow: { maxInlineSize: "12rem" },
  mono: { fontFamily: "monospace" },
});

const Page = Html.component({ name: "Page", model: Schema.Struct({}), message: Schema.Never });

// One input, as a page would draw it, with the attributes a caller chains on it.
const drawn = (options: (h: Html.H<never>) => InputOptions<never>) =>
  Effect.map(
    HtmlServer.renderToHtml(
      Page.make({
        init: () => ({}),
        update: ($) => $.model,
        view: (h) =>
          h.main.children(Input(h, options(h)).attrs({ name: "q", placeholder: "Find" })),
      }),
      {},
    ),
    ({ html }) => {
      const all = elements(html);
      const input = withAttribute(all, "name", "q");
      const [box] = input.ancestors;

      if (box === undefined) throw new Error("The input has no element around it.");

      return { all, input, box, inside: all.filter((element) => element.ancestors[0] === box) };
    },
  );

const has = (element: Rendered, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

describe("Input", () => {
  it.effect("draws the input alone in its box, and keeps what the caller chains on it", () =>
    Effect.gen(function* () {
      const { input, box, inside } = yield* drawn(() => ({ props: { value: "Ada" } }));

      expect(box.tag).toBe("span");
      expect(box.classes).not.toEqual([]);
      expect(inside).toEqual([input]);
      expect(input.attributes.get("placeholder")).toBe("Find");
      expect(has(input, field.box)).toBe(true);
    }),
  );

  it.effect("puts an adornment before the input and one after it, each in a look", () =>
    Effect.gen(function* () {
      const { all, input, inside } = yield* drawn((h) => ({
        props: { value: "" },
        leading: Check(h),
        trailing: Chevron(h),
      }));

      const [leading, middle, trailing] = inside;

      expect(inside).toHaveLength(3);
      expect(middle).toBe(input);

      for (const adornment of [leading, trailing]) {
        expect(adornment?.classes).not.toEqual([]);
        // It holds the glyph, which screen readers skip.
        expect(
          all.some((element) => element.tag === "svg" && element.ancestors[0] === adornment),
        ).toBe(true);
      }

      expect(leading?.classes).not.toEqual(trailing?.classes);
    }),
  );

  it.effect("gives the text a room of its own for each set of adornments", () =>
    Effect.gen(function* () {
      const paddings = yield* Effect.forEach(
        [
          () => ({}),
          (h: Html.H<never>) => ({ leading: Check(h) }),
          (h: Html.H<never>) => ({ trailing: Check(h) }),
          (h: Html.H<never>) => ({ leading: Check(h), trailing: Check(h) }),
        ],
        (adornments) =>
          Effect.map(
            drawn((h) => ({ props: { value: "" }, ...adornments(h) })),
            ({ input }) => input.classes.join(" "),
          ),
      );

      expect(new Set(paddings).size).toBe(4);
    }),
  );

  it.effect("keeps the text's room while the clear button is hidden, and names the button", () =>
    Effect.gen(function* () {
      const clear = (hidden: boolean) =>
        drawn((h) => ({
          props: { value: "" },
          trailing: InputClear(h, { label: "Clear the search", hidden }),
        }));

      const shown = yield* clear(false);
      const hidden = yield* clear(true);
      const button = (page: typeof shown) => withAttribute(page.all, "aria-label");

      expect(button(shown).tag).toBe("button");
      expect(button(shown).attributes.get("aria-label")).toBe("Clear the search");
      // Hidden, the button is still drawn, in a look of its own, and the input's is the same.
      expect(button(hidden).tag).toBe("button");
      expect(button(hidden).classes).not.toEqual(button(shown).classes);
      expect(hidden.input.classes).toEqual(shown.input.classes);
      expect(hidden.inside).toHaveLength(shown.inside.length);
    }),
  );

  it.effect(
    "sets the size on the box, the caller's style after it, and inputStyle on the input",
    () =>
      Effect.gen(function* () {
        const plain = yield* drawn(() => ({ props: { value: "" } }));

        const styled = yield* drawn(() => ({
          props: { value: "" },
          size: "lg",
          style: own.narrow,
          inputStyle: own.mono,
        }));

        expect(has(plain.box, sizes.lg)).toBe(false);
        expect(has(styled.box, sizes.lg)).toBe(true);
        expect(has(styled.box, own.narrow)).toBe(true);
        expect(has(styled.input, own.narrow)).toBe(false);
        // The input's own font family left with the caller's in its place: one class per property.
        expect(has(styled.input, own.mono)).toBe(true);
        expect(styled.input.classes).toHaveLength(plain.input.classes.length);
      }),
  );

  it.effect("marks an invalid input and dims a disabled one, which stays disabled", () =>
    Effect.gen(function* () {
      const plain = yield* drawn(() => ({ props: { value: "" } }));
      const invalid = yield* drawn(() => ({ props: { value: "" }, invalid: true }));

      const disabled = yield* drawn((h) => ({
        props: { value: "", disabled: true },
        leading: Check(h),
      }));

      expect(has(plain.input, field.invalid)).toBe(false);
      expect(has(invalid.input, field.invalid)).toBe(true);
      expect(has(plain.input, control.disabled)).toBe(false);
      expect(has(disabled.input, control.disabled)).toBe(true);
      expect(disabled.input.attributes.has("disabled")).toBe(true);
    }),
  );
});
