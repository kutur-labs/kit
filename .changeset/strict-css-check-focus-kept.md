---
"@kutur-kit/strict-css": minor
---

**Breaking change** for an exhaustive `match` over the reasons of `AuditError`: it needs a case for the new reason `FocusCheckFailed`.

Adds `Audit.checkFocusKept(during)` and `Audit.focusKept(during)`, which run an action and check where it leaves the focus. A button that is removed or disabled by its own press can leave a keyboard user on nothing.

- Neither requires `Audit.Driver`, as the action presses the keys: both run under `Audit.layerVitest` and `Audit.layerPlaywright`. They require what the action requires, so one that runs `Audit.checkPopup` still needs the driver.
- `KeyboardNavigation` reports a focus on nothing or on an element that is not drawn, and `FocusObscured` one on an element with a part wider and taller than one CSS pixel of which no part shows in the window.
- The check waits until the page rests and reports what is there at its last reading. A loss of the focus or a clip that is over within the first second after the action is not reported. It is meant for a page that has come to rest: on one whose scripts still change it, the check can miss a change or report one that is already gone. The reference says which.
- `FocusCheckFailed` says that the check could not run: the check saw no focused element during the action, the page does not come to rest or the document changed.

If you already use `Audit.popup` or `Audit.checkPopup`, they change too:

- They now pass a popup or a focus that was fine, goes wrong and is fine again within the first second after the key. They could report it before.
- They now report a popup that closes or opens again, or a focus that is lost, just as the wait ends. They could pass it before.
- They now compare the focused element's rounded position across frames. Before, a focused item inside a popup that itself stayed in place was compared by identity only. An item that keeps moving, without an endless animation of its own that can move its box, can now fail with `PopupCheckFailed` after five seconds.
- Where they look at what a focused element or a trigger draws, and at what has to stay in place, they now walk open shadow roots in flat-tree order. A focused element in an open shadow root that only its slotted content draws now counts as drawn. A focused shadow host whose only drawn label is clipped inside its open shadow root can now be reported as undrawn (`KeyboardNavigation`), and for a popup or trigger that is a shadow host without a box (`display: contents`), the wait walks the open shadow root's children rather than light-DOM children directly (the focused item is still compared across frames).
