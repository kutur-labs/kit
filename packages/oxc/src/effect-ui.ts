import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// What the types of effect/ui and of @kutur-kit/effect-ui cannot see in an app that draws with
// them. Each rule recognises what it reads by its import, so the preset applies to every file.
const effectUi = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  rules: {
    "kit/effect-ui-class": "error",
    "kit/effect-ui-hover-gate": "error",
    "kit/effect-ui-internal-import": "error",
    "kit/effect-ui-raw-part": "error",
  },
} satisfies OxlintConfig;

export default effectUi;
