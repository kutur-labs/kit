// WCAG 1.4.10 and 1.4.12: text that a box hiding its overflow cuts off, as drawn and once 1.4.12's
// text spacing applies.

import type { Box } from "../paint.ts";

import * as Effect from "effect/Effect";

import { Clipped, ClippedReason } from "../../finding.ts";
import { observe, ancestry, describe, Dom, style } from "../dom.ts";
import { textBoxes } from "../paint.ts";
import { Still } from "../still.ts";

const hasText = (element: Element) =>
  [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
  );

const clips = (value: string) => value === "hidden" || value === "clip";

const scrolls = (value: string) => value === "auto" || value === "scroll";

/** Whether a box clips what it holds on both axes without its overflow: by containing its paint, or by a clip path. */
export const clipsPaint = (element: Element): boolean => {
  const { contain, clipPath } = style(element);

  return /\b(?:paint|strict|content)\b/.test(contain) || clipPath !== "none";
};

// Whether an ancestor is, or contains, the containing block of a box positioned as `position`,
// so that its overflow clips the box.
const contains = (ancestor: Element, position: string) => {
  const { position: own, transform } = style(ancestor);

  if (position === "fixed") return transform !== "none";

  return position !== "absolute" || own !== "static" || transform !== "none";
};

// The boxes that clip an element's text, nearest first, up to the first scroller, whose overflow
// people reach by scrolling.
const clippersOf = (element: Element): ReadonlyArray<Element> => {
  const found: Array<Element> = [];
  let position = style(element).position;

  for (const current of ancestry(element)) {
    const { overflowX, overflowY, position: own } = style(current);

    if (current === element || contains(current, position)) {
      if (clips(overflowX) || clips(overflowY) || clipsPaint(current)) found.push(current);

      if (scrolls(overflowX) || scrolls(overflowY)) break;
      position = own;
    }
  }

  return found;
};

const isTiny = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();

  return width <= 1 || height <= 1;
};

// Whether a clipper shows part of the text but not all of it. Text it hides entirely, such as a
// collapsed panel's, is hidden on purpose.
const cuts = (clipper: Element, boxes: ReadonlyArray<Box>) => {
  const { overflowX, overflowY } = style(clipper);
  const [inline, block] = clipsPaint(clipper) ? [true, true] : [clips(overflowX), clips(overflowY)];
  const rect = clipper.getBoundingClientRect();
  const left = rect.left + clipper.clientLeft;
  const top = rect.top + clipper.clientTop;
  const right = left + clipper.clientWidth;
  const bottom = top + clipper.clientHeight;

  const isVisible = boxes.some(
    (box) => box.right > left && box.left < right && box.bottom > top && box.top < bottom,
  );

  const isCut = boxes.some(
    (box) =>
      (inline && (box.left < left - 1 || box.right > right + 1)) ||
      (block && (box.top < top - 1 || box.bottom > bottom + 1)),
  );

  return isVisible && isCut;
};

const isEllipsized = (element: Element) =>
  style(element).textOverflow === "ellipsis" && element.scrollWidth > element.clientWidth;

// The box that cuts an element's text, or the element itself when it ends in an ellipsis.
const cutterOf = (element: Element) => {
  if (isEllipsized(element)) return element;
  const boxes = textBoxes(element);

  return boxes.length === 0
    ? undefined
    : clippersOf(element).find((clipper) => cuts(clipper, boxes));
};

const cutText = (texts: ReadonlyArray<Element>) =>
  new Map(
    texts.flatMap((element) => {
      const cutter = cutterOf(element);

      return cutter === undefined ? [] : [[element, cutter] as const];
    }),
  );

export const clipped = Effect.fn("Audit.rule.Clipped")(function* () {
  const page = yield* Dom;
  const { adopted, still } = yield* Still;

  const spacing = new CSSStyleSheet();
  spacing.replaceSync(
    "*, ::before, ::after { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }",
  );

  const texts = page.elements.filter(
    (element) =>
      !(element instanceof SVGElement) &&
      element.closest("select") === null &&
      !ancestry(element).some(isTiny) &&
      hasText(element),
  );

  const asRendered = cutText(texts);
  document.adoptedStyleSheets = [...adopted, still, spacing];
  const whenSpaced = cutText(texts.filter((element) => !asRendered.has(element)));
  document.adoptedStyleSheets = [...adopted, still];

  const by = (element: Element, cutter: Element) =>
    cutter === element ? "its own box" : describe(cutter);

  return [
    ...[...asRendered].map(([element, cutter]) => {
      const at = describe(element);

      return isEllipsized(element)
        ? observe(
            element,
            new Clipped({
              at,
              pseudo: null,
              wcag: ["1.4.10"],
              reason: ClippedReason.cases.Ellipsis.make({}),
              message: `${at} ends in an ellipsis, so part of its text cannot be read (WCAG 1.4.10). Let the text wrap instead of truncating it.`,
            }),
          )
        : observe(
            element,
            new Clipped({
              at,
              pseudo: null,
              wcag: ["1.4.10"],
              reason: ClippedReason.cases.Cut.make({ by: describe(cutter) }),
              message: `${at} is cut off by ${by(element, cutter)}, which hides its overflow, so part of the text cannot be read (WCAG 1.4.10). Let the box grow with its text, or let the text wrap.`,
            }),
          );
    }),
    ...[...whenSpaced].map(([element, cutter]) => {
      const at = describe(element);

      return observe(
        element,
        new Clipped({
          at,
          pseudo: null,
          wcag: ["1.4.12"],
          reason: ClippedReason.cases.CutWhenSpaced.make({ by: describe(cutter) }),
          message: `${at} is cut off by ${by(element, cutter)} once WCAG 1.4.12's text spacing applies (line height 1.5, letter spacing 0.12em, word spacing 0.16em), so people who widen the spacing lose text. Size the box with min-height and padding instead of a fixed height.`,
        }),
      );
    }),
  ];
});
