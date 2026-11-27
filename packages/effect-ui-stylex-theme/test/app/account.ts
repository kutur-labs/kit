// A form with the theme's Fieldset, Field, Input, NumberField, OTPField and FileDrop, which the
// browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Fieldset } from "@kutur-kit/effect-ui-stylex-theme/fieldset";
import { FileDrop } from "@kutur-kit/effect-ui-stylex-theme/file-drop";
import { Form } from "@kutur-kit/effect-ui-stylex-theme/form";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { NumberField } from "@kutur-kit/effect-ui-stylex-theme/number-field";
import { OTPField } from "@kutur-kit/effect-ui-stylex-theme/otp-field";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";

const styles = stylex.create({
  page: {
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // The theme sets nothing on a form: this app stacks its fieldsets and keeps its fields narrow.
  form: { display: "grid", gap: space.xl, maxInlineSize: "24rem" },
  actions: { display: "flex", gap: space.sm },
});

// The app's forms, laid out once.
const Stacked = Form.restyle({ root: styles.form });

const Primary = Button.restyle(Button.primary);

const AccountMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  UpdatedSeats: { value: Schema.NullOr(Schema.Finite) },
  UpdatedCode: { value: Schema.Redacted(Schema.String) },
  PickedFiles: { names: Schema.Array(Schema.String) },
  Submitted: {},
});

export const Account = Html.component({
  name: "Account",
  props: Schema.Struct({
    // Disables the fieldset, and with it every field inside, and each field after it.
    locked: Schema.Boolean,
    readOnly: Schema.Boolean,
    // Draws each field as invalid before any submit: no name, fewer seats than a team's four, a
    // code short of its six digits and no picture.
    validated: Schema.Boolean,
  }),
  model: Schema.Struct({
    name: Schema.String,
    seats: Schema.NullOr(Schema.Finite),
    code: Schema.Redacted(Schema.String),
    files: Schema.Array(Schema.String),
    submitted: Schema.Boolean,
  }),
  message: AccountMessage,
}).make({
  init: () => ({ name: "", seats: 3, code: Redacted.make("12"), files: [], submitted: false }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
    UpdatedSeats: ($, { value }) => $.evolve({ seats: value }),
    UpdatedCode: ($, { value }) => $.evolve({ code: value }),
    PickedFiles: ($, { names }) => $.evolve({ files: names }),
    Submitted: ($) => $.evolve({ submitted: true }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      Stacked(h, {
        onEmit: () => AccountMessage.Submitted(),
        view: (form) =>
          form.root(h.form).children(
            Fieldset(h, {
              props: { disabled: h.props.locked },
              view: (fieldset) =>
                fieldset.root(h.fieldset).children(
                  fieldset.legend(h.div).children("Profile"),
                  Field(h, {
                    key: "name",
                    props: {
                      invalid: (h.props.validated || model.submitted) && model.name === "",
                      filled: model.name !== "",
                      described: true,
                    },
                    view: (field) =>
                      field.root(h.div).children(
                        field.label(h.label).children("Name"),
                        Input(h, {
                          element: field.control(h.input),
                          props: { value: model.name },
                          onUpdate: ({ value }) => AccountMessage.UpdatedName({ value }),
                        }).attrs({ name: "name", readonly: h.props.readOnly ? "" : undefined }),
                        field.description(h.p).children("Shown on your profile."),
                        field.error(h.div)?.children("Enter your name."),
                      ),
                  }),
                  Field(h, {
                    key: "bio",
                    view: (field) =>
                      field.root(h.div).children(
                        field.label(h.label).children("About you"),
                        field.control(Field.textarea(h)).attrs({
                          name: "bio",
                          rows: "3",
                          readonly: h.props.readOnly ? "" : undefined,
                        }),
                      ),
                  }),
                ),
            }),
            Field(h, {
              key: "seats",
              props: {
                disabled: h.props.locked,
                invalid: (h.props.validated || model.submitted) && (model.seats ?? 0) < 4,
              },
              view: (field) =>
                NumberField(h, {
                  props: {
                    value: model.seats,
                    min: 1,
                    max: 5,
                    name: "seats",
                    locale: "en-US",
                    disabled: field.disabled,
                    readOnly: h.props.readOnly,
                  },
                  onEmit: {
                    Updated: ({ value }) => AccountMessage.UpdatedSeats({ value }),
                    Committed: () => undefined,
                  },
                  view: (numberField) =>
                    numberField
                      .root(field.root(h.div))
                      .children(
                        numberField
                          .scrubArea({ element: h.span })
                          .children(
                            field.label(h.label).children("Seats"),
                            numberField.scrubAreaCursor(h.span)?.children(NumberField.scrub(h)),
                          ),
                        numberField
                          .group(h.div)
                          .children(
                            numberField
                              .decrement({ element: h.button })
                              .children(NumberField.minus(h)),
                            numberField.input(field.control(h.input)),
                            numberField
                              .increment({ element: h.button })
                              .children(NumberField.plus(h)),
                          ),
                      ),
                }),
            }),
            Field(h, {
              key: "code",
              props: {
                disabled: h.props.locked,
                invalid:
                  (h.props.validated || model.submitted) && Redacted.value(model.code).length < 6,
              },
              view: (field) =>
                OTPField(h, {
                  props: {
                    value: model.code,
                    length: 6,
                    name: "code",
                    disabled: field.disabled,
                    readOnly: h.props.readOnly,
                  },
                  onEmit: {
                    Updated: ({ value }) => AccountMessage.UpdatedCode({ value }),
                    Completed: () => undefined,
                    Rejected: () => undefined,
                  },
                  view: (otpField) =>
                    field
                      .root(h.div)
                      .children(
                        field.legend(h.div).children("Verification code"),
                        otpField
                          .root(field.group(h.div))
                          .children(
                            Array.from({ length: otpField.length }, (_, index) =>
                              otpField.input({ element: field.member(h.input), index }),
                            ),
                          ),
                      ),
                }),
            }),
            Field(h, {
              key: "avatar",
              props: {
                disabled: h.props.locked,
                invalid: (h.props.validated || model.submitted) && model.files.length === 0,
                described: true,
              },
              view: (field) =>
                FileDrop(h, {
                  props: { accept: ["image/*"], disabled: field.disabled },
                  onEmit: {
                    Picked: ({ files }) =>
                      AccountMessage.PickedFiles({ names: files.map((file) => file.name) }),
                    Rejected: () => undefined,
                  },
                  view: (fileDrop) =>
                    field
                      .root(h.div)
                      .children(
                        field.label(h.label).children("Picture"),
                        fileDrop
                          .root(h.div.attr("data-testid", "zone"))
                          .children(
                            fileDrop.trigger(field.control(h.button)).children("Choose a picture"),
                            model.files.length === 0 ? "or drop one here" : model.files.join(", "),
                          ),
                        field.description(h.p).children("A PNG or a JPEG."),
                      ),
                }),
            }),
            h.div
              .class(sx(styles.actions))
              .children(Primary(h, { props: { type: "submit" } }).children("Save")),
          ),
      }),
    ),
});
