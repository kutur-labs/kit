// Button on the server, with no browser: what it draws, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { Button, buttonStyles, type ButtonOptions } from "../src/components/button.ts";
import { control } from "../src/design/looks.ts";
import { sizes, tones, variants } from "./app/actions.ts";
import { elements, tokens, withText } from "./html.ts";

const own = stylex.create({
  wide: { inlineSize: "100%" },
  // Replaces a property the look sets.
  flush: { paddingInline: 0 },
});

// One button, as a page would draw it.
const drawn = (options: ButtonOptions<never>) =>
  Effect.map(
    HtmlServer.renderToHtml(
      Html.component({ name: "Page", model: Schema.Struct({}), message: Schema.Never }).make({
        init: () => ({}),
        update: ($) => $.model,
        view: (h) => h.main.children(Button(h, options).children("Save")),
      }),
      {},
    ),
    ({ html }) => withText(elements(html), "Save"),
  );

describe("Button", () => {
  it.effect("draws a look of its own for each variant, tone and size", () =>
    Effect.gen(function* () {
      const looks = variants.flatMap((variant) =>
        tones.flatMap((tone) => sizes.map((size) => ({ variant, tone, size }))),
      );

      const classes = yield* Effect.forEach(looks, (look) =>
        Effect.map(drawn(look), (button) => button.classes.join(" ")),
      );

      expect(classes.every((list) => list !== "")).toBe(true);
      expect(new Set(classes).size).toBe(looks.length);
    }),
  );

  it.effect("draws the look that buttonStyles names, so another element can take it", () =>
    Effect.gen(function* () {
      const look = {
        variant: "soft",
        tone: "accent",
        size: "lg",
        icon: "only",
        active: true,
      } as const;

      const button = yield* drawn(look);

      expect(button.classes).toEqual(tokens(stylex.attrs(buttonStyles(look))));
      // The defaults are a look of their own, not this one.
      expect((yield* drawn({})).classes).toEqual(tokens(stylex.attrs(buttonStyles())));
      expect(button.classes).not.toEqual(tokens(stylex.attrs(buttonStyles())));
    }),
  );

  it.effect("applies the caller's style last, over the look's own value of a property", () =>
    Effect.gen(function* () {
      const plain = yield* drawn({});
      const restyled = yield* drawn({ style: [own.wide, false, own.flush] });
      const added = tokens(stylex.attrs(own.wide, own.flush));

      expect(restyled.classes).toEqual(expect.arrayContaining([...added]));
      // The look's inline padding left with the caller's in its place: one class per property.
      expect(restyled.classes).toHaveLength(plain.classes.length + added.length - 1);
    }),
  );

  it.effect("dims a disabled button and keeps it a button", () =>
    Effect.gen(function* () {
      const disabled = yield* drawn({ props: { disabled: true } });
      const enabled = yield* drawn({ props: { disabled: false } });
      const dimmed = tokens(stylex.attrs(control.disabled));

      expect(disabled.tag).toBe("button");
      expect(disabled.attributes.has("disabled")).toBe(true);
      expect(disabled.classes).toEqual(expect.arrayContaining([...dimmed]));
      expect(enabled.classes).not.toEqual(expect.arrayContaining([...dimmed]));
    }),
  );
});
