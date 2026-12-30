import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// What the types of @kutur-kit/strict-css cannot see: spreads and literal condition keys in
// authoring calls, and namespace imports or re-exports of style modules outside style modules.
const strictCss = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  rules: {
    "kit/strict-css-condition-key": "error",
    "kit/strict-css-namespace-import": "error",
    "kit/strict-css-no-spread": "error",
  },
} satisfies OxlintConfig;

export default strictCss;
