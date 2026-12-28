// What the page shows, read in pixels where computed styles cannot give a color: an edge, a mark,
// a focus ring or text over an image, a gradient or a translucent layer, and what focus changes
// where it draws neither an outline nor a ring. The rules of the still phase ask; this phase,
// after it, answers. It waits on the host's screenshots, so it holds the page as the still phase
// does (transitions off, focus events kept from the app) on the ordinary runtime.
//
// The host gives the page a screenshot of a rectangle of its viewport, in CSS px, as a PNG in
// base64: Playwright through `page.screenshot({ clip })`, called back from the page; Vitest
// through its `page.screenshot` of a box laid over that rectangle. The page decodes it with
// `createImageBitmap` and reads it through a canvas.

import type { Box as Rect } from "../protocol.ts";
import type { LocatedObservation, Rgba } from "./dom.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../error.ts";
import { doc, nextFrame, over, ratio, rectOf, selectorOf, subjectOf, unshadowed } from "./dom.ts";
import * as Still from "./still.ts";

/** A rectangle of the viewport, in CSS px. */
export type { Rect };

/** What a host gives the page: a PNG of a rectangle of the viewport, in base64. */
export type Capture = (rect: Rect) => Promise<string>;

/** A screenshot of the viewport. */
export interface Image {
  /** The color at a point of the viewport in CSS px, or `undefined` outside the image. */
  readonly at: (x: number, y: number) => Rgba | undefined;
  /**
   * The colors of every pixel of the image in the CSS px centred on a point: one at CSS scale,
   * four or more where the host took the image at a device scale. Empty outside the image.
   */
  readonly each: (x: number, y: number) => ReadonlyArray<Rgba>;
}

export class Pixels extends Context.Service<
  Pixels,
  {
    readonly host: string;
    /** The viewport as it shows now. */
    readonly shoot: Effect.Effect<Image, AuditError>;
  }
>()("@kutur-kit/strict-css/Audit/page/Pixels") {}

const failed = (host: string, cause: unknown) =>
  new AuditError({
    reason: AuditErrorReason.cases.PixelsFailed.make({
      host,
      issue: cause instanceof Error ? cause.message : String(cause),
    }),
  });

// The viewport less its scrollbars, in whole CSS px.
const viewport = (): Rect => {
  const width = visualViewport?.width ?? doc().documentElement.clientWidth;
  const height = visualViewport?.height ?? doc().documentElement.clientHeight;

  return { x: 0, y: 0, width: Math.floor(width), height: Math.floor(height) };
};

// A PNG in base64 as colors by point. The image may be larger than the rectangle in CSS px,
// where the host could not take it at CSS scale: each point reads the pixel under it.
export const decode = async (base64: string, rect: Rect): Promise<Image> => {
  const bytes = Uint8Array.from(atob(base64), (character) => character.codePointAt(0) ?? 0);

  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });

  const { width, height } = bitmap;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (context === null) throw new Error("the page cannot make a 2D canvas to read them through");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);
  const scaleX = width / rect.width;
  const scaleY = height / rect.height;

  if (width === 0 || height === 0 || !(scaleX >= 1 && scaleY >= 1)) {
    throw new Error(
      `the screenshot of ${rect.width}×${rect.height} CSS px measures ${width}×${height}`,
    );
  }

  const pixel = (column: number, row: number): Rgba | undefined => {
    if (column < 0 || row < 0 || column >= width || row >= height) return undefined;
    const index = (row * width + column) * 4;

    return [
      (data[index] ?? 0) / 255,
      (data[index + 1] ?? 0) / 255,
      (data[index + 2] ?? 0) / 255,
      1,
    ];
  };

  return {
    at: (x, y) => pixel(Math.floor((x - rect.x) * scaleX), Math.floor((y - rect.y) * scaleY)),
    each: (x, y) => {
      const found: Array<Rgba> = [];
      const firstRow = Math.floor((y - 0.5 - rect.y) * scaleY);
      const lastRow = Math.ceil((y + 0.5 - rect.y) * scaleY);
      const firstColumn = Math.floor((x - 0.5 - rect.x) * scaleX);
      const lastColumn = Math.ceil((x + 0.5 - rect.x) * scaleX);

      for (let row = Math.max(0, firstRow); row < Math.min(height, lastRow); row += 1) {
        for (
          let column = Math.max(0, firstColumn);
          column < Math.min(width, lastColumn);
          column += 1
        ) {
          const color = pixel(column, row);

          if (color !== undefined) found.push(color);
        }
      }

      return found;
    },
  };
};

/** The page's pixels through a host's screenshots. */
export const make = (host: string, capture: Capture): Pixels["Service"] => ({
  host,
  shoot: Effect.suspend(() => {
    const rect = viewport();

    return Effect.tryPromise({
      try: async () => decode(await capture(rect), rect),
      catch: (cause) => failed(host, cause),
    });
  }),
});

/** What hides part of an element for a screenshot. */
export type Part =
  // The element and all it draws: what is behind it shows.
  | "all"
  // What it holds and its pseudo-elements: its own box, fill and border show.
  | "inside"
  // Its text, and the text of what it holds that takes its color.
  | "text"
  // Its text's color alone: a text-shadow, as a halo, still shows.
  | "ink"
  // Its outline, and its shadow back to the one it draws at rest (`Hide.shadow`): what focus
  // drew around its box, a halo with the outline, is gone, and its box, its shadow at rest and
  // what lies under them show.
  | "outline";

/** A part of an element hidden for a screenshot. */
export interface Hide {
  readonly element: Element;
  readonly part: Part;
  /** For `outline`: the element's box-shadow at rest, which shows in its place. */
  readonly shadow?: string;
}

/** One screenshot of a question: the page with a part hidden, or an element focused. */
export interface Shot {
  readonly hide?: Hide;
  /** `heard`: the app hears the focus event and renders it, two frames, before the shot. */
  readonly focus?: { readonly element: HTMLElement | SVGElement; readonly heard: boolean };
  /** Reads the page as the shot has it, before the screenshot, for the judge. */
  readonly read?: () => void;
}

/** A screenshot of the page as a shot sets it, which `answer` gives a question. */
export type Shoot = (shot: Shot) => Effect.Effect<Image, AuditError>;

// A question a rule of the still phase leaves for pixels: the element scrolled into view, and
// what it finds in the screenshots it takes, judged with the page put back as it was.
export class Ask {
  readonly element: Element;
  readonly answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<LocatedObservation>, AuditError>;

  constructor(
    element: Element,
    answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<LocatedObservation>, AuditError>,
  ) {
    this.element = element;
    this.answer = answer;
  }
}

// A question: `answer` takes its screenshots with `shoot`, in turn, as `Effect.all` of a list
// keeps them typed one an image, and judges them.
export const ask = (
  element: Element,
  answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<LocatedObservation>, AuditError>,
  owner: Element = element,
): Ask => {
  // Focus can scroll a different box into view. Capture its owner before the app hears focus.
  const subject = subjectOf(owner);

  return new Ask(element, (shoot) =>
    Effect.map(answer(shoot), (observations) =>
      observations.map(({ finding }) => ({ element: owner, subject, finding })),
    ),
  );
};

export const isAsk = (found: unknown): found is Ask => found instanceof Ask;

// A Web Animation holds a part hidden without touching the DOM, so no observer of the app runs,
// and an author's declaration that is not `!important` cannot show it again. It is finite and
// fills forwards: a Playwright screenshot with `animations: "disabled"` finishes a finite
// animation, which keeps its last frame, and cancels an infinite one.
const held = (target: Element, keyframe: Keyframe, pseudoElement?: string): Animation => {
  const timing: KeyframeAnimationOptions = { duration: 1e9, fill: "both" };

  const animation = target.animate(
    [keyframe, keyframe],
    pseudoElement === undefined ? timing : { ...timing, pseudoElement },
  );

  animation.pause();

  return animation;
};

const hidden = { opacity: "0" };

/** What holds a part hidden, and puts it back when cancelled. */
interface Held {
  readonly cancel: () => void;
}

// -webkit-text-fill-color paints a text's glyphs over its color, and Chromium does not animate
// it: a sheet adopted by the element's document or shadow root holds it transparent, by a
// selector that finds the element, for as long as the part is hidden. An adopted sheet touches
// no node of the DOM either, and its `!important` wins over the author's.
const fillHeld = (element: Element): ReadonlyArray<Held> => {
  const computed = getComputedStyle(element);
  const fill = computed.getPropertyValue("-webkit-text-fill-color");

  if (fill === "" || fill === computed.color) return [];
  const root = element.getRootNode();
  const holder = root instanceof ShadowRoot ? root : document;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`${selectorOf(element)} { -webkit-text-fill-color: transparent !important }`);
  holder.adoptedStyleSheets = [...holder.adoptedStyleSheets, sheet];

  return [
    {
      cancel: () => {
        holder.adoptedStyleSheets = holder.adoptedStyleSheets.filter((each) => each !== sheet);
      },
    },
  ];
};

// An outline is held away by its style, not its color: forced colors replace an outline's color,
// a transparent one too, and leave its style as it is.
const hide = ({ element, part, shadow }: Hide): ReadonlyArray<Held> => {
  switch (part) {
    case "all":
      return [held(element, hidden)];
    case "inside":
      return [
        ...[...element.children].map((child) => held(child, hidden)),
        ...["::before", "::after"].map((pseudo) => held(element, hidden, pseudo)),
      ];
    case "text":
      return [
        held(element, {
          color: "transparent",
          textShadow: "none",
          textDecorationColor: "transparent",
        }),
        ...fillHeld(element),
      ];
    case "ink":
      return [
        held(element, { color: "transparent", textDecorationColor: "transparent" }),
        ...fillHeld(element),
      ];
    case "outline":
      return [
        held(
          element,
          shadow === undefined
            ? { outlineStyle: "none" }
            : { outlineStyle: "none", boxShadow: shadow },
        ),
      ];
  }
};

const blur = (): void => {
  const { activeElement } = doc();

  if (activeElement instanceof HTMLElement || activeElement instanceof SVGElement) {
    activeElement.blur();
  }
};

const twoFrames = Effect.andThen(nextFrame, nextFrame);

// One screenshot with the page as a shot asks for it, put back after.
const shoot = (
  pixels: Pixels["Service"],
  shot: Shot,
  hear: (on: boolean) => void,
): Effect.Effect<Image, AuditError> => {
  const heard = shot.focus?.heard === true;

  const set = Effect.sync(() => {
    blur();
    const animations = shot.hide === undefined ? [] : hide(shot.hide);

    if (heard) hear(true);
    shot.focus?.element.focus({ preventScroll: true, focusVisible: true });

    return animations;
  }).pipe(
    Effect.tap(heard ? twoFrames : Effect.void),
    Effect.tap(nextFrame),
    Effect.tap(
      Effect.sync(() => {
        shot.read?.();
      }),
    ),
  );

  const putBack = (animations: ReadonlyArray<Held>) =>
    Effect.sync(() => {
      for (const animation of animations) animation.cancel();
      blur();
    }).pipe(
      Effect.andThen(
        heard
          ? Effect.andThen(
              twoFrames,
              Effect.sync(() => {
                hear(false);
              }),
            )
          : Effect.void,
      ),
    );

  return Effect.acquireUseRelease(set, () => pixels.shoot, putBack);
};

/** The findings of each question, in order, each answered in its screenshots. */
export const answer = Effect.fn("Audit.pixels")(function* (asks: ReadonlyArray<Ask>) {
  if (asks.length === 0) return [];
  const pixels = yield* Pixels;

  const found = yield* Effect.scoped(
    Effect.gen(function* () {
      const { hear } = yield* Still.hold;
      const found: Array<ReadonlyArray<LocatedObservation>> = [];

      // Centred, so what an element draws past its box, an outline, a shadow or a halo, lies
      // in the viewport with it: scrolled in to the nearest edge, a field far down the page
      // would leave its ring's outer side outside the screenshot.
      for (const question of asks) {
        unshadowed(question.element).scrollIntoView({
          block: "center",
          inline: "center",
          behavior: "instant",
        });

        found.push(yield* question.answer((shot) => shoot(pixels, shot, hear)));
      }

      return found;
    }),
  );

  // The page drawn as it was put back, before the run answers. Chromium draws the first frame
  // after the scroll back without what it had to paint again while that was out of view, such as
  // a card's shadow, and the frame after it whole: a screenshot a host takes straight after the
  // run, as an artifacts layer's of the page, would hold the first. The first callback runs
  // before that frame is drawn and the second after it.
  yield* twoFrames;

  return found;
});

/** A box as its four edges, in CSS px of the viewport. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The centres of the CSS px a box covers, as `[x, y]`. */
export const pointsIn = (box: Box): ReadonlyArray<readonly [number, number]> => {
  const points: Array<readonly [number, number]> = [];

  for (let y = Math.floor(box.top); y < Math.ceil(box.bottom); y += 1) {
    for (let x = Math.floor(box.left); x < Math.ceil(box.right); x += 1) {
      points.push([x + 0.5, y + 0.5]);
    }
  }

  return points;
};

/** Whether two pixels differ by more than the noise of one step in a channel. */
export const differs = (first: Rgba, second: Rgba): boolean =>
  Math.abs(first[0] - second[0]) > 2 / 255 ||
  Math.abs(first[1] - second[1]) > 2 / 255 ||
  Math.abs(first[2] - second[2]) > 2 / 255;

export interface InkRead {
  readonly contrast: number;
  readonly ink: Rgba;
  readonly backdrop: Rgba;
}

/**
 * The glyphs of an element's text, where the two screenshots differ, against what lies behind
 * each: `ink` over it at its least, or, where the ink is unknown (`undefined`), the drawn pixel
 * at its most.
 */
export const glyphsOf = (
  box: Box,
  drawn: Image,
  bare: Image,
  ink: Rgba | undefined,
  probe?: Image,
): InkRead | undefined => {
  let read: InkRead | undefined;

  for (const [x, y] of pointsIn(box)) {
    const first = drawn.at(x, y);
    const second = bare.at(x, y);

    if (!first || !second) continue;
    const alternate = probe?.at(x, y);

    if (!differs(first, second) && (!alternate || !differs(alternate, second))) continue;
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

/** The viewport less its scrollbars, as a box in CSS px. */
export const viewportBox = (): Box => ({
  left: 0,
  top: 0,
  right: doc().documentElement.clientWidth,
  bottom: doc().documentElement.clientHeight,
});

/** The part two boxes share, which may be empty. */
export const meet = (first: Box, second: Box): Box => ({
  left: Math.max(first.left, second.left),
  top: Math.max(first.top, second.top),
  right: Math.min(first.right, second.right),
  bottom: Math.min(first.bottom, second.bottom),
});

/** A box grown on every side by `by` CSS px, or shrunk where it is negative. */
export const grown = (box: Box, by: number): Box => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});

/** The radii of a box's four corners, each `[horizontal, vertical]` in CSS px. */
export interface Corners {
  readonly topLeft: readonly [number, number];
  readonly topRight: readonly [number, number];
  readonly bottomRight: readonly [number, number];
  readonly bottomLeft: readonly [number, number];
}

type Radii = readonly [number, number];

const eachCorner = (radii: Corners, by: (corner: Radii) => Radii): Corners => ({
  topLeft: by(radii.topLeft),
  topRight: by(radii.topRight),
  bottomRight: by(radii.bottomRight),
  bottomLeft: by(radii.bottomLeft),
});

// The radii of an element's corners as the engine draws them: each corner's two axes, a
// percentage of the width on the horizontal axis and of the height on the vertical, all scaled
// down together where two on one side would overlap (CSS Backgrounds 3, 5.5).
export const cornersOf = (element: Element, width: number, height: number): Corners => {
  const computed = getComputedStyle(element);

  const length = (value: string, of: number) =>
    Math.max(0, (Number.parseFloat(value) || 0) * (value.endsWith("%") ? of / 100 : 1));

  const radiiOf = (radius: string): Radii => {
    const [first = "0", second = first] = radius.split(" ");

    return [length(first, width), length(second, height)];
  };

  const raw: Corners = {
    topLeft: radiiOf(computed.borderTopLeftRadius),
    topRight: radiiOf(computed.borderTopRightRadius),
    bottomRight: radiiOf(computed.borderBottomRightRadius),
    bottomLeft: radiiOf(computed.borderBottomLeftRadius),
  };

  const fits = (side: number, first: number, second: number) =>
    first + second > side ? side / (first + second) : 1;

  const scale = Math.min(
    fits(width, raw.topLeft[0], raw.topRight[0]),
    fits(width, raw.bottomLeft[0], raw.bottomRight[0]),
    fits(height, raw.topLeft[1], raw.bottomLeft[1]),
    fits(height, raw.topRight[1], raw.bottomRight[1]),
  );

  return eachCorner(raw, ([x, y]) => [x * scale, y * scale]);
};

// Whether a point lies inside a box with rounded corners: inside its rectangle, and inside the
// ellipse of a corner where the corner cuts the rectangle.
export const isInsideRounded = (box: Box, radii: Corners, x: number, y: number): boolean => {
  if (x <= box.left || x >= box.right || y <= box.top || y >= box.bottom) return false;

  const outside = ([rx, ry]: Radii, dx: number, dy: number) =>
    rx > 0 && ry > 0 && dx > 0 && dy > 0 && (dx / rx) ** 2 + (dy / ry) ** 2 > 1;

  return !(
    outside(radii.topLeft, box.left + radii.topLeft[0] - x, box.top + radii.topLeft[1] - y) ||
    outside(radii.topRight, x - (box.right - radii.topRight[0]), box.top + radii.topRight[1] - y) ||
    outside(
      radii.bottomRight,
      x - (box.right - radii.bottomRight[0]),
      y - (box.bottom - radii.bottomRight[1]),
    ) ||
    outside(
      radii.bottomLeft,
      box.left + radii.bottomLeft[0] - x,
      y - (box.bottom - radii.bottomLeft[1]),
    )
  );
};

// A box's corners grown by `by` CSS px, as an outline or a shadow's spread draws them outside
// it: a rounded corner grows by `by`, a square one stays square. Negative shrinks them.
export const grownCorners = (radii: Corners, by: number): Corners =>
  eachCorner(radii, ([x, y]) => [x > 0 ? Math.max(0, x + by) : 0, y > 0 ? Math.max(0, y + by) : 0]);

/** A point of the viewport in CSS px, as `[x, y]`. */
export type Point = readonly [number, number];

// Points along a rounded box's outline, one ring a depth: `depth` CSS px inside its border box
// (outside where negative), at the centres of the CSS px there, its corners' elliptic arcs
// included. Every ring has as many points as the one at depth 0 has, a CSS px of length apart,
// and the point at an index of each lies on one normal to the outline, so a point's rings read
// the same place of the edge from outside to inside. A square corner stays square outside the
// box, as an outline or a shadow's spread draws it; a rounded one grows by the depth. A ring
// the box is too small for has no points (`undefined` at each index).
export const outline = (
  box: Box,
  corners: Corners,
  depths: ReadonlyArray<number>,
): ReadonlyArray<ReadonlyArray<Point | undefined>> => {
  const left = Math.round(box.left) + 0.5;
  const top = Math.round(box.top) + 0.5;
  const right = Math.round(box.right) - 0.5;
  const bottom = Math.round(box.bottom) - 0.5;

  const at = (radius: number, depth: number) => (radius > 0 ? Math.max(0, radius - depth) : 0);

  // Each corner's radii at a depth, no larger than half the ring's side.
  const radiiAt = (depth: number) => {
    const half = [(right - left - 2 * depth) / 2, (bottom - top - 2 * depth) / 2] as const;

    return eachCorner(corners, ([x, y]) => [
      Math.min(at(x, depth), Math.max(0, half[0])),
      Math.min(at(y, depth), Math.max(0, half[1])),
    ]);
  };

  const base = radiiAt(0);
  const count = (length: number) => Math.max(1, Math.ceil(length));

  const sides = {
    top: count(right - base.topRight[0] - (left + base.topLeft[0])),
    right: count(bottom - base.bottomRight[1] - (top + base.topRight[1])),
    bottom: count(right - base.bottomRight[0] - (left + base.bottomLeft[0])),
    left: count(bottom - base.bottomLeft[1] - (top + base.topLeft[1])),
  };

  const arcs = eachCorner(base, ([x, y]) => {
    const steps = Math.ceil((Math.PI / 2) * Math.max(x, y));

    return [steps, steps];
  });

  return depths.map((depth) => {
    const l = left + depth;
    const t = top + depth;
    const r = right - depth;
    const b = bottom - depth;
    const radii = radiiAt(depth);
    const points: Array<Point | undefined> = [];
    const isEmpty = r < l || b < t;

    const side = (steps: number, from: Point, to: Point) => {
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;

        points.push(
          isEmpty
            ? undefined
            : [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
        );
      }
    };

    side(sides.top, [l + radii.topLeft[0], t], [r - radii.topRight[0], t]);
    side(sides.right, [r, t + radii.topRight[1]], [r, b - radii.bottomRight[1]]);
    side(sides.bottom, [l + radii.bottomLeft[0], b], [r - radii.bottomRight[0], b]);
    side(sides.left, [l, t + radii.topLeft[1]], [l, b - radii.bottomLeft[1]]);

    // Each corner from the end of one side to the start of the next, its centre inside it.
    const arc = (steps: number, [rx, ry]: Radii, place: (dx: number, dy: number) => Point) => {
      for (let step = 1; step < steps; step += 1) {
        const angle = ((Math.PI / 2) * step) / steps;

        points.push(
          isEmpty ? undefined : place(rx * (1 - Math.cos(angle)), ry * (1 - Math.sin(angle))),
        );
      }
    };

    arc(arcs.topLeft[0], radii.topLeft, (dx, dy) => [l + dx, t + dy]);
    arc(arcs.topRight[0], radii.topRight, (dx, dy) => [r - dx, t + dy]);
    arc(arcs.bottomRight[0], radii.bottomRight, (dx, dy) => [r - dx, b - dy]);
    arc(arcs.bottomLeft[0], radii.bottomLeft, (dx, dy) => [l + dx, b - dy]);

    return points;
  });
};

// How far an elliptic corner of radii `[rx, ry]` cuts into a row `depth` CSS px in from the edge
// it rounds.
const cut = ([rx, ry]: Radii, depth: number) =>
  rx <= 0 || ry <= 0 || depth >= ry ? 0 : rx * (1 - Math.sqrt(1 - ((ry - depth) / ry) ** 2));

// The area of a box with rounded corners that lies inside `clip`, in CSS px², summed over rows a
// quarter of a CSS px tall.
const roundedArea = (box: Box, radii: Corners, clip: Box): number => {
  const top = Math.max(box.top, clip.top);
  const bottom = Math.min(box.bottom, clip.bottom);
  let area = 0;

  for (let from = top; from < bottom; from += 0.25) {
    const height = Math.min(0.25, bottom - from);
    const y = from + height / 2;
    const down = y - box.top;
    const up = box.bottom - y;
    const left = box.left + Math.max(cut(radii.topLeft, down), cut(radii.bottomLeft, up));
    const right = box.right - Math.max(cut(radii.topRight, down), cut(radii.bottomRight, up));
    area += Math.max(0, Math.min(right, clip.right) - Math.max(left, clip.left)) * height;
  }

  return area;
};

// The area of a perimeter of a box `thickness` CSS px thick, inside it and following its four
// corners, of the part that lies in `clip`: WCAG 2.4.13's measure of the least area a focus
// indicator covers, where the screenshot shows it.
export const perimeterArea = (box: Box, radii: Corners, thickness: number, clip: Box): number => {
  const inner = grown(box, -thickness);

  const innerRadii = eachCorner(radii, ([x, y]) => [
    Math.max(0, x - thickness),
    Math.max(0, y - thickness),
  ]);

  return Math.round(
    roundedArea(box, radii, clip) -
      (inner.right > inner.left && inner.bottom > inner.top
        ? roundedArea(inner, innerRadii, clip)
        : 0),
  );
};

// Whether people may see the element where it lies once scrolled into view: at one of 9 points
// across the part of its box in the viewport, the page hits it, what holds it in its place, or
// its label. Where none does, another box covers it or a box clipping its overflow hides it.
export const isReachable = (
  element: Element,
  reaches: (hit: Element | null) => boolean,
): boolean => {
  const shown = meet(rectOf(element), viewportBox());

  if (shown.right <= shown.left || shown.bottom <= shown.top) return false;
  const fractions = [1 / 6, 1 / 2, 5 / 6];

  return fractions.some((x) =>
    fractions.some((y) =>
      reaches(
        doc().elementFromPoint(
          shown.left + (shown.right - shown.left) * x,
          shown.top + (shown.bottom - shown.top) * y,
        ),
      ),
    ),
  );
};

/** What two screenshots show at a point, and their contrast. */
export interface Read {
  readonly contrast: number;
  readonly first: Rgba;
  readonly second: Rgba;
}

// The contrast of two screenshots at a point both show: of the image's pixels in that CSS px,
// the pair that stands furthest apart, so an image taken at a device scale reads the pixel a
// line off the pixel grid covers whole, not one it smooths.
export const readAt = (first: Image, second: Image, [x, y]: Point): Read | undefined => {
  const ones = first.each(x, y);
  const twos = second.each(x, y);
  let read: Read | undefined;

  for (const [index, one] of ones.entries()) {
    const two = twos[index];

    if (two === undefined) continue;
    const contrast = ratio(one, two);

    if (read === undefined || contrast > read.contrast)
      read = { contrast, first: one, second: two };
  }

  return read;
};

/** The contrast of two screenshots at each point both show. */
export const contrasts = (
  points: ReadonlyArray<Point>,
  first: Image,
  second: Image,
): ReadonlyArray<Read> => points.flatMap((point) => readAt(first, second, point) ?? []);
