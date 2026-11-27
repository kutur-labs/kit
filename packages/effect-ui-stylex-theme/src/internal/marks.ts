// The marks the components' helpers draw, so that apps render no glyphs. Each is an inline SVG that
// screen readers skip, stroked in currentColor so it takes its part's color, forced colors
// included, and size.mark square: a 16px glyph at a 1.5px stroke beside 14px text. One module
// draws every mark, so they share one size, stroke and motion. A mark takes the view's `h`, which
// builds its elements, and binds no handler.
import type * as View from "@effect/ui/View";

import { sx, type SxStyles } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { color, size } from "../tokens.stylex.ts";
import { base } from "./base.ts";

const styles = stylex.create({
  icon: { flexShrink: 0, inlineSize: size.mark, blockSize: size.mark },
  // A label beside a mark ends in an ellipsis rather than pushing the mark out, such as a trigger
  // that shows many chosen values.
  label: { minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  quiet: { color: color.muted },
  turns: { transitionProperty: "rotate" },
  open: { rotate: "180deg" },
  // A turned chevron, pointing back or forward in the reading direction.
  previous: { rotate: { default: "90deg", ":dir(rtl)": "-90deg" } },
  next: { rotate: { default: "-90deg", ":dir(rtl)": "90deg" } },
  // The tick's path has a length of 1, so the dash offset hides all of it or none.
  tick: { strokeDasharray: 1, strokeDashoffset: 1 },
  // Only the shown style transitions, so the tick draws in and hides at once.
  ticked: { strokeDashoffset: 0, transitionProperty: "stroke-dashoffset" },
});

/**
 * What a mark needs of a view's `h`: `el`, which every `h` has and which draws SVG elements in
 * their namespace.
 */
export type Draws<Msg> = Pick<View.HelperBase<Msg, unknown>, "el">;

const path = <Msg>(h: Draws<Msg>, d: string, length?: string) =>
  h.el("path").attrs({ d, pathLength: length });

// A glyph of `paths` on a 16 by 16 grid, stroked 1.5 wide.
const icon = <Msg>(
  h: Draws<Msg>,
  paths: ReadonlyArray<View.ContainerBuilder<Msg>>,
  ...extra: ReadonlyArray<SxStyles>
) =>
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
      class: sx(styles.icon, ...extra),
    })
    .children(paths);

const chevronPath = "m4 6 4 4 4-4";

/** The one element a trigger or an item shows: `label`, then `mark` at its end. */
export const labelled = <Msg>(
  h: Draws<Msg>,
  label: View.ContainerBuilder<Msg> | string,
  mark: View.ContainerBuilder<Msg>,
) =>
  h
    .el("span")
    .attrs({ class: sx(base.buttonContent) })
    .children(
      h
        .el("span")
        .attrs({ class: sx(styles.label) })
        .children(label),
      mark,
    );

/** What a trigger shows while nothing is chosen, muted as a field's placeholder is. */
export const placeholder = <Msg>(h: Draws<Msg>, text: string) =>
  h
    .el("span")
    .attrs({ class: sx(styles.quiet) })
    .children(text);

/** Points down; turns over while `open`, such as while its popup shows. */
export const chevron = <Msg>(h: Draws<Msg>, open: boolean) =>
  icon(h, [path(h, chevronPath)], styles.quiet, styles.turns, base.movement, open && styles.open);

/** A calendar's previous-month arrow. */
export const previous = <Msg>(h: Draws<Msg>) =>
  icon(h, [path(h, chevronPath)], styles.quiet, styles.previous);

/** A calendar's next-month arrow. */
export const next = <Msg>(h: Draws<Msg>) =>
  icon(h, [path(h, chevronPath)], styles.quiet, styles.next);

/** A tick that draws in while `shown` and keeps its space while hidden, so labels stay aligned. */
export const tick = <Msg>(h: Draws<Msg>, shown: boolean, ...extra: ReadonlyArray<SxStyles>) =>
  icon(
    h,
    [path(h, "m3.5 8.5 3 3 6-7", "1")],
    styles.tick,
    shown && [styles.ticked, base.movement],
    ...extra,
  );

/** An indeterminate checkbox's dash. */
export const dash = <Msg>(h: Draws<Msg>, ...extra: ReadonlyArray<SxStyles>) =>
  icon(h, [path(h, "M4 8h8")], ...extra);

/** The X of a close or dismiss button. */
export const close = <Msg>(h: Draws<Msg>) => icon(h, [path(h, "m4 4 8 8"), path(h, "m12 4-8 8")]);

/** A date picker's calendar. */
export const calendar = <Msg>(h: Draws<Msg>) =>
  icon(
    h,
    [
      path(h, "M2.5 4.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"),
      path(h, "M2.5 7h11"),
      path(h, "M5.5 2v3"),
      path(h, "M10.5 2v3"),
    ],
    styles.quiet,
  );

/** The plus of a button that adds a step; `dash` is its minus. */
export const plus = <Msg>(h: Draws<Msg>) => icon(h, [path(h, "M4 8h8"), path(h, "M8 4v8")]);

/** A two-headed arrow, which stands in for the pointer while a drag changes a number. */
export const scrub = <Msg>(h: Draws<Msg>) =>
  icon(h, [path(h, "M2 8h12"), path(h, "m5 5-3 3 3 3"), path(h, "m11 5 3 3-3 3")]);
