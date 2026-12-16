// A whole page: its head puts the page's look on `<html>` and `<body>`, and its view draws a
// field and a button.

import { Button } from "@kutur-kit/effect-ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui/field";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { head } from "./page.ts";
import { page } from "./welcome.css.ts";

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

  head: () => [Head.title("Welcome"), HtmlHead.lang("en"), ...head],

  view: (h, model) =>
    // `Style.on` makes the element for a look of the app's own.
    Style.on(h, "main", page).children(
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
