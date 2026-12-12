---
"@kutur-kit/strict-css": minor
---

A part's state named like a condition of `Cond` shadows it, and the a11y examples' findings are closed.

- A part whose facts declare a state that means what a pseudo-class means (`disabled`, `enabled`, `checked`, `indeterminate`, `required`, `optional`, `read-only` or the kits' `readonly`, `invalid`, `valid`, `open` or the kits' `closed`, `hidden`) makes a look of its recipe or of an override of its contract that reads that condition, or the one opposed to it, a type error that names `facts.states.<name>`; a look behind a cast is refused when the style module runs. A state of interaction (`active`, `hover`, `focus-visible`, `focus-within`) shadows nothing. `Cond.ShadowedBy<L>` and `Look.Unshadowed<F, S>` are the types.
- The conditions given to `Motion.animations`, to `Motion.animate`'s options and to `Motion.transitions` are carried in the look's type (`Look.Branched<C>`, `Motion.Written<C>`), so the facts of a part they read and the states that shadow them are type errors where the recipe is written.
- `Motion.keyframes` of frames that move with no `{ reduced }`, a physical key in a frame (`width`), and a widened or `undefined` `schemes` list each say what to write.
- `SC115` is `SurfaceMisdrawn`: a surface drawn otherwise than the build reads it. A surface's ink or placeholder below 4.5:1 on its fill is `SC112 LowContrast`.
- `strictCss({ schemes: ["dark", "light"] })`, a scheme named twice and no scheme are type errors with a sentence.
- A hue given as an angle literal is held to a number as JavaScript prints it, in the types and when the module runs, then turned into degrees in [0, 360) to six decimals, as a number outside the range is; a hue or an alpha that is a calculation is written as `calc()` among a color's channels, and a hue's token is read by the color.
- `strict-css check` names modules by their real path, says "1 style module", and prints first the theme most refusals fail under, as a build's error does.
- Keyframes of a frame value the types refuse are refused once, at the frame, and not again where an animation runs them.
