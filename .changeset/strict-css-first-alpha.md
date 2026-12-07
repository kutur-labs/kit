---
"@kutur-kit/strict-css": minor
---

First alpha release: typed, compile-first styles for Effect UI.

A look is a record of CSS properties whose type is its fields. A value by condition is written in the property, keyed by condition values, and one element is drawn by one recipe. Nothing is decided by position: the branch or the rule that says more is drawn, and a pair where neither does is a type error. The build puts a style module's exports in the bundle as literals.

- `/Look`, `/Cond`, `/Css` and `/Token` make looks, conditions, composed values, tokens, themes and the custom properties a view sets with a number. A token group is inherited (`Token.vars`), an element's own (`Token.local`) or the page's, which no theme sets (`Token.consts`). A value is text where its type is exact, a token or a value composed with `Css`. There is no raw CSS text and no selector.
- `/Recipe` makes the styles of one element: a base, variants with their defaults, compounds and dynamic props, compiled to tables the runtime reads with one property read a variant. `Recipe.Props`, `Recipe.Options` and `Recipe.Drawn` are derived from it.
- `/Part` states what a headless part does to its element and makes a contract of it: the properties a caller's override may set, and the token groups a theme reaches the element with. `Part.override` makes an override for a contract, in a cascade layer above every recipe's.
- `/Style` draws the element `h` makes for a tag with a recipe or a look, as `Style.on(h, "button", recipe, options)`, and seals it: the builder's type takes no class, no inline style, no state attribute of its part and no `forward` hook. Where effect/ui builds the element it is held to its recipe, in a page and in a server's render: a class that is not the recipe's, an inline declaration its part's contract does not list or a state written after its part is a `StyleError`, however it was written. Its runtime is about 2.5 kB minified and 1.5 kB gzipped.
- `/Render` fails a server render with the `StyleError` a view threw (`Render.strict`), and gives each one of a mounted page to a handler or throws it uncaught (`Render.layer`).
- `/Sheet` gives the stylesheet of the looks and recipes a program has made, or of some of them, for a server render, a static file or a test.
- `/Refusal` exports the errors a style module throws and a build refuses with.
- `/vite` is the Vite plugin. It runs style modules at build time, names classes with short names assigned over the app, writes one stylesheet named by the hash of its bytes, with a rule for each class an export holds, and links it from the page. In `vite dev` it compiles a style module when it is loaded, with hashed names, and updates its rules on an edit. What it refuses has a code, a file and a line.
- The `strict-css` command compiles a library's style modules in place, keeps each as it was authored beside it and writes the library's stylesheet and manifest (`build`), writes a static stylesheet with no bundler (`extract`) and reports what a build would refuse (`check`). An app's plugin runs a library's authored style modules in its own build, so the library's classes take the app's names and its tokens and contracts are there for the app's style modules.

Requires TypeScript 5.4 or later and Effect 4.2.0 or later, which ships Effect UI as `effect/ui`. The plugin requires Vite 8.3.6 or a later 8.x release, and the command `@effect/platform-node` and Node 22.15 or later; both are optional peers.
