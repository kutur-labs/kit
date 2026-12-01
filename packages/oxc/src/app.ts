import type { OxlintConfig } from "oxlint";

// Application code has no generic API to type, so it needs no way around the type checker: a value
// of unknown shape is decoded with a schema or narrowed with a guard. Library code keeps `/base`,
// where `/anti-slop` asks each assertion for a comment that says why it is safe.
// `satisfies` keeps `rules` defined, so an override, which cannot extend, can take them.
const app = {
  plugins: ["typescript"],
  rules: {
    // `as const` and `satisfies` pass: neither changes what the checker believes.
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/ban-ts-comment": [
      "error",
      { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true, "ts-check": false },
    ],
  },
} satisfies OxlintConfig;

export default app;
