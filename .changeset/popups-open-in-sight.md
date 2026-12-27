---
"@kutur-kit/ui": patch
---

A popup that opens brings its trigger into view. `Menu`, `ContextMenu`, `Select` and `Popover` opened a popup that stayed hidden when their trigger was scrolled out of sight, and the focus went to nothing: whoever scrolled on from a button and pressed Enter could not use the keyboard any more. `Combobox`, `Autocomplete` and `DatePicker` opened theirs out of sight. The trigger now scrolls into view before the popup shows, and the popup or its input then has the focus. An app that scrolled to the trigger itself before it set `open` can leave that out.

- Only a popup opened from the keyboard or by a message of the app scrolls the page for a trigger of which a part shows. For `Combobox`, `Autocomplete` and `DatePicker` a pointer does too.
- A popup that takes the focus and that nobody can see closes: once its trigger is scrolled out of sight, or where nothing brings the trigger into view. It emits `RequestedClose` with the reason `escape-key`, and the focus goes back to the trigger. It was hidden before and lost the focus, or kept it out of the window. A `ContextMenu` and a popup with `sticky` stay at the window's edge.
- A popup that the app opens from behind a modal dialog closes, and leaves the focus in the dialog.
- A popup that moves to another trigger while it is open brings that one into view.
- A `PreviewCard` that holds the focus closes once it is out of sight. It was hidden, and the focus with it.
- The positioner of each holds an empty `<span hidden>` before its other children.
- The positioner and the `Content` function of each read `open`, and those of `Menu`, `Select` and `Popover` also `openMethod`, where the parts they are given have them. Both are optional: without `open`, a popup neither brings its trigger into view nor closes out of sight.
