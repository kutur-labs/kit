// Runs in Chromium: Checkbox's box as the browser computes it: the line square in the cap of a
// control-tall row, its fill in each state, its tick wiping in, its focus ring and its keys.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  heightOf,
  media,
  pairFillOf,
  ringOf,
  settle,
  transitions,
} from "./page.ts";

type Props = typeof Preferences.props.Type;

const mounted = (props: Props = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Preferences, props, root);

    return root;
  });

const terms = () => page.getByRole("checkbox", { name: "I accept the terms" }).element();

const indicatorOf = (box: Element) => {
  const found = box.querySelector("span");

  if (found === null) throw new Error("The box holds no indicator.");

  return found;
};

// A row is a control tall, and 44px at least under a finger, with the line of 18px in its middle.
const height = heightOf("md");

const cap = (height - 18) / 2;

it.live("draws the box as the line square in the cap of a row as tall as a control", () =>
  Effect.gen(function* () {
    yield* mounted();

    const box = terms().getBoundingClientRect();
    const row = terms().parentElement?.getBoundingClientRect();
    const label = page.getByText("I accept the terms").element().getBoundingClientRect();

    expect([box.width, box.height]).toEqual([18, 18]);
    expect(box.left - (row?.left ?? 0)).toBe(cap);
    expect(box.top - (row?.top ?? 0)).toBe(cap);
    // The label starts a gap after the box, on the box's line.
    expect(label.left - box.right).toBe(6);
    expect(label.top).toBe(box.top);
    expect(getComputedStyle(terms()).borderTopWidth).toBe("0px");
  }),
);

it.live("fills a ticked box with the accent, and wipes the tick in and takes it back at once", () =>
  Effect.gen(function* () {
    yield* mounted();

    const motion = yield* transitions;
    const box = terms();

    // Forced colors replace a translucent fill with the page's.
    if (!media.forcedColors) expect(getComputedStyle(box).backgroundColor).toBe(colorOf("field"));
    expect(getComputedStyle(indicatorOf(box)).clipPath).toBe("inset(0px 100% 0px 0px)");

    motion.drain();
    yield* Effect.promise(() => page.elementLocator(box).click());
    yield* eventually(() => box.getAttribute("aria-checked"), "true");
    yield* settle;

    expect(motion.drain()(indicatorOf(box))).toEqual(
      media.reducedMotion ? [] : ["clip-path 0.15s"],
    );
    yield* eventually(() => getComputedStyle(indicatorOf(box)).clipPath, "inset(0px)");
    // Away from the pointer, which deepens the fill. Forced colors keep it: it is Highlight there.
    yield* Effect.promise(() => userEvent.unhover(box));
    yield* eventually(() => getComputedStyle(box).backgroundColor, pairFillOf("accent"));

    yield* Effect.promise(() => page.elementLocator(box).click());
    yield* eventually(() => box.getAttribute("aria-checked"), "false");
    yield* settle;
    expect(motion.drain()(indicatorOf(box))).toEqual([]);
  }),
);

it.live("toggles with Space and not with Enter, as a native checkbox does", () =>
  Effect.gen(function* () {
    yield* mounted();

    yield* focusByKeyboard(terms());
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* settle;
    expect(terms().getAttribute("aria-checked")).toBe("false");
    yield* Effect.promise(() => userEvent.keyboard(" "));
    yield* eventually(() => terms().getAttribute("aria-checked"), "true");
  }),
);

it.live("shows the ring outside the box under the keyboard's focus, and moves nothing", () =>
  Effect.gen(function* () {
    yield* mounted();

    const resting = JSON.stringify(terms().getBoundingClientRect());

    expect(ringOf(terms())).toBeUndefined();
    yield* focusByKeyboard(terms());
    expect(ringOf(terms())).toBe("outside");
    expect(JSON.stringify(terms().getBoundingClientRect())).toBe(resting);
  }),
);

it.live("dims a disabled box, and keeps a read-only one as it is and in the tab order", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true });

    expect(terms()).toBeDisabled();
    expect(getComputedStyle(terms()).opacity).toBe("0.5");
    expect(getComputedStyle(terms()).pointerEvents).toBe("none");
  }),
);

it.live("keeps a read-only box as it is under a press, and focusable", () =>
  Effect.gen(function* () {
    yield* mounted({ readOnly: true });

    yield* Effect.promise(() => page.elementLocator(terms()).click());
    yield* settle;
    expect(terms().getAttribute("aria-checked")).toBe("false");
    expect(terms()).toHaveFocus();
    expect(getComputedStyle(terms()).opacity).toBe("1");
  }),
);

it.live("ticks every topic from the parent, and shows it mixed while some are", () =>
  Effect.gen(function* () {
    yield* mounted();

    const states = () =>
      ["Everything", "Releases", "Security advisories", "Offers"].map((name) =>
        page.getByRole("checkbox", { name, exact: true }).element().getAttribute("aria-checked"),
      );

    expect(states()).toEqual(["mixed", "false", "true", "false"]);
    yield* Effect.promise(() => page.getByRole("checkbox", { name: "Everything" }).click());
    yield* eventually(states, ["true", "true", "true", "true"]);
    // A click on a label ticks its box.
    yield* Effect.promise(() => page.getByText("Offers", { exact: true }).click());
    yield* eventually(states, ["mixed", "true", "true", "false"]);
  }),
);
