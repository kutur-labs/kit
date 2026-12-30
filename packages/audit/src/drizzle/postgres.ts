import type * as SqlError from "effect/sql/SqlError";

import * as PgClient from "@effect/sql-pg/PgClient";
import { eq, getTableName, type Query, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { AuditLog, type Entry } from "../Audit.ts";
import { sqlStates } from "../internal/sql-states.ts";
import {
  follow,
  hasEnded,
  isFollowed,
  type Keeper,
  type Lasting,
  lastingOf,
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
  "UnfinishedTransaction",
  "UnfollowedTransaction",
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
   * - `DifferentRow` if what it has differs from the entry, as another entry has its id;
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

  const write = Effect.fnUntraced(function* (client: Database["$client"], entry: Entry) {
    const run = runOn(client);
    const jsons = jsonsOf(entry);

    const { values } = yield* run(
      drizzle
        .insert(table)
        .values({
          ...textsOf(entry),
          target: asJsonb(jsons.target),
          details: asJsonb(jsons.details),
          at: DateTime.toDate(entry.at),
        })
        .onConflictDoNothing({ target: table.id })
        .returning({ id: table.id })
        .toSQL(),
    );

    if (values.length === 1) return;

    const {
      values: [[status] = []],
    } = yield* run(
      drizzle
        .select({
          status: sql<string>`case when (
            ${eq(table.action, entry.action)}
            and ${eq(table.outcome, entry.outcome)}
            and ${table.reason} is not distinct from ${entry.reason ?? null}
            and ${table.target} is not distinct from ${asJsonb(jsons.target)}
            and ${table.details} is not distinct from ${asJsonb(jsons.details)}
            and ${table.actorId} is not distinct from ${entry.actor?.id ?? null}
            and ${table.actorKind} is not distinct from ${entry.actor?.kind ?? null}
            and ${table.actorOnBehalfOf} is not distinct from ${entry.actor?.onBehalfOf ?? null}
            and ${eq(table.at, DateTime.toDate(entry.at))}
            and ${table.traceId} is not distinct from ${entry.traceId ?? null}
            and ${table.spanId} is not distinct from ${entry.spanId ?? null}
          ) then 'same' else 'different' end`.as("status"),
        })
        .from(table)
        .where(eq(table.id, entry.id))
        .toSQL(),
    );

    if (status === undefined) return yield* notStored("MissingRow");

    yield* expect(status === "same", "DifferentRow");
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

  const store = <A>(writing: Effect.Effect<A, Failure>) => told(writing, Effect.die);

  const limited = <A, E>(writing: Effect.Effect<A, E>) =>
    Effect.timeoutOrElse(writing, {
      duration: limit,
      orElse: () => Effect.die(notStored("IsolatedTimeout")),
    });

  /** Writes in a savepoint when joining a caller's transaction, or auto-committed outside one. */
  const writeJoined = (entry: Entry) =>
    Effect.serviceOption($client.transactionService).pipe(
      Effect.flatMap((joined) =>
        Option.isSome(joined)
          ? $client.withTransaction(write($client, entry))
          : write($client, entry),
      ),
      // The caller may have provided another for its own transaction, such as a read-only one.
      Effect.provideService(SqlClient.BeginTransaction, undefined),
    );

  /**
   * Writes in a transaction that can be interrupted at any statement so a timed-out write
   * queued in a pooler or blocked on a lock rolls back instead of auto-committing.
   */
  const writeIsolated = Effect.fnUntraced(function* (entry: Entry) {
    const connection = yield* isolatedClient.reserve;
    const run = (statement: string) => isolatedClient.queryTextValues(statement);

    yield* run("BEGIN").pipe(
      Effect.andThen(write(isolatedClient, entry)),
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

  const keeper: Keeper = {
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

  /**
   * Writes an entry in a level of the caller's transaction, unless that ended meanwhile, as while the
   * write waited for a savepoint of another fiber.
   */
  const storeIn = (level: Level, entry: Entry) =>
    unlessFailed(writeJoined(entry), undefined).pipe(
      Effect.catchTag("SqlError", (error) => (hasEnded(level) ? Effect.void : Effect.fail(error))),
      store,
      limited,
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
                inLevel: storeIn(level, one.entry),
                byItself: storeIsolated(one.entry),
                byOther: limited(outcomeOf(one)),
              }),
          }),
      }),
    );

  // Another one for each run, as an app can run the effect again after it failed.
  const recordIsolated = (entry: Entry) =>
    isAfterRollback
      ? Effect.suspend(() => storeAfterRollback(lastingOf(keeper, entry)))
      : storeIsolated(entry);

  return AuditLog.of({
    record: (entry, { isolated }) =>
      (isolated ? recordIsolated(entry) : store(writeJoined(entry))).pipe(recorded(isolated)),
  });
});

export const layer = (database: Database, table: Table, options?: Options) =>
  Layer.effect(AuditLog, make(database, table, options));
