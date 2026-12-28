// WCAG 1.4.10: the page must not scroll inline. Boxes in a scroller or a clipping box, and fixed
// boxes, which scroll with nothing, take no part in that; a fixed box and what it holds must
// instead fit the viewport. Content a clipping ancestor cuts off goes to the Clipped rule.

import type { LocatedObservation, Page } from "../dom.ts";

import * as Effect from "effect/Effect";

import { Reflow, ReflowReason } from "../../finding.ts";
import { observe, ancestry, describe, Dom, style } from "../dom.ts";
import { textBoxes } from "../paint.ts";
import { clipsPaint } from "./clipped.ts";

const wcag = ["1.4.10"];

// The outermost boxes that make the page scroll sideways, or the page itself where none does.
const scrolling = (
  page: Page,
  scroller: Element,
  viewport: number,
): ReadonlyArray<LocatedObservation> => {
  if (scroller.scrollWidth <= viewport) return [];

  const isHeld = (element: Element) =>
    ancestry(element).some((current) => {
      const { overflowX, position } = style(current);
      const isBox = current !== element && current !== scroller && current !== document.body;

      return position === "fixed" || (isBox && (overflowX !== "visible" || clipsPaint(current)));
    });

  // An element's box and its own text, which runs past the box where a word is longer than the
  // box is wide, unless the box clips or scrolls it.
  const overflowOf = (element: Element) => {
    const isOpen = style(element).overflowX === "visible";
    const boxes = [element.getBoundingClientRect(), ...(isOpen ? textBoxes(element) : [])];
    const left = Math.min(...boxes.map((box) => box.left));
    const right = Math.max(...boxes.map((box) => box.right));

    return { left: -(left + scrollX), right: right + scrollX - viewport };
  };

  const out = new Set(
    [...document.body.querySelectorAll("*")].filter((element) => {
      const { left, right } = overflowOf(element);

      return (left > 1 || right > 1) && !isHeld(element);
    }),
  );

  const outermost = [...out].filter(
    (element) => element.parentElement === null || !out.has(element.parentElement),
  );

  return (outermost.length === 0 ? [scroller] : outermost.filter(page.isInScope)).map((element) => {
    const { left, right } = overflowOf(element);
    const side = left > 1 ? "left" : "right";

    // The page itself lies within the viewport: what it scrolls is how far its content reaches.
    const reach = Math.round(
      element === scroller ? scroller.scrollWidth - viewport : Math.max(left, right),
    );

    const at = describe(element);

    return observe(
      element,
      new Reflow({
        at,
        pseudo: null,
        wcag,
        viewport,
        side,
        reach,
        reason: ReflowReason.cases.Scrolls.make({}),
        message: `${at} reaches ${reach}px past the ${side} edge of a ${viewport}px wide viewport, so the page scrolls sideways and people who zoom must scroll both ways to read (WCAG 1.4.10). Let it wrap or shrink, or put it in a container with overflow-x: auto that takes the keyboard: tabindex="0", a role and a name.`,
      }),
    );
  });
};

// The fixed box an element is or lies in, unless a box between them clips or scrolls its
// overflow, which keeps it from the edge.
const fixedBoxOf = (element: Element) => {
  for (const current of ancestry(element)) {
    const { overflowX, position } = style(current);

    if (current !== element && overflowX !== "visible") return undefined;

    if (position === "fixed") return current;
  }

  return undefined;
};

// What reaches past the viewport in a fixed box. A box wholly outside it is hidden on purpose,
// as a closed drawer is.
const pastEdge = (page: Page, viewport: number): ReadonlyArray<LocatedObservation> => {
  const isPastEdge = (element: Element) => {
    const { left, right } = element.getBoundingClientRect();

    return right > 0 && left < viewport && (left < -1 || right > viewport + 1);
  };

  const out = new Set(
    page.elements.filter((element) => fixedBoxOf(element) !== undefined && isPastEdge(element)),
  );

  return [...out].flatMap((element) => {
    if (element.parentElement !== null && out.has(element.parentElement)) return [];
    const box = fixedBoxOf(element) ?? element;
    const { left, right } = element.getBoundingClientRect();
    const side = left < -1 ? "left" : "right";
    const reach = Math.round(Math.max(-left, right - viewport));
    const at = describe(element);
    const fixed = describe(box);

    return [
      observe(
        element,
        new Reflow({
          at,
          pseudo: null,
          wcag,
          viewport,
          side,
          reach,
          reason: ReflowReason.cases.FixedPastEdge.make({ fixed }),
          message: `${at} reaches ${reach}px past the ${side} edge of a ${viewport}px wide viewport. ${box === element ? "It is fixed" : `It lies in ${fixed}, which is fixed`}, so it does not scroll, and what lies past the edge cannot be reached at all (WCAG 1.4.10). Give it max-inline-size: 100% and let its content wrap.`,
        }),
      ),
    ];
  });
};

export const reflow = Effect.fn("Audit.rule.Reflow")(function* () {
  const page = yield* Dom;
  const scroller = document.scrollingElement ?? document.documentElement;
  const viewport = scroller.clientWidth;

  return [...scrolling(page, scroller, viewport), ...pastEdge(page, viewport)];
});
