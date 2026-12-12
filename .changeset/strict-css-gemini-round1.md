---
"@kutur-kit/strict-css": minor
---

Close what verification of the neon fixes found.

- A `Surface.decor` holds no text on it either: a text color of a pseudo-element on its row (`"::first-line"`, `"::before"`, `"::marker"`) and generated content that draws glyphs are refused by the build (`SC114`) and are a type error in `Look.merge`. `Css.content` of text, an attribute's text, a counter or a quotation mark is typed `Css.Glyphs`.
- A region's element is held to its pair by cell: an opacity between 0 and 1 is taken under `Cond.disabled` or where the row states `Contrast.inactive`, and keyframes of opacity are read where they hold it (filled forwards, repeated or longer than 5 seconds), so a fade held at 0.12 is refused and a popup that fades in to its own opacity is taken. `Reveal.onHover` of an opacity of 0, a drop shadow, a backdrop's blur and a blend of `"normal"` are taken on a region in the types, as the build took them.
- Keyframes stated with `Motion.noFlash` are named by the statement: the same frames made with no statement are other keyframes, which the statement does not answer for.
- A pseudo-element's color of `inherit`, `unset` or `currentColor` is read as its element's; where neither sets a color the sentence names the pseudo-element, not `::placeholder`.
- `Contrast.large` takes any weight at 24px or more, and a look of no weight sets none: `Contrast.large({ fontSize: text.xl, fontWeight: 600 })`, or merged with a weight of its own. A literal size is a type error that names the type scale.
- `Surface.own`'s ink over a fill it paints is a color: `inherit` and `unset` there are a type error, as the build refused them. `Surface.mask` of no field, `Forced.edge` of another system color, `CustomFunction.call` with an argument of `undefined` and `Surface.make` of a look that is no ground are type errors with a sentence.
- The audit's `TextFound` names the color of the pseudo-element that draws the text.
