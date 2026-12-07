---
"@kutur-kit/oxc": minor
---

The `/effect-ui-stylex` preset replaces `/foldkit-stylex`, which is removed: it lints apps that draw with `@kutur-kit/effect-ui-stylex`, the successor of `@kutur-kit/foldkit-stylex-theme` and `@kutur-kit/foldkit-stylex`. When upgrading, import `@kutur-kit/oxc/effect-ui-stylex`, or extend `dist/effect-ui-stylex.json` in `.oxlintrc.json`, and rename the rules in your overrides and suppression comments:

| Before                             | After                                                                                                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kit/foldkit-stylex-attributes`    | `kit/effect-ui-class`. It reports a class chained on a drawn element or set on the element a drawn function is given, and a second class call on any element. `stylex.attrs` is how an element gets its class now. |
| `kit/foldkit-stylex-unstyled-view` | `kit/effect-ui-raw-part`. It reports a part of a component of `@kutur-kit/effect-ui-stylex` on a bare element where the library has a drawn function, such as `dialog.popup(h.div)`.                               |
| `kit/foldkit-stylex-condition-key` | `kit/effect-ui-stylex-condition-key` for a bare attribute key, media order and focus rank, and `kit/effect-ui-state-key` for keys on data attributes.                                                              |
| `kit/foldkit-stylex-hover-gate`    | `kit/effect-ui-stylex-hover-gate`, unchanged.                                                                                                                                                                      |
| `kit/foldkit-stylex-styles`        | Removed. `stylex.createTheme` is how an app themes the tokens.                                                                                                                                                     |
| `kit/foldkit-stylex-vite`          | Removed.                                                                                                                                                                                                           |

`kit/effect-ui-state-key` reports a StyleX key on a data attribute that effect/ui/kit does not write, one with conditions under it, and two on one property that one element can match. `kit/effect-ui-look-level`, which the preset leaves off, is for a library of drawn elements: it reports a look that sets one side or one physical axis, which a caller's `style` could not replace.

The preset also holds imports to what each package exports. `kit/effect-ui-internal-import` reports a module under an `internal` directory of effect/ui, such as `effect/ui/kit/internal/focus`, and a file of the effect package, such as `effect/dist/ui/kit/Dialog.js`. `kit/effect-ui-stylex-subpath` reports a file under the `src` or `dist` of `@kutur-kit/effect-ui-stylex`, and names the module to import where the package exports the file.

`kit/effect-ui-stylex-layers`, which the preset leaves off, is for the source of `@kutur-kit/effect-ui-stylex` itself: it reports an import that crosses the package's mechanism, design and components the wrong way, and a file of `src/components` that the package does not export.
