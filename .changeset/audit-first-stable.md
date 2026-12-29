---
"@kutur-kit/audit": minor
---

First stable version: typed audit events for Effect. Install it with `pnpm add @kutur-kit/audit effect`.

- `AuditEvent` defines an event once, with schemas for what it is about and what it records. Logging fills in the time, the actor and the trace, keeps secrets out of entries and fails the action when its entry cannot be stored.
- `@kutur-kit/audit/drizzle/postgres` stores entries in PostgreSQL. An isolated entry stays recorded when the transaction of its caller rolls back. It is written through a second pool, or after the rollback with `isolated: "afterRollback"`.
- `@kutur-kit/audit/testing` has an in-memory log for tests and a contract for other implementations of `AuditLog`.

It requires Effect 4.2.2 or later 4.x. The PostgreSQL adapter requires `drizzle-orm` 1.0.0-rc.6 and `@effect/sql-pg` 4.2.2 or later 4.x.

This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/audit@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
