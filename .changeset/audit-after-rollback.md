---
"@kutur-kit/audit": minor
---

Records isolated entries without a second connection, and tells reporters why an entry is not stored.

- `AuditPostgres.layer` and `make` take `isolated: "afterRollback"`, with a client from the new `AuditPostgres.followTransactions`. An isolated entry is written in the caller's transaction, and again once that is rolled back and gave its connection back. So no transaction waits for a connection while it holds one, which it can do for ever behind a pooler that all processes share. A transaction commits nothing without its entries, a `NOTIFY` included: they are looked for again before the commit, and it dies where one is missing and cannot be written. An entry is left for later only in a transaction that PostgreSQL itself says has failed, whatever code a trigger raises. In a read-only transaction the log dies. Transactions that your own SQL ends, `PREPARE TRANSACTION` included, are not supported: `withTransaction` dies after one. One whose entry cannot be written after the rollback dies with `EntryNotStored`. The entry of a refusal is lost if the process ends between the rollback and the write: PostgreSQL has no way to avoid both that and a second connection. There is no second pool with this option. The default, `"ownConnection"`, works as before.
- `EntryNotStored` declares its fields as `ErrorReporter.attributes`. Its `reason` is an `AuditPostgres.Reason`, a closed list that is exported, with the new `UnfollowedTransaction`.
