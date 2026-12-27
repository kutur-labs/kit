// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import type { Box } from "./pixels.ts";

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import { childrenOf, clipMarginOf, describe, flatTree, located, style, unshadowed } from "./dom.ts";
import { meet } from "./pixels.ts";
import { isRunning } from "./settle.ts";

const doc = () => unshadowed(document);

const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const { assignedSlot, parentElement } = unshadowed(node);
  const root = unshadowed(node).getRootNode();
  const parent = assignedSlot ?? parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

const matches = (node: Element, selector: string) => unshadowed(node).matches(selector);

const isModal = (node: Element) => matches(node, ":modal");

const isTop = (node: Element) => isModal(node) || matches(node, ":popover-open");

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

const innermost = () => {
  const { activeElement, documentElement, body } = doc();
  let node = activeElement;

  for (let next = node; next; next = unshadowed(next).shadowRoot?.activeElement ?? null)
    node = next;

  return node === body || node === documentElement ? null : node;
};

// The modal dialog that makes all beside it inert, also from a shadow root. Of several open ones
// it is the one with the focus or the trigger. No property tells the order of the others.
const activeModal = (trigger: Element | null) => {
  for (const node of [innermost(), trigger]) {
    const modal = node && lineage(node).find(isModal);

    if (modal) return modal;
  }

  return flatTree(doc().documentElement).filter(isModal).at(-1);
};

const takesPointer = (node: Element, modal: Element | undefined) => {
  const around = lineage(node);

  return (
    style(node).pointerEvents !== "none" &&
    !around.some((holder) => matches(holder, "[inert]")) &&
    (!modal || around.includes(modal))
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
  const tree = root instanceof ShadowRoot ? root : doc();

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
const isPainted = (seen: ReadonlyArray<Part>, trigger: Element | null) => {
  if (seen.some(({ target }) => !isHideable(target))) return true;
  const modal = activeModal(trigger);
  const told = seen.filter(({ target }) => takesPointer(target, modal));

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

const transforms =
  "transform translate rotate scale perspective filter backdrop-filter offset-path".split(" ");

// Whether a box holds the fixed boxes in it, as one that is transformed or contained does.
// `will-change` holds them for each property of which some value would.
const holdsFixed = (box: Element) => {
  const read = (property: string) => style(box).getPropertyValue(property);
  const announced = read("will-change").replaceAll("-webkit-", "").split(/,\s*/);

  return (
    transforms.some((property) => !["", "none"].includes(read(property))) ||
    /\b(?:layout|paint|strict|content)\b/.test(read("contain")) ||
    read("content-visibility") === "auto" ||
    read("transform-style") === "preserve-3d" ||
    [...transforms, "contain", "transform-style"].some((property) => announced.includes(property))
  );
};

// The box whose overflow is that of the window: body only where html is visible on both axes.
const windowBox = () => {
  const { documentElement, body } = doc();
  const { overflowX, overflowY } = style(documentElement);

  return overflowX === "visible" && overflowY === "visible" ? body : documentElement;
};

// The fixed boxes that clip an element. Firefox 162 takes an element in one as clipped by the window
// alone.
const fixedClippers = (node: Element): ReadonlyArray<Element> => {
  const found: Element[] = [];
  let escapes = false;

  for (const box of lineage(node)) {
    const { position, overflowX, overflowY } = style(box);
    const isFixed = position === "fixed" || isTop(box);

    if (box === node || !escapes || holdsFixed(box)) {
      if (
        box !== node &&
        box !== windowBox() &&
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

const seenOf = async (nodes: ReadonlyArray<Element>): Promise<ReadonlyArray<Part>> => {
  if (nodes.length === 0) return [];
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

  return seen.filter(({ box }) => hasArea(box));
};

const focusable = (node: Element | null) =>
  node instanceof HTMLElement || node instanceof SVGElement ? unshadowed(node) : undefined;

const only = (selector: string) => {
  const found = doc().querySelectorAll(selector);
  const node = found[0];

  if (!node || found.length !== 1)
    throw new Error(`Expected one ${selector}, found ${found.length}`);

  return node;
};

// Whether a reader cannot scroll the window. Engines disagree where html or body is contained, and
// WebKit scrolls where html alone clips. No measure tells them apart, so the reference states both
// as limits.
const isLocked = () => ["hidden", "clip"].includes(style(windowBox()).overflowY);

const isClipping = (node: Element) => {
  const { overflowX, overflowY, contain, contentVisibility } = style(node);

  return (
    overflowX !== "visible" ||
    overflowY !== "visible" ||
    contentVisibility !== "visible" ||
    /\b(?:paint|strict|content)\b/.test(contain)
  );
};

const within = (node: Element): ReadonlyArray<Element> =>
  isClipping(node) ? [] : childrenOf(node).flatMap((child) => [child, ...within(child)]);

// An element and what it draws, which may lie beyond its box where it does not clip.
const partsOf = (node: Element) => [node, ...within(node).filter(isDrawn)];

const isField = (node: Element) => matches(node, "input, select, textarea");

// A native field at opacity 0 behind a mark drawn in its place is common, so its own opacity does
// not count. The opacity around it does, as a mark there is transparent too.
const isOpaqueControl = (node: Element) => isOpaque(lineage(node).slice(isField(node) ? 1 : 0));

const isFocusDrawn = (node: Element) =>
  isVisible(node) &&
  isOpaqueControl(node) &&
  (isField(node) || partsOf(node).some((part) => hasArea(rectOf(part))));

const bottomOf = (trigger: Element) =>
  Math.max(
    ...partsOf(trigger)
      .map(rectOf)
      .filter(hasArea)
      .map(({ bottom }) => bottom),
  );

// The boxes that scroll around a trigger, from the inside out.
const scrollersOf = (trigger: Element) => {
  const root = doc().scrollingElement;

  return lineage(trigger)
    .slice(1)
    .filter((box) =>
      box === root ? !isLocked() : ["auto", "scroll"].includes(style(box).overflowY),
    );
};

// Down: the innermost box that can scroll first, until the trigger is a window above the window.
// One pixel above it, a popup below the trigger would still show. A scroll may move the trigger to
// other boxes or make one scroll that did not, so each turn finds them anew and tries them.
const scrollPast = async (
  trigger: Element,
  rest: (isDue?: () => Promise<boolean>) => Promise<void>,
) => {
  const deadline = performance.now() + 5000;
  const missing = () => bottomOf(trigger) + innerHeight;
  // The length of each box at which the page took a scroll of it back, as by a script or a snap.
  const returned = new Map<Element, number>();
  let covered = 0;

  const push = () => {
    for (const box of scrollersOf(trigger)) {
      const { scrollTop: from, scrollHeight } = unshadowed(box);

      if (returned.get(box) === scrollHeight) continue;
      // The trigger may stick for a hundred windows, so each scroll is as long as all before it.
      unshadowed(box).scrollBy({ top: Math.max(missing(), covered), behavior: "instant" });

      if (unshadowed(box).scrollTop > from) return { box, from };
    }

    return undefined;
  };

  const lengths = () =>
    scrollersOf(trigger).flatMap((box) => [
      box,
      unshadowed(box).clientHeight,
      unshadowed(box).scrollHeight,
    ]);

  while (missing() >= 1 && performance.now() < deadline) {
    const pushed = push();

    if (pushed) {
      await rest();
      const { scrollTop, scrollHeight } = unshadowed(pushed.box);

      if (scrollTop > pushed.from) {
        covered += scrollTop - pushed.from;
        returned.clear();
      } else returned.set(pushed.box, scrollHeight);
    } else {
      // A list may add rows at its end, and only once it has drawn the end.
      const before = lengths();
      await rest(() => Promise.resolve(!isSame(lengths(), before)));

      if (isSame(lengths(), before)) return;
    }
  }
};

// A body or html that a script focused has the focus too, and not one that stands for no focus.
const focused = () => innermost() ?? doc().querySelector("html:focus, body:focus");

const named = (node: Element | null) => (node ? located(node) : "nothing");

// Any box may scroll when the focus moves into a popup, so every offset is kept. Answers how to put
// them back, which tells what is not as before.
const keep = () => {
  const boxes = flatTree(doc().documentElement).map((node) => {
    const { scrollLeft: left, scrollTop: top } = unshadowed(node);

    return { node, left, top };
  });

  const focus = focused();
  const focusVisible = focus !== null && matches(focus, ":focus-visible");

  const refocus = () => {
    if (focus && unshadowed(focus).isConnected)
      focusable(focus)?.focus({ preventScroll: true, focusVisible });
    else focusable(focused())?.blur();
  };

  const offsets = boxes.map(
    ({ node, left, top }) =>
      () =>
        unshadowed(node).scrollTo({ left, top, behavior: "instant" }),
  );

  return () => {
    for (const putBack of [refocus, ...offsets]) {
      try {
        putBack();
      } catch {
        // A page may replace what one of these calls. What it left undone is read below.
      }
    }

    const now = focused();

    if (now !== focus) return `the focus is on ${named(now)} instead of ${named(focus)}`;

    for (const { node, left, top } of boxes) {
      const { scrollLeft, scrollTop } = unshadowed(node);

      if (scrollLeft !== left || scrollTop !== top)
        return `${located(node)} is scrolled to ${scrollLeft}, ${scrollTop} instead of ${left}, ${top}`;
    }

    return undefined;
  };
};

// What a finite animation still moves. One of a script runs on in a popup that has closed.
const animated = () => {
  for (const animation of doc().getAnimations()) {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

    if (isRunning(animation) && target && isVisible(target)) return target;
  }

  return undefined;
};

// One that is open and out of sight has to be closed too.
const visibility = (node: Element) => [
  isTop(node),
  unshadowed(node).checkVisibility(),
  isVisible(node),
];

// What shows of an element and where. One without a box of its own, such as the holder of a portal,
// is where its children are. Inside a box that shows, something may turn for ever.
const outline = (node: Element): ReadonlyArray<unknown> => {
  const rect = rectOf(node);
  const { left, top, width, height } = rect;

  if (isDrawn(node) && hasArea(rect))
    return [node, true, ...[left, top, width, height].map(Math.round)];

  return [node, false, ...visibility(node), ...childrenOf(node).flatMap(outline)];
};

// All that a key may change on an element itself. The order of its attributes tells nothing.
const signature = (node: Element): ReadonlyArray<unknown> => [
  node,
  ...visibility(node),
  ...[...unshadowed(node).attributes].map(({ name, value }) => `${name}=${value}`).sort(),
];

export const watchPopup = ({ trigger: target, popup, scrolled = true }: PopupOptions) => {
  // Body then scrolls beside the window, whose offset no element has.
  if (doc().scrollingElement === null)
    throw new Error("The document has no scrolling element. Start it with <!doctype html>.");
  const at = located(only(target));
  // Each reading finds the popup anew: a key may replace it.
  const popups = () => [...doc().querySelectorAll(popup)];
  const triggers = () => [...doc().querySelectorAll(target)];

  const isSeen = async (nodes: ReadonlyArray<Element>) =>
    isPainted(await seenOf(nodes), triggers()[0] ?? null);

  const shows = () => isSeen(popups().flatMap(flatTree).filter(isDrawn));

  popups();
  const putBack = keep();

  const restore = () => {
    const left = putBack();

    if (left !== undefined) throw new Error(`The page could not be put back: ${left}`);
  };

  const shown = () => [innermost(), ...popups().flatMap(outline)];
  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [...shown(), ...[...triggers(), ...popups()].flatMap(signature)];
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
  const reading = () => [...shown(), ...triggers().flatMap(outline)];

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
    if (trigger === doc().activeElement) {
      focusable(innermost())?.blur();
      await frame();
    }

    focusable(trigger)?.focus({ focusVisible: true });

    await rest("the focus");

    if (doc().activeElement !== trigger) throw new Error(`${at} did not take the focus`);

    if (!isOpaqueControl(trigger) || !(await isSeen(partsOf(trigger))))
      throw new Error(
        `${at} shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Draw a box of that size for it or in it.`,
      );

    return trigger;
  };

  // Scrolls the trigger out of the window, and fails where `scrolled` says otherwise than the page.
  const leaveWindow = async (away: boolean) => {
    const trigger = await enter();

    await scrollPast(trigger, (isDue) => rest("the scroll", isDue));
    const parts = await seenOf(partsOf(trigger));
    const isShown = isPainted(parts, trigger);
    const isOut = !isShown && doc().activeElement === trigger;

    if (isOut === scrolled) return;

    if (isOut)
      throw new Error(
        `${at} can be scrolled out of the window, where a reader can still press the key. Remove "scrolled: false".`,
      );

    const [failure, remedy] = isShown
      ? [
          `cannot be scrolled out of the window: after the scroll it still shows, down to ${Math.round(Math.max(...parts.map(({ box }) => box.bottom)))}px below the top of the window`,
          'Put content below it if the page is too short, or pass "scrolled: false" if the layout keeps it in the window',
        ]
      : [
          "loses the focus when it is scrolled out of the window",
          'Keep the focus on it, or pass "scrolled: false"',
        ];

    throw new Error(`${at} ${failure}. ${away ? "The first visit changed that" : remedy}.`);
  };

  return {
    // Focuses the trigger and, for `away`, scrolls it out of the window. In place it tries the
    // scroll too, so that a wrong `scrolled` fails before any key is pressed.
    place: async (away: boolean) => {
      await leaveWindow(away);

      if (!away) {
        restore();
        await rest("the scroll back");
        await enter();
      }

      before = state();
    },
    // What is wrong once the page rests after the key.
    read: async (key: string, isClosing: boolean, away: boolean) => {
      await rest(key, async () => (await read(key, isClosing, away)).length === 0);

      return read(key, isClosing, away);
    },
    // Gets the page ready for the Escape that closes what the key opened, and answers the trigger.
    // Answers none where the key changed nothing: that Escape would close a dialog around it.
    leave: () => {
      if (isSame(state(), before)) return [];

      const trigger = triggers()[0] ?? null;

      // An Escape on nothing reaches no handler of the popup or its trigger.
      if (innermost() === null) focusable(trigger)?.focus({ preventScroll: true });
      isUnseen = isSame(state(), before);

      return [target];
    },
    // Puts the page back and answers what it could not.
    putBack,
    // Puts the page back, once it has closed the popup where it `isClosing`.
    finish: async (isClosing: boolean) => {
      try {
        // A popup that closes late moves the focus late. One that is out of sight while it is open
        // gives no sign of its end, so it gets all the time there is.
        if (isClosing)
          await rest("Escape", () => Promise.resolve(!isUnseen && isSame(state(), before)));
      } catch (cause) {
        putBack();
        throw cause;
      }

      restore();
    },
  };
};
