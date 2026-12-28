---
"@kutur-kit/strict-css": minor
---

Adds `Audit.checkFocusKept(during)` and `Audit.focusKept(during)`, which run an action and check where it leaves the focus. A button that is removed or disabled by its own press can leave a keyboard user on nothing.

- `KeyboardNavigation` reports a focus on nothing or on an element that is not drawn, and `FocusObscured` one on an element of which no part shows in the window.
- `FocusCheckFailed`, a new reason of `AuditError`: nothing had the focus during the action, the page does not come to rest or the document changed. A `match` over all the reasons needs a case for it.
