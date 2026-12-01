// The glyphs the components draw, so apps render none: 16px, stroked in currentColor, hidden from
// screen readers. One module, so they share a size and a stroke.
import type * as View from "@effect/ui/View";

import * as stylex from "@stylexjs/stylex";

import { size } from "./tokens.stylex.ts";

const s = stylex.create({
  icon: { flexShrink: 0, inlineSize: size.icon, blockSize: size.icon },
});

/** What an icon needs of a view's `h`: `el`, which draws SVG elements in their namespace. */
export type Draws<Msg> = Pick<View.HelperBase<Msg, unknown>, "el">;

const icon = <Msg>(h: Draws<Msg>, ...paths: ReadonlyArray<string>) =>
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
    .children(paths.map((d) => h.el("path").attr("d", d)));

export const Chevron = <Msg>(h: Draws<Msg>) => icon(h, "m4 6 4 4 4-4");

export const Check = <Msg>(h: Draws<Msg>) => icon(h, "m3.5 8.5 3 3 6-7");

export const Cross = <Msg>(h: Draws<Msg>) => icon(h, "m4 4 8 8", "m12 4-8 8");
