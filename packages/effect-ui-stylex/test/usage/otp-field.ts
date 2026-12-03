// OTPField: a one-time code, one character to a slot. Its value is redacted, so it stays out of
// logs and of the page's state.

import type { Redacted } from "effect";
import type { Html } from "effect/ui/html";

import { OTPField, OTPFieldInput, OTPFieldRoot } from "@kutur-kit/effect-ui-stylex/otp-field";

export const Code = <Msg>(
  h: Html.H<Msg>,
  code: Redacted.Redacted<string>,
  on: Readonly<{ updated: (code: Redacted.Redacted<string>) => Msg; completed: Msg }>,
) =>
  OTPField(h, {
    props: { value: code, length: 6, name: "code" },
    onEmit: {
      Updated: (event) => on.updated(event.value),
      Completed: () => on.completed,
      Rejected: () => undefined,
    },
    view: (otpField) =>
      OTPFieldRoot(h, otpField)
        .attr("aria-label", "Verification code")
        .children(
          Array.from({ length: otpField.length }, (_, index) => OTPFieldInput(h, otpField, index)),
        ),
  });
