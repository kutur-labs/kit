// WCAG 2.4.7, 1.4.11, 2.4.11, and at the strict level 2.4.13's 2px: what focusing an element
// repaints in it, its ancestors, its descendants, its labels or its active descendant. A change
// computed styles cannot judge, with neither an outline nor a ring, or a ring over an image, a
// gradient or a translucent layer, is read in pixels before and after focus.

import type { Unmeasured } from "../../finding.ts";
import type { Page, Rgba } from "../dom.ts";
import type { Pseudo } from "../paint.ts";
import type { Ask, Box, Image } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../../error.ts";
import { Focus, FocusReason } from "../../finding.ts";
import {
  ancestry,
  backdropName,
  describe,
  Dom,
  faded,
  hex,
  nextFrame,
  over,
  ratio,
  shown,
  style,
  towardAtStart,
} from "../dom.ts";
import {
  alphaOf,
  backdrop,
  boxOf,
  holderOf,
  paintOf,
  pseudos,
  reaches,
  ringOf,
  seen,
  shadowOf,
  shadowRings,
} from "../paint.ts";
import {
  ask,
  cornersOf,
  differs,
  isReachable,
  perimeterArea,
  pointsIn,
  viewportBox,
} from "../pixels.ts";
import { blur } from "../still.ts";
import { unseen } from "./unmeasured.ts";

type Found = Focus | Unmeasured | Ask;

type Focusable = HTMLElement | SVGElement;

const widgetRoles = new Set(
  "button link checkbox radio switch tab option menuitem menuitemcheckbox menuitemradio slider spinbutton gridcell treeitem combobox textbox searchbox".split(
    " ",
  ),
);

/** Natively focusable elements, and others a script focuses as widgets, such as roving items. */
export const isFocusTarget = (element: Element): element is Focusable =>
  (element instanceof HTMLElement || element instanceof SVGElement) &&
  (element.matches(
    'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"])',
  ) ||
    (element.hasAttribute("tabindex") &&
      (element.tabIndex >= 0 || widgetRoles.has(element.getAttribute("role") ?? ""))));

// Whether an element shows no box of its own: a pixel or less, or clipped away, as a visually
// hidden input is.
const isBoxless = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();

  return width <= 1 || height <= 1 || style(element).clipPath !== "none";
};

// What an element that shows no box of its own may draw its ring on: the nearest box around it
// that shows, and all it holds. A custom checkbox draws its ring on the box beside its visually
// hidden input, after it (`:focus-visible + .box`) or before it (`.field:has(:focus-visible)
// .box`). A shown element draws its own ring, and reading every sibling of each item of a long
// list would cost a run its time.
const around = (element: Element): ReadonlyArray<Element> => {
  if (!isBoxless(element)) return [];

  const holder = ancestry(element)
    .slice(1)
    .find((ancestor) => !isBoxless(ancestor));

  return holder === undefined ? [] : [holder, ...holder.querySelectorAll("*")];
};

// What focusing an element may repaint: its ancestors, what it holds, the box around it and all
// that box holds where it shows no box of its own, its labels with what they hold, and its
// active descendant.
const familyOf = (element: Element) => {
  const id = element.getAttribute("aria-activedescendant");
  const activeDescendant = id === null ? null : document.getElementById(id);
  const labels = element instanceof HTMLInputElement ? [...(element.labels ?? [])] : [];

  return [
    ...new Set([
      ...ancestry(element),
      ...element.querySelectorAll("*"),
      ...around(element),
      ...labels.flatMap((label) => [label, ...label.querySelectorAll("*")]),
      ...(activeDescendant === null ? [] : [activeDescendant]),
    ]),
  ];
};

// The boxes that clip what a member draws outside its border box, nearest first: an ancestor
// whose overflow is not visible, or that contains its paint, where it is or holds the member's
// containing block. A box positioned absolutely escapes the overflow of a static ancestor.
const clippersOf = (member: Element): ReadonlyArray<Element> => {
  const found: Array<Element> = [];
  let position = style(member).position;

  for (const ancestor of ancestry(member).slice(1)) {
    const computed = style(ancestor);
    const { overflowX, overflowY, contain, clipPath, transform } = computed;

    const isContaining =
      position === "fixed"
        ? transform !== "none"
        : position !== "absolute" || computed.position !== "static" || transform !== "none";

    if (!isContaining) continue;

    if (
      overflowX !== "visible" ||
      overflowY !== "visible" ||
      /\b(?:paint|strict|content)\b/.test(contain) ||
      clipPath !== "none"
    ) {
      found.push(ancestor);
    }

    position = computed.position;
  }

  return found;
};

// A rectangle as its four edges, and where two meet.
interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const grown = (box: Edges, by: number): Edges => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});

const meet = (first: Edges, second: Edges): Edges => ({
  left: Math.max(first.left, second.left),
  top: Math.max(first.top, second.top),
  right: Math.min(first.right, second.right),
  bottom: Math.min(first.bottom, second.bottom),
});

const isEmpty = (box: Edges) => box.right <= box.left || box.bottom <= box.top;

const isWithin = (box: Edges, outer: Edges) =>
  box.left >= outer.left &&
  box.top >= outer.top &&
  box.right <= outer.right &&
  box.bottom <= outer.bottom;

// How far past its padding box a box clips what it holds: its overflow-clip-margin, where it
// clips by `overflow: clip` on an axis or by paint containment, and 0 where it scrolls or
// hides. An engine without the property clips at the padding box.
const clipMarginOf = (clipper: Element): number => {
  const { overflowX, overflowY, contain } = style(clipper);
  const margin = style(clipper).getPropertyValue("overflow-clip-margin");

  const isClip =
    ((overflowX === "clip" || overflowX === "visible") &&
      (overflowY === "clip" || overflowY === "visible") &&
      (overflowX === "clip" || overflowY === "clip")) ||
    (overflowX === "visible" &&
      overflowY === "visible" &&
      /\b(?:paint|strict|content)\b/.test(contain));

  return isClip ? Math.max(0, Number.parseFloat(/-?[\d.]+px/.exec(margin)?.[0] ?? "0")) : 0;
};

// The box that clips away every part of an outline drawn outside a member's border box, by its
// offset and width, while some of the border box shows. Where none of the box shows, focus
// scrolls it into view, so nothing is judged; an outline at a negative offset shows wherever the
// box does.
const clipperOfRing = (member: Element, pseudo: Pseudo): Element | undefined => {
  if (pseudo !== undefined) return undefined;
  const { outlineOffset, outlineWidth } = style(member);
  const offset = Number.parseFloat(outlineOffset);

  if (offset < 0) return undefined;
  const box = member.getBoundingClientRect();
  const inner = grown(box, offset);
  const outer = grown(box, offset + Number.parseFloat(outlineWidth));
  let clip: Edges = outer;
  let shownBox: Edges = box;

  for (const clipper of clippersOf(member)) {
    const rect = clipper.getBoundingClientRect();
    const left = rect.left + clipper.clientLeft;
    const top = rect.top + clipper.clientTop;

    // `overflow: clip` and paint containment draw past the padding box by their clip margin.
    const padding = grown(
      {
        left,
        top,
        right: left + clipper.clientWidth,
        bottom: top + clipper.clientHeight,
      },
      clipMarginOf(clipper),
    );

    clip = meet(clip, padding);
    shownBox = meet(shownBox, padding);

    if (isEmpty(shownBox)) return undefined;

    if (isEmpty(clip) || isWithin(clip, inner)) return clipper;
  }

  return undefined;
};

// A script's focus matches :focus-visible only after keyboard input, unless it asks to.
const focusAsKeyboard = (element: Focusable): Effect.Effect<boolean, AuditError> =>
  Effect.suspend(() => {
    element.focus({ preventScroll: true, focusVisible: true });

    return document.activeElement === element && !element.matches(":focus-visible")
      ? Effect.fail(
          new AuditError({
            reason: AuditErrorReason.cases.FocusVisibleUnsupported.make({ at: describe(element) }),
          }),
        )
      : Effect.succeed(document.activeElement === element);
  });

const finding = (
  element: Element,
  wcag: ReadonlyArray<string>,
  reason: Focus["reason"],
  message: string,
): Focus => {
  const at = describe(element);

  return new Focus({ at, pseudo: null, wcag, reason, message: `${at} ${message}` });
};

const unchanged = (element: Element) =>
  finding(
    element,
    ["2.4.7"],
    FocusReason.cases.Unchanged.make({}),
    "looks the same under keyboard focus, so keyboard users lose their place (WCAG 2.4.7). Give :focus-visible an outline; a box-shadow vanishes under forced colors.",
  );

// What focus may change on a member of an element's family, read before and after: its rings
// and shadows in the order of `pseudos`.
interface Look {
  readonly paint: string;
  readonly rings: ReadonlyArray<string>;
  readonly shadows: ReadonlyArray<string>;
  /** Its box's own box-shadow, as computed. */
  readonly shadow: string;
}

const looksBefore = (page: Page, family: ReadonlyArray<Element>) =>
  new Map<Element, Look>(
    family.map((member) => [
      member,
      {
        paint: paintOf(page, member),
        rings: pseudos.map((pseudo) => ringOf(page, member, pseudo)),
        shadows: pseudos.map((pseudo) => shadowOf(member, pseudo)),
        shadow: style(member).boxShadow,
      },
    ]),
  );

const meetsViewport = (box: Box): Box => meet(box, viewportBox());

/**
 * What a focus change must cover by 3:1, of the part of the box in `clip`, which the screenshot
 * shows: at the strict level the area of a 2px perimeter of it, following its four corners
 * (WCAG 2.4.13); at AA a 1px line as long as its shorter side. WCAG 2.2 AA asks the change for
 * 3:1 (1.4.11) and to be visible (2.4.7) with no area: the line is the audit's own floor for a
 * change people see, which an underline or a bar along one side meets.
 */
const requiredOf = (page: Page, member: Element, box: Box, clip: Box) => {
  if (!page.isStrict) {
    const shownPart = meet(box, clip);

    return Math.max(
      0,
      Math.floor(Math.min(shownPart.right - shownPart.left, shownPart.bottom - shownPart.top)),
    );
  }

  const radii = cornersOf(member, box.right - box.left, box.bottom - box.top);

  return perimeterArea(box, radii, 2, clip);
};

const asked = (page: Page) =>
  page.isStrict ? "the area of a 2px perimeter of it" : "a 1px line as long as its shorter side";

// What a change covers in pixels, between two screenshots at the given points.
interface Tally {
  /** The CSS px² that change at all. */
  readonly changed: number;
  /** The CSS px² that change by 3:1 or more. */
  readonly area: number;
  /** The largest change of one pixel. */
  readonly most: number;
  /** What lay at the point that changed least, before: which way its change must go. */
  readonly weakest: Rgba | undefined;
}

/** The pixels that change between `first` and `second`. */
const tally = (
  points: ReadonlyArray<readonly [number, number]>,
  first: Image,
  second: Image,
): Tally => {
  let changed = 0;
  let area = 0;
  let most = 1;
  let weakest: { readonly contrast: number; readonly color: Rgba } | undefined;

  for (const [x, y] of points) {
    const before = first.at(x, y);
    const after = second.at(x, y);

    if (before === undefined || after === undefined || !differs(before, after)) continue;
    const contrast = ratio(before, after);
    changed += 1;
    most = Math.max(most, contrast);

    if (contrast >= 3) area += 1;

    if (weakest === undefined || contrast < weakest.contrast) weakest = { contrast, color: before };
  }

  return { changed, area, most, weakest: weakest?.color };
};

// Where focus may draw: the box people see, and each box its focus changed short of the page
// itself, grown by what a ring may reach past them.
const reachOf = (target: Element, changed: ReadonlyArray<Element>): Box =>
  meetsViewport(
    [target, ...changed]
      .flatMap((member) =>
        member === document.documentElement || member === document.body
          ? []
          : [member.getBoundingClientRect()],
      )
      .reduce<Box>(
        (box, rect) => ({
          left: Math.min(box.left, rect.left - 16),
          top: Math.min(box.top, rect.top - 16),
          right: Math.max(box.right, rect.right + 16),
          bottom: Math.max(box.bottom, rect.bottom + 16),
        }),
        { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
      ),
  );

/**
 * What focus changes, in pixels: the page with nothing focused, and with the element focused as
 * by keyboard. The pixels whose color changes by 3:1 or more must cover what `requiredOf` asks
 * of the part of the box people see that lies in the viewport. `under` is what made the colors
 * unknown, or the element where only the kind of change did.
 */
const sampledFocus = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  heard: boolean,
  under: Element,
  isWaived: (element: Element) => boolean,
): Ask => {
  const target = shownAt(page, element, changed) ?? seen(page, element);

  return ask(target, (shoot) =>
    Effect.map(Effect.all([shoot({}), shoot({ focus: { element, heard } })]), ([before, after]) => {
      const box = target.getBoundingClientRect();
      const shownBox = meetsViewport(box);

      if (shownBox.right <= shownBox.left || shownBox.bottom <= shownBox.top) {
        return unseen(page, element, "focus", under);
      }

      const {
        changed: changedArea,
        area,
        most,
      } = tally(pointsIn(reachOf(target, changed)), before, after);

      if (changedArea === 0) return isWaived(element) ? [] : [unchanged(element)];
      const required = requiredOf(page, target, box, viewportBox());

      if (area >= required) return [];
      const over = under === element ? "" : ` over ${backdropName(under)}`;

      return [
        finding(
          element,
          page.isStrict ? ["2.4.13", "1.4.11"] : ["1.4.11"],
          FocusReason.cases.SmallChange.make({
            area,
            required,
            contrast: most,
            changed: changedArea,
          }),
          `changes ${changedArea} CSS px² under keyboard focus, read in pixels${over}: ${area} of them change by 3:1 or more, where ${asked(page)}, ${required} CSS px², is asked (WCAG ${page.isStrict ? "2.4.13, 1.4.11" : "1.4.11"}). Its largest change is ${shown(most)}. Give :focus-visible an outline of ${page.isStrict ? "2px" : "1px"} or more at 3:1.`,
        ),
      ];
    }),
  );
};

/**
 * An outline drawn outside its box, over what computed styles give no color for, in pixels: the
 * page with the element focused, and the same with its outline taken away and its shadow put
 * back to the one it draws at rest (`shadow`), which shows what lies under what focus drew
 * around the box, in that layout. A halo focus draws in the outline's gap counts with the
 * outline; a ring the box's shadow draws at rest does not. Focus may move what is around the
 * element, as a stack of toasts that spreads while focus is in it does, so the outline is read
 * against what lies under it while it shows, not against the page with nothing focused. The
 * pixels that read 3:1 or more there must cover what `requiredOf` asks, of the box's part whose
 * outline the viewport shows. `thin`: the Thin finding already reports the outline, so only an
 * outline nobody sees is reported beside it.
 */
const sampledOutline = (
  page: Page,
  element: Focusable,
  member: Element,
  heard: boolean,
  under: Element,
  thin: boolean,
  shadow: string,
): Ask => {
  let box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let reach = 0;

  const read = () => {
    const { outlineOffset, outlineWidth } = style(member);
    box = member.getBoundingClientRect();
    reach = Math.max(0, Number.parseFloat(outlineOffset) + Number.parseFloat(outlineWidth));
  };

  return ask(member, (shoot) =>
    Effect.map(
      Effect.all([
        shoot({ focus: { element, heard }, read }),
        shoot({
          focus: { element, heard },
          hide: { element: member, part: "outline", shadow },
        }),
      ]),
      ([ringed, bare]) => {
        const points = pointsIn(meetsViewport(grown(box, reach))).filter(
          ([x, y]) => !(x > box.left && x < box.right && y > box.top && y < box.bottom),
        );

        const { changed: changedArea, area, most, weakest } = tally(points, bare, ringed);

        const isSeen = isReachable(
          member,
          (hit) => reaches(page, element, hit) || (hit !== null && member.contains(hit)),
        );

        if (changedArea === 0 && !isSeen) return unseen(page, element, "focus", under);
        // The part of the box whose outline the viewport shows whole.
        const required = requiredOf(page, member, box, grown(viewportBox(), -reach));

        if (area >= required || (thin && changedArea > 0)) return [];
        const advice = weakest === undefined ? "Darken" : towardAtStart(weakest);

        return [
          finding(
            element,
            page.isStrict ? ["2.4.13", "1.4.11"] : ["1.4.11"],
            FocusReason.cases.SmallChange.make({
              area,
              required,
              contrast: most,
              changed: changedArea,
            }),
            `shows a focus outline over ${backdropName(under)}: ${area} of the ${changedArea} CSS px² it draws, read in pixels, stand apart from what lies under them by 3:1, where ${asked(page)}, ${required} CSS px², is asked (WCAG ${page.isStrict ? "2.4.13, 1.4.11" : "1.4.11"}). Its largest contrast is ${shown(most)}. ${advice} the outline, or give it a halo, a band of a color 9:1 from it, so it stands apart from every backdrop.`,
          ),
        ];
      },
    ),
  );
};

// A ring drawn with box-shadow: the layer that contrasts most with what is behind it.
const checkShadow = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  heard: boolean,
  isWaived: (element: Element) => boolean,
  shadowed: Element,
  pseudo: Pseudo,
): ReadonlyArray<Found> => {
  const measured = shadowRings(page, shadowed, pseudo).map(({ color, isInset }) => {
    const surface = backdrop(page, isInset ? shadowed : holderOf(shadowed));

    if (surface instanceof Element) return surface;
    const ring = over(color, surface);

    return { ring, surface, contrast: ratio(ring, surface) };
  });

  const image = measured.find((layer) => layer instanceof Element);

  if (image !== undefined) {
    return [sampledFocus(page, element, changed, heard, image, isWaived)];
  }

  const best = measured
    .flatMap((layer) => (layer instanceof Element ? [] : [layer]))
    .reduce((first, second) => (second.contrast > first.contrast ? second : first));

  return best.contrast < 3
    ? [
        finding(
          element,
          ["1.4.11"],
          FocusReason.cases.LowContrast.make({
            by: "shadow",
            contrast: best.contrast,
            required: 3,
            ring: hex(best.ring),
            surface: hex(best.surface),
          }),
          `shows a focus ring of ${shown(best.contrast)} against what is behind it (${hex(best.ring)} on ${hex(best.surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). ${towardAtStart(best.surface)} the ring, and draw it with an outline: a box-shadow vanishes under forced colors.`,
        ),
      ]
    : [];
};

const checkRing = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  before: ReadonlyMap<Element, Look>,
  heard: boolean,
  isWaived: (element: Element) => boolean,
): ReadonlyArray<Found> => {
  const [ringed] = changed.flatMap((member) =>
    pseudos.flatMap((pseudo, index) => {
      const ring = ringOf(page, member, pseudo);

      return ring !== "none" && before.get(member)?.rings[index] !== ring
        ? [{ member, pseudo }]
        : [];
    }),
  );

  if (ringed === undefined) {
    const [shadowed] = changed.flatMap((member) =>
      pseudos.flatMap((pseudo, index) =>
        before.get(member)?.shadows[index] !== shadowOf(member, pseudo) &&
        shadowRings(page, member, pseudo).length > 0
          ? [{ member, pseudo }]
          : [],
      ),
    );

    if (shadowed !== undefined) {
      return checkShadow(page, element, changed, heard, isWaived, shadowed.member, shadowed.pseudo);
    }

    // Any other change, such as of a background, computed styles cannot judge: pixels can.
    return [sampledFocus(page, element, changed, heard, element, isWaived)];
  }

  const { member, pseudo } = ringed;
  const { outlineColor, outlineOffset, outlineStyle, outlineWidth } = style(member, pseudo);

  const clipper = clipperOfRing(member, pseudo);

  if (clipper !== undefined) {
    const by = describe(clipper);

    return [
      finding(
        element,
        ["2.4.7"],
        FocusReason.cases.ClippedAway.make({ by }),
        `draws its focus outline wholly outside what ${by} shows, which clips its overflow, so keyboard users see no focus (WCAG 2.4.7). Draw the outline inside the box with a negative outline-offset, or let the box show its overflow.`,
      ),
    ];
  }

  // Chromium draws outline-style: auto in two colors, one of which contrasts.
  if (outlineStyle === "auto") return [];
  // A pseudo-element's ring is measured against its element's surfaces.
  const isInside = Number.parseFloat(outlineOffset) < 0;
  const surface = backdrop(page, isInside ? member : holderOf(member));
  const width = Number.parseFloat(outlineWidth);

  const thin =
    page.isStrict && width < 2
      ? [
          finding(
            element,
            ["2.4.13"],
            FocusReason.cases.Thin.make({ width, required: 2 }),
            `shows a ${outlineWidth} focus outline. The strict level asks for 2px, so the outline reads at a glance (WCAG 2.4.13). Set outline-width: 2px under :focus-visible.`,
          ),
        ]
      : [];

  if (surface instanceof Element) {
    return [
      pseudo === undefined && !isInside
        ? sampledOutline(
            page,
            element,
            member,
            heard,
            surface,
            thin.length > 0,
            // The family's every member was read before focus.
            before.get(member)?.shadow ?? "none",
          )
        : sampledFocus(page, element, changed, heard, surface, isWaived),
      ...thin,
    ];
  }

  const ring = over(faded(page.rgba(outlineColor), alphaOf(member, pseudo)), surface);
  const contrast = ratio(ring, surface);

  return [
    ...(contrast < 3
      ? [
          finding(
            element,
            ["1.4.11"],
            FocusReason.cases.LowContrast.make({
              by: "outline",
              contrast,
              required: 3,
              ring: hex(ring),
              surface: hex(surface),
            }),
            `shows a focus outline of ${shown(contrast)} against what is behind it (${hex(ring)} on ${hex(surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). ${towardAtStart(surface)} the outline, or offset it onto a surface it contrasts with.`,
          ),
        ]
      : []),
    ...thin,
  ];
};

// Where people see a focused element: what is seen in its place, or, for one that shows no box
// of its own and has nothing seen in its place, the box its focus changed, which draws its ring.
// `undefined` where focus changed no box that shows.
const shownAt = (
  page: Page,
  element: Element,
  changed: ReadonlyArray<Element>,
): Element | undefined => {
  const target = seen(page, element);

  if (target !== element || !isBoxless(element)) return target;
  const boxes = changed.filter((member) => !isBoxless(member));

  return boxes.find((member) => !member.contains(element)) ?? boxes[0];
};

// Once in view, as a browser scrolls a focused element, a sticky header must not cover it.
const isCovered = (page: Page, element: Element, target: Element): boolean => {
  target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });

  return !isReachable(
    target,
    (hit) => reaches(page, element, hit) || (hit !== null && target.contains(hit)),
  );
};

const covered = (element: Element) =>
  finding(
    element,
    ["2.4.11"],
    FocusReason.cases.Covered.make({ reached: 0, points: 9 }),
    "is covered once it has keyboard focus and is scrolled into view: none of 9 points across it reaches it, so keyboard users cannot see where they are (WCAG 2.4.11). Give sticky headers and footers matching scroll-padding, or move what covers it.",
  );

/**
 * The first pass, in the still phase: each focus target focused as by keyboard, what changed
 * read at once, and the element blurred. A composite widget whose app marks the active
 * descendant once it hears the focus event is left for `throughApp`.
 */
export const still = Effect.fn("Audit.rule.Focus")(function* (
  isWaived: (element: Element) => boolean,
) {
  const page = yield* Dom;
  const found: Array<Found> = [];
  const waiting: Array<Focusable> = [];
  // What a covered element's focus shows: pixels read there see the box that covers it, so the
  // Covered finding is its one finding of what people cannot see.
  const hidden: Array<Element> = [];

  blur();

  for (const element of page.elements.filter(isFocusTarget)) {
    // The ring of an input clipped away over its box is clipped away with it: the box must change.
    const family = familyOf(element).filter(
      (member) => member !== element || boxOf(element) === undefined,
    );

    const before = looksBefore(page, family);

    const isFocused = yield* focusAsKeyboard(element);

    if (!isFocused) continue;
    const changed = family.filter((member) => before.get(member)?.paint !== paintOf(page, member));

    if (changed.length > 0) {
      found.push(...checkRing(page, element, changed, before, false, isWaived));
    } else if (element.hasAttribute("aria-activedescendant")) {
      waiting.push(element);
    } else if (!isWaived(element)) {
      found.push(unchanged(element));
    }

    const target = shownAt(page, element, changed);

    if (target !== undefined && isCovered(page, element, target)) {
      found.push(covered(element));
      hidden.push(element, target);
    }

    blur();
  }

  return { found, waiting, covered: hidden };
});

/** The second pass: the focus events reach the app, and two frames let it render them. */
export const throughApp = Effect.fn("Audit.rule.Focus.throughApp")(function* (
  waiting: ReadonlyArray<Focusable>,
  isWaived: (element: Element) => boolean,
) {
  const page = yield* Dom;
  const found: Array<Found> = [];

  for (const element of waiting) {
    const before = looksBefore(page, familyOf(element));
    yield* focusAsKeyboard(element);
    yield* nextFrame;
    yield* nextFrame;

    const changed = familyOf(element).filter(
      (member) => before.get(member)?.paint !== paintOf(page, member),
    );

    found.push(
      ...(changed.length > 0
        ? checkRing(page, element, changed, before, true, isWaived)
        : isWaived(element)
          ? []
          : [unchanged(element)]),
    );
    blur();
    yield* nextFrame;
    yield* nextFrame;
  }

  return found;
});
