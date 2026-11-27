import type { ThemeOverrides } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import * as stylex from "@stylexjs/stylex";

export const brand = stylex.defineVars({
  "--eus-color-accent": "light-dark(#c2410c, #fb923c)",
  "--eus-radius-control": "0",
  "--eus-space-md": { default: "1rem", "@media (min-width: 48rem)": "1.25rem" },
} satisfies ThemeOverrides);
