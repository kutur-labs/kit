import { definePlugin } from "@oxlint/plugins";

import { classRule } from "./effect-ui-stylex/class.ts";
import { conditionKey } from "./effect-ui-stylex/condition-key.ts";
import { hoverGate } from "./effect-ui-stylex/hover-gate.ts";
import { moduleScope } from "./effect-ui-stylex/module-scope.ts";
import { styles } from "./effect-ui-stylex/styles.ts";
import { triggerOrder } from "./effect-ui-stylex/trigger-order.ts";
import { unstyled } from "./effect-ui-stylex/unstyled.ts";
import { vite } from "./effect-ui-stylex/vite.ts";
import { commentProse } from "./rules/comment-prose.ts";
import { noManualEffectRuntimeInTests } from "./rules/no-manual-effect-runtime-in-tests.ts";
import { noSuppressionDirectives } from "./rules/no-suppression-directives.ts";
import { noYieldInIf } from "./rules/no-yield-in-if.ts";
import { selfContainedFunction } from "./rules/self-contained-function.ts";

export default definePlugin({
  meta: { name: "@kutur-kit/oxc" },
  rules: {
    "comment-prose": commentProse,
    "effect-ui-stylex-class": classRule,
    "effect-ui-stylex-condition-key": conditionKey,
    "effect-ui-stylex-hover-gate": hoverGate,
    "effect-ui-stylex-module-scope": moduleScope,
    "effect-ui-stylex-styles": styles,
    "effect-ui-stylex-trigger-order": triggerOrder,
    "effect-ui-stylex-unstyled": unstyled,
    "effect-ui-stylex-vite": vite,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-yield-in-if": noYieldInIf,
    "self-contained-function": selfContainedFunction,
  },
});
