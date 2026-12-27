// Runs in Chromium: Tooltip's label beside its button: when it shows and hides, its box, which is
// a small control's, inverted, and how it comes and goes with no transition status.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Tips } from "../app/tips.ts";
import {
  colorOf,
  container,
  cornerOf,
  drawnOf,
  eventually,
  focusByKeyboard,
  knobsOf,
  media,
  sized,
  systemColor,
} from "./page.ts";

const bold = page.getByRole("button", { name: "Bold" });

const italic = page.getByRole("button", { name: "Italic" });

const labelOf = (button: Element) =>
  document.getElementById(button.getAttribute("aria-describedby") ?? "");

// A label shows once its popover does and it has finished appearing. WebKit goes on drawing the box
// of an animation it already calls finished, until it no longer lists it: the label's then measures
// what a frame near the entry's start does, 23.47px of 24.
const shows = (button: Element, shown: boolean) =>
  eventually(() => {
    const label = labelOf(button);

    return (
      label?.parentElement?.matches(":popover-open") === true &&
      getComputedStyle(label).opacity === "1" &&
      (!shown || label.getAnimations().length === 0)
    );
  }, shown);

const mounted = (arrow = false) =>
  Effect.gen(function* () {
    // The pointer rests where an earlier test left it, over a button this page draws in the same
    // place. Chromium hovers that button once it is drawn, and a label shown meanwhile lets its
    // own open at once, in place of the one the test shows. Rest it in the page's corner.
    yield* Effect.promise(() => userEvent.hover(document.body, { position: { x: 4, y: 4 } }));
    const root = yield* container();

    yield* BrowserHost.mountEffect(Tips, { open: null, arrow }, root);

    return root;
  });

it.live("shows once the pointer has rested on its button, and hides after it has left", () =>
  Effect.gen(function* () {
    yield* mounted();

    yield* Effect.promise(() => bold.hover());
    yield* shows(bold.element(), true);
    expect(labelOf(bold.element())?.textContent).toBe("Bold ⌘B");

    yield* Effect.promise(() => userEvent.unhover(bold.element()));
    yield* shows(bold.element(), false);
  }),
);

it.live("describes its button with the label, shown or not", () =>
  Effect.gen(function* () {
    yield* mounted();

    const label = labelOf(bold.element());

    expect(label?.getAttribute("role")).toBe("tooltip");
    expect(label?.textContent).toBe("Bold ⌘B");
  }),
);

it.live("shows the next button's label with no wait, in place of the one that showed", () =>
  Effect.gen(function* () {
    yield* mounted();

    yield* Effect.promise(() => bold.hover());
    yield* shows(bold.element(), true);
    yield* Effect.promise(() => italic.hover());
    yield* shows(italic.element(), true);
    yield* shows(bold.element(), false);
  }),
);

it.live("shows for the keyboard's focus and hides with Escape, the button keeping focus", () =>
  Effect.gen(function* () {
    yield* mounted();

    yield* focusByKeyboard(bold.element());
    yield* shows(bold.element(), true);
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* shows(bold.element(), false);
    expect(document.activeElement).toBe(bold.element());
  }),
);

it.live("draws a small control's box, inverted, a gap over its button", () =>
  Effect.gen(function* () {
    yield* mounted();
    yield* focusByKeyboard(bold.element());
    yield* shows(bold.element(), true);

    const label = labelOf(bold.element()) ?? document.body;
    const box = label.getBoundingClientRect();
    const anchor = bold.element().getBoundingClientRect();

    const { backgroundColor, borderTopLeftRadius, color, fontSize, lineHeight, paddingLeft } =
      getComputedStyle(label);

    // One line of 16px with the cap around it: as tall as a small button under a mouse, and no
    // taller under a finger. Its text stands the cap and a gap in, and its corner is a small
    // control's share of the radius.
    const small = drawnOf("sm");

    expect(box.height).toBe(small);
    expect([fontSize, lineHeight, paddingLeft]).toEqual([
      "13px",
      "16px",
      `${(small - 16) / 2 + 6}px`,
    ]);
    expect(borderTopLeftRadius).toBe(cornerOf(knobsOf().radius * sized.sm.share));
    expect(anchor.top - box.bottom).toBe(6);
    expect(
      Math.abs(box.left + box.width / 2 - (anchor.left + anchor.width / 2)),
    ).toBeLessThanOrEqual(1);

    // The text's color as its fill and the page's as its text. Under forced colors an author's
    // fill is Canvas and its text CanvasText, and the edge, an outline, is the label's.
    expect(backgroundColor).toBe(media.forcedColors ? systemColor("Canvas") : colorOf("fg"));
    expect(color).toBe(media.forcedColors ? systemColor("CanvasText") : colorOf("bg"));

    // Closed before the page goes, as a user leaves it.
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* shows(bold.element(), false);
  }),
);

it.live("points its arrow at the button, from the label's bottom edge", () =>
  Effect.gen(function* () {
    yield* mounted(true);
    yield* focusByKeyboard(bold.element());
    yield* shows(bold.element(), true);

    const label = labelOf(bold.element()) ?? document.body;
    const arrow = label.querySelector("[aria-hidden=true]") ?? label;
    const tip = arrow.getBoundingClientRect();
    const box = label.getBoundingClientRect();
    const anchor = bold.element().getBoundingClientRect();

    expect(tip.top + tip.height / 2).toBeCloseTo(box.bottom, 0);
    expect(tip.bottom).toBeLessThan(anchor.top);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* shows(bold.element(), false);
    expect(
      Math.abs(tip.left + tip.width / 2 - (anchor.left + anchor.width / 2)),
    ).toBeLessThanOrEqual(1);
  }),
);

it.live("plays its entry as it shows, and fades out while its positioner stays", () =>
  Effect.gen(function* () {
    yield* mounted();
    yield* focusByKeyboard(bold.element());
    yield* shows(bold.element(), true);

    const label = labelOf(bold.element()) ?? document.body;

    expect(getComputedStyle(label).animationName).not.toBe("none");

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    // Closed, it takes its exit's transition: the fade's, which comes first and keeps its time
    // under reduced motion. The key reaches the label over tasks effect/ui queues, on a
    // MessageChannel in WebKit, and the press can resolve before the last of them has drawn it
    // closed: until then it has no transition of its own, which computes to `all`.
    yield* eventually(() => getComputedStyle(label).transitionProperty.split(", ")[0], "opacity");
    expect(getComputedStyle(label).transitionDuration.split(", ")[0]).toBe("0.1s");
    yield* shows(bold.element(), false);
  }),
);
