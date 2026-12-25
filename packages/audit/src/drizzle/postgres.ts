import type * as SqlError from "effect/sql/SqlError";

import * as PgClient from "@effect/sql-pg/PgClient";
import { eq, getTableName, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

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
   * The tag of the `SqlError` reason, such as `ConstraintError` or `ConnectionError`, or
   * `MissingRow` when PostgreSQL reported no error and the table does not have the entry, as after
   * a trigger that returns `NULL`.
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

const hasCode = Schema.is(Schema.Struct({ code: Schema.String }));

const codeOf = ({ _tag, cause }: SqlError.SqlErrorReason) => {
  if (!hasCode(cause)) return undefined;

  // Every error of the server has a severity. The others of a connection are the system's.
  const isSystem = _tag === "ConnectionError" && !Predicate.hasProperty(cause, "severity");

  return isSystem || sqlStates.has(cause.code) ? cause.code : undefined;
};

const refused = (table: Table, cause: Cause.Cause<SqlError.SqlError>) => {
  const reason = Option.getOrUndefined(Cause.findErrorOption(cause))?.reason;

  return new EntryNotStored({
    table: getTableName(table),
    reason: reason?._tag ?? "UnknownError",
    operation: reason?.operation,
    code: reason && codeOf(reason),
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

  /** Inserts the entry and says whether the table has it, now or from an earlier try. */
  const store = Effect.fnUntraced(function* (client: Database["$client"], entry: Entry) {
    const insert = drizzle
      .insert(table)
      .values({
        id: entry.id,
        action: entry.action,
        outcome: entry.outcome,
        reason: entry.reason ?? null,
        target: json(entry.target),
        details: json(entry.details),
        actorId: entry.actor?.id ?? null,
        actorKind: entry.actor?.kind ?? null,
        actorOnBehalfOf: entry.actor?.onBehalfOf ?? null,
        at: DateTime.toDate(entry.at),
        traceId: entry.traceId ?? null,
        spanId: entry.spanId ?? null,
      })
      .onConflictDoNothing({ target: table.id })
      .toSQL();

    // An insert that stores nothing is no error in PostgreSQL: the id is there from an earlier
    // try, or a trigger dropped the row, changed its id or deleted it.
    const find = drizzle.select({ id: table.id }).from(table).where(eq(table.id, entry.id)).toSQL();

    // One round trip, and one transaction outside the caller's.
    const [, found] = yield* client.batch([
      client.unsafe(insert.sql, insert.params),
      client.unsafe(find.sql, find.params),
    ]);

    return found.length > 0;
  });

  return AuditLog.of({
    record: (entry, { isolated }) =>
      store(isolated ? isolatedClient : $client, entry).pipe(
        // The client ends its span with PostgreSQL's error before it is caught here.
        Effect.withTracerEnabled(false),
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause) ? Effect.interrupt : Effect.die(refused(table, cause)),
        ),
        Effect.flatMap((stored) =>
          stored
            ? Effect.void
            : Effect.die(new EntryNotStored({ table: getTableName(table), reason: "MissingRow" })),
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
