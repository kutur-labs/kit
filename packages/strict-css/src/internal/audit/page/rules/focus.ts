// WCAG 2.4.7, 1.4.11, 2.4.11, and at the strict level 2.4.13's 2px: what focusing an element
// repaints in it, its ancestors, its descendants, its labels or its active descendant.

import type { Unmeasured } from "../../finding.ts";
import type { Page } from "../dom.ts";
import type { Pseudo } from "../paint.ts";

import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../../error.ts";
import { Focus, FocusReason } from "../../finding.ts";
import {
  ancestry,
  describe,
  Dom,
  faded,
  hex,
  nextFrame,
  over,
  ratio,
  shown,
  style,
} from "../dom.ts";
import {
  alphaOf,
  behind,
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
import { blur } from "../still.ts";
import { unmeasured } from "./unmeasured.ts";

type Found = Focus | Unmeasured;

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
}

const looksBefore = (page: Page, family: ReadonlyArray<Element>) =>
  new Map<Element, Look>(
    family.map((member) => [
      member,
      {
        paint: paintOf(page, member),
        rings: pseudos.map((pseudo) => ringOf(page, member, pseudo)),
        shadows: pseudos.map((pseudo) => shadowOf(member, pseudo)),
      },
    ]),
  );

// A ring drawn with box-shadow: the layer that contrasts most with what is behind it.
const checkShadow = (
  page: Page,
  element: Element,
  shadowed: Element,
  pseudo: Pseudo,
): ReadonlyArray<Found> => {
  const measured = shadowRings(page, shadowed, pseudo).map(({ color, isInset }) => {
    const surface = behind(page, isInset ? shadowed : holderOf(shadowed));

    if (surface instanceof Element) return surface;
    const ring = over(color, surface);

    return { ring, surface, contrast: ratio(ring, surface) };
  });

  const image = measured.find((layer) => layer instanceof Element);

  if (image !== undefined) return unmeasured(page, element, "focus ring", image);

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
          `shows a focus ring of ${shown(best.contrast)} against what is behind it (${hex(best.ring)} on ${hex(best.surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the ring, and draw it with an outline: a box-shadow vanishes under forced colors.`,
        ),
      ]
    : [];
};

const checkRing = (
  page: Page,
  element: Element,
  changed: ReadonlyArray<Element>,
  before: ReadonlyMap<Element, Look>,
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

    // Any other change, such as of a background, may meet 2.4.7, but computed styles cannot
    // judge whether it shows. The strict level, which asks for an outline anyway, reports it;
    // AA leaves it.
    if (shadowed !== undefined) return checkShadow(page, element, shadowed.member, shadowed.pseudo);

    return page.isStrict
      ? [
          finding(
            element,
            ["2.4.7", "1.4.11"],
            FocusReason.cases.Unjudged.make({}),
            "changes under keyboard focus, but with neither an outline nor a box-shadow ring, so the audit cannot tell whether the change shows: a faint shift in background or color leaves keyboard users lost (WCAG 2.4.7, 1.4.11). Give :focus-visible an outline of 3:1.",
          ),
        ]
      : [];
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
  const surface = behind(page, isInside ? member : holderOf(member));

  if (surface instanceof Element) return unmeasured(page, element, "focus outline", surface);

  const ring = over(faded(page.rgba(outlineColor), alphaOf(member, pseudo)), surface);
  const contrast = ratio(ring, surface);
  const width = Number.parseFloat(outlineWidth);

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
            `shows a focus outline of ${shown(contrast)} against what is behind it (${hex(ring)} on ${hex(surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the outline, or offset it onto a surface it contrasts with.`,
          ),
        ]
      : []),
    ...(page.isStrict && width < 2
      ? [
          finding(
            element,
            ["2.4.13"],
            FocusReason.cases.Thin.make({ width, required: 2 }),
            `shows a ${outlineWidth} focus outline. The strict level asks for 2px, so the outline reads at a glance (WCAG 2.4.13). Set outline-width: 2px under :focus-visible.`,
          ),
        ]
      : []),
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
const checkCovered = (page: Page, element: Element, target: Element): ReadonlyArray<Found> => {
  target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  const { left, top, width, height } = target.getBoundingClientRect();
  const fractions = [1 / 6, 1 / 2, 5 / 6];

  const isReached = fractions.some((x) =>
    fractions.some((y) => {
      const hit = document.elementFromPoint(left + width * x, top + height * y);

      return reaches(page, element, hit) || (hit !== null && target.contains(hit));
    }),
  );

  return isReached
    ? []
    : [
        finding(
          element,
          ["2.4.11"],
          FocusReason.cases.Covered.make({ reached: 0, points: 9 }),
          "is covered once it has keyboard focus and is scrolled into view: none of 9 points across it reaches it, so keyboard users cannot see where they are (WCAG 2.4.11). Give sticky headers and footers matching scroll-padding, or move what covers it.",
        ),
      ];
};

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
      found.push(...checkRing(page, element, changed, before));
    } else if (element.hasAttribute("aria-activedescendant")) {
      waiting.push(element);
    } else if (!isWaived(element)) {
      found.push(unchanged(element));
    }

    const target = shownAt(page, element, changed);

    found.push(...(target === undefined ? [] : checkCovered(page, element, target)));
    blur();
  }

  return { found, waiting };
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
        ? checkRing(page, element, changed, before)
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
