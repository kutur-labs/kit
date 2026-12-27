// The popup of a trigger that the audit opens by key: where the trigger stands when the key goes
// down, which element it opened, and what the window shows of it once the page rests.

import type { GeometryFinding, Opened, Opening, PopupKey } from "../geometry.ts";

import * as Effect from "effect/Effect";

import { backdropName, flatTree, located, named, nextFrame, parentOf, style } from "./dom.ts";
import { isRunning, targetOf } from "./settle.ts";

// `aria-expanded` alone is a disclosure, whose panel may open below the fold.
const declares =
  ':is([aria-haspopup]:not([aria-haspopup=""], [aria-haspopup="false"]), [role="combobox"], :is(button, input)[popovertarget]:not([popovertargetaction="hide" i])):not(select)';

// A tooltip is no popup that a trigger declares, and need not close on Escape.
const surfaces = `:is(dialog, [popover], ${[
  "menu",
  "listbox",
  "dialog",
  "alertdialog",
  "tree",
  "grid",
]
  .map((role) => `[role="${role}"]`)
  .join(", ")}):not([role="tooltip"], [popover="hint" i])`;

// Enter in a text field may submit its form.
const isField = (node: HTMLElement) =>
  node.isContentEditable ||
  node.matches(
    "textarea, input:not([type=button], [type=submit], [type=reset], [type=image], [type=checkbox], [type=radio])",
  );

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const parent = parentOf(node);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

// These move the focus among their items by arrow keys, and keep all but one out of the tab order.
const roving = ["toolbar", "menubar", "tablist", "radiogroup", "grid", "treegrid", "tree"]
  .map((role) => `[role="${role}"]`)
  .join(", ");

// The button beside a combobox is for the pointer alone: the keyboard opens the list in the field,
// and Escape closes it there.
const isForPointer = (trigger: HTMLElement) =>
  trigger.hasAttribute("tabindex") && trigger.tabIndex < 0 && trigger.closest(roving) === null;

const isInMenu = (trigger: Element) => trigger.closest('[role="menu"]') !== null;

const isWithin = (node: Element, around: Element) => lineage(node).includes(around);

const isDrawn = (node: Element) =>
  node.checkVisibility({ opacityProperty: true, visibilityProperty: true });

const innermost = () => {
  let node = document.activeElement;

  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;

  return node;
};

// Opacity is left out: a focused native input at opacity 0 behind a drawn control is common.
// A focused element that is scrolled away still holds the focus.
const focused = () => {
  const node = innermost();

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

const ownPopups = (trigger: Element): ReadonlyArray<Element> => {
  const native =
    trigger instanceof HTMLButtonElement || trigger instanceof HTMLInputElement
      ? trigger.popoverTargetElement
      : null;

  return [...named(trigger), ...(native ? [native] : [])].filter(
    (popup) => !isWithin(trigger, popup),
  );
};

// Read after the key, since a trigger may name its popup only while it is open. A trigger that
// names none, such as a button that calls `showModal()`, has opened what the focus moved into.
const popupsOf = (trigger: Element): ReadonlyArray<Element> => {
  const own = ownPopups(trigger);

  if (own.length > 0) return own;
  const focus = focused();
  const around = focus && lineage(focus).find((node) => node.matches(surfaces));

  return around && !isWithin(trigger, around) ? [around] : [];
};

// The browser clips by each scroller and knows the top layer, which rectangles do not. It
// reports all the nodes of one observer in its first callback. The margin widens the window alone.
const isSeen = (nodes: ReadonlyArray<Element>, rootMargin = "0px") =>
  new Promise<boolean>((resolve) => {
    const observer = new IntersectionObserver(
      (entries) => {
        observer.disconnect();
        resolve(
          entries.some(({ intersectionRect: { width, height } }) => width >= 1 && height >= 1),
        );
      },
      { rootMargin },
    );

    for (const node of nodes) observer.observe(node);
  });

// Whether a popup takes room on the page, in the window or out of it. An empty box that waits for
// its options takes none, nor does one its wrapper clips to nothing.
const isOut = (popups: ReadonlyArray<Element>) => {
  const parts = popups.flatMap(flatTree).filter(isDrawn);

  return parts.length > 0 ? isSeen(parts, "100000px") : Promise.resolve(false);
};

// The browser knows a popover or a modal dialog as open when nothing of it is drawn.
const isUp = (popups: ReadonlyArray<Element>) =>
  popups.some((popup) => popup.matches(":popover-open, :modal"))
    ? Promise.resolve(true)
    : isOut(popups);

// The attribute may be stale, and a popup may be open and hidden: either one tells of it.
const isOpen = async (trigger: Element, popups: ReadonlyArray<Element>) =>
  trigger.getAttribute("aria-expanded") === "true" || (await isUp(popups));

// The surfaces open anywhere in the page, less those that were open before.
const openSurfaces = async (before: ReadonlySet<Element>) => {
  const closed = flatTree(document.documentElement).filter(
    (node) => node.matches(surfaces) && !before.has(node),
  );

  const isNowUp = await Promise.all(closed.map((node) => isUp([node])));

  return closed.filter((_, index) => isNowUp[index]);
};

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

  return hasArea || around === null || isWithin(trigger, around)
    ? "outside"
    : shows(around, trigger);
};

// What changes while a popup is mounted, placed, hidden with its trigger and left by the focus.
const reading = (trigger: Element, popups: ReadonlyArray<Element>): ReadonlyArray<unknown> => [
  trigger.getAttribute("aria-expanded"),
  focused(),
  ...popups.flatMap((popup) => {
    const { left, top, width, height } = popup.getBoundingClientRect();

    return [popup, isDrawn(popup), ...[left, top, width, height].map(Math.round)];
  }),
];

// A script's animation runs on in a popup that has closed.
const isMoving = (popups: ReadonlyArray<Element>) =>
  document.getAnimations().some((animation) => {
    const target = targetOf(animation);

    return (
      target !== null &&
      isRunning(animation) &&
      target.checkVisibility() &&
      popups.some((popup) => isWithin(target, popup) || isWithin(popup, target))
    );
  });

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

  for (const node of lineage(trigger).filter((node) => node !== root && scrolls(node)))
    for (const top of [node.scrollHeight, 0])
      if (await isSeen([trigger])) node.scrollTo({ top, behavior: "instant" });
};

// The page may scroll any box when the focus moves into a popup, so every offset is kept. A box
// that starts to scroll smoothly still has its offset, and scrolling it there stops it.
const keepOffsets = () => {
  const offsets = flatTree(document.documentElement).map((node) => ({
    node,
    left: node.scrollLeft,
    top: node.scrollTop,
  }));

  return () => {
    for (const { node, left, top } of offsets) node.scrollTo({ left, top, behavior: "instant" });
  };
};

/**
 * One visit to the popup of a trigger, which its key, the mouse or the focus opens. It keeps the
 * trigger itself: what opens before a trigger without an id makes the selector of its place find
 * another element.
 */
export const visitPopup = (target: string, away = false) => {
  let trigger = only(target);
  const room = document.createElement("div");
  let popups: ReadonlyArray<Element> = [];
  let before: ReadonlySet<Element> = new Set();
  let restore = () => {};

  // An app may draw the trigger anew with its popup. An id finds the new one.
  const follow = () => {
    if (!trigger.isConnected && trigger.id !== "")
      trigger = document.getElementById(trigger.id) ?? trigger;

    return trigger.isConnected;
  };

  // The mouse button takes the focus out of the popup it opened, so without a key each surface
  // that opened during the visit counts. The focus also leaves a popup that closes, so the popup
  // that opened is read again after Escape.
  const resolve = async (key?: PopupKey) => {
    if (key === "Enter" || key === "ArrowDown") popups = popupsOf(trigger);
    else {
      const others = key === "Escape" ? popups : await openSurfaces(before);

      popups = [
        ...new Set([
          ...ownPopups(trigger),
          ...others.filter((surface) => !isWithin(trigger, surface)),
        ]),
      ];
    }

    return popups;
  };

  const focus = () => {
    if (follow() && trigger instanceof HTMLElement)
      trigger.focus({ focusVisible: true, preventScroll: true });
  };

  /**
   * Waits up to a second for the popup to take room on the page, or to close after Escape, but not
   * without a key: the mouse and the focus need not open one. It then waits until six frames in a
   * row read the same: a component places a popup, hides it and loses the focus in frames of their
   * own. Answers whether the popup came to rest within five seconds.
   */
  const rest = Effect.fn("Audit.popup.rest")(function* (key?: PopupKey) {
    const started = performance.now();
    let last: ReadonlyArray<unknown> = [];
    let equal = 0;
    let hasTurned = key === undefined;

    while (equal < 6) {
      yield* nextFrame;
      const elapsed = performance.now() - started;

      if (elapsed > 5000) return false;

      // `read` tells of the trigger that is gone.
      if (!follow()) return true;
      const found = yield* Effect.promise(() => resolve(key));

      hasTurned ||=
        elapsed >= 1000 ||
        (yield* Effect.promise(async () =>
          key === "Escape" ? !(await isOpen(trigger, found)) : isOut(found),
        ));
      const next = reading(trigger, found);

      const isSame =
        next.length === last.length && next.every((value, index) => value === last[index]);

      equal = isSame && hasTurned && !isMoving(found) ? equal + 1 : 0;
      last = next;
    }

    return true;
  });

  /** Whether a popup is open that the trigger names or that opened during the visit. */
  const state = async (): Promise<Opened> => {
    if (!follow()) return { open: false, named: false };
    const found = await resolve();

    return { open: await isOpen(trigger, found), named: found.length > 0 };
  };

  // The focus may be in a dialog beside the trigger, which tells nothing of the trigger's popup.
  const wasOpen = () => isOpen(trigger, ownPopups(trigger));

  // Called before anything opens, scrolls or takes the focus.
  const keep = async () => {
    before = new Set(await openSurfaces(before));
    const restoreOffsets = keepOffsets();

    restore = () => {
      const last = innermost();

      if (last instanceof HTMLElement || last instanceof SVGElement) last.blur();
      room.remove();
      restoreOffsets();
    };
  };

  /**
   * Prepares to close a popup that the mouse or the focus will open. Answers whether there is one
   * to look for: the element declares it, it is closed now and it is no part of an open menu,
   * which Escape could close whole.
   */
  const attend = async () => {
    if (!trigger.matches(declares) || isInMenu(trigger) || (await wasOpen())) return false;
    await keep();

    return true;
  };

  /** What the window shows of the popup after a key, and whether the focus is on something. */
  const read = async (key: PopupKey) => {
    if (!follow())
      throw new Error("The trigger left the page. Give an id to a trigger that is drawn anew");
    const found = await resolve(key);
    const open = await isOpen(trigger, found);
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

    if (key !== "Escape" && open && found.length > 0) {
      const shown = await Promise.all(found.map((popup) => shows(popup, trigger)));

      if (!shown.includes("shown"))
        report(
          "PopupVisibility",
          `opens ${found.map(backdropName).join(", ")} ${shown.includes("outside") ? "inside the window" : "visibly"}`,
        );
    }

    if (focused() === undefined) report("KeyboardNavigation", "keeps the focus on a drawn element");

    return { issues, opened: { open, named: found.length > 0 } };
  };

  /**
   * Focuses the trigger for the key that opens its popup, in the window or, for `away`, scrolled
   * out of it. Answers nothing for an element that declares no popup.
   */
  const place = async (): Promise<Opening | undefined> => {
    if (!(trigger instanceof HTMLElement) || !trigger.matches(declares)) return undefined;
    const key = isField(trigger) ? "ArrowDown" : "Enter";

    if (isInMenu(trigger))
      return { key, open: false, skipped: "The trigger is inside an open menu" };

    if (isForPointer(trigger))
      return { key, open: false, skipped: "The trigger is out of the tab order" };

    if (await wasOpen()) return { key, open: false, skipped: "The popup is open before the key" };
    await keep();
    const block = (await isSeen([trigger])) ? "nearest" : "center";

    // The focus brings a trigger from outside the window to its middle, and leaves another where it
    // is. A page may do so smoothly, and would still scroll at the key.
    focus();

    if (away) await scrollOut(trigger, room);
    else trigger.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
    const inWindow = await isSeen([trigger]);

    if (document.activeElement !== trigger)
      throw new Error(target + " did not keep the focus before the key");

    const { open } = await state();

    // Enter would close it. ArrowDown moves in a list that is open, which is read as any other.
    if (open && key === "Enter")
      return { key, open, skipped: "The focus opens the popup before the key" };

    return away && inWindow
      ? { key, open, skipped: "Nothing scrolls the trigger out of the window" }
      : { key, open };
  };

  return {
    place,
    attend,
    state,
    focus,
    rest,
    read,
    /** Takes the focus off the page and puts back what the visit scrolled. */
    restore: () => {
      restore();
    },
  };
};
