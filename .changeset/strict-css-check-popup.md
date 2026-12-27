---
"@kutur-kit/strict-css": minor
---

Adds `Audit.checkPopup({ trigger, popup, key })` and `Audit.popup`, which check in a Playwright page that the popup of a trigger shows in the window when its key opens it. A menu that follows its trigger out of the window, or hides with it, opens out of sight for a reader who tabs to the trigger, scrolls and presses a key.

- The check runs with the trigger in the window and again with the page scrolled past it. It then puts back the scroll offsets and the focus.
- `PopupVisibility`, a new finding: no part of the popup shows after the key, or a part still shows after Escape.
- `KeyboardNavigation` also reports a key that leaves the focus on nothing or on an element that is not drawn.
- `PopupCheckFailed`, a new reason of `AuditError`: the trigger is not one element or takes no focus, or the page does not come to rest.
