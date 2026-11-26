import * as stylex from "@stylexjs/stylex";

// Imported first by the package entry, so it runs before any module that defines styles.
// Uncompiled, stylex.create throws StyleX's generic error, which does not say why only this
// package missed the compiler. `sideEffects` in package.json keeps bundlers from dropping it.
try {
  const probe = stylex.create({ compiled: { boxSizing: "border-box" } });
  stylex.props(probe.compiled);
} catch {
  throw new Error(
    'StyleX did not compile @kutur-kit/effect-ui-stylex in this Vite or Vitest run. Add effectUiStylex() from "@kutur-kit/effect-ui-stylex/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.',
  );
}
