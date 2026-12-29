---
"@kutur-kit/strict-css": minor
---

A page that passed `Audit.check` can fail: `Audit.check` and `Audit.run` now report a box that scrolls to text or a drawing past its edge and that the keyboard cannot reach, as `Focus` with the new reason `Unreachable` (WCAG 2.1.1), at both levels.

- Safari does not make such a box a tab stop. The finding is read from the markup, so Chromium and Firefox report it too, which make most of these boxes a tab stop themselves.
- Set `tabindex="0"` on the box, with a role and a name. A box with a keyboard stop in it that scrolls with it passes, as does one with an item of a composite widget that Tab or the focus enters, or with the listbox, tree or grid that a combobox or a text field controls, while both are in use. So do the popup of an open dialog, a box around an open ARIA modal, and a composite widget with `aria-activedescendant`, each while it has the focus. A widget inside another needs a way in of its own, except a submenu. A disabled or inert control is no stop, and neither is a lone one with a negative `tabindex`, one in a shadow host with a negative `tabindex`, one on top or one that is placed against something around the box, as `position: fixed` mostly is.
- An editable box in an editor passes where Tab reaches the editor, whatever it hides. One of `contenteditable="false"` is reported.
- What lies in a box of `content-visibility: auto` does not count, in any engine.
- A box behind an open native modal is not checked. One behind an open `aria-modal="true"` dialog is left out only where the page hides it with `aria-hidden` or `inert`.
- An exhaustive `match` on `Audit.FocusReason` needs a case for `Unreachable`, which holds `overflowX` and `overflowY`, the CSS px the box scrolls on each axis.
- `Reflow` now says that a container with `overflow-x: auto` must take the keyboard.
- Which elements `Focus` and `Target` take as focus targets is now read from the first role of the attribute that ARIA has, in any case of letters. `Target` still reads the role as written for an element that only a pointer uses. A `<summary>` that is not the first of its `<details>` is no focus target, and neither is an element with `contenteditable` that is no editor: one with another value, an SVG element or one inside an editor.
- Every rule now asks that same role whether `aria-disabled="true"` disables an element, so `role="ListBox"` counts as `role="listbox"` does. `Focus` reads the ring of an unavailable item of a `treegrid` too.
- What is on top, as an open popover, is now checked by every rule also where a box around it is at opacity 0, which does not fade it, and so is what lies in an element of `display: contents` at opacity 0. `inert` now reaches what a slot in an inert box holds.
- `ClippedAway` now also reports the ring of an absolute or fixed control that a static box clips where a `filter`, `translate`, `offset-path`, `contain`, `will-change` or the like makes the box hold it, and one that `content-visibility: auto` clips. It no longer counts the boxes around an element on top.
- What a native modal opened from an `inert` box holds is now checked by every rule, as the browser keeps it in use.
- `Focus` no longer fails where a form has a field named as a member of the DOM, such as `<input name="parentElement">`, also where the form itself takes the focus. A form named `adoptedStyleSheets` no longer lets transitions run while focus rings are read, nor loses the page's own adopted sheets.
