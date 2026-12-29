---
"@kutur-kit/access": minor
---

First stable version: permissions for Effect, defined as services. Install it with `pnpm add @kutur-kit/access effect`.

- `Permission` defines a permission with a typed target. Its policy is a Layer, and `check` and `require` are typed and traced. `Permission.restrictTo` limits a caller to some permissions, for example to the scopes of an agent token.
- `PermissionFilter` and `Condition` state the targets a permission allows as a condition for list queries. `@kutur-kit/access/drizzle/postgres` translates it to SQL.
- `@kutur-kit/access/audit` records decisions with `@kutur-kit/audit`.
- `@kutur-kit/access/testing` checks that a filter agrees with its policy.

It requires Effect 4.2.2 or later 4.x. The Drizzle adapter requires `drizzle-orm` 1.0.0-rc.6, and `/audit` requires `@kutur-kit/audit` 0.1.0.

This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/access@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
