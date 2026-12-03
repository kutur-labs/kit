// Field: a label, an input, a description and an error as one stack. The error shows while the
// field is invalid.

import type { Html } from "effect/ui/html";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";

export const Email = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ email: string; invalid: boolean }>,
  typed: (email: string) => Msg,
) =>
  Field(h, {
    props: { invalid: model.invalid, described: true },
    view: (field) =>
      FieldRoot(h, field).children(
        FieldLabel(h, field).children("Email"),
        FieldInput(h, field, {
          props: { value: model.email },
          onUpdate: (event) => typed(event.value),
        }).attrs({ type: "email", name: "email", autocomplete: "email" }),
        FieldDescription(h, field).children("We only use it to sign you in."),
        FieldError(h, field)?.children("Enter an email address."),
      ),
  });
