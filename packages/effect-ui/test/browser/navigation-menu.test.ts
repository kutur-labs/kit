// Runs in Chromium: the NavigationMenu's links as quiet controls beside a Button, the current
// one filled, a column of them, and the arrow keys between them.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Editor } from "../app/editor.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  isClear,
  media,
  ringOf,
  systemColor,
  htmlElement,
} from "./page.ts";

const link = (name: string) => htmlElement(page.getByRole("link", { name, exact: true }));

it.live("draws a link as a quiet control as tall as a Button, its label where a button's is", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#published" }, root);

    const drafts = getComputedStyle(link("Drafts"));
    const button = root.querySelector("[data-beside]")?.getBoundingClientRect();

    expect(link("Drafts").getBoundingClientRect().height).toBe(button?.height);
    expect(drafts.paddingLeft).toBe(
      getComputedStyle(root.querySelector("[data-beside]") ?? root).paddingLeft,
    );
    expect(isClear(drafts.backgroundColor)).toBe(true);
    // Forced colors draw a link in the system's color for links.
    expect(drafts.color).toBe(media.forcedColors ? systemColor("LinkText") : colorOf("fgMuted"));
    expect(drafts.textDecorationLine).toBe("none");
  }),
);

it.live("fills the link to the page being shown, in the text's color", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#published" }, root);

    const current = getComputedStyle(link("Published"));

    expect(link("Published").getAttribute("aria-current")).toBe("page");

    // Forced colors drop fills, so there it takes the system's selection colors.
    if (media.forcedColors) {
      expect(current.backgroundColor).toBe(systemColor("Highlight"));
      expect(current.color).toBe(systemColor("HighlightText"));
    } else {
      expect(isClear(current.backgroundColor)).toBe(false);
      expect(current.color).toBe(colorOf("fg"));
    }
  }),
);

it.live("moves between the row's links with Right and Left, under the library's ring", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts" }, root);
    yield* focusByKeyboard(link("Drafts"));

    expect(ringOf(link("Drafts"))).toBe("outside");

    // Down is a column's key, and moves nothing in a row.
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}{ArrowRight}"));
    yield* eventually(() => document.activeElement === link("Published"), true);
    yield* Effect.promise(() => userEvent.keyboard("{ArrowLeft}"));
    yield* eventually(() => document.activeElement === link("Drafts"), true);
  }),
);

it.live("stands the links of a column under each other, as wide as each other", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts", orientation: "vertical" }, root);

    const boxes = ["Drafts", "Published", "Archive"].map((name) =>
      link(name).getBoundingClientRect(),
    );

    expect(new Set(boxes.map(({ left }) => left)).size).toBe(1);
    expect(new Set(boxes.map(({ width }) => width)).size).toBe(1);
    expect(boxes.map(({ top }) => top)).toEqual(boxes.map(({ top }) => top).sort((a, b) => a - b));
    // The labels start at a button's inset, not in the middle of the column.
    const label = document.createRange();
    label.selectNodeContents(link("Published").firstChild ?? root);

    expect(label.getBoundingClientRect().left - (boxes[1]?.left ?? 0)).toBe(
      Number.parseFloat(getComputedStyle(link("Published")).paddingLeft),
    );
  }),
);
