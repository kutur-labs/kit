---
"@kutur-kit/ui": patch
---

A popup that opens brings its trigger into view. `Menu`, `ContextMenu`, `Select` and `Popover` opened a popup that stayed hidden when their trigger was scrolled out of sight, and the focus went to nothing: whoever scrolled on from a button and pressed Enter could not use the keyboard any more. `Combobox`, `Autocomplete` and `DatePicker` opened theirs out of sight. The trigger now scrolls into view before the popup shows, and the popup or its input then has the focus. An app that scrolled to the trigger itself before it set `open` can leave that out.

- Only a popup opened from the keyboard or by a message of the app scrolls the page. For `Combobox`, `Autocomplete` and `DatePicker` a pointer does too, where a part of the field is out of view.
- The positioner of each holds an empty `<span hidden>` before its other children.
- `MenuPositioner`, `SelectPositioner`, `ComboboxPositioner`, `AutocompletePositioner`, `DatePickerPositioner` and `PopoverPositioner`, and the `Content` function of each, read more of the parts they are given, such as `open`. A view that passes on what the component gives it does not change.
