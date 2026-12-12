---
"@kutur-kit/strict-css": minor
---

Class every key a look takes by what a reader is owed, and write three more by construction.

- Every key of the table has one class: neutral, written only through a constructor, or refused (`src/internal/classes.ts`). A key the W3C's data gives the table has no class until one is written, and fails to compile. `speak` and `speakAs` are refused.
- Keyframes are `Motion.keyframes(frames, { reduced })`, and run by `Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill }))`: a look writes no key of an animation. A delay is a time literal and a count a number literal or `"infinite"`, and a value by condition is one animation's. `Look.keyframes` is removed. A part of a view transition keeps its animation keys.
- What can hide or move an element that takes focus (`opacity`, `scale`, `zoom`, `rotate`, `translate`, `transform`, `clipPath`, the `offset` keys) is written by `Focus.shown(fields)`: `Style.on` refuses such an element whose drawing writes one in a plain look, and the build reads what `Focus.shown` writes in each cell of focus, where the element keeps the browser's ring too (SC122).
- Text sizes come from `TypeScale.make(sizes)`, a new module: `fontSize` takes a size of a scale, a token whose default is one, or a keyword every key takes, and a frame of keyframes takes none. A size branched by the window's width, height or density, or a container's size, more than 2.5 times apart is a type error for sizes of one unit, as the build refuses every one. `Contrast.large` takes a size of a scale.
