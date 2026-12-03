// Form: a column of fields over a row of actions. A submit reports the values of its named
// controls.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/effect-ui-stylex/form";

export const Invite = <Msg>(
  h: Html.H<Msg>,
  email: string,
  on: Readonly<{ typed: (email: string) => Msg; submitted: Msg }>,
) =>
  Form(h, {
    onEmit: () => on.submitted,
    view: (form) =>
      FormRoot(h, form).children(
        Field(h, {
          props: {},
          view: (field) =>
            FieldRoot(h, field).children(
              FieldLabel(h, field).children("Email"),
              FieldInput(h, field, {
                props: { value: email },
                onUpdate: (event) => on.typed(event.value),
              }).attrs({ type: "email", name: "email" }),
            ),
        }),
        FormActions(h).children(
          Button(h, { variant: "solid", props: { type: "submit" } }).children("Send invite"),
        ),
      ),
  });
