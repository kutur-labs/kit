---
"@kutur-kit/strict": minor
---

First stable version since 0.1.0. Install it with `pnpm add --config @kutur-kit/strict` and list its pnpmfile in `pnpm-workspace.yaml`, as the README shows. When upgrading from 0.1.0, expect `pnpm install` to fail in more cases:

- A script has the name of a pnpm command, such as `deploy`, because `pnpm deploy` runs pnpm's command instead of the script. Rename such scripts. Scripts that pnpm runs by name pass; `clean`, `purge`, `rebuild`, `rb` and `tasks` in a workspace package pass only when the root has the same script. The commands are those of pnpm 12.30.
- A `minimumReleaseAgeExclude` entry is not one package name with exact versions, or `minimumReleaseAgeExcludePrune` is not `true`.

Each reported problem now says why it fails the install and how to fix it. The export `findViolations` is renamed to `findCatalogViolations`.

This is `0.2.0-alpha.3` made stable. If you installed `@kutur-kit/strict@alpha`, install it again without the tag: `alpha` gets no new versions.
