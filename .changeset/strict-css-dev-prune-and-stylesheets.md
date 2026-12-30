---
"@kutur-kit/strict-css": minor
"@kutur-kit/ui": minor
---

Fix dev-mode pruning of unused style modules by skipping self-watching on the client and safely reading `import.meta.hot.data?.strictCss` after prune. Move dev `/@strict-css/sheet.css` freshness and link-swap updates into `@kutur-kit/strict-css/vite`, removing `@kutur-kit/ui`'s internal middleware override, emitted-JS parsing and live CSSOM `deleteRule` script in favor of a simple `<link>` refresh on style edits and deletions.
