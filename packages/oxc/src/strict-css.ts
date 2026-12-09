import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// What the types of @kutur-kit/strict-css cannot see. The first two read the arguments of the
// package's constructors alone. `in-place` reads every file: a helper that writes a value in
// place by reflection takes a sealed element, a look or a recipe from a file it does not import.
// A constructor that returns a value it is given defines the fields of a subclass on that value,
// under names no rule reads as a write: `new Unhook(drawn)` with `public hooks` takes the seal off.
const strictCss = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  rules: {
    "kit/strict-css-condition-key": "error",
    "kit/strict-css-in-place": "error",
    "kit/strict-css-no-spread": "error",
    "no-constructor-return": "error",
  },
} satisfies OxlintConfig;

export default strictCss;
