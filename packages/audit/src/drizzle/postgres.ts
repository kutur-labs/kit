import type * as SqlError from "effect/sql/SqlError";

import * as PgClient from "@effect/sql-pg/PgClient";
import { eq, getColumns, getTableName, type Query, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { AuditLog, type Entry } from "../Audit.ts";
import { sqlStates } from "../internal/sql-states.ts";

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

// SQL NULL means no value, so a JSON null is stored as the jsonb value null.
const json = (value: Schema.Json | undefined) =>
  value === undefined ? null : value === null ? sql`'null'::jsonb` : value;

type JsonColumn = "target" | "details";

type TextColumn = Exclude<keyof Table["$inferInsert"], JsonColumn | "at">;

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

/** Each column of a row as PostgreSQL writes it as text, where only SQL NULL is `null`. */
type Stored = ReadonlyMap<string, string | null>;

const readable = (table: Table) =>
  Record.map(getColumns(table), (column, name) =>
    // Without the time zone and the date style of the session.
    (name === "at"
      ? sql<string | null>`(extract(epoch from ${column})::numeric * 1000)::text`
      : sql<string | null>`${column}::text`
    ).as(name),
  );

/**
 * Whether a row has the entry in every column of the table. It compares what PostgreSQL stored with
 * the entry itself, and not with the parameters: the client writes a lone surrogate as U+FFFD.
 */
const isStoredAs = (entry: Entry, stored: Stored) =>
  Object.entries(textsOf(entry)).every(([column, text]) => stored.get(column) === text) &&
  (["target", "details"] satisfies ReadonlyArray<JsonColumn>).every((column) => {
    const text = stored.get(column);

    return Equal.equals(Predicate.isNullish(text) ? undefined : JSON.parse(text), entry[column]);
  }) &&
  Number(stored.get("at") ?? Number.NaN) === entry.at.epochMilliseconds;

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
   * PostgreSQL reported no error, `MissingRow` if the table does not have the entry, as after a
   * trigger that returns `NULL`, or `DifferentRow` if what it has differs from the entry: a trigger
   * changed it, another entry has its id or a child table has the entry again.
   */
  reason: Schema.String,
  /** What the client was doing, such as `query` or `acquireConnection`. */
  operation: Schema.optional(Schema.String),
  /**
   * The SQLSTATE, if it is one PostgreSQL defines, or the system's code of a failed connection
   * such as `ECONNREFUSED`.
   */
  code: Schema.optional(Schema.String),
}) {
  override get message(): string {
    const { table, reason, operation, code } = this;

    const facts = Object.entries({ operation, code }).flatMap(([name, value]) =>
      value === undefined ? [] : [`${name} ${value}`],
    );

    return `Could not store an audit entry in ${table}: ${[reason, ...facts].join(", ")}`;
  }
}

/**
 * The names of the table's constraints and constraint triggers that can run at the commit, quoted
 * and with their schemas, or SQL NULL.
 */
const deferrableOf = (table: Table) => sql<string | null>`(
  select string_agg(format('%I.%I', nspname, conname), ', ')
  from pg_catalog.pg_constraint
  join pg_catalog.pg_namespace on pg_namespace.oid = connamespace
  where conrelid = quote_ident(${getTableName(table)})::regclass and condeferrable
)`;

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

export interface Options {
  /**
   * How many connections isolated entries take at most, besides those of the database's own pool.
   * Each is held for one write.
   *
   * @default 2
   */
  readonly isolatedConnections?: number | undefined;
}

/**
 * A log that writes isolated entries through a pool of its own, open until the scope closes. A
 * caller in a transaction holds a connection while its entry is written: if both came from one
 * pool, as many callers as it has connections would wait for each other.
 */
export const make = Effect.fnUntraced(function* (
  { $client }: Database,
  table: Table,
  { isolatedConnections = 2 }: Options = {},
) {
  yield* Number.isInteger(isolatedConnections) && isolatedConnections > 0
    ? Effect.void
    : Effect.die(
        new Error(`isolatedConnections must be a positive integer, not ${isolatedConnections}`),
      );

  const pool = PgClient.layer({
    ...$client.config,
    minConnections: 0,
    maxConnections: isolatedConnections,
  });

  // Connections open later, so only a config that the database's own client refused could fail.
  const isolatedClient = Context.get(yield* Effect.orDie(Layer.build(pool)), PgClient.PgClient);

  // Writes the statements, which the clients run.
  const drizzle = yield* PgDrizzle.makeWithDefaults().pipe(
    Effect.provideService(PgClient.PgClient, $client),
  );

  const write = Effect.fnUntraced(function* (
    client: Database["$client"],
    entry: Entry,
    isJoining: boolean,
  ) {
    // As text, which no type parser or name transform of the app's client changes.
    const run = ({ sql, params }: Pick<Query, "sql" | "params">) =>
      client.queryTextValues(sql, params);

    const inserted = yield* run(
      drizzle
        .insert(table)
        .values({
          ...textsOf(entry),
          target: json(entry.target),
          details: json(entry.details),
          at: DateTime.toDate(entry.at),
        })
        .onConflictDoNothing({ target: table.id })
        .returning({ id: table.id, deferrable: deferrableOf(table) })
        .toSQL(),
    );

    const expect = (holds: boolean, reason: "MissingRow" | "DifferentRow") =>
      holds ? Effect.void : Effect.fail(new EntryNotStored({ table: getTableName(table), reason }));

    // No row without an error: the id is there from an earlier try, or a trigger dropped the entry.
    const [[id, deferrable] = [entry.id, null]] = inserted.values;

    yield* expect(id === entry.id, "DifferentRow");

    // A deferred trigger could still change the row as the transaction commits, after the check.
    const constraints = isJoining ? deferrable : "ALL";

    yield* Predicate.isNullish(constraints)
      ? Effect.void
      : run({ sql: `SET CONSTRAINTS ${constraints} IMMEDIATE`, params: [] });

    const { fields, values } = yield* run(
      drizzle.select(readable(table)).from(table).where(eq(table.id, entry.id)).toSQL(),
    );

    yield* expect(values.length > 0, "MissingRow");

    // The primary key does not cover child tables, to which a trigger can send every try.
    const [row = [], ...others] = values;
    const stored = new Map(fields.map(({ name }, index) => [name, row[index] ?? null]));

    yield* expect(others.length === 0 && isStoredAs(entry, stored), "DifferentRow");
  });

  /**
   * Stores the entry and reads it back, in a transaction or in a savepoint of the caller's. What a
   * trigger made of an entry that differs is rolled back, also when the caller goes on.
   */
  const store = (client: Database["$client"], entry: Entry) =>
    Effect.serviceOption(client.transactionService).pipe(
      Effect.flatMap((joined) =>
        client.withTransaction(write(client, entry, Option.isSome(joined))),
      ),
      // The caller may have provided another for its own transaction, such as a read-only one.
      Effect.provideService(SqlClient.BeginTransaction, undefined),
    );

  return AuditLog.of({
    record: (entry, { isolated }) =>
      store(isolated ? isolatedClient : $client, entry).pipe(
        // The client ends its span with PostgreSQL's error before it is caught here.
        Effect.withTracerEnabled(false),
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause) ? Effect.interrupt : Effect.die(refused(table, cause)),
        ),
        Effect.withSpan(
          "AuditLog.record",
          { attributes: { table: getTableName(table), isolated } },
          { captureStackTrace: false },
        ),
      ),
  });
});

export const layer = (database: Database, table: Table, options?: Options) =>
  Layer.effect(AuditLog, make(database, table, options));
