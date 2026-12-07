import { definePlugin } from "@oxlint/plugins";

import { commentProse } from "./rules/comment-prose.ts";
import { internalImport } from "./rules/effect-ui-internal-import.ts";
import { noManualEffectRuntimeInTests } from "./rules/no-manual-effect-runtime-in-tests.ts";
import { noSuppressionDirectives } from "./rules/no-suppression-directives.ts";
import { noYieldInIf } from "./rules/no-yield-in-if.ts";
import { selfContainedFunction } from "./rules/self-contained-function.ts";
import { conditionKey as strictCssConditionKey } from "./strict-css/condition-key.ts";
import { noSpread as strictCssNoSpread } from "./strict-css/no-spread.ts";

export default definePlugin({
  meta: { name: "@kutur-kit/oxc" },
  rules: {
    "comment-prose": commentProse,
    "effect-ui-internal-import": internalImport,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-yield-in-if": noYieldInIf,
    "self-contained-function": selfContainedFunction,
    "strict-css-condition-key": strictCssConditionKey,
    "strict-css-no-spread": strictCssNoSpread,
  },
});
