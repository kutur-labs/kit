---
"@kutur-kit/oxc": minor
---

The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports `import * as looks from "./x.css.ts"` and `export * as looks from "./x.css.ts"` outside a style module, which the types accept and the build refuses as `SC103`. A path with a query or a fragment, such as `./x.css.ts?v=2`, is reported too. One that asks Vite for the file's text, its address or a worker is not. Imports that only types read pass.
