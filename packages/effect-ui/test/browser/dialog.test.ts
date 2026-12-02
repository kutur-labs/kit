// Runs in Chromium: the Dialog's transitions, which key on the transition status @effect/ui-kit
// hands the view, the raised surface and the corner button `DialogContent` draws.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Project } from "../app/project.ts";
import {
  colorOf,
  container,
  eventually,
  fillOf,
  focusByKeyboard,
  htmlElement,
  isClear,
  media,
  rgba,
  ringOf,
  transitions,
} from "./page.ts";

const title = page.getByRole("heading", { name: "Delete the project?" });

const popupOf = (root: Element) =>
  root.querySelector<HTMLElement>("[data-dialog-portal] [id$=-popup]");

const backdropOf = (root: Element) => root.querySelector("[data-dialog-backdrop]");

const open = (root: Element) =>
  Effect.gen(function* () {
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project…" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    // At rest: the first frame's look is gone, and the fade and the scale have run.
    yield* eventually(() => {
      const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

      return `${opacity} ${scale}`;
    }, "1 none");
  });

// time.slow on the way in and time.instant on the way out. Under reduced motion the parts still
// fade and no longer scale.
const fade = (duration: string) => [`opacity ${duration}`];

const fadeAndScale = (duration: string) =>
  media.reducedMotion ? fade(duration) : [`opacity ${duration}`, `scale ${duration}`];

it.live("fades and scales the popup in and out faster, and fades the backdrop with it", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Project, { open: false }, root);
    yield* open(root);

    const popup = popupOf(root);
    const backdrop = backdropOf(root);
    const entered = drain();

    expect(entered(popup)).toEqual(fadeAndScale("0.22s"));
    expect(entered(backdrop)).toEqual(fade("0.22s"));

    const pressed = performance.now();

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    const left = drain();

    expect(left(popup)).toEqual(fadeAndScale("0.1s"));
    expect(left(backdrop)).toEqual(fade("0.1s"));
    // @effect/ui-kit kept the dialog in the page until the popup's exit had played.
    expect(performance.now() - pressed).toBeGreaterThanOrEqual(90);
  }),
);

it.live("raises the popup over a scrim, in the page's colors and no wider than its width", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Project, { open: false, width: "sm" }, root);
    yield* open(root);

    const popup = popupOf(root) ?? root;

    const { backgroundColor, borderTopWidth, boxShadow, color, outlineStyle, outlineWidth } =
      getComputedStyle(popup);

    const backdrop = backdropOf(root)?.getBoundingClientRect();

    // Its edge is a shadow, which takes no room. Forced colors drop shadows, so there an outline
    // in the system's color edges the popup.
    expect(boxShadow === "none").toBe(media.forcedColors);
    expect(borderTopWidth).toBe("0px");
    expect(`${outlineStyle} ${outlineWidth}`).toBe(media.forcedColors ? "solid 1px" : "none 1px");
    expect(backgroundColor).toBe(fillOf("raised"));
    expect(color).toBe(colorOf("fg"));
    // 24rem, or what a narrow screen leaves between the viewport's gutters.
    expect(popup.getBoundingClientRect().width).toBe(Math.min(384, innerWidth - 32));
    expect([backdrop?.width, backdrop?.height]).toEqual([innerWidth, innerHeight]);
    expect(isClear(getComputedStyle(backdropOf(root) ?? root).backgroundColor)).toBe(false);
  }),
);

it.live("leaves the popup's own fill between a focused button in it and its ring", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Project, { open: false }, root);
    yield* open(root);

    const cancel = htmlElement(page.getByRole("button", { name: "Cancel" }));

    yield* focusByKeyboard(cancel);
    expect(ringOf(cancel)).toBe("outside");

    // The ring's first layer, 2px in the color of the gap. Forced colors drop the shadow.
    if (!media.forcedColors) {
      const [, gap = ""] =
        /^(.+?) 0px 0px 0px 2px, /.exec(getComputedStyle(cancel).boxShadow) ?? [];

      expect(rgba(gap)).toEqual(rgba(getComputedStyle(popupOf(root) ?? root).backgroundColor));
    }
  }),
);

it.live("draws the corner button quiet, in the popup's top corner at its end", () =>
  Effect.gen(function* () {
    for (const dir of ["ltr", "rtl"] as const) {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(Project, { open: false }, root);
      yield* open(root);

      const corner = page.getByRole("button", { name: "Close" }).element();
      const cancel = page.getByRole("button", { name: "Cancel" }).element();
      const box = corner.getBoundingClientRect();
      const around = (popupOf(root) ?? root).getBoundingClientRect();
      const heading = title.element();
      const named = heading.getBoundingClientRect();
      const cross = corner.querySelector("svg")?.getBoundingClientRect();
      // From the popup's end edge, on the side the direction puts the end.
      const fromEnd = (x: number) => (dir === "ltr" ? around.right - x : x - around.left);
      const middle = box.top + box.height / 2 - around.top;

      // The button's middle lies on the middle of the title's first line, whatever its height:
      // a finger's target grows around that point.
      expect(middle, dir).toBe(
        named.top + Number.parseFloat(getComputedStyle(heading).lineHeight) / 2 - around.top,
      );
      // It is as far from the popup's end as from its top, so the cross, in the button's middle,
      // is concentric with the corner.
      expect(fromEnd(box.left + box.width / 2), dir).toBe(middle);
      expect(fromEnd(((cross?.left ?? 0) + (cross?.right ?? 0)) / 2), dir).toBe(middle);
      // The whole button is inside the popup, and the title stops before it.
      expect(
        Math.min(box.top - around.top, fromEnd(dir === "ltr" ? box.right : box.left)),
        dir,
      ).toBeGreaterThan(0);
      expect(fromEnd(dir === "ltr" ? named.right : named.left), dir).toBeGreaterThan(
        fromEnd(dir === "ltr" ? box.left : box.right),
      );
      // Quiet, with no fill, beside the dialog's other close button, which has the Button's.
      expect(isClear(getComputedStyle(corner).backgroundColor), dir).toBe(true);
      expect(isClear(getComputedStyle(cancel).backgroundColor), dir).toBe(false);

      yield* Effect.promise(() => page.elementLocator(corner).click());
      yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());
      root.remove();
    }
  }),
);
