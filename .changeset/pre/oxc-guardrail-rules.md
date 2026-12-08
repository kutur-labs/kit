---
"@kutur-kit/oxc": minor
---

Add built-in and custom `kit/*` rules across `/base`, `/effect` and `/app`:

- `/base` turns on `import/no-cycle`, `no-empty`, `no-new-func`, `no-script-url`, `typescript/only-throw-error`, `typescript/prefer-promise-reject-errors` and the new `kit/no-unsafe-html`, `kit/no-silent-catch` and `kit/no-placeholder-code` rules. In test files, `/base` also turns on `kit/no-skipped-or-focused-tests` to reject `.only`, `.skip` and `.todo` across Vitest, `@effect/vitest`, Jest and `node:test`.
- `/effect` warns on classes that extend native `Error` through `effecttsgo/extends-native-error`.
- `/app` turns on `node/no-process-env`, `node/no-sync` and `kit/no-unbounded-concurrency` (`Promise.all`/`Promise.allSettled` over `.map`/`.flatMap`, and `{ concurrency: "unbounded" }`).
