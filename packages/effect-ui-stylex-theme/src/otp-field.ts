// @effect/ui-kit's OTPField, styled by the theme, with `restyle`.
import { OTPField as UiOTPField } from "@effect/ui-kit/OTPField";
import { OTPFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";
import { fontWeight, size, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A row of slots that wraps: six of them, 2.75rem wide under a finger, fit a 320px page with
  // this gap and no wider one. The elements @effect/ui-kit adds after the slots take no room.
  row: { display: "flex", flexWrap: "wrap", gap: space.xs },
  // A field.control as wide as a control is tall, with its character in the middle, in digits of
  // one width, so a code reads as evenly as its slots stand. It is a little taller than wide: an
  // <input> takes no base.hitArea, and the corners radius.control rounds off a 2.75rem square
  // would leave it short of a size.target target under a finger.
  slot: {
    inlineSize: size.control,
    blockSize: `calc(${size.control} + ${space.xs})`,
    paddingInline: 0,
    fontVariantNumeric: "tabular-nums",
    fontWeight: fontWeight.medium,
    textAlign: "center",
  },
});

// A row of narrow fields. field.control draws the well of a read-only code from the `readonly`
// attribute @effect/ui-kit writes on each slot.
const look = {
  root: styles.row,
  input: (state) => [
    field.control,
    base.hoverEase,
    styles.slot,
    base.focusRing,
    field.ring,
    state.disabled && base.disabled,
  ],
} satisfies OTPFieldStyle.Styles;

// `OTPField`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiOTPField<Msg, RV, RF>>[0],
  options: Parameters<typeof UiOTPField<Msg, RV, RF>>[1],
) => ReturnType<typeof UiOTPField<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<OTPFieldStyle.Styles>>(
  ...layers: OTPFieldStyle.Layers<List, [typeof look]>
): Call => OTPFieldStyle.styled(UiOTPField, look, ...layers);

/**
 * @effect/ui-kit's `OTPField`, styled by the theme: call it in a view as you would `OTPField`,
 * and keep `OTPField` from `@effect/ui-kit` for what names the component. The root is a row of
 * slots, each one character wide with the look of the theme's `Input`.
 */
export const OTPField = themed(restyle, {});
