import { definePlugin } from "@oxlint/plugins";

import { classRule } from "./effect-ui-stylex/class.ts";
import { conditionKey } from "./effect-ui-stylex/condition-key.ts";
import { hoverGate } from "./effect-ui-stylex/hover-gate.ts";
import { internalImport } from "./effect-ui-stylex/internal-import.ts";
import { layers } from "./effect-ui-stylex/layers.ts";
import { lookLevel } from "./effect-ui-stylex/look-level.ts";
import { rawPart } from "./effect-ui-stylex/raw-part.ts";
import { stateKey } from "./effect-ui-stylex/state-key.ts";
import { subpath } from "./effect-ui-stylex/subpath.ts";
import { commentProse } from "./rules/comment-prose.ts";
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
    "effect-ui-class": classRule,
    "effect-ui-internal-import": internalImport,
    "effect-ui-look-level": lookLevel,
    "effect-ui-raw-part": rawPart,
    "effect-ui-state-key": stateKey,
    "effect-ui-stylex-condition-key": conditionKey,
    "effect-ui-stylex-hover-gate": hoverGate,
    "effect-ui-stylex-layers": layers,
    "effect-ui-stylex-subpath": subpath,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-yield-in-if": noYieldInIf,
    "self-contained-function": selfContainedFunction,
    "strict-css-condition-key": strictCssConditionKey,
    "strict-css-no-spread": strictCssNoSpread,
  },
});
