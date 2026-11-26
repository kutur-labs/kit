// The CSS SliderStyle adds for a Slider to work, measured in a browser, where the cascade decides:
// a Scene shows the classes and not what they do.
import { Slider } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { SliderStyle } from "../../src/index.ts";

const s = stylex.create({
  control: { position: "relative", width: 200, height: 20 },
  thumb: { width: 16, height: 16 },
  placed: { position: "absolute", left: "var(--slider-thumb-position)" },
  scrolls: { touchAction: "pan-y" },
});

const Plain = SliderStyle.styled(Slider, { control: s.control, thumb: s.thumb });

const Placed = SliderStyle.styled(Slider, {
  control: [s.control, s.scrolls],
  thumb: [s.thumb, s.placed],
});

const volume = (name: string, Range: typeof Plain) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Range(h, {
        props: { value: 40 },
        onEmit: { Moved: () => undefined, Committed: () => undefined },
        view: (slider) =>
          slider.root(h.div).children(
            slider.control(h.div.attr("data-testid", "control")).children(
              slider.thumb({
                element: h.div.attr("data-testid", "thumb"),
                input: h.input.attr("data-testid", "input").attr("aria-label", "Volume"),
              }),
            ),
          ),
      }),
  });

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const find = (root: Element, id: string) => {
  const element = root.querySelector<HTMLElement>(`[data-testid=${id}]`);

  if (element === null) throw new Error(`The slider drew no ${id}.`);

  return element;
};

// The input's box against the thumb's. @effect/ui-kit's own `margin: -1px` moves it by a pixel.
const inputBox = (root: Element) => {
  const thumb = find(root, "thumb").getBoundingClientRect();
  const input = find(root, "input").getBoundingClientRect();

  return {
    left: input.left - thumb.left,
    top: input.top - thumb.top,
    width: input.width,
    height: input.height,
  };
};

it.live("the control computes touch-action: none, which leaves a touch drag to the slider", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(volume("Plain", Plain), {}, root);

    expect(getComputedStyle(find(root, "control")).touchAction).toBe("none");
  }),
);

it.live("the control computes the touch-action its own styles set", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(volume("Scrolls", Placed), {}, root);

    expect(getComputedStyle(find(root, "control")).touchAction).toBe("pan-y");
  }),
);

it.live("the hidden input covers a thumb the app's styles do not position", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(volume("Covered", Plain), {}, root);

    expect(find(root, "input").offsetParent).toBe(find(root, "thumb"));
    expect(inputBox(root)).toEqual({ left: -1, top: -1, width: 16, height: 16 });
  }),
);

it.live("the hidden input covers a thumb the app's styles place along the control", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(volume("Placed", Placed), {}, root);

    const thumb = find(root, "thumb");

    expect(getComputedStyle(thumb).position).toBe("absolute");
    // 40% of the control's 200px.
    expect(thumb.offsetLeft).toBe(80);
    expect(find(root, "input").offsetParent).toBe(thumb);
    expect(inputBox(root)).toEqual({ left: -1, top: -1, width: 16, height: 16 });
  }),
);
