// WCAG 1.4.11: what identifies a control, and the mark of a button without text, against what
// is behind it. Where computed styles give no color for what is behind, over an image, a
// gradient or a translucent layer, or for the mark, drawn as an image, it is read in pixels.

import type { LocatedObservation, Page, Rgba } from "../dom.ts";
import type { Ask, Read } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { Edge, EdgeReason } from "../../finding.ts";
import {
  observe,
  backdropName,
  describe,
  Dom,
  faded,
  hex,
  over,
  ratio,
  shown,
  style,
  towardAtStart,
} from "../dom.ts";
import {
  alphaOf,
  backdrop,
  holderOf,
  isDashShown,
  reaches,
  seen,
  shadowRings,
  underlay,
} from "../paint.ts";
import {
  ask,
  contrasts,
  cornersOf,
  differs,
  isReachable,
  outline,
  pointsIn,
  readAt,
} from "../pixels.ts";
import { isChecked, recorded, unseen } from "./unmeasured.ts";

type Part = "border" | "outline" | "shadow" | "fill" | "mark";

// Whether a shape's fill covers any of its box, at 72 points across it: the fill of a line or of
// a path along one, black unless set, covers none. The two axes take 9 and 8 steps, so no point
// lies on the box's diagonal: WebKit counts a point on a fill of no area as in it.
const isFilled = (geometry: SVGGeometryElement) => {
  const { x, y, width, height } = geometry.getBBox();
  const steps = (count: number) => Array.from({ length: count }, (_, step) => (step + 0.5) / count);

  return steps(9).some((across) =>
    steps(8).some((down) =>
      geometry.isPointInFill(new DOMPoint(x + width * across, y + height * down)),
    ),
  );
};

// The colors a control's SVG shapes paint, each as much as shows: a stroke with width where a
// dash falls, and a fill that covers something, through the shape's opacity and its paint's.
const markColors = (page: Page, control: Element): ReadonlyArray<Rgba> =>
  [...control.querySelectorAll("path, circle, ellipse, line, polyline, polygon, rect, use, text")]
    .filter((graphic): graphic is SVGGraphicsElement => graphic instanceof SVGGraphicsElement)
    .flatMap((graphic) => {
      const alpha = alphaOf(graphic);
      const { stroke, strokeWidth, strokeOpacity, fill, fillOpacity } = style(graphic);
      const isGeometry = graphic instanceof SVGGeometryElement;

      const strokes =
        stroke !== "none" &&
        Number.parseFloat(strokeWidth) > 0 &&
        (!isGeometry || isDashShown(graphic))
          ? [faded(page.rgba(stroke), alpha * Number.parseFloat(strokeOpacity))]
          : [];

      const fills =
        fill !== "none" && (!isGeometry || isFilled(graphic))
          ? [faded(page.rgba(fill), alpha * Number.parseFloat(fillOpacity))]
          : [];

      return [...strokes, ...fills];
    });

// The part that contrasts most with the surface, or the surface itself: a color that does not
// show at all blends into it.
const strongest = (
  parts: ReadonlyArray<{ readonly color: Rgba; readonly by: Part }>,
  surface: Rgba,
) =>
  parts
    .map(({ color, by }) => {
      const layer = over(color, surface);

      return { edge: layer, contrast: ratio(layer, surface), by };
    })
    .reduce<{ readonly edge: Rgba; readonly contrast: number; readonly by: Part | "none" }>(
      (first, second) => (second.contrast > first.contrast ? second : first),
      { edge: surface, contrast: 1, by: "none" },
    );

// The browser draws a native checkbox, radio, range, color or file input with its own contrast.
const isNative = (element: Element) =>
  element.matches(
    'input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"], input[type="file"]',
  ) && style(element).appearance !== "none";

// A control whose edge tells it apart: a field, a box people tick or a slider, native or drawn
// with a role.
const isControl = (element: Element) =>
  element.matches(
    '[role="checkbox"], [role="switch"], [role="radio"], [role="slider"], [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"], input:not([type="hidden"], [type="button"], [type="submit"], [type="reset"], [type="image"]), select, textarea',
  );

// Forced colors replace a field's fill with the background, so there its edge must carry it.
// Outside them, a hairline field's fill must stand apart from what is behind it by this much:
// fainter fills vanish on many screens. A 5% mix of the text color into the surface gives 1.09.
const fillContrast = 1.05;

const wcag = ["1.4.11"];

// How far past its border box an element draws at rest: its outline, and its shadows' spread.
const extentOf = (element: Element): number => {
  const { outlineStyle, outlineWidth, outlineOffset, boxShadow } = style(element);

  const outlined = ["none", "hidden"].includes(outlineStyle)
    ? 0
    : Number.parseFloat(outlineOffset) + Number.parseFloat(outlineWidth);

  const shadows = [...boxShadow.matchAll(/-?[\d.]+px/g)].map(([length]) =>
    Math.abs(Number.parseFloat(length)),
  );

  return Math.ceil(Math.max(0, outlined, ...shadows));
};

const borderOf = (element: Element): number => {
  const computed = style(element);

  return Math.max(
    ...["top", "right", "bottom", "left"].map((side) =>
      Number.parseFloat(computed.getPropertyValue(`border-${side}-width`)),
    ),
  );
};

// The read nine in ten of the points reach: one point may be a pixel the engine smooths at a
// rounded corner.
const reachedBy = (reads: ReadonlyArray<Read>) =>
  [...reads].sort((first, second) => first.contrast - second.contrast)[
    Math.floor(reads.length / 10)
  ];

/**
 * A control's edge in pixels: the page as it is, and with the control hidden, which shows what
 * lies behind it. Bands one CSS px wide follow its outline and each corner's two radii, from
 * outside its outline and shadows to just inside its border; each place along the outline is
 * read on every band against what lies behind there, and is told apart by the band that stands
 * furthest from it, as a dark border on a light backdrop and a light fill on a dark one tell a
 * field apart where each lies. The edge is the contrast nine in ten of the places reach. A
 * hairline field passes on the band inside its border, its fill, at 1.05:1.
 */
const sampledEdge = (page: Page, element: Element, under: Element): Ask =>
  ask(element, (shoot) =>
    Effect.map(
      Effect.all([shoot({}), shoot({ hide: { element, part: "all" } })]),
      ([drawn, bare]) => {
        const box = element.getBoundingClientRect();
        const extent = extentOf(element);
        const border = Math.ceil(borderOf(element));

        // Where people see it, an edge that changes no pixel is an edge of 1:1; where another
        // box covers it or a box clipping its overflow hides it, pixels show nothing of it.
        if (!isReachable(element, (hit) => reaches(page, element, hit))) {
          return unseen(page, element, "edge", under);
        }

        const depths = Array.from({ length: extent + border + 3 }, (_, index) => index - extent);

        const bands = outline(box, cornersOf(element, box.width, box.height), depths).map(
          (points) =>
            points.map((point) => (point === undefined ? undefined : readAt(drawn, bare, point))),
        );

        const places = (bands[0] ?? []).flatMap((_, index) => {
          const best = bands.reduce<Read | undefined>((first, band) => {
            const second = band[index];

            return second !== undefined && (first === undefined || second.contrast > first.contrast)
              ? second
              : first;
          }, undefined);

          return best === undefined ? [] : [best];
        });

        const edge = reachedBy(places);

        if (edge === undefined) return unseen(page, element, "edge", under);

        if (edge.contrast >= 3) return [];
        const { hairline } = page.options;
        const fillBand = bands[depths.indexOf(border + 1)] ?? [];
        const fill = reachedBy(fillBand.flatMap((read) => read ?? []));

        if (
          hairline !== undefined &&
          element.matches(hairline) &&
          !matchMedia("(forced-colors: active)").matches &&
          fill !== undefined &&
          fill.contrast >= fillContrast
        ) {
          return [];
        }

        const at = describe(element);
        const by = under === element ? at : backdropName(under);

        return [
          observe(
            element,
            new Edge({
              at,
              pseudo: null,
              wcag,
              part: "control",
              reason: EdgeReason.cases.Sampled.make({
                contrast: edge.contrast,
                required: 3,
                edge: hex(edge.first),
                backdrop: hex(edge.second),
                over: by,
              }),
              message: `${at} has an edge of ${shown(edge.contrast)} against what is behind it, read in pixels over ${by === at ? "its own paint" : by} (${hex(edge.first)} on ${hex(edge.second)} where it reads least). A control's edge needs 3:1 so people can find it along all of it (WCAG 1.4.11). ${towardAtStart(edge.second)} its border, or give it a fill that stands apart from every part of what lies behind it.`,
            }),
          ),
        ];
      },
    ),
  );

// What a button that draws no mark is told: why it shows none, then how to make it show one.
const noMark = (
  page: Page,
  button: Element,
  why: string,
  advice: string,
): ReadonlyArray<LocatedObservation> => {
  if (isChecked(page, button, "mark")) return [];
  const at = describe(button);

  return [
    observe(
      button,
      new Edge({
        at,
        pseudo: null,
        wcag,
        part: "mark",
        reason: EdgeReason.cases.NoMark.make({}),
        message: `${at} draws no mark: ${why}, so a button without text shows nothing that names it (WCAG 1.4.11). ${advice}`,
      }),
    ),
  ];
};

/**
 * A button's mark in pixels: the page as it is, with what the button holds and its
 * pseudo-elements hidden, which shows its own fill, and with the whole button hidden. The mark
 * is what changes between the first two, or, where the button draws it itself (`isOwn`), as an
 * icon drawn as its own background image, the button between the first and the last. A mark
 * that changes no pixel where the button shows is no mark, and its border is not one. Its
 * contrast is the one a quarter of its pixels reach: a stroke's smoothed edges read lower than
 * its core.
 */
const sampledMark = (page: Page, button: Element, under: Element, isOwn: boolean): Ask =>
  ask(button, (shoot) =>
    Effect.map(
      Effect.all([
        shoot({}),
        shoot({ hide: { element: button, part: "inside" } }),
        shoot({ hide: { element: button, part: "all" } }),
      ]),
      ([drawn, fill, bare]) => {
        const points = pointsIn(button.getBoundingClientRect());

        const isMarked = ({ first, second }: { readonly first: Rgba; readonly second: Rgba }) =>
          differs(first, second);

        const inside = contrasts(points, drawn, fill).filter(isMarked);

        const read =
          inside.length > 0 || !isOwn ? inside : contrasts(points, drawn, bare).filter(isMarked);

        if (read.length === 0) {
          return isReachable(button, (hit) => reaches(page, button, hit))
            ? noMark(
                page,
                button,
                "hiding what it holds changes no pixel where it shows",
                "Check that its icon loads and paints.",
              )
            : unseen(page, button, "mark", under);
        }

        const mark = [...read].sort((first, second) => second.contrast - first.contrast)[
          Math.floor(read.length / 4)
        ];

        if (mark === undefined || mark.contrast >= 3) return [];
        const at = describe(button);
        const by = under === button ? at : backdropName(under);

        return [
          observe(
            button,
            new Edge({
              at,
              pseudo: null,
              wcag,
              part: "mark",
              reason: EdgeReason.cases.Sampled.make({
                contrast: mark.contrast,
                required: 3,
                edge: hex(mark.first),
                backdrop: hex(mark.second),
                over: by,
              }),
              message: `${at} draws its mark at ${shown(mark.contrast)} against what is behind it, read in pixels over ${by === at ? "its own image" : by} (${hex(mark.first)} on ${hex(mark.second)}, which a quarter of its pixels reach). A button without text is known by its mark, which needs 3:1 (WCAG 1.4.11). ${towardAtStart(mark.second)} the mark.`,
            }),
          ),
        ];
      },
    ),
  );

// A control is told apart by its most contrasting part: a border side, an outline it has at
// rest, a ring of its shadow, its fill, or its mark while shown. A checked box may fill dark
// inside a border the color of the page.
const checkEdge = (page: Page, control: Element): ReadonlyArray<LocatedObservation | Ask> => {
  const element = seen(page, control);

  if (element === control && isNative(control)) return [];
  const computed = style(element);

  // A fill of its own image or gradient, or a border image, whose colors are not in the
  // computed style; or an opacity, filter or blend of its own, which changes how its colors
  // show: pixels show them.
  if (
    computed.backgroundImage !== "none" ||
    computed.borderImageSource !== "none" ||
    Number.parseFloat(computed.opacity) < 1 ||
    computed.filter !== "none" ||
    computed.mixBlendMode !== "normal"
  ) {
    return [sampledEdge(page, element, element)];
  }

  const surface = underlay(page, element) ?? backdrop(page, holderOf(element));

  if (surface instanceof Element) return [sampledEdge(page, element, surface)];

  const borders = ["top", "right", "bottom", "left"].flatMap((side) =>
    Number.parseFloat(computed.getPropertyValue(`border-${side}-width`)) > 0
      ? [
          {
            color: page.rgba(computed.getPropertyValue(`border-${side}-color`)),
            by: "border" as const,
          },
        ]
      : [],
  );

  // An outline at rest draws an edge as a border does.
  const outline =
    ["none", "hidden"].includes(computed.outlineStyle) ||
    Number.parseFloat(computed.outlineWidth) === 0
      ? []
      : [{ color: page.rgba(computed.outlineColor), by: "outline" as const }];

  // A ring a box-shadow draws with its spread, at rest, is an edge as a border is.
  const rings = shadowRings(page, element).map(({ color }) => ({ color, by: "shadow" as const }));

  const { edge, contrast, by } = strongest(
    [
      ...borders,
      ...outline,
      ...rings,
      { color: page.rgba(computed.backgroundColor), by: "fill" },
      ...markColors(page, element).map((color) => ({ color, by: "mark" as const })),
    ],
    surface,
  );

  if (contrast >= 3) return [];
  const at = describe(element);
  const { hairline } = page.options;

  const isHairline =
    hairline !== undefined &&
    element.matches(hairline) &&
    !matchMedia("(forced-colors: active)").matches;

  if (!isHairline) {
    return [
      observe(
        element,
        new Edge({
          at,
          pseudo: null,
          wcag,
          part: "control",
          reason: EdgeReason.cases.LowContrast.make({
            contrast,
            required: 3,
            edge: hex(edge),
            surface: hex(surface),
            by,
          }),
          message: `${at} has an edge of ${shown(contrast)} against what is behind it (${hex(edge)} on ${hex(surface)}). A control's edge needs 3:1 so people can find it (WCAG 1.4.11). ${towardAtStart(surface)} its border, or its fill where it has no border.${hairline === undefined && element.matches("input, textarea, select") ? " A field that rests at a faint edge with a fill of its own is named by the hairline option." : ""}`,
        }),
      ),
    ];
  }

  const filled = over(page.rgba(computed.backgroundColor), surface);
  const fillRatio = ratio(filled, surface);

  return fillRatio < fillContrast
    ? [
        observe(
          element,
          new Edge({
            at,
            pseudo: null,
            wcag,
            part: "control",
            reason: EdgeReason.cases.FaintFill.make({
              edgeContrast: contrast,
              fillContrast: fillRatio,
              required: fillContrast,
              fill: hex(filled),
              surface: hex(surface),
            }),
            message: `${at} has an edge of ${shown(contrast)} and a fill of ${shown(fillRatio)} against what is behind it (${hex(filled)} on ${hex(surface)}). It matches hairline, which lets a field rest at a faint edge only while a fill of its own, at least ${fillContrast}:1, marks it (WCAG 1.4.11). ${towardAtStart(surface)} its fill, or its border to 3:1.`,
          }),
        ),
      ]
    : [];
};

// An element that draws an image: an image element, or a mask or background image.
const drawsImage = (element: Element, pseudo?: string) => {
  const { backgroundImage, maskImage } = style(element, pseudo);

  return (
    (pseudo === undefined && element.matches("img, picture, canvas, video, object, embed")) ||
    backgroundImage !== "none" ||
    (maskImage !== "" && maskImage !== "none")
  );
};

// What draws a button's mark besides SVG shapes: the fills of the boxes inside it and of its
// pseudo-elements, and the color of a string a pseudo-element writes, as an icon font's glyph.
const boxColors = (page: Page, button: Element): ReadonlyArray<Rgba> =>
  [button, ...button.querySelectorAll("*")]
    .filter((part) => !(part instanceof SVGElement))
    .flatMap((part) => [
      ...(part === button ? [] : [{ part, pseudo: undefined }]),
      { part, pseudo: "::before" },
      { part, pseudo: "::after" },
    ])
    .flatMap(({ part, pseudo }) => {
      const computed = style(part, pseudo);

      if (pseudo !== undefined && ["none", "normal"].includes(computed.content)) return [];

      const alpha = alphaOf(part);
      const fill = page.rgba(computed.backgroundColor);

      const text =
        pseudo !== undefined && /^(?:"[^"]|'[^'])/.test(computed.content)
          ? [faded(page.rgba(computed.color), alpha)]
          : [];

      return [...(fill[3] > 0 ? [faded(fill, alpha)] : []), ...text];
    });

// An SVG part that draws as an image: an <image>, a <foreignObject>, or a shape filled or
// stroked by a paint server, a gradient or a pattern, whose colors computed styles do not give.
const drawsSvgImage = (part: SVGElement) => {
  if (["image", "foreignObject"].includes(part.tagName)) return true;
  const { fill, stroke } = style(part);

  return (
    part instanceof SVGGraphicsElement && (fill.startsWith("url(") || stroke.startsWith("url("))
  );
};

// A button without text is known by its mark alone, which shows nothing when nothing paints.
const checkMark = (page: Page, button: Element): ReadonlyArray<LocatedObservation | Ask> => {
  const { width, height } = button.getBoundingClientRect();

  // Text names it, and a button clipped to a pixel is for screen readers alone.
  if ((button.textContent ?? "").trim() !== "" || width <= 1 || height <= 1) return [];

  const image = [button, ...button.querySelectorAll("*")].find((part) =>
    part instanceof SVGElement
      ? drawsSvgImage(part)
      : drawsImage(part) || drawsImage(part, "::before") || drawsImage(part, "::after"),
  );

  if (image !== undefined) {
    return [sampledMark(page, button, image, image === button && drawsImage(button))];
  }

  const marks = [...markColors(page, button), ...boxColors(page, button)];
  const surface = backdrop(page, button);

  if (marks.length === 0) {
    // What it holds paints nothing computed styles give: an empty or degenerate SVG, an element
    // of no size, an icon font's glyph that did not load, or paint they do not read, as an SVG
    // <use> of a symbol. Pixels show whether it draws.
    if (button.children.length > 0) {
      return [sampledMark(page, button, surface instanceof Element ? surface : button, false)];
    }

    // It holds nothing: a swatch is its own mark, its fill, which its edge shows over an image.
    const around = backdrop(page, holderOf(button));

    if (around instanceof Element) return checkEdge(page, button);
    const fill = over(page.rgba(style(button).backgroundColor), around);
    const swatch = ratio(fill, around);

    return swatch >= 3
      ? []
      : noMark(
          page,
          button,
          `it holds nothing, and its fill, its only mark, stands ${shown(swatch)} from what is behind it (${hex(fill)} on ${hex(around)})`,
          `Give it an icon, or, as a swatch whose color names it, a fill 3:1 from what is behind it. Where a person checked a swatch by eye, ${recorded(button, "mark")}.`,
        );
  }

  if (surface instanceof Element) return [sampledMark(page, button, surface, false)];

  const { edge: drawn, contrast } = strongest(
    marks.map((color) => ({ color, by: "mark" as const })),
    surface,
  );

  if (contrast >= 3) return [];
  const at = describe(button);

  return [
    observe(
      button,
      new Edge({
        at,
        pseudo: null,
        wcag,
        part: "mark",
        reason: EdgeReason.cases.LowContrast.make({
          contrast,
          required: 3,
          edge: hex(drawn),
          surface: hex(surface),
          by: "mark",
        }),
        message: `${at} draws its mark at ${shown(contrast)} against what is behind it (${hex(drawn)} on ${hex(surface)}). A button without text is known by its mark, which needs 3:1 (WCAG 1.4.11). ${towardAtStart(surface)} the mark.`,
      }),
    ),
  ];
};

export const edge = Effect.fn("Audit.rule.Edge")(function* () {
  const page = yield* Dom;

  return [
    ...page.elements.filter(isControl).flatMap((control) => checkEdge(page, control)),
    ...page.elements
      .filter((element) => element.matches('button:not([role]), [role="button"]'))
      .flatMap((button) => checkMark(page, button)),
  ];
});
