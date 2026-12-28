---
"@kutur-kit/ui": patch
---

A key that opens a `ContextMenu`, a `Combobox` or an `Autocomplete` brings the area, the input or the arrow button into view first, as it does the trigger of a `Menu`, a `Select` and a `Popover`. With its area scrolled out of sight, a ContextMenu opened hidden and the focus went to nothing. An Autocomplete opened its list out of the window. A Combobox scrolled to its first or last option and could leave its input out of sight.

- With `multiple`, chips on the lines above the input may stay out of sight.
- Where the app opens a Combobox or an Autocomplete by its state, this package scrolls to the input or the arrow button only if that has the focus and effect/ui/kit read the last request to open the list as the keyboard's. It reads a key so, and text that is typed, pasted or dropped into the input. It keeps that reading also where the app turned the request down, until the next request.
- A click by an assistive technology on the arrow button counts as a key, but nothing scrolls to the button if the click leaves the focus elsewhere. A `contextmenu` event on the area of a ContextMenu brings the area into view, wherever the focus is, if its `pointerType` is the empty string. Any other one, such as a plain `MouseEvent`, counts as a pointer's and scrolls nothing.
- effect/ui/kit can still scroll to the option that is highlighted as the list first shows, unless the list is `virtualized`. Examples are the selected option of a Combobox after a click, where it is among the options shown, and the first option of a list with `autoHighlight: "always"`. The page may move for that alone.
- A trigger larger than the window counts as in view where the middle of its part in the window shows.
- The positioners of `Combobox` and `Autocomplete` hold an empty `<span hidden>` before their other children and read `openMethod` where the parts have it. It is optional: without it, this package does not scroll to the input or the arrow button, and effect/ui/kit can still scroll to the highlighted option.
