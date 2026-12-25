---
"@kutur-kit/oxc": minor
---

The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports `import * as looks from "./x.css.ts"` and `export * as looks from "./x.css.ts"` outside a style module, which the types accept and the build refuses as `SC103`. A path with a query or a fragment, such as `./x.css.ts?v=2`, is reported too. One that asks Vite for the file's text, its address or a worker is not. In a TypeScript file an import that only types read passes. `import card = looks.card` reads it as a value where a value reads `card`. In a JavaScript file every namespace import of a style module is reported, since the build keeps one that nothing reads. Declaration files and `declare module` blocks are not read.
