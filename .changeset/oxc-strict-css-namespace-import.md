---
"@kutur-kit/oxc": minor
---

The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports `import * as looks from "./x.css.ts"` and `export * as looks from "./x.css.ts"` outside a style module, which the types accept and the build refuses as `SC103`. Imports that only types read pass.
