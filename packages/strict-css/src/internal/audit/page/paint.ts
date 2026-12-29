// What a box draws as people see it, and what lies behind it. A box hidden, faded or flattened
// keeps its computed colors and outlines, so the rules read them through how much of it shows.

import type { Page, Rgba } from "./dom.ts";

import {
  allIn,
  ancestry,
  doc,
  faded,
  lineage,
  matches,
  opacityOf,
  over,
  paintedIn,
  rectOf,
  style,
  unshadowed,
} from "./dom.ts";

/** An element's box and the pseudo-elements that may draw its focus ring instead. */
export const pseudos = [undefined, "::before", "::after"] as const;

export type Pseudo = (typeof pseudos)[number];

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * The color an element's own and its ancestors' backgrounds show behind it, down to the first
 * opaque one, or the element whose background image or gradient makes it unknown. Positioned
 * boxes painted under it, such as a sibling's, are not seen here: `underlay` finds them.
 */
export const behind = (page: Page, element: Element): Rgba | Element => {
  const layers: Array<Rgba> = [];

  for (const current of ancestry(element)) {
    const { backgroundColor, backgroundImage } = style(current);

    if (backgroundImage !== "none") return current;
    const layer = page.rgba(backgroundColor);
    layers.push(layer);

    if (layer[3] === 1) break;
  }

  return layers.reduceRight((below, layer) => over(layer, below), page.pageCanvas);
};

// A box out of the flow, drawn over what lies beneath it rather than over its ancestors.
const isLayered = (element: Element, position: string) =>
  position === "absolute" ||
  position === "fixed" ||
  matches(element, ":popover-open, :modal, dialog[open]");

/**
 * What `behind` gives, or the element that leaves the colors behind it unknown to computed
 * styles, whose pixels show them: one with a background image or gradient; one that filters,
 * blends with or blurs what it is drawn over; one partly transparent; or a translucent box out
 * of the flow, which lies over something other than its ancestors.
 */
export const backdrop = (page: Page, element: Element): Rgba | Element => {
  for (const current of ancestry(element)) {
    const computed = style(current);
    const { backgroundColor, position, opacity, filter, mixBlendMode } = computed;
    const backdropFilter = computed.getPropertyValue("backdrop-filter");
    const fill = page.rgba(backgroundColor);

    if (
      Number.parseFloat(opacity) < 1 ||
      filter !== "none" ||
      mixBlendMode !== "normal" ||
      (backdropFilter !== "" && backdropFilter !== "none") ||
      (fill[3] < 1 && isLayered(current, position))
    ) {
      return current;
    }

    if (fill[3] === 1) break;
  }

  return behind(page, element);
};

// The boxes out of the flow of a page, read once a page: few, and each may lie under any
// element.
const positioned = new WeakMap<Page, ReadonlyArray<Element>>();

const positionedOf = (page: Page): ReadonlyArray<Element> => {
  const known = positioned.get(page);

  if (known !== undefined) return known;

  const found = [...doc().querySelectorAll("*")].filter(
    (element) =>
      style(element).position !== "static" || matches(element, ":popover-open, dialog[open]"),
  );

  positioned.set(page, found);

  return found;
};

// Whether a box paints anything: a fill, an image or a replaced element, its own or one it holds.
const paintsAny = (page: Page, box: Element): boolean =>
  allIn(box).some((part) => {
    const { backgroundColor, backgroundImage } = style(part);

    return (
      backgroundImage !== "none" ||
      page.rgba(backgroundColor)[3] > 0 ||
      matches(part, "img, picture, video, canvas, svg, iframe, object, embed")
    );
  });

// Whether `other` lies under half or more of `box`'s area: a control that lies mostly over
// another box shows mostly that box around it, as `holderOf` reads one that overflows its
// parent. A slider's thin track under its round thumb does not.
const coversMost = (box: DOMRect, other: DOMRect) => {
  const width = Math.min(box.right, other.right) - Math.max(box.left, other.left);
  const height = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);

  return width > 0 && height > 0 && width * height >= (box.width * box.height) / 2;
};

// Whether `other` paints under `element` where both lie: at 9 points across where their boxes
// meet, the page hits the element before the other. Where no point tells, as where one of them
// takes no pointer, a box out of the flow paints over the flow unless its z-index is negative.
const liesUnder = (element: Element, other: Element): boolean => {
  const own = rectOf(element);
  const theirs = rectOf(other);
  const left = Math.max(own.left, theirs.left);
  const top = Math.max(own.top, theirs.top);
  const right = Math.min(own.right, theirs.right);
  const bottom = Math.min(own.bottom, theirs.bottom);
  const fractions = [1 / 6, 1 / 2, 5 / 6];
  let isTold = false;

  for (const x of fractions) {
    for (const y of fractions) {
      if (right <= left || bottom <= top) continue;
      const hits = doc().elementsFromPoint(left + (right - left) * x, top + (bottom - top) * y);

      const mine = hits.findIndex(
        (hit) => unshadowed(element).contains(hit) || unshadowed(hit).contains(element),
      );

      const yours = hits.findIndex((hit) => unshadowed(other).contains(hit));

      if (mine < 0 || yours < 0) continue;
      isTold = true;

      if (yours > mine) return true;
    }
  }

  return !isTold && Number.parseInt(style(other).zIndex, 10) < 0;
};

/**
 * A box out of the flow, neither the element's ancestor nor its descendant, that paints under
 * half or more of its box: a hero's image or block laid under the content, or the indicator a
 * tab's segment slides over. The colors its ancestors' backgrounds give are not what shows there, so
 * pixels read it. Only boxes inside the nearest ancestor with an opaque fill can: that fill lies
 * under them all. The element is scrolled into view to tell which box the page paints over the
 * other.
 */
export const underlay = (page: Page, element: Element): Element | undefined => {
  const holders = ancestry(element);

  const floor = holders.slice(1).find((holder) => {
    const { backgroundColor, backgroundImage } = style(holder);

    return backgroundImage === "none" && page.rgba(backgroundColor)[3] === 1;
  });

  const box = rectOf(element);

  const candidates = positionedOf(page).filter(
    (other) =>
      !holders.includes(other) &&
      !unshadowed(element).contains(other) &&
      (floor === undefined || unshadowed(floor).contains(other)) &&
      unshadowed(other).checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      coversMost(box, rectOf(other)) &&
      paintsAny(page, other),
  );

  if (candidates.length === 0) return undefined;
  unshadowed(element).scrollIntoView({ block: "center", inline: "center", behavior: "instant" });

  return candidates.find((other) => liesUnder(element, other));
};

/**
 * The nearest ancestor whose box holds all of an element's. A control that overflows its parent,
 * such as a round slider thumb on a thin track, shows mostly what lies behind that parent.
 */
export const holderOf = (element: Element): Element => {
  const box = rectOf(element);

  const holds = (ancestor: Element) => {
    const held = rectOf(ancestor);

    return (
      held.left <= box.left &&
      held.top <= box.top &&
      held.right >= box.right &&
      held.bottom >= box.bottom
    );
  };

  return ancestry(element).slice(1).find(holds) ?? doc().documentElement;
};

/**
 * The positioned box an input larger than a pixel is clipped away over and lies inside, such as
 * the thumb around a slider's range input, sized to the thumb so that a screen reader's cursor
 * frames it.
 */
export const boxOf = (element: Element): Element | undefined => {
  const { left, top, right, bottom, width, height } = rectOf(element);

  if (!(element instanceof HTMLInputElement) || (width <= 1 && height <= 1)) return undefined;
  const computed = style(element);
  const box = element.offsetParent;

  if (
    box === null ||
    computed.position !== "absolute" ||
    !/^rect\((0px[, )]+){4}$/.test(computed.getPropertyValue("clip"))
  ) {
    return undefined;
  }

  const outer = rectOf(box);

  return left >= outer.left - 1 &&
    top >= outer.top - 1 &&
    right <= outer.right + 1 &&
    bottom <= outer.bottom + 1
    ? box
    : undefined;
};

// The box `hairline` names around an input that draws no box of its own, such as a field that
// holds chips beside its input: people see that box as the field.
const frameOf = (page: Page, element: Element) => {
  const { hairline } = page.options;

  return hairline !== undefined && element instanceof HTMLInputElement
    ? ancestry(element)
        .slice(1)
        .find((holder) => matches(holder, hairline))
    : undefined;
};

/**
 * What people see in an element's place: a visually hidden input's label, such as a file
 * drop's, the box an input is clipped away over, or the frame `hairline` names around it.
 */
export const seen = (page: Page, element: Element): Element => {
  const { width, height } = rectOf(element);
  const label = element instanceof HTMLInputElement ? element.labels?.[0] : undefined;

  return width <= 1 && height <= 1 && label !== undefined
    ? label
    : (boxOf(element) ?? frameOf(page, element) ?? element);
};

/** Whether the element a point hits is the element, what people see of it, or its label. */
export const reaches = (page: Page, element: Element, hit: Element | null): boolean =>
  hit !== null &&
  (unshadowed(element).contains(hit) ||
    unshadowed(seen(page, element)).contains(hit) ||
    unshadowed(hit).closest("label")?.control === element);

// A transform or scale of 0 along either axis leaves a box no area to paint.
const isFlat = ({ transform, scale }: CSSStyleDeclaration) => {
  const { a, b, c, d } = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);

  return a * d - b * c === 0 || scale.split(" ").slice(0, 2).map(Number.parseFloat).includes(0);
};

/**
 * How much of a box's paint shows, from 0 to 1: its opacity and its ancestors', multiplied, or 0
 * where it is not rendered, is hidden or is flattened. An SVG shape's screen matrix holds its
 * transform attribute and viewBox too, and its computed transform holds a CSS one. A pseudo-element without content has no box, and may be
 * visible in a hidden element.
 */
export const alphaOf = (element: Element, pseudo?: Pseudo): number => {
  const own = pseudo === undefined ? [] : [style(element, pseudo)];
  const around = lineage(element);
  const matrix = element instanceof SVGGraphicsElement ? element.getScreenCTM() : undefined;

  const isHidden =
    own.some(
      (computed) =>
        ["none", "normal"].includes(computed.content) ||
        computed.display === "none" ||
        computed.visibility !== "visible" ||
        isFlat(computed),
    ) ||
    !unshadowed(element).checkVisibility({ visibilityProperty: pseudo === undefined }) ||
    matrix === null ||
    (matrix !== undefined && matrix.a * matrix.d - matrix.b * matrix.c === 0) ||
    // Firefox leaves a shape's CSS transform out of its screen matrix.
    paintedIn(around).some((current) => isFlat(style(current)));

  return isHidden
    ? 0
    : own.reduce((alpha, { opacity }) => alpha * Number(opacity), opacityOf(around));
};

/**
 * Whether a dash of a stroke's pattern, moved by its offset, falls on the path: a theme may hide
 * an unchecked tick by offsetting a dash of the path's whole length. Two periods from the offset
 * cover the path or a whole period of it, which shows part of every dash.
 */
export const isDashShown = (geometry: SVGGeometryElement): boolean => {
  const { strokeDasharray, strokeDashoffset } = style(geometry);

  if (strokeDasharray === "none") return true;
  const dashes = strokeDasharray.split(/[\s,]+/).map(Number.parseFloat);
  const pattern = dashes.length % 2 === 0 ? dashes : [...dashes, ...dashes];
  const period = pattern.reduce((sum, dash) => sum + dash, 0);

  // A pattern of zeros draws the stroke whole.
  if (period <= 0) return true;

  const length = geometry.hasAttribute("pathLength")
    ? geometry.pathLength.baseVal
    : geometry.getTotalLength();

  const start = -(((Number.parseFloat(strokeDashoffset) % period) + period) % period);
  const twice = [...pattern, ...pattern];

  return twice.some((dash, index) => {
    const from = start + twice.slice(0, index).reduce((sum, before) => sum + before, 0);

    return index % 2 === 0 && dash > 0 && from < length && from + dash > 0;
  });
};

// Chromium can change a button's border color on hover in forced colors
// even when its border has zero width and paints nothing.
export const borderPaint = (computed: CSSStyleDeclaration) =>
  ["top", "right", "bottom", "left"].map((side) => {
    const edge = "border-" + side;

    return computed.getPropertyValue(edge + "-width") === "0px"
      ? ""
      : computed.getPropertyValue(edge);
  });

// What focus, and state under forced colors, may change in a box's paint.
const paints = [
  "box-shadow",
  "background-color",
  "background-image",
  "color",
  "text-decoration-line",
  "opacity",
  "transform",
  "scale",
  "translate",
  "filter",
  "fill",
  "stroke",
  "visibility",
  "content",
];

/**
 * A box's outline with how much of it shows, as text to compare. Chromium keeps a computed
 * outline-width under outline-style: none, so the outline counts as a whole. A transparent one,
 * drawn for forced colors, shows nothing outside them; under them the browser computes it as a
 * system color.
 */
export const ringOf = (page: Page, element: Element, pseudo?: Pseudo): string => {
  const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = style(element, pseudo);
  const alpha = alphaOf(element, pseudo);

  return alpha === 0 ||
    ["none", "hidden"].includes(outlineStyle) ||
    page.rgba(outlineColor)[3] === 0
    ? "none"
    : `${outlineStyle} ${outlineWidth} ${outlineColor} ${outlineOffset} ${alpha}`;
};

/** A box's box-shadow, with how much of it shows, as text to compare. */
export const shadowOf = (element: Element, pseudo?: Pseudo): string => {
  const alpha = alphaOf(element, pseudo);

  return alpha === 0 ? "none" : `${style(element, pseudo).boxShadow} ${alpha}`;
};

/**
 * The colors of the rings a box-shadow draws, as they show: its layers with a spread, inset or
 * not. Chromium computes each layer as its color, then its lengths, then `inset`.
 */
export const shadowRings = (
  page: Page,
  element: Element,
  pseudo?: Pseudo,
): ReadonlyArray<{ readonly color: Rgba; readonly isInset: boolean }> => {
  const { boxShadow } = style(element, pseudo);
  const alpha = alphaOf(element, pseudo);

  return boxShadow === "none"
    ? []
    : boxShadow.split(/,(?![^(]*\))/).flatMap((layer) => {
        const color = /^\s*([a-z-]+\([^)]*\)|[a-z]+)/.exec(layer)?.[1] ?? "";
        const spread = layer.slice(layer.indexOf(color) + color.length).match(/-?[\d.]+px/g)?.[3];

        return Number.parseFloat(spread ?? "0") > 0
          ? [{ color: faded(page.rgba(color), alpha), isInset: layer.includes("inset") }]
          : [];
      });
};

/**
 * What a box and its pseudo-elements draw, as text to compare. A box that shows nothing draws
 * the same whatever its style; a shape's stroke shows where its dash falls.
 */
export const paintOf = (page: Page, element: Element): string =>
  pseudos
    .map((pseudo) => {
      const alpha = alphaOf(element, pseudo);

      if (alpha === 0) return "none";
      const computed = style(element, pseudo);
      const isDashed = element instanceof SVGGeometryElement && pseudo === undefined;

      return [
        alpha,
        isDashed && isDashShown(element),
        ringOf(page, element, pseudo),
        ...borderPaint(computed),
        ...paints.map((property) => computed.getPropertyValue(property)),
      ].join(";");
    })
    .join("|");

/** The rectangles of an element's own text, one for each line, as high as the font. */
export const textLines = (element: Element): ReadonlyArray<DOMRect> => {
  const range = doc().createRange();

  return [...unshadowed(element).childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "")
    .flatMap((node) => {
      range.selectNodeContents(node);

      return [...range.getClientRects()];
    });
};

/**
 * The boxes of an element's own text, as the em box and not the glyph box: line-height: 1 in a
 * box of that height trims only the space above and below the glyphs.
 */
export const textBoxes = (element: Element): ReadonlyArray<Box> => {
  const fontSize = Number.parseFloat(style(element).fontSize);

  return textLines(element).map(({ left, right, top, bottom }) => ({
    left,
    right,
    top: (top + bottom - fontSize) / 2,
    bottom: (top + bottom + fontSize) / 2,
  }));
};
