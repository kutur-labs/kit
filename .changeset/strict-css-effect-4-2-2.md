---
"@kutur-kit/strict-css": minor
---

Requires Effect 4.2.2 or later. That release changed how `effect/ui` types a view's content, so 0.1 does not type-check with it. Elements drawn with `Style.on` are accepted as children and returned from views again.

Chromium 161, Firefox 162 and a newer WebKit 27.2 answered for the table of properties, from the W3C's current data:

- `engines: 3` takes `Css.random`, `ViewTransition`'s `navigation` and `types` and `Cond.displayMode("picture-in-picture")`. `engines: 2` takes `Cond.heading`, `Cond.headingLevel`, the `integrity` of `Css.urlWith`, `borderShape` and the `animationTrigger` and `timelineTrigger` keys.
- A look takes `displayVisibility`, which WebKit reads.
- **Breaking change.** `positionVisibility` takes `"anchor-visible"`, the W3C's spelling, in place of `"anchors-visible"`.
- **Breaking change.** WebKit no longer applies to `::first-line` and `::first-letter` the properties CSS leaves out there. Keys that WebKit alone took, such as `boxDecorationBreak`, are refused, and `engines: 2` refuses `paddingInlineEnd` on a first letter.
- **Breaking change.** A contrast check refuses a color in `rec2020`. CSS Color 4 changed its curve, which WebKit reads and Chromium and Firefox do not, so one ratio does not hold in every browser. Write the color in `display-p3` or `oklch`.
- The audit passes over a control that an open modal hides with `aria-hidden` and takes focus back from, as Effect 4.2.2's `Dialog` does. It reported the control's focus as covered. A modal that hides the page and lets the keyboard into it is still reported.
- Checks under forced colors read Chromium 161's palettes.
- The audit counts a change of `display-visibility` as no motion under reduced motion, as it does `display`.
