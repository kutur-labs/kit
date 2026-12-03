// Fieldset: the elements of effect/ui/kit's Fieldset, drawn. A group of fields under a legend,
// with no frame: the legend heads the group and space sets it apart from the next.

import type { Size } from "../design/looks.ts";
import type { Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Fieldset from "effect/ui/kit/Fieldset";

import * as stylex from "@stylexjs/stylex";

import { sizes } from "../design/looks.ts";
import { box, color, font, size, space } from "../design/tokens.stylex.ts";

export { Fieldset } from "effect/ui/kit/Fieldset";

/** What `Fieldset`'s view gets: its parts, and its state as plain values. */
export type FieldsetParts = Component.Headless.Parts<typeof Fieldset.Fieldset>;

const s = stylex.create({
  // The fields one under the other, further apart than a field's own parts, so each field reads
  // as one. The browser's frame, padding and minimum width of a <fieldset> go.
  root: {
    display: "grid",
    gap: space.x5,
    minInlineSize: 0,
    margin: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderStyle: "none",
  },
  // The group's name: at the size of the labels under it, set off by weight alone, and indented
  // as they are, so the legend, the labels and the icons in the controls share one edge.
  legend: {
    margin: 0,
    paddingBlock: 0,
    paddingInline: size.cap,
    color: color.fg,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
  },
});

/**
 * The `<fieldset>` around the legend and the fields. `size` is the size of every field inside:
 * its labels, controls and captions, and the legend's indent.
 */
export const FieldsetRoot = <Msg>(
  h: Html.H<Msg>,
  fieldset: Pick<FieldsetParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the fieldset, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  fieldset.root(
    h.fieldset.attrs(
      stylex.attrs(s.root, options.size !== undefined && sizes[options.size], options.style),
    ),
  );

/**
 * The `<div>` that names the group, which the `<fieldset>` is labelled by. It stays as it is in
 * a disabled fieldset, where each control dims itself: what the group is for should still read.
 */
export const FieldsetLegend = <Msg>(
  h: Html.H<Msg>,
  fieldset: Pick<FieldsetParts, "legend">,
  options: Styled = {},
) => fieldset.legend(h.div.attrs(stylex.attrs(s.legend, options.style)));
