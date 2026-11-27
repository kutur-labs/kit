// Layered styles the checks in src/internal/part.ts must keep accepting: each line compiles only
// while no check rejects valid code.
import { Button, Dialog } from "@effect/ui-kit";
import { ButtonStyle, DialogStyle, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { vars } from "./markers.stylex.ts";

const styles = stylex.create({
  padding: { padding: 8 },
  paddingInline: { paddingInline: 16 },
  both: { padding: 4, paddingInline: 4 },
  ink: { [vars.ink]: "white" },
  inked: { [vars.ink]: "white", opacity: 0.4 },
});

const dialogLook = {
  backdrop: (state) => [styles.padding, state.open && styles.ink],
} satisfies DialogStyle.Styles;

// A longhand after its shorthand wins, so a later layer may set it.
export const longhandOverShorthand = ButtonStyle.styled(
  Button,
  { root: styles.padding },
  { root: styles.paddingInline },
);

// A later shorthand is fine when the same layer also sets the earlier layer's longhand.
export const shorthandWithLonghand = ButtonStyle.styled(
  Button,
  { root: styles.paddingInline },
  { root: styles.both },
);

// Tokens on a part that owns properties, alone or next to properties the part can set.
export const tokensOnOwnedPart = DialogStyle.styled(Dialog, dialogLook, {
  backdrop: [styles.ink, styles.inked],
});

// A state function in a later layer still gets its state type from Styles.
export const stateInLaterLayer = DialogStyle.styled(Dialog, dialogLook, {
  popup: (state) => state.nestedDialogOpen && styles.paddingInline,
});

// Styles spread from an array are checked part by part only.
const looks = [dialogLook, { backdrop: styles.paddingInline }];

export const spreadLayers = DialogStyle.styled(Dialog, ...looks);

// A library's own styles before an app's layers, as a theme's `restyle` puts them: a later layer
// may set a longhand over the earlier shorthand, and a state function keeps its state type. The
// library publishes declarations, which cannot spell out what `styled` returns for a view
// function, so it names the result with `Styled` from the package's entry.
const buttonLook = { root: styles.padding } satisfies ButtonStyle.Styles;

const restyleButton = <const List extends ReadonlyArray<ButtonStyle.Styles>>(
  ...layers: ButtonStyle.Layers<List, [typeof buttonLook]>
): Styled<typeof Button> => ButtonStyle.styled(Button, buttonLook, ...layers);

export const layersOverALook = restyleButton(
  { root: styles.paddingInline },
  { root: (state) => state.disabled && styles.ink },
);
