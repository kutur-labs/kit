import * as stylex from "@stylexjs/stylex";

// Imported first by tokens.stylex.ts, which every look imports, so it runs before any style of
// this package is defined. Uncompiled, stylex.create throws StyleX's generic error, which does not
// say that it was this package the compiler missed. `sideEffects` in package.json keeps bundlers
// from dropping it.
try {
  const probe = stylex.create({ compiled: { boxSizing: "border-box" } });
  stylex.props(probe.compiled);
} catch {
  throw new Error(
    'StyleX did not compile @kutur-kit/ui in this Vite or Vitest run. Add ui() from "@kutur-kit/ui/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.',
  );
}
