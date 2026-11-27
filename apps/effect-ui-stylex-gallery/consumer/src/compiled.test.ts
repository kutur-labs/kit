// Each package's styles as an app's Vitest loads them. With effectUiStylex() in the config they
// are compiled. vitest.template.config.ts leaves the plugin out, and each file then fails on its
// first import with that package's guard, which names the fix.
import { sx } from "@kutur-kit/effect-ui-stylex";
import { color } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { expect, it } from "vitest";

const styles = stylex.create({ accent: { color: color.accent } });

it("turns a style into class names and a token into a custom property", () => {
  expect(sx(styles.accent)).toMatch(/^x\w+$/);
  expect(color.accent).toMatch(/^var\(--\w+\)$/);
});
