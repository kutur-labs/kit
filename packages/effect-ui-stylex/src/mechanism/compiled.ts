import * as stylex from "@stylexjs/stylex";

// design/tokens.stylex.ts imports this module first, and every style of the package reaches that
// file, so this runs before any of them is defined. A package drawn with this one imports it the
// same way. Uncompiled, stylex.create throws StyleX's generic error, which does not say that it
// was a package in node_modules the compiler missed. effectUiStylex() compiles this package with
// the ones it names, so the probe stands for all of them. `sideEffects` in package.json keeps
// bundlers from dropping it.
try {
  const probe = stylex.create({ compiled: { boxSizing: "border-box" } });
  stylex.props(probe.compiled);
} catch {
  throw new Error(
    'StyleX did not compile @kutur-kit/effect-ui-stylex, or a package drawn with it, in this Vite or Vitest run. Add effectUiStylex() from "@kutur-kit/effect-ui-stylex/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.',
  );
}
