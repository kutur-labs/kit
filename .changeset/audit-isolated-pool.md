---
"@kutur-kit/audit": minor
---

Gives isolated entries their own connections in the PostgreSQL adapter and keeps what an entry records out of the adapter's errors.

- `AuditPostgres.layer` and `make` open a second pool for isolated entries, with the config of the database's `PgClient`. Transactions that hold every connection of the app's pool can now log refusals, where they waited for each other. The pool adds up to 2 connections per layer. Change the limit with `{ isolatedConnections }`.
- `AuditPostgres.make` is an Effect that needs a `Scope`, which closes the pool.
- A write that fails dies with `EntryNotStored` in place of Drizzle's error. It holds the table, the kind of failure, the SQLSTATE and the column or constraint. It has no text of PostgreSQL or Drizzle, whose messages, details and parameters could quote the entry in logs and error trackers.
- The adapter needs `@effect/sql-pg` 4.2.2 or later 4.x, a new optional peer. Its types refuse PGlite, whose single connection cannot write an isolated entry inside a transaction.
