// A form whose button its own press disables, while the save runs. The button keeps the focus, so
// Enter sends the form again once the save is done. The field is read-only meanwhile.

import { Button } from "@kutur-kit/ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/ui/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/ui/form";
import { Schema } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({
  Typed: { name: Schema.String },
  Submitted: {},
  Saved: { name: Schema.String },
});

/** The save, which the app provides with `SaveName.toLayer`. */
export class SaveName extends Command.Service<SaveName>()("profile/SaveName", {
  args: { name: Schema.String },
  success: Message,
}) {}

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Struct({
    name: Schema.String,
    saving: Schema.Boolean,
    saved: Schema.NullOr(Schema.String),
  }),
  message: Message,
  // Leaving the page cancels the save, so the form that Back brings back waits for none.
  restore: (model) => ({ ...model, saving: false }),
}).make({
  init: () => ({ name: "", saving: false, saved: null }),

  update: {
    Typed: ($, { name }) => $.evolve({ name }),
    // A script's `requestSubmit()` does not go through the button.
    Submitted: ($) =>
      $.model.saving
        ? $.model
        : $.evolve({ saving: true }).run(SaveName.make({ name: $.model.name })),
    Saved: ($, { name }) => $.evolve({ saving: false, saved: name }),
  },

  view: (h, model) =>
    Form(h, {
      onEmit: () => Message.Submitted(),
      view: (form) =>
        FormRoot(h, form).children(
          Field(h, {
            props: {},
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Name"),
                FieldInput(h, field, {
                  props: { value: model.name },
                  onUpdate: ({ value }) => Message.Typed({ name: value }),
                })
                  .attrs({ name: "name", autocomplete: "name" })
                  .attr("readonly", model.saving ? "" : undefined),
              ),
          }),
          FormActions(h).children(
            Button(h, {
              variant: "solid",
              props: { type: "submit", disabled: model.saving, focusableWhenDisabled: true },
            }).children(model.saving ? "Saving…" : "Save"),
            h.output.children(model.saved === null ? "" : `Saved as ${model.saved}.`),
          ),
        ),
    }),
});
