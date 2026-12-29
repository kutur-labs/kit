---
"@kutur-kit/strict-css": minor
---

A page that passed `Audit.check` can fail, also at AA: `Audit.check` and `Audit.run` now report a box that scrolls and hides text or an image past its edge, where nothing on it or in it could take the keyboard. The finding is `Focus` with the new reason `Unreachable` (WCAG 2.1.1), at both levels.

- Safari does not make such a box a tab stop, so a reader without a pointer cannot scroll it there. Chromium and Firefox make most of these boxes a tab stop themselves. The finding is read from the markup and the styles, so an audit in Chromium or Firefox reports it too.
- Set `tabindex="0"` on the box, with a role and a name, or let its content fit. If a control beside the box scrolls or opens it by a script, name the box in the control with `aria-controls`, or leave it out with `exclude`.
- Only plain boxes are judged, and every other one passes without a finding: one that is or holds a control, a link or an element with a `role`, a `tabindex` or an ARIA attribute (but for `aria-label`, and `aria-hidden` on what is in the box), one that is placed or transformed, and more. The [limitations in the reference](https://github.com/kutur-labs/kit/blob/main/packages/strict-css/reference.md#limitations) say which.
- An exhaustive `match` on `Audit.FocusReason` needs a case for `Unreachable`. It holds `overflowX` and `overflowY`, the CSS px the box scrolls on each axis, or 0 on an axis that hides nothing.
- `Reflow` now says that a container with `overflow-x: auto` must take the keyboard.
