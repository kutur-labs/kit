import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

// Application code has no generic API to type, so it needs no way around the type checker: a value
// of unknown shape is decoded with a schema or narrowed with a guard. Library code keeps `/base`,
// where `/anti-slop` asks each assertion for a comment that says why it is safe.
// `satisfies` keeps `rules` defined, so an override, which cannot extend, can take them.
const app = {
  jsPlugins: [
    // `/base` registers the same plugin with the same specifier, so Oxlint loads it once.
    { name: "kit", specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)) },
  ],
  plugins: ["typescript", "node"],
  rules: {
    // `as const` and `satisfies` pass: neither changes what the checker believes.
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/ban-ts-comment": [
      "error",
      { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true, "ts-check": false },
    ],
    "kit/no-unbounded-concurrency": "error",
    "node/no-process-env": "error",
    "node/no-sync": "error",
  },
} satisfies OxlintConfig;

export default app;
