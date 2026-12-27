// The popup of a trigger that the audit opens by key: where the trigger stands when the key goes
// down, which element it opened, and what the window shows of it once the page rests.

import type { GeometryFinding, Opened, Opening, PopupKey } from "../geometry.ts";

import * as Effect from "effect/Effect";

import { backdropName, flatTree, located, named, nextFrame, style } from "./dom.ts";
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

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const root = node.getRootNode();

  const parent =
    node.assignedSlot ?? node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);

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

// The attribute may be stale, and a popup may be open and hidden: either one tells of it.
const isOpen = async (trigger: Element, popups: ReadonlyArray<Element>) =>
  trigger.getAttribute("aria-expanded") === "true" ||
  popups.some((popup) => popup.matches(":popover-open, :modal")) ||
  (await isOut(popups));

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
  let restore = () => {};

  // An app may draw the trigger anew with its popup. An id finds the new one.
  const follow = () => {
    if (!trigger.isConnected && trigger.id !== "")
      trigger = document.getElementById(trigger.id) ?? trigger;

    return trigger.isConnected;
  };

  // The focus leaves a popup that closes, so the popup that opened is read again after Escape.
  const resolve = (key?: PopupKey) => {
    popups =
      key === "Escape" ? [...new Set([...ownPopups(trigger), ...popups])] : popupsOf(trigger);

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
      const found = resolve(key);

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

  /** Whether a popup is open that the trigger declares. */
  const state = async (): Promise<Opened> => {
    if (!follow()) return { open: false, named: false };
    const found = resolve();

    return { open: await isOpen(trigger, found), named: found.length > 0 };
  };

  // Called before anything scrolls or takes the focus.
  const keep = () => {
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
    if (!trigger.matches(declares) || isInMenu(trigger) || (await state()).open) return false;
    keep();

    return true;
  };

  /** What the window shows of the popup after a key, and whether the focus is on something. */
  const read = async (key: PopupKey) => {
    if (!follow())
      throw new Error("The trigger left the page. Give an id to a trigger that is drawn anew");
    const found = resolve(key);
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

    if ((await state()).open)
      return { key, open: false, skipped: "The popup is open before the key" };
    keep();

    // A page may scroll smoothly to what takes the focus, and would still scroll at the key.
    focus();

    if (away) await scrollOut(trigger, room);
    else trigger.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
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
