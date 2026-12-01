// Runs in Chromium: the VirtualList's card, which scrolls and takes the keyboard's focus, and its
// rows, which @effect/ui-kit renders near what the card shows.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Logs, issues } from "../app/logs.ts";
import {
  colorOf,
  container,
  eventually,
  fillOf,
  focusByKeyboard,
  media,
  ringOf,
  systemColor,
  htmlElement,
} from "./page.ts";

const viewport = () => htmlElement(page.getByRole("region", { name: "Issues" }));

const rows = () => [...viewport().querySelectorAll("li")];

it.live("draws a card of rows, each its item's height over a hairline", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* eventually(() => root.querySelector("output")?.textContent, "1 to 7");

    const card = getComputedStyle(viewport());
    const [first] = rows();

    expect(card.backgroundColor).toBe(fillOf("raised", root));
    expect(card.borderTopWidth).toBe("0px");
    // Its edge is the card's shadow; forced colors drop it, and an outline is the edge there.
    expect(card.boxShadow === "none").toBe(media.forcedColors);
    expect(card.outlineStyle).toBe(media.forcedColors ? "solid" : "none");
    expect(viewport().scrollHeight).toBe(issues.count * issues.itemSize);
    expect(first?.getBoundingClientRect().height).toBe(issues.itemSize);
    expect(getComputedStyle(first ?? root).borderBottomColor).toBe(
      media.forcedColors ? systemColor("GrayText") : colorOf("border"),
    );
    expect(rows().length).toBeLessThan(40);
  }),
);

it.live("renders the rows it scrolls to, and reports the range in view", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* eventually(() => root.querySelector("output")?.textContent, "1 to 7");

    viewport().scrollTop = 100 * issues.itemSize;
    yield* eventually(() => root.querySelector("output")?.textContent, "101 to 107");

    expect(rows().some((row) => row.textContent === "Issue 101")).toBe(true);
    expect(rows().some((row) => row.textContent === "Issue 1")).toBe(false);
  }),
);

it.live("takes the keyboard's focus with the library's ring around the card", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Logs, {}, root);
    yield* focusByKeyboard(viewport());

    expect(document.activeElement).toBe(viewport());
    expect(ringOf(viewport())).toBe("outside");
  }),
);
