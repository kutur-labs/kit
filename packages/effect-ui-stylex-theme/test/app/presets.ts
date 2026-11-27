import type { ThemePreset } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import { Schema } from "effect";

export const Preset = Schema.Literals(["Kit", "Ember", "Paper"]);

export type Preset = typeof Preset.Type;

// Kit keeps the theme's defaults. Colors are light-dark() pairs, so dark mode keeps working. Ember
// adds a hue; Paper changes surface and text, and the greys mixed from them follow. The panel radius
// is the control radius plus 0.25rem unless a preset sets it, as Paper does for square corners.
export const presets = {
  Kit: {},
  Ember: {
    "--eus-color-accent": "light-dark(#b45600, #fb923c)",
    "--eus-radius-control": "2px",
  },
  Paper: {
    "--eus-color-surface": "light-dark(#fffbeb, #1c1917)",
    "--eus-color-text": "light-dark(#1c1917, #fafaf9)",
    "--eus-color-accent": "light-dark(#15803d, #6fc884)",
    "--eus-radius-control": "0px",
    "--eus-radius-panel": "0px",
  },
} satisfies Record<Preset, ThemePreset>;

// Clears the preset before, so the tokens this one leaves out return to their defaults.
export const applyPreset = (preset: Preset): void => {
  const { style } = document.documentElement;

  for (const name of Array.from(style)) {
    if (name.startsWith("--eus-")) {
      style.removeProperty(name);
    }
  }

  for (const [name, value] of Object.entries(presets[preset])) {
    style.setProperty(name, value);
  }
};
