import { inspect } from "node:util";

import * as PgClient from "@effect/sql-pg/PgClient";
import { it } from "@effect/vitest";
import * as PostgresContainer from "@kutur-kit/testcontainers/PostgresContainer";
import { postgres } from "@kutur-kit/testcontainers/vitest";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api-postgres";
import { getColumns, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { Cause, DateTime, Effect, ErrorReporter, Exit, Latch, Layer, Ref } from "effect";
import * as Reactivity from "effect/reactivity/Reactivity";
import { expect } from "vitest";

import * as Audit from "../../src/Audit.ts";
import * as Postgres from "../../src/drizzle/postgres.ts";
import { AuditLogContract, TestAuditLog } from "../../src/testing/index.ts";

const name = "audit_entries";

// Each test gets its own database, with the table apps migrate from its definition.
const setup = (config: PgClient.PgPoolConfig = {}, options?: Postgres.Options) =>
  Effect.gen(function* () {
    const client = yield* PgClient.make({ ...config, url: yield* PostgresContainer.database });

    // Errors with parameters are the most Drizzle can tell of an entry.
    const database = yield* PgDrizzle.makeWithDefaults({ paramsInErrors: true }).pipe(
      Effect.provideService(PgClient.PgClient, client),
    );

    const table = Postgres.auditEntries(name);

    const statements = yield* Effect.promise(async () =>
      generateMigration(await generateDrizzleJson({}), await generateDrizzleJson({ table })),
    );

    yield* Effect.forEach(statements, (statement) => client.unsafe(statement), { discard: true });

    // jsonb null and SQL NULL both read as null, so presence is selected apart.
    const entries = database
      .select({
        ...getColumns(table),
        hasTarget: sql<boolean>`${table.target} is not null`,
        hasDetails: sql<boolean>`${table.details} is not null`,
      })
      .from(table)
      .orderBy(table.at, table.id)
      .pipe(
        Effect.orDie,
        Effect.map((rows) =>
          rows.map(
            (row) =>
              new Audit.Entry({
                id: row.id,
                action: row.action,
                outcome: row.outcome,
                ...(row.reason !== null && { reason: row.reason }),
                ...(row.hasTarget && { target: row.target }),
                ...(row.hasDetails && { details: row.details }),
                ...(row.actorId !== null &&
                  row.actorKind !== null && {
                    actor: {
                      id: row.actorId,
                      kind: row.actorKind,
                      ...(row.actorOnBehalfOf !== null && { onBehalfOf: row.actorOnBehalfOf }),
                    },
                  }),
                at: DateTime.makeUnsafe(row.at),
                ...(row.traceId !== null && { traceId: row.traceId }),
                ...(row.spanId !== null && { spanId: row.spanId }),
              }),
          ),
        ),
      );

    return {
      client,
      layer: Postgres.layer(database, table, options),
      log: yield* Postgres.make(database, table, options),
      reader: TestAuditLog.TestAuditLog.of({ entries }),
    };
  }).pipe(Effect.provide([Reactivity.layer, postgres]));

const fields = {
  id: "0190a5e2-0000-7000-8000-000000000001",
  action: "invoice.approved",
  outcome: "success",
  at: DateTime.makeUnsafe("2026-01-01T00:00:00Z"),
};

const entry = new Audit.Entry(fields);

class Rollback {
  readonly _tag = "Rollback";
}

for (const { name, run } of AuditLogContract.cases)
  it.effect(`PostgreSQL ${name}`, () =>
    Effect.gen(function* () {
      const { layer, reader } = yield* setup();

      yield* run.pipe(
        Effect.provide(Layer.merge(layer, Layer.succeed(TestAuditLog.TestAuditLog, reader))),
      );
    }).pipe(Effect.scoped),
  );

it.effect("writes entries in the caller's transaction, so they roll back with it", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    yield* log
      .record(entry, { isolated: false })
      .pipe(Effect.andThen(Effect.fail(new Rollback())), client.withTransaction, Effect.flip);

    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("writes isolated entries on their own connection, so they survive a rollback", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    yield* log
      .record(entry, { isolated: true })
      .pipe(Effect.andThen(Effect.fail(new Rollback())), client.withTransaction, Effect.flip);

    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

const entries = (count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      new Audit.Entry({
        ...fields,
        id: `0190a5e2-0000-7000-8000-${String(index).padStart(12, "0")}`,
      }),
  );

// On the live clock, so a wait for a connection ends in a failure and not in the test's timeout.
it.live("writes isolated entries of transactions that hold every connection of the pool", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({
      maxConnections: 2,
      acquireTimeout: "3 seconds",
    });

    const [allHeld, held] = [yield* Latch.make(), yield* Ref.make(0)];

    const refusals = entries(5).map((refusal) =>
      Ref.updateAndGet(held, (count) => count + 1).pipe(
        Effect.tap((count) => (count === 2 ? Latch.open(allHeld) : Effect.void)),
        Effect.andThen(Latch.await(allHeld)),
        Effect.andThen(log.record(refusal, { isolated: true })),
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
        Effect.flip,
      ),
    );

    yield* Effect.all(refusals, { concurrency: "unbounded" });

    expect(yield* reader.entries).toEqual(entries(5));
  }).pipe(Effect.scoped),
);

it.effect.each([
  { isolatedConnections: undefined, opened: 2 },
  { isolatedConnections: 1, opened: 1 },
])(
  "opens $opened connections for isolated entries, whatever the pool of the database has",
  ({ isolatedConnections, opened }) =>
    Effect.gen(function* () {
      const { client, log } = yield* setup(
        { minConnections: 3, maxConnections: 3 },
        { isolatedConnections },
      );

      const countConnections = client<{ readonly connections: number }>`
        SELECT count(*)::int AS connections FROM pg_stat_activity
        WHERE datname = current_database() AND backend_type = 'client backend'
      `;

      const [before] = yield* countConnections;

      yield* Effect.forEach(entries(20), (one) => log.record(one, { isolated: true }), {
        concurrency: "unbounded",
      });

      const [after] = yield* countConnections;

      expect([before?.connections, after?.connections]).toEqual([3, 3 + opened]);
    }).pipe(Effect.scoped),
);

it.effect("refuses a pool that could never write", () =>
  Effect.gen(function* () {
    const exit = yield* Effect.exit(setup({}, { isolatedConnections: 0 }));

    expect(Exit.isFailure(exit) && Cause.pretty(exit.cause)).toContain(
      "isolatedConnections must be a positive integer, not 0",
    );
  }).pipe(Effect.scoped),
);

const personal = {
  ...fields,
  reason: "grace asked",
  target: { email: "grace@example.com" },
  details: { phone: "555-0100" },
  actor: { id: "grace", kind: "user" },
};

/** All that a log or an error tracker could show of the failures. */
const report = Effect.fnUntraced(function* (write: Effect.Effect<void>) {
  const reported: Array<Error> = [];

  const reporter = ErrorReporter.make(({ error }) => {
    reported.push(error);
  });

  const exit = yield* write.pipe(
    Effect.withErrorReporting,
    Effect.provide(ErrorReporter.layer([reporter])),
    Effect.exit,
  );

  const defects = Exit.isFailure(exit)
    ? exit.cause.reasons.filter(Cause.isDieReason).map(({ defect }) => defect)
    : [];

  return { defects, reported, text: inspect([exit, defects, reported], { depth: Infinity }) };
});

it.effect.each([
  {
    refusal: "a constraint of the app",
    prepare: [`ALTER TABLE "${name}" ADD CONSTRAINT "no_mail" CHECK (NOT target ? 'email')`],
    written: personal,
    expected: { reason: "ConstraintError", code: "23514", constraint: "no_mail" },
  },
  {
    refusal: "a column of the app",
    prepare: [`ALTER TABLE "${name}" ADD COLUMN "tenant" text NOT NULL`],
    written: personal,
    expected: { reason: "ConstraintError", code: "23502", column: "tenant" },
  },
  {
    refusal: "JSON that jsonb cannot hold",
    prepare: [],
    written: { ...personal, target: { email: "grace@example.com\u0000" } },
    expected: { reason: "UnknownError", code: "22P05" },
  },
  {
    refusal: "an error that quotes the entry",
    prepare: [
      `CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS
        $$ BEGIN RAISE EXCEPTION 'refused %', NEW.target; END $$`,
      `CREATE TRIGGER refuse BEFORE INSERT ON "${name}" FOR EACH ROW EXECUTE FUNCTION refuse()`,
    ],
    written: personal,
    expected: { reason: "UnknownError", code: "P0001" },
  },
])("dies of $refusal without a value of the entry", ({ prepare, written, expected }) =>
  Effect.gen(function* () {
    const { client, log } = yield* setup();

    yield* Effect.forEach(prepare, (statement) => client.unsafe(statement));

    for (const isolated of [true, false]) {
      const { defects, reported, text } = yield* report(
        log.record(new Audit.Entry(written), { isolated }),
      );

      expect(defects).toEqual([
        new Postgres.EntryNotStored({ table: name, operation: "query", ...expected }),
      ]);
      expect(reported).toHaveLength(1);
      expect(text).toContain(expected.code);
      expect(text).not.toMatch(/grace|555-0100/);
    }
  }).pipe(Effect.scoped),
);

it.effect("dies with the system's code when the database is out of reach", () =>
  Effect.gen(function* () {
    // Nothing listens on port 1.
    const client = yield* PgClient.make({ host: "127.0.0.1", port: 1, username: "nobody" });

    const database = yield* PgDrizzle.makeWithDefaults().pipe(
      Effect.provideService(PgClient.PgClient, client),
    );

    const log = yield* Postgres.make(database, Postgres.auditEntries(name));
    const { defects } = yield* report(log.record(entry, { isolated: true }));

    expect(defects).toEqual([
      expect.objectContaining({ reason: "ConnectionError", code: "ECONNREFUSED" }),
    ]);
  }).pipe(Effect.scoped, Effect.provide(Reactivity.layer)),
);

it.effect("keeps a JSON null target apart from no target", () =>
  Effect.gen(function* () {
    const { log, reader } = yield* setup();

    const nothing = new Audit.Entry({ ...fields, target: null });

    yield* log.record(nothing, { isolated: false });

    expect(yield* reader.entries).toEqual([nothing]);
  }).pipe(Effect.scoped),
);
