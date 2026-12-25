---
"@kutur-kit/audit": minor
---

Gives isolated entries their own connections in the PostgreSQL adapter and keeps what an entry records out of the adapter's errors, spans and logs.

- `AuditPostgres.layer` and `make` open a second pool for isolated entries, with the config of the database's `PgClient`. Transactions that hold every connection of the app's pool can now log refusals, where they waited for each other. The pool adds up to 2 connections per layer. Change the limit with `{ isolatedConnections }`.
- `AuditPostgres.make` is an Effect that needs a `Scope`, which closes the pool.
- A write that fails dies with `EntryNotStored` in place of Drizzle's error. It holds the table, the kind of failure, the operation and the SQLSTATE if PostgreSQL defines it. It has no text of PostgreSQL and no name of a column or constraint, since a trigger can put a value of the entry in each.
- Each write reads the row back and compares every column with the entry. An entry that the table does not have, such as one a trigger dropped, dies with `EntryNotStored` and the reason `MissingRow`. A row that a trigger changed, a different entry under the same id, a second row of the entry and a value PostgreSQL cannot keep die with the reason `DifferentRow`. All of these were reported as stored. The write is rolled back, also inside the caller's transaction. The retry of an equal entry still passes.
- The role that writes entries needs `SELECT` on the whole table. Deferred constraints and triggers run before the comparison: all of them for an entry in its own transaction, and those of the entries table for one that joins yours.
- `TestAuditLog` dies of a different entry under a stored id, and `AuditLogContract.cases` checks this. Implementations of `AuditLog` must refuse it.
- The SQL of an entry is no longer traced or passed to the logger of the Drizzle database, as both could show what it records. A `Statement.CurrentTransformer` of the app no longer receives it. Each write has one span, `AuditLog.record`.
- The adapter needs `@effect/sql-pg` 4.2.2 or later 4.x, a new optional peer. Its types refuse PGlite, whose single connection cannot write an isolated entry inside a transaction.
