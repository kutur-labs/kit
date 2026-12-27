import type * as SqlError from "effect/sql/SqlError";

import * as Net from "node:net";
import { Duplex } from "node:stream";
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
  Context,
  DateTime,
  Deferred,
  Duration,
  Effect,
  ErrorReporter,
  Exit,
  Fiber,
  FiberSet,
  Latch,
  Layer,
  Logger,
  Option,
  Predicate,
  Queue,
  Redacted,
  Ref,
  References,
  Schedule,
  Schema,
  Scope,
  Tracer,
} from "effect";
import { SecureRandom } from "effect/crypto";
import * as Reactivity from "effect/reactivity/Reactivity";
import * as SqlClient from "effect/sql/SqlClient";
import * as Statement from "effect/sql/Statement";
import { TestClock } from "effect/testing";
import { expect } from "vitest";

import * as Audit from "../../src/Audit.ts";
import * as AuditEvent from "../../src/AuditEvent.ts";
import * as Postgres from "../../src/drizzle/postgres.ts";
import { AuditLogContract, TestAuditLog } from "../../src/testing/index.ts";

const name = "audit_entries";

// Each test gets its own database, with the table apps migrate from its definition.
const setup = (
  config: PgClient.PgPoolConfig = {},
  options?: Postgres.Options,
  server: typeof postgres = postgres,
) =>
  Effect.gen(function* () {
    const made = yield* PgClient.make({ ...config, url: yield* PostgresContainer.database });

    const client = options?.isolated === "afterRollback" ? Postgres.followTransactions(made) : made;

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
  }).pipe(Effect.provide([Reactivity.layer, server]));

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

const numbered = (index: number, rest: typeof fields = fields) =>
  new Audit.Entry({
    ...rest,
    id: `0190a5e2-0000-7000-8000-${String(index).padStart(12, "0")}`,
  });

const entries = (count: number) => Array.from({ length: count }, (_, index) => numbered(index));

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

it.effect.each([0, "-1 second", Number.NaN] as const)(
  "refuses %s as the limit of an isolated entry",
  (isolatedTimeout) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(setup({}, { isolatedTimeout }));

      expect(Exit.isFailure(exit) && Cause.pretty(exit.cause)).toContain(
        "isolatedTimeout must be longer than zero",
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

const timedOut = new Postgres.EntryNotStored({ table: name, reason: "IsolatedTimeout" });

/** The last bytes of an answer after which a session is in no transaction. */
const idle = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]);

/** Connections to the server of the tests through one that sees and can hold what they send. */
const relay = Effect.gen(function* () {
  const { url } = yield* PostgresContainer.PostgresContainer;
  const { hostname, port } = new URL(Redacted.value(url));

  return (hooks: {
    /** One chunk at a time, as the next waits until this one is sent on. */
    readonly send: (chunk: Buffer, sendOn: () => void) => void;
    readonly receive?: (chunk: Buffer) => void;
    readonly close?: () => void;
  }) => {
    const socket = Net.connect({ host: hostname, port: Number(port) });

    const session = new Duplex({
      read: () => {},
      write: (chunk: Buffer, _, done) => {
        hooks.send(chunk, () => socket.write(chunk, done));
      },
      final: (done) => {
        socket.end(done);
      },
      destroy: (error, done) => {
        socket.destroy();
        done(error);
      },
    });

    socket.on("data", (chunk: Buffer) => {
      hooks.receive?.(chunk);
      session.push(chunk);
    });
    socket.on("error", (error) => session.destroy(error));
    socket.on("close", () => {
      hooks.close?.();
      session.destroy();
    });

    return session;
  };
}).pipe(Effect.provide(postgres));

/**
 * Connections as a pooler with few of its own gives them, such as PgBouncer in transaction mode.
 * Sessions always open, and one that starts a transaction gets no answer until another ends its
 * own. Nor does a request to cancel it get one, so the client waits for as long as it ever does for
 * a cancelled statement.
 */
const poolerOf = (connections: number) =>
  Effect.map(relay, (connect) => {
    const waiting = new Set<() => void>();
    let free = connections;

    const stream = () => {
      let [isOpen, isHolding] = [false, false];
      let held = () => {};

      const start = () => {
        [isHolding, free] = [true, free - 1];
        waiting.delete(start);
        held();
      };

      const end = () => {
        waiting.delete(start);

        if (!isHolding) return;

        [isHolding, free] = [false, free + 1];
        waiting.values().next().value?.();
      };

      return connect({
        send: (_, sendOn) => {
          held = sendOn;

          if (!isOpen || isHolding) held();
          else if (free > 0) start();
          else waiting.add(start);
        },
        receive: (chunk) => {
          if (chunk.subarray(-idle.length).equals(idle)) {
            isOpen = true;
            end();
          }
        },
        close: end,
      });
    };

    return { stream };
  });

/**
 * Connections that stall for good as they send a statement, as when the network drops their
 * packets. Those that send it after `restore` do not.
 */
const stallingAt = (statement: string) =>
  Effect.map(relay, (connect) => {
    let isStalling = true;
    let stalled = 0;

    const stream = () =>
      connect({
        send: (chunk, sendOn) => {
          if (isStalling && chunk.includes(statement)) stalled += 1;
          else sendOn();
        },
      });

    const restore = Effect.sync(() => {
      isStalling = false;

      return stalled;
    });

    return { stream, restore };
  });

/** Connections that keep what they send, and hold back a statement until they are told to send it. */
const holdingBack = (statement: string) =>
  Effect.map(relay, (connect) => {
    const sent: Array<string> = [];
    let held: (() => void) | undefined;

    const stream = () =>
      connect({
        send: (chunk, sendOn) => {
          sent.push(chunk.toString("latin1"));

          if (held === undefined && chunk.includes(statement)) held = sendOn;
          else sendOn();
        },
      });

    return { stream, sent, sendOn: Effect.sync(() => held?.()) };
  });

// On the live clock, as the client waits for a cancelled statement on the clock of the system.
it.live("ends the wait of transactions that hold every connection of a pooler", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(yield* poolerOf(2), {
      isolatedTimeout: "200 millis",
    });

    const refusals = [numbered(0, personal), numbered(1, personal)];
    const [allHeld, held] = [yield* Latch.make(), yield* Ref.make(0)];

    const outcomes = yield* Effect.forEach(
      refusals,
      (refusal) =>
        Effect.gen(function* () {
          yield* client.unsafe("SELECT 1");

          const count = yield* Ref.updateAndGet(held, (before) => before + 1);

          yield* count === 2 ? Latch.open(allHeld) : Effect.void;
          yield* Latch.await(allHeld);

          const { defects, spans, text } = yield* report(log.record(refusal, { isolated: true }));

          // A caller that goes on still has its transaction.
          const after = yield* client.unsafe("SELECT 1 AS one");

          return { defects, spans, after, isQuoted: recorded.test(text) };
        }).pipe(client.withTransaction),
      { concurrency: "unbounded" },
    ).pipe(Effect.timeoutOption("2 seconds"));

    const ended = {
      defects: [timedOut],
      spans: ["AuditLog.record"],
      after: [{ one: 1 }],
      isQuoted: false,
    };

    expect(outcomes).toEqual(Option.some([ended, ended]));
    expect(yield* reader.entries).toEqual([]);

    // The pool for isolated entries has its connections again.
    yield* Effect.forEach(refusals, (refusal) => log.record(refusal, { isolated: true }), {
      concurrency: "unbounded",
    });

    expect(yield* reader.entries).toEqual(refusals);
  }).pipe(Effect.scoped),
);

it.live("lets go of an interrupted caller that a pooler has no connection for", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(yield* poolerOf(1));

    const outcome = yield* client
      .unsafe("SELECT 1")
      .pipe(
        Effect.andThen(log.record(entry, { isolated: true })),
        Effect.timeoutOption("200 millis"),
        client.withTransaction,
        Effect.timeoutOption("2 seconds"),
      );

    expect(outcome).toEqual(Option.some(Option.none()));

    yield* log.record(entry, { isolated: true });

    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// On the live clock, as the entries wait in PostgreSQL.
it.live("limits a write that has begun, if it is of an isolated entry", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(
      {},
      { isolatedConnections: 1, isolatedTimeout: "200 millis" },
    );

    const [isolated, joined] = [numbered(0, personal), numbered(1, personal)];
    const locked = yield* Latch.make();

    const holder = yield* client
      .unsafe(`LOCK TABLE "${name}" IN EXCLUSIVE MODE`)
      .pipe(
        Effect.andThen(Latch.open(locked)),
        Effect.andThen(Effect.sleep("600 millis")),
        client.withTransaction,
        Effect.forkScoped,
      );

    yield* Latch.await(locked);

    const { defects, text } = yield* Effect.all(
      [report(log.record(isolated, { isolated: true })), log.record(joined, { isolated: false })],
      { concurrency: "unbounded" },
    ).pipe(Effect.map(([reported]) => reported));

    yield* Fiber.join(holder);

    expect(defects).toEqual([timedOut]);
    expect(text).not.toMatch(recorded);
    expect(yield* reader.entries).toEqual([joined]);

    yield* log.record(isolated, { isolated: true });

    expect(yield* reader.entries).toEqual([isolated, joined]);
  }).pipe(Effect.scoped),
);

// On the live clock, as the client waits for a cancelled statement on the clock of the system.
it.live.each([
  { stalled: "COMMIT", cause: "of an entry", reason: "timely", stalls: 2 },
  { stalled: "ROLLBACK", cause: "of an entry that PostgreSQL refused", reason: "bad", stalls: 2 },
  // Its connection closes instead.
  { stalled: "ROLLBACK", cause: "of an entry that took too long", reason: "slow", stalls: 0 },
])(
  "gives up a connection that stalls at the $stalled $cause",
  ({ stalled, reason, stalls }) =>
    Effect.gen(function* () {
      const { restore, stream } = yield* stallingAt(stalled);

      const options = { isolatedConnections: 1, isolatedTimeout: "1 second" } as const;
      const { client, database, log, reader, table } = yield* setup({ stream }, options);

      yield* Effect.forEach(
        trigger(`
          IF NEW.reason = 'bad' THEN RAISE EXCEPTION 'bad'; END IF;
          IF NEW.reason = 'slow' THEN PERFORM pg_sleep(60); END IF;
          RETURN NEW;
        `),
        (statement) => client.unsafe(statement),
      );

      const closing = yield* Scope.make();
      const closed = yield* Postgres.make(database, table, options).pipe(Scope.provide(closing));

      const stalling = { ...fields, reason };

      const reports = yield* Effect.forEach(
        [log, closed],
        (one, index) => report(one.record(numbered(index, stalling), { isolated: true })),
        { concurrency: "unbounded" },
      );

      expect(reports.map(({ defects }) => defects)).toEqual([[timedOut], [timedOut]]);
      expect(yield* restore).toBe(stalls);

      const next = numbered(2);

      const ended = yield* Effect.all(
        [
          // Each try waits for the only connection until its own limit.
          log
            .record(next, { isolated: true })
            .pipe(Effect.exit, Effect.repeat({ until: Exit.isSuccess })),
          Scope.close(closing, Exit.void),
        ],
        { concurrency: "unbounded", discard: true },
      ).pipe(Effect.timeoutOption("8 seconds"));

      expect(ended).toEqual(Option.some(undefined));
      expect(yield* reader.entries).toEqual([next]);
    }).pipe(Effect.scoped),
  20_000,
);

it.effect("limits an isolated entry to 10 seconds unless told otherwise", () =>
  Effect.gen(function* () {
    const { client, log } = yield* setup();
    const [first, second] = [numbered(0), numbered(1)];

    // Opens the connection, which has a limit of its own.
    yield* log.record(first, { isolated: true });

    yield* client.withTransaction(
      Effect.gen(function* () {
        yield* client.unsafe(`LOCK TABLE "${name}" IN EXCLUSIVE MODE`);

        const write = yield* report(log.record(second, { isolated: true })).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* TestClock.adjust("9999 millis");
        expect(write.pollUnsafe()).toBeUndefined();

        yield* TestClock.adjust("1 millis");
        expect((yield* Fiber.join(write)).defects).toEqual([timedOut]);
      }),
    );
  }).pipe(Effect.scoped),
);

it.effect("waits for an isolated entry without a limit if told so", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({}, { isolatedTimeout: "Infinity" });
    const [first, second] = [numbered(0), numbered(1)];

    // Opens the connection, which has a limit of its own.
    yield* log.record(first, { isolated: true });

    const write = yield* client.withTransaction(
      Effect.gen(function* () {
        yield* client.unsafe(`LOCK TABLE "${name}" IN EXCLUSIVE MODE`);

        const waiting = yield* log
          .record(second, { isolated: true })
          .pipe(Effect.forkScoped({ startImmediately: true }));

        yield* TestClock.adjust("1 hour");
        expect(waiting.pollUnsafe()).toBeUndefined();

        return waiting;
      }),
    );

    yield* Fiber.join(write);

    expect(yield* reader.entries).toEqual([first, second]);
  }).pipe(Effect.scoped),
);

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
] as const)("dies of $refusal without a value of the entry", ({ prepare, written, expected }) =>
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

it.effect("gives no statement with an entry to the transformer of the app", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();
    const seen: Array<string> = [];

    const transformed = Effect.provideService(Statement.CurrentTransformer, (statement) => {
      const [text] = statement.compile();

      seen.push(text);

      return Effect.succeed(statement);
    });

    for (const [index, isolated] of [true, false].entries())
      yield* log
        .record(
          new Audit.Entry({ ...personal, id: `0190a5e2-0000-7000-8000-00000000000${index}` }),
          { isolated },
        )
        .pipe(transformed);

    expect(yield* reader.entries).toHaveLength(2);

    yield* client.unsafe("SELECT 1").pipe(transformed);

    expect(seen).toEqual(["SELECT 1"]);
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

const deferred = (body: string) => [
  `CREATE FUNCTION intercept() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ${body} END $$`,
  `CREATE CONSTRAINT TRIGGER "Late one" AFTER INSERT ON "${name}"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION intercept()`,
];

const change = (assignments: string) => `UPDATE "${name}" SET ${assignments} WHERE id = NEW.id;`;

const remove = `DELETE FROM "${name}" WHERE id = NEW.id;`;

// Every write of a record, with what the table has afterwards. In a transaction that goes on
// after the defect, what the trigger made of the entry would be committed with it.
const ways = (prepared: Effect.Success<ReturnType<typeof setup>>) => ({
  isolated: (one: Audit.Entry) => prepared.log.record(one, { isolated: true }),
  "in a transaction": (one: Audit.Entry) =>
    prepared.log
      .record(one, { isolated: false })
      .pipe(Effect.exit, prepared.client.withTransaction, Effect.orDie, Effect.flatten),
  "outside a transaction": (one: Audit.Entry) => prepared.log.record(one, { isolated: false }),
});

it.effect.each([
  { altered: "drops", intercept: trigger("RETURN NULL;"), reason: "MissingRow" },
  {
    altered: "deletes",
    intercept: trigger(`${remove} RETURN NULL;`, "AFTER"),
    reason: "MissingRow",
  },
  {
    altered: "deletes at the commit",
    intercept: deferred(`${remove} RETURN NULL;`),
    reason: "MissingRow",
  },
  {
    altered: "changes the id of",
    intercept: trigger("NEW.id = gen_random_uuid(); RETURN NEW;"),
    reason: "DifferentRow",
  },
  {
    altered: "changes the id, once stored, of",
    intercept: trigger(`${change("id = gen_random_uuid()")} RETURN NULL;`, "AFTER"),
    reason: "MissingRow",
  },
  {
    altered: "changes, once stored,",
    intercept: trigger(`${change("outcome = 'refused'")} RETURN NULL;`, "AFTER"),
    reason: "DifferentRow",
  },
  {
    altered: "changes at the commit",
    intercept: deferred(`${change("outcome = 'refused'")} RETURN NULL;`),
    reason: "DifferentRow",
  },
] as const)(
  "dies when a trigger $altered an entry, and stores nothing of it",
  ({ intercept, reason }) =>
    Effect.gen(function* () {
      const prepared = yield* setup();
      const { client, reader } = prepared;

      yield* Effect.forEach(intercept, (statement) => client.unsafe(statement));

      for (const [way, write] of Object.entries(ways(prepared))) {
        const { defects, text } = yield* report(write(new Audit.Entry(personal)));

        expect(defects, way).toEqual([new Postgres.EntryNotStored({ table: name, reason })]);
        expect(text, way).not.toMatch(recorded);
        expect(yield* reader.entries, way).toEqual([]);
      }
    }).pipe(Effect.scoped),
);

it.effect.each([
  { column: "action", changed: "'invoice.refused'", written: personal },
  { column: "action", changed: "upper(NEW.action)", written: personal },
  { column: "outcome", changed: "'refused'", written: personal },
  { column: "reason", changed: "'another'", written: personal },
  { column: "reason", changed: "NULL", written: personal },
  { column: "reason", changed: "''", written: fields },
  { column: "target", changed: `'{"email": "ada@example.com"}'`, written: personal },
  { column: "target", changed: `NEW.target || '{"extra": 1}'`, written: personal },
  { column: "target", changed: "NULL", written: personal },
  { column: "target", changed: "'null'", written: fields },
  { column: "target", changed: "NULL", written: { ...fields, target: null } },
  // JavaScript parses each of these as the number that the entry has.
  {
    column: "target",
    changed: `'{"amount": 1.00000000000000000001}'`,
    written: { ...fields, target: { amount: 1 } },
  },
  {
    column: "details",
    changed: `'[9007199254740993]'`,
    written: { ...fields, details: [2 ** 53] },
  },
  { column: "details", changed: "'null'", written: personal },
  { column: "details", changed: "'null'", written: fields },
  { column: "details", changed: "NULL", written: { ...fields, details: null } },
  { column: "actor_id", changed: "'ada'", written: personal },
  // One column of an actor makes no actor.
  { column: "actor_id", changed: "'ada'", written: fields },
  { column: "actor_kind", changed: "NULL", written: personal },
  { column: "actor_on_behalf_of", changed: "NULL", written: personal },
  { column: "at", changed: "NEW.at + interval '1 millisecond'", written: personal },
  { column: "at", changed: "'infinity'", written: personal },
  { column: "trace_id", changed: "NULL", written: personal },
  { column: "span_id", changed: "'00f067aa0ba902b8'", written: personal },
])("dies when a trigger stores $changed as the $column", ({ column, changed, written }) =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const { client, reader } = prepared;

    yield* Effect.forEach(trigger(`NEW.${column} = ${changed}; RETURN NEW;`), (statement) =>
      client.unsafe(statement),
    );

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects, text } = yield* report(write(new Audit.Entry(written)));

      expect(defects, way).toEqual([
        new Postgres.EntryNotStored({ table: name, reason: "DifferentRow" }),
      ]);
      expect(text, way).not.toMatch(recorded);
      expect(yield* reader.entries, way).toEqual([]);
    }
  }).pipe(Effect.scoped),
);

it.effect.each([
  { difference: "action", second: { ...personal, action: "invoice.refused" } },
  { difference: "time", second: { ...personal, at: DateTime.makeUnsafe("2026-01-01T00:00:01Z") } },
  { difference: "target", second: { ...personal, target: { email: "ada@example.com" } } },
  { difference: "actor", second: { ...personal, actor: { id: "GRACE", kind: "patient" } } },
  { difference: "lack of most fields", second: fields },
])("dies of an entry that differs from the stored one of its id in $difference", ({ second }) =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const { log, reader } = prepared;
    const first = new Audit.Entry(personal);

    yield* log.record(first, { isolated: true });

    for (const [way, write] of Object.entries(ways(prepared))) {
      yield* write(first);

      const { defects } = yield* report(write(new Audit.Entry(second)));

      expect(defects, way).toEqual([
        new Postgres.EntryNotStored({ table: name, reason: "DifferentRow" }),
      ]);
      expect(yield* reader.entries, way).toEqual([first]);
    }
  }).pipe(Effect.scoped),
);

it.effect.each([
  { altered: "drops", intercept: trigger("RETURN NULL;"), passes: true },
  { altered: "changes", intercept: trigger("NEW.outcome = 'refused'; RETURN NEW;"), passes: true },
  // Such an insert has no conflict, so it would leave a second row.
  {
    altered: "changes the id of",
    intercept: trigger("NEW.id = gen_random_uuid(); RETURN NEW;"),
    passes: false,
  },
])("keeps a retried entry once when a trigger $altered it", ({ intercept, passes }) =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const { client, log, reader } = prepared;
    const stored = new Audit.Entry(personal);

    yield* log.record(stored, { isolated: true });
    yield* Effect.forEach(intercept, (statement) => client.unsafe(statement));

    for (const [way, write] of Object.entries(ways(prepared))) {
      const exit = yield* Effect.exit(write(stored));

      expect(Exit.isSuccess(exit), way).toBe(passes);
      expect(yield* reader.entries, way).toEqual([stored]);
    }
  }).pipe(Effect.scoped),
);

it.effect("dies when the retried entry was changed by less than JavaScript's numbers show", () =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const { client, log } = prepared;
    const stored = new Audit.Entry({ ...fields, details: { amount: 1 } });

    yield* log.record(stored, { isolated: true });
    yield* client.unsafe(`UPDATE "${name}" SET details = '{"amount": 1.00000000000000000001}'`);

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects } = yield* report(write(stored));

      expect(defects, way).toEqual([
        new Postgres.EntryNotStored({ table: name, reason: "DifferentRow" }),
      ]);
    }
  }).pipe(Effect.scoped),
);

// Each of these holds rows, or runs triggers, that the adapter's checks of one table do not cover.
it.effect.each([
  {
    kind: "has a child table",
    prepare: [
      `CREATE TABLE recent () INHERITS ("${name}")`,
      ...trigger("INSERT INTO recent VALUES (NEW.*); RETURN NULL;"),
    ],
  },
  {
    kind: "is partitioned",
    prepare: [
      `ALTER TABLE "${name}" RENAME TO former`,
      `CREATE TABLE "${name}" (LIKE former, PRIMARY KEY (id)) PARTITION BY HASH (id)`,
      `CREATE TABLE only_part PARTITION OF "${name}" FOR VALUES WITH (MODULUS 1, REMAINDER 0)`,
    ],
  },
  {
    kind: "is a view",
    prepare: [
      `ALTER TABLE "${name}" RENAME TO former`,
      `CREATE VIEW "${name}" AS SELECT * FROM former`,
    ],
  },
])("refuses to write when the entries table $kind", ({ prepare }) =>
  Effect.gen(function* () {
    const prepared = yield* setup();

    yield* Effect.forEach(prepare, (statement) => prepared.client.unsafe(statement));

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects } = yield* report(write(entry));

      expect(defects, way).toEqual([
        new Postgres.EntryNotStored({ table: name, reason: "UnsupportedTable" }),
      ]);
      expect(yield* prepared.reader.entries, way).toEqual([]);
    }
  }).pipe(Effect.scoped),
);

// PostgreSQL refuses the statement, so the adapter never sees what the catalog says of the view.
it.effect("stores nothing in a view that PostgreSQL cannot insert into", () =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const first = new Audit.Entry(personal);
    const second = new Audit.Entry({ ...personal, id: "0190a5e2-0000-7000-8000-000000000002" });

    yield* prepared.log.record(first, { isolated: true });
    yield* prepared.client.unsafe(`ALTER TABLE "${name}" RENAME TO former`);
    yield* prepared.client.unsafe(
      `CREATE VIEW "${name}" AS SELECT * FROM former UNION SELECT * FROM former`,
    );

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects, text } = yield* report(write(second));

      expect(defects, way).toEqual([
        new Postgres.EntryNotStored({
          table: name,
          reason: "UnknownError",
          operation: "query",
          code: "55000",
        }),
      ]);
      expect(text, way).not.toMatch(recorded);
      expect(yield* prepared.reader.entries, way).toEqual([first]);
    }
  }).pipe(Effect.scoped),
);

// PostgreSQL itself refuses the insert, which has `ON CONFLICT`, for a table with either rule.
it.effect.each(["UPDATE", "INSERT"])("stores nothing in a table with a rule on %s", (event) =>
  Effect.gen(function* () {
    const prepared = yield* setup();

    yield* prepared.client.unsafe(`CREATE RULE own AS ON ${event} TO "${name}" DO INSTEAD NOTHING`);

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects } = yield* report(write(entry));

      expect(defects, way).toEqual([expect.objectContaining({ code: "0A000" })]);
      expect(yield* prepared.reader.entries, way).toEqual([]);
    }
  }).pipe(Effect.scoped),
);

it.effect("refuses to write to a temporary table that hides the entries table", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    const { defects } = yield* report(
      client
        .unsafe(`CREATE TEMPORARY TABLE "${name}" (LIKE public."${name}" INCLUDING ALL)`)
        .pipe(Effect.andThen(log.record(entry, { isolated: false })), client.withTransaction),
    );

    expect(defects).toEqual([
      new Postgres.EntryNotStored({ table: name, reason: "UnsupportedTable" }),
    ]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

// Effect encodes values that JSON lacks in its own way, which must not count as a changed entry.
it.effect("stores the details of an event with absent and unusual values", () =>
  Effect.gen(function* () {
    const { layer, reader } = yield* setup();

    const event = AuditEvent.make("invoice.approved", {
      details: Schema.Struct({
        note: Schema.optional(Schema.String),
        paid: Schema.BigInt,
        labels: Schema.Record(Schema.String, Schema.Json),
      }),
    });

    // SAFETY: JSON.parse makes `__proto__` a member of its own, as a request body can have.
    const labels = JSON.parse('{ "__proto__": { "a": 1 }, "toString": 2 }') as Schema.JsonObject;

    yield* event
      .log({ details: { note: undefined, paid: 5n, labels } })
      .pipe(Effect.provide(layer));

    expect((yield* reader.entries).map(({ details }) => details)).toEqual([
      { note: null, paid: "5", labels },
    ]);
  }).pipe(Effect.scoped),
);

// JSON to the schema of an entry, which reads its members, and not to `JSON.stringify`.
const shortened = { paid: true };

Object.setPrototypeOf(shortened, { __proto__: null, toJSON: () => ({}) });

it.effect.each([
  {
    lost: "a character the client replaces",
    written: { ...personal, reason: "asked \ud800" },
    reason: "DifferentRow",
  },
  {
    lost: "a member that JSON.stringify leaves out",
    written: { ...personal, details: shortened },
    reason: "DifferentRow",
  },
  {
    lost: "the case of an id",
    written: { ...personal, id: "0190A5E2-0000-7000-8000-00000000000A" },
    reason: "DifferentRow",
  },
] as const)("dies of an entry of which PostgreSQL would lose $lost", ({ written, reason }) =>
  Effect.gen(function* () {
    const prepared = yield* setup();

    for (const [way, write] of Object.entries(ways(prepared))) {
      const { defects } = yield* report(write(new Audit.Entry(written)));

      expect(defects, way).toEqual([new Postgres.EntryNotStored({ table: name, reason })]);
      expect(yield* prepared.reader.entries, way).toEqual([]);
    }
  }).pipe(Effect.scoped),
);

it.effect("stores entries whose text and JSON PostgreSQL writes in another way", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ transformResultNames: (key) => `${key}_` });

    // Neither may change how the adapter reads an entry back.
    yield* client.unsafe(
      `ALTER DATABASE "${
        (yield* client.unsafe<{ readonly name_: string }>("SELECT current_database() AS name"))[0]
          ?.name_
      }" SET timezone TO 'Asia/Kathmandu'`,
    );

    const written = [
      {
        ...fields,
        reason: "",
        target: {
          b: [1e21, 1e-7, 0.1 + 0.2, 5e-324, Number.MAX_VALUE],
          a: { "": null, "\u2028": '"\\/\n', é: "e\u0301 📄" },
        },
        details: [],
        at: DateTime.makeUnsafe("0044-03-15T12:34:56.789Z"),
      },
      {
        ...fields,
        target: "null",
        details: false,
        at: DateTime.makeUnsafe("1969-12-31T23:59:59.999Z"),
      },
      { ...fields, target: 0, details: "", at: DateTime.makeUnsafe("+012026-01-01T00:00:00.001Z") },
    ].map(
      (one, index) =>
        new Audit.Entry({ ...one, id: `0190a5e2-0000-7000-8000-00000000000${index}` }),
    );

    yield* Effect.forEach(written, (one, index) => log.record(one, { isolated: index % 2 === 0 }));

    expect(yield* reader.entries).toEqual(written);

    const last = "0190a5e2-0000-7000-8000-000000000009";

    // JSON has one zero.
    yield* log.record(new Audit.Entry({ ...fields, id: last, target: -0 }), { isolated: true });

    expect((yield* reader.entries).find(({ id }) => id === last)?.target).toBe(0);
  }).pipe(Effect.scoped),
);

it.effect("dies when deferred triggers delete an entry of its own transaction in turns", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    yield* Effect.forEach(
      [
        `CREATE TABLE outbox (entry uuid)`,
        ...deferred(`INSERT INTO outbox VALUES (NEW.id); RETURN NULL;`),
        `CREATE FUNCTION send() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          DELETE FROM "${name}" WHERE id = NEW.entry; RETURN NULL;
        END $$`,
        `CREATE CONSTRAINT TRIGGER send AFTER INSERT ON outbox
          DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION send()`,
      ],
      (statement) => client.unsafe(statement),
    );

    for (const isolated of [true, false]) {
      const { defects } = yield* report(log.record(entry, { isolated }));

      expect(defects).toEqual([new Postgres.EntryNotStored({ table: name, reason: "MissingRow" })]);
      expect(yield* reader.entries).toEqual([]);
    }
  }).pipe(Effect.scoped),
);

// The insert returns no row in either case, though what it queued would run as the caller commits.
const queued = (body: string) => [
  {
    queued: "by the retry of a stored entry",
    isStored: true,
    intercept: [
      `CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
        ${change("outcome = outcome")} RETURN NEW;
      END $$`,
      `CREATE TRIGGER touch BEFORE INSERT ON "${name}" FOR EACH ROW EXECUTE FUNCTION touch()`,
      `CREATE FUNCTION intercept() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ${body} END $$`,
      `CREATE CONSTRAINT TRIGGER intercept AFTER UPDATE ON "${name}"
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION intercept()`,
    ],
  },
  {
    queued: "by a trigger that inserts the entry itself",
    isStored: false,
    intercept: [
      ...deferred(body),
      `CREATE FUNCTION again() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
        IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
        INSERT INTO "${name}" VALUES (NEW.*); RETURN NULL;
      END $$`,
      `CREATE TRIGGER again BEFORE INSERT ON "${name}" FOR EACH ROW EXECUTE FUNCTION again()`,
    ],
  },
];

it.effect.each([
  ...queued(`${remove} RETURN NULL;`).map((one) => ({
    ...one,
    does: "deletes the entry",
    expected: { reason: "MissingRow" } as const,
  })),
  ...queued(`RAISE EXCEPTION 'error for %', NEW.reason;`).map((one) => ({
    ...one,
    does: "quotes the entry",
    expected: { reason: "UnknownError", operation: "query", code: "P0001" } as const,
  })),
])(
  "runs a deferred trigger queued $queued that $does, before it returns",
  ({ intercept, isStored, expected }) =>
    Effect.gen(function* () {
      const prepared = yield* setup();
      const { client, log, reader } = prepared;
      const one = new Audit.Entry(personal);

      yield* isStored ? log.record(one, { isolated: true }) : Effect.void;
      yield* Effect.forEach(intercept, (statement) => client.unsafe(statement));

      for (const [way, write] of Object.entries(ways(prepared))) {
        const { defects, text } = yield* report(write(one));

        expect(defects, way).toEqual([new Postgres.EntryNotStored({ table: name, ...expected })]);
        expect(text, way).not.toMatch(recorded);
        expect(yield* reader.entries, way).toEqual(isStored ? [one] : []);
      }
    }).pipe(Effect.scoped),
);

it.effect("runs only its own deferred constraints before the commit of the caller", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    yield* Effect.forEach(
      [
        `CREATE TABLE tenants (id text PRIMARY KEY)`,
        `CREATE TABLE invoices (tenant text REFERENCES tenants DEFERRABLE INITIALLY DEFERRED)`,
        `ALTER TABLE "${name}" ADD CONSTRAINT actor_fk
          FOREIGN KEY (actor_id) REFERENCES tenants DEFERRABLE INITIALLY DEFERRED`,
        // Neither is one that forcing the constraint of the entries table would run.
        `CREATE TABLE payments (tenant text CONSTRAINT actor_fk REFERENCES tenants)`,
        `CREATE SCHEMA archive`,
        `CREATE TABLE archive.invoices (
          tenant text CONSTRAINT actor_fk REFERENCES tenants DEFERRABLE INITIALLY DEFERRED
        )`,
      ],
      (statement) => client.unsafe(statement),
    );

    yield* client.withTransaction(
      Effect.gen(function* () {
        // The caller stores the tenant later, as its deferred constraint allows.
        yield* client.unsafe(`INSERT INTO invoices VALUES ('acme')`);
        yield* client.unsafe(`INSERT INTO archive.invoices VALUES ('acme')`);
        yield* log.record(entry, { isolated: false });
        yield* client.unsafe(`INSERT INTO tenants VALUES ('acme')`);
      }),
    );

    expect(yield* reader.entries).toEqual([entry]);

    const orphan = new Audit.Entry({ ...personal, id: "0190a5e2-0000-7000-8000-000000000002" });

    const { defects } = yield* report(
      log.record(orphan, { isolated: false }).pipe(client.withTransaction),
    );

    expect(defects).toEqual([expect.objectContaining({ code: "23503" })]);
  }).pipe(Effect.scoped),
);

// PostgreSQL forces constraints by name, so it would run the other table's too.
it.effect("refuses to write when another table has a deferrable constraint of the same name", () =>
  Effect.gen(function* () {
    const prepared = yield* setup();
    const { client, log, reader } = prepared;

    yield* Effect.forEach(
      [
        `CREATE TABLE tenants (id text PRIMARY KEY)`,
        `CREATE TABLE orders (
          tenant text CONSTRAINT tenant_fk REFERENCES tenants DEFERRABLE INITIALLY DEFERRED
        )`,
        `ALTER TABLE "${name}" ADD CONSTRAINT tenant_fk
          FOREIGN KEY (actor_id) REFERENCES tenants DEFERRABLE INITIALLY DEFERRED`,
      ],
      (statement) => client.unsafe(statement),
    );

    const shared = new Postgres.EntryNotStored({ table: name, reason: "SharedConstraint" });

    for (const [way, write] of Object.entries(ways(prepared)))
      expect((yield* report(write(entry))).defects, way).toEqual([shared]);

    // It is refused before anything of the caller's is checked early.
    yield* client.withTransaction(
      Effect.gen(function* () {
        yield* client.unsafe(`INSERT INTO orders VALUES ('acme')`);

        const { defects } = yield* report(log.record(entry, { isolated: false }));

        expect(defects).toEqual([shared]);

        yield* client.unsafe(`INSERT INTO tenants VALUES ('acme')`);
      }),
    );

    expect(yield* reader.entries).toEqual([]);
    expect(yield* client.unsafe(`SELECT tenant FROM orders`)).toEqual([{ tenant: "acme" }]);
  }).pipe(Effect.scoped),
);

it.effect("writes isolated entries of a caller whose own transaction cannot write", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup();

    yield* log
      .record(entry, { isolated: true })
      .pipe(
        client.withTransaction,
        Effect.provideService(SqlClient.BeginTransaction, "BEGIN READ ONLY"),
      );

    expect(yield* reader.entries).toEqual([entry]);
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

const afterRollback = { isolated: "afterRollback" } as const;

// Refuses entries but in a transaction that says so, such as one whose connection is lost later.
const refusingOutside = trigger(`
  IF current_setting('app.inside', true) = 'yes' THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'refused' USING ERRCODE = '23514';
`);

const refusedWith = (code: string, reason: Postgres.Reason) =>
  new Postgres.EntryNotStored({ table: name, reason, operation: "query", code });

/** What the app changes in a transaction that logs. */
const invoices = `CREATE TABLE "invoices" ("id" int)`;

const approve = (client: PgClient.PgClient, id: number) =>
  client.unsafe(`INSERT INTO "invoices" VALUES (${id})`);

const approved = (client: PgClient.PgClient) => client.unsafe(`SELECT "id" FROM "invoices"`);

const refusal = Audit.AuditLog.use((log) => log.record(entry, { isolated: true })).pipe(
  Effect.andThen(Effect.fail(new Rollback())),
);

for (const { name, run } of AuditLogContract.cases)
  it.effect(`PostgreSQL after a rollback ${name}`, () =>
    Effect.gen(function* () {
      const { layer, reader } = yield* setup({}, afterRollback);

      yield* run.pipe(
        Effect.provide(Layer.merge(layer, Layer.succeed(TestAuditLog.TestAuditLog, reader))),
      );
    }).pipe(Effect.scoped),
  );

// A layer that ends before the transaction does has nothing to do with how that is recorded.
for (const { place, run } of [
  {
    place: "around the transaction",
    run: ({ client, layer }) => refusal.pipe(client.withTransaction, Effect.provide(layer)),
  },
  {
    place: "in the transaction",
    run: ({ client, layer }) => refusal.pipe(Effect.provide(layer), client.withTransaction),
  },
  {
    place: "in a savepoint of the transaction",
    run: ({ client, layer }) =>
      refusal.pipe(Effect.provide(layer), client.withTransaction, client.withTransaction),
  },
  {
    place: "in a scope of its own in the transaction",
    run: ({ client, database, table }) =>
      refusal.pipe(
        Effect.provideServiceEffect(Audit.AuditLog, Postgres.make(database, table, afterRollback)),
        Effect.scoped,
        client.withTransaction,
      ),
  },
] satisfies ReadonlyArray<{
  readonly place: string;
  readonly run: (
    prepared: Effect.Success<ReturnType<typeof setup>>,
  ) => Effect.Effect<never, Rollback | SqlError.SqlError>;
}>)
  it.effect(`records an isolated entry after a rollback with a log that is made ${place}`, () =>
    Effect.gen(function* () {
      const prepared = yield* setup({ maxConnections: 1 }, afterRollback);

      expect(yield* Effect.exit(run(prepared))).toEqual(Exit.fail(new Rollback()));
      expect(yield* prepared.reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

// On the live clock, so a wait for a connection ends in a failure and not in the test's timeout.
it.live(
  "records refusals after a rollback where a pooler has only the connections of callers",
  () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup(yield* poolerOf(2), afterRollback);
      const [allHeld, held] = [yield* Latch.make(), yield* Ref.make(0)];

      const outcomes = yield* Effect.forEach(
        entries(5),
        (refusal) =>
          Effect.gen(function* () {
            const count = yield* Ref.updateAndGet(held, (before) => before + 1);

            yield* count === 2 ? Latch.open(allHeld) : Effect.void;
            yield* Latch.await(allHeld);
            yield* log.record(refusal, { isolated: true });

            return yield* Effect.fail(new Rollback());
          }).pipe(client.withTransaction, Effect.flip),
        { concurrency: "unbounded" },
      ).pipe(Effect.timeoutOption("5 seconds"));

      expect(outcomes).toEqual(Option.some(Array.from({ length: 5 }, () => new Rollback())));
      expect(yield* reader.entries).toEqual(entries(5));
    }).pipe(Effect.scoped),
);

it.effect("commits an isolated entry with a transaction, without a connection of its own", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 2 }, afterRollback);
    const isStored = Effect.map(reader.entries, (stored) => stored.length === 1);

    const seen = yield* client.withTransaction(
      Effect.gen(function* () {
        yield* log.record(entry, { isolated: true });

        const outside = yield* isStored.pipe(
          Effect.updateContext((context: Context.Context<never>) =>
            Context.omit(client.transactionService)(context),
          ),
        );

        return { inside: yield* isStored, outside };
      }),
    );

    expect(seen).toEqual({ inside: true, outside: false });
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.effect("writes an entry again only after a rollback, and also where another one failed", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [first, second] = [numbered(0), numbered(1)];
    const refused = numbered(0, { ...fields, outcome: "refused" });

    const writes = <E>(transaction: Effect.Effect<void, E>) =>
      Effect.map(
        report(Effect.exit(transaction)),
        ({ spans }) => spans.filter((span) => span === "AuditLog.record").length,
      );

    const committed = log
      .record(first, { isolated: true })
      .pipe(client.withTransaction, client.withTransaction);

    expect(yield* writes(committed)).toBe(1);

    const undone = log
      .record(second, { isolated: true })
      .pipe(
        Effect.andThen(Effect.exit(log.record(refused, { isolated: true }))),
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
      );

    // Two in the transaction, and the one that was written after it.
    expect(yield* writes(undone)).toBe(3);
    expect(yield* reader.entries).toEqual([first, second]);
  }).pipe(Effect.scoped),
);

it.effect("moves an isolated entry of a savepoint that is undone to what is around it", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [first, second] = [numbered(0), numbered(1)];

    const refuse = (refusal: Audit.Entry) =>
      log
        .record(refusal, { isolated: true })
        .pipe(Effect.andThen(Effect.fail(new Rollback())), client.withTransaction, Effect.flip);

    const seen = yield* client.withTransaction(Effect.andThen(refuse(first), reader.entries));

    expect(seen).toEqual([first]);
    expect(yield* reader.entries).toEqual([first]);

    // A savepoint that ends well can still be undone by the transaction around it.
    yield* refuse(second).pipe(
      client.withTransaction,
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
      Effect.flip,
    );

    expect(yield* reader.entries).toEqual([first, second]);
  }).pipe(Effect.scoped),
);

it.effect("records an isolated entry after a transaction that failed before it", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    const refused = yield* client
      .unsafe("SELECT 1 / 0")
      .pipe(
        Effect.ignore,
        Effect.andThen(log.record(entry, { isolated: true })),
        client.withTransaction,
        Effect.flip,
      );

    // PostgreSQL rolls back what was to be committed.
    expect(refused.reason.operation).toBe("commit");
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.live("commits no notification of a read-only transaction that cannot have the entry", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({}, afterRollback);
    const notified = yield* client.listen("sent");

    const notifying = (after: Effect.Effect<void>) =>
      client
        .unsafe("NOTIFY sent, 'a'")
        .pipe(
          Effect.andThen(after),
          client.withTransaction,
          Effect.provideService(SqlClient.BeginTransaction, "BEGIN READ ONLY"),
        );

    const { defects } = yield* report(notifying(log.record(entry, { isolated: true })));

    expect(defects).toEqual([refusedWith("25006", "UnknownError")]);
    expect(yield* reader.entries).toEqual([]);

    // The first one there is that of a transaction without an entry.
    yield* client.unsafe("NOTIFY sent, 'b'");
    expect(yield* Queue.take(notified)).toMatchObject({ payload: "b" });

    yield* notifying(Effect.void);
    expect(yield* Queue.take(notified)).toMatchObject({ payload: "a" });
  }).pipe(Effect.scoped),
);

for (const code of ["25006", "25P02"])
  it.effect(`commits nothing where a trigger refuses entries with ${code} as if it could not`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

      const refusing = trigger(`RAISE EXCEPTION 'refused' USING ERRCODE = '${code}';`);

      yield* Effect.forEach([...refusing, invoices], (statement) => client.unsafe(statement));

      const { defects } = yield* report(
        approve(client, 1).pipe(
          Effect.andThen(log.record(entry, { isolated: true })),
          client.withTransaction,
        ),
      );

      expect(defects).toEqual([refusedWith(code, "UnknownError")]);
      expect(yield* approved(client)).toEqual([]);
      expect(yield* reader.entries).toEqual([]);
    }).pipe(Effect.scoped),
  );

it.effect("commits nothing of a transaction that wrote and was made read-only then", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    yield* client.unsafe(invoices);

    const { defects } = yield* report(
      approve(client, 1).pipe(
        Effect.andThen(client.unsafe("SET TRANSACTION READ ONLY")),
        Effect.andThen(log.record(entry, { isolated: true })),
        client.withTransaction,
      ),
    );

    expect(defects).toEqual([refusedWith("25006", "UnknownError")]);
    expect(yield* approved(client)).toEqual([]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

// Each has no entry any more once it was logged, and goes on.
for (const { state, transaction } of [
  {
    state: "goes on from a savepoint of its own after a statement failed",
    transaction: (client: PgClient.PgClient, log: Effect.Effect<void>) =>
      Effect.ignore(client.unsafe("SELECT 1 / 0")).pipe(Effect.andThen(log)),
  },
  {
    state: "goes back to a savepoint of its own",
    transaction: (_: PgClient.PgClient, log: Effect.Effect<void>) => log,
  },
  {
    state: "goes back to a savepoint of its own with one of the client",
    transaction: (client: PgClient.PgClient, log: Effect.Effect<void>) =>
      Effect.orDie(client.withTransaction(log)),
  },
])
  it.effect(`commits an isolated entry with a transaction that ${state}, or neither`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

      yield* Effect.forEach([...refusingOutside, invoices], (statement) =>
        client.unsafe(statement),
      );

      const run = (inside: string) =>
        client
          .unsafe("SET LOCAL app.inside = 'yes'")
          .pipe(
            Effect.andThen(client.unsafe("SAVEPOINT own")),
            Effect.andThen(transaction(client, log.record(entry, { isolated: true }))),
            Effect.andThen(client.unsafe("ROLLBACK TO SAVEPOINT own")),
            Effect.andThen(client.unsafe(`SET LOCAL app.inside = '${inside}'`)),
            Effect.andThen(approve(client, 1)),
            client.withTransaction,
          );

      const { defects } = yield* report(run("no"));

      const refused = refusedWith("23514", "ConstraintError");

      // As the transaction was to commit, and again after it.
      expect(defects).toEqual([refused, refused]);
      expect(yield* approved(client)).toEqual([]);
      expect(yield* reader.entries).toEqual([]);

      yield* run("yes");

      expect(yield* approved(client)).toEqual([{ id: 1 }]);
      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

for (const { change, statement } of [
  { change: "deletes", statement: `DELETE FROM "${name}"` },
  { change: "changes", statement: `UPDATE "${name}" SET "outcome" = 'other'` },
])
  it.effect(`commits no transaction without the isolated entry that it ${change} later`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

      yield* client.unsafe(invoices);

      const { defects } = yield* report(
        log
          .record(entry, { isolated: true })
          .pipe(
            Effect.andThen(client.unsafe(statement)),
            Effect.andThen(approve(client, 1)),
            client.withTransaction,
          ),
      );

      const isChanged = change === "changes";

      expect(defects).toEqual(
        isChanged ? [new Postgres.EntryNotStored({ table: name, reason: "DifferentRow" })] : [],
      );
      expect(yield* approved(client)).toEqual(isChanged ? [] : [{ id: 1 }]);
      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

// As one that keeps the last entry of a kind alone.
it.effect("commits nothing where to write an entry again removes one that was there", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [first, second] = [numbered(0), numbered(1)];

    const deduplicating = trigger(
      `DELETE FROM "${name}" WHERE id <> NEW.id AND action = NEW.action; RETURN NULL;`,
      "AFTER",
    );

    yield* Effect.forEach([...deduplicating, invoices], (statement) => client.unsafe(statement));

    const { defects } = yield* report(
      log
        .record(first, { isolated: true })
        .pipe(
          Effect.andThen(log.record(second, { isolated: true })),
          Effect.andThen(approve(client, 1)),
          client.withTransaction,
        ),
    );

    expect(defects).toEqual([new Postgres.EntryNotStored({ table: name, reason: "MissingRow" })]);
    expect(yield* approved(client)).toEqual([]);
    // Each was committed by itself after that, and the trigger is no part of the promise then.
    expect(yield* reader.entries).toEqual([second]);
  }).pipe(Effect.scoped),
);

it.effect("commits nothing where one log undoes the entry of another as it writes again", () =>
  Effect.gen(function* () {
    const { client, database, log, table } = yield* setup({ maxConnections: 1 }, afterRollback);
    const other = yield* Postgres.make(database, table, afterRollback);
    const [first, second] = [numbered(0), numbered(1, { ...fields, action: "invoice.refused" })];

    yield* Effect.forEach(
      [
        invoices,
        ...trigger(
          `IF NEW.action = 'invoice.refused' AND current_setting('app.again', true) = 'yes' THEN
             DELETE FROM "${name}" WHERE id <> NEW.id;
           END IF;
           RETURN NULL;`,
          "AFTER",
        ),
      ],
      (statement) => client.unsafe(statement),
    );

    const { defects } = yield* report(
      log
        .record(first, { isolated: true })
        .pipe(
          Effect.andThen(other.record(second, { isolated: true })),
          Effect.andThen(client.unsafe(`DELETE FROM "${name}" WHERE id = '${second.id}'`)),
          Effect.andThen(client.unsafe("SET LOCAL app.again = 'yes'")),
          Effect.andThen(approve(client, 1)),
          client.withTransaction,
        ),
    );

    expect(defects).toEqual([new Postgres.EntryNotStored({ table: name, reason: "MissingRow" })]);
    expect(yield* approved(client)).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("looks at any number of entries of a log with one savepoint and one query", () =>
  Effect.gen(function* () {
    const { sent, stream } = yield* holdingBack("nothing of these transactions");

    const { client, database, log, reader, table } = yield* setup(
      { maxConnections: 1, stream },
      afterRollback,
    );

    const other = yield* Postgres.make(database, table, afterRollback);

    for (const { count, logs } of [
      { count: 1, logs: [log] },
      { count: 5, logs: [log] },
      { count: 5, logs: [log, other] },
    ]) {
      yield* client.withTransaction(
        Effect.gen(function* () {
          for (const { record } of logs)
            yield* Effect.forEach(entries(count), (one) => record(one, { isolated: true }));

          sent.length = 0;
        }),
      );

      // Those of the look of each log, and the commit.
      expect(sent).toHaveLength(3 * logs.length + 1);
      expect(yield* reader.entries).toEqual(entries(count));
    }
  }).pipe(Effect.scoped),
);

/** What a trigger does as the transaction commits, to an entry that the app touched last. */
const atCommit = (body: string) => [
  `CREATE FUNCTION intercept() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ${body} END $$`,
  `CREATE CONSTRAINT TRIGGER intercept AFTER UPDATE ON "${name}"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION intercept()`,
];

// The limits that the README names: nothing of the package runs after the `COMMIT`.
it.effect("does not see what a trigger that the app deferred does to an entry at the commit", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    yield* Effect.forEach(atCommit(`${remove} RETURN NULL;`), (statement) =>
      client.unsafe(statement),
    );

    const transaction = (then: string) =>
      log
        .record(entry, { isolated: true })
        .pipe(
          Effect.andThen(client.unsafe(then)),
          Effect.andThen(client.unsafe(`UPDATE "${name}" SET action = action`)),
          client.withTransaction,
        );

    yield* transaction("SET CONSTRAINTS ALL DEFERRED");

    expect(yield* reader.entries).toEqual([]);

    // It is as the log left it otherwise, and the look sees what the trigger did.
    const { defects } = yield* report(transaction("SELECT 1"));

    expect(defects).toEqual([]);
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.effect("hands on what a trigger that the app deferred says of an entry at the commit", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const one = new Audit.Entry(personal);

    yield* Effect.forEach(atCommit(`RAISE EXCEPTION 'error for %', NEW.reason;`), (statement) =>
      client.unsafe(statement),
    );

    const { defects, text } = yield* report(
      log
        .record(one, { isolated: true })
        .pipe(
          Effect.andThen(client.unsafe("SET CONSTRAINTS ALL DEFERRED")),
          Effect.andThen(client.unsafe(`UPDATE "${name}" SET action = action`)),
          client.withTransaction,
        ),
    );

    expect(defects).toEqual([]);
    expect(text).toContain("error for grace asked");
    expect(yield* reader.entries).toEqual([one]);
  }).pipe(Effect.scoped),
);

// What the transaction did is then no part of the one that the client ends.
for (const statement of ["COMMIT", "ROLLBACK"])
  it.effect(`does not end well where the app ends a transaction by ${statement} itself`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

      yield* client.unsafe(invoices);

      const { defects } = yield* report(
        approve(client, 1).pipe(
          Effect.andThen(log.record(entry, { isolated: true })),
          Effect.andThen(client.unsafe(statement)),
          client.withTransaction,
        ),
      );

      expect(defects).toEqual([refusedWith("25P01", "UnknownError")]);
      expect(yield* approved(client)).toEqual(statement === "COMMIT" ? [{ id: 1 }] : []);
      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

// Not supported, and not seen: what the look finds is another transaction that is as good.
for (const { statements, committed } of [
  { statements: ["COMMIT AND CHAIN"], committed: [{ id: 1 }, { id: 2 }] },
  { statements: ["ROLLBACK", "BEGIN"], committed: [{ id: 2 }] },
])
  it.effect(`takes a transaction for its own that the app began by ${statements.join("; ")}`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

      yield* client.unsafe(invoices);

      yield* approve(client, 1).pipe(
        Effect.andThen(log.record(entry, { isolated: true })),
        Effect.andThen(client.unsafe(`DELETE FROM "${name}"`)),
        Effect.andThen(Effect.forEach(statements, (statement) => client.unsafe(statement))),
        Effect.andThen(approve(client, 2)),
        client.withTransaction,
      );

      expect(yield* approved(client)).toEqual(committed);
      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

it.live(
  "does not end well where the app prepares a transaction for a commit in two phases",
  (context) =>
    Effect.gen(function* () {
      const server = yield* Effect.provide(PostgresContainer.preparing, postgres);

      if (Option.isNone(server)) return context.skip("No server that prepares transactions");

      const { client, log, reader } = yield* setup(
        { maxConnections: 2 },
        { isolated: "afterRollback", isolatedTimeout: "500 millis" },
        Layer.succeed(PostgresContainer.PostgresContainer, server.value),
      );

      const gid = yield* SecureRandom.SecureRandom.use((random) => random.uuidV4()).pipe(
        Effect.provide(SecureRandom.layerWebCrypto),
      );

      // The server is shared and prepares only a few. It keeps one, and its database, until this.
      yield* Effect.addFinalizer(() => Effect.ignore(client.unsafe(`ROLLBACK PREPARED '${gid}'`)));

      const { defects } = yield* report(
        log
          .record(entry, { isolated: true })
          .pipe(
            Effect.andThen(client.unsafe(`PREPARE TRANSACTION '${gid}'`)),
            client.withTransaction,
          ),
      );

      // The one that is prepared has the entry, and holds up the write that follows.
      expect(defects).toEqual([timedOut, refusedWith("25P01", "UnknownError")]);
      expect(yield* reader.entries).toEqual([]);

      yield* client.unsafe(`COMMIT PREPARED '${gid}'`);

      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  60_000,
);

const serializable = Effect.provideService(
  SqlClient.BeginTransaction,
  "BEGIN ISOLATION LEVEL SERIALIZABLE",
);

// Each of two transactions reads what the other one changes, so one of them has to run again. The
// look before the commit is the first statement that PostgreSQL refuses for it.
it.effect("fails so that an app runs a transaction again that PostgreSQL could not serialize", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 2 }, afterRollback);

    yield* Effect.forEach(
      [
        `CREATE TABLE "doctors" ("id" int PRIMARY KEY, "on_call" boolean)`,
        `INSERT INTO "doctors" VALUES (1, true), (2, true)`,
      ],
      (statement) => client.unsafe(statement),
    );

    const leave = (id: number, before: Effect.Effect<unknown, SqlError.SqlError>) =>
      client.unsafe<{ readonly id: number }>(`SELECT "id" FROM "doctors" WHERE "on_call"`).pipe(
        Effect.tap(({ length }) =>
          length < 2
            ? Effect.void
            : client.unsafe(`UPDATE "doctors" SET "on_call" = false WHERE "id" = ${id}`),
        ),
        Effect.tap(before),
        client.withTransaction,
        serializable,
      );

    let tries = 0;

    const run = Effect.suspend(() => {
      tries += 1;

      const one = numbered(tries, personal);
      const isFirst = tries === 1;

      return leave(
        1,
        Effect.andThen(
          log.record(one, { isolated: true }),
          isFirst
            ? leave(2, Effect.void).pipe(
                Effect.updateContext((context: Context.Context<never>) =>
                  Context.omit(client.transactionService)(context),
                ),
              )
            : Effect.void,
        ),
      );
    });

    const { defects, text } = yield* report(run.pipe(Effect.tapError(Effect.logError)));

    expect(defects).toEqual([]);
    expect(text).toContain("SerializationError");
    expect(text).not.toMatch(/could not serialize|pivot|severity/u);
    expect(text).not.toMatch(recorded);

    // The entry of a try that failed is there, as after any rollback.
    expect(yield* reader.entries).toEqual([numbered(1, personal)]);

    yield* client.unsafe(`UPDATE "doctors" SET "on_call" = true`);
    tries = 0;
    yield* Effect.retry(run, {
      while: ({ reason }) => Predicate.isTagged(reason, "SerializationError"),
      times: 3,
    });

    expect(tries).toBe(2);
    expect(yield* reader.entries).toEqual([numbered(1, personal), numbered(2, personal)]);
  }).pipe(Effect.scoped),
);

// An entry that the app removed is written again, and only then is there a refusal.
for (const { code, reason } of [
  { code: "40001", reason: "SerializationError" },
  { code: "40P01", reason: "DeadlockError" },
] as const)
  it.effect(`fails without what PostgreSQL wrote where an entry is refused with ${code}`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
      const one = new Audit.Entry(personal);

      const refusing = trigger(`
        IF current_setting('app.again', true) = 'yes' THEN
          RAISE EXCEPTION USING ERRCODE = '${code}', MESSAGE = NEW.reason, DETAIL = NEW.target::text;
        END IF;
        RETURN NEW;
      `);

      yield* Effect.forEach([...refusing, invoices], (statement) => client.unsafe(statement));

      const transaction = approve(client, 1).pipe(
        Effect.andThen(log.record(one, { isolated: true })),
        Effect.andThen(client.unsafe(`DELETE FROM "${name}"`)),
        Effect.andThen(client.unsafe("SET LOCAL app.again = 'yes'")),
        client.withTransaction,
      );

      const { defects, text } = yield* report(transaction);

      expect(defects).toEqual([]);
      expect(text).toContain(`Could not store an audit entry in ${name}: ${reason}`);
      expect(text).not.toMatch(recorded);
      expect(yield* Effect.flip(transaction)).toMatchObject({ reason: { _tag: reason } });
      expect(yield* approved(client)).toEqual([]);
      expect(yield* reader.entries).toEqual([one]);
    }).pipe(Effect.scoped),
  );

it.effect("records an isolated entry whose transaction is refused as it commits", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    yield* client.unsafe(`CREATE TABLE "seats" ("id" int UNIQUE DEFERRABLE INITIALLY DEFERRED)`);

    const refused = yield* log
      .record(entry, { isolated: true })
      .pipe(
        Effect.andThen(client.unsafe(`INSERT INTO "seats" VALUES (1), (1)`)),
        client.withTransaction,
        Effect.flip,
      );

    expect(refused.reason._tag).toBe("UniqueViolation");
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.live("records an isolated entry whose caller is gone before the transaction ends", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    const outcome = yield* log
      .record(entry, { isolated: true })
      .pipe(Effect.andThen(Effect.never), client.withTransaction, Effect.timeoutOption("1 second"));

    expect(outcome).toEqual(Option.none());
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.effect("dies where an isolated entry cannot be written after the rollback either", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    yield* Effect.forEach(refusingOutside, (statement) => client.unsafe(statement));

    const { defects, reported } = yield* report(
      client.unsafe("SET LOCAL app.inside = 'yes'").pipe(
        Effect.andThen(log.record(entry, { isolated: true })),
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
        // Whoever handles the refusal does not miss that its entry is not there.
        Effect.catchTag("Rollback", () => Effect.void),
      ),
    );

    expect(defects).toEqual([refusedWith("23514", "ConstraintError"), new Rollback()]);
    expect(reported).toHaveLength(2);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("writes the other entries after a rollback where one of them is refused", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [first, second, third] = [numbered(0), numbered(1), numbered(2)];

    yield* Effect.forEach(
      trigger(`
        IF NEW.id = '${second.id}' AND current_setting('app.inside', true) IS DISTINCT FROM 'yes' THEN
          RAISE EXCEPTION 'refused' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
      `),
      (statement) => client.unsafe(statement),
    );

    const { defects } = yield* report(
      client
        .unsafe("SET LOCAL app.inside = 'yes'")
        .pipe(
          Effect.andThen(
            Effect.forEach([first, second, third], (one) => log.record(one, { isolated: true })),
          ),
          Effect.andThen(Effect.fail(new Rollback())),
          client.withTransaction,
        ),
    );

    expect(defects).toEqual([refusedWith("23514", "ConstraintError"), new Rollback()]);
    expect(yield* reader.entries).toEqual([first, third]);
  }).pipe(Effect.scoped),
);

// On the live clock, as the writes wait for the connection of another transaction.
it.live("waits once for a connection after a rollback, whatever number of entries it lost", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(
      { maxConnections: 1 },
      { isolated: "afterRollback", isolatedTimeout: "500 millis" },
    );

    const [asked, held, done] = [yield* Latch.make(), yield* Latch.make(), yield* Latch.make()];

    // It gets the connection as soon as the transaction that is rolled back gives it up.
    const holder = yield* Latch.await(asked).pipe(
      Effect.andThen(
        client.withTransaction(Latch.open(held).pipe(Effect.andThen(Latch.await(done)))),
      ),
      Effect.forkScoped,
    );

    const [waited, { defects }] = yield* Effect.timed(
      report(
        Effect.forEach(entries(4), (one) => log.record(one, { isolated: true })).pipe(
          Effect.andThen(Latch.open(asked)),
          Effect.andThen(Effect.sleep("50 millis")),
          Effect.andThen(Effect.fail(new Rollback())),
          client.withTransaction,
        ),
      ),
    );

    expect(held.isOpen()).toBe(true);
    yield* Latch.open(done);
    yield* Fiber.join(holder);

    // Four times the limit would be two seconds.
    expect(Duration.toMillis(waited)).toBeLessThan(1500);
    expect(defects).toEqual([timedOut, new Rollback()]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.live(
  "asks once for a server that is gone after a rollback, whatever number of entries it lost",
  () =>
    Effect.gen(function* () {
      const connect = yield* relay;

      const asksAfter = (count: number) =>
        Effect.gen(function* () {
          const sessions: Array<Duplex> = [];
          let [isGone, asked] = [false, 0];

          const stream = () => {
            if (isGone) {
              asked += 1;

              return new Duplex({ read: () => {}, write: () => {} }).destroy(new Error("refused"));
            }

            const session = connect({ send: (_, sendOn) => sendOn() });

            sessions.push(session);

            return session;
          };

          const { client, log } = yield* setup({ maxConnections: 1, stream }, afterRollback);

          const { defects } = yield* report(
            Effect.forEach(entries(count), (one) => log.record(one, { isolated: true })).pipe(
              Effect.andThen(
                Effect.sync(() => {
                  isGone = true;
                  sessions.forEach((session) => session.destroy());
                }),
              ),
              Effect.andThen(Effect.fail(new Rollback())),
              client.withTransaction,
            ),
          );

          expect(defects.filter((defect) => defect instanceof Postgres.EntryNotStored)).toEqual([
            expect.objectContaining({ reason: "ConnectionError" }),
          ]);

          return asked;
        });

      const once = yield* asksAfter(1);

      expect(once).toBeGreaterThan(0);
      expect(yield* asksAfter(4)).toBe(once);
    }).pipe(Effect.scoped),
);

it.effect("does not record an entry whose log died and whose transaction went on", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);

    yield* Effect.forEach(refusingOutside, (statement) => client.unsafe(statement));

    const outcome = yield* Effect.exit(log.record(entry, { isolated: true })).pipe(
      Effect.map(Exit.hasDies),
      client.withTransaction,
    );

    expect(outcome).toBe(true);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.live("limits an isolated entry that waits in the caller's transaction", () =>
  Effect.gen(function* () {
    const { client, log } = yield* setup(
      {},
      { isolated: "afterRollback", isolatedTimeout: "200 millis" },
    );

    const [locked, done] = [yield* Latch.make(), yield* Latch.make()];

    const holder = yield* client
      .unsafe(`LOCK TABLE "${name}" IN EXCLUSIVE MODE`)
      .pipe(
        Effect.andThen(Latch.open(locked)),
        Effect.andThen(Latch.await(done)),
        client.withTransaction,
        Effect.forkScoped,
      );

    yield* Latch.await(locked);

    const { defects } = yield* report(
      client.withTransaction(log.record(entry, { isolated: true })),
    );

    yield* Latch.open(done);
    yield* Fiber.join(holder);

    expect(defects).toEqual([timedOut]);
  }).pipe(Effect.scoped),
);

// The caller has the connection back, or knows that it is closed, before it goes on.
it.live(
  "ends a write that stalls in the caller's transaction once the client gave up its connection",
  () =>
    Effect.gen(function* () {
      const { restore, stream } = yield* stallingAt("insert into");

      const { client, log, reader } = yield* setup(
        { stream },
        { isolated: "afterRollback", isolatedTimeout: "500 millis" },
      );

      const [waited, { defects }] = yield* Effect.timed(
        report(
          log
            .record(entry, { isolated: true })
            .pipe(Effect.ensuring(restore), client.withTransaction),
        ),
      );

      // The limit, and up to 5 seconds until the client closes the connection.
      expect(Duration.toSeconds(waited)).toBeGreaterThan(4);
      expect(Duration.toSeconds(waited)).toBeLessThan(8);
      expect(defects).toEqual([timedOut]);
      expect(yield* reader.entries).toEqual([]);
    }).pipe(Effect.scoped),
  20_000,
);

// Effect SQL waits for a savepoint and for its end, whatever interrupts it, as the README says.
it.live("waits for a savepoint that stalls in the caller's transaction past the limit", () =>
  Effect.gen(function* () {
    const { sendOn, stream } = yield* holdingBack("SAVEPOINT");

    const { client, log, reader } = yield* setup(
      { stream },
      { isolated: "afterRollback", isolatedTimeout: "100 millis" },
    );

    const after = yield* client.withTransaction(
      Effect.gen(function* () {
        const write = yield* Effect.forkChild(report(log.record(entry, { isolated: true })));

        yield* Effect.sleep("1 second");
        expect(write.pollUnsafe()).toBeUndefined();

        yield* sendOn;
        expect((yield* Fiber.join(write)).defects).toEqual([timedOut]);

        // The transaction goes on once the savepoint is undone, and has no entry.
        return yield* client.unsafe("SELECT 1 AS one");
      }),
    );

    expect(after).toEqual([{ one: 1 }]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("records an isolated entry of a fiber that outlived its transaction", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const ended = yield* Latch.make();

    const outliving = yield* Latch.await(ended).pipe(
      Effect.andThen(log.record(entry, { isolated: true })),
      Effect.forkScoped,
      client.withTransaction,
    );

    yield* Latch.open(ended);
    yield* Fiber.join(outliving);

    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// They are asked for just before the transaction ends, which may look at its entries then.
for (const isolated of ["ownConnection", "afterRollback"] as const)
  for (const prior of [0, 1])
    for (const ending of ["commits", "is rolled back"])
      it.live(
        `records isolated entries of fibers with ${isolated} as a transaction with ${prior} ${ending}`,
        () =>
          Effect.gen(function* () {
            const { client, log, reader } = yield* setup({ maxConnections: 1 }, { isolated });
            const ends = yield* Latch.make();
            const record = (one: Audit.Entry) => log.record(one, { isolated: true });
            const fibers = yield* FiberSet.make<void, never>();

            yield* Effect.forEach(entries(prior), record).pipe(
              Effect.andThen(
                Effect.forEach(entries(5).slice(prior), (one) =>
                  Latch.await(ends).pipe(Effect.andThen(record(one)), FiberSet.run(fibers)),
                ),
              ),
              // They wait then, and are the next to run once the transaction waits for something.
              Effect.andThen(Effect.yieldNow),
              Effect.andThen(Latch.open(ends)),
              Effect.andThen(ending === "commits" ? Effect.void : Effect.fail(new Rollback())),
              client.withTransaction,
              Effect.exit,
            );

            yield* FiberSet.awaitEmpty(fibers).pipe(Effect.raceFirst(FiberSet.join(fibers)));

            expect(yield* reader.entries).toEqual(entries(5));
          }).pipe(Effect.scoped),
      );

/** A savepoint in a fiber of its own that logged, and does not end before it is told to. */
const outliving = Effect.fnUntraced(function* (
  { client, log }: Pick<Effect.Success<ReturnType<typeof setup>>, "client" | "log">,
  isUndone: boolean,
) {
  const [logged, end] = [yield* Latch.make(), yield* Latch.make()];
  const ended = yield* Deferred.make<void, SqlError.SqlError>();
  const undo = (statement: string) => (isUndone ? client.unsafe(statement) : Effect.void);

  const start = undo("SAVEPOINT app").pipe(
    Effect.andThen(log.record(entry, { isolated: true })),
    Effect.andThen(undo("ROLLBACK TO SAVEPOINT app")),
    Effect.andThen(Latch.open(logged)),
    Effect.andThen(Latch.await(end)),
    client.withTransaction,
    Effect.asVoid,
    Deferred.into(ended),
    Effect.forkScoped,
    Effect.andThen(Latch.await(logged)),
  );

  return { start, end: Effect.andThen(Latch.open(end), Effect.exit(Deferred.await(ended))) };
});

const unfinished = new Postgres.EntryNotStored({ table: name, reason: "UnfinishedTransaction" });

// The database is read before the savepoint ends, which is when nobody else would write the entry.
for (const { ending, isUndone, fails, ends } of [
  { ending: "commits", isUndone: true, fails: false, ends: Exit.die(unfinished) },
  { ending: "commits", isUndone: false, fails: false, ends: Exit.die(unfinished) },
  { ending: "is rolled back", isUndone: true, fails: true, ends: Exit.fail(new Rollback()) },
  { ending: "is rolled back", isUndone: false, fails: true, ends: Exit.fail(new Rollback()) },
])
  it.effect(
    `has the ${isUndone ? "undone " : ""}entry of an unfinished savepoint once the transaction ${ending}`,
    () =>
      Effect.gen(function* () {
        const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
        const nested = yield* outliving({ client, log }, isUndone);

        yield* client.unsafe(invoices);

        const exit = yield* approve(client, 1).pipe(
          Effect.andThen(nested.start),
          Effect.andThen(fails ? Effect.fail(new Rollback()) : Effect.void),
          client.withTransaction,
          Effect.exit,
        );

        expect(exit).toEqual(ends);
        expect(yield* approved(client)).toEqual([]);
        expect(yield* reader.entries).toEqual([entry]);

        expect(Exit.hasFails(yield* nested.end)).toBe(true);
        expect(yield* reader.entries).toEqual([entry]);
      }).pipe(Effect.scoped),
  );

// The savepoint around it takes its entry over, whichever way that ends.
for (const { ending, isUndone, fails } of [
  { ending: "ends well", isUndone: true, fails: false },
  { ending: "is rolled back", isUndone: false, fails: true },
])
  it.live(`commits the entry of an unfinished savepoint where the one around it ${ending}`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
      const nested = yield* outliving({ client, log }, isUndone);

      yield* client.unsafe(invoices);

      yield* nested.start.pipe(
        Effect.andThen(fails ? Effect.fail(new Rollback()) : Effect.void),
        client.withTransaction,
        Effect.catchTag("Rollback", () => Effect.void),
        // It does not wait for this transaction, which waits for it here.
        Effect.andThen(Effect.timeout(nested.end, "2 seconds")),
        Effect.andThen(approve(client, 1)),
        client.withTransaction,
      );

      expect(yield* approved(client)).toEqual([{ id: 1 }]);
      expect(yield* reader.entries).toEqual([entry]);
    }).pipe(Effect.scoped),
  );

// It writes them one after another in the transaction, and has no turn for the first of them yet.
it.effect("has the entries that a savepoint was writing again once the transaction ends", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [logged, undo, holding] = [yield* Latch.make(), yield* Latch.make(), yield* Latch.make()];

    const undone = Effect.forEach(entries(2), (one) => log.record(one, { isolated: true })).pipe(
      Effect.andThen(Latch.open(logged)),
      Effect.andThen(Latch.await(undo)),
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
    );

    const holder = client.withTransaction(Effect.andThen(Latch.open(holding), Effect.never));

    const exit = yield* Effect.forkScoped(undone).pipe(
      Effect.andThen(Latch.await(logged)),
      Effect.andThen(Effect.forkScoped(holder)),
      Effect.andThen(Effect.yieldNow),
      Effect.andThen(Latch.open(undo)),
      Effect.andThen(Latch.await(holding)),
      client.withTransaction,
      Effect.exit,
    );

    expect(exit).toEqual(Exit.die(unfinished));
    expect(yield* reader.entries).toEqual(entries(2));
  }).pipe(Effect.scoped),
);

// What joined the transaction then would be committed without a look. The savepoint keeps that waiting
// until the other entry is stored, which it could not be if it waited for a turn as well.
it.live("stores an entry by itself that comes while the transaction looks at its entries", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(
      { maxConnections: 2 },
      { isolated: "afterRollback", isolatedTimeout: "2 seconds" },
    );

    const [holding, looks, stored] = [
      yield* Latch.make(),
      yield* Latch.make(),
      yield* Latch.make(),
    ];

    const [first, second] = [numbered(0), numbered(1)];

    const holder = client.withTransaction(Effect.andThen(Latch.open(holding), Latch.await(stored)));

    const late = Latch.await(looks).pipe(
      Effect.andThen(log.record(second, { isolated: true })),
      Effect.andThen(Latch.open(stored)),
    );

    const exit = yield* log
      .record(first, { isolated: true })
      .pipe(
        Effect.andThen(Effect.forkScoped(holder)),
        Effect.andThen(Latch.await(holding)),
        Effect.andThen(Effect.forkScoped(late)),
        Effect.andThen(Effect.yieldNow),
        Effect.andThen(Latch.open(looks)),
        client.withTransaction,
        Effect.exit,
      );

    expect(Exit.isSuccess(exit)).toBe(true);
    expect(yield* reader.entries).toEqual([first, second]);
  }).pipe(Effect.scoped),
);

it.live("waits for an unfinished savepoint without an entry only up to the limit", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup(
      { maxConnections: 1 },
      { isolated: "afterRollback", isolatedTimeout: "1 second" },
    );

    const started = yield* Latch.make();

    const exit = yield* log
      .record(entry, { isolated: true })
      .pipe(
        Effect.andThen(
          Latch.open(started).pipe(
            Effect.andThen(Effect.never),
            client.withTransaction,
            Effect.forkScoped,
          ),
        ),
        Effect.andThen(Latch.await(started)),
        client.withTransaction,
        Effect.exit,
      );

    expect(exit).toEqual(Exit.die(timedOut));
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// A savepoint that goes on has the turn, so the write waits for it until the transaction is over.
it.effect("records an isolated entry that waited in a transaction until that was rolled back", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const [started, end] = [yield* Latch.make(), yield* Latch.make()];
    const stored = yield* Deferred.make<void>();

    yield* Latch.open(started).pipe(
      Effect.andThen(Latch.await(end)),
      client.withTransaction,
      Effect.exit,
      Effect.forkScoped,
      Effect.andThen(Latch.await(started)),
      Effect.andThen(
        log.record(entry, { isolated: true }).pipe(
          Effect.exit,
          Effect.flatMap((exit) => Deferred.done(stored, exit)),
          Effect.forkScoped,
        ),
      ),
      Effect.andThen(Effect.yieldNow),
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
      Effect.flip,
    );

    yield* Latch.open(end);
    yield* Deferred.await(stored);

    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// Its row is there and the nested transaction ends before it is compared. The write cannot go on in
// that. One by itself would wait for the only connection, or for the row, until the limit.
for (const maxConnections of [1, 5])
  it.live(
    `leaves the entry that outlived a nested transaction to the one around it, of ${maxConnections} connections`,
    () =>
      Effect.gen(function* () {
        const { sendOn, sent, stream } = yield* holdingBack("json_to_recordset");

        const { client, log, reader } = yield* setup(
          { maxConnections, stream },
          { isolated: "afterRollback", isolatedTimeout: "2 seconds" },
        );

        const isComparing = Effect.sync(() =>
          sent.some((chunk) => chunk.includes("json_to_recordset")),
        );

        const nested = Effect.gen(function* () {
          const writing = yield* Effect.forkChild(log.record(entry, { isolated: true }));

          yield* Effect.repeat(isComparing, {
            schedule: Schedule.spaced("5 millis"),
            until: (is) => is,
          });
          yield* Effect.forkScoped(Effect.andThen(Effect.sleep("50 millis"), sendOn));

          return writing;
        });

        const written = yield* client
          .withTransaction(nested)
          .pipe(Effect.flatMap(Fiber.await), client.withTransaction);

        expect(written).toEqual(Exit.void);
        expect(yield* reader.entries).toEqual([entry]);
      }).pipe(Effect.scoped),
  );

/** Keeps every insert of an entry that is committed, also one that finds the entry there. */
const counting = [
  `CREATE TABLE "attempts" ("id" uuid)`,
  ...trigger(`INSERT INTO "attempts" VALUES (NEW.id); RETURN NEW;`),
];

const attempted = (client: PgClient.PgClient) =>
  client.unsafe(`SELECT "id" FROM "attempts" ORDER BY "id"`);

const onceEach = (stored: ReadonlyArray<Audit.Entry>) => stored.map(({ id }) => ({ id }));

/** A savepoint that has the turn until it is told to end, so that others in its level wait. */
const turn = Effect.gen(function* () {
  const [taken, end] = [yield* Latch.make(), yield* Latch.make()];

  const holdWith = (client: PgClient.PgClient) =>
    Latch.open(taken).pipe(Effect.andThen(Latch.await(end)), client.withTransaction, Effect.exit);

  return { holdWith, isTaken: Latch.await(taken), end: Latch.open(end) };
});

// The transaction takes over what the savepoint in it was about to write again. The savepoint gets
// its turn after that, and finds what is around it over.
for (const { around, isNested, ends } of [
  { around: "the transaction dies", isNested: false, ends: Exit.die(unfinished) },
  { around: "a savepoint ends well", isNested: true, ends: Exit.void },
])
  it.live(`inserts an entry once that a savepoint was writing again as ${around} around it`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup(
        { maxConnections: 1 },
        { isolated: "afterRollback", isolatedTimeout: "2 seconds" },
      );

      const { holdWith, isTaken, end } = yield* turn;
      const [logged, undo] = [yield* Latch.make(), yield* Latch.make()];
      const undone = yield* FiberSet.make();

      yield* Effect.forEach(counting, (statement) => client.unsafe(statement));

      const undoing = Effect.forEach(entries(2), (one) => log.record(one, { isolated: true })).pipe(
        Effect.andThen(Latch.open(logged)),
        Effect.andThen(Latch.await(undo)),
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
        Effect.flip,
      );

      const goesOn = Effect.andThen(end, FiberSet.awaitEmpty(undone));

      const exit = yield* Effect.gen(function* () {
        yield* FiberSet.run(undone, undoing);
        yield* Latch.await(logged);
        yield* Effect.forkScoped(holdWith(client));
        yield* Effect.yieldNow;
        yield* Latch.open(undo);
        yield* isTaken;
        // The savepoint asks for the next turn meanwhile.
        yield* Effect.sleep("50 millis");
      }).pipe(
        client.withTransaction,
        (inner) => (isNested ? client.withTransaction(Effect.andThen(inner, goesOn)) : inner),
        Effect.exit,
      );

      expect(exit).toEqual(ends);
      expect(yield* attempted(client)).toEqual(onceEach(entries(2)));

      yield* goesOn;

      expect(yield* attempted(client)).toEqual(onceEach(entries(2)));
      expect(yield* reader.entries).toEqual(entries(2));
    }).pipe(Effect.scoped),
  );

// The one around it is over then, but did not take over yet what is in it.
it.live("has the entry of a savepoint that is undone while the one around it ends", () =>
  Effect.gen(function* () {
    const { sendOn, sent, stream } = yield* holdingBack("ROLLBACK TO SAVEPOINT");
    const { client, log, reader } = yield* setup({ maxConnections: 1, stream }, afterRollback);
    const undone = yield* FiberSet.make();

    const isUndoing = Effect.sync(() =>
      sent.some((chunk) => chunk.includes("ROLLBACK TO SAVEPOINT")),
    );

    const around = log
      .record(entry, { isolated: true })
      .pipe(
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
        Effect.flip,
        FiberSet.run(undone),
        Effect.andThen(
          Effect.repeat(isUndoing, { schedule: Schedule.spaced("5 millis"), until: (is) => is }),
        ),
        Effect.andThen(Effect.forkScoped(Effect.andThen(Effect.sleep("50 millis"), sendOn))),
        client.withTransaction,
      );

    const exit = yield* around.pipe(
      Effect.andThen(FiberSet.awaitEmpty(undone)),
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
      Effect.exit,
    );

    expect(exit).toEqual(Exit.fail(new Rollback()));
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// The transaction took the entry over by then, and the log had returned long before.
it.live("has the entry that a savepoint gave up to write again while the transaction ends", () =>
  Effect.gen(function* () {
    // Not the end of a savepoint, which goes on with a name.
    const { sendOn, stream } = yield* holdingBack("ROLLBACK\0");

    const { client, log, reader } = yield* setup(
      { maxConnections: 1, stream },
      { isolated: "afterRollback", isolatedTimeout: "500 millis" },
    );

    const holder = yield* turn;
    const [logged, undo] = [yield* Latch.make(), yield* Latch.make()];
    const gaveUp = yield* Deferred.make<void, SqlError.SqlError>();

    const undoing = log
      .record(entry, { isolated: true })
      .pipe(
        Effect.andThen(Latch.open(logged)),
        Effect.andThen(Latch.await(undo)),
        Effect.andThen(Effect.interrupt),
        client.withTransaction,
        Effect.asVoid,
        Deferred.into(gaveUp),
      );

    yield* Effect.exit(Deferred.await(gaveUp)).pipe(Effect.andThen(sendOn), Effect.forkScoped);

    const exit = yield* Effect.forkScoped(undoing).pipe(
      Effect.andThen(Latch.await(logged)),
      Effect.andThen(Effect.forkScoped(holder.holdWith(client))),
      Effect.andThen(Effect.yieldNow),
      Effect.andThen(Latch.open(undo)),
      Effect.andThen(holder.isTaken),
      Effect.andThen(Effect.sleep("50 millis")),
      client.withTransaction,
      Effect.exit,
    );

    expect(exit).toEqual(Exit.die(unfinished));
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

/** A transaction that is rolled back while a log in it waits for its turn. */
const waitingLog = Effect.fnUntraced(function* (
  { client, log }: Pick<Effect.Success<ReturnType<typeof setup>>, "client" | "log">,
  { holdWith, isTaken }: Effect.Success<typeof turn>,
  prior: Effect.Effect<void> = Effect.void,
) {
  const ended = yield* Deferred.make<void>();

  const transaction = yield* prior.pipe(
    Effect.andThen(Effect.forkScoped(holdWith(client))),
    Effect.andThen(isTaken),
    Effect.andThen(
      log
        .record(entry, { isolated: true })
        .pipe(Deferred.into(ended), Effect.forkScoped({ startImmediately: true })),
    ),
    Effect.andThen(Effect.fail(new Rollback())),
    client.withTransaction,
    Effect.exit,
  );

  return { transaction, log: Deferred.await(ended) };
});

it.live("inserts an entry once whose log waited until its transaction was rolled back", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const holder = yield* turn;

    yield* Effect.forEach(counting, (statement) => client.unsafe(statement));

    const waited = yield* waitingLog({ client, log }, holder);

    expect(waited.transaction).toEqual(Exit.fail(new Rollback()));
    expect(yield* attempted(client)).toEqual(onceEach([entry]));

    yield* holder.end;
    yield* waited.log;

    expect(yield* attempted(client)).toEqual(onceEach([entry]));
    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

// Effect SQL runs these callbacks before `withTransaction` returns, and waits for them.
for (const { waits, isNested, slow } of [
  {
    waits: "for its statement",
    isNested: false,
    slow: trigger("PERFORM pg_sleep(0.1); RETURN NEW;"),
  },
  { waits: "for its turn in a savepoint", isNested: true, slow: [] },
])
  for (const isolatedTimeout of ["2 seconds", "Infinity"] as const)
    it.live(
      `ends a log that waited ${waits} before the callbacks after the commit, with a limit of ${isolatedTimeout}`,
      () =>
        Effect.gen(function* () {
          const { client, log, reader } = yield* setup(
            { maxConnections: 2 },
            { isolated: "afterRollback", isolatedTimeout },
          );

          const seen = yield* Deferred.make<Option.Option<Exit.Exit<void>>>();

          yield* Effect.forEach([...slow, invoices], (statement) => client.unsafe(statement));

          const inside = Effect.gen(function* () {
            yield* approve(client, 1);

            yield* Effect.forkScoped(
              isNested ? client.withTransaction(Effect.sleep("100 millis")) : Effect.void,
              { startImmediately: true },
            );

            const logging = yield* Effect.forkScoped(log.record(entry, { isolated: true }), {
              startImmediately: true,
            });

            yield* Effect.sleep("20 millis");

            // Nobody can interrupt a callback, so one that waits for ever has to end by itself.
            yield* Fiber.await(logging).pipe(
              Effect.timeoutOption("3 seconds"),
              Effect.interruptible,
              Effect.flatMap((ended) => Deferred.succeed(seen, ended)),
              client.afterCommit,
            );
          });

          yield* client.withTransaction(isNested ? client.withTransaction(inside) : inside);

          expect(yield* Deferred.await(seen)).toEqual(Option.some(Exit.void));
          expect(yield* approved(client)).toEqual([{ id: 1 }]);
          expect(yield* reader.entries).toEqual([entry]);
        }).pipe(Effect.scoped),
    );

// Nobody writes it again, so its log must not say that it is stored.
it.live("dies in a log that waited where its entry is refused after the rollback", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const holder = yield* turn;

    yield* Effect.forEach(refusingOutside, (statement) => client.unsafe(statement));

    const waited = yield* waitingLog({ client, log }, holder);

    // A write of its own would be stored now.
    yield* client.unsafe(`DROP TRIGGER intercept ON "${name}"`);
    yield* holder.end;

    expect((yield* report(waited.log)).defects).toEqual([refusedWith("23514", "ConstraintError")]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

for (const { rolledBack, isNested } of [
  { rolledBack: "rollback", isNested: false },
  { rolledBack: "rollback of a savepoint", isNested: true },
])
  it.live(
    `dies in a log that waited where another entry ran out of time after the ${rolledBack}`,
    () =>
      Effect.gen(function* () {
        const { client, log, reader } = yield* setup(
          { maxConnections: 2 },
          { isolated: "afterRollback", isolatedTimeout: "1 second" },
        );

        const holder = yield* turn;
        const [logged, unlock] = [yield* Latch.make(), yield* Latch.make()];

        // It has the table once the transaction is rolled back, before that writes the first entry again.
        // The log has its turn soon after that, and waits then for how its own entry ends.
        yield* Latch.await(logged).pipe(
          Effect.andThen(client.unsafe(`LOCK TABLE "${name}" IN SHARE MODE`)),
          Effect.andThen(Effect.sleep("200 millis")),
          Effect.andThen(holder.end),
          Effect.andThen(Latch.await(unlock)),
          client.withTransaction,
          Effect.forkScoped,
        );

        const prior = log
          .record(numbered(2), { isolated: true })
          .pipe(Effect.andThen(Latch.open(logged)), Effect.andThen(Effect.sleep("50 millis")));

        const ending = Effect.gen(function* () {
          const waited = yield* waitingLog({ client, log }, holder, prior);

          yield* Latch.open(unlock);

          return { transaction: waited.transaction, told: yield* report(waited.log) };
        });

        const { transaction, told } = yield* isNested ? client.withTransaction(ending) : ending;

        expect(Exit.hasDies(transaction)).toBe(true);
        expect(told.defects).toEqual([timedOut]);
        expect(yield* reader.entries).toEqual([]);
      }).pipe(Effect.scoped),
  );

// The transaction around it goes on without the entry, so its log must not say that it is stored.
for (const maxConnections of [1, 2])
  it.live(
    `dies in a log that waited where a savepoint could not write its entry again, of ${maxConnections} connections`,
    () =>
      Effect.gen(function* () {
        const { client, log, reader } = yield* setup({ maxConnections }, afterRollback);
        const holder = yield* turn;

        yield* Effect.forEach([...refusingOutside, invoices], (statement) =>
          client.unsafe(statement),
        );

        const { nested, logged } = yield* Effect.gen(function* () {
          yield* approve(client, 1);

          const waited = yield* waitingLog({ client, log }, holder);

          yield* holder.end;

          return { nested: waited.transaction, logged: yield* report(waited.log) };
        }).pipe(client.withTransaction);

        expect(Exit.hasDies(nested)).toBe(true);
        expect(logged.defects).toEqual([refusedWith("23514", "ConstraintError")]);
        expect(yield* approved(client)).toEqual([{ id: 1 }]);
        expect(yield* reader.entries).toEqual([]);
      }).pipe(Effect.scoped),
  );

// The savepoint is rolled back, but something else in the transaction around it has the turn.
for (const { ends, statements, defects, stored } of [
  {
    ends: "dies",
    statements: refusingOutside,
    defects: [refusedWith("23514", "ConstraintError")],
    stored: [],
  },
  { ends: "ends well", statements: counting, defects: [], stored: [entry] },
])
  it.live(`${ends} in a log that waited only once a savepoint tried its entry again`, () =>
    Effect.gen(function* () {
      const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
      const [inside, around] = [yield* turn, yield* turn];

      yield* Effect.forEach(statements, (statement) => client.unsafe(statement));

      const logged = yield* Effect.gen(function* () {
        const waiting = yield* Effect.forkScoped(waitingLog({ client, log }, inside));

        yield* inside.isTaken;
        yield* Effect.forkScoped(around.holdWith(client));
        yield* around.isTaken;
        yield* inside.end;
        // The log has its turn meanwhile, and finds its transaction over.
        yield* Effect.sleep("50 millis");
        yield* around.end;

        return yield* report(Effect.flatMap(Fiber.join(waiting), (waited) => waited.log));
      }).pipe(client.withTransaction);

      expect(logged.defects).toEqual(defects);
      expect(yield* reader.entries).toEqual(stored);
    }).pipe(Effect.scoped),
  );

// The one around it takes the entry over and cannot write it either. Both are over then, and the
// transaction goes on.
it.live("dies in each savepoint whose entry is refused as the ones around it end", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 1 }, afterRollback);
    const holder = yield* turn;
    const [logged, undo] = [yield* Latch.make(), yield* Latch.make()];
    const undone = yield* Deferred.make<void, Rollback | SqlError.SqlError>();

    yield* Effect.forEach(refusingOutside, (statement) => client.unsafe(statement));

    const undoing = log
      .record(entry, { isolated: true })
      .pipe(
        Effect.andThen(Latch.open(logged)),
        Effect.andThen(Latch.await(undo)),
        Effect.andThen(Effect.fail(new Rollback())),
        client.withTransaction,
        Deferred.into(undone),
      );

    const exits = yield* client.unsafe("SET LOCAL app.inside = 'yes'").pipe(
      Effect.andThen(Effect.forkScoped(undoing)),
      Effect.andThen(Latch.await(logged)),
      Effect.andThen(Effect.forkScoped(holder.holdWith(client))),
      Effect.andThen(Effect.yieldNow),
      Effect.andThen(Latch.open(undo)),
      Effect.andThen(holder.isTaken),
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
      Effect.exit,
      Effect.tap(() => holder.end),
      Effect.flatMap((around) =>
        Effect.map(Effect.exit(Deferred.await(undone)), (inside) => [around, inside]),
      ),
      client.withTransaction,
    );

    const defects = exits.map((exit) =>
      Exit.isFailure(exit)
        ? exit.cause.reasons.map((reason) => Cause.isDieReason(reason) && reason.defect)
        : [],
    );

    const refusedOnce = [refusedWith("23514", "ConstraintError"), new Rollback()];

    expect(defects).toEqual([refusedOnce, refusedOnce]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

// An app that retries a log runs one effect several times.
it.live("stores the entry of a log that is run again after its savepoint ended", () =>
  Effect.gen(function* () {
    const { client, log, reader } = yield* setup({ maxConnections: 2 }, afterRollback);
    const holder = yield* turn;
    const [gaveUp, ended] = [yield* Latch.make(), yield* Latch.make()];
    const logging = log.record(entry, { isolated: true });

    const retrying = logging.pipe(
      Effect.timeout("50 millis"),
      Effect.flip,
      Effect.andThen(Latch.open(gaveUp)),
      Effect.andThen(Latch.await(ended)),
      Effect.andThen(logging),
    );

    yield* Effect.forkScoped(holder.holdWith(client)).pipe(
      Effect.andThen(holder.isTaken),
      Effect.andThen(Effect.forkScoped(retrying)),
      Effect.tap(() => Latch.await(gaveUp)),
      client.withTransaction,
      Effect.tap(() => Latch.open(ended)),
      Effect.flatMap(Fiber.join),
      client.withTransaction,
    );

    expect(yield* reader.entries).toEqual([entry]);
  }).pipe(Effect.scoped),
);

it.live("says that an entry is not stored where the app closed its pool before the rollback", () =>
  Effect.gen(function* () {
    const pool = yield* Scope.make();
    const { client, log } = yield* setup({}, afterRollback).pipe(Scope.provide(pool));

    const exit = yield* log.record(entry, { isolated: true }).pipe(
      // It waits for the connection of this transaction, and gives no other any more.
      Effect.andThen(Effect.forkScoped(Scope.close(pool, Exit.void))),
      Effect.andThen(Effect.sleep("50 millis")),
      Effect.andThen(Effect.fail(new Rollback())),
      client.withTransaction,
      Effect.exit,
    );

    const reasons = Exit.isFailure(exit) ? exit.cause.reasons : [];

    expect(reasons.map((reason) => Cause.isDieReason(reason) && reason.defect)).toEqual([
      new Postgres.EntryNotStored({ table: name, reason: "ConnectionError" }),
      new Rollback(),
    ]);
  }).pipe(Effect.scoped),
);

it.effect("refuses to record after a rollback that it would not see", () =>
  Effect.gen(function* () {
    const { client, database, reader, table } = yield* setup();
    const making = Postgres.make(database, table, afterRollback);
    const refused = yield* Effect.exit(making);

    expect(Exit.isFailure(refused) && Cause.pretty(refused.cause)).toContain("followTransactions");

    // Has the transactions that the client had before.
    const early = client.withoutTransforms();

    Postgres.followTransactions(client);

    const log = yield* making;

    const { defects } = yield* report(
      log
        .record(entry, { isolated: true })
        .pipe(client.withTransaction, (inner) => early.withTransaction(inner)),
    );

    expect(defects).toEqual([
      new Postgres.EntryNotStored({ table: name, reason: "UnfollowedTransaction" }),
    ]);
    expect(yield* reader.entries).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("tells a reporter which table refused an entry and why", () =>
  Effect.gen(function* () {
    const told: Array<unknown> = [];

    const reporter = ErrorReporter.make(({ attributes }) => {
      told.push(attributes);
    });

    yield* Effect.die(
      new Postgres.EntryNotStored({ table: name, reason: "ConnectionError", code: "ECONNREFUSED" }),
    ).pipe(Effect.withErrorReporting, Effect.exit, Effect.provide(ErrorReporter.layer([reporter])));

    expect(told).toEqual([{ table: name, reason: "ConnectionError", code: "ECONNREFUSED" }]);
  }),
);
