// What lies on what. The build reads the text of each row over the surfaces it may lie on: those
// its `on` names, or else the ground and the regions. The page shows where it lies: under the
// nearest box that paints a surface or a fill, a translucent one as it shows over what is behind
// it, and, for a box out of the flow, under what is drawn beneath it. Text that sets its own
// color on a surface the build did not read it over is a finding: a false `on`, text inside a
// `Surface.own` it does not name, a positioned box over another surface than it names, or text on
// a fill no surface paints. Text on a background image or gradient is read in pixels: its ink
// over what lies behind its glyphs.

import type { Page, Rgba } from "../dom.ts";
import type { Candidate, Drawings } from "../drawings.ts";
import type { Ask } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { Nesting, NestingReason, type Unmeasured } from "../../finding.ts";
import { describe, Dom, faded, hex, over, ratio, shown, style } from "../dom.ts";
import { alphaOf, behind } from "../paint.ts";
import { ask, differs, pointsIn } from "../pixels.ts";
import { unseen } from "./unmeasured.ts";

/** What an element lies on: a surface by name, or else a fill no surface paints. */
interface Under {
  readonly surface: string | null;
  readonly fill: string | null;
}

const surfaceOf = (drawings: Drawings, element: Element): string | undefined => {
  const names = new Set(drawings.manifest.surfaces.map((surface) => surface.name));

  // A caller's override that paints a surface makes the element that surface.
  const overridden = drawings.manifest.surfaced.find(({ classes }) =>
    classes.every((each) => element.classList.contains(each)),
  );

  if (overridden !== undefined) return overridden.surface;

  const [found] = (drawings.of(element) ?? []).flatMap((candidate) =>
    candidate.row.surface !== null && names.has(candidate.row.surface)
      ? [candidate.row.surface]
      : [],
  );

  return found;
};

const isOpaque = (page: Page, element: Element): boolean => {
  const { backgroundColor, backgroundImage } = style(element);

  return backgroundImage === "none" && page.rgba(backgroundColor)[3] === 1;
};

const isLayered = (element: Element): boolean => {
  const { position } = style(element);

  return (
    position === "absolute" ||
    position === "fixed" ||
    element.matches(":popover-open, :modal, dialog[open]")
  );
};

// The parent in the flat tree: a shadow root's host is its children's parent.
const parentOf = (element: Element): Element | null =>
  element.assignedSlot ??
  element.parentElement ??
  (element.parentNode instanceof ShadowRoot ? element.parentNode.host : null);

// What an element paints for text to lie on: a surface, a fill, a translucent one as it shows
// over what is behind it, or the element whose background image makes it unknown; `undefined`
// where it paints nothing.
const own = (page: Page, drawings: Drawings, element: Element): Under | Element | undefined => {
  const surface = surfaceOf(drawings, element);

  if (surface !== undefined) return { surface, fill: null };
  const { backgroundColor, backgroundImage } = style(element);

  if (backgroundImage !== "none") return element;
  const fill = page.rgba(backgroundColor);

  if (fill[3] === 0) return undefined;
  const shown = fill[3] === 1 ? fill : behind(page, element);

  return shown instanceof Element ? shown : { surface: null, fill: hex(shown) };
};

const points = [0.1, 0.5, 0.9].flatMap((x) => [0.1, 0.5, 0.9].map((y) => [x, y] as const));

// What a box out of the flow is drawn over: at 9 points across it, the first element under it,
// its own subtree left out, that paints a surface or an opaque fill.
const beneath = (page: Page, drawings: Drawings, box: Element): ReadonlyArray<Under | Element> => {
  const { left, top, width, height } = box.getBoundingClientRect();

  const found = points.flatMap(([x, y]) => {
    const [first] = document
      .elementsFromPoint(left + width * x, top + height * y)
      .filter((hit) => !box.contains(hit) && hit !== document.documentElement)
      .flatMap((hit) => own(page, drawings, hit) ?? []);

    return first === undefined ? [] : [first];
  });

  return [
    ...new Map(
      found.map((under) => [
        under instanceof Element ? under : `${under.surface}|${under.fill}`,
        under,
      ]),
    ).values(),
  ];
};

// What an element's text lies on: the nearest box around it that paints, or what lies beneath
// the nearest box out of the flow that does not.
const underOf = (
  page: Page,
  drawings: Drawings,
  element: Element,
): ReadonlyArray<Under | Element> => {
  if (isLayered(element)) return beneath(page, drawings, element);
  const next = parentOf(element);

  if (next === null || next === document.documentElement) {
    const under = own(page, drawings, document.documentElement);

    return under === undefined ? [] : [under];
  }

  const under = own(page, drawings, next);

  return under === undefined ? underOf(page, drawings, next) : [under];
};

const isRead = (candidate: Candidate, under: Under): boolean =>
  candidate.row.readOver.includes("~unknown") ||
  (under.surface !== null && candidate.row.readOver.includes(under.surface));

// Whether the element shows text in its color: its own, or a descendant's that sets none.
const hasText = (drawings: Drawings, element: Element): boolean =>
  [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
  ) ||
  [...element.children].some(
    (child) =>
      !(drawings.of(child) ?? []).some((candidate) => candidate.row.inks) &&
      child.checkVisibility({ visibilityProperty: true }) &&
      hasText(drawings, child),
  );

/**
 * Text on an image, in pixels: the page as it is, and with the element's text hidden. Its
 * glyphs are where the two differ; at each, its ink over what lies behind it there must read
 * 4.5:1, or 3:1 where the text is large.
 */
const sampledText = (
  page: Page,
  element: Element,
  candidates: ReadonlyArray<Candidate>,
  under: Element,
): Ask =>
  ask(element, (shoot) =>
    Effect.map(
      Effect.all([shoot({}), shoot({ hide: { element, part: "text" } })]),
      ([drawn, bare]) => {
        const computed = style(element);
        const ink = faded(page.rgba(computed.color), alphaOf(element));
        let least: { readonly contrast: number; readonly backdrop: Rgba } | undefined;

        for (const [x, y] of pointsIn(element.getBoundingClientRect())) {
          const first = drawn.at(x, y);
          const second = bare.at(x, y);

          if (first === undefined || second === undefined || !differs(first, second)) continue;
          const contrast = ratio(over(ink, second), second);

          if (least === undefined || contrast < least.contrast)
            least = { contrast, backdrop: second };
        }

        if (least === undefined) return unseen(page, element, "text", under);
        const size = Number.parseFloat(computed.fontSize);
        const bold = Number.parseFloat(computed.fontWeight) >= 700;
        const required = size >= 24 || (bold && size >= 18.667) ? 3 : 4.5;

        if (least.contrast >= required) return [];
        const at = describe(element);
        const by = describe(under);
        const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];
        const shownInk = hex(over(ink, least.backdrop));

        return [
          new Nesting({
            at,
            pseudo: null,
            wcag: ["1.4.3"],
            drawings: names,
            reason: NestingReason.cases.Sampled.make({
              contrast: least.contrast,
              required,
              ink: shownInk,
              backdrop: hex(least.backdrop),
              over: by,
            }),
            message: `${at}, drawn with ${names.join(" or ")}, sets its own text color and lies on the image, gradient or translucent paint of ${by === at ? "its own box" : by}, where it reads ${shown(least.contrast)} at its least, read in pixels (${shownInk} on ${hex(least.backdrop)}): text needs ${required}:1 (WCAG 1.4.3). Lay it on a surface, or darken what lies behind it.`,
          }),
        ];
      },
    ),
  );

const findingOf = (element: Element, candidates: ReadonlyArray<Candidate>, under: Under) => {
  const at = describe(element);
  const readOver = [...new Set(candidates.flatMap((candidate) => candidate.row.readOver))];
  const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];

  const where =
    under.surface === null
      ? `a fill of ${under.fill ?? "a color"} no surface paints`
      : `the surface ${under.surface}`;

  return new Nesting({
    at,
    pseudo: null,
    wcag: ["1.4.3"],
    drawings: names,
    reason: NestingReason.cases.Unread.make({ ...under, readOver }),
    message: `${at}, drawn with ${names.join(" or ")}, sets its own text color and lies on ${where}, and the build read its text over ${readOver.join(", ")} alone, so its contrast there was not checked (WCAG 1.4.3). Name what it lies on in on, or draw it inside a surface it is read over.`,
  });
};

export const nesting = Effect.fn("Audit.rule.Nesting")(function* (
  drawings: Drawings,
  elements: ReadonlyArray<Element>,
) {
  const page = yield* Dom;

  return elements.flatMap((element) => {
    const candidates = (drawings.of(element) ?? []).filter((candidate) => candidate.row.inks);

    // Text over a fill of its own is read over that fill; a surface's element where it is made.
    if (
      candidates.length === 0 ||
      !hasText(drawings, element) ||
      isOpaque(page, element) ||
      surfaceOf(drawings, element) !== undefined
    ) {
      return [];
    }

    return underOf(page, drawings, element).flatMap(
      (under): ReadonlyArray<Nesting | Unmeasured | Ask> =>
        under instanceof Element
          ? [sampledText(page, element, candidates, under)]
          : candidates.some((candidate) => isRead(candidate, under))
            ? []
            : [findingOf(element, candidates, under)],
    );
  });
});
