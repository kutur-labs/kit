// WCAG 2.1.1: a box that scrolls and hides text or an image past its edge, where nothing on it or
// in it could take the keyboard. Safari makes no such box a tab stop, Chromium and Firefox do, so
// this is read from the markup and the computed styles and presses no key.
//
// A box is judged only where each question has a plain answer: ordinary text elements, in ordinary
// flow, in an ordinary page. Anything else gives no finding, and reference.md lists it: a wrong
// finding costs more than a missing one. Nothing here writes to the page, scrolls it or focuses.

import type { LocatedObservation, Page } from "../dom.ts";
import type { Box } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { Focus, FocusReason } from "../../finding.ts";
import { describe, Dom, flatTree, observe, style, unshadowed } from "../dom.ts";
import { meet } from "../pixels.ts";

const doc = () => unshadowed(document);

const matches = (element: Element, selector: string) => unshadowed(element).matches(selector);

type Axis = "x" | "y";

// `scrollWidth`, `clientWidth` and `clientLeft` are whole numbers and rectangles are not, so each
// comparison of an edge may be off by less than this.
const rounding = 1;

// A smaller box shows no line of text at the default size, as one kept for screen readers.
const leastPort = 16;

// A line as low as this can lie within `rounding` of both ends of what a scroll reaches.
const leastHeight = 4;

const leastOpacity = 0.1;

// The rectangles read for one box, so that a long log does not hold the audit up. A box that takes
// more is not judged.
const mostReads = 5000;

// What HTML gives no tab stop without a `tabindex`, an editing host or a shadow root. A list of
// what may stand there, so that a new element gives no finding.
const plainElements =
  "abbr address article aside b bdi bdo blockquote br caption cite code col colgroup data dd del dfn div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hgroup hr i img ins kbd li main mark nav ol p picture pre q s samp search section small source span strong sub sup table tbody td tfoot th thead time tr u ul var wbr svg g path circle ellipse line polyline polygon rect title".split(
    " ",
  );

// What tells of a widget, an editor or a script that moves the focus, in any value. `designMode`
// makes a page `:read-write` with no attribute.
const marks =
  "[tabindex], [contenteditable], [role], [popover], [inert], [draggable], [accesskey], [usemap], [is], :read-write";

const plain = `:is(${plainElements.join()}):not(${marks})`;

const plainAround = `:is(${[...plainElements, "html", "body", "form", "fieldset"].join()}):not(${marks})`;

const isPlain = (element: Element, selector: string, aria: ReadonlyArray<string>) =>
  matches(element, selector) &&
  unshadowed(element).shadowRoot === null &&
  unshadowed(element)
    .getAttributeNames()
    .every((name) => !name.startsWith("aria-") || aria.includes(name));

// The values at which a property neither moves, cuts nor hides what an element holds. An engine
// gives "" for a property it does not know.
const still = {
  transform: ["none"],
  translate: ["none"],
  rotate: ["none"],
  scale: ["none"],
  "offset-path": ["none"],
  perspective: ["none"],
  zoom: ["1", "normal"],
  filter: ["none"],
  "clip-path": ["none"],
  "border-shape": ["none"],
  "mask-image": ["none"],
  // The standard's name for the next one. WebKit knows both and gives them one value.
  "mask-border-source": ["none"],
  "-webkit-mask-box-image-source": ["none"],
  contain: ["none"],
  "content-visibility": ["visible"],
  "writing-mode": ["horizontal-tb"],
  "column-count": ["auto"],
  "column-width": ["auto"],
  interactivity: ["auto"],
  "-webkit-user-modify": ["read-only"],
  // Firefox leaves the lines after the clamp unpainted, and they keep their rectangles.
  "-webkit-line-clamp": ["none"],
};

const isStill = (computed: CSSStyleDeclaration, values = Object.entries(still)) =>
  values.every(([property, allowed]) =>
    ["", ...allowed].includes(computed.getPropertyValue(property)),
  );

// What stops the rule in the box too, beside the text.
const stillWithin = Object.entries(still).filter(([property]) =>
  ["content-visibility", "-webkit-user-modify"].includes(property),
);

const displays = [
  "block",
  "flow-root",
  "list-item",
  "inline-block",
  "flex",
  "inline-flex",
  "grid",
  "inline-grid",
];

// At the end or the center WebKit 27.2 starts the scroll at the other end, on a plain block too. A
// list of what may stand there, so `left`, a baseline and `safe` give no finding, though they start
// it as these do. Chromium 161 computes `flow-start` for `flex-start`.
const fromStart = [
  "normal",
  "start",
  "flex-start",
  "flow-start",
  "stretch",
  "space-between",
  "space-around",
  "space-evenly",
];

const aroundOf = (element: Element): ReadonlyArray<Element> => {
  const { parentElement } = unshadowed(element);

  return parentElement === null ? [] : [parentElement, ...aroundOf(parentElement)];
};

const rangeOf = (box: Element, axis: Axis) => {
  const { scrollWidth, scrollHeight, clientWidth, clientHeight } = unshadowed(box);

  return axis === "x" ? scrollWidth - clientWidth : scrollHeight - clientHeight;
};

const isScroller = (box: Element, axis: Axis) =>
  ["auto", "scroll"].includes(axis === "x" ? style(box).overflowX : style(box).overflowY);

const axesOf = (box: Element): ReadonlyArray<Axis> =>
  (["x", "y"] as const).filter((axis) => isScroller(box, axis) && rangeOf(box, axis) > rounding);

// An element's rectangle less its borders and scroll bars. The two differ only where nothing tells
// on which side a bar is.
interface Ports {
  /** With the room of such a bar, so that what lies past it is out of view for certain. */
  readonly widest: Box;
  /** Without that room on both sides, so that no bar covers what lies in it. */
  readonly clear: Box;
}

// WebKit 27.2 leaves the bar at the left of a right-to-left element out of `clientLeft`, as if the
// bar were at the right.
const portsOf = (element: Element): Ports => {
  const { clientLeft, clientTop, clientWidth, clientHeight } = unshadowed(element);
  const { direction, borderLeftWidth, borderRightWidth } = style(element);
  const rect = unshadowed(element).getBoundingClientRect();
  const left = rect.left + clientLeft;
  const top = rect.top + clientTop;
  const port = { left, top, right: left + clientWidth, bottom: top + clientHeight };
  const innerLeft = rect.left + parseFloat(borderLeftWidth);
  const innerRight = rect.right - parseFloat(borderRightWidth);
  const gutter = innerRight - innerLeft - clientWidth;

  if (direction !== "rtl" || gutter <= rounding || left - innerLeft > rounding)
    return { widest: port, clear: port };

  return {
    widest: { ...port, left: innerLeft, right: innerRight },
    clear: { ...port, left: innerLeft + gutter, right: innerRight - gutter },
  };
};

// The box is laid out so that its text starts where its scroll does, and a scroll paints it.
// Chromium and WebKit paint nothing where text that `text-overflow` cut comes to lie.
const isLaidOutPlainly = (box: Element) => {
  const { clientWidth, clientHeight } = unshadowed(box);

  const { display, textOverflow, flexDirection, flexWrap, alignContent, justifyContent } =
    style(box);

  return (
    displays.includes(display) &&
    textOverflow === "clip" &&
    clientWidth >= leastPort &&
    clientHeight >= leastPort &&
    !flexDirection.endsWith("reverse") &&
    flexWrap !== "wrap-reverse" &&
    [alignContent, justifyContent].every((value) => fromStart.includes(value))
  );
};

// A column at `visibility: collapse` draws nothing, while the text of its cells computes `visible`
// and keeps its rectangles. A section that `content-visibility` skips has a guessed size.
const isPlainWithin = (element: Element) => {
  const computed = style(element);

  return (
    isPlain(element, plain, ["aria-label", "aria-hidden"]) &&
    isStill(computed, stillWithin) &&
    computed.visibility !== "collapse"
  );
};

const isPlacedPlainly = (element: Element) =>
  isStill(style(element)) && ["static", "relative", "sticky"].includes(style(element).position);

// The attributes that name another element.
const relations = [
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
  "for",
  "commandfor",
  "interestfor",
  "popovertarget",
];

const naming = relations.map((attribute) => `[${attribute}]`).join();

// The elements that an element's properties give for these attributes, or undefined or null: a
// script that sets the property leaves the attribute empty.
const referencesOf = (node: Element): ReadonlyArray<unknown> => {
  const element = unshadowed(node);

  return [
    element.ariaActiveDescendantElement,
    element.ariaControlsElements,
    element.ariaDescribedByElements,
    element.ariaDetailsElements,
    element.ariaErrorMessageElements,
    element.ariaFlowToElements,
    element.ariaLabelledByElements,
    element.ariaOwnsElements,
    element instanceof HTMLButtonElement && element.commandForElement,
    (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) &&
      element.popoverTargetElement,
    "interestForElement" in element && element.interestForElement,
  ].flat();
};

const namesOf = (element: Element): ReadonlyArray<unknown> => [
  ...relations.flatMap((attribute) =>
    (unshadowed(element).getAttribute(attribute) ?? "").split(/\s+/),
  ),
  ...referencesOf(element),
];

const withoutFragment = (url: string) => url.split("#")[0];

// The fragment of a link within the page.
const fragmentOf = (link: Element): ReadonlyArray<string> => {
  const href = unshadowed(link).getAttribute("href") ?? unshadowed(link).getAttribute("xlink:href");
  const { baseURI, URL: here } = doc();

  if (href === null || !URL.canParse(href, baseURI)) return [];
  const url = new URL(href, baseURI);

  if (withoutFragment(url.href) !== withoutFragment(here)) return [];

  return [url.hash.slice(1)];
};

// Undefined where a percent sign encodes nothing, or bytes that are not UTF-8. An engine decodes the
// rest of such a fragment.
const decoded = (fragment: string) => {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return undefined;
  }
};

// `:modal` matches an element that fills the screen too.
const isOpenModal = (element: Element) =>
  matches(element, ":modal") ||
  (matches(element, '[aria-modal="true" i]') &&
    unshadowed(element).checkVisibility({ visibilityProperty: true }));

// What stops the rule for a box, read once a run from the whole document, open shadow roots too.
interface Surroundings {
  /** Whether the page is one whose boxes can be judged at all. */
  readonly isPlain: boolean;
  /** The ids and the elements that some element names. */
  readonly named: ReadonlySet<unknown>;
  /** The ids that a link of the page leads to, as they are written and decoded. */
  readonly linked: ReadonlySet<unknown>;
}

const surroundings = (): Surroundings => {
  const all = flatTree(doc().documentElement);
  const fragments = all.filter((element) => matches(element, "a, area")).flatMap(fragmentOf);
  const linked = fragments.flatMap((fragment) => [fragment, decoded(fragment)]);

  return {
    isPlain:
      doc().compatMode === "CSS1Compat" &&
      !all.some(isOpenModal) &&
      // A link to a text scrolls whatever box holds it, and one that cannot be decoded may lead into
      // any box.
      !linked.some((id) => id === undefined || id.includes(":~:")),
    named: new Set(all.filter((element) => matches(element, naming)).flatMap(namesOf)),
    linked: new Set(linked),
  };
};

const isNamed = ({ named }: Surroundings, element: Element) => {
  const { id } = unshadowed(element);

  return named.has(element) || (id !== "" && named.has(id));
};

// A link into a box scrolls it to its target, and one to it may open it by `:target`.
const isLinked = ({ linked }: Surroundings, element: Element) => {
  const { id } = unshadowed(element);

  return id !== "" && linked.has(id);
};

// Whether the box lies in each box around it that clips or scrolls, and the page can bring it into
// view. Both axes are asked where only one of them clips: a box that passes the other edge is shown,
// and is not judged.
const isInView = (box: Element, around: ReadonlyArray<Element>) => {
  const { documentElement, body } = doc();
  const root = style(documentElement);

  // The window takes the overflow of body only where html is visible on both axes.
  const viewport =
    root.overflowX === "visible" && root.overflowY === "visible" ? body : documentElement;

  const port = portsOf(box).widest;

  const holds = (outer: Box) =>
    port.left >= outer.left - rounding &&
    port.right <= outer.right + rounding &&
    port.top >= outer.top - rounding &&
    port.bottom <= outer.bottom + rounding;

  const isCut = around.some((element) => {
    const { overflowX, overflowY } = style(element);

    return (
      element !== documentElement &&
      element !== viewport &&
      (overflowX !== "visible" || overflowY !== "visible") &&
      !holds(portsOf(element).clear)
    );
  });

  const isHeld = ["hidden", "clip"].includes(style(viewport).overflowY);

  return (
    !isCut &&
    holds({
      left: 0,
      right: documentElement.clientWidth,
      top: isHeld ? 0 : -window.scrollY,
      bottom: isHeld ? documentElement.clientHeight : Infinity,
    })
  );
};

const isJudged = (seen: Surroundings, box: Element) => {
  if (
    !seen.isPlain ||
    !(box instanceof HTMLElement) ||
    !isPlain(box, plain, ["aria-label"]) ||
    !isLaidOutPlainly(box)
  )
    return false;

  const around = aroundOf(box);
  const within = [...unshadowed(box).querySelectorAll("*")];

  return (
    within.every(isPlainWithin) &&
    around.every((element) =>
      isPlain(element, plainAround, ["aria-label", "aria-labelledby", "aria-describedby"]),
    ) &&
    [box, ...around].every(isPlacedPlainly) &&
    ![box, ...within, ...around].some((element) => isNamed(seen, element)) &&
    ![box, ...within].some((element) => isLinked(seen, element)) &&
    isInView(box, around)
  );
};

// What a scroll can bring into the port, at the present offset. A reader cannot scroll an axis at
// `overflow: hidden`, though it may have a range.
const reachOf = (box: Element, port: Box): Box => {
  const { scrollLeft, scrollTop, scrollWidth, scrollHeight } = unshadowed(box);

  const left =
    style(box).direction === "rtl" ? port.right - scrollLeft - scrollWidth : port.left - scrollLeft;

  const top = port.top - scrollTop;
  const isWide = isScroller(box, "x");
  const isTall = isScroller(box, "y");

  return {
    left: isWide ? left : port.left,
    right: isWide ? left + scrollWidth : port.right,
    top: isTall ? top : port.top,
    bottom: isTall ? top + scrollHeight : port.bottom,
  };
};

const isInFlow = (element: Element) => {
  const { position, visibility } = style(element);

  return (
    element instanceof HTMLElement &&
    !unshadowed(element).hasAttribute("aria-hidden") &&
    position === "static" &&
    visibility === "visible" &&
    isStill(style(element))
  );
};

const opacityOf = (element: Element) =>
  [element, ...aroundOf(element)].reduce(
    (product, each) => product * parseFloat(style(each).opacity),
    1,
  );

// What lies between the edge of an image and its picture.
const rims = [
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
];

// An image that did not load has another size in each engine, and one that still arrives has a width
// before it is complete. One whose picture does not fill its rectangle may show all of it in the
// port, while the rest makes the box scroll.
const isPicture = (image: HTMLImageElement) => {
  const computed = style(image);

  return (
    image.alt.trim() !== "" &&
    image.complete &&
    image.naturalWidth > 0 &&
    ["fill", "cover"].includes(computed.objectFit) &&
    computed.objectPosition === "50% 50%" &&
    rims.every((rim) => computed.getPropertyValue(rim) === "0px")
  );
};

// Letters, marks and numbers. White space, fillers, rulers of dashes and dot leaders lose a reader
// nothing.
const words = /(?:(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{M}\p{N}])+/gu;

type Runs = ReadonlyArray<RegExpExecArray>;

const isIn = (reach: Box, { left, top, right, bottom }: Box) => {
  const x = (left + right) / 2;
  const y = (top + bottom) / 2;

  return x >= reach.left && x <= reach.right && y >= reach.top && y <= reach.bottom;
};

// The axes of the box on which a text or an image lies past its edge, where a scroll can reach it.
const hiddenOn = (page: Page, box: Element, axes: ReadonlyArray<Axis>): ReadonlySet<Axis> => {
  const port = portsOf(box).widest;
  const reach = reachOf(box, port);
  const found = new Set<Axis>();
  const range = doc().createRange();
  const open = new Map<Element, boolean>([[box, true]]);
  let reads = 0;

  // Whether each element from this one to the box is in plain flow, clips nothing and is not left
  // out by `exclude`.
  const isOpen = (element: Element | null): boolean => {
    if (element === null) return false;
    const known = open.get(element);

    if (known !== undefined) return known;
    const { overflowX, overflowY } = style(element);

    const isFree =
      !page.isExcluded(element) &&
      isInFlow(element) &&
      overflowX === "visible" &&
      overflowY === "visible" &&
      isOpen(unshadowed(element).parentElement);

    open.set(element, isFree);

    return isFree;
  };

  // A whole line out of view, or a part of one that is wider than `by`.
  const isPast = (rect: Box, axis: Axis, by: number) =>
    axis === "y"
      ? rect.top >= port.bottom - rounding || rect.bottom <= port.top + rounding
      : rect.right > port.right + by || rect.left < port.left - by;

  const rectsOf = (node: Text, runs: Runs): ReadonlyArray<DOMRect> => {
    const [first, last] = [runs[0], runs.at(-1)];
    reads += 1;

    if (first === undefined || last === undefined || reads > mostReads) return [];
    range.setStart(node, first.index);
    range.setEnd(node, last.index + last[0].length);

    return [...range.getClientRects()];
  };

  // The rectangles of a part of the runs lie in those of the whole, so runs with none past the edge
  // are answered by one read. Only a run alone counts: the range over many holds the spaces between.
  const hasPast = (node: Text, runs: Runs, axis: Axis, by: number): boolean => {
    const rects = rectsOf(node, runs);

    if (runs.length === 1)
      return rects.some(
        (rect) =>
          rect.width >= 1 &&
          rect.height > leastHeight &&
          isIn(reach, rect) &&
          isPast(meet(rect, reach), axis, by),
      );

    if (!rects.some((rect) => isPast(rect, axis, by))) return false;
    const half = runs.length >> 1;

    return (
      hasPast(node, runs.slice(0, half), axis, by) || hasPast(node, runs.slice(half), axis, by)
    );
  };

  const isTextPast = (node: Text, axis: Axis) => {
    const { parentElement } = node;
    const runs = [...node.data.matchAll(words)];

    if (parentElement === null || runs.length === 0 || !isOpen(parentElement)) return false;
    const { fontSize, letterSpacing, webkitTextFillColor } = style(parentElement);
    // The rectangle of a run ends with the spacing after its last letter.
    const by = parseFloat(fontSize) + Math.max(0, parseFloat(letterSpacing) || 0);

    return (
      hasPast(node, runs, axis, by) &&
      opacityOf(parentElement) * page.rgba(webkitTextFillColor)[3] >= leastOpacity
    );
  };

  // Half of it, as an image may have an empty rim.
  const isImagePast = (image: HTMLImageElement, axis: Axis) => {
    const rect = image.getBoundingClientRect();

    if (
      page.isExcluded(image) ||
      !isPicture(image) ||
      !isInFlow(image) ||
      !isOpen(image.parentElement) ||
      rect.width <= leastHeight ||
      rect.height <= leastHeight ||
      !isIn(reach, rect) ||
      opacityOf(image) < leastOpacity
    )
      return false;

    const part = meet(rect, reach);
    const inPort = meet(part, port);

    return axis === "x"
      ? Math.max(0, inPort.right - inPort.left) <= (part.right - part.left) / 2
      : Math.max(0, inPort.bottom - inPort.top) <= (part.bottom - part.top) / 2;
  };

  const walker = doc().createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);

  while (found.size < axes.length && reads <= mostReads && walker.nextNode() !== null) {
    const node = walker.currentNode;

    for (const axis of axes) {
      if (found.has(axis)) continue;

      if (
        (node instanceof Text && isTextPast(node, axis)) ||
        (node instanceof HTMLImageElement && isImagePast(node, axis))
      )
        found.add(axis);
    }
  }

  return reads > mostReads ? new Set() : found;
};

const report = (
  box: Element,
  overflowX: number,
  overflowY: number,
): ReadonlyArray<LocatedObservation> => {
  if (overflowX === 0 && overflowY === 0) return [];
  const at = describe(box);

  const ways = [
    ...(overflowY > 0 ? [`${overflowY}px vertically`] : []),
    ...(overflowX > 0 ? [`${overflowX}px horizontally`] : []),
  ].join(" and ");

  return [
    observe(
      box,
      new Focus({
        at,
        pseudo: null,
        wcag: ["2.1.1"],
        reason: FocusReason.cases.Unreachable.make({ overflowX, overflowY }),
        message: `${at} scrolls ${ways}, and neither it nor anything in it is a stop for the keyboard, so keyboard users cannot read what it hides (WCAG 2.1.1). Chromium and Firefox may make it a stop themselves; Safari does not. Set tabindex="0" on it, with a role and a name, or let its content fit.`,
      }),
    ),
  ];
};

export const unreachable = Effect.fn("Audit.rule.Focus.unreachable")(function* () {
  const page = yield* Dom;
  const scrollers = page.elements.filter((element) => axesOf(element).length > 0);

  if (scrollers.length === 0) return [];
  const seen = surroundings();

  return scrollers.flatMap((box) => {
    if (!isJudged(seen, box)) return [];
    const hidden = hiddenOn(page, box, axesOf(box));

    return report(
      box,
      hidden.has("x") ? rangeOf(box, "x") : 0,
      hidden.has("y") ? rangeOf(box, "y") : 0,
    );
  });
});
