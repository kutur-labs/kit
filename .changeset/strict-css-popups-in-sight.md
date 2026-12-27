---
"@kutur-kit/strict-css": minor
---

`Audit.checkInteractions` and `Audit.interactions`, and `Audit.checkGroup` and `Audit.auditGroup` with `states: "all"` and a mouse, open the popup of each enabled item that has `aria-haspopup`, `role="combobox"` or `popovertarget`. They focus the item, press Enter, or ArrowDown in a text field, and close the popup with Escape. They do this once with the item where the focus puts it and once with the page scrolled a window past it. They also close a popup that hovering, focusing or pressing the item opens before they read the next state. The popup's own handlers run, so use a disposable page.

- `PopupVisibility`, a new finding: no part of the open popup shows in the window.
- `KeyboardNavigation`: a key that opens or closes the popup leaves the focus on nothing or on an element that is not drawn.

The check fails with `AuditError` when Enter opens no popup within a second, when Escape does not close it, when the trigger does not name the open popup with `aria-controls` and the focus does not move into it, when the popup still moves after five seconds, when the key opens another document or removes the trigger, or when the driver has no `keyboard`. Leave an item out with `exclude`. `Audit.auditGroup` lists the popups it did not read, such as those of a trigger that nothing scrolls out of the window, as skipped.
