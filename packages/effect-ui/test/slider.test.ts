// Slider on the server, with no browser: the control, its track, the filled range and a thumb
// around each input.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Slider,
  SliderContent,
  SliderLabel,
  SliderRoot,
  SliderValue,
} from "../src/components/slider.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, type Rendered } from "./html.ts";

const price = (
  options: {
    readonly value?: number | ReadonlyArray<number>;
    readonly orientation?: "horizontal" | "vertical";
    readonly disabled?: boolean;
    readonly size?: "sm" | "lg";
  } = {},
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Slider(h, {
        props: {
          value: options.value ?? 40,
          orientation: options.orientation,
          disabled: options.disabled,
        },
        onEmit: { Moved: done, Committed: () => undefined },
        view: (slider) =>
          SliderRoot(h, slider, { size: options.size })
            .attr("aria-labelledby", "price")
            .children(
              SliderLabel(h).id("price").children("Price"),
              SliderValue(h, slider).children("40"),
              SliderContent(
                h,
                slider,
                slider.values.map(() => h.input.attr("aria-labelledby", "price")),
              ),
            ),
      }),
    ),
    (all) => {
      const root = withAttribute(all, "role", "group");
      const inputs = all.filter(({ tag }) => tag === "input");
      const thumbs = inputs.flatMap((input) => input.ancestors.slice(0, 1));
      const control = thumbs[0]?.ancestors[0];

      const track = all.find(
        (element) => element.ancestors[0] === control && element !== thumbs[0],
      );

      const indicator = all.find((element) => element.ancestors[0] === track);

      if (control === undefined || track === undefined || indicator === undefined) {
        throw new Error("The slider has no control around a track and a thumb.");
      }

      return { all, root, inputs, thumbs, control, track, indicator };
    },
  );

const styleOf = (element: Rendered) => element.attributes.get("style") ?? "";

describe("Slider", () => {
  it.effect("draws the label and the value over a control that holds the track and a thumb", () =>
    Effect.gen(function* () {
      const { all, root, inputs, thumbs, control, track } = yield* price();

      expect(withText(all, "Price").ancestors[0]).toBe(root);
      expect(withText(all, "40").tag).toBe("output");
      expect(control.ancestors[0]).toBe(root);
      expect(track.ancestors[0]).toBe(control);
      expect(inputs.map(({ attributes }) => attributes.get("type"))).toEqual(["range"]);
      expect(thumbs).toHaveLength(1);
      // A browser takes a touch drag for a scroll otherwise.
      expect(valueOf(control, "touch-action")).toBe("none");
    }),
  );

  it.effect("places the thumb and the filled range by what effect/ui/kit writes", () =>
    Effect.gen(function* () {
      const { thumbs, indicator } = yield* price();
      const [thumb] = thumbs;

      if (thumb === undefined) throw new Error("The slider has no thumb.");

      expect(styleOf(thumb)).toContain("--slider-thumb-position:40%");
      expect(valueOf(thumb, "inset-inline-start")).toBe("var(--slider-thumb-position)");
      expect(styleOf(indicator)).toContain("--slider-indicator-size:40%");
      expect(valueOf(indicator, "inline-size")).toContain("var(--slider-indicator-size)");
      expect(valueOf(indicator, "inset-inline-start")).toContain("var(--slider-indicator-start)");
    }),
  );

  it.effect("draws a thumb around each input of a range", () =>
    Effect.gen(function* () {
      const { thumbs, control } = yield* price({ value: [20, 60] });

      expect(thumbs).toHaveLength(2);
      expect(thumbs.every((thumb) => thumb.ancestors[0] === control)).toBe(true);
      expect(thumbs.map(styleOf)).toEqual([
        expect.stringContaining("--slider-thumb-position:20%"),
        expect.stringContaining("--slider-thumb-position:60%"),
      ]);
    }),
  );

  it.effect("counts a vertical slider's places from the bottom, in a column", () =>
    Effect.gen(function* () {
      const { root, thumbs, control, track, indicator } = yield* price({
        orientation: "vertical",
      });

      const [thumb] = thumbs;

      if (thumb === undefined) throw new Error("The slider has no thumb.");

      expect(valueOf(control, "flex-direction")).toBe("column");
      expect(valueOf(root, "block-size")).toBe("100%");
      expect(valueOf(thumb, "inset-block-end")).toBe("var(--slider-thumb-position)");
      expect(valueOf(thumb, "inset-block-start")).toBe("auto");
      expect(valueOf(indicator, "block-size")).toContain("var(--slider-indicator-size)");
      expect(valueOf(indicator, "inline-size")).toBe("100%");
      expect(properties(track)).toContain("inline-size");
    }),
  );

  it.effect("dims a disabled slider's control alone", () =>
    Effect.gen(function* () {
      const enabled = yield* price();
      const disabled = yield* price({ disabled: true });

      expect(valueOf(disabled.control, "opacity")).toBe(".5");
      expect(valueOf(disabled.control, "pointer-events")).toBe("none");
      expect(properties(enabled.control)).not.toContain("opacity");
      // The label and the value stay as they are, so what the slider is for still reads.
      expect(properties(disabled.root)).not.toContain("opacity");
      expect(disabled.inputs.every(({ attributes }) => attributes.has("disabled"))).toBe(true);
    }),
  );

  it.effect("fills in the accent, and takes a size on the root", () =>
    Effect.gen(function* () {
      const plain = (yield* price()).root;
      const small = (yield* price({ size: "sm" })).root;

      expect(small.classes).not.toEqual(plain.classes);
      expect(small.classes).toEqual(expect.arrayContaining([...plain.classes]));
    }),
  );
});
