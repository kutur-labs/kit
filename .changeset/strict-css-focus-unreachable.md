---
"@kutur-kit/strict-css": minor
---

A page that passed `Audit.check` can fail: `Audit.check` and `Audit.run` now report a box that scrolls to text or a drawing past its edge and that the keyboard cannot reach, as `Focus` with the new reason `Unreachable` (WCAG 2.1.1), at both levels.

- Safari does not make such a box a tab stop. The finding is read from the markup and is the same in every engine, also in Chromium and Firefox, which make most of these boxes a tab stop themselves.
- Set `tabindex="0"` on the box, with a role and a name. A box with a keyboard stop in it passes, as does one with an item of a composite widget that Tab or the focus enters, or with the listbox, tree or grid that a combobox drives. So do the popup of an open dialog, a box around an open ARIA modal, and a composite widget with `aria-activedescendant`, each while it has the focus. A disabled or inert control is no stop, and neither is a lone one with a negative `tabindex`.
- A box behind an open native modal is not checked. One behind an `aria-modal="true"` dialog is left out only where the page hides it with `aria-hidden` or `inert`.
- An exhaustive `match` on `Audit.FocusReason` needs a case for `Unreachable`, which holds `overflowX` and `overflowY`, the CSS px the box scrolls on each axis.
- `Reflow` now says that a container with `overflow-x: auto` must take the keyboard.
- `ClippedAway` now also reports the ring of an absolute or fixed control that a static box clips where a `filter`, `translate`, `offset-path`, `contain`, `will-change` or the like makes the box hold it.
- `Focus` no longer fails where a form has a field named as a member of the DOM, such as `<input name="parentElement">`.
