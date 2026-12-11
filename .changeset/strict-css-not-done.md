---
"@kutur-kit/strict-css": minor
---

Fade a scroller's edges from its scroll, and refuse in the types what the build alone refused.

- `Surface.scrollFade({ axis, size })` fades the edges of a scroller past which its content lies, by a scroll-driven animation of its mask, with no statement. Its keyframes are the only ones that change a mask: a frame of a mask is a type error elsewhere, and refused when the module runs. `Surface.mask({ because })` stays for any other mask.
- `Cond.within`, `Cond.beside` and `Cond.has` of a mark whose facts have a state that shadows the condition read (`Cond.within(row, Cond.disabled)` of a mark that promises `disabled`) are a type error and refused when the module runs. A mark drawn on a part with such a state promises it: `Cond.mark(name, facts)`.
- A part of a view transition takes no `animationComposition`, `animationTimeline`, range or paused play state, and a delay is a time literal of 0s or more, in the types and when the module runs: a transition whose part never ends holds the page on its snapshots.
- `Recipe.make` refuses in the types a case that colors or draws text over a decor its base or another variant draws, as `Look.merge` does of two looks.
