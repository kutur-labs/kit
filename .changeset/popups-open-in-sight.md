---
"@kutur-kit/ui": patch
---

A key that opens a `Menu`, a `Select` or a `Popover` from its trigger brings the trigger into view first. Someone who tabbed to a button, scrolled on and pressed Enter got a hidden popup, and the focus went to nothing: no key did anything any more. The page and each scrolling box around the trigger now scroll no further than needed before the popup shows, and the popup has the focus. An app that did this itself for a key on the trigger can leave it out.

- The package scrolls for nothing else: not for a pointer on the trigger, a trigger whose middle shows or a popup that the app opens by its state. One that the app opens before effect/ui/kit has forgotten the last key counts as opened by the key: while the popup before is closing, or while the focus is still on a trigger whose request the app turned down. `ContextMenu`, `Combobox`, `Autocomplete` and `DatePicker` open as before.
- A `Menu`, a `ContextMenu` or a `Select` that last showed while its trigger was out of sight takes the focus the next time a key opens it in view, also while it is still closing. It showed without the focus.
- The positioner of each of the three holds an empty `<span hidden>` before its other children.
- The positioner and the `Content` function of each read `openMethod` where the parts they are given have it, and those of `Menu` also `transitionStatus`, for a `ContextMenu`. Both are optional: without `openMethod`, a key does not scroll.
