---
"@kutur-kit/audit": minor
---

Records isolated entries without a second connection, and tells reporters why an entry is not stored.

- `AuditPostgres.layer` and `make` take `isolated: "afterRollback"`, with a client from the new `AuditPostgres.followTransactions`. An isolated entry is written in the caller's transaction, and again once that is rolled back and gave its connection back. So no transaction waits for a connection while it holds one, which it can do for ever behind a pooler that all processes share. A transaction that commits has its entries in it, and one whose entry cannot be written after the rollback dies with `EntryNotStored`. The entry of a refusal is lost if the process ends between the rollback and the write: PostgreSQL has no way to avoid both that and a second connection. There is no second pool with this option. The default, `"ownConnection"`, works as before.
- `EntryNotStored` declares its fields as `ErrorReporter.attributes`. Its `reason` is an `AuditPostgres.Reason`, a closed list that is exported, with the new `UnfollowedTransaction`.
