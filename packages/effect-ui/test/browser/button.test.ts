// Runs in Chromium: Button's look by variant, tone, size and state, as the browser computes it.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Actions } from "../app/actions.ts";
import {
  colorOf,
  container,
  eventually,
  heightOf,
  isClear,
  media,
  pairFillOf,
  pairTextOf,
  rgba,
  settle,
  transitions,
} from "./page.ts";

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Actions, {}, root);

  return (look: string) => {
    const button = root.querySelector<HTMLElement>(`[data-look="${look}"]`);

    if (button === null) throw new Error(`The page draws no ${look} button.`);

    return button;
  };
});

it.live("fills a solid button with its tone and draws the label in the tone's other color", () =>
  Effect.gen(function* () {
    const button = yield* mounted;

    // Under forced colors a solid fill is its Forced.pair: Highlight, with HighlightText on it.
    for (const [tone, fill, label] of [
      ["neutral", "fg", "bg"],
      ["accent", "accent", "onAccent"],
      ["danger", "danger", "onDanger"],
    ] as const) {
      const computed = getComputedStyle(button(`solid ${tone} md`));

      expect(computed.backgroundColor, tone).toBe(pairFillOf(fill));
      expect(computed.color, tone).toBe(pairTextOf(label));
    }
  }),
);

it.live("draws the other variants' labels in the tone, on an edge, a tint or nothing", () =>
  Effect.gen(function* () {
    const button = yield* mounted;
    const style = (variant: string) => getComputedStyle(button(`${variant} danger md`));

    // The tone's ink: its base a step away from the page, so it reads on the tone's tint.
    for (const variant of ["outline", "soft", "ghost"]) {
      expect(style(variant).color, variant).toBe(
        colorOf("toneInk", button(`${variant} danger md`)),
      );
    }

    // Forced colors keep a translucent fill's alpha over the page's color.
    if (!media.forcedColors) expect(style("outline").backgroundColor).toBe(colorOf("control"));
    expect(isClear(style("ghost").backgroundColor)).toBe(true);

    // An edge is a shadow, which takes no room: no control has a border. Forced colors drop
    // shadows, so there an outline inside the box is the outlined button's edge.
    for (const variant of ["solid", "outline", "soft", "ghost"]) {
      expect(style(variant).borderTopWidth, variant).toBe("0px");
    }

    expect(style("outline").boxShadow === "none").toBe(media.forcedColors);
    expect(style("ghost").boxShadow.includes("inset")).toBe(false);
    // `Forced.edge` writes the outline under forced colors alone.
    expect(
      media.forcedColors
        ? `${style("outline").outlineStyle} ${style("outline").outlineOffset}`
        : style("outline").outlineStyle,
    ).toBe(media.forcedColors ? "solid -1px" : "none");
    expect(style("ghost").outlineStyle).toBe("none");

    // Forced colors drop a translucent fill: the soft button is its label there.
    if (!media.forcedColors) {
      const [, , , alpha] = rgba(style("soft").backgroundColor);

      expect(alpha).toBeGreaterThan(0);
      expect(alpha).toBeLessThan(1);
    }
  }),
);

it.live(
  "sizes a control at its size's height times the density, 44px at least under a finger",
  () =>
    Effect.gen(function* () {
      const button = yield* mounted;

      const sizes = ["sm", "md", "lg"] as const;

      const heights = sizes.map(
        (size) => button(`outline neutral ${size}`).getBoundingClientRect().height,
      );

      expect(heights).toEqual(sizes.map((size) => heightOf(size)));
      // Three heights under a mouse, and one under a finger.
      expect(new Set(heights).size).toBe(media.coarse ? 1 : 3);
    }),
);

// Under forced colors a solid fill keeps the tone's system color under the pointer too: a mix
// of it with black would be the author's color over the user's.
it.live.runIf(media.hover)(
  "eases a fill in under the pointer where forced colors are off, and snaps it back",
  () =>
    Effect.gen(function* () {
      const { drain } = yield* transitions;
      const button = (yield* mounted)("solid neutral md");
      const resting = getComputedStyle(button).backgroundColor;

      yield* Effect.promise(() => userEvent.hover(button));
      yield* eventually(() => button.matches(":hover"), true);
      yield* settle;
      expect(drain()(button)).toEqual(media.forcedColors ? [] : ["background-color 0.1s"]);
      yield* eventually(
        () => getComputedStyle(button).backgroundColor !== resting,
        !media.forcedColors,
      );

      yield* Effect.promise(() => userEvent.unhover(button));
      yield* eventually(() => button.matches(":hover"), false);
      yield* settle;
      expect(drain()(button)).toEqual([]);
      expect(getComputedStyle(button).backgroundColor).toBe(resting);
    }),
);

it.live("dims a disabled button, takes the pointer from it and keeps a held one's look", () =>
  Effect.gen(function* () {
    yield* mounted;

    const disabled = getComputedStyle(
      page.getByRole("button", { name: "Disabled", exact: true }).element(),
    );

    const held = getComputedStyle(page.getByRole("button", { name: "Held" }).element());
    const resting = getComputedStyle(page.getByRole("button", { name: "Wide" }).element());

    expect(disabled.opacity).toBe("0.5");
    expect(disabled.pointerEvents).toBe("none");
    // Forced colors drop the shadow that the edge is, and draw every outline in one color.
    expect(held.boxShadow === resting.boxShadow).toBe(media.forcedColors);
  }),
);

it.live("draws the caller's style over the look, and the look on a link", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Actions, {}, root);

    const wide = page.getByRole("button", { name: "Wide" }).element();
    const link = page.getByRole("link", { name: "Docs" }).element();
    const row = wide.parentElement?.getBoundingClientRect().width;

    expect(wide.getBoundingClientRect().width).toBe(row);
    expect(getComputedStyle(link).fontWeight).toBe("500");
    expect(getComputedStyle(link).textDecorationLine).toBe("none");
    expect(link.getBoundingClientRect().height).toBe(heightOf("md"));
  }),
);
