// What lies on what. The build reads the text of each row over the surfaces it may lie on: those
// its `on` names, or else the ground and the regions. The page shows where it lies: under the
// nearest box that paints a surface or a fill, a translucent one as it shows over what is behind
// it, and, for a box out of the flow, under what is drawn beneath it. Text that sets its own
// color on a surface the build did not read it over is a finding: a false `on`, text inside a
// `Surface.own` it does not name, a positioned box over another surface than it names, or text on
// a fill no surface paints. Text on a background image or gradient is read in pixels: its ink
// over what lies behind its glyphs, or, where a filter or a blend changes its ink, its glyphs.

import type { Page, Rgba } from "../dom.ts";
import type { Candidate, Drawings } from "../drawings.ts";
import type { Ask, Image } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { Nesting, NestingReason, type Unmeasured } from "../../finding.ts";
import {
  ancestry,
  backdropName,
  describe,
  Dom,
  faded,
  hex,
  over,
  ratio,
  shown,
  style,
  toward,
} from "../dom.ts";
import { alphaOf, behind } from "../paint.ts";
import { ask, differs, isReachable, pointsIn } from "../pixels.ts";
import { unseen } from "./unmeasured.ts";

/** What an element lies on: a surface by id, or else a fill no surface paints. */
interface Under {
  readonly surface: string | null;
  readonly fill: string | null;
}

const surfaceOf = (drawings: Drawings, element: Element): string | undefined => {
  const names = new Set(drawings.manifest.surfaces.map((surface) => surface.id));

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

// Whether what the text's glyphs show is not its computed color: a filter or a blend on it or
// around it changes the color, and -webkit-text-fill-color paints over it.
const isInkUnknown = (element: Element): boolean => {
  const computed = style(element);
  const fillColor = computed.getPropertyValue("-webkit-text-fill-color");

  return (
    (fillColor !== "" && fillColor !== computed.color) ||
    ancestry(element).some((current) => {
      const { filter, mixBlendMode } = style(current);

      return filter !== "none" || mixBlendMode !== "normal";
    })
  );
};

interface Read {
  readonly contrast: number;
  readonly ink: Rgba;
  readonly backdrop: Rgba;
}

/**
 * The glyphs of an element's text, where the two screenshots differ, against what lies behind
 * each: `ink` over it at its least, or, where the ink is unknown (`undefined`), the drawn pixel
 * at its most.
 */
const glyphsOf = (
  element: Element,
  drawn: Image,
  bare: Image,
  ink: Rgba | undefined,
): Read | undefined => {
  let read: Read | undefined;

  for (const [x, y] of pointsIn(element.getBoundingClientRect())) {
    const first = drawn.at(x, y);
    const second = bare.at(x, y);

    if (first === undefined || second === undefined || !differs(first, second)) continue;
    const shownInk = ink === undefined ? first : over(ink, second);
    const contrast = ratio(shownInk, second);

    const isFurther =
      ink === undefined
        ? contrast > (read?.contrast ?? 0)
        : contrast < (read?.contrast ?? Infinity);

    if (isFurther) read = { contrast, ink: shownInk, backdrop: second };
  }

  return read;
};

// Text that shows no glyph, read at its box's centre: its ink is what lies behind it.
const vanished = (element: Element, drawn: Image): Read | undefined => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const color = drawn.at(left + width / 2, top + height / 2);

  return color === undefined ? undefined : { contrast: 1, ink: color, backdrop: color };
};

// Whether the text's shadow is a halo, of another color than its ink, which the bare shot keeps
// as what lies behind the glyphs. A shadow of the ink's own color thickens the glyphs: the bare
// shot drops it with the text, so the glyphs are read over what lies behind them both.
const isHaloed = (page: Page, element: Element): boolean => {
  const { textShadow, color } = style(element);

  if (textShadow === "none") return false;
  const ink = page.rgba(color);
  const layers = textShadow.match(/(?:rgba?|color|hsla?|oklch|oklab|lab|lch)\([^)]*\)/gi) ?? [];

  return (
    layers.length === 0 ||
    layers.some((layer) => {
      const shadow = page.rgba(layer);

      return shadow[0] !== ink[0] || shadow[1] !== ink[1] || shadow[2] !== ink[2];
    })
  );
};

/**
 * Text on an image, in pixels: the page as it is, and with the element's text hidden. Its
 * glyphs are where the two differ. Where its computed color is what the glyphs show, that ink,
 * over what lies behind each glyph pixel, must read 4.5:1, or 3:1 where the text is large, at
 * its least; a halo, a text-shadow of another color, stays in the second shot, so it is what
 * lies behind the glyphs.
 * Where a filter, a blend or a fill color changes what the glyphs show, the glyph pixel that
 * stands furthest from what lies behind it must: a smoothed glyph's other pixels read less.
 */
const sampledText = (
  page: Page,
  element: Element,
  candidates: ReadonlyArray<Candidate>,
  under: Element,
): Ask => {
  const isDrawn = isInkUnknown(element);
  const isHalo = isHaloed(page, element);

  return ask(element, (shoot) =>
    Effect.map(
      Effect.all([
        shoot({}),
        shoot({ hide: { element, part: isHalo && !isDrawn ? "ink" : "text" } }),
      ]),
      ([drawn, bare]) => {
        const computed = style(element);
        const ink = faded(page.rgba(computed.color), alphaOf(element));
        const glyphs = glyphsOf(element, drawn, bare, isDrawn ? undefined : ink);

        // Where people see it, text whose glyphs change no pixel shows nothing: it reads 1:1, as
        // through a blend that turns it the color of what lies behind it. Where another box
        // covers it or a box clipping its overflow hides it, pixels show nothing of it.
        const read =
          glyphs ??
          (isReachable(element, (hit) => hit !== null && element.contains(hit))
            ? vanished(element, drawn)
            : undefined);

        if (read === undefined) return unseen(page, element, "text", under);
        const size = Number.parseFloat(computed.fontSize);
        const bold = Number.parseFloat(computed.fontWeight) >= 700;
        const required = size >= 24 || (bold && size >= 18.667) ? 3 : 4.5;

        if (read.contrast >= required) return [];
        const at = describe(element);
        const by = under === element ? at : backdropName(under);
        const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];

        const how =
          glyphs === undefined
            ? "as hiding its text changes no pixel where it lies"
            : isDrawn
              ? "at its most, as its glyphs show through a filter, a blend or a fill color"
              : "at its least";

        return [
          new Nesting({
            at,
            pseudo: null,
            wcag: ["1.4.3"],
            drawings: names,
            reason: NestingReason.cases.Sampled.make({
              contrast: read.contrast,
              required,
              ink: hex(read.ink),
              backdrop: hex(read.backdrop),
              over: by,
            }),
            message: `${at}, drawn with ${names.join(" or ")}, sets its own text color and lies on the image, gradient or translucent paint of ${by === at ? "its own box" : by}, where it reads ${shown(read.contrast)} ${how}, read in pixels (${hex(read.ink)} on ${hex(read.backdrop)}): text needs ${required}:1 (WCAG 1.4.3). Lay it on a surface, or ${toward(read.ink)} what lies behind it.`,
          }),
        ];
      },
    ),
  );
};

const findingOf = (
  drawings: Drawings,
  element: Element,
  candidates: ReadonlyArray<Candidate>,
  under: Under,
) => {
  const at = describe(element);

  // A surface by its label and the module that made it: its id is the build's hash.
  const shownOf = (id: string): string =>
    drawings.manifest.surfaces.find((surface) => surface.id === id)?.shown ?? id;

  const readOver = [
    ...new Set(candidates.flatMap((candidate) => candidate.row.readOver.map(shownOf))),
  ];

  const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];
  const surface = under.surface === null ? null : shownOf(under.surface);

  const where =
    surface === null
      ? `a fill of ${under.fill ?? "a color"} no surface paints`
      : `the surface ${surface}`;

  return new Nesting({
    at,
    pseudo: null,
    wcag: ["1.4.3"],
    drawings: names,
    reason: NestingReason.cases.Unread.make({ surface, fill: under.fill, readOver }),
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
            : [findingOf(drawings, element, candidates, under)],
    );
  });
});
