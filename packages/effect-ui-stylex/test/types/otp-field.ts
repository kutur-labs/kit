// An OTPField as an app writes it: compiles only while `OTPFieldStyle.styled` keeps `OTPField`'s
// call shape and each part's own, the options object included.
import { UiSchema } from "@effect/ui";
import { OTPField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { OTPFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";

const styles = stylex.create({
  row: { display: "flex", gap: 8 },
  slot: {
    inlineSize: 40,
    blockSize: 48,
    textAlign: "center",
    borderColor: { default: "gray", ":focus-visible": "royalblue" },
  },
  filled: { borderColor: "black" },
  done: { borderColor: "green" },
  dimmed: { opacity: 0.5 },
});

const Code = OTPFieldStyle.styled(OTPField, {
  root: (state) => [styles.row, state.disabled && styles.dimmed],
  input: (state) => [styles.slot, state.filled && styles.filled, state.complete && styles.done],
});

const Secret = Schema.Redacted(Schema.String);

// Two cases, so a wrapper that inferred Msg from one handler alone would reject the other's.
const VerifyMessage = UiSchema.TaggedEnum({
  UpdatedCode: { value: Secret },
  CompletedCode: { value: Secret },
});

export const Verify = Html.component({
  name: "Verify",
  model: Schema.Struct({ code: Secret, checking: Schema.Boolean }),
  message: VerifyMessage,
}).make({
  init: () => ({ code: Redacted.make(""), checking: false }),
  update: {
    UpdatedCode: ($, { value }) => $.evolve({ code: value }),
    CompletedCode: ($, { value }) => $.evolve({ code: value, checking: true }),
  },
  view: (h, model) =>
    Code(h, {
      props: { value: model.code, length: 4, name: "code", disabled: model.checking },
      onEmit: {
        Updated: ({ value }) => VerifyMessage.UpdatedCode({ value }),
        Completed: ({ value }) => VerifyMessage.CompletedCode({ value }),
        Rejected: () => undefined,
      },
      view: (otpField) =>
        otpField.root(h.div.attr("aria-label", "Verification code")).children(
          otpField.input({ element: h.input, index: 0 }),
          otpField.input({ element: h.input, index: 1 }),
          h.span("-"),
          // The result still chains, and the parts' plain values stay.
          otpField.input({ element: h.input, index: 2 }).class("wide"),
          otpField.input({ element: h.input, index: otpField.length - 1 }),
          otpField.complete ? "Checking" : undefined,
        ),
    }),
});
