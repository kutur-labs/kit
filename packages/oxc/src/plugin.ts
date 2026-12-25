import { definePlugin } from "@oxlint/plugins";

import { elementClass } from "./effect-ui/class.ts";
import { hoverGate } from "./effect-ui/hover-gate.ts";
import { rawPart } from "./effect-ui/raw-part.ts";
import { commentProse } from "./rules/comment-prose.ts";
import { internalImport } from "./rules/effect-ui-internal-import.ts";
import { noManualEffectRuntimeInTests } from "./rules/no-manual-effect-runtime-in-tests.ts";
import { noPlaceholderCode } from "./rules/no-placeholder-code.ts";
import { noSilentCatch } from "./rules/no-silent-catch.ts";
import { noSkippedOrFocusedTests } from "./rules/no-skipped-or-focused-tests.ts";
import { noSuppressionDirectives } from "./rules/no-suppression-directives.ts";
import { noUnboundedConcurrency } from "./rules/no-unbounded-concurrency.ts";
import { noUnsafeHtml } from "./rules/no-unsafe-html.ts";
import { noYieldInIf } from "./rules/no-yield-in-if.ts";
import { selfContainedFunction } from "./rules/self-contained-function.ts";
import { conditionKey as strictCssConditionKey } from "./strict-css/condition-key.ts";
import { inPlace as strictCssInPlace } from "./strict-css/in-place.ts";
import { namespaceImport as strictCssNamespaceImport } from "./strict-css/namespace-import.ts";
import { noSpread as strictCssNoSpread } from "./strict-css/no-spread.ts";
import { realmKey as strictCssRealmKey } from "./strict-css/realm-key.ts";

export default definePlugin({
  meta: { name: "@kutur-kit/oxc" },
  rules: {
    "comment-prose": commentProse,
    "effect-ui-class": elementClass,
    "effect-ui-hover-gate": hoverGate,
    "effect-ui-internal-import": internalImport,
    "effect-ui-raw-part": rawPart,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-placeholder-code": noPlaceholderCode,
    "no-silent-catch": noSilentCatch,
    "no-skipped-or-focused-tests": noSkippedOrFocusedTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-unbounded-concurrency": noUnboundedConcurrency,
    "no-unsafe-html": noUnsafeHtml,
    "no-yield-in-if": noYieldInIf,
    "self-contained-function": selfContainedFunction,
    "strict-css-condition-key": strictCssConditionKey,
    "strict-css-in-place": strictCssInPlace,
    "strict-css-realm-key": strictCssRealmKey,
    "strict-css-namespace-import": strictCssNamespaceImport,
    "strict-css-no-spread": strictCssNoSpread,
  },
});
