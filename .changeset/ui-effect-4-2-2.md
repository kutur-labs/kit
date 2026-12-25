---
"@kutur-kit/ui": minor
---

Requires Effect 4.2.2 or later, which moved a calendar's closed days from the drawing to the component.

- **Breaking change.** `CalendarContent`, `RangeCalendarContent`, `DatePickerContent`, `CalendarDay` and `RangeCalendarDay` no longer take `unavailable`. Pass the closed dates to the component instead: `Calendar(h, { props: { unavailable: dates, … } })`. The keyboard's first stop in the grid now skips them.
- Days show the number of the calendar's own system, so `Calendar` and `RangeCalendar` with `calendar: "persian"` draw Jalali months. The parts given to `CalendarContent` and `RangeCalendarContent` include `dayNumber`.
- **Breaking change.** `dayOfMonth` is gone from `@kutur-kit/ui/calendar`. Use the parts' `dayNumber`.
- Under forced colors a calendar underlines the day the keyboard is at. A DatePicker opened with the pointer puts the focus on a day without a ring, and the day looked like the ones beside it.
