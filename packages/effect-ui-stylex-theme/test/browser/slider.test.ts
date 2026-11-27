// Runs in Chromium: the themed Slider's thumb and filled range, which it places by the custom
// properties @effect/ui-kit writes, and its `orientation`, `dragging` and `disabled` states.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { borderFill, colorOf, container, fontOf } from "./page.ts";

// The parts of the slider around the input named `name`, as the page draws them.
const partsOf = (name: string) => {
  const input = page.getByRole("slider", { name }).element();
  const thumb = input.parentElement ?? input;
  const control = thumb.parentElement ?? thumb;
  const track = control.firstElementChild ?? control;

  return {
    input,
    thumb,
    control,
    track,
    indicator: track.firstElementChild ?? track,
    root: control.parentElement ?? control,
  };
};

const centre = ({ left, top, width, height }: DOMRect) => ({
  x: left + width / 2,
  y: top + height / 2,
});

// @effect/ui-kit counts from the left in both directions: 40 of 100 lies 60% from the left when
// the least value is at the right.
for (const { dir, share } of [
  { dir: "ltr", share: 0.4 },
  { dir: "rtl", share: 0.6 },
] as const) {
  it.live(`centres the thumb on its value along the control, in ${dir}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Usage,
        { orientation: "horizontal", uploaded: 30 },
        yield* container(dir),
      );

      const { thumb, control, track, indicator } = partsOf("Volume");
      const along = control.getBoundingClientRect();

      // @effect/ui-kit reads the direction off the control once it is in the page.
      yield* Effect.promise(() =>
        expect
          .poll(() => (centre(thumb.getBoundingClientRect()).x - along.left) / along.width)
          .toBeCloseTo(share, 2),
      );
      expect(centre(thumb.getBoundingClientRect()).y).toBe(centre(along).y);
      expect(centre(track.getBoundingClientRect()).y).toBe(centre(along).y);

      // The filled range runs from the least value to the thumb.
      const filled = indicator.getBoundingClientRect();

      expect(filled.width / along.width).toBeCloseTo(0.4, 2);
      expect(dir === "ltr" ? filled.left : filled.right).toBeCloseTo(
        dir === "ltr" ? along.left : along.right,
        1,
      );
      expect(getComputedStyle(indicator).backgroundColor).toBe(colorOf("accent"));
      expect(getComputedStyle(track).backgroundColor).toBe(borderFill());

      // The value over the control, in a field label's font, its digits one width each.
      const value = page.getByRole("status").first().element();

      expect(value.textContent).toBe("40");
      expect(fontOf(value)).toBe("13px/18px 500");
      expect(getComputedStyle(value).fontVariantNumeric).toBe("tabular-nums");
    }),
  );
}

it.live("keeps the thumb inside the slider at its greatest value", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    const { input, thumb, control, root } = partsOf("Volume");

    input.focus();
    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* Effect.promise(() =>
      expect
        .poll(() => centre(thumb.getBoundingClientRect()).x)
        .toBe(control.getBoundingClientRect().right),
    );
    expect(thumb.getBoundingClientRect().right).toBe(root.getBoundingClientRect().right);
  }),
);

it.live("stands a vertical slider up, its values counted from the bottom", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "vertical", uploaded: 30 },
      yield* container(),
    );

    const { thumb, control, track, indicator, root } = partsOf("Volume");
    const along = control.getBoundingClientRect();
    const filled = indicator.getBoundingClientRect();
    const value = (root.querySelector("output") ?? root).getBoundingClientRect();

    // As wide as its value, which stands centred over the control.
    expect(root.getBoundingClientRect().width).toBe(Math.max(value.width, along.width));
    expect(centre(value).x).toBe(centre(along).x);
    expect(along.height).toBeGreaterThan(along.width);
    expect((along.bottom - centre(thumb.getBoundingClientRect()).y) / along.height).toBeCloseTo(
      0.4,
      2,
    );
    expect(centre(thumb.getBoundingClientRect()).x).toBe(centre(along).x);
    expect(centre(track.getBoundingClientRect()).x).toBe(centre(along).x);
    expect(filled.height / along.height).toBeCloseTo(0.4, 2);
    expect(filled.bottom).toBeCloseTo(along.bottom, 1);
    expect(filled.width).toBe(track.getBoundingClientRect().width);
  }),
);

it.live("shows a grabbing cursor on the thumb and the control while a thumb is dragged", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    const { thumb, control } = partsOf("Volume");
    const { x, y } = centre(thumb.getBoundingClientRect());

    const pointer = (type: string, buttons: number) =>
      thumb.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          isPrimary: true,
          button: 0,
          buttons,
          clientX: x,
          clientY: y,
        }),
      );

    expect(getComputedStyle(thumb).cursor).toBe("grab");
    expect(getComputedStyle(control).cursor).toBe("pointer");

    // Pressed until the slider answers: its listeners are attached a while after it is mounted.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          pointer("pointerdown", 1);

          return getComputedStyle(thumb).cursor;
        })
        .toBe("grabbing"),
    );
    expect(getComputedStyle(control).cursor).toBe("grabbing");

    pointer("pointerup", 0);
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(thumb).cursor).toBe("grab"));
  }),
);

it.live("dims a disabled slider, whose parts refuse the pointer's grab", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    const enabled = partsOf("Volume");
    const disabled = partsOf("Least");

    expect(getComputedStyle(enabled.root).opacity).toBe("1");
    expect(getComputedStyle(disabled.root).opacity).toBe("0.5");
    expect(getComputedStyle(disabled.thumb).cursor).toBe("not-allowed");
    expect(getComputedStyle(disabled.control).cursor).toBe("not-allowed");
  }),
);
