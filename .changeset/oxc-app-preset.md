---
"@kutur-kit/oxc": minor
---

Add the `/app` preset for application code. It reports every type assertion and every `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck` comment; `as const` and `satisfies` pass. Extend it after `/base` or `/effect`.

`/base` now also reports a `default` case on a `switch` that already names every member of its union, where the `default` would hide a member added later. Remove the `default`.
