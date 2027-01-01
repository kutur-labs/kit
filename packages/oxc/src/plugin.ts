import { definePlugin } from "@oxlint/plugins";

import { elementClass } from "./effect-ui/class.ts";
import { hoverGate } from "./effect-ui/hover-gate.ts";
import { rawPart } from "./effect-ui/raw-part.ts";
import { noDynamicCatalogSpread as i18nNoDynamicCatalogSpread } from "./i18n/no-dynamic-catalog-spread.ts";
import { noRawIntl as i18nNoRawIntl } from "./i18n/no-raw-intl.ts";
import { boundaryFileShape } from "./rules/boundary-file-shape.ts";
import { internalImport } from "./rules/effect-ui-internal-import.ts";
import { glueOnlyInBoundaryFiles } from "./rules/glue-only-in-boundary-files.ts";
import { noManualEffectRuntimeInTests } from "./rules/no-manual-effect-runtime-in-tests.ts";
import { noPlaceholderCode } from "./rules/no-placeholder-code.ts";
import { noSilentCatch } from "./rules/no-silent-catch.ts";
import { noSkippedOrFocusedTests } from "./rules/no-skipped-or-focused-tests.ts";
import { noSuppressionDirectives } from "./rules/no-suppression-directives.ts";
import { noUnboundedConcurrency } from "./rules/no-unbounded-concurrency.ts";
import { noUnsafeHtml } from "./rules/no-unsafe-html.ts";
import { selfContainedFunction } from "./rules/self-contained-function.ts";
import { conditionKey as strictCssConditionKey } from "./strict-css/condition-key.ts";
import { namespaceImport as strictCssNamespaceImport } from "./strict-css/namespace-import.ts";
import { noSpread as strictCssNoSpread } from "./strict-css/no-spread.ts";

export default definePlugin({
  meta: { name: "@kutur-kit/oxc" },
  rules: {
    "boundary-file-shape": boundaryFileShape,
    "effect-ui-class": elementClass,
    "effect-ui-hover-gate": hoverGate,
    "effect-ui-internal-import": internalImport,
    "effect-ui-raw-part": rawPart,
    "glue-only-in-boundary-files": glueOnlyInBoundaryFiles,
    "i18n-no-dynamic-catalog-spread": i18nNoDynamicCatalogSpread,
    "i18n-no-raw-intl": i18nNoRawIntl,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-placeholder-code": noPlaceholderCode,
    "no-silent-catch": noSilentCatch,
    "no-skipped-or-focused-tests": noSkippedOrFocusedTests,
    "no-suppression-directives": noSuppressionDirectives,
    "no-unbounded-concurrency": noUnboundedConcurrency,
    "no-unsafe-html": noUnsafeHtml,
    "self-contained-function": selfContainedFunction,
    "strict-css-condition-key": strictCssConditionKey,
    "strict-css-namespace-import": strictCssNamespaceImport,
    "strict-css-no-spread": strictCssNoSpread,
  },
});
