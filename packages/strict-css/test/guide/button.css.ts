// A style module: a button's looks and the contract of its root.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { edge, palette, ring } from "./tokens.css.ts";

/**
 * What effect/ui/kit's Button does to its element: it marks a disabled one with
 * `data-disabled`. A caller may set every property but `boxShadow`, which draws the focus ring.
 */
export const root = Part.deny(Part.facts({ states: { disabled: true } }), ["boxShadow"]);

export const base = Look.make({
  display: "inline-flex",
  paddingBlock: "0.5rem",
  paddingInline: "0.75rem",
  borderRadius: "0.375rem",
  color: palette.text,
  backgroundColor: palette.surface,
  boxShadow: [edge, Cond.focusVisible(Css.shadows(edge, ring))],
  // Every condition at once: under a pointer that hovers, and not while disabled.
  opacity: [
    1,
    Cond.all(Cond.hover, Cond.hoverable, Cond.not(Cond.state("disabled")))(0.9),
    Cond.state("disabled")(0.5),
  ],
});
