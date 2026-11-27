// Reads of a Scene's view, which is data: no runtime and no DOM.
import type { Locator } from "@effect/ui/testing";

import { sx, type SxStyles } from "@kutur-kit/effect-ui-stylex";

/** An element's class tokens, sorted. */
export const classesOf = (element: Locator.Node): ReadonlyArray<string> =>
  (element.attrs?.["class"] ?? "").split(" ").filter(Boolean).sort();

/** The class tokens StyleX gives these styles, sorted, so tests never hard-code a hash. */
export const tokensOf = (...styles: ReadonlyArray<SxStyles>): ReadonlyArray<string> =>
  sx(...styles)
    .split(" ")
    .filter(Boolean)
    .sort();
