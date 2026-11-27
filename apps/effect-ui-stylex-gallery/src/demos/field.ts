import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  form: { display: "grid", gap: space.xl, inlineSize: "100%", maxInlineSize: "24rem" },
  // A mark and its label. The mark centres itself on the label's first line, so the row aligns to
  // the start.
  choice: { display: "flex", alignItems: "flex-start", gap: space.sm, fontSize: fontSize.md },
});

/** The longest poem the field takes. */
const maxLength = 280;

const FieldDemoMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  UpdatedPoem: { value: Schema.String },
  ToggledTerms: { checked: Schema.Boolean },
});

const FieldDemo = Html.component({
  name: "FieldDemo",
  model: Schema.Struct({ name: Schema.String, poem: Schema.String, terms: Schema.Boolean }),
  message: FieldDemoMessage,
}).make({
  init: () => ({ name: "Ada Lovelace", poem: "", terms: false }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
    UpdatedPoem: ($, { value }) => $.evolve({ poem: value }),
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.form)).children(
          // The field writes the ids: the label names the input, which points at the description
          // and, while the field is invalid, at the error.
          Field(h, {
            key: "name",
            props: {
              invalid: model.name.trim() === "",
              filled: model.name !== "",
              described: true,
            },
            view: (field) =>
              field.root(h.div).children(
                field.label(h.label).children("Name"),
                Input(h, {
                  element: field.control(h.input),
                  props: { value: model.name },
                  onUpdate: ({ value }) => FieldDemoMessage.UpdatedName({ value }),
                }).attrs({ name: "name", autocomplete: "name" }),
                field.description(h.p).children("Shown beside your poems."),
                field.error(h.div)?.children("Enter your name."),
              ),
          }),
          // A control with no component of its own takes the theme's look from Field.textarea.
          Field(h, {
            key: "poem",
            props: {
              invalid: model.poem.length > maxLength,
              filled: model.poem !== "",
              described: true,
            },
            view: (field) =>
              field.root(h.div).children(
                field.label(h.label).children("Poem"),
                field
                  .control(Field.textarea(h))
                  .attrs({ name: "poem", rows: "4", placeholder: "Write a few lines" })
                  .value(model.poem)
                  .on("input", ({ value }) => FieldDemoMessage.UpdatedPoem({ value })),
                field.description(h.p).children(`${model.poem.length} of ${maxLength} characters`),
                field.error(h.div)?.children(`Keep it to ${maxLength} characters.`),
              ),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Another component's control",
          caption:
            "The control is a checkbox's root too. The field gives it its invalid edge, and its label names it.",
          code: "checkbox.root(field.control(h.button))",
        },
        canvas(h, "terms").children(
          Field(h, {
            key: "terms",
            props: { invalid: !model.terms },
            view: (field) =>
              Checkbox(h, {
                props: { checked: model.terms, name: "terms" },
                onEmit: { Toggled: ({ checked }) => FieldDemoMessage.ToggledTerms({ checked }) },
                view: (checkbox) =>
                  field
                    .root(h.div)
                    .children(
                      h.div
                        .class(sx(styles.choice))
                        .children(
                          checkbox
                            .root(field.control(h.button))
                            .children(
                              checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox)),
                            ),
                          field.label(h.label).children("I wrote this poem myself"),
                        ),
                      field.error(h.div)?.children("Confirm the poem is yours to publish it."),
                    ),
              }),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption:
            "The field disables its control and dims its label. A disabled field shows no error, invalid or not.",
          code: "Field(h, { props: { disabled: true, invalid: true }, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.form)).children(
            Field(h, {
              key: "pen-name",
              props: { disabled: true, invalid: true },
              view: (field) =>
                field
                  .root(h.div)
                  .children(
                    field.label(h.label).children("Pen name, from the spring edition on"),
                    Input(h, { element: field.control(h.input), props: { value: "" } }),
                    field.error(h.div)?.children("Enter a pen name."),
                  ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Joins a control to its label, its description and its error.",
  page: (h) => FieldDemo(h, {}),
};
