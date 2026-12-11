---
"@kutur-kit/strict-css": minor
---

A part's state named like a condition of `Cond` shadows it, and the a11y examples' findings are closed.

- A part whose facts declare a state named like a pseudo-class (`disabled`, `checked`, `open`, `required`, `read-only`, `indeterminate`, `invalid`, `hidden` and every other `Cond` has) makes a look of its recipe or of an override of its contract that reads that condition, or the one opposed to it, a type error that names `facts.states.<name>`; a look behind a cast is refused when the style module runs. `Cond.ShadowedBy<L>` and `Look.Unshadowed<F, S>` are the types.
- `SC115` is `SurfaceMisdrawn`: a surface drawn otherwise than the build reads it. A surface's ink or placeholder below 4.5:1 on its fill is `SC112 LowContrast`.
- `strictCss({ schemes: ["dark", "light"] })`, a scheme named twice and no scheme are type errors with a sentence.
- A hue given as an angle literal is turned into degrees in [0, 360), as a number was; a hue or an alpha that is a calculation is written as `calc()` among a color's channels, and a hue's token is read by the color.
- `strict-css check` names modules by their real path, says "1 style module", and prints first the theme most refusals fail under, as a build's error does.
- Keyframes of a frame value the types refuse are refused once, at the frame, and not again where an animation runs them.
