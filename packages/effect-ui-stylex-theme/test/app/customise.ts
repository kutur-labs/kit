// The README's customising table, as an app writes it. `typecheck` checks the types, and
// test/customise.test.ts renders each in a Scene.
import { Switch as UiSwitch } from "@effect/ui-kit";
import { SwitchStyle, type DialogStyle } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Dialog, DialogTrigger } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import { color, radius, size } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const surface = "light-dark(#18181b, #ffffff)";

const text = "light-dark(#ffffff, #18181b)";

export const styles = stylex.create({
  wide: { maxInlineSize: "32rem" },
  // null drops the theme's value.
  unpadded: { padding: null },
  // Tokens for one part. The greys, accent and onAccent resolve from surface and text at :root, so
  // a part that swaps those two sets them too.
  inverted: {
    [color.surface]: surface,
    [color.text]: text,
    [color.subtle]: `color-mix(in oklab, ${text} 5%, ${surface})`,
    [color.border]: `color-mix(in oklab, ${text} 10%, ${surface})`,
    [color.control]: `color-mix(in oklab, ${text} 50%, ${surface})`,
    [color.muted]: `color-mix(in oklab, ${text} 62%, ${surface})`,
    [color.accent]: text,
    [color.onAccent]: surface,
  },
  pill: { borderRadius: 9999 },
  // An own look built on the tokens, so overrides and a theme picker restyle it too.
  stamp: {
    inlineSize: size.target,
    blockSize: size.target,
    borderWidth: 3,
    borderStyle: "double",
    borderColor: color.text,
    borderRadius: radius.control,
  },
  inked: { backgroundColor: color.accent },
});

// Extend some parts: later styles objects win property by property.
export const WideDialog = Dialog.restyle({ popup: styles.wide });

// Drop a property the theme sets.
export const UnpaddedDialog = Dialog.restyle({ popup: styles.unpadded });

// Change tokens for one part.
export const InvertedDialog = Dialog.restyle({ popup: styles.inverted });

// One of the theme's layers, and another over it.
export const PrimaryPill = Button.restyle(Button.primary, { root: styles.pill });

// A layer kept apart from the call, for a dialog and the trigger that opens it from elsewhere.
const pills = { trigger: styles.pill, close: styles.pill } satisfies DialogStyle.Styles;

export const PillDialog = Dialog.restyle(pills);

export const PillTrigger = DialogTrigger.restyle(pills);

// An own look, without the theme's: the core and @effect/ui-kit's component.
export const Stamp = SwitchStyle.styled(UiSwitch, {
  root: (state) => [styles.stamp, state.checked && styles.inked],
});
