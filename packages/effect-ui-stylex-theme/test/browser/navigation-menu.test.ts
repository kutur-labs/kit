// Runs in Chromium: the themed NavigationMenu's look, as the browser computes it: the links in a
// row, or in a column with the `vertical` layer, and the link to the page being shown.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { SiteNav } from "../app/site-nav.ts";
import { colorOf, container, isClear, media } from "./page.ts";

const link = (name: string) => page.getByRole("link", { name }).element();

const mounted = (orientation: "horizontal" | "vertical") =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(SiteNav, { orientation, path: "#docs" }, yield* container());
  });

it.live("stands the links side by side in a list without marks", () =>
  Effect.gen(function* () {
    yield* mounted("horizontal");

    const list = getComputedStyle(page.getByRole("list").element());
    const home = link("Home").getBoundingClientRect();
    const docs = link("Docs").getBoundingClientRect();

    expect(list.listStyleType).toBe("none");
    expect(list.paddingInlineStart).toBe("0px");
    expect(docs.top).toBe(home.top);
    expect(docs.left - home.right).toBe(4);
    expect(getComputedStyle(link("Home")).textDecorationLine).toBe("none");
  }),
);

it.live("stands the links under each other, as wide as each other, with the vertical layer", () =>
  Effect.gen(function* () {
    yield* mounted("vertical");

    const home = link("Home").getBoundingClientRect();
    const docs = link("Docs").getBoundingClientRect();

    expect(docs.left).toBe(home.left);
    expect(docs.top - home.bottom).toBe(4);
    expect(docs.width).toBe(home.width);
    // The width the page gives the menu.
    expect(home.width).toBe(192);
  }),
);

it.live("fills the link to the page being shown, in the text color beside muted ones", () =>
  Effect.gen(function* () {
    yield* mounted("horizontal");

    const current = getComputedStyle(link("Docs"));
    const other = getComputedStyle(link("Home"));

    expect(isClear(current.backgroundColor)).toBe(false);
    expect(isClear(other.backgroundColor)).toBe(true);

    // Forced colors draw a link in the system's link color, and the current one on Highlight.
    // Chromium paints a backplate behind text there unless the part opts out of the adjustment,
    // which would hide the fill behind the label.
    if (media.forcedColors) {
      expect(current.backgroundColor).toBe(colorOf("accent"));
      expect(current.color).not.toBe(other.color);
      expect(current.forcedColorAdjust).toBe("none");
    } else {
      expect(current.color).toBe(colorOf("text"));
      expect(other.color).toBe(colorOf("muted"));
    }
  }),
);

it.live("rings a link under keyboard focus, around it", () =>
  Effect.gen(function* () {
    yield* mounted("horizontal");
    yield* Effect.promise(() => userEvent.tab());
    yield* Effect.promise(() => expect.element(link("Home")).toHaveFocus());

    const focused = getComputedStyle(link("Home"));

    expect(focused.outlineStyle).toBe("solid");
    expect(focused.outlineColor).toBe(colorOf("accent"));
    expect(focused.outlineOffset).toBe("2px");
    expect(getComputedStyle(link("Docs")).outlineStyle).toBe("none");
  }),
);
