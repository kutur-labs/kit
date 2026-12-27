// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import { describe, flatTree, located, style } from "./dom.ts";
import { isRunning } from "./settle.ts";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const root = node.getRootNode();

  const parent =
    node.assignedSlot ?? node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

// An element of the top layer is painted beside the page, so the opacity of what holds it in the
// document does not count. `checkVisibility` counts it.
const isOpaque = (nodes: ReadonlyArray<Element>) => {
  const top = nodes.findIndex((node) => node.matches(":popover-open, :modal"));

  return nodes.every((node, index) => style(node).opacity !== "0" || (top >= 0 && index > top));
};

const isVisible = (node: Element) => node.checkVisibility({ visibilityProperty: true });

const isDrawn = (node: Element) => isVisible(node) && isOpaque(lineage(node));

// The browser clips by each scroller and knows the top layer, which rectangles do not. It reports
// all the nodes of one observer in its first callback, and never without a node.
const isSeen = (nodes: ReadonlyArray<Element>) =>
  nodes.length === 0
    ? Promise.resolve(false)
    : new Promise<boolean>((resolve) => {
        const observer = new IntersectionObserver((entries) => {
          observer.disconnect();
          resolve(
            entries.some(({ intersectionRect: { width, height } }) => width >= 1 && height >= 1),
          );
        });

        for (const node of nodes) observer.observe(node);
      });

const innermost = () => {
  let node = document.activeElement;

  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;

  return node === document.body || node === document.documentElement ? null : node;
};

// A native field at opacity 0 behind a mark drawn in its place is common, so its own opacity does
// not count. The opacity around it does, as a mark there is transparent too.
const isFocusDrawn = (node: Element) =>
  node.matches("input, select, textarea")
    ? isVisible(node) && isOpaque(lineage(node).slice(1))
    : isDrawn(node);

const only = (selector: string) => {
  const matches = document.querySelectorAll(selector);
  const node = matches[0];

  if (!node || matches.length !== 1)
    throw new Error(`Expected one ${selector}, found ${matches.length}`);

  return node;
};

const isHidden = (node: Element) => ["hidden", "clip"].includes(style(node).overflowY);

// Whether a reader cannot scroll the window. It takes its overflow from body where html sets none.
const isLocked = () => {
  const { documentElement: html, body } = document;

  return isHidden(html) || (style(html).overflowY === "visible" && isHidden(body));
};

const scrolls = (node: Element) =>
  ["auto", "scroll"].includes(style(node).overflowY) && node.scrollHeight > node.clientHeight;

// A page takes room to scroll only where it does not scroll and more content would have made it
// scroll: nothing on it reaches the end of the window, as the box of an app with scrollers of its
// own does, and body does not cut it off. A fixed box, such as a region for toasts, is no part of
// that. A fixed or sticky trigger stays where it is on a longer page, and room would push a sticky
// one out of the box that holds it.
const isExtensible = (root: Element, around: ReadonlyArray<Element>) =>
  root.scrollHeight <= root.clientHeight &&
  !isHidden(document.body) &&
  !around.some((node) => ["fixed", "sticky"].includes(style(node).position)) &&
  flatTree(document.body).every(
    (node) =>
      node.getBoundingClientRect().bottom < innerHeight ||
      lineage(node).some((holder) => style(holder).position === "fixed"),
  );

// Out of flow and beside body, the room moves nothing and leaves the app's child indices alone.
const addRoom = (room: HTMLElement) => {
  room.dataset["kuturAuditRoom"] = "";
  room.style.cssText = `all:initial;position:absolute;left:0;top:0;width:1px;height:${3 * innerHeight}px;visibility:hidden`;
  document.body.after(room);
};

// Down, as the wheel does: the innermost scroller first, until the trigger is a window above the
// window. One pixel above it, a popup below the trigger would still show.
const scrollPast = (trigger: Element, room: HTMLElement) => {
  const root = document.scrollingElement ?? document.documentElement;
  const around = lineage(trigger);

  if (isExtensible(root, around)) addRoom(room);

  for (const node of around)
    if (node === root ? !isLocked() : scrolls(node))
      node.scrollBy({
        top: Math.max(0, trigger.getBoundingClientRect().bottom + innerHeight),
        behavior: "instant",
      });
};

// Any box may scroll when the focus moves into a popup, so every offset is kept.
const keep = () => {
  const offsets = flatTree(document.documentElement).map((node) => ({
    node,
    left: node.scrollLeft,
    top: node.scrollTop,
  }));

  const focus = innermost();
  const focusVisible = focus?.matches(":focus-visible") ?? false;

  return () => {
    const last = innermost();

    if (focus?.isConnected && (focus instanceof HTMLElement || focus instanceof SVGElement))
      focus.focus({ preventScroll: true, focusVisible });
    else if (last instanceof HTMLElement || last instanceof SVGElement) last.blur();

    for (const { node, left, top } of offsets) node.scrollTo({ left, top, behavior: "instant" });
  };
};

// What a finite animation still moves. One of a script runs on in a popup that has closed.
const animated = () => {
  for (const animation of document.getAnimations()) {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

    if (isRunning(animation) && target?.checkVisibility()) return target;
  }

  return undefined;
};

const box = (node: Element): ReadonlyArray<unknown> => {
  const { left, top, width, height } = node.getBoundingClientRect();

  return [node, isDrawn(node), ...[left, top, width, height].map(Math.round)];
};

const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

export const watchPopup = ({ trigger: target, popup }: PopupOptions) => {
  const at = located(only(target));
  // Each reading finds the popup anew: a key may replace it.
  const matches = () => [...document.querySelectorAll(popup)];
  const shows = () => isSeen(matches().flatMap(flatTree).filter(isDrawn));

  matches();
  const room = document.createElement("div");
  const putBack = keep();
  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [innermost(), ...matches().flatMap(box)];
  let before: ReadonlyArray<unknown> = [];
  let isUnseen = false;

  const read = async (key: string, away: boolean) => {
    const issues: GeometryFinding[] = [];
    const isClosing = key === "Escape";
    const where = away ? ", with the trigger scrolled out" : "";

    const report = (_tag: GeometryFinding["_tag"], property: string, expected: 0 | 1) => {
      issues.push({ _tag, at, property, expected, actual: 1 - expected, state: "keyboard" });
    };

    const isShown = await shows();

    if (isClosing && isShown)
      report("PopupVisibility", `${popup} still shows after Escape${where}`, 0);

    if (!isClosing && !isShown)
      report("PopupVisibility", `no part of ${popup} shows in the window after ${key}${where}`, 1);

    const focus = innermost();

    if (focus === null)
      report("KeyboardNavigation", `${focusLost} nothing after ${key}${where}`, 1);
    else if (!isFocusDrawn(focus))
      report(
        "KeyboardNavigation",
        `${focusLost} ${located(focus)}, which is not drawn, after ${key}${where}`,
        1,
      );

    return issues;
  };

  // What changes while a popup is mounted, placed, hidden with its trigger and left by the focus.
  const reading = () => [...state(), ...[...document.querySelectorAll(target)].flatMap(box)];

  // Gives the page up to a second to bring about what `isDue` waits for. Then no finite animation
  // may run, and six frames in a row have to read the same: a component places a popup, hides it
  // and loses the focus in frames of their own.
  const rest = async (
    after: string,
    isDue: () => Promise<boolean> = () => Promise.resolve(true),
  ) => {
    const started = performance.now();
    let last: ReadonlyArray<unknown> = [];
    let equal = 0;
    let hasTurned = false;

    while (equal < 6) {
      await frame();
      const elapsed = performance.now() - started;
      const moving = animated();

      if (elapsed > 5000)
        throw new Error(
          `The page did not come to rest within 5 seconds after ${after}${moving ? `: ${describe(moving)} is still animating` : ""}`,
        );
      hasTurned ||= elapsed > 1000 || (await isDue());
      const next = reading();
      equal = isSame(next, last) && hasTurned && !moving ? equal + 1 : 0;
      last = next;
    }
  };

  const restore = () => {
    room.remove();
    putBack();
  };

  return {
    /**
     * Focuses the trigger as Tab does and, for `away`, scrolls the page past it. Answers the
     * trigger to press the key on, and none where it still shows or lost the focus: no reader
     * presses such a trigger out of the window.
     */
    place: async (away: boolean) => {
      const trigger = only(target);

      if (trigger instanceof HTMLElement || trigger instanceof SVGElement) {
        // An element that has the focus is not scrolled into the window by another call.
        if (trigger === innermost()) trigger.blur();
        trigger.focus({ focusVisible: true });
      }

      await rest("the focus");

      if (document.activeElement !== trigger) throw new Error(`${at} did not take the focus`);

      if (away) {
        scrollPast(trigger, room);
        await rest("the scroll");
      }

      before = state();

      if (!away) return [target];

      return document.activeElement === trigger && !(await isSeen([trigger])) ? [target] : [];
    },
    /** What is wrong once the page rests after the key. */
    read: async (key: string, away: boolean) => {
      await rest(key, async () => (await read(key, away)).length === 0);

      return read(key, away);
    },
    /**
     * Gets the page ready for the Escape that closes what the key opened, and answers the trigger.
     * Answers none where the key changed nothing: that Escape would close a dialog around it.
     */
    leave: () => {
      if (isSame(state(), before)) return [];

      const trigger = document.querySelector(target);

      // An Escape on nothing reaches no handler of the popup or its trigger.
      if (innermost() === null && (trigger instanceof HTMLElement || trigger instanceof SVGElement))
        trigger.focus({ preventScroll: true });
      isUnseen = isSame(state(), before);

      return [target];
    },
    restore,
    /** Puts the page back, once it has closed the popup where it `isClosing`. */
    finish: async (isClosing: boolean) => {
      try {
        // A popup that closes late moves the focus late. One that is out of sight while it is open
        // gives no sign of its end, so it gets all the time there is.
        if (isClosing)
          await rest("Escape", () => Promise.resolve(!isUnseen && isSame(state(), before)));
      } finally {
        restore();
      }
    },
  };
};
