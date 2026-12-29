---
"@kutur-kit/audit": minor
---

First stable version: typed audit events for Effect. Install it with `pnpm add @kutur-kit/audit effect`.

- `AuditEvent` defines an event once, with schemas for what it is about and what it records. Logging adds the time, and the actor and the trace where there are any. An entry that cannot be stored fails the action with a defect.
- Of the target, an entry has what the `view` of the event selects, or else the fields marked with `AuditKey.key`. No `Redacted` value is recorded in the target or the details. Every other value there is recorded, and so is the text of the `reason`.
- `@kutur-kit/audit/drizzle/postgres` stores entries in PostgreSQL. The entry of an event with `isolated: true` is kept when the transaction of its caller rolls back. By default it is committed through a second connection pool before `log` returns.
- The option `isolated: "afterRollback"` of the PostgreSQL layer needs no second pool. It writes the entry in the caller's transaction, and again after a rollback. If the process or the database ends between the rollback and that write, the entry is lost. The layer needs a client wrapped with `followTransactions` for this, and dies when it is built without one.
- `@kutur-kit/audit/testing` has an in-memory log for tests and a contract for other implementations of `AuditLog`.

It requires Effect 4.2.2 or later 4.x. The PostgreSQL adapter requires `drizzle-orm` 1.0.0-rc.6 and `@effect/sql-pg` 4.2.2 or later 4.x.

This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/audit@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
