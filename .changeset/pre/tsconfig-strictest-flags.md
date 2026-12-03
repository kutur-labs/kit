---
"@kutur-kit/tsconfig": minor
---

`base.json` turns on `noImplicitReturns`, `noPropertyAccessFromIndexSignature` and `isolatedModules`, and turns off `allowUnreachableCode` and `allowUnusedLabels`, so it sets every option of `@tsconfig/strictest`. When upgrading, read a key of an index signature with brackets, such as `match.groups?.["name"]`, return a value on every path of a function that returns one, and delete unreachable code and unused labels.
