---
"@kutur-kit/strict-css": minor
---

**Breaking change** for an exhaustive `match` over the reasons of `AuditError`: it needs a case for the new reason `FocusCheckFailed`.

Adds `Audit.checkFocusKept(during)` and `Audit.focusKept(during)`, which run an action and check where it leaves the focus without requiring `Audit.Driver`.

- `KeyboardNavigation` reports a focus on nothing or on an element that is not drawn, and `FocusObscured` one on an element with a part wider and taller than one CSS pixel of which no part shows in the window.
- `FocusCheckFailed` reports when no focused element was seen during the action, the page did not rest within five seconds, or the document changed.
- Extracts shared sight and settlement helpers into `sight.ts` with open shadow-root and slot-fallback flat-tree traversal (without cross-realm iframe adoption guards).
- Simplifies `Audit.checkPopup` scrolling to a bounded inside-out pass over each enclosing scroller (trigger bottom plus one viewport, then scroller bottom), removing the infinite-growth polling and `scrollFurther` retry loop.
