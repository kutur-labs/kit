// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import type { Box } from "./pixels.ts";

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import { childrenOf, clipMarginOf, describe, flatTree, located, style, unshadowed } from "./dom.ts";
import { meet } from "./pixels.ts";
import { isRunning } from "./settle.ts";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const { assignedSlot, parentElement } = unshadowed(node);
  const root = unshadowed(node).getRootNode();
  const parent = assignedSlot ?? parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

const matches = (node: Element, selector: string) => unshadowed(node).matches(selector);

const isTop = (node: Element) => matches(node, ":popover-open, :modal");

const rectOf = (node: Element) => unshadowed(node).getBoundingClientRect();

// An element of the top layer is painted beside the page, so the opacity of what holds it in the
// document does not count. `checkVisibility` counts it, and the one of an element without a box.
const isOpaque = (nodes: ReadonlyArray<Element>) => {
  const top = nodes.findIndex(isTop);

  return nodes.every((node, index) => {
    const { opacity, display } = style(node);

    return opacity !== "0" || display === "contents" || (top >= 0 && index > top);
  });
};

const hasArea = ({ left, top, right, bottom }: Box) => right - left >= 1 && bottom - top >= 1;

const isVisible = (node: Element) => unshadowed(node).checkVisibility({ visibilityProperty: true });

const isDrawn = (node: Element) => isVisible(node) && isOpaque(lineage(node));

// Whether `position-visibility` may hide an element: by default with an anchor that a scroller clips
// away, with `no-overflow` where it does not fit, and with `anchors-valid`, which Firefox computes as
// `anchor-valid`, where any anchor it names is missing.
const isHideable = (node: Element) =>
  lineage(node).some((holder) => {
    const read = (property: string) => style(holder).getPropertyValue(property);
    const visibility = read("position-visibility");

    return (
      /no-overflow|anchors?-valid/.test(visibility) ||
      (!["", "always"].includes(visibility) &&
        (read("position-area") !== "none" || !["normal", "none"].includes(read("position-anchor"))))
    );
  });

const takesPointer = (node: Element, modals: ReadonlyArray<Element>) => {
  const around = lineage(node);

  return (
    style(node).pointerEvents !== "none" &&
    !around.some((holder) => matches(holder, "[inert]")) &&
    modals.every((modal) => around.includes(modal))
  );
};

/** An element and the part of its box that shows. */
interface Part {
  readonly target: Element;
  readonly box: Box;
}

// The edges, a pixel inside, and the middle.
const across = (start: number, end: number) => {
  const inset = Math.min(1, (end - start) / 2);

  return [start + inset, (start + end) / 2, end - inset];
};

// Each line of a text and each side of a ring may be all that is painted there.
const isHit = ({ target, box }: Part) => {
  const root = unshadowed(target).getRootNode();
  const tree = root instanceof ShadowRoot ? root : document;

  return [...unshadowed(target).getClientRects()].some((rect) => {
    const line = meet(rect, box);

    return (
      hasArea(line) &&
      across(line.left, line.right).some((x) =>
        across(line.top, line.bottom).some((y) => tree.elementsFromPoint(x, y).includes(target)),
      )
    );
  });
};

// What `position-visibility` hides keeps its box and its computed styles. Only a hit test misses
// it, as it misses all that takes no pointer: that shows, unless the rest of the popup is hidden.
const isPainted = (seen: ReadonlyArray<Part>) => {
  if (seen.some(({ target }) => !isHideable(target))) return true;
  // A modal dialog makes the page around it inert, also from a shadow root.
  const modals = flatTree(document.documentElement).filter((node) => matches(node, ":modal"));
  const told = seen.filter(({ target }) => takesPointer(target, modals));

  return told.length > 0 ? told.some(isHit) : seen.length > 0;
};

// The browser clips by each scroller and knows the top layer, which rectangles do not. It reports
// all the nodes of one observer in its first callback, and never without a node.
const shownIn = (nodes: ReadonlyArray<Element>, options?: IntersectionObserverInit) =>
  new Promise<ReadonlyMap<Element, Box>>((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      observer.disconnect();
      resolve(new Map(entries.map((entry) => [entry.target, entry.intersectionRect])));
    }, options);

    for (const node of nodes) observer.observe(node);
  });

// Whether a box holds the fixed boxes in it, as one that is transformed or contained does.
const holdsFixed = (box: Element) => {
  const read = (property: string) => style(box).getPropertyValue(property);
  const announced = read("will-change").split(/,\s*/);

  return (
    ["transform", "translate", "rotate", "scale", "perspective", "filter", "backdrop-filter"].some(
      (property) => !["", "none"].includes(read(property)) || announced.includes(property),
    ) ||
    /\b(?:layout|paint|strict|content)\b/.test(read("contain")) ||
    read("content-visibility") === "auto" ||
    read("transform-style") === "preserve-3d"
  );
};

// A form or an image named body takes the place of `document.body`.
const isBody = (node: Element) => node === document.querySelector("body");

// The fixed boxes that clip an element. Firefox 162 takes an element in one as clipped by the window
// alone. The overflow of body may be that of the window.
const fixedClippers = (node: Element): ReadonlyArray<Element> => {
  const found: Element[] = [];
  let escapes = false;

  for (const box of lineage(node)) {
    const { position, overflowX, overflowY } = style(box);
    const isFixed = position === "fixed" || isTop(box);

    if (box === node || !escapes || holdsFixed(box)) {
      if (
        box !== node &&
        !isBody(box) &&
        isFixed &&
        (overflowX !== "visible" || overflowY !== "visible")
      )
        found.push(box);
      escapes = isFixed;
    }

    if (isTop(box)) break;
  }

  return found;
};

const clipOf = (box: Element): IntersectionObserverInit => {
  const { overflowX, overflowY } = style(box);

  const margin = (overflow: string) => (overflow === "visible" ? 1e6 : clipMarginOf(box));

  return { root: box, rootMargin: `${margin(overflowY)}px ${margin(overflowX)}px` };
};

const isSeen = async (nodes: ReadonlyArray<Element>) => {
  if (nodes.length === 0) return false;
  const clippers = new Map(nodes.map((node) => [node, fixedClippers(node)]));
  const fixed = [...new Set([...clippers.values()].flat())];

  const [inWindow, ...inFixed] = await Promise.all([
    shownIn(nodes),
    ...fixed.map((box) => shownIn(nodes, clipOf(box))),
  ]);

  const seen = [...inWindow].map(([target, shown]) => ({
    target,
    box: inFixed.reduce((box, within, index) => {
      const clipper = fixed[index];
      const part = within.get(target);

      return clipper && part && clippers.get(target)?.includes(clipper) ? meet(box, part) : box;
    }, shown),
  }));

  return isPainted(seen.filter(({ box }) => hasArea(box)));
};

const innermost = () => {
  let node = document.activeElement;

  for (let next = node; next; next = unshadowed(next).shadowRoot?.activeElement ?? null)
    node = next;

  return node === null || isBody(node) || node === document.documentElement ? null : node;
};

const focusable = (node: Element | null) =>
  node instanceof HTMLElement || node instanceof SVGElement ? unshadowed(node) : undefined;

const only = (selector: string) => {
  const found = document.querySelectorAll(selector);
  const node = found[0];

  if (!node || found.length !== 1)
    throw new Error(`Expected one ${selector}, found ${found.length}`);

  return node;
};

const isHidden = (node: Element) => ["hidden", "clip"].includes(style(node).overflowY);

// Whether a reader cannot scroll the window. It takes its overflow from body only where html is
// visible on both axes. Engines disagree where html or body is contained, and WebKit scrolls where
// html alone clips. No measure tells them apart, so the reference states both as limits.
const isLocked = () => {
  const html = document.documentElement;
  const { overflowX, overflowY } = style(html);

  return isHidden(
    (overflowX === "visible" && overflowY === "visible" && document.querySelector("body")) || html,
  );
};

const within = (node: Element): ReadonlyArray<Element> =>
  style(node).overflowY === "visible"
    ? childrenOf(node).flatMap((child) => [child, ...within(child)])
    : [];

// An element and what it draws, which may lie beyond its box where it does not clip. Its own opacity
// does not count: a native control behind a drawn mark is where the mark is.
const partsOf = (node: Element) => [node, ...within(node).filter(isDrawn)];

// A native field at opacity 0 behind a mark drawn in its place is common, so its own opacity does
// not count, and neither does its size. The opacity around it does, as a mark there is transparent
// too.
const isFocusDrawn = (node: Element) =>
  matches(node, "input, select, textarea")
    ? isVisible(node) && isOpaque(lineage(node).slice(1))
    : isDrawn(node) && partsOf(node).some((part) => hasArea(rectOf(part)));

const bottomOf = (trigger: Element) =>
  Math.max(
    ...partsOf(trigger)
      .map(rectOf)
      .filter(hasArea)
      .map(({ bottom }) => bottom),
  );

const isAtEnd = (box: Element) => {
  const { scrollTop, clientHeight, scrollHeight } = unshadowed(box);

  return scrollTop + clientHeight >= scrollHeight - 1;
};

// The boxes that scroll around a trigger, from the inside out. They are read anew each time: a
// scroll may make a box longer, or make one scroll that did not.
const scrollersOf = (trigger: Element) => {
  const root = document.scrollingElement;
  const around = lineage(trigger);
  // The length at which a box did not scroll, and what the others did to the trigger.
  const stuck = new Map<Element, number>();
  const moving = new Set<Element>();
  const holding = new Set<Element>();

  const holds = (box: Element, isHolder: (css: CSSStyleDeclaration) => boolean) =>
    around.slice(0, around.indexOf(box)).some((inner) => isHolder(style(inner)));

  // A trigger that is fixed in a transformed box moves with it, which only a scroll tells.
  const isBound = (box: Element) =>
    !moving.has(box) && holds(box, ({ position }) => position === "fixed");

  const boxes = () =>
    around
      .slice(1)
      .filter((box) =>
        box === root ? !isLocked() : ["auto", "scroll"].includes(style(box).overflowY),
      );

  const next = () =>
    boxes().find(
      (box) =>
        !isAtEnd(box) &&
        stuck.get(box) !== unshadowed(box).scrollHeight &&
        !(holding.has(box) && isBound(box)),
    );

  return {
    next,
    /** Whether more content could make a box scroll the trigger further. */
    canGrow: () => boxes().some((box) => isAtEnd(box) && !isBound(box)),
    scroll: async (box: Element, distance: number, rest: () => Promise<void>) => {
      const { scrollTop, scrollHeight } = unshadowed(box);
      const place = bottomOf(trigger);

      // The trigger may stick until its box ends, or move by less than its box scrolls.
      unshadowed(box).scrollBy({
        top: holding.has(box) ? scrollHeight : distance,
        behavior: "instant",
      });
      await rest();
      const by = unshadowed(box).scrollTop - scrollTop;
      const moved = place - bottomOf(trigger);

      if (by <= 0) stuck.set(box, scrollHeight);

      if (Math.abs(moved) >= 1) moving.add(box);

      if (Math.abs(moved - by) >= 1) holding.add(box);
    },
    /**
     * The distance that the last box lacks, where its length is all that keeps the trigger in the
     * window, and not a script, a snap or a box that is sticky downwards.
     */
    lack: () => {
      const last = boxes()
        .filter((box) => !isBound(box))
        .at(-1);

      if (!last || !isAtEnd(last) || holding.has(last)) return "";

      if (holds(last, ({ position, top }) => position === "sticky" && top !== "auto")) return "";
      const edge = last === root ? 0 : rectOf(last).top + unshadowed(last).clientTop;
      const distance = Math.ceil(bottomOf(trigger) - Math.max(0, edge));

      return distance > 0
        ? `, and ${last === root ? "the page" : located(last)} would have to scroll ${distance}px further`
        : "";
    },
  };
};

// Down: the innermost box that can scroll first, until the trigger is a window above the window.
// One pixel above it, a popup below the trigger would still show. Answers the distance that is
// missing, where that is all.
const scrollPast = async (
  trigger: Element,
  rest: (isDue?: () => Promise<boolean>) => Promise<void>,
) => {
  const scrollers = scrollersOf(trigger);
  const deadline = performance.now() + 5000;
  const missing = () => bottomOf(trigger) + innerHeight;

  while (missing() >= 1 && performance.now() < deadline) {
    const box = scrollers.next();

    if (box) await scrollers.scroll(box, missing(), rest);
    else {
      if (!scrollers.canGrow()) break;
      // A list may add rows at its end, for ever where the trigger is in a sticky header.
      await rest(() => Promise.resolve(scrollers.next() !== undefined));

      if (!scrollers.next()) break;
    }
  }

  return scrollers.lack();
};

// Any box may scroll when the focus moves into a popup, so every offset is kept.
const keep = () => {
  const offsets = flatTree(document.documentElement).map((node) => {
    const { scrollLeft: left, scrollTop: top } = unshadowed(node);

    return () => unshadowed(node).scrollTo({ left, top, behavior: "instant" });
  });

  // A body or html that a script focused, and not one that stands for no focus.
  const focus = innermost() ?? document.querySelector("html:focus, body:focus");
  const focusVisible = focus !== null && matches(focus, ":focus-visible");

  const refocus = () => {
    if (focus && unshadowed(focus).isConnected)
      focusable(focus)?.focus({ preventScroll: true, focusVisible });
    else focusable(innermost())?.blur();
  };

  // A page may replace what one of these calls, and the rest are put back all the same.
  return () => {
    const failures = [refocus, ...offsets].flatMap((putBack) => {
      try {
        putBack();

        return [];
      } catch (cause) {
        return [String(cause)];
      }
    });

    if (failures[0] !== undefined)
      throw new Error(`The page could not be put back: ${failures[0]}`);
  };
};

// What a finite animation still moves. One of a script runs on in a popup that has closed.
const animated = () => {
  for (const animation of document.getAnimations()) {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

    if (isRunning(animation) && target && isVisible(target)) return target;
  }

  return undefined;
};

// What shows of an element and where. One without a box of its own, such as the holder of a portal,
// is where its children are. Inside a box that shows, something may turn for ever.
const outline = (node: Element): ReadonlyArray<unknown> => {
  const rect = rectOf(node);
  const { left, top, width, height } = rect;

  if (isDrawn(node) && hasArea(rect))
    return [node, true, ...[left, top, width, height].map(Math.round)];
  // One that is open and out of sight has to be closed too.
  const isOpen = matches(node, ":popover-open, [open]");

  return [
    node,
    false,
    isOpen,
    unshadowed(node).checkVisibility(),
    ...childrenOf(node).flatMap(outline),
  ];
};

const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

export const watchPopup = ({ trigger: target, popup, scrolled = true }: PopupOptions) => {
  // Body then scrolls beside the window, whose offset no element has.
  if (document.scrollingElement === null)
    throw new Error("The document has no scrolling element. Start it with <!doctype html>.");
  const at = located(only(target));
  // Each reading finds the popup anew: a key may replace it.
  const popups = () => [...document.querySelectorAll(popup)];
  const shows = () => isSeen(popups().flatMap(flatTree).filter(isDrawn));

  popups();
  const restore = keep();
  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [innermost(), ...popups().flatMap(outline)];
  let before: ReadonlyArray<unknown> = [];
  let isUnseen = false;

  const read = async (key: string, isClosing: boolean, away: boolean) => {
    const issues: GeometryFinding[] = [];
    const where = away ? ", with the trigger scrolled out" : "";

    const report = (_tag: GeometryFinding["_tag"], property: string, expected: 0 | 1) => {
      issues.push({ _tag, at, property, expected, actual: 1 - expected, state: "keyboard" });
    };

    const isShown = await shows();

    if (isClosing && isShown)
      report("PopupVisibility", `${popup} still shows after ${key}${where}`, 0);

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
  const reading = () => [...state(), ...[...document.querySelectorAll(target)].flatMap(outline)];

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

  // Focuses the trigger as Tab does.
  const enter = async () => {
    const trigger = only(target);

    // An element that has the focus is not scrolled into the window by another call, nor in WebKit
    // one whose shadow root has lost it in the same frame.
    if (trigger === document.activeElement) {
      focusable(innermost())?.blur();
      await frame();
    }

    focusable(trigger)?.focus({ focusVisible: true });

    await rest("the focus");

    if (document.activeElement !== trigger) throw new Error(`${at} did not take the focus`);

    return trigger;
  };

  // Scrolls the trigger out of the window, and fails where `scrolled` says otherwise than the page.
  const leaveWindow = async (away: boolean) => {
    const trigger = await enter();

    if (!(await isSeen(partsOf(trigger))))
      throw new Error(
        `${at} shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Give it a box, or draw an element in it that has one.`,
      );

    const lack = await scrollPast(trigger, (isDue) => rest("the scroll", isDue));
    const isShown = await isSeen(partsOf(trigger));
    const isOut = !isShown && document.activeElement === trigger;

    if (isOut === scrolled) return;

    if (isOut)
      throw new Error(
        `${at} can be scrolled out of the window, where a reader can still press the key. Remove "scrolled: false".`,
      );

    const [failure, remedy] = isShown
      ? [
          `cannot be scrolled out of the window: it still shows after the scroll${lack}`,
          'Put content below it if the page is too short, or pass "scrolled: false" if the layout keeps it in the window',
        ]
      : [
          "loses the focus when it is scrolled out of the window",
          'Keep the focus on it, or pass "scrolled: false"',
        ];

    throw new Error(`${at} ${failure}. ${away ? "The first visit changed that" : remedy}.`);
  };

  return {
    /**
     * Focuses the trigger and, for `away`, scrolls it out of the window. In place it tries the
     * scroll too, so that a wrong `scrolled` fails before any key is pressed.
     */
    place: async (away: boolean) => {
      await leaveWindow(away);

      if (!away) {
        restore();
        await rest("the scroll back");
        await enter();
      }

      before = state();
    },
    /** What is wrong once the page rests after the key. */
    read: async (key: string, isClosing: boolean, away: boolean) => {
      await rest(key, async () => (await read(key, isClosing, away)).length === 0);

      return read(key, isClosing, away);
    },
    /**
     * Gets the page ready for the Escape that closes what the key opened, and answers the trigger.
     * Answers none where the key changed nothing: that Escape would close a dialog around it.
     */
    leave: () => {
      if (isSame(state(), before)) return [];

      const trigger = document.querySelector(target);

      // An Escape on nothing reaches no handler of the popup or its trigger.
      if (innermost() === null) focusable(trigger)?.focus({ preventScroll: true });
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
