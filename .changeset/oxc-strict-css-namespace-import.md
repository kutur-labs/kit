---
"@kutur-kit/oxc": minor
---

The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports a style module taken as a namespace outside a style module, which the types accept and the build refuses as `SC103`: `import * as looks from "./x.css.ts"`, `export * as looks from "./x.css.ts"` and an eager `import.meta.glob` that names no export. A path with a query or a fragment is reported too, `?raw`, `?url` and `?worker` included.

An import that nothing or only types read is reported unless it is written `import type`, since `verbatimModuleSyntax` keeps it. Where your `tsconfig.json` leaves that setting off, set the rule's option `verbatimModuleSyntax: false` and such an import passes in a TypeScript file other than `.cts`, where every namespace import is reported. Declaration files and `declare module` blocks are not read.

An eager glob whose patterns are relative is matched against the files on disk as `vite build` matches it, with `@globstar/core` and `@globstar/walk`: the directory its patterns share, the patterns that leave files out, `base`, `exhaustive` and `caseSensitive` count. A glob from the root, behind an alias or in a package is read by its text and reported wherever a style module's name can end as a pattern does, also where no such file exists. Write such a pattern relative to the file, or add `"!**/*.css.*"` to leave style modules out. `Object.keys(import.meta.glob(…))` passes. The README lists what the rule reports beyond the build and what it cannot see. The rule needs Node 22 or later.
