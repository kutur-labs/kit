# @kutur-kit/audit

## 0.2.0

### Minor Changes

- 63e6ec4: Simplify `@kutur-kit/audit/drizzle/postgres` by removing per-write catalog inspection, `SET CONSTRAINTS ... IMMEDIATE`, pre-commit `repair`/`verify` round trips, and the `UnsupportedTable` and `SharedConstraint` reasons. Writes now execute `INSERT ... ON CONFLICT (id) DO NOTHING RETURNING id` with a primary-key comparison only when no row is returned, while keeping `ownConnection`, `isolatedTimeout`, `followTransactions`, and lean `isolated: "afterRollback"`.

  Simplify `@kutur-kit/access/drizzle/postgres` by removing `fromDriver` neighboring-value probing (`Stored.near`). SQL type bounds checks and `fromDriver(toDriver(value))` round-trip validation remain.

## 0.1.0

### Minor Changes

- eb82a90: First stable version: typed audit events for Effect. Install it with `pnpm add @kutur-kit/audit effect`.

  - `AuditEvent` defines an event once, with schemas for what it is about and what it records. Logging adds the time, and the actor and the trace where there are any. An entry that cannot be stored fails the action with a defect.
  - Of the target, an entry has what the `view` of the event selects, or else the fields marked with `AuditKey.key`. With `view: false` it has no target. Details that are `undefined` are left out. No `Redacted` value is recorded in the target or the details. The text of the `reason` is recorded as given.
  - `@kutur-kit/audit/drizzle/postgres` stores entries in PostgreSQL. The entry of an event with `isolated: true` is kept when the transaction of its caller rolls back. By default it is committed through a second connection pool before `log` returns.
  - The option `isolated: "afterRollback"` of the PostgreSQL layer needs no second pool. It writes the entry in the caller's transaction, and again after a rollback. The entry is lost if the process or the database ends before the transaction commits or, after a rollback, before that second write does. The layer needs a client wrapped with `followTransactions` for this, and dies when it is built without one.
  - `@kutur-kit/audit/testing` has an in-memory log for tests and a contract for other implementations of `AuditLog`.

  It requires Effect 4.2.2 or later 4.x. The PostgreSQL adapter requires `drizzle-orm` 1.0.0-rc.6 and `@effect/sql-pg` 4.2.2 or later 4.x.

  This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/audit@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.

## 0.1.0-alpha.10

### Minor Changes

- 6c0dfb5: Records isolated entries without a second connection, and tells reporters why an entry is not stored.

  - `AuditPostgres.layer` and `make` take `isolated: "afterRollback"`, with a client from the new `AuditPostgres.followTransactions`. An isolated entry is written in the caller's transaction, and again once that is rolled back and gave its connection back. So a log waits for no connection while its transaction holds one, which it can do for ever behind a pooler that all processes share. A transaction commits nothing without its entries, a `NOTIFY` included: they are all compared with the table before the commit, for 3 round trips in total for each `AuditLog` that wrote some, and it dies where one is missing and cannot be written or differs. Where PostgreSQL could not serialize the transaction or ended it for a deadlock, that fails with a `SqlError`, so that the app can run it again. Triggers that change or delete entries and deferrable triggers of the entries table are not supported, and the README says what of them is caught. An entry is left for later only in a transaction that PostgreSQL itself says has failed, whatever code a trigger raises. In a read-only transaction the log dies. A transaction dies in place of the commit too while a nested one with an isolated entry has not finished, as in a fiber that nobody waits for. The layer can end before the transaction does. Transactions that your own SQL ends, `PREPARE TRANSACTION` included, are not supported: `withTransaction` dies after one, unless your SQL started another. One whose entry cannot be written after the rollback dies with `EntryNotStored`, and the first write that finds no connection or takes too long is the last that is tried. The entry of a refusal is lost if the process ends between the rollback and the write: PostgreSQL has no way to avoid both that and a second connection. There is no second pool with this option. The default, `"ownConnection"`, works as before.
  - `EntryNotStored` declares its fields as `ErrorReporter.attributes`. Its `reason` is an `AuditPostgres.Reason`, a closed list that is exported, with the new `UnfinishedTransaction` and `UnfollowedTransaction`.

## 0.1.0-alpha.9

### Minor Changes

- 2bd0007: Limits how long a caller waits for an isolated entry in the PostgreSQL adapter.

  - `AuditPostgres.layer` and `make` take `{ isolatedTimeout }`, 10 seconds by default. When it passes, the write dies with `EntryNotStored` and the reason `IsolatedTimeout`. Transactions that hold every connection of a pooler, each waiting for its isolated entry, waited for each other without end.
  - The caller does not wait for PostgreSQL to cancel the write, and neither does one that is interrupted. Behind PgBouncer, that took 5 seconds more.
  - An isolated entry gives its connection up within about 5 seconds of the limit, also when its `COMMIT` or `ROLLBACK` gets no answer. The connection returns to the pool for isolated entries or is replaced, and the scope of the layer waits no longer than that to close. A connection that is still being opened has the `connectTimeout` of the client's config instead.
  - An entry whose transaction was already committing can be stored although the write died.

## 0.1.0-alpha.8

### Minor Changes

- a170e6e: Gives isolated entries their own connections in the PostgreSQL adapter and keeps what an entry records out of the adapter's errors, spans and logs.

  - `AuditPostgres.layer` and `make` open a second pool for isolated entries, with the config of the database's `PgClient`. Transactions that hold every connection of the app's pool can now log refusals, where they waited for each other. The pool adds up to 2 connections per layer. Change the limit with `{ isolatedConnections }`.
  - `AuditPostgres.make` is an Effect that needs a `Scope`, which closes the pool.
  - A write that fails dies with `EntryNotStored` in place of Drizzle's error. It holds the table, the kind of failure, the operation and the SQLSTATE if PostgreSQL defines it. It has no text of PostgreSQL and no name of a column or constraint, since a trigger can put a value of the entry in each.
  - Each write reads the row back and compares every column with the entry. PostgreSQL compares the JSON, so two numbers that JavaScript rounds to one count as different. An entry that the table does not have, such as one a trigger dropped, dies with `EntryNotStored` and the reason `MissingRow`. A row that a trigger changed, a different entry under the same id and a value PostgreSQL stores as another die with the reason `DifferentRow`. All of these were reported as stored. The write is rolled back, also inside the caller's transaction. The retry of an equal entry still passes, and is checked in the same way.
  - `MissingRow`, `DifferentRow`, `UnsupportedTable` and `SharedConstraint` are the reasons when PostgreSQL accepts the statements. When it refuses one, such as an insert into a foreign table or a view it cannot update, a value that `jsonb` cannot hold or an entry that a constraint or a trigger refuses, `EntryNotStored` has the reason and the SQLSTATE of that error instead. Nothing is stored in either case.
  - Deferred constraints and triggers run before the comparison on every write: all of them for an entry in its own transaction, and those of the entries table for one that joins yours, where they stay `IMMEDIATE` until it ends. Later statements of your transaction, and deferred constraints and triggers of other tables, can still change the entry or quote it in an error at the commit.
  - Every write checks the entries table in PostgreSQL's catalog. It dies with `EntryNotStored` for a view, a foreign, partitioned or temporary table or one with child tables. The reason is `UnsupportedTable` if PostgreSQL accepts the insert. It dies with `SharedConstraint` when a deferrable constraint of the table and one of another table in its schema have the same name, since PostgreSQL would run both. The README lists what you can add to the table and what the adapter does not detect.
  - The role that writes entries needs `SELECT` on the whole table.
  - `TestAuditLog` dies of a different entry under a stored id, and `AuditLogContract.cases` checks this. Implementations of `AuditLog` must refuse it.
  - The SQL of an entry is no longer traced or passed to the logger of the Drizzle database, as both could show what it records. A `Statement.CurrentTransformer` of the app no longer receives it. Each write has one span, `AuditLog.record`.
  - The adapter needs `@effect/sql-pg` 4.2.2 or later 4.x, a new optional peer. Its types refuse PGlite, whose single connection cannot write an isolated entry inside a transaction.

## 0.1.0-alpha.7

### Minor Changes

- e3a0a2f: Requires Effect 4.2.2 or later: the `effect` peer range is now `^4.2.2`. The PostgreSQL adapter requires `drizzle-orm` 1.0.0-rc.6.

## 0.1.0-alpha.6

### Patch Changes

- afef502: Requires Effect 4.2.0 or later: the `effect` peer range is now `^4.2.0`.

## 0.1.0-alpha.5

### Patch Changes

- e0a1733: `@kutur-kit/audit/drizzle/postgres` accepts the database of `drizzle-orm/effect-postgres` on Effect 4.1.3 and later, where `PgClient` no longer extends `SqlClient`. Tested with Effect 4.1.4.

## 0.1.0-alpha.4

### Patch Changes

- e6b2d2b: Imports Effect modules by subpath, so unbundled runs and esbuild bundles load only the modules the package uses.

## 0.1.0-alpha.3

### Minor Changes

- 829c058: Requires Effect 4.1. Audit entry ids come from Effect's `SecureRandom` service when the app provides one, else Web Crypto; Effect 4.1 replaced the `Crypto` service.

## 0.1.0-alpha.2

### Minor Changes

- 38d99e2: The Drizzle adapters require `drizzle-orm` 1.0.0-rc.5, which supports Effect 4 without a patch. Remove the `drizzle-orm@1.0.0-rc.4` patch from `patchedDependencies` when upgrading.

## 0.1.0-alpha.1

### Patch Changes

- c6b3838: Copy digest input into an ArrayBuffer-backed Uint8Array so the Web Crypto fallback type-checks in browser projects.

## 0.1.0-alpha.0

### Minor Changes

- 9ff8769: First alpha release.
