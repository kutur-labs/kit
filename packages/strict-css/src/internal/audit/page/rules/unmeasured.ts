// A finding of its own, so a test that keeps a rule's findings keeps it too: the audit has
// measured nothing there. A person who checked it by eye says so in `checkedByEye`, by selector
// and by what they checked, and the finding is not raised again for it.
import type { LocatedObservation, Page } from "../dom.ts";

import { Unmeasured, UnmeasuredReason } from "../../finding.ts";
import { observe, backdropName, describe, located, matches, selectorOf } from "../dom.ts";

type What = Unmeasured["what"];

/** Whether a person recorded `what` of the element as checked by eye. */
export const isChecked = (page: Page, element: Element, what: What) =>
  Object.entries(page.options.checkedByEye ?? {}).some(
    ([selector, checked]) => checked.includes(what) && matches(element, selector),
  );

/** The option that records a check by eye, with a selector that finds the element. */
export const recorded = (element: Element, what: What) =>
  `record that in the option checkedByEye: { ${JSON.stringify(selectorOf(element))}: ["${what}"] }`;

// What a person checks by eye, and the criterion it answers.
const asked = {
  edge: ["reaches 3:1 against what is behind it", "1.4.11"],
  mark: ["reaches 3:1 against what is behind it", "1.4.11"],
  focus: ["changes visibly under keyboard focus, by 3:1", "2.4.7"],
  text: ["reads 4.5:1, or 3:1 where it is large, against what is behind it", "1.4.3"],
  flashes: ["flash no more than three times in one second", "2.3.1"],
} as const satisfies Record<What, readonly [string, string]>;

const advice = (element: Element, what: What) =>
  `Check by eye that the ${what} ${asked[what][0]}, then ${recorded(element, what)}.`;

// An edge, mark, focus change or text whose pixels show nothing: hiding the element, or
// focusing it, changed no pixel where it lies, with it scrolled into view. `over` is what made
// its colors unknown to computed styles.
export const unseen = (
  page: Page,
  element: Element,
  what: Exclude<What, "flashes">,
  over: Element,
): ReadonlyArray<LocatedObservation> => {
  if (isChecked(page, element, what)) return [];
  const at = describe(element);
  const backdrop = over === element ? at : backdropName(over);
  const wcag = asked[what][1];

  return [
    observe(
      element,
      new Unmeasured({
        at,
        pseudo: null,
        wcag: [wcag],
        what,
        backdrop,
        reason: UnmeasuredReason.cases.Unseen.make({}),
        message: `${at} cannot be measured: its colors lie over ${backdrop === at ? "its own box" : backdrop}, whose image, gradient or translucent paint computed styles do not give, and in a screenshot with it scrolled into view ${what === "focus" ? "focusing it" : "hiding it"} changed no pixel where it lies, as where another box covers it or a box clipping its overflow hides it (WCAG ${wcag}). ${advice(element, what)}`,
      }),
    ),
  ];
};

// Boxes that change many times in a second through a filter or a background image, whose
// pixels the audit does not read through time: `element` is the animated box, `by` what draws
// the image or holds the filter.
export const unmeasuredFlashes = (
  page: Page,
  element: Element,
  by: Element,
  reason: "filter" | "image",
  changes: number,
): ReadonlyArray<LocatedObservation> => {
  if (isChecked(page, element, "flashes")) return [];

  const at = located(element);
  const backdrop = located(by);

  return [
    observe(
      element,
      new Unmeasured({
        at,
        pseudo: null,
        wcag: ["2.3.1"],
        what: "flashes",
        backdrop,
        reason:
          reason === "filter"
            ? UnmeasuredReason.cases.Filtered.make({ changes })
            : UnmeasuredReason.cases.OverImage.make({ changes }),
        message: `${at} changes ${changes} times in one second through ${reason === "filter" ? `the filter of ${backdrop === at ? "its own box" : backdrop}` : `the background image or gradient of ${backdrop === at ? "its own box" : backdrop}`}, whose pixels the audit does not read through time, so whether it flashes cannot be measured (WCAG 2.3.1). ${advice(element, "flashes")}`,
      }),
    ),
  ];
};
