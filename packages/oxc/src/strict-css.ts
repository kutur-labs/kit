import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// What the types of @kutur-kit/strict-css cannot see. The first two read the arguments of the
// package's constructors alone. `in-place` reports the fields and the functions of effect/ui
// that reach a drawn element past its seal, by names no other code writes. `realm-key` reports
// the `Symbol.for` keys the package marks its values under, which a program could forge them by.
// `namespace-import` reports a style module taken as a namespace, which the types take and the
// build refuses.
const strictCss = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  rules: {
    "kit/strict-css-condition-key": "error",
    "kit/strict-css-in-place": "error",
    "kit/strict-css-realm-key": "error",
    "kit/strict-css-namespace-import": "error",
    "kit/strict-css-no-spread": "error",
  },
} satisfies OxlintConfig;

export default strictCss;
