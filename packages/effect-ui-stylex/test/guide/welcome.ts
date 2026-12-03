// A whole page: its head puts the page's look on `<html>` and `<body>`, and its view draws a
// field and a button.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { bodyClass, htmlClass } from "./page.ts";

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "20rem",
    paddingBlock: space.x8,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({ Typed: { name: Schema.String }, Saved: {} });

export const Welcome = Html.component({
  name: "Welcome",
  model: Schema.Struct({ name: Schema.String, saved: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ name: "", saved: null }),

  update: {
    Typed: ($, { name }) => $.evolve({ name }),
    Saved: ($) => $.evolve({ saved: $.model.name }),
  },

  head: () => [
    Head.title("Welcome"),
    HtmlHead.lang("en"),
    HtmlHead.htmlClass(htmlClass),
    HtmlHead.bodyClass(bodyClass),
  ],

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: {},
        view: (field) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Name"),
            FieldInput(h, field, {
              props: { value: model.name },
              onUpdate: ({ value }) => Message.Typed({ name: value }),
            }).attrs({ name: "name", autocomplete: "name" }),
          ),
      }),
      Button(h, { variant: "solid", tone: "accent", onPress: Message.Saved() }).children("Save"),
      h.output.children(model.saved === null ? "Not saved yet." : `Saved as ${model.saved}.`),
    ),
});
