// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import type { Box } from "./pixels.ts";

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import {
  childrenOf,
  clipMarginOf,
  describe,
  drawsItself,
  flatTree,
  located,
  style,
  unshadowed,
} from "./dom.ts";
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

// `checkVisibility` of Chromium 161 passes over the `display` of a group around a shape.
const isVisible = (node: Element) =>
  unshadowed(node).checkVisibility({ visibilityProperty: true }) &&
  lineage(node).every((holder) => style(holder).display !== "none");

const isDrawn = (node: Element) => isVisible(node) && isOpaque(lineage(node));

// The boxes around an element that `position-visibility` may hide with it, from the inside out, the
// element among them: by default with an anchor that a scroller clips
// away, with `no-overflow` where it does not fit, and with `anchors-valid`, which Firefox computes as
// `anchor-valid`, where any anchor it names is missing.
const hideable = (node: Element) =>
  lineage(node).filter((holder) => {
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
  // An open modal dialog is not inert with what holds it.
  const end = modal ? around.indexOf(modal) : around.length - 1;

  return (
    style(node).pointerEvents !== "none" &&
    end >= 0 &&
    !around.slice(0, end + 1).some((holder) => matches(holder, "[inert]"))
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
// it, as it misses all that takes no pointer. A miss tells of the innermost box around the part that
// may be hidden, and so of all in that box. What no miss tells of counts as showing.
const isPainted = (seen: ReadonlyArray<Part>, trigger: Element | null) => {
  const parts = seen.map((part) => ({ ...part, around: hideable(part.target) }));

  if (parts.some(({ around }) => around.length === 0)) return true;
  const modal = activeModal(trigger);
  const told = parts.filter(({ target }) => takesPointer(target, modal));

  if (told.some(isHit)) return true;
  const hidden = new Set(told.map(({ around }) => around[0]));

  return parts.some(({ around }) => !around.some((box) => hidden.has(box)));
};

// The browser clips by each scroller and knows the top layer, which rectangles do not. It reports
// all the nodes of one observer in its first callback, and never without a node. It gives no box of
// a node that the root does not hold, as of a fixed one that leaves a scroller around it.
const shownIn = (nodes: ReadonlyArray<Element>, options?: IntersectionObserverInit) =>
  new Promise<ReadonlyMap<Element, Box>>((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      observer.disconnect();
      const held = entries.filter((entry) => hasArea(entry.boundingClientRect));
      resolve(new Map(held.map((entry) => [entry.target, entry.intersectionRect])));
    }, options);

    for (const node of nodes) observer.observe(node);
  });

// The box whose overflow is that of the window: body only where html is visible on both axes.
const windowBox = () => {
  const { documentElement, body } = doc();
  const { overflowX, overflowY } = style(documentElement);

  return overflowX === "visible" && overflowY === "visible" ? body : documentElement;
};

// The fixed boxes around an element that clip what they hold. Firefox 162 takes an element in one as
// clipped by the window alone.
const fixedClippers = (node: Element): ReadonlyArray<Element> => {
  const around = lineage(node);
  const top = around.findIndex(isTop);

  return around.slice(1, top < 0 ? undefined : top + 1).filter((box) => {
    const { position, overflowX, overflowY } = style(box);

    return (
      box !== windowBox() &&
      position === "fixed" &&
      (overflowX !== "visible" || overflowY !== "visible")
    );
  });
};

const clipOf = (box: Element): IntersectionObserverInit => {
  const { overflowX, overflowY } = style(box);

  const margin = (overflow: string) => (overflow === "visible" ? 1e6 : clipMarginOf(box));

  return { root: box, rootMargin: `${margin(overflowY)}px ${margin(overflowX)}px` };
};

const seenOf = async (nodes: ReadonlyArray<Element>): Promise<ReadonlyArray<Part>> => {
  if (nodes.length === 0) return [];
  const fixed = [...new Set(nodes.flatMap(fixedClippers))];

  const [inWindow, ...inFixed] = await Promise.all([
    shownIn(nodes),
    ...fixed.map((box) => shownIn(nodes, clipOf(box))),
  ]);

  const seen = [...inWindow].map(([target, shown]) => ({
    target,
    box: inFixed.reduce((box, within) => {
      const part = within.get(target);

      return part ? meet(box, part) : box;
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

// What clips is a box: not an element without one, nor the lines of an inline one, which have no
// client size. A button or a drawing is a box also where it is set inline and has no size.
const isBox = (node: Element) => {
  const { display } = style(node);
  const { clientWidth, clientHeight } = unshadowed(node);

  return (
    display !== "contents" &&
    (display !== "inline" || clientWidth > 0 || clientHeight > 0 || matches(node, drawsItself))
  );
};

const isClipping = (node: Element) => {
  const { overflowX, overflowY, contain, contentVisibility } = style(node);

  if (!isBox(node)) return false;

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
// other boxes, make one scroll that did not or have the page draw the trigger anew, so each turn
// finds all of them again.
const scrollPast = async (
  find: () => Element,
  rest: (isDue?: () => Promise<boolean>) => Promise<void>,
) => {
  const deadline = performance.now() + 5000;
  const missing = () => bottomOf(find()) + innerHeight;
  let covered = 0;

  // Scrolls the innermost box that keeps its scroll. A script or a snap may take one back, once or
  // each time, so a page where only such boxes scroll is tried again until the deadline.
  const push = async () => {
    let hasMoved = false;

    for (const box of scrollersOf(find())) {
      const from = unshadowed(box).scrollTop;
      // The trigger may stick for a hundred windows, so each scroll is as long as all before it.
      unshadowed(box).scrollBy({ top: Math.max(missing(), covered), behavior: "instant" });

      if (unshadowed(box).scrollTop > from) {
        hasMoved = true;
        await rest();
        const kept = unshadowed(box).scrollTop - from;

        if (kept > 0) {
          covered += kept;
          break;
        }
      }
    }

    return hasMoved;
  };

  const lengths = () =>
    scrollersOf(find()).flatMap((box) => [
      box,
      unshadowed(box).clientHeight,
      unshadowed(box).scrollHeight,
    ]);

  while (missing() >= 1 && performance.now() < deadline) {
    if (await push()) continue;
    // A list may add rows at its end, and only once it has drawn the end.
    const before = lengths();
    await rest(() => Promise.resolve(!isSame(lengths(), before)));

    if (isSame(lengths(), before)) return;
  }
};

// A body or html that a script focused has the focus too, and not one that stands for no focus.
const focused = () => innermost() ?? doc().querySelector("html:focus, body:focus");

const named = (node: Element | null) => (node ? located(node) : "nothing");

// Any box may scroll when the focus moves into a popup, so every offset is kept. Answers how to put
// them back, and what tells which is not as before.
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

  const putBack = () => {
    for (const step of [refocus, ...offsets]) {
      try {
        step();
      } catch {
        // A page may replace what one of these calls. `misplaced` reads what it left undone.
      }
    }
  };

  const misplaced = () => {
    const now = focused();

    if (now !== focus) return `the focus is on ${named(now)} instead of ${named(focus)}`;

    for (const { node, left, top } of boxes) {
      const { isConnected, scrollLeft, scrollTop } = unshadowed(node);

      // One that the page has removed has no offset.
      if (isConnected && (scrollLeft !== left || scrollTop !== top))
        return `${located(node)} is scrolled to ${scrollLeft}, ${scrollTop} instead of ${left}, ${top}`;
    }

    return undefined;
  };

  return { putBack, misplaced };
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

// What an animation may change without moving a box, and what else a keyframe names.
const inPlace =
  /color|background|opacity|shadow|filter|fill|stroke|^(?:offset|computedOffset|easing|composite)$/i;

// Whether an endless animation, such as that of a spinner, goes on moving the box of an element.
const isTurning = (node: Element) =>
  unshadowed(node)
    .getAnimations()
    .some(
      ({ playState, effect }) =>
        playState === "running" &&
        effect instanceof KeyframeEffect &&
        effect.getComputedTiming().iterations === Infinity &&
        effect.getKeyframes().some((step) => Object.keys(step).some((name) => !inPlace.test(name))),
    );

const placeOf = (node: Element) => {
  const { left, top, width, height } = rectOf(node);

  return [left, top, width, height].map(Math.round);
};

// What shows of an element and where. One without a box of its own, such as the holder of a portal,
// is where its children are. Something may turn for ever: inside a box that shows, or as one here.
const outline = (node: Element, isHeldTurning = false): ReadonlyArray<unknown> => {
  const isMoving = isHeldTurning || isTurning(node);

  if (isDrawn(node) && hasArea(rectOf(node)))
    return [node, true, ...(isMoving ? [] : placeOf(node))];

  return [
    node,
    false,
    ...visibility(node),
    ...childrenOf(node).flatMap((child) => outline(child, isMoving)),
  ];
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
  const { putBack, misplaced } = keep();
  const outlines = (nodes: ReadonlyArray<Element>) => nodes.flatMap((node) => outline(node));
  const shown = () => [innermost(), ...outlines(popups())];

  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [
    ...shown(),
    ...popups().flatMap((node) => (isTurning(node) ? [] : placeOf(node))),
    ...[...triggers(), ...popups()].flatMap(signature),
  ];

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
  const reading = () => [...shown(), ...outlines(triggers())];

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

  // The page hears of the focus and the scroll that are put back in frames after that.
  const restore = async () => {
    putBack();
    await rest("the scroll back");
    const left = misplaced();

    if (left !== undefined) throw new Error(`The page could not be put back: ${left}`);
  };

  // Focuses the trigger as Tab does.
  const enter = async () => {
    // An element that has the focus is not scrolled into the window by another call, nor in WebKit
    // one whose shadow root has lost it in the same frame.
    if (only(target) === doc().activeElement) {
      focusable(innermost())?.blur();
      await frame();
    }

    focusable(only(target))?.focus({ focusVisible: true });

    await rest("the focus");
    // The page may have drawn it anew.
    const trigger = only(target);

    if (doc().activeElement !== trigger) throw new Error(`${at} did not take the focus`);

    if (!isOpaqueControl(trigger) || !(await isSeen(partsOf(trigger))))
      throw new Error(
        `${at} shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Draw a box of that size for it or in it.`,
      );
  };

  // Scrolls the trigger out of the window, and fails where `scrolled` says otherwise than the page.
  const leaveWindow = async (away: boolean) => {
    await enter();
    await scrollPast(
      () => only(target),
      (isDue) => rest("the scroll", isDue),
    );
    const trigger = only(target);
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
        await restore();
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
    // For a host that closes in the middle of a check.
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

      await restore();
    },
  };
};
