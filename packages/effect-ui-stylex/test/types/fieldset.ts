// A Fieldset as an app writes it: compiles only while `FieldsetStyle.styled` keeps `Fieldset`'s
// call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Fieldset } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { FieldsetStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  fieldset: { display: "grid", gap: 12, borderStyle: "none", padding: 0 },
  legend: { fontWeight: 700 },
  dimmed: { opacity: 0.5 },
});

const Section = FieldsetStyle.styled(Fieldset, {
  root: styles.fieldset,
  legend: (state) => [styles.legend, state.disabled && styles.dimmed],
});

const BillingMessage = UiSchema.TaggedEnum({ PressedEdit: {}, PressedSave: {} });

export const Billing = Html.component({
  name: "Billing",
  model: Schema.Struct({ locked: Schema.Boolean }),
  message: BillingMessage,
}).make({
  init: () => ({ locked: true }),
  update: {
    PressedEdit: ($) => $.evolve({ locked: false }),
    PressedSave: ($) => $.evolve({ locked: true }),
  },
  view: (h, model) =>
    Section(h, {
      props: { disabled: model.locked },
      view: (fieldset) =>
        fieldset
          .root(h.fieldset)
          .class("billing")
          .children(
            // Any element is a legend, and the result still chains.
            fieldset.legend(h.h3).attr("lang", "en").children("Billing details"),
            h.input.attr("name", "company"),
            h.button
              .attr("type", "button")
              .on(
                "click",
                fieldset.disabled ? BillingMessage.PressedEdit() : BillingMessage.PressedSave(),
              )
              .children(fieldset.disabled ? "Edit" : "Save"),
          ),
    }),
});
