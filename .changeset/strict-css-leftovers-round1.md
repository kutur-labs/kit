---
"@kutur-kit/strict-css": minor
---

Close what verification of the last round found: a scroller's fade, a view transition's times and a mark drawn on two parts.

- `Surface.scrollFade({ axis, size })` takes a size that is a length literal of at most `4rem`, `4em` or `64px`, and holds each fade to a quarter of the box. It writes the scroller's overflow on its axis, `auto`: another look merged with it that writes it is a type error, and a recipe's case that makes it other than `auto` or `scroll` is refused by the build (`SC114`). A look that holds the fade and draws a ring of its own (`Focus.ring`, `Focus.inside`, `Focus.within`) is a type error and refused by the build: the mask cut the ring in Chromium and Firefox, and the whole ring in WebKit. Draw the scroller with `Focus.delegated` and a container around it with `Focus.within`.
- A part of a view transition takes a delay and a duration from 0s to 1s, time literals as JavaScript prints them, in the types and when the module runs: a part that waited or ran for a day held the page on its snapshots with input blocked.
- A mark may promise more of the states that shadow a condition than a part it is drawn on writes, so one mark is drawn on two parts whose states differ; its readers are refused each condition those states shadow. A mark that promises another fact a part does not write is refused with a sentence that names the mark.
- Two marks of one name are named by their files, from the directory both are in. `strict-css check` says a look a barrel re-exports once, by the module that made it.
