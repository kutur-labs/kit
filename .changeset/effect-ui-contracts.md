---
"@kutur-kit/effect-ui": minor
---

Each element has a contract of its own, exported in its component's `parts`, and an override made for one element is no other's.

- Every component's style module exports `parts`: one contract for each element, named as its recipe (`parts.button` of `/button.css`, `parts.trigger` of `/select.css`), keyed `@kutur-kit/effect-ui/<Component>.<element>` or `@kutur-kit/effect-ui/<Component>` where the element is the component. An override made for a `Button` given to a `SwitchRoot` or a `Toggle` is a type error. `Input`'s `style` is made for the box it draws, keyed `@kutur-kit/effect-ui/Input` (`parts.frame`), and `inputStyle` for the `<input>`, keyed `@kutur-kit/effect-ui/Input.input` (`parts.input`), both typed `Part.OverrideOf`, as `ScrollAreaScrollbar`'s `thumbStyle` is. A popup's arrow on either side is one key, the inline side's contract made with `Part.also`.
- `/looks` no longer exports the shared contracts `free`, `ringed`, `positioned`, `floating` and `arrowed`. An app's own element makes its own contract: `Part.make("app/Card", Part.noFacts, { tokens: themes })`, or with `deny: ["boxShadow"]` and `tokens: layered` for one whose shadow holds its ring. `layered` is `themes` and `layers`.
- `modal.corner` is a look; the dialog's and the drawer's `corner`, and the toast's `action` and `close`, are overrides made for `Button`'s contract.
