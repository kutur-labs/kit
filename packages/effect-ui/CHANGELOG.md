# @kutur-kit/ui

## 0.2.4

### Patch Changes

- 1b900d8: A key that opens a `Menu`, a `Select` or a `Popover` from its trigger brings the trigger into view first. Someone who tabbed to a button, scrolled on and pressed Enter got a hidden popup, and the focus went to nothing: no key did anything any more. The page and each scrolling box around the trigger now scroll no further than needed before the popup shows, and the popup has the focus. An app that did this itself for a key on the trigger can leave it out.

  - The package scrolls for nothing else: not for a pointer on the trigger, a trigger whose middle shows or a popup that the app opens by its state. One that the app opens before effect/ui/kit has forgotten the last key counts as opened by the key: while the popup before is closing, or while the focus is still on a trigger whose request the app turned down. `ContextMenu`, `Combobox`, `Autocomplete` and `DatePicker` open as before.
  - A `Menu`, a `ContextMenu` or a `Select` that last showed while its trigger was out of sight takes the focus the next time a key opens it in view, also while it is still closing. It showed without the focus.
  - The positioner of each of the three holds an empty `<span hidden>` before its other children.
  - The positioner and the `Content` function of each read `openMethod` where the parts they are given have it, and those of `Menu` and `Select` also `transitionStatus`. Both are optional: without `openMethod`, a key does not scroll.

## 0.2.3

### Patch Changes

- a170e6e: `effectUi()` links the compiled styles in development documents. A page rendered on the server, such as by Effect's `HtmlServerVite`, now paints styled before any script runs. Its document linked only plain stylesheets such as `reset.css`. Markup that a browser does not act on, such as a comment, a `<template>` or a preload, does not count as a script or a stylesheet of the document. A `</head>` in a comment or a script's text does not end the head, so the links stay out of that text. The preset adds one link to the compiled styles at the end of the head of every document that passes through `transformIndexHtml`, as a build does, and takes out the document's own `<link>` elements to that stylesheet, whatever their `media` or `type`. Client entries with a relative `src` are read too, so the plain stylesheets they import are linked.

  In development the linked stylesheet holds the rules of the style modules that have not run in the browser. A module's rules leave it when the module runs, before the browser paints, so the stylesheet repeats no module that adds its own rules, and a rule you delete is gone even if you edit a lazy module before it runs. An edit or a deletion of a module that has not run updates the stylesheet in the open page. Two modules that declare the same rule each still have it. A script that the preset adds to the document keeps the link up to date, also where the client imports no style module. A page that stays open through many edits does not hold on to the links and styles that they replace. HTML that the server already rendered keeps the rules of its classes until the module runs or the page reloads.

  In a document that a server writes without `transformIndexHtml` and that links the `href` of `virtual:strict-css`, updates start once a style module runs in the page. The README's "Development styles" lists what is covered.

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
