---
"@kutur-kit/access": minor
---

First stable version: permissions for Effect, defined as services. Install it with `pnpm add @kutur-kit/access effect`.

- `Permission` defines a permission, with a typed target if it needs one. Its policy is a Layer, and `check` and `require` are typed and traced. `Permission.restrictTo` limits a caller to some permissions, for example to the scopes of an agent token.
- `PermissionFilter` states the targets a permission allows as a `Condition` for list queries. `@kutur-kit/access/drizzle/postgres` translates it to SQL for PostgreSQL.
- `@kutur-kit/access/audit` records decisions of `require` with `@kutur-kit/audit`: those with the outcomes you choose, which is every one by default. It records none of `check`, and none of a `require` that the policy of a `check` calls.
- `@kutur-kit/access/testing` checks that a filter agrees with its policy on the targets you give it.

It requires Effect 4.2.2 or later 4.x. The Drizzle adapter requires `drizzle-orm` 1.0.0-rc.6, and `/audit` requires `@kutur-kit/audit` 0.1.0 or later 0.1.x.

This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/access@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
