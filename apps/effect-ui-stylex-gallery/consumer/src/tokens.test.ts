// The theme's tokens alone, which an app may use without any themed component: the module's
// first import is the theme's own compile guard.
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { expect, it } from "vitest";

it("gives a token as a custom property", () => {
  expect(space.md).toMatch(/^var\(--\w+\)$/);
});
