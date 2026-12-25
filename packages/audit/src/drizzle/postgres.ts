import type { AnyRelations } from "drizzle-orm";
import type { EffectDrizzleQueryError, QueryEffectHKTBase } from "drizzle-orm/effect-core";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { PgEffectDatabase } from "drizzle-orm/pg-core/effect";

import * as PgClient from "@effect/sql-pg/PgClient";
import { getTableName, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlError from "effect/sql/SqlError";

import { AuditLog, type Entry } from "../Audit.ts";

interface QueryEffect extends QueryEffectHKTBase {
  readonly error: EffectDrizzleQueryError;
  readonly context: never;
}

/**
 * A Drizzle Effect database over a `PgClient`, from `drizzle-orm/effect-postgres`. The adapter
 * connects with the client's config again, which a client such as PGlite's cannot do.
 */
export type Database = PgEffectDatabase<QueryEffect, PgQueryResultHKT, AnyRelations> & {
  readonly $client: Pick<PgClient.PgClient, PgClient.TypeId | "config">;
};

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

/** What a driver's error says besides its texts. */
const Refusal = Schema.Struct({
  /** The SQLSTATE, or the system's code of a failed connection such as `ECONNREFUSED`. */
  code: Schema.optional(Schema.String),
  column: Schema.optional(Schema.String),
  constraint: Schema.optional(Schema.String),
});

const decodeRefusal = Schema.decodeUnknownOption(Refusal);

/**
 * What the log dies with when an entry is not stored. It says what refused the entry and leaves
 * out every text of PostgreSQL and Drizzle: their messages, details and parameters can hold what
 * the entry records, and a defect ends in logs and error trackers.
 */
export class EntryNotStored extends Schema.TaggedError<
  EntryNotStored,
  { readonly brand: unique symbol }
>()("EntryNotStored", {
  table: Schema.String,
  /** The tag of the `SqlError` reason, such as `ConstraintError` or `ConnectionError`. */
  reason: Schema.String,
  /** What the client was doing, such as `query` or `acquireConnection`. */
  operation: Schema.optional(Schema.String),
  ...Refusal.fields,
}) {
  override get message(): string {
    const { table, reason, operation, code, column, constraint } = this;

    const facts = Object.entries({ operation, code, column, constraint }).flatMap(([name, value]) =>
      value === undefined ? [] : [`${name} ${value}`],
    );

    return `Could not store an audit entry in ${table}: ${[reason, ...facts].join(", ")}`;
  }
}

const notStored = (table: Table, { cause }: EffectDrizzleQueryError) => {
  // Drizzle's error holds the driver's as a `Cause`.
  const failure = Cause.isCause(cause)
    ? Option.getOrUndefined(Cause.findErrorOption(cause))
    : cause;

  const reason = SqlError.isSqlError(failure) ? failure.reason : undefined;

  return new EntryNotStored({
    table: getTableName(table),
    reason: reason?._tag ?? "UnknownError",
    operation: reason?.operation,
    ...Option.getOrUndefined(decodeRefusal(reason?.cause)),
  });
};

export interface Options {
  /**
   * How many connections isolated entries take at most, besides those of the database's own pool.
   * Each is held for one insert.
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
  database: Database,
  table: Table,
  { isolatedConnections = 2 }: Options = {},
) {
  yield* Number.isInteger(isolatedConnections) && isolatedConnections > 0
    ? Effect.void
    : Effect.die(
        new Error(`isolatedConnections must be a positive integer, not ${isolatedConnections}`),
      );

  const pool = PgClient.layer({
    ...database.$client.config,
    minConnections: 0,
    maxConnections: isolatedConnections,
  });

  const isolatedDatabase = yield* PgDrizzle.makeWithDefaults().pipe(
    // Connections open later, so only a config that the database's own client refused could fail.
    Effect.provideContext(yield* Effect.orDie(Layer.build(pool))),
  );

  const insert = (into: Pick<Database, "insert">, entry: Entry) =>
    into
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
      .onConflictDoNothing({ target: table.id });

  return AuditLog.of({
    record: (entry, { isolated }) =>
      insert(isolated ? isolatedDatabase : database, entry).pipe(
        Effect.catch((error) => Effect.die(notStored(table, error))),
        Effect.asVoid,
      ),
  });
});

export const layer = (database: Database, table: Table, options?: Options) =>
  Layer.effect(AuditLog, make(database, table, options));
