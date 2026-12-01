// The Field page: a label, a control, a description and an error as one stack, its sizes and
// its states.

import type { Size } from "@kutur-kit/effect-ui/looks";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui/field";
import { InputClear } from "@kutur-kit/effect-ui/input";
import { space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { At, Globe, Lock, User, pageHeader, section, stack } from "../kit.ts";

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const s = stylex.create({
  narrow: { inlineSize: "100%", maxInlineSize: "20rem" },
  form: { display: "grid", gap: space.x5, inlineSize: "100%", maxInlineSize: "20rem" },
  end: { justifySelf: "end" },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
    alignItems: "start",
    inlineSize: "100%",
  },
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  },
});

const FieldPageMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  ClearedEmail: {},
  PressedContinue: {},
});

/** Field's page. */
export const FieldPage = Html.component({
  name: "FieldPage",
  model: Schema.Struct({ name: Schema.String, email: Schema.String, sent: Schema.Boolean }),
  message: FieldPageMessage,
}).make({
  init: () => ({ name: "Ada Lovelace", email: "", sent: false }),

  update: {
    TypedName: ($, { value }) => $.evolve({ name: value }),
    TypedEmail: ($, { value }) => $.evolve({ email: value }),
    ClearedEmail: ($) => $.evolve({ email: "" }),
    PressedContinue: ($) => $.evolve({ sent: true }),
  },

  view: (h, model) => {
    // Wrong once the form was sent without an address in it.
    const wrong = model.sent && !model.email.includes("@");

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/field",
        title: "Field",
        lead: "The elements of @effect/ui-kit's Field, drawn: a label and a caption that start where the icon in the control's cap does, a gap from it, and are quiet by their weight and color, not their size.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A label, a control and a caption",
          caption:
            "The label names the control and the description describes it. Both are indented by the cap, so the three lines and the icon share one edge.",
          code: "FieldRoot(h, field).children(FieldLabel(h, field), FieldInput(h, field, …), FieldDescription(h, field))",
        },
        Field(h, {
          key: "name",
          props: { described: true, filled: model.name !== "" },
          view: (field) =>
            FieldRoot(h, field, { style: s.narrow }).children(
              FieldLabel(h, field).children("Name"),
              FieldInput(h, field, {
                props: { value: model.name },
                onUpdate: ({ value }) => FieldPageMessage.TypedName({ value }),
                leading: User(h),
              }).attrs({ name: "name", autocomplete: "name" }),
              FieldDescription(h, field).children("As it appears on invoices."),
            ),
        }),
      ),

      section(
        h,
        {
          id: "error",
          heading: "An error",
          caption:
            "While the field is invalid its edge and its focus ring take the danger color, and the error is announced under it. Press Continue with no address to see it.",
          code: "FieldError(h, field)?.children(message)",
        },
        h.div.attrs(stylex.attrs(s.form)).children(
          Field(h, {
            key: "email",
            props: {
              invalid: model.sent ? wrong : undefined,
              described: true,
              filled: model.email !== "",
            },
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Email"),
                FieldInput(h, field, {
                  props: { value: model.email },
                  onUpdate: ({ value }) => FieldPageMessage.TypedEmail({ value }),
                  leading: At(h),
                  trailing: InputClear(h, {
                    label: "Clear the email",
                    hidden: model.email === "",
                    onPress: FieldPageMessage.ClearedEmail(),
                  }),
                }).attrs({
                  type: "email",
                  name: "email",
                  autocomplete: "email",
                  placeholder: "ada@example.com",
                }),
                FieldDescription(h, field).children("We only use it to sign you in."),
                FieldError(h, field)?.children("Enter an email address."),
              ),
          }),
          Button(h, {
            variant: "solid",
            style: s.end,
            onPress: FieldPageMessage.PressedContinue(),
          }).children("Continue"),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The root takes the size, and the label, the control and the caption follow: each is indented by that size's cap.",
          code: 'FieldRoot(h, field, { size: "lg" })',
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          sizes.map(({ size, label }) =>
            Field(h, {
              key: size,
              props: { described: true, filled: true },
              view: (field) =>
                FieldRoot(h, field, { size }).children(
                  FieldLabel(h, field).children(label),
                  FieldInput(h, field, {
                    props: { value: "example.com" },
                    leading: Globe(h),
                  }).attr("readonly", ""),
                  FieldDescription(h, field).children("The cap sets the indent."),
                ),
            }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "States",
          caption:
            "An invalid field's edge and focus ring take the danger color, and its error says why. A disabled field dims its control and hides its error. Its label and description still read.",
          code: "Field(h, { props: { invalid, disabled, described: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.pair)).children(
          Field(h, {
            key: "invalid",
            props: { invalid: true, filled: true },
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Domain"),
                FieldInput(h, field, {
                  props: { value: "engine example" },
                  leading: Globe(h),
                }).attr("readonly", ""),
                FieldError(h, field)?.children("A domain has no spaces."),
              ),
          }),
          Field(h, {
            key: "disabled",
            props: { disabled: true, described: true, filled: true },
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Plan"),
                FieldInput(h, field, { props: { value: "Enterprise" }, leading: Lock(h) }),
                FieldDescription(h, field).children("Set by your organisation."),
              ),
          }),
        ),
      ),
    );
  },
});
