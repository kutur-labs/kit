// expect: DynamicStyle
import type * as stylex from "@stylexjs/stylex";

import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

// `stylex.StyleXStyles` admits a dynamic style, which a part cannot take, so the value is rejected
// before the checks that would name the annotation.
declare const shared: stylex.StyleXStyles;

declare const looks: Readonly<Record<"plain" | "loud", stylex.StyleXStyles>>;

export const x = DialogStyle.styled(Dialog, { popup: shared });

export const y = DialogStyle.styled(Dialog, {
  popup: (state): stylex.StyleXStyles => state.open && shared,
});

export const z = DialogStyle.styled(Dialog, { popup: looks.plain });
