---
"@kutur-kit/effect-ui": minor
---

First alpha release. [@effect/ui-kit](https://github.com/Effect-TS/ui)'s components, drawn with StyleX as Effect UI view functions: `Button`, `Input`, and the elements of `Dialog`, `Field` and `Select`, each with a typed `style` option that is applied last. Every pressable control takes the same `variant`, `tone` and `size`. An icon's box is the line of the text beside it and sits in the control's cap, a field's label and caption start where its icon does, edges are hairlines of shadow and corners are squircles where the browser draws them. The tokens in `/tokens.stylex` are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. The other components of @effect/ui-kit follow in later alphas.

Install it with `@kutur-kit/effect-ui-stylex`, a peer, which holds the Vite preset, the reset stylesheet and the browser audit.

Effect UI is not on npm. Install `@effect/ui` and `@effect/ui-kit` from the commit the README names, both from the same one.
