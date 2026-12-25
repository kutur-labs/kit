# @kutur-kit/audit

Typed audit events for Effect. Each kind of event is defined once with schemas for what it is about and what it records. Logging fills in the time, the actor and the trace, keeps secrets out of entries and fails the action when its entry cannot be stored. Storage is a service: PostgreSQL through Drizzle is included.

Tested with Effect 4.2.2.

```sh
pnpm add @kutur-kit/audit@alpha effect
```

## Events

Define an event with an action name and the schemas it records:

```ts
import { AuditEvent } from "@kutur-kit/audit";
import { Schema } from "effect";

import { Invoice, InvoiceId, OrgId } from "./domain.js";

export const InvoiceApproved = AuditEvent.make("invoice.approved", {
  target: Invoice,
  view: Schema.Struct({ id: InvoiceId, orgId: OrgId, amount: Schema.Int }),
});
```

Log it where the action happens. `log` requires an `AuditLog`:

```ts
const approve = (invoice: Invoice) =>
  Effect.gen(function* () {
    // ...
    yield* InvoiceApproved.log({ target: invoice });
  });
```

| Option     | Meaning                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------- |
| `target`   | The schema of the value the event is about.                                                   |
| `view`     | What to record of the target: a schema or `false` for nothing. By default, its marked fields. |
| `details`  | A schema for further data, encoded as JSON. `undefined` details are not recorded.             |
| `outcomes` | The outcomes `log` accepts, such as `["Allow", "Deny"]`. Without them every event succeeds.   |
| `isolated` | Write outside the caller's transaction. See [Storage](#storage).                              |

`log` takes exactly what the definition declares: the target, the details and an outcome, plus an optional `reason`.

Each entry records:

| Field               | Source                                                                         |
| ------------------- | ------------------------------------------------------------------------------ |
| `id`                | A UUIDv7, from the `SecureRandom` service if one is provided, else Web Crypto. |
| `action`, `outcome` | The definition and `log`.                                                      |
| `reason`            | `log`.                                                                         |
| `target`, `details` | The target through its view, and the details, as JSON.                         |
| `actor`             | The actor set with `Audit.withActor`, if any.                                  |
| `at`                | Effect's `Clock`.                                                              |
| `traceId`, `spanId` | The current span, if any.                                                      |

Set the actor once per request, where the caller is known:

```ts
handler.pipe(Audit.withActor({ id: token.id, kind: "agent", onBehalfOf: user.id }));
```

## What is recorded

Mark the fields that identify a value, such as ids, with `AuditKey.key`:

```ts
import { AuditKey } from "@kutur-kit/audit";

export const InvoiceId = Schema.String.pipe(Schema.brand("InvoiceId"), AuditKey.key);
```

Without a `view`, an event records only the marked fields of its target, found through structs, classes, arrays, unions and optional fields. A target with no marked fields records nothing. `AuditKey` is a separate module without the rest of the package, so shared domain schemas can import it.

`Redacted` values are never recorded:

- Marked `Redacted` fields are left out of the default view.
- `AuditEvent.make` rejects explicit views and details schemas that contain `Redacted`, including in `Record` values.
- Before encoding, `log` dies if a `Redacted` value would still be recorded, for shapes the definition check does not inspect such as `Schema.suspend` or `Schema.Unknown` fields.

## Storage

`Audit.AuditLog` stores entries. An implementation must:

- store an entry once per `id`, so retried writes do not duplicate it, and refuse a different entry under a stored `id`;
- return entries ordered by `at`, with every field as recorded;
- write `isolated` entries outside the caller's transaction, so they survive its rollback, and other entries inside it, so they commit with the action;
- write `isolated` entries without a connection of the pool that transactions use, so callers in transactions never wait for each other;
- die rather than fail, so an action whose entry is not stored as given does not complete, also when a trigger drops or changes the entry without an error;
- leave what the entry records out of the defect, the spans and the logs.

### PostgreSQL with Drizzle

```sh
pnpm add drizzle-orm @effect/sql-pg
```

`@kutur-kit/audit/drizzle/postgres` stores entries in a table you include in your Drizzle schema, so your migrations create it:

```ts
import * as AuditPostgres from "@kutur-kit/audit/drizzle/postgres";

export const auditEntries = AuditPostgres.auditEntries("audit_entries");

export const AuditLogLive = AuditPostgres.layer(database, auditEntries);
```

`database` is a database from `drizzle-orm/effect-postgres`. Entries without `isolated` join the caller's `withTransaction`. The adapter runs its statements with the database's `PgClient`. It calls neither the logger of the database nor a `Statement.CurrentTransformer`, which would receive what an entry records.

The table has a column for each field, with `jsonb` for the target and details. It is indexed by time, by action and by actor. The role that writes entries needs `INSERT` and `SELECT` on the table.

#### Connections

The layer opens a second pool for isolated entries, with the config of the database's `PgClient`. A transaction that logs an isolated entry already holds a connection. If the entry had to take another one from the same pool, as many such transactions as the pool has connections would wait for each other.

Each layer therefore uses up to `isolatedConnections` more connections than the pool of the database, 2 by default. Each is held for one write of 5 round trips, opened when an entry needs it and closed after the `idleTimeout` of the config. Count them against `max_connections` or the limit of your pooler: 4 processes with a pool of 10 use up to 4 × (10 + 2) = 48. Build the layer once per process.

```ts
AuditPostgres.layer(database, auditEntries, { isolatedConnections: 4 });
```

#### Failures

Each write inserts the entry, reads the row back and compares every column with the entry. If they differ, the write is rolled back and `log` dies with `EntryNotStored`. This covers a trigger that dropped or changed the entry, a different entry under the same `id` and a value that PostgreSQL cannot keep. An entry that an earlier try stored passes.

The write is a transaction of its own, or a savepoint of the caller's transaction, so a caller that goes on after the defect does not commit what a trigger made of the entry. Deferred constraints and triggers run before the comparison: all of them in a transaction of its own, and only those of the entries table in the caller's, where they stay `IMMEDIATE` until it ends.

The adapter does not check what happens to the entry later:

- In the caller's transaction, its next statements and the deferred triggers of other tables, which run as it commits, can still change the entry.
- Rows that your own triggers add to the table are not entries of the adapter and stay.

`EntryNotStored` is a defect and not a typed error because no caller can answer it, and one that caught it would complete an action without its entry:

```
EntryNotStored: Could not store an audit entry in audit_entries: ConstraintError, operation query, code 23514
```

| Field       | Meaning                                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `table`     | The entries table.                                                                                                                                              |
| `reason`    | The tag of the `SqlError` reason. When PostgreSQL reported no error, `MissingRow` if the table lacks the entry or `DifferentRow` if it has something else.      |
| `operation` | What the client was doing, such as `query` or `connect`.                                                                                                        |
| `code`      | The SQLSTATE, if PostgreSQL defines it, or the system's code of a failed connection such as `ECONNREFUSED`. A code that only your own trigger uses is left out. |

PostgreSQL's messages, details and names of columns and constraints are left out, since a constraint or a trigger can quote the entry in each. Look for them in the server's log. The SQL statement is not traced for the same reason. Each write has one span, `AuditLog.record`, with the table and whether the entry is isolated.

The defect is reported like any other: it does not set `ErrorReporter.ignore`.

### Testing

`@kutur-kit/audit/testing` provides `TestAuditLog.layer`, an in-memory `AuditLog` whose `TestAuditLog.entries` returns what was recorded. `AuditLogContract.cases` checks any `AuditLog` implementation against the requirements above. Provide the implementation together with a `TestAuditLog` service that reads entries back from its storage:

```ts
const reader = TestAuditLog.TestAuditLog.of({ entries: readEntriesFromStorage });

for (const { name, run } of AuditLogContract.cases)
  it.effect(name, () =>
    run.pipe(
      Effect.provide(Layer.merge(AuditLogLive, Layer.succeed(TestAuditLog.TestAuditLog, reader))),
    ),
  );
```

The isolation and failure requirements depend on the database, so test them against it directly.

## Requirements

- `effect` 4.2.2 or later 4.x.
- `@kutur-kit/audit/drizzle/postgres` needs `drizzle-orm` 1.0.0-rc.6 and `@effect/sql-pg` 4.2.2 or later 4.x.

  Drizzle's own declarations do not type-check with `skipLibCheck: false`.

## Limitations

- The storage adapter supports PostgreSQL only.
- The storage adapter does not accept PGlite, which has a single connection. Use `TestAuditLog` in tests without a server.
- Triggers on the entries table must not change an entry, for example to redact it. Leave such values out of the `view` instead. A trigger that moves entries to a child table (`INHERITS`) makes the retry of a stored entry die, as the primary key does not cover that table.
- The definition check does not follow `Schema.suspend`. Recursive views are only stopped when a `Redacted` value is logged.
- Entries are written one at a time while the action waits. There is no batching or outbox.
