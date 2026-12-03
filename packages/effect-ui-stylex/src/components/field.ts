// Field: the elements of effect/ui/kit's Field, drawn. Each takes the view's `h` and the parts
// `Field` hands its view, applies its own part and returns the builder.

import type { Size } from "../design/looks.ts";
import type { Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Field from "effect/ui/kit/Field";

import * as stylex from "@stylexjs/stylex";

import { field as look, sizes } from "../design/looks.ts";
import { Input, type InputOptions } from "./input.ts";

export { Field, fieldValidationProps } from "effect/ui/kit/Field";

/** What `Field`'s view gets: its parts, and its state as plain values. */
export type FieldParts = Component.Headless.Parts<typeof Field.Field>;

/**
 * The `<div>` around a field's parts, a gap apart. `size` is the size of all of them: the label
 * and the caption are indented to where an icon in the control's cap starts, which the control's
 * size sets.
 */
export const FieldRoot = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the field, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  field.root(
    h.div.attrs(
      stylex.attrs(look.root, options.size !== undefined && sizes[options.size], options.style),
    ),
  );

/**
 * The `<label>` that names the control. It stays as it is in a disabled field, where the control
 * alone is dimmed: what the field is for should still read.
 */
export const FieldLabel = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "label">,
  options: Styled = {},
) => field.label(h.label.attrs(stylex.attrs(look.label, options.style)));

/** The `<p>` that explains the field, which the control is described by. */
export const FieldDescription = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "description">,
  options: Styled = {},
) => field.description(h.p.attrs(stylex.attrs(look.caption, options.style)));

/**
 * The `<p>` that says what is wrong, in the danger color. `undefined` while the field is valid
 * or disabled, as effect/ui/kit draws none then.
 */
export const FieldError = <Msg>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "error">,
  options: Styled = {},
) => field.error(h.p.attrs(stylex.attrs(look.caption, look.error, options.style)));

/**
 * An `Input` as the field's control: it takes the field's id, its description and its error,
 * and the danger edge while the field is invalid. Call it as you would `Input`.
 */
export const FieldInput = <Msg, R = never>(
  h: Html.H<Msg>,
  field: Pick<FieldParts, "control" | "invalid" | "disabled">,
  options: InputOptions<Msg, R>,
) =>
  Input(h, {
    ...options,
    element: field.control(options.element ?? h.input),
    // A disabled field keeps its verdict and shows none: effect/ui/kit hides its error too.
    invalid: field.invalid && !field.disabled,
    props: { ...options.props, disabled: options.props.disabled === true || field.disabled },
  });
