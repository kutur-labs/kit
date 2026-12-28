---
"@kutur-kit/ui": patch
---

The arrows of `Calendar`, `RangeCalendar` and `DatePicker` are no longer `disabled` at the months of `min` and `max`, and keep the focus there: an arrow pressed into the last month lost it, and the next key did nothing. Such an arrow has `aria-disabled="true"`, stays in the tab order and turns no month. A test or a style that looks for `disabled` on it has to look for `aria-disabled`. The arrows of a disabled calendar keep `disabled`.

- `CalendarPrevious` and `CalendarNext` read the calendar's `root` where the parts they are given have it, to tell a disabled calendar from a bound.
- The README's "A button that waits" says how a `Button` that its own press disables keeps the focus, and how to turn it off as the trigger of a popup or of a `FileDrop`. It also says why such a button does not belong on a popup's `close` part.
