import type { OxlintConfig } from "oxlint";

import { fileURLToPath } from "node:url";

const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";

const base: OxlintConfig = {
  jsPlugins: [
    {
      name: "kit",
      specifier: fileURLToPath(new URL(`./plugin.${extension}`, import.meta.url)),
    },
    { name: "sonarjs", specifier: fileURLToPath(import.meta.resolve("eslint-plugin-sonarjs")) },
  ],
  plugins: ["typescript", "oxc", "unicorn", "import", "node"],
  categories: { correctness: "error" },
  rules: {
    "kit/no-placeholder-code": "error",
    "kit/no-silent-catch": "error",
    "kit/no-suppression-directives": ["error", { allowWithReason: true }],
    "kit/no-unsafe-html": "error",
    "kit/no-yield-in-if": "error",
    "unicorn/no-abusive-eslint-disable": "error",
    "typescript/ban-ts-comment": [
      "error",
      { "ts-expect-error": "allow-with-description", "ts-ignore": true, "ts-nocheck": true },
    ],
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-depth": ["error", 3],
    "typescript/no-explicit-any": "error",
    // A `default` on a switch that already names every member would hide a member added later.
    "typescript/switch-exhaustiveness-check": [
      "error",
      { allowDefaultCaseForExhaustiveSwitch: false },
    ],
    "typescript/no-deprecated": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-return": "error",
    "typescript/consistent-type-imports": "error",
    "typescript/consistent-type-exports": "error",
    "typescript/no-import-type-side-effects": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/no-floating-promises": "error",
    "typescript/no-misused-promises": "error",
    "typescript/only-throw-error": "error",
    "typescript/prefer-promise-reject-errors": "error",
    "import/first": "error",
    "import/no-cycle": "error",
    "import/no-self-import": "error",
    "import/no-mutable-exports": "error",
    "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    eqeqeq: ["error", "always", { null: "ignore" }],
    "no-empty": "error",
    "no-new-func": "error",
    "no-script-url": "error",
    "no-var": "error",
    "unicorn/prefer-node-protocol": "error",
    "unicorn/filename-case": ["error", { cases: { kebabCase: true, pascalCase: true } }],
    "no-debugger": "error",
    "prefer-const": "error",
  },
  overrides: [
    {
      files: ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**"],
      rules: { "kit/no-skipped-or-focused-tests": "error" },
    },
  ],
  options: { typeAware: true, reportUnusedDisableDirectives: "error" },
};

export default base;
