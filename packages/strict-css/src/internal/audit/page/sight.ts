// What a reader sees of an element, what has the focus and when a page rests, by one rule for the
// checks that press a key or watch one.

import type { Box } from "./pixels.ts";

import {
  childrenOf,
  clipMarginOf,
  describe,
  drawsItself,
  flatTree,
  style,
  unshadowed,
} from "./dom.ts";
import { meet } from "./pixels.ts";
import { isRunning } from "./settle.ts";

export const doc = () => unshadowed(document);

export const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// An element and those around it as the page is drawn, out through slots and shadow hosts.
export const lineage = (node: Element): ReadonlyArray<Element> => {
  const { assignedSlot, parentElement } = unshadowed(node);
  const root = unshadowed(node).getRootNode();
  const parent = assignedSlot ?? parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

export const matches = (node: Element, selector: string) => unshadowed(node).matches(selector);

const isModal = (node: Element) => matches(node, ":modal");

const isTop = (node: Element) => isModal(node) || matches(node, ":popover-open");

export const rectOf = (node: Element) => unshadowed(node).getBoundingClientRect();

// An element of the top layer is painted beside the page, so the opacity of what holds it in the
// document does not count. `checkVisibility` counts it, and the one of an element without a box.
const isOpaque = (nodes: ReadonlyArray<Element>) => {
  const top = nodes.findIndex(isTop);

  return nodes.every((node, index) => {
    const { opacity, display } = style(node);

    return opacity !== "0" || display === "contents" || (top >= 0 && index > top);
  });
};

export const hasArea = ({ left, top, right, bottom }: Box) =>
  right - left >= 1 && bottom - top >= 1;

// `checkVisibility` of Chromium 161 passes over the `display` of a group around a shape.
const isVisible = (node: Element) =>
  unshadowed(node).checkVisibility({ visibilityProperty: true }) &&
  lineage(node).every((holder) => style(holder).display !== "none");

export const isDrawn = (node: Element) => isVisible(node) && isOpaque(lineage(node));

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

export const innermost = () => {
  const { activeElement, documentElement, body } = doc();
  let node = activeElement;

  for (let next = node; next; next = unshadowed(next).shadowRoot?.activeElement ?? null)
    node = next;

  return node === body || node === documentElement ? null : node;
};

// The modal dialog that makes all beside it inert, also from a shadow root. Of several open ones
// it is the one with the focus or, where none has it, the one around the element given, such as the
// trigger, although another may be on top of that one. No property tells the order. `:modal` matches a
// fullscreen element too: the standards do not call the rest inert then, but Chromium 161, Firefox
// 162 and WebKit 27.2 give it neither the focus nor a hit.
export const activeModal = (trigger: Element | null) => {
  for (const node of [innermost(), trigger]) {
    const modal = node && lineage(node).find(isModal);

    if (modal) return modal;
  }

  return flatTree(doc().documentElement).filter(isModal).at(-1);
};

// An open modal dialog makes all outside it inert. It is not inert with what holds it, only by an
// attribute of its own (HTML, 6.3.1). In the engines the same holds of a fullscreen element.
export const isInert = (node: Element, modal: Element | undefined) => {
  const around = lineage(node);
  const end = modal ? around.indexOf(modal) : around.length - 1;

  return end < 0 || around.slice(0, end + 1).some((holder) => matches(holder, "[inert]"));
};

const takesPointer = (node: Element, modal: Element | undefined) =>
  style(node).pointerEvents !== "none" && !isInert(node, modal);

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
export const isPainted = (seen: ReadonlyArray<Part>, trigger: Element | null) => {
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
export const windowBox = () => {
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

export const seenOf = async (nodes: ReadonlyArray<Element>): Promise<ReadonlyArray<Part>> => {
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
export const partsOf = (node: Element) => [node, ...within(node).filter(isDrawn)];

const isField = (node: Element) => matches(node, "input, select, textarea");

// A native field at opacity 0 behind a mark drawn in its place is common, so its own opacity does
// not count. The opacity around it does, as a mark there is transparent too.
const isOpaqueControl = (node: Element) => isOpaque(lineage(node).slice(isField(node) ? 1 : 0));

export const isFocusDrawn = (node: Element) =>
  isVisible(node) &&
  isOpaqueControl(node) &&
  (isField(node) || partsOf(node).some((part) => hasArea(rectOf(part))));

// The parts of an element that show in the window.
export const partsShown = async (node: Element) => {
  if (!isOpaqueControl(node)) return [];
  const parts = await seenOf(partsOf(node).filter(isVisible));

  return isPainted(parts, node) ? parts : [];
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
export const visibility = (node: Element) => [
  isTop(node),
  unshadowed(node).checkVisibility(),
  isVisible(node),
];

// What an animation may change without moving a box, and what else a keyframe names.
const inPlace =
  /color|background|opacity|shadow|filter|fill|stroke|^(?:offset|computedOffset|easing|composite)$/i;

// Whether an endless animation, such as that of a spinner, goes on moving the box of an element.
export const isTurning = (node: Element) =>
  unshadowed(node)
    .getAnimations()
    .some(
      ({ playState, effect }) =>
        playState === "running" &&
        effect instanceof KeyframeEffect &&
        effect.getComputedTiming().iterations === Infinity &&
        effect.getKeyframes().some((step) => Object.keys(step).some((name) => !inPlace.test(name))),
    );

export const placeOf = (node: Element) => {
  const { left, top, width, height } = rectOf(node);

  return [left, top, width, height].map(Math.round);
};

// What shows of an element and where. One without a box of its own, such as the holder of a portal,
// is where its children are. Something may turn for ever: inside a box that shows, or as one here.
export const outline = (node: Element, isHeldTurning = false): ReadonlyArray<unknown> => {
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

// Reads the page in each frame until it rests, and answers with what the last frame read. For up to
// a second a reading has to be what `isDue` waits for. Then no finite animation may run, and six
// frames in a row have to look the same and read the same: a component places a popup, hides it and
// loses the focus in frames of their own.
export const restOf = async <A>(
  look: () => ReadonlyArray<unknown>,
  after: string,
  read: () => Promise<A>,
  isDue: (found: A) => boolean,
): Promise<A> => {
  const started = performance.now();
  let last: ReadonlyArray<unknown> = [];
  let equal = 0;
  let found: A;

  do {
    await frame();
    const elapsed = performance.now() - started;

    if (elapsed > 5000) {
      const moving = animated();

      throw new Error(
        `The page did not come to rest within 5 seconds after ${after}${moving ? `: ${describe(moving)} is still animating` : ""}`,
      );
    }

    // Read in each frame, not only in the first of a row. What was due may be undone by a change
    // that no look tells of, as when a box clips away what it holds and shows it again later. Never
    // read again after the last frame: that answer could be another than the one the wait ended on.
    const looked = look();
    found = await read();
    const isMet = isDue(found);
    const next = [isMet, ...looked];
    // The page runs while the browser prepares the answer. An answer about a page that no longer
    // looks as it did when it was asked counts for nothing, at any time of the wait.
    const isStill = isSame(look(), looked) && !animated();
    equal = isStill && (elapsed > 1000 || isMet) && isSame(next, last) ? equal + 1 : 0;
    last = next;
  } while (equal < 6);

  return found;
};
