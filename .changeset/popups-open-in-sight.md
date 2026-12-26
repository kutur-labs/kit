---
"@kutur-kit/ui": patch
---

A popup that opens brings its trigger into view. `Menu`, `ContextMenu`, `Select` and `Popover` opened a popup that stayed hidden when their trigger was scrolled out of sight, and the focus went to nothing: whoever scrolled on from a button and pressed Enter could not use the keyboard any more. `Combobox`, `Autocomplete` and `DatePicker` opened theirs out of sight. The trigger now scrolls into view before the popup shows, and the popup or its input then has the focus. An app that scrolled to the trigger itself before it set `open` can leave that out.

- Only a popup opened from the keyboard or by a message of the app scrolls the page. For `Combobox`, `Autocomplete` and `DatePicker` a pointer does too, where a part of the field is out of view.
- In a box that snaps, the trigger comes to rest in view wherever the box has a place that shows it. A popup whose trigger cannot be brought into the window shows in the middle of it.
- A popup that takes the focus is no longer hidden while its trigger is out of sight. It lost the focus then, also when it was scrolled away while open, and did not get it back. A `PreviewCard` stays while the focus is in it.
- The positioner of each holds an empty `<span hidden>` before its other children.
- The positioner and the `Content` function of each read `open`, and those of `Menu`, `Select` and `Popover` also `openMethod`, where the parts they are given have them. Both are optional: without `open`, the trigger is not scrolled to.
