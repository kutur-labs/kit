// Runs in Chromium: Switch's track and thumb as the browser computes them: the line tall, the
// thumb sliding toward the line's end in either direction, and snapping under reduced motion.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import {
  container,
  eventually,
  focusByKeyboard,
  media,
  pairFillOf,
  ringOf,
  settle,
  transitions,
} from "./page.ts";

type Props = typeof Preferences.props.Type;

const mounted = (props: Props = {}, dir: "ltr" | "rtl" = "ltr") =>
  Effect.gen(function* () {
    const root = yield* container(dir);

    yield* BrowserHost.mountEffect(Preferences, props, root);

    return root;
  });

const track = () => page.getByRole("switch", { name: "Notifications" }).element();

const thumb = () => {
  const found = track().querySelector("span");

  if (found === null) throw new Error("The switch draws no thumb.");

  return found;
};

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`slides the thumb by its width toward the line's end once on, ${dir}`, () =>
    Effect.gen(function* () {
      yield* mounted({}, dir);

      const box = track().getBoundingClientRect();
      const off = thumb().getBoundingClientRect();

      // The line tall and two thumbs and the insets long; the thumb 2px in from the start.
      expect([box.width, box.height]).toEqual([32, 18]);
      expect([off.width, off.height]).toEqual([14, 14]);
      expect(off.top - box.top).toBe(2);
      expect(dir === "ltr" ? off.left - box.left : box.right - off.right).toBe(2);

      yield* Effect.promise(() => page.elementLocator(track()).click());
      yield* eventually(() => track().getAttribute("aria-checked"), "true");
      yield* eventually(
        () => thumb().getBoundingClientRect().left - off.left,
        dir === "ltr" ? 14 : -14,
      );
    }),
  );
}

it.live(
  "fills the track with the accent once on, and eases the thumb unless motion is reduced",
  () =>
    Effect.gen(function* () {
      yield* mounted();

      const motion = yield* transitions;

      expect(getComputedStyle(track()).borderTopWidth).toBe("0px");
      motion.drain();
      yield* focusByKeyboard(track());
      expect(ringOf(track())).toBe("outside");
      yield* Effect.promise(() => userEvent.keyboard(" "));
      yield* eventually(() => track().getAttribute("aria-checked"), "true");
      yield* settle;
      // Away from the pointer, which deepens the fill.
      yield* Effect.promise(() => userEvent.unhover(track()));
      yield* eventually(() => getComputedStyle(track()).backgroundColor, pairFillOf("accent"));
      expect(motion.drain()(thumb())).toEqual(
        // The logical margin runs as the physical one of the direction.
        media.reducedMotion ? [] : ["margin-left 0.15s"],
      );
    }),
);

it.live("dims a disabled switch, and keeps a read-only one under a press", () =>
  Effect.gen(function* () {
    yield* mounted({ readOnly: true });

    yield* Effect.promise(() => page.elementLocator(track()).click());
    yield* settle;
    expect(track().getAttribute("aria-checked")).toBe("false");
    expect(getComputedStyle(track()).cursor).toBe("default");
  }),
);

it.live("dims a disabled switch and takes the pointer from it", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true, checked: true });

    expect(track()).toBeDisabled();
    expect(getComputedStyle(track()).opacity).toBe("0.5");
    expect(track().getAttribute("aria-checked")).toBe("true");
  }),
);
