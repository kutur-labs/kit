// Form: effect/ui/kit's Form, drawn. Its fields one under the other, and a row for its actions.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiForm from "effect/ui/kit/Form";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { actions, root } from "./form.css.ts";

export { Form } from "effect/ui/kit/Form";

/** What `Form`'s view gets: its parts. */
export type FormParts = Component.Headless.Parts<typeof UiForm.Form>;

/**
 * The `<form>`. effect/ui/kit reports a submit with the values of its named controls and then
 * focuses the first invalid one, so the browser shows no messages of its own.
 *
 * Its method is `dialog`: sent before its component is live, it stays on the page and keeps what
 * was typed, where a form without a method puts the values into the address. A form that the browser
 * is to send names its method, also a search form in an instance that waits for its Layer:
 * `.attrs({ method: "get", action: "/search" })`.
 */
export const FormRoot = <Msg>(
  h: Html.H<Msg>,
  form: Pick<FormParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "form", root, { override: options.style, part: form.root }).attr("method", "dialog");

/** A `<div>` for the form's buttons, and an `<output>` that reports a submit beside them. */
export const FormActions = <Msg>(
  h: Pick<Html.H<Msg>, "div">,
  options: Recipe.Options<typeof actions> = {},
) => Style.on(h, "div", actions, { override: options.style });
