import type { OxlintConfig } from "oxlint";

import effect from "./effect.ts";

const hostGlobals = [
  "effecttsgo/async-function",
  "effecttsgo/crypto-random-uuid",
  "effecttsgo/crypto-random-uuid-in-effect",
  "effecttsgo/global-console",
  "effecttsgo/global-console-in-effect",
  "effecttsgo/global-date",
  "effecttsgo/global-date-in-effect",
  "effecttsgo/global-fetch",
  "effecttsgo/global-fetch-in-effect",
  "effecttsgo/global-json",
  "effecttsgo/global-json-in-effect",
  "effecttsgo/global-random",
  "effecttsgo/global-random-in-effect",
  "effecttsgo/global-timers",
  "effecttsgo/global-timers-in-effect",
  "effecttsgo/new-promise",
  "effecttsgo/process-env",
  "effecttsgo/process-env-in-effect",
] as const;

const hostErrors = Object.fromEntries(hostGlobals.map((rule) => [rule, "error"] as const));
const hostOff = Object.fromEntries(hostGlobals.map((rule) => [rule, "off"] as const));

// Opt-in preset that keeps foreign imports, Promises, throws and Effect runners inside
// `*.glue.ts` / `*.boundary.ts` files and process entrypoints inside `main.ts` / `bin.ts`.
const effectBoundaries: OxlintConfig = {
  extends: [effect],
  rules: {
    ...hostErrors,
    "effecttsgo/extends-native-error": "error",
    "effecttsgo/service-not-as-class": "error",
    "kit/glue-only-in-boundary-files": "error",
  },
  overrides: [
    {
      files: ["**/*.glue.{ts,tsx,mts,cts}", "**/*.boundary.{ts,tsx,mts,cts}"],
      rules: {
        ...hostOff,
        "kit/boundary-file-shape": "error",
        "max-lines": ["error", { max: 100, skipBlankLines: false, skipComments: false }],
        "kit/glue-only-in-boundary-files": [
          "error",
          {
            allow: ["foreign", "run", "wrap", "promise", "throw", "try", "process", "webHandler"],
          },
        ],
      },
    },
    {
      files: ["**/main.{ts,mts}", "**/bin.{ts,mts}"],
      rules: {
        "kit/glue-only-in-boundary-files": ["error", { allow: ["runMain"] }],
      },
    },
    {
      files: ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**"],
      rules: {
        "kit/glue-only-in-boundary-files": "off",
      },
    },
  ],
  options: { typeAware: true },
};

export default effectBoundaries;
