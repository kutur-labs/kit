import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Fieldset } from "@kutur-kit/effect-ui-stylex-theme/fieldset";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  form: { display: "grid", gap: space.xl, inlineSize: "100%", maxInlineSize: "24rem" },
});

const FieldsetDemoMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
});

const FieldsetDemo = Html.component({
  name: "FieldsetDemo",
  model: Schema.Struct({ name: Schema.String }),
  message: FieldsetDemoMessage,
}).make({
  init: () => ({ name: "" }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.form)).children(
          Fieldset(h, {
            key: "contact",
            view: (fieldset) =>
              fieldset.root(h.fieldset).children(
                fieldset.legend(h.legend).children("Contact"),
                Field(h, {
                  key: "name",
                  props: { filled: model.name !== "", described: true },
                  view: (field) =>
                    field.root(h.div).children(
                      field.label(h.label).children("Name"),
                      Input(h, {
                        element: field.control(h.input),
                        props: { value: model.name },
                        onUpdate: ({ value }) => FieldsetDemoMessage.UpdatedName({ value }),
                      }).attr("name", "name"),
                      field
                        .description(h.p)
                        .children(
                          model.name === ""
                            ? "How we address our answer."
                            : `We will write to ${model.name}.`,
                        ),
                    ),
                }),
                // A <textarea> keeps its own value, so the helper draws it with the Input's look.
                Field(h, {
                  key: "note",
                  view: (field) =>
                    field
                      .root(h.div)
                      .children(
                        field.label(h.label).children("Note"),
                        field.control(Field.textarea(h)).attrs({ name: "note", rows: "3" }),
                      ),
                }),
              ),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption:
            "A disabled fieldset dims its legend and disables every control inside, and each Field dims its own parts.",
          code: "Fieldset(h, { props: { disabled: true }, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.form)).children(
            Fieldset(h, {
              key: "delivery",
              props: { disabled: true },
              view: (fieldset) =>
                fieldset.root(h.fieldset).children(
                  // The usual <div> works as a legend too: the root is labelled by its id.
                  fieldset.legend(h.div).children("Delivery, from the spring edition"),
                  Field(h, {
                    key: "city",
                    view: (field) =>
                      field.root(h.div).children(
                        field.label(h.label).children("City"),
                        Input(h, {
                          element: field.control(h.input),
                          props: { value: "Kraków", disabled: field.disabled },
                        }).attr("name", "city"),
                      ),
                  }),
                  Field(h, {
                    key: "postcode",
                    view: (field) =>
                      field.root(h.div).children(
                        field.label(h.label).children("Postcode"),
                        Input(h, {
                          element: field.control(h.input),
                          props: { value: "", disabled: field.disabled },
                        }).attr("name", "postcode"),
                      ),
                  }),
                ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Groups related fields under a legend, and can disable them together.",
  page: (h) => FieldsetDemo(h, {}),
};
