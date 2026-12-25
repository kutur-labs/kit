---
"@kutur-kit/oxc": minor
---

The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports a style module taken as a namespace outside a style module, which the types accept and the build refuses as `SC103`: `import * as looks from "./x.css.ts"`, `export * as looks from "./x.css.ts"` and an eager `import.meta.glob` that names no export. A path with a query or a fragment is reported too, `?raw`, `?url` and `?worker` included.

An import that nothing or only types read is reported unless it is written `import type`, since `verbatimModuleSyntax` keeps it. Where your `tsconfig.json` leaves that setting off, set the rule's option `verbatimModuleSyntax: false` and such an import passes in a TypeScript file. Declaration files and `declare module` blocks are not read.
