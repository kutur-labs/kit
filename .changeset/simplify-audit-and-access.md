---
"@kutur-kit/audit": minor
"@kutur-kit/access": minor
---

Simplify `@kutur-kit/audit/drizzle/postgres` by removing per-write catalog inspection, `SET CONSTRAINTS ... IMMEDIATE`, pre-commit `repair`/`verify` round trips, and the `UnsupportedTable` and `SharedConstraint` reasons. Writes now execute `INSERT ... ON CONFLICT (id) DO NOTHING RETURNING id` with a primary-key comparison only when no row is returned, while keeping `ownConnection`, `isolatedTimeout`, `followTransactions`, and lean `isolated: "afterRollback"`.

Simplify `@kutur-kit/access/drizzle/postgres` by removing `fromDriver` neighboring-value probing (`Stored.near`). SQL type bounds checks and `fromDriver(toDriver(value))` round-trip validation remain.
