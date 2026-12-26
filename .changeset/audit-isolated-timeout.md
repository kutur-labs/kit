---
"@kutur-kit/audit": minor
---

Limits how long a caller waits for an isolated entry in the PostgreSQL adapter.

- `AuditPostgres.layer` and `make` take `{ isolatedTimeout }`, 10 seconds by default. When it passes, the write dies with `EntryNotStored` and the reason `IsolatedTimeout`. Transactions that hold every connection of a pooler, each waiting for its isolated entry, waited for each other without end.
- The caller does not wait for PostgreSQL to cancel the write, and neither does one that is interrupted. Behind PgBouncer, that took 5 seconds more. The connection returns to the pool for isolated entries once the write is cancelled, or is replaced.
- An entry whose transaction was already committing can be stored although the write died.
