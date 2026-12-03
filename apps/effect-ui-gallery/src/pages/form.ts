// The Form page: a form that reports a submit and focuses its first invalid field, and one laid
// out on a line.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
  type FieldParts,
} from "@kutur-kit/effect-ui-stylex/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/effect-ui-stylex/form";
import { field as fieldLook } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { At, Search, User, pageHeader, section, stack } from "../kit.ts";

const s = stylex.create({
  narrow: { display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "22rem" },
  // One line: the field takes the room the button leaves, and the button stands on its line.
  inline: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "end",
    gap: space.x2,
    inlineSize: "100%",
    maxInlineSize: "28rem",
  },
  // The actions at the form's end, the main one last.
  end: { justifyContent: "flex-end" },
});

const Name = Schema.Literals(["name", "email", "query"]);

type Name = typeof Name.Type;

const Message = UiSchema.TaggedEnum({
  Typed: { name: Name, value: Schema.String },
  SubmittedSignUp: { fields: Schema.Record(Schema.String, Schema.String) },
  SubmittedSearch: { fields: Schema.Record(Schema.String, Schema.String) },
});

/** Form's page. */
export const FormPage = Html.component({
  name: "FormPage",
  model: Schema.Struct({
    typed: Schema.Record(Name, Schema.String),
    // What the last submit found missing, and who it signed up when nothing was.
    missing: Schema.Struct({ name: Schema.Boolean, email: Schema.Boolean }),
    signedUp: Schema.NullOr(Schema.String),
    searched: Schema.NullOr(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({
    typed: { name: "", email: "", query: "" },
    missing: { name: false, email: false },
    signedUp: null,
    searched: null,
  }),

  update: {
    Typed: ($, { name, value }) => $.evolve({ typed: { ...$.model.typed, [name]: value } }),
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
        searched: query === "" ? "Searched everything." : `Searched for “${query}”.`,
      });
    },
  },

  view: (h, model) => {
    const text = (
      field: Pick<FieldParts, "control" | "invalid" | "disabled">,
      name: Name,
      glyph: typeof User,
    ) =>
      FieldInput(h, field, {
        props: { value: model.typed[name] },
        onUpdate: ({ value }) => Message.Typed({ name, value }),
        leading: glyph(h),
      }).attr("name", name);

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/form",
        title: "Form",
        lead: "effect/ui/kit's Form, drawn: its fields one under the other and its actions in a row. It reports a submit with the values of its named controls, and then focuses the first invalid one.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Submit and check",
          caption:
            "Sign up with no name or no address: each field says what is wrong, and focus goes to the first. The button submits, and so does Enter in a field.",
          code: 'FormRoot(h, form).children(…fields, FormActions(h).children(Button(h, { props: { type: "submit" } })))',
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          Form(h, {
            key: "sign-up",
            onEmit: ({ fields }) => Message.SubmittedSignUp({ fields }),
            view: (form) =>
              FormRoot(h, form).children(
                Field(h, {
                  key: "name",
                  props: { invalid: model.missing.name || undefined },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Name"),
                      text(field, "name", User).attr("autocomplete", "name"),
                      FieldError(h, field)?.children("Enter your name."),
                    ),
                }),
                Field(h, {
                  key: "email",
                  props: { invalid: model.missing.email || undefined, described: true },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Email"),
                      text(field, "email", At).attrs({
                        type: "email",
                        autocomplete: "email",
                        placeholder: "ada@example.com",
                      }),
                      FieldDescription(h, field).children("We only use it to sign you in."),
                      FieldError(h, field)?.children("Enter an email address."),
                    ),
                }),
                FormActions(h, { style: s.end }).children(
                  h.output
                    .attrs(stylex.attrs(fieldLook.caption))
                    .children(model.signedUp === null ? "" : `Signed up ${model.signedUp}.`),
                  Button(h, { variant: "solid", props: { type: "submit" } }).children("Sign up"),
                ),
              ),
          }),
        ),
      ),

      section(
        h,
        {
          id: "inline",
          heading: "On one line",
          caption:
            "A style on the root lays a form out as the page needs: here a field and its button, which stands on the field's line at the field's height.",
          code: "FormRoot(h, form, { style: s.inline })",
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          Form(h, {
            key: "search",
            onEmit: ({ fields }) => Message.SubmittedSearch({ fields }),
            view: (form) =>
              FormRoot(h, form, { style: s.inline })
                .attr("role", "search")
                .children(
                  Field(h, {
                    key: "query",
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("Search the docs"),
                        text(field, "query", Search).attr("type", "search"),
                      ),
                  }),
                  Button(h, { props: { type: "submit" } }).children("Search"),
                ),
          }),
          h.output
            .attrs(stylex.attrs(fieldLook.caption))
            .children(model.searched ?? "Nothing searched yet."),
        ),
      ),
    );
  },
});
