---
"@kutur-kit/strict-css": minor
---

`Audit.checkInteractions` and `Audit.interactions`, and `Audit.checkGroup` and `Audit.auditGroup` with `states: "all"` and a mouse, open the popup of each enabled item that has `aria-haspopup`, `role="combobox"` or `popovertarget`, except a native `<select>`. They focus the item, press Enter, or ArrowDown in a text field, and close the popup with Escape. They do this once with the item where the focus puts it and, if no popup rule failed, once with the page scrolled a window past it. They also close with Escape a popup that hovering, focusing or pressing the item opens, before they read the next state. They leave open what an item inside an open menu opens. The popup's own handlers run, so use a disposable page.

- `PopupVisibility`, a new finding: no part of the open popup shows in the window, because the popup is outside it, clipped or not drawn.
- `KeyboardNavigation`: a key that opens or closes the popup leaves the focus on nothing or on an element that is not drawn.

A closed popup that is still drawn, such as a drawer beside the window, counts as open unless it is `inert` or a `<dialog>` or popover that the browser holds closed.

Each such item adds one to three seconds to the check. A test of a few menu buttons can exceed Vitest's default timeout of five seconds, so raise its timeout.

The check fails with `AuditError` when the trigger does not take the focus or loses it before the key, when Enter opens no popup within a second, when Escape does not close it within a second, when the trigger does not name the open popup with `aria-controls` and the focus does not move into it, when the popup still moves after five seconds, when the key opens another document or removes the trigger, or when the driver has no `keyboard`. Leave an item out with `exclude`. `Audit.auditGroup` lists the popups it did not read, such as those of a trigger that nothing scrolls out of the window or that a virtualized list removes there, as skipped.
