import * as PgClient from "@effect/sql-pg/PgClient";
import { eq, getColumns, getTableName, type Query, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SqlError from "effect/sql/SqlError";
import * as Struct from "effect/Struct";

import { AuditLog, type Entry } from "../Audit.ts";
import { sqlStates } from "../internal/sql-states.ts";
import {
  follow,
  hasEnded,
  isFollowed,
  type Keeper,
  type Lasting,
  type Level,
  levelOf,
  outcomeOf,
  writeLasting,
} from "../internal/transactions.ts";

/**
 * A Drizzle Effect database over a `PgClient`, from `drizzle-orm/effect-postgres`. The adapter
 * takes its client alone, since the database's own logger would log what an entry records, and
 * connects with the client's config again, which a client such as PGlite's cannot do.
 */
export interface Database {
  readonly $client: (typeof PgClient.PgClient)["Service"];
}

/** The entries table. Include it in the app's Drizzle schema so migrations create it. */
export const auditEntries = (name: string) =>
  pgTable(
    name,
    {
      id: uuid().primaryKey(),
      action: text().notNull(),
      outcome: text().notNull(),
      reason: text(),
      target: jsonb().$type<Schema.Json>(),
      details: jsonb().$type<Schema.Json>(),
      actorId: text("actor_id"),
      actorKind: text("actor_kind"),
      actorOnBehalfOf: text("actor_on_behalf_of"),
      at: timestamp({ precision: 3, withTimezone: true }).notNull(),
      traceId: text("trace_id"),
      spanId: text("span_id"),
    },
    (table) => [
      index(`${name}_at_idx`).on(table.at),
      index(`${name}_action_at_idx`).on(table.action, table.at),
      index(`${name}_actor_at_idx`).on(table.actorId, table.at),
    ],
  );

export type Table = ReturnType<typeof auditEntries>;

const jsonColumns = ["target", "details"] as const;

type JsonColumn = (typeof jsonColumns)[number];

type TextColumn = Exclude<keyof Table["$inferInsert"], JsonColumn | "at">;

/** The JSON of an entry, written once so that its row is compared with what was sent. */
type Jsons = Readonly<Record<JsonColumn, string | null>>;

// SQL NULL means no value. A JSON null is the text `null`.
const jsonsOf = ({ target, details }: Entry): Jsons => ({
  target: target === undefined ? null : JSON.stringify(target),
  details: details === undefined ? null : JSON.stringify(details),
});

const asJsonb = (json: string | null) => sql<Schema.Json>`${json}::jsonb`;

const textsOf = (entry: Entry) =>
  ({
    id: entry.id,
    action: entry.action,
    outcome: entry.outcome,
    reason: entry.reason ?? null,
    actorId: entry.actor?.id ?? null,
    actorKind: entry.actor?.kind ?? null,
    actorOnBehalfOf: entry.actor?.onBehalfOf ?? null,
    traceId: entry.traceId ?? null,
    spanId: entry.spanId ?? null,
  }) satisfies Record<TextColumn, string | null>;

/** The columns of a row as text, where only SQL NULL is `null`. */
type Stored = ReadonlyMap<string, string | null>;

// Another name than that of the table, whatever the app calls it.
const wantedName = (table: Table) => sql.identifier(`wanted_${getTableName(table)}`);

/** Entries as rows to join with, in one parameter: a statement has a limited number of them. */
const wantedOf = (table: Table, entries: ReadonlyArray<Entry>) => {
  const rows = entries.map((entry, index) => ({ index, id: entry.id, ...jsonsOf(entry) }));

  // Of an entry's JSON its text, as a JSON null would be read as SQL NULL.
  return sql`json_to_recordset(${JSON.stringify(rows)}::json)
    as ${wantedName(table)}(index int, id uuid, target text, details text)`;
};

const readable = (table: Table) => {
  const texts = Struct.omit(getColumns(table), ["at", ...jsonColumns]);
  const wanted = wantedName(table);

  // JavaScript reads different numbers of jsonb as one, so PostgreSQL compares them.
  const isSame = (column: JsonColumn) =>
    sql<string>`(${table[column]} is not distinct from ${wanted}.${sql.identifier(column)}::jsonb)::text`.as(
      column,
    );

  return {
    // Which of the entries it was asked for.
    index: sql<string>`${wanted}.index::text`.as("index"),
    ...Record.map(texts, (column, name) => sql<string | null>`${column}::text`.as(name)),
    // Without the time zone and the date style of the session.
    at: sql<string>`trim_scale(extract(epoch from ${table.at})::numeric * 1000)::text`.as("at"),
    target: isSame("target"),
    details: isSame("details"),
  };
};

/**
 * Whether a row has the entry in every column of the table. It compares what PostgreSQL stored with
 * the entry itself, and not with the parameters: the client writes a lone surrogate as U+FFFD. Only
 * JSON is compared as a parameter, where `JSON.stringify` escapes such a surrogate.
 */
const isStoredAs = (entry: Entry, stored: Stored) => {
  const jsons = jsonsOf(entry);

  return (
    Object.entries(textsOf(entry)).every(([column, text]) => stored.get(column) === text) &&
    stored.get("at") === String(entry.at.epochMilliseconds) &&
    jsonColumns.every((column) => {
      const json = jsons[column];

      return (
        stored.get(column) === "true" &&
        (json === null || Equal.equals(JSON.parse(json), entry[column]))
      );
    })
  );
};

/** Why an entry is not stored: the tag of a `SqlError` reason, or one of the adapter. */
export const Reason = Schema.Literals([
  // PostgreSQL or the client. `UnknownError` is also for what is no `SqlError`.
  "AuthenticationError",
  "AuthorizationError",
  "ConnectionError",
  "ConstraintError",
  "DeadlockError",
  "LockTimeoutError",
  "SerializationError",
  "SqlSyntaxError",
  "StatementTimeoutError",
  "UniqueViolation",
  "UnknownError",
  // The adapter, where PostgreSQL reported no error.
  "DifferentRow",
  "IsolatedTimeout",
  "MissingRow",
  "SharedConstraint",
  "UnfinishedTransaction",
  "UnfollowedTransaction",
  "UnsupportedTable",
]);

export type Reason = typeof Reason.Type;

/**
 * What the log dies with when an entry is not stored. A defect ends in logs, traces and error
 * trackers, so it holds nothing PostgreSQL wrote: a trigger can put a value of the entry in every
 * field of an error, the names of a column and a constraint and the code included.
 */
export class EntryNotStored extends Schema.TaggedError<
  EntryNotStored,
  { readonly brand: unique symbol }
>()("EntryNotStored", {
  table: Schema.String,
  /**
   * The tag of the `SqlError` reason, such as `ConstraintError` or `ConnectionError`. When
   * PostgreSQL reported no error:
   *
   * - `MissingRow` if the table does not have the entry, as after a trigger that returns `NULL`;
   * - `DifferentRow` if what it has differs from the entry, as a trigger changed it or another entry
   *   has its id;
   * - `UnsupportedTable` if the table is a view, a foreign, partitioned or temporary one or has child
   *   tables;
   * - `SharedConstraint` if a deferrable constraint of the table and one of another table in its
   *   schema have the same name;
   * - `IsolatedTimeout` if an isolated entry took longer than `isolatedTimeout`. It can still be
   *   stored, if its transaction was committing by then;
   * - `UnfinishedTransaction` if a transaction was about to commit while a nested one, in a fiber of
   *   its own, had an entry isolated by `afterRollback` and had not finished;
   * - `UnfollowedTransaction` if an entry isolated by `afterRollback` is of a transaction that
   *   `withTransaction` of the followed client did not start.
   */
  reason: Reason,
  /** What the client was doing, such as `query` or `acquireConnection`. */
  operation: Schema.optional(Schema.String),
  /**
   * The SQLSTATE, if it is one PostgreSQL defines, or the system's code of a failed connection
   * such as `ECONNREFUSED`.
   */
  code: Schema.optional(Schema.String),
}) {
  override readonly [ErrorReporter.attributes] = Record.filter(
    { table: this.table, reason: this.reason, operation: this.operation, code: this.code },
    Predicate.isNotUndefined,
  );

  override get message(): string {
    const { table, reason, operation, code } = this;

    const facts = Object.entries({ operation, code }).flatMap(([name, value]) =>
      value === undefined ? [] : [`${name} ${value}`],
    );

    return `Could not store an audit entry in ${table}: ${[reason, ...facts].join(", ")}`;
  }
}

/**
 * What a write depends on besides the row. It is read with each insert, so a migration between
 * writes does not make it stale, and in a row of its own, which is there when the insert returns none.
 */
const catalogOf = (table: Table) => ({
  // Of any other kind, rows and triggers of the entry could belong to other tables.
  isSupported: sql<string>`(relkind = 'r' and relpersistence <> 't' and not exists (
    select from pg_catalog.pg_inherits where inhparent = entries.oid
  ))::text`.as("is_supported"),
  // The constraints and constraint triggers that can run at the commit, or SQL NULL.
  deferrable: sql<string | null>`(
    select string_agg(format('%I.%I', nspname, conname), ', ')
    from pg_catalog.pg_constraint
    join pg_catalog.pg_namespace on pg_namespace.oid = connamespace
    where conrelid = entries.oid and condeferrable
  )`.as("deferrable"),
  // PostgreSQL finds constraints to run by schema and name, which several tables can share.
  isShared: sql<string>`exists (
    select from pg_catalog.pg_constraint own
    join pg_catalog.pg_constraint other using (conname, connamespace)
    where own.conrelid = entries.oid and own.condeferrable
      and other.condeferrable and other.oid <> own.oid
  )::text`.as("is_shared"),
  source: sql`pg_catalog.pg_class entries`,
  isEntries: sql`entries.oid = quote_ident(${getTableName(table)})::regclass`,
});

const hasCode = Schema.is(Schema.Struct({ code: Schema.String }));

const codeOf = ({ _tag, cause }: SqlError.SqlErrorReason) => {
  if (!hasCode(cause)) return undefined;

  // Every error of the server has a severity. The others of a connection are the system's.
  const isSystem = _tag === "ConnectionError" && !Predicate.hasProperty(cause, "severity");

  return isSystem || sqlStates.has(cause.code) ? cause.code : undefined;
};

const refused = (table: Table, cause: Cause.Cause<SqlError.SqlError | EntryNotStored>) => {
  const error = Option.getOrUndefined(Cause.findErrorOption(cause));

  if (error instanceof EntryNotStored) return error;

  return new EntryNotStored({
    table: getTableName(table),
    reason: error?.reason._tag ?? "UnknownError",
    operation: error?.reason.operation,
    code: error && codeOf(error.reason),
  });
};

/**
 * What a transaction fails with that PostgreSQL refused for the sake of another one. Its own `COMMIT`
 * would fail with this reason, by which an app runs it again. It has nothing that PostgreSQL wrote.
 */
const passingError = (refusal: EntryNotStored) => {
  const { message, operation, reason } = refusal;
  const told = { message, operation, cause: refusal };

  if (reason === "SerializationError")
    return new SqlError.SqlError({ reason: new SqlError.SerializationError(told) });

  return reason === "DeadlockError"
    ? new SqlError.SqlError({ reason: new SqlError.DeadlockError(told) })
    : undefined;
};

interface Limited {
  /**
   * How long a caller waits for each write of an isolated entry, from the wait for a connection to
   * the commit, until the write dies with the reason `IsolatedTimeout`. `"Infinity"` waits for ever.
   * A savepoint of the caller's transaction that stalls, as `"afterRollback"` makes, has no limit.
   *
   * @default "10 seconds"
   */
  readonly isolatedTimeout?: Duration.Input | undefined;
}

/** Writes isolated entries over a connection of their own, while the caller's transaction waits. */
export interface OwnConnection extends Limited {
  readonly isolated?: "ownConnection" | undefined;
  /**
   * How many connections isolated entries take at most, besides those of the database's own pool.
   * Each is held for one write.
   *
   * @default 2
   */
  readonly isolatedConnections?: number | undefined;
}

/**
 * Writes isolated entries in the caller's transaction, and again after it if that is rolled back.
 * A log waits for no other connection while its transaction is open, so this is the way behind a pooler
 * whose connections all processes share. The database needs a client from `followTransactions`.
 *
 * A transaction commits with the entry, or dies and commits nothing. It fails with a `SqlError` where
 * PostgreSQL refuses it for the sake of another one, so that it can be run again. One that is rolled
 * back answers once the entry is stored, over a connection of the same pool, or dies. A read-only one
 * can have no entry, so the log dies in it. PostgreSQL has no way to keep an entry from within a
 * transaction that it undoes, so one is lost if the process ends between the two.
 *
 * A transaction that SQL of the app ends is not supported. `withTransaction` dies after a `COMMIT` or
 * a `PREPARE TRANSACTION`, and does not notice one that began another, such as `COMMIT AND CHAIN`.
 */
export interface AfterRollback extends Limited {
  readonly isolated: "afterRollback";
  readonly isolatedConnections?: undefined;
}

export type Options = OwnConnection | AfterRollback;

/**
 * Makes the transactions of a client known to a log that writes isolated entries `afterRollback`.
 * It changes `withTransaction` of the client it is given, so give it a new one, before anything uses
 * it:
 *
 * ```ts
 * PgClient.layerFrom(Effect.map(PgClient.make(config), AuditPostgres.followTransactions))
 * ```
 */
export const followTransactions: <Client extends Database["$client"]>(client: Client) => Client =
  follow;

/** What PostgreSQL answers every statement with in a transaction that can only be rolled back. */
const failedTransaction = "25P02";

/**
 * A log that writes isolated entries as its options say. By default, that is through a pool of its
 * own, open until the scope closes. A caller in a transaction holds a connection while its entry is
 * written: if both came from one pool, as many callers as it has connections would wait for each
 * other.
 */
export const make = Effect.fnUntraced(function* (
  { $client }: Database,
  table: Table,
  // Longer than a connection may take by default, so an unreachable server is reported as such.
  { isolated: way, isolatedConnections = 2, isolatedTimeout = "10 seconds" }: Options = {},
) {
  yield* Number.isInteger(isolatedConnections) && isolatedConnections > 0
    ? Effect.void
    : Effect.die(
        new Error(`isolatedConnections must be a positive integer, not ${isolatedConnections}`),
      );

  const limit = Duration.fromInputUnsafe(isolatedTimeout);

  yield* Duration.isPositive(limit)
    ? Effect.void
    : Effect.die(
        new Error(`isolatedTimeout must be longer than zero, not ${Duration.format(limit)}`),
      );

  const isAfterRollback = way === "afterRollback";

  yield* !isAfterRollback || isFollowed($client)
    ? Effect.void
    : Effect.die(
        new Error(
          'isolated: "afterRollback" needs a database whose client is from followTransactions',
        ),
      );

  const scope = yield* Effect.scope;

  const makePool = Layer.build(
    PgClient.layer({
      ...$client.config,
      minConnections: 0,
      maxConnections: isolatedConnections,
    }),
  ).pipe(
    // Connections open later, so only a config that the database's own client refused could fail.
    Effect.orDie,
    Effect.map((context) => Context.get(context, PgClient.PgClient)),
  );

  // After a transaction, its connection is free again.
  const isolatedClient = isAfterRollback ? $client : yield* makePool;

  // Writes the statements, which the clients run.
  const drizzle = yield* PgDrizzle.makeWithDefaults().pipe(
    Effect.provideService(PgClient.PgClient, $client),
  );

  const notStored = (reason: Reason) => new EntryNotStored({ table: getTableName(table), reason });

  const expect = (holds: boolean, reason: Reason) =>
    holds ? Effect.void : Effect.fail(notStored(reason));

  // As text, which no type parser or name transform of the app's client changes.
  const runOn =
    (client: Database["$client"]) =>
    ({ sql, params }: Pick<Query, "sql" | "params">) =>
      client.queryTextValues(sql, params);

  /** The entries that the table does not have. Fails if it has something else under the id of one. */
  const missingOf = Effect.fnUntraced(function* (
    client: Database["$client"],
    entries: ReadonlyArray<Entry>,
  ) {
    const { fields, values } = yield* runOn(client)(
      drizzle
        .select(readable(table))
        .from(wantedOf(table, entries))
        .innerJoin(table, eq(table.id, sql`${wantedName(table)}.id`))
        .toSQL(),
    );

    const rows = values.map(
      (row): Stored => new Map(fields.map(({ name }, column) => [name, row[column] ?? null])),
    );

    const found = new Map(rows.map((row) => [row.get("index"), row]));

    const isAsGiven = entries.every((entry, index) => {
      const row = found.get(String(index));

      return row === undefined || isStoredAs(entry, row);
    });

    yield* expect(isAsGiven, "DifferentRow");

    return entries.filter((_, index) => !found.has(String(index)));
  });

  const expectAll = (client: Database["$client"], entries: ReadonlyArray<Entry>) =>
    Effect.flatMap(missingOf(client, entries), ({ length }) => expect(length === 0, "MissingRow"));

  const write = Effect.fnUntraced(function* (
    client: Database["$client"],
    entry: Entry,
    isJoining: boolean,
  ) {
    const run = runOn(client);
    const jsons = jsonsOf(entry);
    const { source, isEntries, ...catalog } = catalogOf(table);

    const inserted = drizzle.$with("inserted").as(
      drizzle
        .insert(table)
        .values({
          ...textsOf(entry),
          target: asJsonb(jsons.target),
          details: asJsonb(jsons.details),
          at: DateTime.toDate(entry.at),
        })
        .onConflictDoNothing({ target: table.id })
        .returning({ id: table.id }),
    );

    const {
      values: [[id, isSupported, deferrable, isShared] = []],
    } = yield* run(
      drizzle
        .with(inserted)
        .select({ id: sql<string | null>`(select id from ${inserted})`.as("id"), ...catalog })
        .from(source)
        .where(isEntries)
        .toSQL(),
    );

    yield* expect(isSupported === "true", "UnsupportedTable");
    yield* expect(isShared === "false", "SharedConstraint");
    // No row without an error: the id is there from an earlier try, or a trigger dropped the entry.
    yield* expect(Predicate.isNullish(id) || id === entry.id, "DifferentRow");

    // Deferred triggers would run as the transaction commits, after the check. In the caller's, an
    // error of theirs would reach the caller as PostgreSQL wrote it.
    const constraints = isJoining ? deferrable : "ALL";

    yield* Predicate.isNullish(constraints)
      ? Effect.void
      : run({ sql: `SET CONSTRAINTS ${constraints} IMMEDIATE`, params: [] });

    yield* expectAll(client, [entry]);
  });

  type Failure = SqlError.SqlError | EntryNotStored;

  /** Runs statements of the log, and ends with what `end` makes of the refusal if they fail. */
  const told = <A, E>(
    running: Effect.Effect<A, Failure>,
    end: (refusal: EntryNotStored) => Effect.Effect<never, E>,
  ) =>
    running.pipe(
      // The client ends its span with PostgreSQL's error before it is caught here.
      Effect.withTracerEnabled(false),
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause) ? Effect.interrupt : end(refused(table, cause)),
      ),
    );

  /**
   * Runs a write of an entry. What a trigger made of an entry that differs is rolled back, also when
   * the caller goes on.
   */
  const store = <A>(writing: Effect.Effect<A, Failure>) => told(writing, Effect.die);

  const limited = <A, E>(writing: Effect.Effect<A, E>) =>
    Effect.timeoutOrElse(writing, {
      duration: limit,
      orElse: () => Effect.die(notStored("IsolatedTimeout")),
    });

  /** Writes in a transaction, or in a savepoint of the caller's. */
  const writeJoined = (entry: Entry) =>
    Effect.serviceOption($client.transactionService).pipe(
      Effect.flatMap((joined) =>
        $client.withTransaction(write($client, entry, Option.isSome(joined))),
      ),
      // The caller may have provided another for its own transaction, such as a read-only one.
      Effect.provideService(SqlClient.BeginTransaction, undefined),
    );

  /**
   * Writes in a transaction that can be interrupted at any statement. `withTransaction` waits for
   * its `COMMIT` and `ROLLBACK` for as long as they take, so one that stalls would keep the
   * connection and the scope. The client ends an interrupted statement within 5 seconds, and closes
   * a connection that is released with its transaction open.
   */
  const writeIsolated = Effect.fnUntraced(function* (entry: Entry) {
    const connection = yield* isolatedClient.reserve;

    const run = (statement: string) => isolatedClient.queryTextValues(statement);

    yield* run("BEGIN").pipe(
      Effect.andThen(write(isolatedClient, entry, false)),
      Effect.andThen(run("COMMIT")),
      // PostgreSQL answers so when it had to roll back.
      Effect.flatMap(({ command }) => expect(command !== "ROLLBACK", "MissingRow")),
      // Keeps the connection. If this fails, it closes.
      Effect.tapError(() => Effect.ignore(run("ROLLBACK"))),
      Effect.provideService(isolatedClient.transactionService, [connection, 0]),
    );
  }, Effect.scoped);

  /**
   * Ends with the scope of the log where that has the connections. After a rollback they are the
   * app's, and the log can be made within the transaction that is rolled back, so the scope is over.
   */
  const fork = (running: Effect.Effect<void>) =>
    isAfterRollback ? Effect.forkDetach(running) : Effect.forkIn(running, scope);

  /**
   * Stores the entry in a fiber of its own, which a caller that stops waiting does not wait for. To
   * end a statement, the client asks the server to cancel it, for up to 5 seconds. A pooler with no
   * free connection does not answer, and the caller could hold the one it lacks.
   */
  const storeIsolated = (entry: Entry) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(fork(store(writeIsolated(entry))), (writing) =>
        restore(limited(Fiber.join(writing))).pipe(
          Effect.onError(() => fork(Fiber.interrupt(writing))),
        ),
      ),
    );

  const recorded = (isolated: boolean) =>
    Effect.withSpan(
      "AuditLog.record",
      { attributes: { table: getTableName(table), isolated } },
      { captureStackTrace: false },
    );

  /**
   * Whether the caller's transaction failed, so that PostgreSQL rolls it back whatever ends it. It is
   * asked in the transaction itself, since the error of a write proves nothing: a trigger can raise
   * any code. A read-only transaction has not failed. It cannot have the entry, and commits what is
   * no change of a table, such as a notification.
   */
  const hasFailed = $client.queryTextValues("SELECT 1").pipe(
    Effect.as(false),
    Effect.catchTag("SqlError", ({ reason }) =>
      Effect.succeed(codeOf(reason) === failedTransaction),
    ),
  );

  /**
   * Leaves out statements of the log in a transaction that failed before: it commits nothing, so its
   * entries are written after it.
   */
  const unlessFailed = <A>(running: Effect.Effect<A, Failure>, otherwise: A) =>
    Effect.catchTag(running, "SqlError", (error) =>
      Effect.flatMap(hasFailed, (failed) =>
        failed ? Effect.succeed(otherwise) : Effect.fail(error),
      ),
    );

  /**
   * Looks at the entries of the caller's transaction as that is about to commit. The savepoint is what
   * PostgreSQL refuses where that transaction is over: a query alone would be answered.
   */
  const looking = <A>(running: Effect.Effect<A, Failure>, otherwise: A) =>
    limited(
      told(unlessFailed($client.withTransaction(running), otherwise), (refusal) => {
        const error = passingError(refusal);

        return error === undefined ? Effect.die(refusal) : Effect.fail(error);
      }),
    );

  const keeper: Keeper = {
    repair: (entries) =>
      looking(
        Effect.gen(function* () {
          const missing = yield* missingOf($client, entries);

          yield* Effect.forEach(missing, (entry) => write($client, entry, true), { discard: true });

          return missing.length > 0;
        }),
        false,
      ),
    verify: (entries) => looking(expectAll($client, entries), undefined),
    refuseUnfinished: Effect.die(notStored("UnfinishedTransaction")),
    // Nobody can interrupt the caller here, so it is the pool that was closed.
    writeAgain: (one) =>
      storeAfterRollback(one).pipe(
        Effect.catchCauseIf(Cause.hasInterruptsOnly, () =>
          Effect.die(notStored("ConnectionError")),
        ),
        recorded(true),
      ),
    isOutOfReach: (exit) =>
      Exit.isFailure(exit) &&
      exit.cause.reasons.some(
        (reason) =>
          Cause.isDieReason(reason) &&
          reason.defect instanceof EntryNotStored &&
          (reason.defect.reason === "IsolatedTimeout" ||
            reason.defect.reason === "ConnectionError"),
      ),
  };

  /** Leaves an entry to the transaction that has it, and ends as its write does there. */
  const storeByOther = (level: Level, one: Lasting) =>
    Effect.flatMap(
      limited(outcomeOf(level, one)),
      Option.getOrElse(() => storeIsolated(one.entry)),
    );

  /**
   * Writes an entry in a level of the caller's transaction, or leaves it to what is around that
   * where it ended meanwhile, as while the write waited for a savepoint of another fiber.
   */
  const storeIn = (level: Level, one: Lasting) =>
    writeJoined(one.entry).pipe(
      Effect.as(true),
      Effect.catchTag("SqlError", (error) =>
        hasEnded(level) ? Effect.succeed(false) : Effect.fail(error),
      ),
      (writing) => limited(store(unlessFailed(writing, true))),
      Effect.flatMap((isDone) => (isDone ? Effect.void : storeByOther(level, one))),
    );

  const storeAfterRollback = (one: Lasting): Effect.Effect<void> =>
    Effect.flatMap(
      Effect.serviceOption($client.transactionService),
      Option.match({
        onNone: () => storeIsolated(one.entry),
        onSome: (transaction) =>
          Option.match(levelOf(transaction), {
            onNone: () => Effect.die(notStored("UnfollowedTransaction")),
            onSome: (level) =>
              writeLasting(level, one, {
                inLevel: storeIn(level, one),
                byItself: storeIsolated(one.entry),
                byOther: storeByOther(level, one),
              }),
          }),
      }),
    );

  const recordIsolated = (entry: Entry) =>
    isAfterRollback ? storeAfterRollback({ keeper, entry, isTaken: false }) : storeIsolated(entry);

  return AuditLog.of({
    record: (entry, { isolated }) =>
      (isolated ? recordIsolated(entry) : store(writeJoined(entry))).pipe(recorded(isolated)),
  });
});

export const layer = (database: Database, table: Table, options?: Options) =>
  Layer.effect(AuditLog, make(database, table, options));
