import type { Button as UiButton } from "@effect/ui-kit";
// The theme's Button as an app uses it: each line compiles only while the themed function keeps
// `Button`'s call shape and `restyle` keeps the core's checks.
import type { ButtonStyle } from "@kutur-kit/effect-ui-stylex";

import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  wide: { minInlineSize: "8rem" },
  dim: { opacity: 0.4 },
  flush: { paddingInline: 0 },
});

// What `Button` is assignable to, the themed one is too, and so is what `restyle` returns.
export const sameCall: typeof UiButton = Button;

export const restyled: typeof UiButton = Button.restyle(Button.primary, { root: styles.wide });

// A state function in a layer gets the part's state.
export const byState = Button.restyle({ root: (state) => state.disabled && styles.dim });

// A layer kept apart from the call, under one of the theme's own.
const layer = { root: styles.wide } satisfies ButtonStyle.Styles;

export const fromLayer = Button.restyle(layer, Button.quiet);

// A longhand the theme sets may be set again: only a shorthand under it is rejected.
export const longhand = Button.restyle({ root: styles.flush });
