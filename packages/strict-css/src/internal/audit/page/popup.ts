// The popup of a trigger that the audit opens by key: where the trigger stands when the key goes
// down, which element it opened, and what the window shows of it once the page rests.

import type { GeometryFinding, Opened, Opening, PopupKey } from "../geometry.ts";

import * as Effect from "effect/Effect";

import {
  backdropName,
  flatTree,
  located,
  named,
  nextFrame,
  parentOf,
  referenced,
  style,
} from "./dom.ts";
import { isRunning, targetOf } from "./settle.ts";

// `aria-expanded` alone is a disclosure, whose panel may open below the fold.
const declares =
  ':is([aria-haspopup]:not([aria-haspopup=""], [aria-haspopup="false"]), [role="combobox"], :is(button, input)[popovertarget]:not([popovertargetaction="hide" i])):not(select)';

const popupRoles = ["menu", "listbox", "dialog", "alertdialog", "tree", "grid"]
  .map((role) => `[role="${role}"]`)
  .join(", ");

const surfaces = `:is(dialog, [popover], ${popupRoles}):not([role="tooltip"], [popover="hint" i])`;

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
  trigger.hasAttribute("tabindex") &&
  trigger.tabIndex < 0 &&
  !lineage(trigger).some((node) => node.matches(roving));

const isInMenu = (trigger: Element) =>
  lineage(trigger).some((node) => node.matches('[role="menu"]'));

const isWithin = (node: Element, around: Element) => lineage(node).includes(around);

// Text shows where it is slotted, and a shadow host shows none of its own.
const textIn = (node: Element): ReadonlyArray<Node> => {
  if (node.shadowRoot || node.matches("style, script, template")) return [];
  const slotted = node instanceof HTMLSlotElement ? node.assignedNodes() : [];

  return slotted.length > 0 ? slotted : [...node.childNodes];
};

const hasTextOrControl = (node: Element) =>
  (node instanceof HTMLElement && node.tabIndex >= 0) ||
  node.matches("button, input, select, textarea, [tabindex]") ||
  textIn(node).some(
    ({ nodeType, textContent }) => nodeType === Node.TEXT_NODE && textContent?.trim(),
  );

// A tooltip is no popup that a trigger declares, and need not close on Escape. A component may
// draw one in a plain popover, with an arrow beside the element that has the role. A panel that
// holds a tooltip among its own buttons or text is none.
const isTooltip = (popup: Element, trigger: Element) => {
  if (popup.matches(`dialog, ${popupRoles}`)) return false;
  const nodes = flatTree(document.documentElement);

  const tips = [
    ...nodes.filter((node) => node.matches('[role="tooltip"]')),
    ...referenced(trigger, ["aria-describedby", "aria-labelledby"]),
  ].filter((tip) => !isWithin(trigger, tip));

  return (
    tips.some((tip) => isWithin(tip, popup) || isWithin(popup, tip)) &&
    nodes
      .filter((node) => hasTextOrControl(node) && isWithin(node, popup))
      .every((node) => tips.some((tip) => isWithin(node, tip)))
  );
};

const isDrawn = (node: Element) =>
  node.checkVisibility({ opacityProperty: true, visibilityProperty: true });

const drawnParts = (popup: Element) => flatTree(popup).filter(isDrawn);

const hasArea = (node: Element) => {
  const { width, height } = node.getBoundingClientRect();

  return width > 0 && height > 0;
};

// Follows the boxes that clip a node: an absolute or a fixed one leaves those around it that do
// not place it. The overflow of body and html is the window's.
const isCollapsed = (node: Element): boolean => {
  if (node === document.body || node === document.documentElement) return false;
  const { overflowX, overflowY, position } = style(node);

  if (!hasArea(node) && !(overflowX === "visible" && overflowY === "visible")) return true;

  if (position === "fixed") return false;

  const around =
    position === "absolute" && node instanceof HTMLElement ? node.offsetParent : parentOf(node);

  return around !== null && isCollapsed(around);
};

// A popup is open when its trigger states `aria-expanded="true"` or when its element is open. A
// popover or a `<dialog>` is open when the browser says so, even if it is not drawn. Any other
// element is open when a part of it is drawn and has an area, unless the element or one around it
// is `inert`. Where it is does not matter: an element out of the window or clipped by a box around
// it is open, unless that box is collapsed to nothing. `aria-hidden` does not matter either, since
// the mouse and Tab still reach the element.
const isElementOpen = (popup: Element) =>
  popup.matches("[popover], dialog")
    ? popup.matches(":popover-open, dialog[open]")
    : !lineage(popup).some((node) => node.matches("[inert]")) &&
      drawnParts(popup).some((node) => hasArea(node) && !isCollapsed(node));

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

// The browser clips by each scroller and knows the top layer, which rectangles do not. It
// reports all the nodes of one observer in its first callback, and never without a node.
const isSeen = (nodes: ReadonlyArray<Element>) =>
  new Promise<boolean>((resolve) => {
    if (nodes.length === 0) resolve(false);

    const observer = new IntersectionObserver((entries) => {
      observer.disconnect();
      resolve(entries.some(({ intersectionRect: { width, height } }) => width >= 1 && height >= 1));
    });

    for (const node of nodes) observer.observe(node);
  });

// A list that is open and empty is drawn as the box around it, which may say so.
const shows = async (popup: Element, trigger: Element): Promise<"shown" | "outside" | "hidden"> => {
  const parts = drawnParts(popup);

  if (parts.length === 0) return "hidden";

  if (await isSeen(parts)) return "shown";
  const around = popup.parentElement;

  return parts.some(hasArea) || around === null || isWithin(trigger, around)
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

/** What the states of the group are compared by: where its boxes are, and by how much they may differ. */
export interface Group {
  readonly places: () => ReadonlyArray<number>;
  readonly tolerance: number;
}

/**
 * One visit to the popup of a trigger, which its key, the mouse or the focus opens. It keeps the
 * trigger itself: what opens before a trigger without an id makes the selector of its place find
 * another element.
 */
export const visitPopup = (target: string, { places, tolerance }: Group, away = false) => {
  let trigger = only(target);
  const room = document.createElement("div");
  let popups: ReadonlyArray<Element> = [];
  // What was open when the visit began, and whether the window showed it.
  let before: ReadonlyMap<Element, boolean> = new Map();
  let wasExpanded = false;
  let placed: ReadonlyArray<number> = [];
  let animated: ReadonlySet<Animation> = new Set();
  let restoreOffsets = () => {};

  // An app may draw the trigger anew with its popup. An id finds the new one.
  const follow = () => {
    if (!trigger.isConnected && trigger.id !== "")
      trigger = document.getElementById(trigger.id) ?? trigger;

    return trigger.isConnected;
  };

  const isExpanded = () => trigger.getAttribute("aria-expanded") === "true";

  // A trigger that has left the page still states what it last did.
  const isOpen = () =>
    (trigger.isConnected && isExpanded() && !wasExpanded) || popups.some(isElementOpen);

  const openNow = () => {
    const own = ownPopups(trigger);

    const others = flatTree(document.documentElement).filter(
      (node) => node.matches(surfaces) && !own.includes(node) && !isWithin(trigger, node),
    );

    return [
      ...own.filter(isElementOpen),
      ...others.filter((node) => isElementOpen(node) && !isTooltip(node, trigger)),
    ];
  };

  // The mouse button takes the focus out of the popup it opened, so without a key each element
  // that opened during the visit counts. One that waited out of the window with nothing to hide it
  // was open by definition, and has opened when it shows at the same scroll offsets.
  const openedSince = async () => {
    const open = openNow();

    const isNew = await Promise.all(
      open.map(async (popup) => {
        const wasSeen = before.get(popup);

        return wasSeen === undefined || (!wasSeen && isSeen(drawnParts(popup)));
      }),
    );

    return open.filter((_, index) => isNew[index]);
  };

  // Read after the key, since a trigger may name its popup only while it is open. A trigger that
  // names none, such as a button that calls `showModal()`, has opened what the focus moved into:
  // all of it, not a grid inside it. A surface that was open and in the window is not its popup.
  const popupsByKey = () => {
    const own = ownPopups(trigger);

    if (own.length > 0) return own;
    const focus = focused();

    return (focus ? lineage(focus) : [])
      .filter(
        (node) => node.matches(surfaces) && !isWithin(trigger, node) && before.get(node) !== true,
      )
      .slice(-1);
  };

  // The focus leaves a popup that closes, so after Escape the popup that opened is read again.
  const resolve = async (key?: PopupKey) => {
    if (key === undefined) popups = await openedSince();
    else if (key !== "Escape") popups = popupsByKey();

    return popups;
  };

  const demandFocus = (when: string) => {
    if (document.activeElement !== trigger)
      throw new Error(`${target} did not keep the focus ${when}`);
  };

  const focus = () => {
    if (follow() && trigger instanceof HTMLElement)
      trigger.focus({ focusVisible: true, preventScroll: true });
  };

  /**
   * Waits up to a second for an element to open, or for the popup to close after Escape, but not
   * without a key: the mouse and the focus need not open one. It then waits until six frames in a
   * row read the same: a component places a popup, hides it and loses the focus in frames of their
   * own. Answers whether the popup came to rest within five seconds.
   */
  const rest = Effect.fn("Audit.popup.rest")(function* (key?: PopupKey) {
    const started = performance.now();
    let last: ReadonlyArray<unknown> = [];
    let equal = 0;
    let hasTurned = key === undefined;

    if (key === undefined) restoreOffsets();

    while (equal < 6) {
      yield* nextFrame;
      const elapsed = performance.now() - started;

      if (elapsed > 5000) return false;

      // `read` tells of the trigger that is gone. Without a key its popup has yet to close.
      if (!follow() && key !== undefined) return true;
      const found = yield* Effect.promise(() => resolve(key));

      hasTurned ||= elapsed >= 1000 || (key === "Escape" ? !isOpen() : found.some(isElementOpen));
      const next = reading(trigger, found);

      const isSame =
        next.length === last.length && next.every((value, index) => value === last[index]);

      equal = isSame && hasTurned && !isMoving(found) ? equal + 1 : 0;
      last = next;
    }

    return true;
  });

  const isPlaced = (now: ReadonlyArray<number>, then: ReadonlyArray<number>) =>
    now.length === then.length &&
    now.every((value, index) => Math.abs(value - (then[index] ?? Number.NaN)) <= tolerance);

  // An animation older than the visit is none that the visit has caused.
  const isAnimated = () =>
    document
      .getAnimations()
      .some(
        (animation) =>
          !animated.has(animation) &&
          isRunning(animation) &&
          targetOf(animation)?.checkVisibility(),
      );

  // The scroll and the popup may move the page around the group, as a header does that hides on
  // scroll, or fade it. Waits until the boxes of the group stay for six frames and no animation
  // that began during the visit runs. A list that draws only the rows near the window may remove
  // or draw one some frames after a scroll, which counts as a move. A page may also act on a scroll
  // after a delay, so it gets up to a second to bring about what `isDue` waits for. An animation
  // that runs for longer and moves nothing holds the audit for five seconds only.
  const groupRests = async (isDue: () => boolean | Promise<boolean> = () => true) => {
    const started = performance.now();
    let last = places();
    let equal = 0;

    for (;;) {
      await Effect.runPromise(nextFrame);
      const elapsed = performance.now() - started;
      const next = places();
      const isSame = isPlaced(next, last);

      equal = isSame ? equal + 1 : 0;
      // Kept while the boxes stay, so that a slow move adds up.
      last = isSame ? last : next;

      if (equal >= 6 && (elapsed > 5000 || (!isAnimated() && (elapsed > 1000 || (await isDue())))))
        return;

      if (elapsed > 5000) throw new Error(`The group of ${target} still moves after 5 seconds`);
    }
  };

  /** Whether a popup opened during the visit and is still open. */
  const state = async (): Promise<Opened> => {
    follow();
    const found = await resolve();

    return { open: isOpen(), named: found.length > 0 };
  };

  // Called before anything opens, scrolls or takes the focus.
  const keep = async () => {
    const open = openNow();

    restoreOffsets = keepOffsets();
    wasExpanded = isExpanded();
    placed = places();
    animated = new Set(document.getAnimations());
    before = new Map(
      await Promise.all(
        open.map(async (popup) => [popup, await isSeen(drawnParts(popup))] as const),
      ),
    );
  };

  /**
   * Prepares to close a popup that the mouse or the focus will open. Answers whether there is one
   * to look for: the element declares it and is no part of an open menu, which Escape could close
   * whole.
   */
  const attend = async () => {
    if (!trigger.matches(declares) || isInMenu(trigger)) return false;
    await keep();

    return true;
  };

  /** What the window shows of the popup after a key, and whether the focus is on something. */
  const read = async (key: PopupKey) => {
    if (!follow())
      throw new Error("The trigger left the page. Give an id to a trigger that is drawn anew");
    const found = await resolve(key);
    const open = isOpen();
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

  /** Why the trigger gets neither the focus nor its key. */
  const unvisited = (node: HTMLElement) => {
    if (isInMenu(node)) return "The trigger is inside an open menu";

    if (isForPointer(node)) return "The trigger is out of the tab order";

    // The focus may be in a dialog beside the trigger, which tells nothing of the trigger's popup.
    return isExpanded() || ownPopups(node).some(isElementOpen)
      ? "The popup is open before the key"
      : undefined;
  };

  /** Scrolls the page a window past the trigger. Answers why it could not. */
  const leaveWindow = async () => {
    await scrollOut(trigger, room);
    await groupRests(async () => !trigger.isConnected || !(await isSeen([trigger])));

    if (!follow()) return "The page removes the trigger when it scrolls out of the window";
    demandFocus("when the page scrolled");

    return (await isSeen([trigger])) ? "Nothing scrolls the trigger out of the window" : undefined;
  };

  /**
   * Focuses the trigger for the key that opens its popup, in the window or, for `away`, scrolled
   * out of it. Answers nothing for an element that declares no popup.
   */
  const place = async (): Promise<Opening | undefined> => {
    if (!(trigger instanceof HTMLElement) || !trigger.matches(declares)) return undefined;
    const key = isField(trigger) ? "ArrowDown" : "Enter";
    await keep();
    const reason = unvisited(trigger);

    if (reason !== undefined) return { key, open: false, skipped: reason };

    // The focus brings a trigger from outside the window to its middle, and leaves another where it
    // is. A page may do so smoothly, and would still scroll at the key.
    focus();
    const block = (await isSeen([trigger])) ? "nearest" : "center";
    follow();
    popups = ownPopups(trigger);
    const open = isOpen();
    // Beside the popup that the trigger names, the focus may open another. Where it names none,
    // nothing tells the two apart. Read before anything scrolls, as `openedSince` needs it.
    const isUnclear = popups.length === 0 && (await openedSince()).length > 0;

    demandFocus("before the key");

    // Enter would close it. ArrowDown moves in a list that is open, which is read as any other.
    if (open && key === "Enter")
      return { key, open, skipped: "The focus opens the popup before the key" };

    // One that is not the trigger's own may hide with the focus alone, so it is not stated open.
    if (isUnclear && key === "Enter")
      return {
        key,
        open,
        skipped: "The focus opens a popup before the key, and the trigger names none",
      };

    if (away) return { key, open, skipped: await leaveWindow() };
    trigger.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
    await groupRests();
    demandFocus("when the page scrolled");

    return { key, open };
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
      const last = innermost();

      if (last instanceof HTMLElement || last instanceof SVGElement) last.blur();
      room.remove();
      restoreOffsets();
    },
    /**
     * Waits until the group rests, and up to a second for the page to bring it back where it was
     * before the visit, or to draw again what the scroll removed.
     */
    returned: () => groupRests(() => isPlaced(places(), placed)),
  };
};
