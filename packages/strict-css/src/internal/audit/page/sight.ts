// What a reader sees of an element, what has the focus and when a page rests, by one rule for the
// checks that press a key or watch one.
//
// They are meant for a page that has come to rest. A script can still change the page while they read
// it. They throw a reading away where they see that, which catches the common cases and guarantees
// nothing: reference.md states what they can miss.

import type { GeometryFinding } from "../geometry.ts";
import type { Box } from "./pixels.ts";

import { clipMarginOf, describe, drawsItself, flatTree, style, unshadowed } from "./dom.ts";
import { meet } from "./pixels.ts";
import { isRunning } from "./settle.ts";

export const doc = () => unshadowed(document);

export const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const isSlot = (node: Element): node is HTMLSlotElement =>
  node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === "slot";

const isShadowRoot = (root: Node): root is ShadowRoot =>
  root.nodeType === Node.DOCUMENT_FRAGMENT_NODE && "host" in root;

const isKeyframeEffect = (effect: AnimationEffect | null): effect is KeyframeEffect =>
  effect !== null && "target" in effect && "getKeyframes" in effect;

// An element and those around it as the page is drawn, out through slots and shadow hosts.
export const lineage = (node: Element): ReadonlyArray<Element> => {
  const { assignedSlot, parentElement } = unshadowed(node);
  const root = unshadowed(node).getRootNode();
  const parent = assignedSlot ?? parentElement ?? (isShadowRoot(root) ? root.host : null);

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
export interface Part {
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
  const tree = isShadowRoot(root) ? root : doc();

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

/** A fixed box that clips and how far beyond its edges it still shows what it holds. */
interface Clipper {
  readonly root: Element;
  readonly rootMargin: string;
}

const clipOf = (box: Element): Clipper => {
  const { overflowX, overflowY } = style(box);

  const margin = (overflow: string) => (overflow === "visible" ? 1e6 : clipMarginOf(box));

  return { root: box, rootMargin: `${margin(overflowY)}px ${margin(overflowX)}px` };
};

const seenOf = async (
  nodes: ReadonlyArray<Element>,
  clippers: ReadonlyArray<Clipper>,
): Promise<ReadonlyArray<Part>> => {
  if (nodes.length === 0) return [];

  const [inWindow, ...inFixed] = await Promise.all([
    shownIn(nodes),
    ...clippers.map((clipper) => shownIn(nodes, clipper)),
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

// Direct children in the flat tree, matching `lineage`: an open shadow root's children for
// its host, and for a slot in a shadow root its assigned elements (or its fallback elements
// where no node is assigned), stepping one slot at a time so nested slots keep their own box
// and clip.
const flatChildrenOf = (node: Element): ReadonlyArray<Element> => {
  const { children, shadowRoot } = unshadowed(node);

  if (shadowRoot) return [...shadowRoot.children];

  if (isSlot(node) && isShadowRoot(node.getRootNode()))
    return node.assignedNodes().length > 0 ? node.assignedElements() : [...children];

  return [...children];
};

const within = (node: Element): ReadonlyArray<Element> =>
  isClipping(node) ? [] : flatChildrenOf(node).flatMap((child) => [child, ...within(child)]);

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

// The parts of an element that may show in the window, for a reading to measure.
export const partsToShow = (node: Element) =>
  isOpaqueControl(node) ? partsOf(node).filter(isVisible) : [];

// What a finite animation still moves. One of a script runs on in a popup that has closed.
const animated = () => {
  for (const animation of doc().getAnimations()) {
    const target = isKeyframeEffect(animation.effect) ? animation.effect.target : null;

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

// Guesses from keyframe property names whether an endless animation, such as that of a spinner,
// might move the box of an element. This can match a purely visual effect such as `outline-offset`.
export const isTurning = (node: Element) =>
  unshadowed(node)
    .getAnimations()
    .some(
      ({ playState, effect }) =>
        playState === "running" &&
        isKeyframeEffect(effect) &&
        effect.getComputedTiming().iterations === Infinity &&
        effect.getKeyframes().some((step) => Object.keys(step).some((name) => !inPlace.test(name))),
    );

export const placeOf = (node: Element) => {
  const { left, top, width, height } = rectOf(node);

  return [left, top, width, height].map(Math.round);
};

// The place of each element but of those that turn, or that something around them turns.
const placesOf = (nodes: ReadonlyArray<Element>) => {
  const known = new Map<Element, boolean>();

  const turns = (node: Element) => {
    const is = known.get(node) ?? isTurning(node);
    known.set(node, is);

    return is;
  };

  return nodes.flatMap((node) => (lineage(node).some(turns) ? [] : placeOf(node)));
};

// What is drawn of an element and its rounded position, where it has a box of at least 1x1 CSS
// pixel. A native field at opacity 0 counts as the mark for it does. Without a box, as for a
// portal holder, it walks the flat-tree children. `isTurning` guesses whether something turns for
// ever, as a spinner does, and then it has no place to compare. It holds of the element and of
// what it holds where it has no box, not of an element that moves with one around it.
export const outline = (node: Element, isHeldTurning = false): ReadonlyArray<unknown> => {
  const isMoving = isHeldTurning || isTurning(node);

  if (isVisible(node) && isOpaqueControl(node) && hasArea(rectOf(node)))
    return [node, true, ...(isMoving ? [] : placeOf(node))];

  return [
    node,
    false,
    ...visibility(node),
    ...flatChildrenOf(node).flatMap((child) => outline(child, isMoving)),
  ];
};

/** What `===` tells from another value, so that two selections of an unchanged page are equal. */
type Fact = string | number | boolean | null;

type Facts = Readonly<Record<string, Fact>>;

/** What a check asks of the page before the browser is asked what shows. */
interface Selection<Known extends Facts> {
  readonly facts: Known;
  /** What the browser is asked of. */
  readonly parts: ReadonlyArray<Element>;
  /** What has to stay the same and where it is, also from frame to frame. */
  readonly settling: ReadonlyArray<Element>;
}

/** What a reading answers, once the page rests. */
interface Verdict<Answer> {
  readonly answer: Answer;
  /** What tells the answer from another one, by `===`. */
  readonly key: ReadonlyArray<Fact>;
  /** Whether it is what the check waits for. */
  readonly isDue: boolean;
}

/** One way to read the page. The wait asks the browser what shows and compares what is read. */
interface Reading<Known extends Facts, Answer> {
  readonly select: () => Selection<Known>;
  /** Decides from what was selected and from the parts of it that show, by nothing else. */
  readonly judge: (selected: Selection<Known>, shown: ReadonlyArray<Part>) => Verdict<Answer>;
  /** The element whose modal dialog is asked for where nothing has the focus. */
  readonly beside?: () => Element | null;
}

/** A verdict on what a check has to report. The check waits for nothing to report. */
export const reporting = (
  answer: ReadonlyArray<GeometryFinding>,
): Verdict<ReadonlyArray<GeometryFinding>> => ({
  answer,
  key: answer.flatMap(({ _tag, at, property }) => [_tag, at, property]),
  isDue: answer.length === 0,
});

// What a reading is decided from, and all of it in one list to compare with that of another reading.
const take = <Known extends Facts>(selected: Selection<Known>) => {
  const { facts, parts, settling } = selected;
  const clippers = [...new Set(parts.flatMap(fixedClippers))].map(clipOf);
  const outlines = settling.flatMap((node) => outline(node));

  const all: ReadonlyArray<unknown> = [
    ...Object.values<Fact>(facts),
    ...parts,
    ...placesOf(parts),
    ...clippers.flatMap(({ root, rootMargin }) => [root, rootMargin]),
    ...outlines,
  ];

  return { selected, clippers, outlines, all };
};

// The parts that show, once the browser has compared them with the window. The HTML Standard has it
// do so in "update the rendering": the animation frame callbacks, then the resize observers, then the
// focus of what lost its box, then "update intersection observations", which queues a task that
// calls the intersection observers one by one. So this waits for that task also where there is no
// part. It goes on after its own observers, and an observer of the page that is called later in the
// same task can still change what it has read. The hit test needs the boxes that the browser answers
// with, so it reads the page then and not before.
const measure = async (
  parts: ReadonlyArray<Element>,
  clippers: ReadonlyArray<Clipper>,
  beside: () => Element | null,
) => {
  const [seen] = await Promise.all([seenOf(parts, clippers), shownIn([doc().documentElement])]);

  return isPainted(seen, beside()) ? seen : [];
};

// Reads the page in each frame until it rests, and answers with what the last frame read. A reading
// counts only if what it was decided from is still so when the browser answers, and no finite
// animation runs then on a visible element. This asks `document.getAnimations()`, which leaves out
// animations in shadow trees, and counts only those on the document's default timeline: one that
// began and ended before is not seen. For up to a second it also has to be what the check waits
// for. Six frames in a row then have to answer the same and leave everything where it is: a
// component places a popup, hides it and loses the focus in frames of their own.
export const restOf = async <Known extends Facts, Answer>(
  after: string,
  { select, judge, beside = () => null }: Reading<Known, Answer>,
): Promise<Answer> => {
  const started = performance.now();
  let last: ReadonlyArray<unknown> = [];
  let equal = 0;
  let verdict: Verdict<Answer>;

  do {
    await frame();
    const elapsed = performance.now() - started;

    if (elapsed > 5000) {
      const moving = animated();

      throw new Error(
        `The page did not come to rest within 5 seconds after ${after}${moving ? `: ${describe(moving)} is still animating` : ""}`,
      );
    }

    const { selected, clippers, outlines, all } = take(select());
    const shown = await measure(selected.parts, clippers, beside);
    const isStill = isSame(take(select()).all, all) && !animated();
    verdict = judge(selected, shown);
    const next = [...verdict.key, ...outlines];
    // Read in each frame, not only in the first of a row, and never again after the last one: what
    // a clip hides moves no box, and another reading could answer something else.
    const isCounted = isStill && (elapsed > 1000 || verdict.isDue);
    equal = isCounted && isSame(next, last) ? equal + 1 : 0;
    last = next;
  } while (equal < 6);

  return verdict.answer;
};
