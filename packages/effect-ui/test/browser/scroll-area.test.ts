// Runs in Chromium: the ScrollArea's scrollbars, which effect/ui/kit draws once it has measured
// an overflow, showing under the pointer, the thumb's look, and the viewport's ring inside it.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Logs } from "../app/logs.ts";
import {
  container,
  eventually,
  focusByKeyboard,
  isClear,
  media,
  ringOf,
  systemColor,
  htmlElement,
} from "./page.ts";

const viewport = (name: string) => htmlElement(page.getByRole("region", { name }));

// The scrollbars of the area a viewport is in, by orientation.
const scrollbars = (name: string) =>
  [
    ...(viewport(name).parentElement?.querySelectorAll("[aria-hidden=true][data-orientation]") ??
      []),
  ].map((bar) => bar.getAttribute("data-orientation"));

const scrollbarOf = (name: string) =>
  viewport(name).parentElement?.querySelector<HTMLElement>(
    "[aria-hidden=true][data-orientation=vertical]",
  ) ?? document.body;

it.live("draws a scrollbar for each way the content overflows, once it has measured", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* eventually(() => scrollbars("Release notes"), ["vertical"]);
    yield* eventually(() => scrollbars("Request log"), ["vertical", "horizontal"]);

    // The browser's own scrollbars are gone: the viewport is as wide as the area.
    expect(viewport("Release notes").clientWidth).toBe(
      viewport("Release notes").getBoundingClientRect().width,
    );
  }),
);

it.live(
  "shows its scrollbar under the pointer, where it takes a press: a round thumb 6px thick in 2px of room",
  () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Logs, {}, root);
      yield* eventually(() => scrollbars("Release notes"), ["vertical"]);

      const bar = scrollbarOf("Release notes");

      // What takes a press on the middle of the scrollbar's box.
      const pressed = () => {
        const { x, y, width, height } = bar.getBoundingClientRect();

        return document.elementFromPoint(x + width / 2, y + height / 2);
      };

      // An earlier test file leaves the pointer where it used it last, which may be over the area.
      yield* Effect.promise(() => userEvent.unhover(viewport("Release notes")));

      // Hidden, it leaves the press to the viewport under it.
      yield* eventually(() => getComputedStyle(bar).opacity, "0");
      expect(viewport("Release notes").contains(pressed())).toBe(true);

      yield* Effect.promise(() => page.elementLocator(viewport("Release notes")).hover());
      yield* eventually(() => getComputedStyle(bar).opacity, "1");
      expect(bar.contains(pressed())).toBe(true);

      const thumb = bar.firstElementChild ?? bar;
      const box = thumb.getBoundingClientRect();
      const area = viewport("Release notes").getBoundingClientRect();

      expect(box.width).toBe(6);
      expect(area.right - box.right).toBe(2);
      expect(getComputedStyle(thumb).borderRadius).toBe("9999px");
      // Forced colors keep it, in the text's color.

      if (media.forcedColors) {
        expect(getComputedStyle(thumb).backgroundColor).toBe(systemColor("CanvasText"));
      } else {
        expect(isClear(getComputedStyle(thumb).backgroundColor)).toBe(false);
      }
    }),
);

it.live("moves the thumb as the content scrolls", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* eventually(() => scrollbars("Release notes"), ["vertical"]);

    const thumb = scrollbarOf("Release notes").firstElementChild ?? root;
    const before = thumb.getBoundingClientRect().top;

    viewport("Release notes").scrollTop = 60;
    yield* eventually(() => thumb.getBoundingClientRect().top > before, true);
  }),
);

it.live("draws the viewport's focus ring inside it, along the card's corner", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* eventually(() => viewport("Release notes").tabIndex, 0);
    yield* focusByKeyboard(viewport("Release notes"));

    expect(ringOf(viewport("Release notes"))).toBe("inside");
    expect(getComputedStyle(viewport("Release notes")).borderTopLeftRadius).toBe(
      getComputedStyle(viewport("Release notes").parentElement ?? root).borderTopLeftRadius,
    );
  }),
);
