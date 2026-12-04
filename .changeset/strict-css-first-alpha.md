---
"@kutur-kit/strict-css": minor
---

First alpha release: typed, compile-first styles for Effect UI.

A look is a typed value made in a style module from an object of CSS properties, each with its whole cascade. One property is one class, a later look replaces an earlier one property by property, and the build puts a style module's exports in the bundle as text.

- `/Look`, `/Cond`, `/Css` and `/Token` make looks, conditions, composed values, tokens, themes and the custom properties a view sets with a number. A value is text where its type is exact, a token or a value composed with `Css`. There is no raw CSS text and no selector.
- `/Part` states what a headless part does to its element and makes a contract of it: the properties a caller's `style` option may set.
- `/Style` puts looks on Effect UI elements and seals them: the builder's type takes no class, no inline style and no `forward` hook, and `StyleViolation` is thrown for a class or a style written through a cast, in every build. `Style.part` takes a headless part as a function and seals the element after it. Its runtime is 1,888 bytes minified and 1,067 gzipped.
- `/Sheet` gives the stylesheet of the looks a program has made, or of some of them, for a server render, a static file or a test.
- `/Refusal` exports the errors a style module throws and a build refuses with.
- `/vite` is the Vite plugin. It runs style modules at build time, names classes with short names assigned over the app, writes one stylesheet named by the hash of its bytes and links it from the page. In `vite dev` and Vitest it compiles a style module when it is loaded, with hashed names, and updates its rules on an edit. What it refuses has a code, a file and a line.
- The `strict-css` command compiles a library's style modules in place, keeps each as it was authored beside it and writes the library's stylesheet and manifest (`build`), writes a static stylesheet with no bundler (`extract`) and reports what a build would refuse (`check`). An app's plugin runs a library's authored style modules in its own build, so the library's classes take the app's names and its tokens are there for the app's style modules.

Requires Effect 4.2.0 or later, which ships Effect UI as `effect/ui`. The plugin requires Vite 8.3.6 or a later 8.x release, and the command `@effect/platform-node`; both are optional peers.
