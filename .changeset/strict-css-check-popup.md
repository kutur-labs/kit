---
"@kutur-kit/strict-css": minor
---

Adds `Audit.checkPopup({ trigger, popup, key, canScrollOut })` and `Audit.popup`, which check in a Playwright page that the popup of a trigger shows in the window when its key opens it. A menu that follows its trigger out of the window, or hides with it, opens out of sight for a reader who tabs to the trigger, scrolls and presses a key.

- The check runs with the trigger in the window and, without a finding, again with the trigger scrolled out of it. It then puts back the scroll offsets and the focus. If it cannot, it fails unless it has a finding. It does not put back what the keys changed on the page.
- `canScrollOut` says whether the check can scroll the trigger out of the window, down and by script, and defaults to `true`. Pass `false` for a trigger that the layout keeps there, such as one in a sticky header. The check tries it before it presses a key and fails with an `AuditError` if the page says otherwise, also later if the first visit of a trigger that scrolls out changes that.
- `PopupVisibility`, a new finding: no part of the popup shows after the key, or a part still shows after Escape.
- `KeyboardNavigation` also reports a key that leaves the focus on nothing or on an element that is not drawn.
- `PopupCheckFailed`, a new reason of `AuditError`: the trigger is not one element, takes no focus or shows no part of itself, `canScrollOut` does not hold on the page, the page does not come to rest, the scroll offsets or the focus cannot be put back after a check without a finding, the document has no scrolling element, or the host has no keyboard.
