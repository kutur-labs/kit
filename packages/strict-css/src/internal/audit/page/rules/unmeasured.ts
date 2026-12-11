// A finding of its own, so a test that keeps a rule's findings keeps it too: the audit has
// measured nothing there. A person who checked it by eye says so in `checkedByEye`, by selector
// and by what they checked, and the finding is not raised again for it.
import type { Page } from "../dom.ts";

import { Unmeasured, UnmeasuredReason } from "../../finding.ts";
import { describe, located, selectorOf } from "../dom.ts";

type What = Unmeasured["what"];

const isChecked = (page: Page, element: Element, what: What) =>
  Object.entries(page.options.checkedByEye ?? {}).some(
    ([selector, checked]) => checked.includes(what) && element.matches(selector),
  );

// The option that records a check by eye, with a selector that finds the element.
const recorded = (element: Element, what: What) =>
  `record that in the option checkedByEye: { ${JSON.stringify(selectorOf(element))}: ["${what}"] }`;

// What a person checks by eye, and the criterion it answers.
const asked = {
  edge: ["reaches 3:1 against every part of it", "1.4.11"],
  mark: ["reaches 3:1 against every part of it", "1.4.11"],
  "focus ring": ["reaches 3:1 against every part of it", "1.4.11"],
  "focus outline": ["reaches 3:1 against every part of it", "1.4.11"],
  text: ["reads 4.5:1, or 3:1 where it is large, against every part of it", "1.4.3"],
  flashes: ["flash no more than three times in one second", "2.3.1"],
} as const satisfies Record<What, readonly [string, string]>;

const advice = (element: Element, what: What) =>
  `Check by eye that the ${what} ${asked[what][0]}, then ${recorded(element, what)}.`;

/** An edge, mark, ring or text over the background image or gradient of `image`. */
export const unmeasured = (
  page: Page,
  element: Element,
  what: Exclude<What, "flashes">,
  image: Element,
): ReadonlyArray<Unmeasured> => {
  if (isChecked(page, element, what)) return [];
  const at = describe(element);
  const backdrop = describe(image);
  const wcag = asked[what][1];

  return [
    new Unmeasured({
      at,
      pseudo: null,
      wcag: [wcag],
      what,
      backdrop,
      reason: UnmeasuredReason.cases.OverImage.make({}),
      message: `${at} cannot be measured: its ${what} lies over the background image or gradient of ${backdrop === at ? "its own box" : backdrop}, which the audit does not read (WCAG ${wcag}). ${advice(element, what)}`,
    }),
  ];
};

/**
 * Boxes that change many times in a second through a filter or a background image, whose
 * pixels the audit does not read: `element` is the animated box, `by` what draws the image or
 * holds the filter.
 */
export const unmeasuredFlashes = (
  page: Page,
  element: Element,
  by: Element,
  reason: "filter" | "image",
  changes: number,
): ReadonlyArray<Unmeasured> => {
  if (isChecked(page, element, "flashes")) return [];

  const at = located(element);
  const backdrop = located(by);

  return [
    new Unmeasured({
      at,
      pseudo: null,
      wcag: ["2.3.1"],
      what: "flashes",
      backdrop,
      reason:
        reason === "filter"
          ? UnmeasuredReason.cases.Filtered.make({ changes })
          : UnmeasuredReason.cases.OverImage.make({}),
      message: `${at} changes ${changes} times in one second through ${reason === "filter" ? `the filter of ${backdrop === at ? "its own box" : backdrop}` : `the background image or gradient of ${backdrop === at ? "its own box" : backdrop}`}, whose pixels the audit does not read, so whether it flashes cannot be measured (WCAG 2.3.1). ${advice(element, "flashes")}`,
    }),
  ];
};

/** A mark drawn as an image by `image`: an <img>, a mask or a background image. */
export const imageMark = (
  page: Page,
  element: Element,
  image: Element,
): ReadonlyArray<Unmeasured> => {
  if (isChecked(page, element, "mark")) return [];
  const at = describe(element);
  const backdrop = describe(image);

  return [
    new Unmeasured({
      at,
      pseudo: null,
      wcag: ["1.4.11"],
      what: "mark",
      backdrop,
      reason: UnmeasuredReason.cases.ImageMark.make({}),
      message: `${at} cannot be measured: its mark is drawn as an image by ${backdrop === at ? "its own box" : backdrop}, whose pixels the audit does not read (WCAG 1.4.11). Check by eye that the mark reaches 3:1 against what is behind it, then ${recorded(element, "mark")}.`,
    }),
  ];
};
