// A finding of its own, so a test that keeps a rule's findings keeps it too: the audit has
// measured nothing there. A person who checked it by eye says so in `checkedByEye`, by selector
// and by what they checked, and the finding is not raised again for it.
import type { Page } from "../dom.ts";

import { Unmeasured, UnmeasuredReason } from "../../finding.ts";
import { describe } from "../dom.ts";

type What = Unmeasured["what"];

const isChecked = (page: Page, element: Element, what: What) =>
  Object.entries(page.options.checkedByEye ?? {}).some(
    ([selector, checked]) => checked.includes(what) && element.matches(selector),
  );

// The option that records a check by eye, with the element's id where it has one.
const recorded = (element: Element, what: What) =>
  `record that in the option checkedByEye: { ${JSON.stringify(element.id === "" ? "<its selector>" : `#${CSS.escape(element.id)}`)}: ["${what}"] }`;

const advice = (element: Element, what: What) =>
  `Check by eye that the ${what} reaches 3:1 against every part of it, then ${recorded(element, what)}.`;

/** An edge, mark or ring over the background image or gradient of `image`. */
export const unmeasured = (
  page: Page,
  element: Element,
  what: What,
  image: Element,
): ReadonlyArray<Unmeasured> => {
  if (isChecked(page, element, what)) return [];
  const at = describe(element);
  const backdrop = describe(image);

  return [
    new Unmeasured({
      at,
      pseudo: null,
      wcag: ["1.4.11"],
      what,
      backdrop,
      reason: UnmeasuredReason.cases.OverImage.make({}),
      message: `${at} cannot be measured: its ${what} lies over the background image or gradient of ${backdrop === at ? "its own box" : backdrop}, which the audit does not read (WCAG 1.4.11). ${advice(element, what)}`,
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
