// Form: a column of fields over a row of actions. A submit reports the values of its named
// controls. Two components of one kind side by side each take a `key` in their options.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/effect-ui/form";

export const Invite = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ name: string; email: string }>,
  on: Readonly<{ typed: (name: "name" | "email", value: string) => Msg; submitted: Msg }>,
) =>
  Form(h, {
    onEmit: () => on.submitted,
    view: (form) =>
      FormRoot(h, form).children(
        Field(h, {
          key: "name",
          props: {},
          view: (field) =>
            FieldRoot(h, field).children(
              FieldLabel(h, field).children("Name"),
              FieldInput(h, field, {
                props: { value: model.name },
                onUpdate: (event) => on.typed("name", event.value),
              }).attrs({ name: "name", autocomplete: "name" }),
            ),
        }),
        Field(h, {
          key: "email",
          props: {},
          view: (field) =>
            FieldRoot(h, field).children(
              FieldLabel(h, field).children("Email"),
              FieldInput(h, field, {
                props: { value: model.email },
                onUpdate: (event) => on.typed("email", event.value),
              }).attrs({ type: "email", name: "email", autocomplete: "email" }),
            ),
        }),
        FormActions(h).children(
          Button(h, { variant: "solid", props: { type: "submit" } }).children("Send invite"),
        ),
      ),
  });
