# @kutur-kit/strict

## 0.3.0

### Minor Changes

- 350ae94: Narrow hidden-script checks to common colliding pnpm commands and remove the `pnpmCommands` export.

## 0.2.0

### Minor Changes

- eb82a90: First stable version since 0.1.0. Install it with `pnpm add --config @kutur-kit/strict` and list its pnpmfile in `pnpm-workspace.yaml`, as the README shows. When upgrading from 0.1.0, expect `pnpm install` to fail in more cases:

  - A script has the name of a pnpm command, such as `deploy`, because `pnpm deploy` runs pnpm's command instead of the script. Rename such scripts. Scripts that pnpm runs by name pass; `clean`, `purge`, `rebuild`, `rb` and `tasks` in a workspace package pass only when the root has the same script. The commands are those of pnpm 12.30.
  - A `minimumReleaseAgeExclude` entry is not one package name with exact versions, or `minimumReleaseAgeExcludePrune` is not `true`.

  Each reported problem now says why it fails the install and how to fix it. The export `findViolations` is renamed to `findCatalogViolations`.

  This is `0.2.0-alpha.3` made stable. If you installed `@kutur-kit/strict@alpha`, install it again without the tag: `alpha` gets no new versions.

## 0.2.0-alpha.3

### Patch Changes

- e3a0a2f: Checks script names against the commands of pnpm 12.30, which adds `catalog` and runs an `xmas` script again.

## 0.2.0-alpha.2

### Patch Changes

- e0a1733: Checks script names against the commands of pnpm 12.21, which adds `fund`.

## 0.2.0-alpha.1

### Minor Changes

- 3918831: `pnpm install` fails when a script has the name of a pnpm command, such as `deploy`, because `pnpm deploy` runs pnpm's command instead of the script. When upgrading, rename such scripts. Scripts that pnpm runs by name pass; `clean`, `purge`, `rebuild`, `rb` and `tasks` in a workspace package pass only when the root has the same script.

## 0.2.0-alpha.0

### Minor Changes

- 2825085: Fails installs when a `minimumReleaseAgeExclude` entry is not one package name with exact versions, or `minimumReleaseAgeExcludePrune` is not `true`. Each reported problem now says why it fails the install and how to fix it. `findViolations` is renamed to `findCatalogViolations`.

## 0.1.0

- Adds a pnpm hook that fails installs when a workspace dependency bypasses the catalogs or uses a catalog entry that is not an exact version.
