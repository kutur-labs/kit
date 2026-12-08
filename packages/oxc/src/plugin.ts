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
import { noPlaceholderCode } from "./rules/no-placeholder-code.ts";
import { noSilentCatch } from "./rules/no-silent-catch.ts";
import { noSkippedOrFocusedTests } from "./rules/no-skipped-or-focused-tests.ts";
import { noSuppressionDirectives } from "./rules/no-suppression-directives.ts";
import { noUnboundedConcurrency } from "./rules/no-unbounded-concurrency.ts";
import { noUnsafeHtml } from "./rules/no-unsafe-html.ts";
import { noYieldInIf } from "./rules/no-yield-in-if.ts";
import { selfContainedFunction } from "./rules/self-contained-function.ts";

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
    "no-placeholder-code": noPlaceholderCode,
    "no-silent-catch": noSilentCatch,
    "no-skipped-or-focused-tests": noSkippedOrFocusedTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-unbounded-concurrency": noUnboundedConcurrency,
    "no-unsafe-html": noUnsafeHtml,
    "no-yield-in-if": noYieldInIf,
    "self-contained-function": selfContainedFunction,
  },
});
