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

import type { Finding } from "../finding.ts";
import type { Rgba } from "./dom.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../error.ts";
import { nextFrame, ratio } from "./dom.ts";
import * as Still from "./still.ts";

/** A rectangle of the viewport, in CSS px. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** What a host gives the page: a PNG of a rectangle of the viewport, in base64. */
export type Capture = (rect: Rect) => Promise<string>;

/** A screenshot of the viewport. */
export interface Image {
  /** The color at a point of the viewport in CSS px, or `undefined` outside the image. */
  readonly at: (x: number, y: number) => Rgba | undefined;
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
  const width = visualViewport?.width ?? document.documentElement.clientWidth;
  const height = visualViewport?.height ?? document.documentElement.clientHeight;

  return { x: 0, y: 0, width: Math.floor(width), height: Math.floor(height) };
};

// A PNG in base64 as colors by point. The image may be larger than the rectangle in CSS px,
// where the host could not take it at CSS scale: each point reads the pixel under it.
const decode = async (base64: string, rect: Rect): Promise<Image> => {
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

  return {
    at: (x, y) => {
      const column = Math.floor((x - rect.x) * scaleX);
      const row = Math.floor((y - rect.y) * scaleY);

      if (column < 0 || row < 0 || column >= width || row >= height) return undefined;
      const index = (row * width + column) * 4;

      return [
        (data[index] ?? 0) / 255,
        (data[index + 1] ?? 0) / 255,
        (data[index + 2] ?? 0) / 255,
        1,
      ];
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

/**
 * A question a rule of the still phase leaves for pixels: the element scrolled into view, and
 * what it finds in the screenshots it takes, judged with the page put back as it was.
 */
export class Ask {
  readonly element: Element;
  readonly answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<Finding>, AuditError>;

  constructor(
    element: Element,
    answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<Finding>, AuditError>,
  ) {
    this.element = element;
    this.answer = answer;
  }
}

/**
 * A question: `answer` takes its screenshots with `shoot`, in turn, as `Effect.all` of a list
 * keeps them typed one an image, and judges them.
 */
export const ask = (
  element: Element,
  answer: (shoot: Shoot) => Effect.Effect<ReadonlyArray<Finding>, AuditError>,
): Ask => new Ask(element, answer);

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

// An outline is held away by its style, not its color: forced colors replace an outline's color,
// a transparent one too, and leave its style as it is.
const hide = ({ element, part, shadow }: Hide): ReadonlyArray<Animation> => {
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
      ];
    case "ink":
      return [held(element, { color: "transparent", textDecorationColor: "transparent" })];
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
  const { activeElement } = document;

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

  const putBack = (animations: ReadonlyArray<Animation>) =>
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

  return yield* Effect.scoped(
    Effect.gen(function* () {
      const { hear } = yield* Still.hold;
      const found: Array<ReadonlyArray<Finding>> = [];

      // Centred, so what an element draws past its box, an outline, a shadow or a halo, lies
      // in the viewport with it: scrolled in to the nearest edge, a field far down the page
      // would leave its ring's outer side outside the screenshot.
      for (const question of asks) {
        question.element.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: "instant",
        });

        found.push(yield* question.answer((shot) => shoot(pixels, shot, hear)));
      }

      return found;
    }),
  );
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

/**
 * The centres of the CSS px along a rounded box's outline, `depth` px inside it (outside where
 * negative), the corners' arcs included, one point a CSS px of length.
 */
export const outline = (
  box: Box,
  radius: number,
  depth: number,
): ReadonlyArray<readonly [number, number]> => {
  const left = Math.round(box.left) + depth + 0.5;
  const top = Math.round(box.top) + depth + 0.5;
  const right = Math.round(box.right) - depth - 0.5;
  const bottom = Math.round(box.bottom) - depth - 0.5;

  if (right < left || bottom < top) return [];
  const round = Math.max(0, Math.min(radius - depth, (right - left) / 2, (bottom - top) / 2));
  const points: Array<readonly [number, number]> = [];

  for (let x = left + round; x <= right - round; x += 1) points.push([x, top], [x, bottom]);

  for (let y = top + round; y <= bottom - round; y += 1) points.push([left, y], [right, y]);

  const steps = Math.ceil((Math.PI / 2) * round);

  for (let step = 1; step < steps; step += 1) {
    const angle = ((Math.PI / 2) * step) / steps;
    const dx = round * (1 - Math.cos(angle));
    const dy = round * (1 - Math.sin(angle));

    points.push(
      [left + dx, top + dy],
      [right - dx, top + dy],
      [left + dx, bottom - dy],
      [right - dx, bottom - dy],
    );
  }

  return points;
};

/** The viewport less its scrollbars, as a box in CSS px. */
export const viewportBox = (): Box => ({
  left: 0,
  top: 0,
  right: document.documentElement.clientWidth,
  bottom: document.documentElement.clientHeight,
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

/**
 * The radii of an element's corners as the engine draws them: each corner's two axes, a
 * percentage of the width on the horizontal axis and of the height on the vertical, all scaled
 * down together where two on one side would overlap (CSS Backgrounds 3, 5.5).
 */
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

/**
 * The area of a perimeter of a box `thickness` CSS px thick, inside it and following its four
 * corners, of the part that lies in `clip`: WCAG 2.4.13's measure of the least area a focus
 * indicator covers, where the screenshot shows it.
 */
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

/**
 * Whether people may see the element where it lies once scrolled into view: at one of 9 points
 * across the part of its box in the viewport, the page hits it, what holds it in its place, or
 * its label. Where none does, another box covers it or a box clipping its overflow hides it.
 */
export const isReachable = (
  element: Element,
  reaches: (hit: Element | null) => boolean,
): boolean => {
  const shown = meet(element.getBoundingClientRect(), viewportBox());

  if (shown.right <= shown.left || shown.bottom <= shown.top) return false;
  const fractions = [1 / 6, 1 / 2, 5 / 6];

  return fractions.some((x) =>
    fractions.some((y) =>
      reaches(
        document.elementFromPoint(
          shown.left + (shown.right - shown.left) * x,
          shown.top + (shown.bottom - shown.top) * y,
        ),
      ),
    ),
  );
};

/** The contrast of two screenshots at each point both show, with the point. */
export const contrasts = (
  points: ReadonlyArray<readonly [number, number]>,
  first: Image,
  second: Image,
): ReadonlyArray<{ readonly contrast: number; readonly first: Rgba; readonly second: Rgba }> =>
  points.flatMap(([x, y]) => {
    const one = first.at(x, y);
    const two = second.at(x, y);

    return one === undefined || two === undefined
      ? []
      : [{ contrast: ratio(one, two), first: one, second: two }];
  });
