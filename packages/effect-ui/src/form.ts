// Form: effect/ui/kit's Form, drawn. Its fields one under the other, and a row for its actions.

import type { Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Form from "effect/ui/kit/Form";

import * as stylex from "@stylexjs/stylex";

import { space } from "./tokens.stylex.ts";

export { Form } from "effect/ui/kit/Form";

/** What `Form`'s view gets: its parts. */
export type FormParts = Component.Headless.Parts<typeof Form.Form>;

const s = stylex.create({
  // A column: fields and fieldsets a step further apart than a field's own parts. Another layout,
  // such as a field and its button on one line, is a `style`.
  root: { display: "grid", gap: space.x5, minInlineSize: 0, margin: 0 },
  // The buttons that act on the form, and what a submit reports beside them. They wrap where
  // they do not fit.
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 },
});

/**
 * The `<form>`. effect/ui/kit reports a submit with the values of its named controls and then
 * focuses the first invalid one, so the browser shows no messages of its own.
 */
export const FormRoot = <Msg>(
  h: Html.H<Msg>,
  form: Pick<FormParts, "root">,
  options: Styled = {},
) => form.root(h.form.attrs(stylex.attrs(s.root, options.style)));

/** A `<div>` for the form's buttons, and an `<output>` that reports a submit beside them. */
export const FormActions = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(s.actions, options.style));
