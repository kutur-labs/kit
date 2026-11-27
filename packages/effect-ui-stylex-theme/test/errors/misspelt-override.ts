// expect: '"--eus-color-acent"' does not exist in type 'ThemeOverrides'.
import type { ThemeOverrides } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import * as stylex from "@stylexjs/stylex";

export const overrides = stylex.defineVars({
  "--eus-color-acent": "light-dark(#c2410c, #fb923c)",
} satisfies ThemeOverrides);
