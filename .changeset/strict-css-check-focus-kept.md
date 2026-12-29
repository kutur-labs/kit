---
"@kutur-kit/strict-css": minor
---

**Breaking change** for an exhaustive `match` over the reasons of `AuditError`: it needs a case for the new reason `FocusCheckFailed`.

Adds `Audit.checkFocusKept(during)` and `Audit.focusKept(during)`, which run an action and check where it leaves the focus. A button that is removed or disabled by its own press can leave a keyboard user on nothing.

- Neither requires `Audit.Driver`, as the action presses the keys: both run under `Audit.layerVitest` and `Audit.layerPlaywright`. They require what the action requires, so one that runs `Audit.checkPopup` still needs the driver.
- `KeyboardNavigation` reports a focus on nothing or on an element that is not drawn, and `FocusObscured` one on an element of which no part shows in the window.
- The focus has a second after the action to come back and to show. Where it is lost or clipped away while the check waits for the page to rest, and that is over within the second, nothing is reported, in whichever frame of the wait it starts. One that is there at the last reading after the second is reported, also where something else had the focus for a part of a frame.
- `FocusCheckFailed` says that the check could not run: nothing had the focus during the action, the page does not come to rest or the document changed.
