// The glyphs the components draw, so apps render none, and `Icon`, which draws an app's own the
// same way: stroked in currentColor, hidden from screen readers, in a box as tall and as wide as
// the line of the text beside it. One module, so they share a box and a stroke.
import type * as View from "@effect/ui/View";

import * as stylex from "@stylexjs/stylex";

import { size } from "./tokens.stylex.ts";

const s = stylex.create({
  // `1lh`: the line box of the text the icon sits by, so the two centre on one line and a
  // control's cap is the same number for both.
  icon: { display: "block", flexShrink: 0, inlineSize: size.icon, blockSize: size.icon },
});

/** What an icon needs of a view's `h`: `el`, which draws SVG elements in their namespace. */
export type Draws<Msg> = Pick<View.HelperBase<Msg, unknown>, "el">;

/**
 * A glyph from the `d` of each of its paths, drawn on a 16-unit grid. The stroke stays 1.5px
 * whatever the size of the line the glyph is scaled to.
 */
export const Icon = <Msg>(h: Draws<Msg>, ...paths: ReadonlyArray<string>) =>
  h
    .el("svg")
    .attrs({
      "aria-hidden": "true",
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      ...stylex.attrs(s.icon),
    })
    .children(paths.map((d) => h.el("path").attrs({ d, "vector-effect": "non-scaling-stroke" })));

export const Chevron = <Msg>(h: Draws<Msg>) => Icon(h, "m4 6 4 4 4-4");

export const Check = <Msg>(h: Draws<Msg>) => Icon(h, "m3.5 8.5 3 3 6-7");

export const Cross = <Msg>(h: Draws<Msg>) => Icon(h, "m4 4 8 8", "m12 4-8 8");
