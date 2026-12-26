// The popup of a trigger that the audit opens by key: where the trigger stands when the key goes
// down, which element it opened, and what the window shows of it once the page rests.

import type { GeometryFinding, Opening, Place, Popup } from "../geometry.ts";

import * as Effect from "effect/Effect";

import { ancestry, backdropName, flatTree, located, named, nextFrame, style } from "./dom.ts";
import { isRunning, targetOf } from "./settle.ts";

// `aria-expanded` alone is a disclosure, whose panel may open below the fold.
const declares =
  ':is([aria-haspopup]:not([aria-haspopup=""], [aria-haspopup="false"]), [role="combobox"], :is(button, input)[popovertarget]:not([popovertargetaction="hide" i])):not(select)';

const surfaces = `dialog, [popover], ${["menu", "listbox", "dialog", "alertdialog", "tree", "grid"]
  .map((role) => `[role="${role}"]`)
  .join(", ")}`;

// Enter in a text field may submit its form.
const isField = (node: HTMLElement) =>
  node.isContentEditable ||
  node.matches(
    "textarea, input:not([type=button], [type=submit], [type=reset], [type=image], [type=checkbox], [type=radio])",
  );

const isDrawn = (node: Element) =>
  node.checkVisibility({ opacityProperty: true, visibilityProperty: true });

// Opacity is left out: a focused native input at opacity 0 behind a drawn control is common.
// A focused element that is scrolled away still holds the focus.
const focused = () => {
  let node = document.activeElement;

  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;

  return node !== null &&
    node !== document.body &&
    node !== document.documentElement &&
    node.checkVisibility({ visibilityProperty: true })
    ? node
    : undefined;
};

const only = (selector: string) => {
  const matches = document.querySelectorAll(selector);
  const node = matches[0];

  if (!node || matches.length !== 1)
    throw new Error(`Expected one ${selector}, found ${matches.length}`);

  return node;
};

// Read after the key, since a trigger may name its popup only while it is open. A trigger that
// names none, such as a button that calls `showModal()`, has opened what the focus moved into.
const popupsOf = (trigger: Element): ReadonlyArray<Element> => {
  const native =
    trigger instanceof HTMLButtonElement || trigger instanceof HTMLInputElement
      ? trigger.popoverTargetElement
      : null;

  const own = [...named(trigger), ...(native ? [native] : [])];
  const around = focused()?.closest(surfaces);

  return (own.length > 0 ? own : around ? [around] : []).filter((node) => !node.contains(trigger));
};

const isOpen = (trigger: Element) => {
  const expanded = trigger.getAttribute("aria-expanded");

  return expanded === null
    ? popupsOf(trigger).some(
        (popup) => popup.matches(":popover-open, dialog[open]") || flatTree(popup).some(isDrawn),
      )
    : expanded === "true";
};

// The browser clips by each scroller and knows the top layer, which rectangles do not. It
// reports all the nodes of one observer in its first callback.
const isSeen = (nodes: ReadonlyArray<Element>) =>
  new Promise<boolean>((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      observer.disconnect();
      resolve(entries.some(({ intersectionRect: { width, height } }) => width >= 1 && height >= 1));
    });

    for (const node of nodes) observer.observe(node);
  });

// A list that is open and empty is drawn as the box around it, which may say so.
const shows = async (popup: Element, trigger: Element): Promise<"shown" | "outside" | "hidden"> => {
  const parts = flatTree(popup).filter(isDrawn);

  if (parts.length === 0) return "hidden";

  if (await isSeen(parts)) return "shown";
  const around = popup.parentElement;

  const hasArea = parts.some((node) => {
    const { width, height } = node.getBoundingClientRect();

    return width > 0 && height > 0;
  });

  return hasArea || around === null || around.contains(trigger)
    ? "outside"
    : shows(around, trigger);
};

// What changes while a popup is mounted, placed, hidden with its trigger and left by the focus.
const reading = (trigger: Element): ReadonlyArray<unknown> => [
  trigger.getAttribute("aria-expanded"),
  focused(),
  ...popupsOf(trigger).flatMap((popup) => {
    const { left, top, width, height } = popup.getBoundingClientRect();

    return [popup, isDrawn(popup), ...[left, top, width, height].map(Math.round)];
  }),
];

const isMoving = (trigger: Element) => {
  const popups = popupsOf(trigger);

  return document.getAnimations().some((animation) => {
    const target = targetOf(animation);

    return (
      target !== null &&
      isRunning(animation) &&
      popups.some((popup) => popup.contains(target) || target.contains(popup))
    );
  });
};

/**
 * Waits up to a second for the popup to open, or to close after Escape, and then until six frames
 * in a row read the same: a component places a popup, hides it and loses the focus in frames of
 * their own. Answers whether the popup came to rest within five seconds.
 */
export const restPopup = Effect.fn("Audit.popup.rest")(function* ({ target, key }: Popup) {
  const started = performance.now();
  let last: ReadonlyArray<unknown> = [];
  let equal = 0;

  while (equal < 6) {
    yield* nextFrame;
    const elapsed = performance.now() - started;
    const trigger = document.querySelector(target);

    if (elapsed > 5000) return false;

    // `readPopup` names the trigger that is gone.
    if (trigger === null) return true;
    const isWaiting = elapsed < 1000 && isOpen(trigger) === (key === "Escape");
    const next = reading(trigger);

    const isSame =
      next.length === last.length && next.every((value, index) => value === last[index]);

    equal = isSame && !isWaiting && !isMoving(trigger) ? equal + 1 : 0;
    last = next;
  }

  return true;
});

/** What the window shows of the popup after a key, and whether the focus is on something. */
export const readPopup = async ({ target, key, away }: Popup) => {
  const trigger = only(target);
  const open = isOpen(trigger);
  const popups = popupsOf(trigger);
  const issues: GeometryFinding[] = [];

  const report = (_tag: GeometryFinding["_tag"], outcome: string) => {
    issues.push({
      _tag,
      at: located(trigger),
      property: `${key} ${outcome}${away ? ", with the trigger scrolled out" : ""}`,
      expected: 1,
      actual: 0,
      state: "keyboard",
    });
  };

  if (key !== "Escape" && open && popups.length > 0) {
    const shown = await Promise.all(popups.map((popup) => shows(popup, trigger)));

    if (!shown.includes("shown"))
      report(
        "PopupVisibility",
        `opens ${popups.map(backdropName).join(", ")} ${shown.includes("outside") ? "inside the window" : "visibly"}`,
      );
  }

  if (focused() === undefined) report("KeyboardNavigation", "keeps the focus on a drawn element");

  return { issues, opened: { open, named: popups.length > 0 } };
};

const scrolls = (node: Element) =>
  ["auto", "scroll"].includes(style(node).overflowY) && node.scrollHeight > node.clientHeight;

const isLocked = (node: Element) => ["hidden", "clip"].includes(style(node).overflowY);

// A window past the trigger: one pixel past it, a popup below the trigger would still show. The
// room lets a page shorter than the window scroll that far. It is out of flow and beside body, so
// it moves nothing and leaves the app's child indices as they are.
const scrollOut = async (trigger: Element, room: HTMLElement) => {
  const root = document.scrollingElement ?? document.documentElement;
  const { documentElement: html, body } = document;

  room.dataset["kuturAuditRoom"] = "";
  room.style.cssText = `position:absolute;left:0;top:${root.scrollHeight}px;width:1px;height:${2 * innerHeight}px;visibility:hidden`;
  body.after(room);

  // A reader cannot scroll a locked page. The window takes its overflow from body where html
  // sets none.
  if (!isLocked(html) && !(style(html).overflowY === "visible" && isLocked(body)))
    root.scrollBy({
      top: trigger.getBoundingClientRect().bottom + innerHeight,
      behavior: "instant",
    });

  for (const node of ancestry(trigger).filter((node) => node !== root && scrolls(node)))
    for (const top of [node.scrollHeight, 0])
      if (await isSeen([trigger])) node.scrollTo({ top, behavior: "instant" });
};

/**
 * Focuses a trigger for the key that opens its popup and, for `away`, scrolls it out of the
 * window. Answers nothing for an element that declares no popup. `onRestore` receives what puts
 * the page back, before anything changes.
 */
export const place = async (
  { target, away }: Place,
  onRestore: (restore: () => void) => void,
): Promise<Opening | undefined> => {
  const trigger = only(target);

  if (!(trigger instanceof HTMLElement) || !trigger.matches(declares)) return undefined;
  const key = isField(trigger) ? "ArrowDown" : "Enter";

  if (trigger.closest('[role="menu"]'))
    return { key, skipped: "The trigger is inside an open menu" };

  if (isOpen(trigger)) return { key, skipped: "The popup is open before the key" };

  // Focus scrolls too.
  const offsets = ancestry(trigger).map((node) => ({
    node,
    left: node.scrollLeft,
    top: node.scrollTop,
  }));

  const room = document.createElement("div");

  onRestore(() => {
    room.remove();

    for (const { node, left, top } of offsets) node.scrollTo({ left, top, behavior: "instant" });
  });

  trigger.focus({ focusVisible: true, preventScroll: away });

  if (away) await scrollOut(trigger, room);
  const inWindow = await isSeen([trigger]);

  if (document.activeElement !== trigger)
    throw new Error(target + " did not keep the focus before the key");

  if (isOpen(trigger)) return { key, skipped: "The popup is open before the key" };

  return away && inWindow
    ? { key, skipped: "Nothing scrolls the trigger out of the window" }
    : { key };
};
