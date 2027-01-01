import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// What the types of @kutur-kit/i18n cannot see: text formatted past the translator, and keys of a
// catalog that the file does not write out.
const i18n = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  rules: {
    "kit/i18n-no-dynamic-catalog-spread": "error",
    "kit/i18n-no-raw-intl": "error",
  },
} satisfies OxlintConfig;

export default i18n;
