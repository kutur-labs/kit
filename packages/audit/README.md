# @kutur-kit/audit

Typed audit events for Effect. Each kind of event is defined once with schemas for what it is about and what it records. Logging fills in the time, and the actor and the trace where there are any. It records no `Redacted` value and fails the action when its entry cannot be stored. Storage is a service: PostgreSQL through Drizzle is included.

Tested with Effect 4.2.2.

```sh
pnpm add @kutur-kit/audit effect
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
| `isolated` | Keep the entry when the caller's transaction is rolled back. See [Storage](#storage).         |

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
- keep `isolated` entries when the caller's transaction is rolled back, by writing them outside of it or again after it, and write other entries inside it, so they commit with the action;
- not take a second connection of the pool that transactions use for an `isolated` entry while the caller's transaction is open, and end the wait for any connection after a time, so callers in transactions never wait for each other without end;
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

#### Isolated entries

A refusal rolls back the transaction it is logged in and has to stay recorded, so its event is `isolated`. The entry can reach the table in two ways:

|                                      | `isolated: "ownConnection"`, the default                                                                  | `isolated: "afterRollback"`                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Written                              | In a transaction of its own, over a second connection, while yours waits.                                 | In your transaction, and again after it if that is rolled back.                                                                          |
| Connections                          | A second pool of `isolatedConnections`.                                                                   | Those of your pool. A log waits for no other one while its transaction is open.                                                          |
| Behind a pooler that processes share | Transactions can hold every connection, until `isolatedTimeout` ends their wait and the entries are lost. | Safe.                                                                                                                                    |
| Once `log` returns                   | The entry is committed.                                                                                   | The entry is in your transaction, unless that failed before. It is committed once the outermost `withTransaction` ends, however it ends. |
| If the process ends before that      | The entry is there.                                                                                       | The entry is lost, and so is everything the transaction did.                                                                             |
| Role and settings                    | Those of the config.                                                                                      | Those of your transaction, and those of the config after a rollback.                                                                     |
| Client                               | Any.                                                                                                      | One given to `followTransactions`.                                                                                                       |

#### After a rollback

```ts
import * as PgClient from "@effect/sql-pg/PgClient";
import * as AuditPostgres from "@kutur-kit/audit/drizzle/postgres";

const PgLive = PgClient.layerFrom(
  Effect.map(PgClient.make(config), AuditPostgres.followTransactions),
);

// `database` is made over the client of `PgLive`.
const AuditLogLive = AuditPostgres.layer(database, auditEntries, { isolated: "afterRollback" });
```

`followTransactions` changes `withTransaction` of the client it is given, which Drizzle's `transaction` uses too, so the log knows how a transaction ends. Give it a new client, before anything uses it. The layer dies when it is built for a client that is not followed. It can end before the transaction does, as where you provide it in one: the writes after a rollback need the client alone.

- **A transaction that commits** has its isolated entries, and commits nothing without them, a `NOTIFY` included. `log` writes an entry, and `withTransaction` compares all of them with the table just before the `COMMIT`. An entry that your later statements undid, as with a savepoint of your own, is written again, and then all are compared once more. If one is missing or different after that, `withTransaction` dies with `EntryNotStored` in place of the commit. The comparison takes 3 round trips for each `AuditLog` that wrote isolated entries in the transaction, whatever their number: a savepoint, one query and the end of the savepoint. An app with one layer has one. To write an entry again takes 2 or 3 more, and the second comparison as many as the first. What a trigger of the entries table can do past that is [not supported](#triggers-that-are-not-supported).
- **A transaction that is rolled back**, by a failure, a defect, an interruption or a refused `COMMIT`, gives its connection back. Then its entries are written one after another over connections of the pool, and `withTransaction` ends as it would have. This is not interrupted. `isolatedTimeout` limits each write, and the first that ends with the reason `IsolatedTimeout` or `ConnectionError` ends them all: the entries after it are not tried and are lost with it.
- **A savepoint that is rolled back** has its entries written in the transaction around it at once, in the same way.
- **A transaction in which a statement failed** has its entry written once it is over. PostgreSQL commits nothing of it. The log asks PostgreSQL for that state and does not go by the error of a write, which a trigger can raise as well.
- **A read-only transaction** cannot have an entry: `log` dies in it with `EntryNotStored` and the code `25006`. It is not left for later, as such a transaction still commits what is no change of a table, such as a `NOTIFY`, and PostgreSQL does not tell whether there is any. Log outside of it, or use `"ownConnection"`.
- **A transaction that you end with SQL of your own** is not supported. If you start no other one, as with `COMMIT`, `ROLLBACK` or `PREPARE TRANSACTION`, `withTransaction` dies with `EntryNotStored` and the code `25P01`, and what you committed or prepared stays. A prepared transaction has the entry and ends with it, and until then it blocks the write that follows, which ends after `isolatedTimeout`. If you start another one, as with `COMMIT AND CHAIN` or with `ROLLBACK` and then `BEGIN`, nothing detects it: `withTransaction` keeps the entries in the transaction that it finds, and what you committed before that can be there without them.
- **If the second write fails**, also where the app closed its pool meanwhile, `withTransaction` dies with `EntryNotStored`, and what the transaction failed with follows as a defect. So code that handles the failure does not take the refusal for recorded.
- **If the write in your transaction fails**, `log` dies with `EntryNotStored`, and nothing is written later. Your role needs `INSERT` and `SELECT` on the table there, up to the commit.
- **A transaction that PostgreSQL refuses for the sake of another one**, as it can any `SERIALIZABLE` one, fails with a `SqlError` whose reason is `SerializationError` or `DeadlockError`, also where the comparison before the `COMMIT` is the first to learn of it. So an app that runs such transactions again does so. The error has no text of PostgreSQL. For anything else the comparison dies.
- **A fiber that logs after its transaction ended**, nested or not, writes the entry by itself, and so does one that logs while `withTransaction` compares the entries. This takes another connection, so a transaction must not wait for such a fiber: with none free, the log waits up to `isolatedTimeout`. If the transaction ends while the log is still writing, the log leaves the entry to it and does not write a second time. After a nested one, `log` returns once the transaction around it has the entry, which can write it only while no other nested one runs there. So do not wait for the log in one of those. After the outermost one, `log` returns once the entry is stored, and an `afterCommit` callback can wait for that. In both cases it dies if the entry could not be written, or after `isolatedTimeout`. What SQL of its own does to an entry between that comparison and the `COMMIT` is not seen.
- **A nested `withTransaction` that has not finished**, as in a fiber that nobody waits for, keeps the one around it from committing if it has an isolated entry, as its code could still undo that. The outermost `withTransaction` then dies with the reason `UnfinishedTransaction`. After this and any other rollback, the entry is written before the outermost `withTransaction` ends. If only the transaction around it has isolated entries, the comparison waits for the nested one, up to `isolatedTimeout`. Wait for such fibers within the transaction.

Under `SERIALIZABLE`, isolated entries take part in the conflicts of your transactions, as the log reads and writes the entries table in them. Transactions that have nothing else in common can then be refused for their entries. So use `"ownConnection"` with `SERIALIZABLE`, which keeps the entries out of that: in one run of 400 unrelated transactions, 8 at a time and each with one entry, all were committed with it and 48 with `"afterRollback"`. If you cannot, run refused ones again. `log` itself has no typed error: where PostgreSQL refuses the transaction as the entry is written, it dies with `EntryNotStored` and the code `40001` or `40P01`, which a retry of typed errors does not see. The entry of a try that failed after `log` returned is stored, as after any rollback.

PostgreSQL has no transaction within a transaction: an entry that has to outlast one is committed over a second connection, or after it. So an entry that is durable when `log` returns needs `"ownConnection"`, with as many connections as can be held at a time. `"afterRollback"` can lose the entry of a refusal if the process or the database ends between the rollback and the write.

An entry logged in a transaction that `withTransaction` of the followed client did not start, such as one you begin on a connection from `reserve`, dies with the reason `UnfollowedTransaction`. The log does not see transactions of other clients, so use one client for the app and the log.

#### Connections

With `"ownConnection"`, the layer opens a second pool for isolated entries, with the config of the database's `PgClient`. A transaction that logs an isolated entry already holds a connection. If the entry had to take another one from the same pool, as many such transactions as the pool has connections would wait for each other.

Each layer therefore uses up to `isolatedConnections` more connections than the pool of the database, 2 by default. Each is held for one write of 5 round trips, opened when an entry needs it and closed after the `idleTimeout` of the config. Count them against `max_connections` or the limit of your pooler: 4 processes with a pool of 10 use up to 4 × (10 + 2) = 48. Build the layer once per process.

```ts
AuditPostgres.layer(database, auditEntries, { isolatedConnections: 4 });
```

With `"afterRollback"` there is no second pool.

#### The limit of an isolated entry

A second pool does not help behind a pooler such as PgBouncer, which gives all your processes the same few connections. Transactions of all your processes can hold every one of them while each waits for an isolated entry. Use [`"afterRollback"`](#after-a-rollback) there. `isolatedTimeout` ends such a wait, and any other, after 10 seconds by default:

```ts
AuditPostgres.layer(database, auditEntries, { isolatedTimeout: "2 seconds" });
```

It takes a `Duration` and covers the whole write: the wait for a connection, the statements and the commit. When it passes, `log` dies with `EntryNotStored` and the reason `IsolatedTimeout`. Set it below the time your callers wait for an answer and above the time of a slow write. `"Infinity"` removes the limit. With `"afterRollback"`, it limits each write in your transaction, each comparison before the commit with what that writes again, and each write after a rollback.

With `"afterRollback"`, `log` and `withTransaction` can take longer than the limit, as they run on the connection of your transaction:

- An `INSERT` or a query that stalls holds them for up to 5 seconds more. The log waits until the client has cancelled it, or has closed the connection because PostgreSQL did not confirm that in 5 seconds.
- A `SAVEPOINT`, `RELEASE SAVEPOINT` or `ROLLBACK TO SAVEPOINT` that stalls holds them for as long as it takes. Effect SQL does not interrupt those. `log` dies with `IsolatedTimeout` once the statement ends, and nothing in this package ends it. The same holds for every savepoint, `COMMIT` and `ROLLBACK` of your own `withTransaction`.

The rest of this section is about an entry with a connection of its own:

- **Your transaction**: the isolated entry is not part of it. The defect rolls it back and frees its connection, as any defect does. If you catch the defect, the transaction is as it was before `log` and can go on.
- **The entry**: the write is cancelled and rolled back. If it was already committing, the entry can be stored although `log` died.
- **The connection of the write**: `log` does not wait for it. The client asks PostgreSQL to cancel the statement that runs, `COMMIT` and `ROLLBACK` included, and closes the connection if that is not confirmed after 5 seconds or the transaction is still open. A connection that is being opened has the `connectTimeout` of the config. Until then it counts against `isolatedConnections`, so other isolated entries can reach their own limit, and the scope of the pool that it is from waits for it when it closes: that of the layer, or that of your client with `"afterRollback"`. The finalizers of your own `onAcquire` hook have no such limit.
- **The session in PostgreSQL**: it ends once the server learns that the connection closed. If the network drops packets, that takes until the server's `tcp_keepalives_idle` or `idle_in_transaction_session_timeout` ends it, and the session counts against `max_connections` until then.

The same holds for a caller that is interrupted while it waits: it ends at once. The limit does not apply to entries that join your transaction or are written without `isolated`. Use PostgreSQL's `statement_timeout` or `lock_timeout` for those.

#### Role and `search_path`

An isolated entry with a connection of its own is written with the role and the `search_path` of the config. What your transaction sets, such as `SET LOCAL ROLE` or `SET LOCAL search_path`, applies only to the entries that join it.

#### The entries table

The guarantees below hold for a table that `auditEntries` defines, with its columns and primary key as they are, and that you extend only as follows. The adapter reads the catalog with every write, and a write that it or PostgreSQL refuses stores nothing.

| Your schema                                       | Supported                                                                                                                                                          | Refused with `EntryNotStored`                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Kind of table                                     | An ordinary table.                                                                                                                                                 | A view, a foreign, partitioned or temporary table and one with child tables (`INHERITS`).                  |
| Columns you add                                   | Nullable ones and ones with a default. They are not compared.                                                                                                      | An entry that such a column refuses.                                                                       |
| Constraints                                       | Any, immediate or deferrable. A deferrable one needs a name that no other deferrable constraint in its schema has: PostgreSQL would run the other table's as well. | A table with a shared name, and an entry that a constraint refuses.                                        |
| Triggers that leave every entry as given          | Any that is not deferrable, such as one that notifies, copies the entry or forbids `UPDATE` and `DELETE`.                                                          |                                                                                                            |
| Rules (`CREATE RULE`)                             | Those on `DELETE`.                                                                                                                                                 | Every entry, for a table with a rule on `INSERT` or `UPDATE`. Use a trigger to forbid updates.             |
| Row-level security                                | Policies that let the role insert its entries and read them back.                                                                                                  | An entry the role cannot read back.                                                                        |
| Triggers that change, move or delete entries      | None.                                                                                                                                                              | What a [comparison](#triggers-that-are-not-supported) sees. The catalog does not show what a trigger does. |
| Deferrable triggers (`CREATE CONSTRAINT TRIGGER`) | None.                                                                                                                                                              | The same, and a table with a shared name.                                                                  |

Outside the guarantees and not detected are:

- Trigger functions that run `SET CONSTRAINTS`, write through another connection or leave `search_path` changed. A `SET search_path` clause of the function does not.
- Constraints and triggers added to the table while a `REPEATABLE READ` or `SERIALIZABLE` transaction that logs is open.
- What anyone does to the entry after its transaction committed. Revoke `UPDATE` and `DELETE` on the table to prevent it.
- Commits that PostgreSQL loses in a crash because you allow it, as with an `UNLOGGED` table or `synchronous_commit = off`.

Rows that your triggers add to the table under other ids are not entries of the adapter and stay.

#### Triggers that are not supported

Triggers of the entries table that change or delete entries are not supported, nor are deferrable ones. Two comparisons catch some of what they do, and store nothing then:

- Each write compares the entry with its row right after the insert. The deferrable constraints and triggers of the entries table run before that, so it sees what they did to this entry.
- With `"afterRollback"`, `withTransaction` compares all isolated entries of the transaction before the `COMMIT`.

Nothing catches the rest:

- What a trigger does to other entries than the one that is written, except to the isolated ones of the same transaction with `"afterRollback"`.
- What a trigger does at the `COMMIT`. One is deferred to it if you run `SET CONSTRAINTS ALL DEFERRED` after `log` and touch the entry then. The transaction commits, also where that trigger deletes the entry.
- What PostgreSQL says of an error at the `COMMIT`, which can quote the entry in every field. It is in the `SqlError` that `withTransaction` fails with and in the span of the `COMMIT`. Effect SQL runs that and ends its span before this package has the error. A deferrable foreign key that you defer again quotes the value that it did not find in the same way.

#### Failures

Each write inserts the entry, reads the row back and compares every column with the entry. If they differ, the write is rolled back and `log` dies with `EntryNotStored`. This covers a trigger that dropped or changed the entry, a different entry under the same `id` and a value that PostgreSQL stores as another. It dies with `EntryNotStored` too when PostgreSQL refuses a statement. An entry that an earlier try stored passes.

The write is a transaction of its own, or a savepoint of the caller's transaction, so a caller that goes on after the defect does not commit what a trigger made of the entry.

What holds once `log` returns depends on whose transaction the entry is in:

| Entry                                                                               | Guarantee                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In its own transaction: with its own connection, after a rollback or without yours. | The entry is committed as given. Every deferred constraint and trigger ran before the comparison.                                                                                                                                                                      |
| In your transaction.                                                                | The transaction sees the entry as given. It commits or rolls back with the transaction, unless an earlier try committed it. The deferrable constraints of the entries table ran before the comparison and stay `IMMEDIATE` until it ends, unless you defer them again. |

The adapter does not see what your transaction does after `log` returns, except that `"afterRollback"` compares the isolated entries again before the `COMMIT`. Its later statements can still change or delete any other entry, and so can the constraints and triggers of any table that run at the `COMMIT`, with every entry. An error they raise there is PostgreSQL's own and can quote the entry.

`EntryNotStored` is a defect and not a typed error because no caller can answer it, and one that caught it would complete an action without its entry:

```
EntryNotStored: Could not store an audit entry in audit_entries: ConstraintError, operation query, code 23514
```

| Field       | Meaning                                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `table`     | The entries table.                                                                                                                                              |
| `reason`    | An `AuditPostgres.Reason`: the tag of the `SqlError` reason, or one of the reasons below when PostgreSQL reported no error.                                     |
| `operation` | What the client was doing, such as `query` or `connect`.                                                                                                        |
| `code`      | The SQLSTATE, if PostgreSQL defines it, or the system's code of a failed connection such as `ECONNREFUSED`. A code that only your own trigger uses is left out. |

| Reason without an error | Meaning                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `MissingRow`            | The table does not have the entry, or its policies hide it from the role.                                |
| `DifferentRow`          | The table has something else under the entry's `id`, or the entry under another `id`.                    |
| `UnsupportedTable`      | The entries table is of a kind the adapter refuses. See [The entries table](#the-entries-table).         |
| `SharedConstraint`      | A deferrable constraint of the entries table shares its name. See the same section.                      |
| `IsolatedTimeout`       | An isolated entry took longer than `isolatedTimeout`. See [its limit](#the-limit-of-an-isolated-entry).  |
| `UnfinishedTransaction` | A nested transaction with an isolated entry had not finished. See [After a rollback](#after-a-rollback). |
| `UnfollowedTransaction` | The log cannot see how the transaction of an entry ends. See [After a rollback](#after-a-rollback).      |

PostgreSQL can refuse a statement before the adapter reads the catalog's answer or compares the row. `EntryNotStored` then has the reason and the SQLSTATE of that error in place of a reason from the second table. An entries table that is a simple view, which PostgreSQL can insert into, gives `UnsupportedTable`. A view with `UNION` gives `UnknownError` with code `55000`, and a foreign table also gives an error of PostgreSQL.

PostgreSQL's messages, details and names of columns and constraints are left out, since a constraint or a trigger can quote the entry in each. Look for them in the server's log. The SQL statement is not traced for the same reason. Each write has one span, `AuditLog.record`, with the table and whether the entry is isolated. One after a rollback has a span of its own.

The defect is reported like any other: it does not set `ErrorReporter.ignore`. Its fields are its `ErrorReporter.attributes`.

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
- Triggers on the entries table must not change an entry, for example to redact it. Leave such values out of the `view` instead.
- The entries table cannot be partitioned. Its primary key is `id`, by which retries find their entry, and PostgreSQL would need the partition key in it. See [The entries table](#the-entries-table) for the other limits.
- The definition check does not follow `Schema.suspend`. Recursive views are only stopped when a `Redacted` value is logged.
- Entries are written one at a time while the action waits. There is no batching or outbox.
- An isolated entry is either durable before its transaction ends or free of a second connection, and not both. See [Isolated entries](#isolated-entries).
