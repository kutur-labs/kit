---
"@kutur-kit/audit": minor
---

Limits how long a caller waits for an isolated entry in the PostgreSQL adapter.

- `AuditPostgres.layer` and `make` take `{ isolatedTimeout }`, 10 seconds by default. When it passes, the write dies with `EntryNotStored` and the reason `IsolatedTimeout`. Transactions that hold every connection of a pooler, each waiting for its isolated entry, waited for each other without end.
- The caller does not wait for PostgreSQL to cancel the write, and neither does one that is interrupted. Behind PgBouncer, that took 5 seconds more.
- An isolated entry gives its connection up within about 5 seconds of the limit, also when its `COMMIT` or `ROLLBACK` gets no answer. The connection returns to the pool for isolated entries or is replaced, and the scope of the layer waits no longer than that to close. A connection that is still being opened has the `connectTimeout` of the client's config instead.
- An entry whose transaction was already committing can be stored although the write died.
