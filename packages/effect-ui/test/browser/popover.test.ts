// Runs in Chromium: Popover's raised panel beside its trigger, its arrow, how it comes and goes,
// and how it closes.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Share } from "../app/share.ts";
import {
  colorOf,
  container,
  cornerOf,
  eventually,
  fillOf,
  media,
  transitions,
  knobsOf,
} from "./page.ts";

const title = page.getByRole("heading", { name: "Share the draft" });

const panelOf = (root: Element) =>
  root.querySelector<HTMLElement>("[data-dialog-portal] [id$=-popup]");

type Side = "top" | "bottom" | "inline-start" | "inline-end";

const opened = (side?: Side) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Share, { open: false, side }, root);

    const trigger = page.getByRole("button", { name: "Share…" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    yield* eventually(() => {
      const { opacity, scale } = getComputedStyle(panelOf(root) ?? root);

      return `${opacity} ${scale}`;
    }, "1 none");

    return { root, trigger, panel: panelOf(root) ?? root };
  });

const closed = (root: Element) =>
  eventually(() => root.querySelector("[data-dialog-portal]"), null);

it.live("opens under its trigger's start, a gap away, with focus inside", () =>
  Effect.gen(function* () {
    const { trigger, panel } = yield* opened();
    const anchor = trigger.getBoundingClientRect();
    const box = panel.getBoundingClientRect();

    expect(box.left).toBe(anchor.left);
    expect(box.top - anchor.bottom).toBe(6);
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  }),
);

it.live("draws the popup on the raised surface, with every popup's corner and no border", () =>
  Effect.gen(function* () {
    const { panel } = yield* opened();

    const { backgroundColor, borderTopWidth, borderTopLeftRadius, boxShadow, color, paddingTop } =
      getComputedStyle(panel);

    expect(backgroundColor).toBe(fillOf("raised"));
    expect(color).toBe(colorOf("fg"));
    expect(borderTopWidth).toBe("0px");
    expect(boxShadow === "none").toBe(media.forcedColors);
    // A popup's corner is the theme's radius, up to 20px.
    expect(borderTopLeftRadius).toBe(cornerOf(Math.min(knobsOf().radius, 20)));
    expect(paddingTop).toBe("16px");
    expect(panel.getBoundingClientRect().width).toBeLessThanOrEqual(320);
  }),
);

for (const side of ["bottom", "top"] as const) {
  it.live(
    `points its arrow at the trigger from the ${side === "bottom" ? "top" : "bottom"} edge`,
    () =>
      Effect.gen(function* () {
        const { trigger, panel } = yield* opened(side);
        const arrow = panel.querySelector<HTMLElement>("[aria-hidden=true]") ?? panel;
        const tip = arrow.getBoundingClientRect();
        const anchor = trigger.getBoundingClientRect();
        const box = panel.getBoundingClientRect();
        const middle = tip.top + tip.height / 2;

        // On the side asked for: the page leaves room on both.
        expect(panel.getAttribute("data-side")).toBe(side);
        // Centred on the panel's edge, its tip in the gap and clear of the trigger.
        expect(middle).toBeCloseTo(side === "bottom" ? box.top : box.bottom, 0);

        if (side === "bottom") expect(tip.top).toBeGreaterThan(anchor.bottom);
        else expect(tip.bottom).toBeLessThan(anchor.top);
        // Over the trigger's width, which is narrower than the panel.
        expect(tip.left).toBeGreaterThanOrEqual(anchor.left);
        expect(tip.right).toBeLessThanOrEqual(anchor.right);
        expect(getComputedStyle(arrow).backgroundColor).toBe(
          getComputedStyle(panel).backgroundColor,
        );
      }),
  );
}

it.live("fades and grows in from the trigger, and fades out faster", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const { root, panel } = yield* opened();

    expect(drain()(panel)).toEqual(
      media.reducedMotion ? ["opacity 0.15s"] : ["opacity 0.15s", "scale 0.15s"],
    );

    yield* Effect.promise(() => page.getByRole("button", { name: "Done" }).click());
    yield* closed(root);
    expect(drain()(panel)).toEqual(
      media.reducedMotion ? ["opacity 0.1s"] : ["opacity 0.1s", "scale 0.1s"],
    );
  }),
);

it.live("closes at once with Escape, and gives focus back to its trigger", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const { root, trigger, panel } = yield* opened();

    drain();
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
    // @effect/ui-kit marks a close by Escape as instant: no fade.
    expect(drain()(panel)).toEqual([]);
    expect(document.activeElement).toBe(trigger);
  }),
);

it.live("closes with a press outside and with a second press on its trigger", () =>
  Effect.gen(function* () {
    const first = yield* opened();

    // The page stays usable: a press on it reaches it, and closes the popover.
    yield* Effect.promise(() =>
      userEvent.click(first.root.querySelector("main") ?? first.root, { position: { x: 8, y: 8 } }),
    );
    yield* closed(first.root);
    first.root.remove();

    const second = yield* opened();

    yield* Effect.promise(() => page.elementLocator(second.trigger).click());
    yield* closed(second.root);
    expect(second.root.querySelector("output")?.textContent).toBe("Copied 0");
  }),
);
