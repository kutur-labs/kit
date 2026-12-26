---
name: lint-authoring
description: Write or review Kit's Oxlint rules, including fixes for false positives. Skip routine fixes to code that a rule reports.
---

# Writing Oxlint rules

- Write a rule only for a property that source decides. Whether a popup is in sight, which element has the focus, layout, contrast, motion, what a screen reader is told and timing belong to a rendered page or a running program. Fix the component or its API so the mistake cannot be written, and measure what remains in the browser audit (`@kutur-kit/strict-css/Audit`). A rule that only looks for a call to a helper decides neither.
- Check the installed Oxlint rules and Kit's presets for overlap. Keep repository conventions in the root config. A published preset changes checks for consumers.
- Report only what the syntax proves. Check import bindings where identity matters. If a spread, dynamic value or shadowed name could change the conclusion, leave that case alone.
- Point at the expression to change. Name the offending value and give a concrete correction. Offer an automatic fix only when it preserves the intended behavior.
- Reproduce each false positive in a regression test before changing the rule. Pair the valid example with a similar violation that must still report. Run the real linter and check the rule ID so an unrelated diagnostic cannot satisfy the test.
- For changes to file globs or preset wiring, exercise the affected paths in `packages/oxc/test/repository-config.test.ts`.
