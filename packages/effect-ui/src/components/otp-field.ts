// OTPField: the elements of effect/ui/kit's OTPField, drawn. A row of slots, each a field's box
// as wide as it is tall, with one character in its middle.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiOTPField from "effect/ui/kit/OTPField";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { input, root } from "./otp-field.css.ts";

export { OTPField } from "effect/ui/kit/OTPField";

/** What `OTPField`'s view gets: its parts, and its state as plain values. */
export type OTPFieldParts = Component.Headless.Parts<typeof UiOTPField.OTPField>;

/**
 * The `<div>` around the slots, which effect/ui/kit gives `role="group"`. Name it with a
 * `<label>` whose `for` is the field's `id` prop, such as a `FieldLabel` of a `Field` with the
 * same `id`: it focuses the first slot, and names each slot with its place, as "2 of 6". Give
 * the label an id and the root `aria-labelledby` with it, for a page the server renders: the
 * field would otherwise name the root once mounted, and change the page under hydration.
 */
export const OTPFieldRoot = <Msg>(
  h: Html.H<Msg>,
  otpField: Pick<OTPFieldParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size },
    override: options.style,
    part: otpField.root,
  });

/** One slot, the `index`th from 0. While the code is `invalid`, each slot says so to a reader. */
export const OTPFieldInput = <Msg>(
  h: Html.H<Msg>,
  otpField: Pick<OTPFieldParts, "input" | "disabled">,
  index: number,
  options: Recipe.Options<typeof input, "disabled"> = {},
) =>
  Style.on(h, "input", input, {
    props: { invalid: options.invalid, disabled: otpField.disabled },
    override: options.style,
    part: (element) => otpField.input({ element, index }),
  })
    .key(String(index))
    .attr("aria-invalid", options.invalid === true ? "true" : undefined);
