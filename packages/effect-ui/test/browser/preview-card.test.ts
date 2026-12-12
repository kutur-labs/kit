// Runs in Chromium: PreviewCard's link in running text and the card it shows: when, where, and in
// what look.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Profile } from "../app/profile.ts";
import {
  colorOf,
  container,
  eventually,
  fillOf,
  focusByKeyboard,
  media,
  ringOf,
  systemColor,
} from "./page.ts";

const link = page.getByRole("link", { name: "Ada Lovelace" });

const cardOf = (root: Element) => root.querySelector<HTMLElement>("[popover] [id$=-popup]");

const shown = (root: Element, open: boolean) =>
  eventually(() => {
    const card = cardOf(root);

    return card !== null && getComputedStyle(card).opacity === "1";
  }, open);

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Profile, { open: false }, root);

  return root;
});

it.live("draws the link in the text's color, underlined in a hairline's", () =>
  Effect.gen(function* () {
    yield* mounted;

    const { color, textDecorationColor, textDecorationLine } = getComputedStyle(link.element());

    expect(textDecorationLine).toBe("underline");
    // Under forced colors a link is drawn in the system's LinkText.
    expect(color).toBe(media.forcedColors ? systemColor("LinkText") : colorOf("fg"));

    if (!media.forcedColors) expect(textDecorationColor).not.toBe(color);
  }),
);

it.live("opens once the pointer has rested on the link, stays on the card, and closes after", () =>
  Effect.gen(function* () {
    const root = yield* mounted;

    yield* Effect.promise(() => link.hover());
    yield* shown(root, true);

    const card = cardOf(root) ?? root;
    // A link that wraps on a narrow screen is anchored by its first line.
    const anchor = link.element().getClientRects()[0] ?? link.element().getBoundingClientRect();
    const box = card.getBoundingClientRect();

    // Under the link, or over it where a short screen leaves no room under.
    expect(
      card.getAttribute("data-side") === "top" ? anchor.top - box.bottom : box.top - anchor.bottom,
    ).toBe(6);
    expect(getComputedStyle(card).backgroundColor).toBe(fillOf("raised"));

    // The underline takes the text's color while its card shows. Forced colors draw the link in
    // LinkText and leave the underline's color to the engine.
    if (!media.forcedColors) {
      expect(getComputedStyle(link.element()).textDecorationColor).toBe(colorOf("fg"));
    }

    yield* Effect.promise(() => userEvent.hover(card));
    yield* Effect.sleep("400 millis");
    expect(cardOf(root)).not.toBeNull();

    yield* Effect.promise(() => userEvent.unhover(card));
    yield* eventually(() => cardOf(root), null);
  }),
);

it.live("opens for the keyboard's focus, with the ring on the link, and closes with Escape", () =>
  Effect.gen(function* () {
    const root = yield* mounted;

    yield* focusByKeyboard(link.element());
    yield* shown(root, true);
    expect(ringOf(link.element())).toBe("outside");

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* eventually(() => cardOf(root), null);
    expect(document.activeElement).toBe(link.element());
  }),
);
