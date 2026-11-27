import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  form: { display: "grid", gap: space.lg, inlineSize: "100%", maxInlineSize: "20rem" },
  // A label over its input, for an input that needs no Field.
  field: {
    display: "grid",
    gap: space.xs,
    color: color.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.sm,
  },
  search: { display: "grid", gap: space.xs },
  status: {
    color: color.muted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    overflowWrap: "anywhere",
  },
});

const InputDemoMessage = UiSchema.TaggedEnum({
  UpdatedEmail: { value: Schema.String },
  UpdatedSearch: { value: Schema.String },
});

const InputDemo = Html.component({
  name: "InputDemo",
  model: Schema.Struct({ email: Schema.String, search: Schema.String }),
  message: InputDemoMessage,
}).make({
  init: () => ({ email: "", search: "" }),
  update: {
    UpdatedEmail: ($, { value }) => $.evolve({ email: value }),
    UpdatedSearch: ($, { value }) => $.evolve({ search: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.form)).children(
          // Inside the theme's Field the input takes the field's label, description and invalid
          // edge.
          Field(h, {
            props: {
              invalid: model.email !== "" && !model.email.includes("@"),
              filled: model.email !== "",
              described: true,
            },
            view: (field) =>
              field.root(h.div).children(
                field.label(h.label).children("Email"),
                Input(h, {
                  element: field.control(h.input),
                  props: { value: model.email },
                  onUpdate: ({ value }) => InputDemoMessage.UpdatedEmail({ value }),
                }).attrs({ type: "email", name: "email", placeholder: "you@example.com" }),
                field.description(h.p).children("We write once a month."),
                field.error(h.div)?.children("An email address has an @ in it."),
              ),
          }),
          // The status stands outside the label, whose text is the input's name.
          h.div.class(sx(styles.search)).children(
            h.label.class(sx(styles.field)).children(
              "Search",
              Input(h, {
                props: { value: model.search },
                onUpdate: ({ value }) => InputDemoMessage.UpdatedSearch({ value }),
              }).attrs({ type: "search", name: "search", placeholder: "Poems, notes, people" }),
            ),
            h.output
              .class(sx(styles.status))
              .children(
                model.search === "" ? "Nothing searched yet." : `Searching for “${model.search}”.`,
              ),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Read-only and disabled",
          caption:
            "A readonly attribute of yours draws the input as a well, which still takes focus. A disabled input is dimmed and skipped by Tab.",
          code: 'Input(h, { props: { value } }).attr("readonly", "")',
        },
        canvas(h, "states").children(
          h.div
            .class(sx(styles.form))
            .children(
              h.label
                .class(sx(styles.field))
                .children(
                  "Handle, chosen when you joined",
                  Input(h, { props: { value: "reader" } }).attrs({ name: "handle", readonly: "" }),
                ),
              h.label
                .class(sx(styles.field))
                .children(
                  "Invite code, for new accounts",
                  Input(h, { props: { value: "", disabled: true } }).attr("name", "invite"),
                ),
            ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A single-line text field whose value lives in your Model.",
  page: (h) => InputDemo(h, {}),
};
