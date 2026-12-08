// Fieldset: the elements of effect/ui/kit's Fieldset, drawn. A group of fields under a legend,
// with no frame: the legend heads the group and space sets it apart from the next.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiFieldset from "effect/ui/kit/Fieldset";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { legend, root } from "./fieldset.css.ts";

export { Fieldset } from "effect/ui/kit/Fieldset";

/** What `Fieldset`'s view gets: its parts, and its state as plain values. */
export type FieldsetParts = Component.Headless.Parts<typeof UiFieldset.Fieldset>;

/**
 * The `<fieldset>` around the legend and the fields. `size` is the size of every field inside:
 * its labels, controls and captions, and the legend's indent.
 */
export const FieldsetRoot = <Msg>(
  h: Html.H<Msg>,
  fieldset: Pick<FieldsetParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "fieldset", root, {
    props: { size: options.size },
    override: options.style,
    part: fieldset.root,
  });

/**
 * The `<div>` that names the group, which the `<fieldset>` is labelled by. It stays as it is in
 * a disabled fieldset, where each control dims itself: what the group is for should still read.
 */
export const FieldsetLegend = <Msg>(
  h: Html.H<Msg>,
  fieldset: Pick<FieldsetParts, "legend">,
  options: Recipe.Options<typeof legend> = {},
) => Style.on(h, "div", legend, { override: options.style, part: fieldset.legend });
