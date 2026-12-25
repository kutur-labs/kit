import { inspect } from "node:util";

import * as PgClient from "@effect/sql-pg/PgClient";
import { it } from "@effect/vitest";
import * as PostgresContainer from "@kutur-kit/testcontainers/PostgresContainer";
import { postgres } from "@kutur-kit/testcontainers/vitest";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api-postgres";
import { getColumns, sql } from "drizzle-orm";
import { EffectLogger } from "drizzle-orm/effect-core";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import {
  Cause,
  DateTime,
  Effect,
  ErrorReporter,
  Exit,
  Latch,
  Layer,
  Logger,
  Option,
  Ref,
  References,
  Schedule,
  Tracer,
} from "effect";
import * as Reactivity from "effect/reactivity/Reactivity";
import * as Statement from "effect/sql/Statement";
import { expect } from "vitest";

import * as Audit from "../../src/Audit.ts";
import * as Postgres from "../../src/drizzle/postgres.ts";
import { AuditLogContract, TestAuditLog } from "../../src/testing/index.ts";

const name = "audit_entries";

// Each test gets its own database, with the table apps migrate from its definition.
const setup = (config: PgClient.PgPoolConfig = {}, options?: Postgres.Options) =>
  Effect.gen(function* () {
    const client = yield* PgClient.make({ ...config, url: yield* PostgresContainer.database });

    // Errors and logs with parameters are the most Drizzle can tell of an entry.
    const database = yield* PgDrizzle.make({ paramsInErrors: true }).pipe(
      Effect.provide([EffectLogger.layer, Layer.succeed(PgClient.PgClient, client)]),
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
      database,
      table,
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

const countConnections = (client: PgClient.PgClient) =>
  client<{ readonly connections: number }>`
    SELECT count(*)::int AS connections FROM pg_stat_activity
    WHERE datname = current_database() AND backend_type = 'client backend'
  `.pipe(Effect.map(([row]) => row?.connections));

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

      const before = yield* countConnections(client);

      yield* Effect.forEach(entries(20), (one) => log.record(one, { isolated: true }), {
        concurrency: "unbounded",
      });

      const after = yield* countConnections(client);

      expect([before, after]).toEqual([3, 3 + opened]);
    }).pipe(Effect.scoped),
);

// On the live clock, as PostgreSQL ends a session some time after its connection closes.
it.live("closes the connections of isolated entries with the scope of the log", () =>
  Effect.gen(function* () {
    const { client, database, reader, table } = yield* setup({
      minConnections: 1,
      maxConnections: 1,
    });

    const open = yield* Effect.gen(function* () {
      const log = yield* Postgres.make(database, table);

      yield* log.record(entry, { isolated: true });

      return yield* countConnections(client);
    }).pipe(Effect.scoped);

    expect(open).toBe(2);

    const left = yield* countConnections(client).pipe(
      Effect.repeat({
        schedule: Schedule.spaced("20 millis"),
        until: (connections) => connections === 1,
      }),
      Effect.timeoutOption("3 seconds"),
    );

    expect(left).toEqual(Option.some(1));
    // The pool of the app stays open.
    expect(yield* reader.entries).toEqual([entry]);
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

// `outcome` is a word no part of Effect uses, so each value below can be looked for by its text.
const personal = {
  ...fields,
  outcome: "granted-by-hand",
  reason: "grace asked",
  target: { email: "grace@example.com" },
  details: { phone: "555-0100" },
  actor: { id: "GRACE", kind: "patient", onBehalfOf: "hopper" },
  traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
  spanId: "00f067aa0ba902b7",
};

const recorded =
  /grace|08gra|555-0100|patient|hopper|granted-by-hand|invoice\.approved|0190a5e2|2026-01-01|4bf92f35|00f067aa/i;

/** All that a log, a trace or an error tracker could show of a write. */
const report = Effect.fnUntraced(function* <E>(write: Effect.Effect<void, E>) {
  const spans: Array<Tracer.Span> = [];
  const reported: Array<Error> = [];
  const logged: Array<unknown> = [];

  const tracer = Tracer.make({
    span: (options) => {
      const span = new Tracer.NativeSpan(options);
      spans.push(span);

      return span;
    },
  });

  const reporter = ErrorReporter.make(({ error }) => {
    reported.push(error);
  });

  const logger = Logger.make(({ message, cause, fiber }) => {
    logged.push(message, cause, fiber.getRef(References.CurrentLogAnnotations));
  });

  const exit = yield* write.pipe(
    Effect.withErrorReporting,
    Effect.provide([ErrorReporter.layer([reporter]), Logger.layer([logger])]),
    Effect.withTracer(tracer),
    Effect.exit,
  );

  const defects = Exit.isFailure(exit)
    ? exit.cause.reasons.filter(Cause.isDieReason).map(({ defect }) => defect)
    : [];

  const traced = spans.map(({ name, attributes, status }) => ({ name, attributes, status }));

  return {
    defects,
    reported,
    spans: spans.map(({ name }) => name),
    // Without the errors' own `toJSON`, which leaves out what an exporter can read of them.
    text: inspect([exit, defects, reported, traced, logged], {
      depth: Infinity,
      customInspect: false,
      showHidden: true,
    }),
  };
});

const trigger = (body: string, when = "BEFORE") => [
  `CREATE FUNCTION intercept() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ${body} END $$`,
  `CREATE TRIGGER intercept ${when} INSERT ON "${name}" FOR EACH ROW EXECUTE FUNCTION intercept()`,
];

// PostgreSQL takes any text in each of these, and any five characters as the code.
const quoting = (code: string) =>
  trigger(`RAISE EXCEPTION USING
    ERRCODE = ${code}, MESSAGE = NEW.reason, DETAIL = NEW.target::text, HINT = NEW.details::text,
    COLUMN = NEW.action, CONSTRAINT = NEW.target->>'email', DATATYPE = NEW.actor_kind,
    TABLE = NEW.outcome, SCHEMA = NEW.actor_on_behalf_of;`);

it.effect("is tested by a report that shows what a write outside the adapter gives away", () =>
  Effect.gen(function* () {
    const { client, database, table } = yield* setup();

    yield* Effect.forEach(quoting("NEW.actor_id"), (statement) => client.unsafe(statement));

    const { target, details, reason, action, outcome, id, actor } = personal;

    const { text } = yield* report(
      database.insert(table).values({
        id,
        action,
        outcome,
        reason,
        target,
        details,
        actorId: actor.id,
        actorKind: actor.kind,
        actorOnBehalfOf: actor.onBehalfOf,
        at: DateTime.toDate(fields.at),
      }),
    );

    for (const shown of [
      /detail: '[^']*grace@/,
      /constraint: 'grace@/,
      /params: \[[^\]]*555-0100/,
    ]) {
      expect(text).toMatch(shown);
    }
  }).pipe(Effect.scoped),
);

it.effect.each([
  {
    refusal: "a constraint of the app",
    prepare: [`ALTER TABLE "${name}" ADD CONSTRAINT "no_mail" CHECK (NOT target ? 'email')`],
    written: personal,
    expected: { reason: "ConstraintError", code: "23514" },
  },
  {
    refusal: "a column of the app",
    prepare: [`ALTER TABLE "${name}" ADD COLUMN "tenant" text NOT NULL`],
    written: personal,
    expected: { reason: "ConstraintError", code: "23502" },
  },
  {
    refusal: "JSON that jsonb cannot hold",
    prepare: [],
    written: { ...personal, target: { email: "grace@example.com\u0000" } },
    expected: { reason: "UnknownError", code: "22P05" },
  },
  {
    refusal: "an error that quotes the entry in every field but its code",
    prepare: quoting("'P0001'"),
    written: personal,
    expected: { reason: "UnknownError", code: "P0001" },
  },
  {
    refusal: "an error that quotes the entry in its code too",
    prepare: quoting("NEW.actor_id"),
    written: personal,
    expected: { reason: "UnknownError", code: undefined },
  },
  {
    refusal: "an error whose code of the entry starts as a lost connection's does",
    prepare: quoting("NEW.actor_id"),
    written: { ...personal, actor: { ...personal.actor, id: "08GRA" } },
    expected: { reason: "ConnectionError", code: undefined },
  },
])("dies of $refusal without a value of the entry", ({ prepare, written, expected }) =>
  Effect.gen(function* () {
    const { client, log } = yield* setup();

    yield* Effect.forEach(prepare, (statement) => client.unsafe(statement));

    for (const isolated of [true, false]) {
      const { defects, reported, spans, text } = yield* report(
        log.record(new Audit.Entry(written), { isolated }).pipe(Effect.withSpan("caller")),
      );

      expect(defects).toEqual([
        new Postgres.EntryNotStored({ table: name, operation: "query", ...expected }),
      ]);
      expect(reported).toHaveLength(1);
      expect(spans).toEqual(["caller", "AuditLog.record"]);
      expect(text).toContain("EntryNotStored");
      expect(text).not.toMatch(recorded);
    }
  }).pipe(Effect.scoped),
);

it.effect("keeps a stored entry out of the traces and the logs of the app's database", () =>
  Effect.gen(function* () {
    const { log, reader } = yield* setup();

    for (const [index, isolated] of [true, false].entries()) {
      const stored = new Audit.Entry({
        ...personal,
        id: `0190a5e2-0000-7000-8000-00000000000${index}`,
      });

      const { spans, text } = yield* report(log.record(stored, { isolated }));

      expect(spans).toEqual(["AuditLog.record"]);
      expect(text).not.toMatch(recorded);
      expect(yield* reader.entries).toContainEqual(stored);
    }
  }).pipe(Effect.scoped),
);

it.effect(
  "dies of a hook of the app that dies with the statement, without a value of the entry",
  () =>
    Effect.gen(function* () {
      const { log } = yield* setup();

      const { defects, text } = yield* report(
        log
          .record(new Audit.Entry(personal), { isolated: true })
          .pipe(
            Effect.provideService(Statement.CurrentTransformer, (statement) =>
              Effect.die(statement.compile()),
            ),
          ),
      );

      expect(defects).toEqual([expect.objectContaining({ reason: "UnknownError" })]);
      expect(text).not.toMatch(recorded);
    }).pipe(Effect.scoped),
);

it.effect("dies of a trigger that refuses an isolated entry as it commits", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();
    const [refuse = ""] = quoting("'P0001'");

    yield* client.unsafe(refuse);

    yield* client.unsafe(
      `CREATE CONSTRAINT TRIGGER intercept AFTER INSERT ON "${name}"
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION intercept()`,
    );

    const { defects, text } = yield* report(
      log.record(new Audit.Entry(personal), { isolated: true }),
    );

    expect(defects).toEqual([expect.objectContaining({ code: "P0001" })]);
    expect(text).not.toMatch(recorded);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect.each([
  { change: "drops the entry", intercept: trigger("RETURN NULL;") },
  {
    change: "stores the entry under another id",
    intercept: trigger("NEW.id = gen_random_uuid(); RETURN NEW;"),
  },
  {
    change: "deletes the entry once it is stored",
    intercept: trigger(`DELETE FROM "${name}" WHERE id = NEW.id; RETURN NULL;`, "AFTER"),
  },
])("dies when a trigger $change, and stores a retried one once", ({ intercept }) =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();
    const dropped = new Audit.Entry(personal);
    const retried = new Audit.Entry({ ...fields, id: "0190a5e2-0000-7000-8000-00000000000f" });

    yield* log.record(retried, { isolated: false });
    yield* Effect.forEach(intercept, (statement) => client.unsafe(statement));

    for (const isolated of [true, false]) {
      yield* log.record(retried, { isolated });

      const { defects, text } = yield* report(log.record(dropped, { isolated }));

      expect(defects).toEqual([new Postgres.EntryNotStored({ table: name, reason: "MissingRow" })]);
      expect(text).not.toMatch(recorded);
    }

    const known = new Set([retried.id, dropped.id]);

    expect((yield* reader.entries).filter(({ id }) => known.has(id))).toEqual([retried]);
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
