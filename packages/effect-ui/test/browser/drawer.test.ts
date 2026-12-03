// Runs in Chromium: Drawer's sheet at the edge its swipe direction names, how it comes and goes,
// and the page that steps back behind it.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Filters } from "../app/filters.ts";
import { colorOf, container, eventually, fillOf, media, settle, transitions } from "./page.ts";

const sheetOf = (root: Element) =>
  root.querySelector<HTMLElement>("[data-dialog-portal] [data-drawer-popup]");

const opened = (edge: "down" | "right") =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Filters, { open: null }, root);

    const name = edge === "down" ? "Filters" : "Outline";
    const trigger = page.getByRole("button", { name }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("heading", { name, level: 2 })).toBeVisible(),
    );
    // At rest: the sheet has slid into its place.
    yield* eventually(() => {
      const { opacity, translate } = getComputedStyle(sheetOf(root) ?? root);

      return `${opacity} ${translate}`;
    }, "1 0px");

    return { root, trigger, sheet: sheetOf(root) ?? root };
  });

const closed = (root: Element) =>
  eventually(() => root.querySelector("[data-dialog-portal]"), null);

it.live("opens as a sheet across the bottom of the window, with a grip and focus inside", () =>
  Effect.gen(function* () {
    const { root, sheet } = yield* opened("down");
    const box = sheet.getBoundingClientRect();
    const grip = sheet.firstElementChild?.getBoundingClientRect();

    const { backgroundColor, borderTopWidth, borderBottomLeftRadius, borderTopLeftRadius } =
      getComputedStyle(sheet);

    expect([box.left, box.width, Math.round(box.bottom)]).toEqual([0, innerWidth, innerHeight]);
    expect(sheet.contains(document.activeElement)).toBe(true);
    // A grip centred on its top edge, and no corner button.
    expect(Math.round((grip?.left ?? 0) + (grip?.width ?? 0) / 2)).toBe(Math.round(innerWidth / 2));
    expect(root.querySelector("[aria-label=Close]")).toBeNull();
    // A modal surface, round where it faces the page and square at the screen's edge.
    expect(backgroundColor).toBe(fillOf("raised"));
    expect(borderTopWidth).toBe("0px");
    expect(borderTopLeftRadius).not.toBe("0px");
    expect(borderBottomLeftRadius).toBe("0px");
  }),
);

it.live("stands down the right side when its swipe direction says so, with a corner button", () =>
  Effect.gen(function* () {
    const { root, sheet } = yield* opened("right");
    const box = sheet.getBoundingClientRect();

    expect(Math.round(box.right)).toBe(innerWidth);
    expect([box.top, Math.round(box.height)]).toEqual([0, innerHeight]);
    expect(box.width).toBe(Math.min(384, innerWidth - 48));

    yield* Effect.promise(() => page.getByRole("button", { name: "Close" }).click());
    yield* closed(root);
  }),
);

it.live("slides in from its edge, slides out faster, and fades its backdrop with it", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const { root, sheet } = yield* opened("down");
    const backdrop = root.querySelector("[data-drawer-backdrop]");
    const entered = drain();

    expect(entered(sheet)).toEqual(media.reducedMotion ? ["opacity 0.44s"] : ["translate 0.44s"]);
    expect(entered(backdrop)).toEqual(["opacity 0.44s"]);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);

    const left = drain();

    expect(left(sheet)).toEqual(media.reducedMotion ? ["opacity 0.22s"] : ["translate 0.22s"]);
    expect(left(backdrop)).toEqual(["opacity 0.22s"]);
  }),
);

it.live(
  "closes with Escape and with a press outside, giving focus back, and not with one inside",
  () =>
    Effect.gen(function* () {
      const first = yield* opened("down");

      yield* Effect.promise(() => page.getByRole("heading", { name: "Filters" }).click());
      yield* settle;
      expect(first.root.querySelector("[data-dialog-portal]")).not.toBeNull();

      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* closed(first.root);
      expect(document.activeElement).toBe(first.trigger);
      first.root.remove();

      const second = yield* opened("right");

      yield* Effect.promise(() => userEvent.click(document.body, { position: { x: 4, y: 4 } }));
      yield* closed(second.root);
    }),
);

it.live("steps the page back while a drawer shows, over a dim, and back after", () =>
  Effect.gen(function* () {
    const { root } = yield* opened("down");
    const indent = root.querySelector("main")?.parentElement ?? root;
    const background = indent.previousElementSibling ?? root;

    expect(getComputedStyle(indent).scale).toBe(media.reducedMotion ? "none" : "0.96");
    expect(getComputedStyle(background).opacity).toBe("1");
    expect(getComputedStyle(indent).backgroundColor).toBe(fillOf("bg"));

    yield* Effect.promise(() => page.getByRole("button", { name: "Apply" }).click());
    yield* closed(root);
    yield* eventually(() => getComputedStyle(indent).scale, "none");
    expect(root.querySelector("output")?.textContent).toBe("Applied 1");
    expect(colorOf("fg")).not.toBe("");
  }),
);
