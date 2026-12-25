---
"@kutur-kit/strict-css": minor
---

Record audit snapshots and compare them with saved baselines. Keep the baselines as files from Node with `Audit.layerSnapshotsFile` or from Vitest browser mode with `Audit.layerSnapshotsVitest`. Audit checks report regressions, duplicate snapshots and gaps in coverage. The CLI prints reports and diffs as text, Markdown or JSON.

Save viewport screenshots and cropped findings separately from audit snapshots. Attach video and trace paths to the saved captures. A run that cannot save its screenshots fails with `AuditError` of reason `ArtifactsUnsaved`.

Print a snapshot, a report or a diff as one self-contained HTML document with `Audit.formatHtml`, `Audit.writeHtml`, `strict-css audit report --format html` or `strict-css audit diff --format html`. Given the saved captures (`--artifacts`, or `--before-artifacts` and `--after-artifacts` for a diff), it boxes each finding on its page's screenshot and compares the two sides of a diff side by side or overlaid.

`AuditedPage` has the viewport's `height`, and its `width` counts a scrollbar, as media queries do. The message of `AuditFailed` gives both, as `1280×720px`.
