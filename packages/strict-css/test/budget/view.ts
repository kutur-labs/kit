// What an effect/ui view imports of the package: the binding's `Style`, `Override.compose` and
// the error with its guard. test/budget.test.ts bundles this file and holds its size.
export { compose } from "../../src/Override.ts";

export { isStyleError, StyleError } from "../../src/StyleError.ts";

export { bodyClass, htmlClass, on } from "../../src/effect-ui/Style.ts";
