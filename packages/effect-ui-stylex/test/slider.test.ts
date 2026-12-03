// Slider on the server, with no browser: the label and value over the control, the track, the
// indicator and a thumb around each input.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, sizes } from "../src/design/looks.ts";
import { Preferences } from "./app/preferences.ts";
import { elements, tokens, type Rendered } from "./html.ts";

type Props = typeof Preferences.props.Type;

const page = (props: Props = {}) =>
  Effect.map(HtmlServer.renderToHtml(Preferences, props), ({ html }) => elements(html));

const has = (element: Rendered, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

const within = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors.includes(parent));

const sliders = (all: ReadonlyArray<Rendered>) =>
  all.filter(
    (element) =>
      element.attributes.get("role") === "group" &&
      element.tag === "div" &&
      element.classes.length > 0 &&
      all.some((inner) => inner.tag === "output" && inner.ancestors[0] === element),
  );

describe("Slider", () => {
  it.effect("draws every part in a look, and a thumb around each input", () =>
    Effect.gen(function* () {
      const all = yield* page();
      const [volume, price] = sliders(all);

      if (volume === undefined || price === undefined)
        throw new Error("The page draws no sliders.");

      const inputs = (root: Rendered) => within(all, root).filter(({ tag }) => tag === "input");

      expect(inputs(volume)).toHaveLength(1);
      expect(inputs(price)).toHaveLength(2);

      for (const element of within(all, volume).filter(({ tag }) => tag !== "input")) {
        expect(element.classes, element.tag).not.toEqual([]);
      }

      // The thumb is the input's parent, placed by the value effect/ui/kit writes on it.
      const [thumb] = inputs(volume).map(({ ancestors }) => ancestors[0]);

      expect(thumb?.attributes.get("style")).toContain("--slider-thumb-position:40%");
      expect(within(all, volume).find(({ tag }) => tag === "output")?.text).toBe("40%");
    }),
  );

  it.effect("dims a disabled slider's control alone, and takes a size", () =>
    Effect.gen(function* () {
      // The control is the parent of the track, which holds the indicator.
      const controlOf = (all: ReadonlyArray<Rendered>) => {
        const [volume] = sliders(all);

        const thumb = all.find(
          ({ tag, ancestors }) =>
            tag === "input" && volume !== undefined && ancestors.includes(volume),
        )?.ancestors[0];

        const control = thumb?.ancestors[0];

        if (volume === undefined || control === undefined) throw new Error("No slider is drawn.");

        return { volume, control };
      };

      const disabled = controlOf(yield* page({ disabled: true }));
      const plain = controlOf(yield* page());
      const small = controlOf(yield* page({ size: "sm" }));

      expect(has(disabled.control, control.disabled)).toBe(true);
      expect(has(disabled.volume, control.disabled)).toBe(false);
      expect(has(plain.control, control.disabled)).toBe(false);
      expect(has(small.volume, sizes.sm)).toBe(true);
    }),
  );
});
