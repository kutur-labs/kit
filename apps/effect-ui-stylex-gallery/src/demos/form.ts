import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Form } from "@kutur-kit/effect-ui-stylex-theme/form";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // The theme sets nothing on a form: its layout is the app's.
  stacked: { display: "grid", gap: space.lg, inlineSize: "100%", maxInlineSize: "24rem" },
  actions: { display: "flex", alignItems: "center", gap: space.md },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  // One line: the field takes the room the button leaves.
  inline: { display: "flex", alignItems: "flex-end", gap: space.sm, inlineSize: "100%" },
  search: { display: "grid", gap: space.md, inlineSize: "100%", maxInlineSize: "24rem" },
  grows: { flexGrow: 1 },
});

const Primary = Button.restyle(Button.primary);

// The app's one-line forms, laid out once.
const Inline = Form.restyle({ root: styles.inline });

const Fields = Schema.Record(Schema.String, Schema.String);

const FormDemoMessage = UiSchema.TaggedEnum({
  SubmittedSignUp: { fields: Fields },
  SubmittedSearch: { fields: Fields },
});

const FormDemo = Html.component({
  name: "FormDemo",
  model: Schema.Struct({
    // What the last submit found missing, and who it signed up when nothing was.
    missing: Schema.Struct({ name: Schema.Boolean, email: Schema.Boolean }),
    signedUp: Schema.NullOr(Schema.String),
    // What the last search says it looked for.
    searched: Schema.NullOr(Schema.String),
  }),
  message: FormDemoMessage,
}).make({
  init: () => ({ missing: { name: false, email: false }, signedUp: null, searched: null }),
  update: {
    // The browser keeps what is typed. The form reads it on submit, and this checks it then.
    SubmittedSignUp: ($, { fields }) => {
      const name = (fields["name"] ?? "").trim();
      const email = (fields["email"] ?? "").trim();
      const missing = { name: name === "", email: !email.includes("@") };

      return $.evolve({
        missing,
        signedUp: missing.name || missing.email ? null : `${name}, ${email}`,
      });
    },
    SubmittedSearch: ($, { fields }) => {
      const query = (fields["query"] ?? "").trim();

      return $.evolve({
        searched: query === "" ? "Searched for every poem" : `Searched for “${query}”`,
      });
    },
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        Form(h, {
          key: "sign-up",
          onEmit: ({ fields }) => FormDemoMessage.SubmittedSignUp({ fields }),
          view: (form) =>
            form.root(h.form.class(sx(styles.stacked))).children(
              Field(h, {
                key: "name",
                props: { invalid: model.missing.name },
                view: (field) =>
                  field
                    .root(h.div)
                    .children(
                      field.label(h.label).children("Name"),
                      field.control(Field.input(h)).attrs({ name: "name", autocomplete: "name" }),
                      field.error(h.div)?.children("Enter your name."),
                    ),
              }),
              Field(h, {
                key: "email",
                props: { invalid: model.missing.email },
                view: (field) =>
                  field.root(h.div).children(
                    field.label(h.label).children("Email"),
                    field.control(Field.input(h)).attrs({
                      name: "email",
                      autocomplete: "email",
                      inputmode: "email",
                    }),
                    field
                      .error(h.div)
                      ?.children("Enter an email address, such as ada@example.com."),
                  ),
              }),
              h.div.class(sx(styles.actions)).children(
                // Button writes its own `type`, a plain button's unless the prop names another.
                Primary(h, { props: { type: "submit" } }).children("Sign up"),
                h.output
                  .class(sx(styles.status))
                  .children(model.signedUp === null ? "" : `Signed up ${model.signedUp}`),
              ),
            ),
        }),
      ),
      example(
        h,
        {
          heading: "Laid out once",
          caption:
            "A layer on the root gives every form drawn with it one layout: here a field and its button on a line.",
          code: "Form.restyle({ root: styles.inline })",
        },
        canvas(h, "inline").children(
          h.div.class(sx(styles.search)).children(
            Inline(h, {
              key: "search",
              onEmit: ({ fields }) => FormDemoMessage.SubmittedSearch({ fields }),
              view: (form) =>
                form.root(h.form.attr("role", "search")).children(
                  Field(h, {
                    key: "query",
                    view: (field) =>
                      field
                        .root(h.div.class(sx(styles.grows)))
                        .children(
                          field.label(h.label).children("Search the poems"),
                          field.control(Field.input(h)).attrs({ name: "query", type: "search" }),
                        ),
                  }),
                  Button(h, { props: { type: "submit" } }).children("Search"),
                ),
            }),
            h.output.class(sx(styles.status)).children(model.searched ?? "Nothing searched yet"),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary:
    "Reports a submit with the values of its named controls, and focuses the first invalid one.",
  page: (h) => FormDemo(h, {}),
};
