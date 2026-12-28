// What the tests of a popup that opens in sight share: one page for each component that brings its
// trigger into view, how a person opens it, and whether they see it.
import { Effect, type Scope } from "effect";
import { BrowserHost } from "effect/ui/html";
import { page, userEvent } from "vitest/browser";

import { Document } from "../app/document.ts";
import { Region } from "../app/region.ts";
import { Share } from "../app/share.ts";

export interface Popup {
  readonly name: string;
  readonly mount: (root: Element) => Effect.Effect<void, never, Scope.Scope>;
  readonly trigger: () => HTMLElement | SVGElement;
  /** The key on the trigger that opens the popup. */
  readonly opens: string;
  /** What picks the item after the first, once the popup shows. */
  readonly picks: string;
  /** What the page says once it is picked. */
  readonly picked: (root: Element) => string | null | undefined;
  readonly pick: string | null;
}

export const focused = () => document.activeElement;

const region = (aligned: boolean): Popup => ({
  name: aligned ? "a Select over its trigger" : "a Select beside its trigger",
  mount: (root) =>
    Effect.asVoid(BrowserHost.mountEffect(Region, { open: false, value: null, aligned }, root)),
  trigger: () => page.getByRole("combobox", { name: "Region" }).element(),
  opens: "{Enter}",
  picks: "{ArrowDown}{Enter}",
  picked: (root) => root.querySelector("[data-select-value]")?.textContent,
  pick: "Paris",
});

export const popups: ReadonlyArray<Popup> = [
  {
    name: "a Menu",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Document, { open: null }, root)),
    trigger: () => page.getByRole("button", { name: "Actions" }).element(),
    opens: "{Enter}",
    picks: "{ArrowDown}{Enter}",
    picked: (root) => root.querySelector("output")?.textContent,
    pick: "Chose Duplicate.",
  },
  {
    name: "a ContextMenu",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Document, { open: null }, root)),
    trigger: () => page.getByLabelText("report.pdf").element(),
    opens: "{Shift>}{F10}{/Shift}",
    picks: "{ArrowDown}{Enter}",
    picked: (root) => root.querySelector("output")?.textContent,
    pick: "Chose Delete.",
  },
  region(true),
  region(false),
  {
    name: "a Popover",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Share, { open: false }, root)),
    trigger: () => page.getByRole("button", { name: "Share…" }).element(),
    opens: "{Enter}",
    picks: "{Enter}",
    // Its first button closes it. An arrow key would scroll the page.
    picked: () => page.getByRole("dialog").query()?.textContent ?? null,
    pick: null,
  },
];

// Far more than a window's height, so whatever is scrolled past is wholly out of sight.
export const far = 3000;

export const tall = (root: Element) => {
  const block = root.appendChild(document.createElement("div"));
  block.style.paddingBlock = `${far}px`;

  return block;
};

export const scrollbox = (root: Element) => {
  const box = root.appendChild(document.createElement("div"));
  box.style.blockSize = "12rem";
  box.style.overflow = "auto";

  return box;
};

/** The four edges of a box, in the window's pixels. */
export type Box = Pick<DOMRect, "top" | "bottom" | "left" | "right">;

/** What the window shows, without its scrollbars. */
export const windowBox = (): Box => ({
  top: 0,
  left: 0,
  bottom: document.documentElement.clientHeight,
  right: document.documentElement.clientWidth,
});

export const isWithin = (inner: Box, outer: Box) =>
  Math.round(inner.top) >= Math.round(outer.top) &&
  Math.round(inner.bottom) <= Math.round(outer.bottom) &&
  Math.round(inner.left) >= Math.round(outer.left) &&
  Math.round(inner.right) <= Math.round(outer.right);

export const isInWindow = (element: Element) =>
  isWithin(element.getBoundingClientRect(), windowBox());

/** Whether an element is drawn at all, wherever it lies. A popup that fades in is not at first. */
export const isDrawn = (element: Element | null): element is Element =>
  element?.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ?? false;

/**
 * Whether a person sees all of an element: it is drawn, all of it is in the window, and it is
 * what the window shows at its middle, which no box cuts off and nothing covers.
 */
export const isSeen = (element: Element | null) => {
  if (!isDrawn(element)) return false;

  const { top, left, width, height } = element.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);

  return isInWindow(element) && element.contains(hit);
};

/** The popup an element is in. effect/ui/kit says on it which side of its trigger it is on. */
export const popupOf = (item: Element | null) => item?.closest("[data-side]") ?? null;

/** Leaves the pointer in the corner, which no popup covers: a list under it goes on from there. */
export const restPointer = Effect.promise(() =>
  userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } }),
);
