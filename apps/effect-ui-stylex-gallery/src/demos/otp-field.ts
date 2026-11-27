import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { OTPField } from "@kutur-kit/effect-ui-stylex-theme/otp-field";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  list: { display: "grid", gap: space.xl },
  // A label over the row of slots, and a line of status under it.
  field: { display: "grid", gap: space.xs, color: color.text },
  label: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, lineHeight: lineHeight.sm },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const length = 6;

const Code = Schema.Redacted(Schema.String);

const Status = Schema.Literals(["entering", "complete", "rejected"]);

// What the line under the slots says, by what the last thing typed or pasted came to.
const statuses = {
  entering: (digits) => `${digits} of ${length} digits.`,
  complete: () => "Code entered.",
  rejected: () => "Digits only, six of them.",
} satisfies Record<typeof Status.Type, (digits: number) => string>;

const VerificationMessage = UiSchema.TaggedEnum({
  UpdatedCode: { value: Code },
  CompletedCode: {},
  RejectedText: {},
});

// The field that takes a code, a component of its own with only the field under it. Effect UI
// keeps a Model that holds a Schema.Redacted out of the server's page state: the browser starts
// this component from `init`, as it does @effect/ui-kit's OTPField, and the server warns for
// both. The demo around it hydrates as every other.
const Verification = Html.component({
  name: "Verification",
  model: Schema.Struct({
    code: Code,
    status: Status,
  }),
  message: VerificationMessage,
}).make({
  init: () => ({ code: Redacted.make(""), status: "entering" as const }),
  update: {
    UpdatedCode: ($, { value }) => $.evolve({ code: value, status: "entering" as const }),
    CompletedCode: ($) => $.evolve({ status: "complete" as const }),
    RejectedText: ($) => $.evolve({ status: "rejected" as const }),
  },
  view: (h, model) =>
    h.div.class(sx(styles.field)).children(
      // The label focuses the first slot, whose id is the field's.
      h.label
        .id("code-label")
        .attr("for", "code")
        .class(sx(styles.label))
        .children("Verification code"),
      OTPField(h, {
        props: { id: "code", value: model.code, length, name: "code" },
        onEmit: {
          Updated: ({ value }) => VerificationMessage.UpdatedCode({ value }),
          Completed: () => VerificationMessage.CompletedCode(),
          Rejected: () => VerificationMessage.RejectedText(),
        },
        view: (otpField) =>
          otpField
            .root(h.div.attr("aria-labelledby", "code-label"))
            .children(
              Array.from({ length: otpField.length }, (_, index) =>
                otpField.input({ element: h.input.key(String(index)), index }),
              ),
            ),
      }),
      h.output
        .class(sx(styles.status))
        .children(statuses[model.status](Redacted.value(model.code).length)),
    ),
});

// A code nobody edits, under its label: the slots keep it whatever is typed.
const fixed = <Msg>(
  h: Html.H<Msg>,
  id: string,
  label: string,
  props: Readonly<{ readOnly?: boolean; disabled?: boolean }>,
) =>
  h.div.class(sx(styles.field)).children(
    h.label.id(`${id}-label`).attr("for", id).class(sx(styles.label)).children(label),
    OTPField(h, {
      key: id,
      props: { ...props, id, value: Redacted.make("4821"), length: 4 },
      onEmit: {
        Updated: () => undefined,
        Completed: () => undefined,
        Rejected: () => undefined,
      },
      view: (otpField) =>
        otpField
          .root(h.div.attr("aria-labelledby", `${id}-label`))
          .children(
            Array.from({ length: otpField.length }, (_, index) =>
              otpField.input({ element: h.input.key(String(index)), index }),
            ),
          ),
    }),
  );

const OTPFieldDemo = Html.component({
  name: "OTPFieldDemo",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sections(h).children(
      canvas(h, "demo").children(Verification(h, {})),
      example(
        h,
        {
          heading: "Read-only and disabled",
          caption:
            "A read-only code is drawn as a well and keeps focus and the arrow keys. A disabled one is dimmed and takes no focus.",
          code: "OTPField(h, { props: { value, length: 4, readOnly: true }, onEmit, view })",
        },
        canvas(h, "states").children(
          h.div
            .class(sx(styles.list))
            .children(
              fixed(h, "backup", "Backup code", { readOnly: true }),
              fixed(h, "expired", "Expired code", { disabled: true }),
            ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A one-time code, one character to a slot.",
  page: (h) => OTPFieldDemo(h, {}),
};
