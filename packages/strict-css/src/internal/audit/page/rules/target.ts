// WCAG 2.5.8's 24px, and at the strict level 2.5.5's 44px under a coarse pointer, which a finger
// needs. 9 points within half the size of the centre, less the pixel elementFromPoint may round a
// fractional coordinate by, so a ::before hit area counts. At AA, 2.5.8's spacing exception
// passes a smaller target whose 24px circle meets no other target; the strict level makes none.

import type { LocatedObservation, Page } from "../dom.ts";

import * as Effect from "effect/Effect";

import { Target, TargetReason } from "../../finding.ts";
import { observe, ancestry, describe, Dom, style } from "../dom.ts";
import { reaches, seen } from "../paint.ts";
import { isFocusTarget } from "./focus.ts";

// 2.5.8 exempts a link in a sentence: one whose lines show text outside every link. Its lines
// are those of the nearest block around it, read through inline boxes such as <strong> or a
// <label> but not into blocks such as a heading beside it, nor into targets such as a button,
// whose label is target text. An inline-block, inline-flex or inline-grid wrapper sits in a line
// as a word does, and makes a link its flex or grid item. A list of links, a row of them under a
// heading or beside a button, is no sentence.
const isInline = (element: Element) => style(element).display.startsWith("inline");

// What a pointer may aim at: what Focus treats as a focus target (a tabindex of 0 or more, and
// the widget roles at -1 that a roving tabindex leaves), and the widget roles a script may make
// clickable with no tabindex. A grid's cell is a target where it takes focus.
const pointerOnly =
  '[role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="radio"], [role="slider"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="treeitem"]';

const isTarget = (element: Element) => isFocusTarget(element) || element.matches(pointerOnly);

const showsText = (node: Node): boolean =>
  node instanceof Text
    ? node.data.trim() !== ""
    : node instanceof Element &&
      !isTarget(node) &&
      isInline(node) &&
      [...node.childNodes].some(showsText);

const isLinkInText = (element: Element) => {
  const parent = element.parentElement;

  if (
    !element.matches("a") ||
    parent === null ||
    (style(element).display !== "inline" &&
      !["inline-flex", "inline-grid"].includes(style(parent).display))
  ) {
    return false;
  }

  const block = ancestry(parent).find((ancestor) => !isInline(ancestor));

  return block !== undefined && [...block.childNodes].some(showsText);
};

// An element clipped to a pixel that takes no keyboard focus is there for screen readers alone,
// as a dismiss button a modal popup adds: no pointer reaches it, and none has to. A visually
// hidden input is measured by its label, and a hidden control that takes focus shows once it
// has it, so both stay targets.
const isForScreenReaders = (page: Page, element: Element) => {
  const { width, height } = seen(page, element).getBoundingClientRect();

  return width <= 1 && height <= 1 && element instanceof HTMLElement && element.tabIndex < 0;
};

const centreOf = (page: Page, element: Element) => {
  const { x, y, width, height } = seen(page, element).getBoundingClientRect();

  return { x: x + width / 2, y: y + height / 2 };
};

// The first other target that a 24px circle on an undersized target's centre meets: its box, or
// its own circle when it is undersized too. A target nested in another is one target.
const crowderOf = (
  page: Page,
  element: Element,
  targets: ReadonlyArray<Element>,
  undersized: ReadonlySet<Element>,
) => {
  const centre = centreOf(page, element);

  return targets.find((other) => {
    if (other.contains(element) || element.contains(other)) return false;
    const box = seen(page, other).getBoundingClientRect();
    const dx = centre.x - Math.min(Math.max(centre.x, box.left), box.right);
    const dy = centre.y - Math.min(Math.max(centre.y, box.top), box.bottom);
    const { x, y } = centreOf(page, other);

    return (
      Math.hypot(dx, dy) < 12 ||
      (undersized.has(other) && Math.hypot(centre.x - x, centre.y - y) < 24)
    );
  });
};

/**
 * How many of the 9 points within `size / 2 - 1` of a target's centre take the pointer, once it
 * is scrolled into view. Where its box meets the size and a point reaches another box, that box
 * covers it, and `covers` records it.
 */
const reachedOf = (
  page: Page,
  element: Element,
  size: number,
  covers: Map<Element, Element>,
): number => {
  const reach = size / 2 - 1;
  const seenAs = seen(page, element);
  seenAs.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  const { x, y, width, height } = seenAs.getBoundingClientRect();
  const offsets = [-reach, 0, reach];

  const hits = offsets.flatMap((dx) =>
    offsets.map((dy) => document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy)),
  );

  const cover = hits.find((hit): hit is Element => hit !== null && !reaches(page, element, hit));

  if (cover !== undefined && width >= size && height >= size) covers.set(element, cover);

  return hits.filter((hit) => reaches(page, element, hit)).length;
};

// A target whose box meets the size, under another box where a pointer aims: none where Focus
// found it covered, whose Covered is its one finding.
const coveredTarget = (
  page: Page,
  element: Element,
  cover: Element,
  covered: ReadonlyArray<Element>,
  {
    fields,
    points,
    criterion,
  }: {
    readonly fields: Omit<ConstructorParameters<typeof Target>[0], "wcag" | "reason" | "message">;
    readonly points: string;
    readonly criterion: string;
  },
): ReadonlyArray<LocatedObservation> => {
  if (covered.includes(element)) return [];
  const by = describe(cover);
  const { width, height } = seen(page, element).getBoundingClientRect();

  return [
    observe(
      element,
      new Target({
        ...fields,
        wcag: [criterion],
        reason: TargetReason.cases.Covered.make({ by }),
        message: `${fields.at} ${points}: its box, ${Math.round(width)}×${Math.round(height)}px, meets the ${fields.required}px asked, and ${by} lies over it there, so a pointer aimed at it reaches ${by} (WCAG ${criterion}). Move what covers it, or lay it under the target.`,
      }),
    ),
  ];
};

// Every target on the page is measured, since one outside the scope still crowds those in it,
// with its own circle when it is undersized; only those in scope are reported. A target that
// takes the pointer at none of its points, as one under a modal dialog's backdrop or in an inert
// subtree, crowds nothing.
export const target = Effect.fn("Audit.rule.Target")(function* (covered: ReadonlyArray<Element>) {
  const page = yield* Dom;
  const isCoarse = page.isStrict && matchMedia("(pointer: coarse)").matches;

  const [size, pointer, criterion] = isCoarse
    ? ([44, "coarse", "2.5.5"] as const)
    : ([24, "fine", "2.5.8"] as const);

  const reach = size / 2 - 1;

  // What a box that lies over a target large enough takes the pointer from it.
  const coverOf = new Map<Element, Element>();
  const pointsReached = (element: Element) => reachedOf(page, element, size, coverOf);

  const targets = [...document.body.querySelectorAll("*")].filter(
    (element) =>
      isTarget(element) &&
      !isLinkInText(element) &&
      !isForScreenReaders(page, element) &&
      page.isLive(element),
  );

  const reached = new Map(
    targets.flatMap((element) => {
      const count = pointsReached(element);

      return count < 9 ? [[element, count] as const] : [];
    }),
  );

  const undersized = new Set(reached.keys());
  const reachable = targets.filter((element) => reached.get(element) !== 0);

  // The modal surfaces on top of the page: what lies outside one is out of reach on purpose, as is
  // an inert subtree, so no target there is reported. A dialog opened from another hides it.
  const modals = [...document.querySelectorAll(':modal, [aria-modal="true"]')].filter(
    (element) => page.isLive(element) && element.closest('[aria-hidden="true"]') === null,
  );

  const blocked = (element: Element) =>
    element.closest("[inert]") !== null || modals.some((modal) => !modal.contains(element));

  const found: Array<LocatedObservation> = [];

  // Read after the last scroll, so the boxes compare.
  for (const [element, count] of reached) {
    if (!page.isInScope(element) || (count === 0 && blocked(element))) continue;
    const at = describe(element);
    const points = `takes the pointer at ${count} of 9 points within ${reach}px of its centre`;
    const fields = { at, pseudo: null, pointer, required: size, reached: count } as const;
    const cover = coverOf.get(element);

    // Large enough, and covered: what covers it is the defect, and Focus's Covered names it.
    if (cover !== undefined) {
      found.push(...coveredTarget(page, element, cover, covered, { fields, points, criterion }));

      continue;
    }

    if (page.isStrict) {
      found.push(
        observe(
          element,
          new Target({
            ...fields,
            wcag: [criterion],
            reason: TargetReason.cases.Undersized.make({}),
            message: `${at} ${points}. The strict level asks for ${size}px targets under a ${pointer === "coarse" ? "coarse pointer, which a finger needs" : "fine pointer"}, so people with tremors can hit them (WCAG ${criterion}). Make it ${size}px square, or give it a ${size}px ::before hit area.`,
          }),
        ),
      );

      continue;
    }

    const crowder = crowderOf(page, element, reachable, undersized);

    if (crowder !== undefined) {
      const other = describe(crowder);

      found.push(
        observe(
          element,
          new Target({
            ...fields,
            wcag: ["2.5.8"],
            reason: TargetReason.cases.Crowded.make({ crowder: other }),
            message: `${at} ${points}, and a 24px circle on its centre meets ${other}. WCAG 2.2 AA asks for 24px targets, or smaller ones spaced so that such a circle meets no other target, so people with tremors hit the one they mean (2.5.8). Make it 24px square, give it a 24px ::before hit area, or move it apart.`,
          }),
        ),
      );
    }
  }

  return found;
});
