// Field: the elements of effect/ui/kit's Field, drawn. Each takes the view's `h` and the parts
// `Field` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiField from "effect/ui/kit/Field";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { description, error, label, root } from "./field.css.ts";
import { Input, type InputOptions } from "./input.ts";

export { Field, fieldValidationProps } from "effect/ui/kit/Field";

/** What `Field`'s view gets: its parts, and its state as plain values. */
export type FieldParts = Component.Headless.Parts<typeof UiField.Field>;

/** The `<div>` around a field's parts, a gap apart. `size` is the size of all of them. */
export const FieldRoot = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size },
    override: options.style,
    part: field.root,
  });

/**
 * The `<label>` that names the control. It stays as it is in a disabled field, where the control
 * alone is dimmed: what the field is for should still read.
 */
export const FieldLabel = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "label", label, { override: options.style, part: field.label });

/**
 * The `<p>` that explains the field, which the control is described by. The field that draws it
 * sets `described: true` in its props: effect/ui/kit points the control at the description from
 * that prop, and fails the field's render without it. The parts have one type whatever the
 * props, so the types cannot say so.
 */
export const FieldDescription = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: field.description });

/**
 * The `<p>` that says what is wrong, in the danger color. `undefined` while the field is valid
 * or disabled, as effect/ui/kit draws none then.
 */
export const FieldError = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "error">,
  options: Recipe.Options<typeof error> = {},
) => Style.on(h, "p", error, { override: options.style, part: field.error });

/**
 * An `Input` as the field's control: it takes the field's id, its description and its error,
 * and the danger edge while the field is invalid. Call it as you would `Input`.
 */
export const FieldInput = <Msg, R = never>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "control" | "invalid" | "disabled">,
  options: Omit<InputOptions<Msg, R>, "part" | "invalid">,
) =>
  Input(h, {
    ...options,
    part: field.control,
    // A disabled field keeps its verdict and shows none: effect/ui/kit hides its error too.
    invalid: field.invalid && !field.disabled,
    props: { ...options.props, disabled: options.props.disabled === true || field.disabled },
  });
