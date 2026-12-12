---
"@kutur-kit/strict-css": minor
---

Close what the neon review found the types and the build took.

- `Surface.mask({ because, image, size, ... })` writes the `mask*` keys, which no look writes: the build reads no mask, and its report lists why the mask cuts nothing a reader needs. Keyframes may change a mask on an element that holds one; on any other they are refused (`SC114`).
- A region's element draws its text in the region's pair: a fill of text, an opacity between 0 and 1, a placeholder of its own or keyframes that set a color in its row are refused (`SC115`), the fill of text and the opacity in the types of `Look.merge` too. Its ring is read as any element's.
- An own fill that reads a token a region themes is read under the region's theme.
- A `Surface.decor` holds no text: a text color in its row, by `Look.merge` or a recipe's case, is a type error in the merge and refused by the build (`SC114`).
- A text color of `initial`, `revert`, `revert-layer` or `revert-rule` is refused in the types and when the module runs; `inherit` and `unset` are taken.
- A color by `Cond.visited` beside a translucent color is refused by the build, and is a type error where the color is a literal: the engines draw the visited color with that alpha.
- `Contrast.inactive` at rest is a type error in `Style.on` and in a recipe's base, as the build already refused it.
- `display: contents` on an element that takes focus is a type error: no ring is drawn around it.
- A part of a view transition plays once and changes 7 times at most in its run, unless `Motion.noFlash` states its keyframes make no flash.
- `Forced.edge` takes the colors 3:1 from Canvas, Field and ButtonFace in every palette (`Forced.edgeColors`), and a ring of one pair over another pair's fill is read in Firefox's palette too, whose `Highlight` is 2.94:1 on `Canvas`.
- `Surface.make` of a surface that is no ground, and `CustomFunction.call` with an argument of another kind or a parameter left out, say so in a sentence. A pseudo-element's fill names the surface look a pseudo-element takes.
