# @kutur-kit/ui

## 0.2.2

### Patch Changes

- Updated dependencies [c93f2e1]
  - @kutur-kit/strict-css@0.4.0

## 0.2.1

### Patch Changes

- Updated dependencies [24707b2]
  - @kutur-kit/strict-css@0.3.0

## 0.2.0

### Minor Changes

- e3a0a2f: Requires Effect 4.2.2 or later, which moved a calendar's closed days from the drawing to the component.

  - **Breaking change.** `CalendarContent`, `RangeCalendarContent`, `DatePickerContent`, `CalendarDay` and `RangeCalendarDay` no longer take `unavailable`. Pass the closed dates to the component instead: `Calendar(h, { props: { unavailable: dates, … } })`. The keyboard's first stop in the grid now skips them.
  - Days show the number of the calendar's own system, so `Calendar` and `RangeCalendar` with `calendar: "persian"` draw Jalali months. The parts given to `CalendarContent` and `RangeCalendarContent` include `dayNumber`.
  - **Breaking change.** `dayOfMonth` is gone from `@kutur-kit/ui/calendar`. Use the parts' `dayNumber`.
  - Under forced colors a calendar underlines the day the keyboard is at. A DatePicker opened with the pointer puts the focus on a day without a ring, and the day looked like the ones beside it.

### Patch Changes

- Updated dependencies [e3a0a2f]
  - @kutur-kit/strict-css@0.2.0

## 0.1.1

### Patch Changes

- Import `toggleGroup` and `segmentedTabs` from `@kutur-kit/ui/audit` to test keyboard navigation, selection, focus and pointer interactions. The presets can move focus and change selection on the test page.
- Keep ToggleGroup and segmented Tabs aligned when pressed. Separate adjacent controls and match their inner corner radii to the inset.
- Let segments grow with enlarged text and wrap long ToggleGroup labels on narrow screens. Keep focused tabs in view and selected labels visible in forced colors.

Requires `@kutur-kit/strict-css@^0.1.2`.

## 0.1.0

### Minor Changes

- First stable release of 43 components for Effect UI, from Button to VirtualList. Import each component from its own module, such as `@kutur-kit/ui/button`. Import its recipes and override contracts from the matching style module, such as `@kutur-kit/ui/button.css`.
- Use `effectUi()` from `@kutur-kit/ui/vite` to compile the components with your app's styles. Apps without Vite can import `@kutur-kit/ui/strict.css`.
- Customize the light and dark themes with `/tokens` and `/looks`. Use the `/audit` preset with the strict-css browser audit to check rendered pages.

Requires Effect 4.2 or later in the 4.x series and `@kutur-kit/strict-css@^0.1.1`.
