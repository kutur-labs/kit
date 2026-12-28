---
"@kutur-kit/ui": patch
---

A key that opens a `ContextMenu`, a `Combobox` or an `Autocomplete` brings the area, the input or the arrow button into view first, as it does the trigger of a `Menu`, a `Select` and a `Popover`. With its area scrolled out of sight, a ContextMenu opened hidden and the focus went to nothing. An Autocomplete opened its list out of the window. A Combobox scrolled to its first or last option and could leave its input out of sight.

- With `multiple`, chips on the lines above the input may stay out of sight.
- The page does not scroll where the app opens a Combobox or an Autocomplete by its state, unless a key opened it before and the input or the arrow button has the focus.
- A click by an assistive technology on the arrow button counts as a key, but scrolls nothing if it leaves the focus elsewhere. Nor does one that opens a ContextMenu while the focus is outside its area.
- A trigger larger than the window counts as in view where the middle of its part in the window shows.
- The positioners of `Combobox` and `Autocomplete` hold an empty `<span hidden>` before their other children and read `openMethod` where the parts have it. It is optional: without it, a key does not scroll.
