---
name: lint-authoring
description: Write or review Kit's Oxlint rules, including fixes for false positives. Skip routine fixes to code that a rule reports.
---

# Writing Oxlint rules

- Check the installed Oxlint rules and Kit's presets for overlap. Keep repository conventions in the root config. A published preset changes checks for consumers.
- Report only what the syntax proves. Check import bindings where identity matters. If a spread, dynamic value or shadowed name could change the conclusion, leave that case alone.
- Point at the expression to change. Name the offending value and give a concrete correction. Offer an automatic fix only when it preserves the intended behavior.
- Reproduce each false positive in a regression test before changing the rule. Pair the valid example with a similar violation that must still report. Run the real linter and check the rule ID so an unrelated diagnostic cannot satisfy the test.
- For changes to file globs or preset wiring, exercise the affected paths in `packages/oxc/test/repository-config.test.ts`.
