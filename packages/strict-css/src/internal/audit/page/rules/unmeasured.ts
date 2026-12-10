// A finding of its own, so a test that keeps a rule's findings keeps it too: the audit has
// measured nothing there.
import { Unmeasured, UnmeasuredReason } from "../../finding.ts";
import { describe } from "../dom.ts";

export const unmeasured = (
  element: Element,
  what: "edge" | "mark" | "focus ring" | "focus outline",
  image: Element,
): Unmeasured => {
  const at = describe(element);
  const backdrop = describe(image);

  return new Unmeasured({
    at,
    pseudo: null,
    wcag: ["1.4.11"],
    what,
    backdrop,
    reason: UnmeasuredReason.cases.OverImage.make({}),
    message: `${at} cannot be measured: its ${what} lies over the background image or gradient of ${backdrop}, so the audit cannot measure the backdrop (WCAG 1.4.11). Check that the ${what} reaches 3:1 against every part of the image, then exclude the element or drop this finding.`,
  });
};
