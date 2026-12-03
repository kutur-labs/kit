// The package's styles as an app's Vitest loads them. With effectUiStylex() in the config they
// are compiled. vitest.template.config.ts leaves the plugin out, and each file then fails on its
// first import of a component with the compile guard, which names the fix.
import { palette } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { expect, it } from "vitest";

const styles = stylex.create({ accent: { color: palette.accent } });

it("turns a style into class names and a token into a custom property", () => {
  expect(stylex.attrs(styles.accent).class).toMatch(/^x\w+$/);
  expect(palette.accent).toMatch(/^var\(--\w+\)$/);
});
