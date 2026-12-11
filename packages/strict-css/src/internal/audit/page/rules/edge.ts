// WCAG 1.4.11: what identifies a control, and the mark of a button without text, against what
// is behind it.

import type { Unmeasured } from "../../finding.ts";
import type { Page, Rgba } from "../dom.ts";

import * as Effect from "effect/Effect";

import { Edge, EdgeReason } from "../../finding.ts";
import { describe, Dom, faded, hex, over, ratio, shown, style } from "../dom.ts";
import { alphaOf, behind, holderOf, isDashShown, seen, shadowRings } from "../paint.ts";
import { imageMark, unmeasured } from "./unmeasured.ts";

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

// A control is told apart by its most contrasting part: a border side, an outline it has at
// rest, a ring of its shadow, its fill, or its mark while shown. A checked box may fill dark
// inside a border the color of the page.
const checkEdge = (page: Page, control: Element): ReadonlyArray<Edge | Unmeasured> => {
  const element = seen(page, control);

  if (element === control && isNative(control)) return [];
  const computed = style(element);

  // A fill of its own image or gradient: its colors are not in the computed style.
  if (computed.backgroundImage !== "none") return unmeasured(page, element, "edge", element);
  const surface = behind(page, holderOf(element));

  if (surface instanceof Element) return unmeasured(page, element, "edge", surface);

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
        message: `${at} has an edge of ${shown(contrast)} against what is behind it (${hex(edge)} on ${hex(surface)}). A control's edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.${hairline === undefined && element.matches("input, textarea, select") ? " A field that rests at a faint edge with a fill of its own is named by the hairline option." : ""}`,
      }),
    ];
  }

  const filled = over(page.rgba(computed.backgroundColor), surface);
  const fillRatio = ratio(filled, surface);

  return fillRatio < fillContrast
    ? [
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
          message: `${at} has an edge of ${shown(contrast)} and a fill of ${shown(fillRatio)} against what is behind it (${hex(filled)} on ${hex(surface)}). It matches hairline, which lets a field rest at a faint edge only while a fill of its own, at least ${fillContrast}:1, marks it (WCAG 1.4.11). Darken its fill, or its border to 3:1.`,
        }),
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

// A button without text is known by its mark alone, which shows nothing when nothing paints.
const checkMark = (page: Page, button: Element): ReadonlyArray<Edge | Unmeasured> => {
  const { width, height } = button.getBoundingClientRect();

  // Text names it, and a button clipped to a pixel is for screen readers alone.
  if ((button.textContent ?? "").trim() !== "" || width <= 1 || height <= 1) return [];

  const image = [button, ...button.querySelectorAll("*")].find(
    (part) =>
      !(part instanceof SVGElement) &&
      (drawsImage(part) || drawsImage(part, "::before") || drawsImage(part, "::after")),
  );

  if (image !== undefined) {
    // The button's own fill image is its backdrop: what lies on it is the mark.
    return image === button && !drawsImage(button, "::before") && !drawsImage(button, "::after")
      ? unmeasured(page, button, "mark", button)
      : imageMark(page, button, image);
  }

  const marks = [...markColors(page, button), ...boxColors(page, button)];

  // Nothing inside draws: the button is its own mark, as a swatch is, and its edge shows it.
  if (marks.length === 0 && button.querySelector("svg") === null) return checkEdge(page, button);
  const surface = behind(page, button);

  if (surface instanceof Element) return unmeasured(page, button, "mark", surface);

  const { edge: drawn, contrast } = strongest(
    marks.map((color) => ({ color, by: "mark" as const })),
    surface,
  );

  if (contrast >= 3) return [];
  const at = describe(button);

  return [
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
      message: `${at} draws its mark at ${shown(contrast)} against what is behind it (${hex(drawn)} on ${hex(surface)}). A button without text is known by its mark, which needs 3:1 (WCAG 1.4.11). Darken the mark.`,
    }),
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
