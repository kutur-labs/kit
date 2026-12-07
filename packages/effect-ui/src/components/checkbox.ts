// Checkbox: the elements of effect/ui/kit's Checkbox, drawn. Each takes the view's `h` and the
// parts `Checkbox` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiCheckbox from "effect/ui/kit/Checkbox";

import * as Style from "@kutur-kit/strict-css/Style";

import { Check, Minus } from "../design/icons.ts";
import { indicator, root } from "./checkbox.css.ts";

export { Checkbox } from "effect/ui/kit/Checkbox";

/** What `Checkbox`'s view gets: its parts, and its state as plain values. */
export type CheckboxParts = Component.Headless.Parts<typeof UiCheckbox.Checkbox>;

/**
 * The `<span>` inside the box, with its mark: a tick while checked, a dash while indeterminate.
 * It is drawn in every state, so the mark can wipe in.
 */
export const CheckboxIndicator = <Msg>(
  h: Html.H<Msg>,
  checkbox: Pick<CheckboxParts, "indicator" | "checked" | "indeterminate">,
  options: Recipe.Options<typeof indicator, "shown"> = {},
) =>
  Style.on(h, "span", indicator, {
    props: { shown: checkbox.checked || checkbox.indeterminate },
    override: options.style,
    part: checkbox.indicator,
  }).children(checkbox.indeterminate ? Minus(h) : Check(h));

/** The `<button>` a part is given, for an option that takes one more part. */
type Lent<Msg> = Style.Lend<Html.H<Msg>["button"]>;

/**
 * The box, the line square, with its indicator inside: a field's fill in a hairline at rest, the
 * accent once ticked or indeterminate. Name it with a `<label>` whose `for` is its id, in
 * `choice.row` beside it. `part` is another part the box goes through first, as a field's
 * `control`.
 */
export const CheckboxRoot = <Msg>(
  h: Html.H<Msg>,
  checkbox: Pick<
    CheckboxParts,
    "root" | "indicator" | "checked" | "indeterminate" | "disabled" | "readOnly"
  >,
  options: Recipe.Options<typeof root, "on" | "readOnly" | "disabled"> & {
    readonly part?: ((element: Lent<Msg>) => Lent<Msg>) | undefined;
  } = {},
) =>
  Style.on(h, "button", root, {
    props: {
      on: checkbox.checked || checkbox.indeterminate,
      invalid: options.invalid,
      readOnly: checkbox.readOnly,
      disabled: checkbox.disabled,
    },
    override: options.style,
    part: (element) => checkbox.root(options.part === undefined ? element : options.part(element)),
  }).children(CheckboxIndicator(h, checkbox));
