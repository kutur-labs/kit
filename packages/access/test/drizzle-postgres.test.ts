import { inspect } from "node:util";

import * as PgClient from "@effect/sql-pg/PgClient";
import { it } from "@effect/vitest";
import * as PostgresContainer from "@kutur-kit/testcontainers/PostgresContainer";
import { postgres } from "@kutur-kit/testcontainers/vitest";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api-postgres";
import { getColumns, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import {
  alias,
  boolean,
  char,
  customType,
  doublePrecision,
  integer,
  numeric,
  pgEnum,
  pgMaterializedView,
  pgTable,
  pgView,
  real,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { Effect } from "effect";
import * as Reactivity from "effect/reactivity/Reactivity";
import { expect, it as test } from "vitest";

import * as Drizzle from "../src/drizzle/postgres.ts";
import { Condition } from "../src/index.ts";

const rows = pgTable("rows", {
  id: text().primaryKey(),
  org: text(),
  amount: integer().notNull(),
  open: boolean().notNull(),
});

type Row = typeof rows.$inferSelect;

const data: ReadonlyArray<Row> = [
  { id: "r1", org: "acme", amount: 5, open: true },
  { id: "r2", org: "acme", amount: 50, open: false },
  { id: "r3", org: "globex", amount: 5, open: false },
  { id: "r4", org: null, amount: 1, open: true },
];

const where = Condition.make<Row>();

it.effect("selects exactly the rows a condition matches in memory", () =>
  Effect.gen(function* () {
    const client = yield* PgClient.make({ url: yield* PostgresContainer.database });

    const database = yield* PgDrizzle.makeWithDefaults().pipe(
      Effect.provideService(PgClient.PgClient, client),
    );

    const statements = yield* Effect.promise(async () =>
      generateMigration(await generateDrizzleJson({}), await generateDrizzleJson({ rows })),
    );

    yield* Effect.forEach(statements, (statement) => client.unsafe(statement), { discard: true });
    yield* database.insert(rows).values([...data]);

    const conditions = [
      where.all(),
      where.none(),
      where.eq("org", "acme"),
      where.eq("org", null),
      where.oneOf("amount", [5, 1]),
      where.oneOf("org", []),
      where.and(where.eq("org", "acme"), where.eq("open", true)),
      where.or(where.eq("amount", 50), where.not(where.eq("open", false))),
      where.and(),
      where.or(),
      where.not(where.oneOf("id", ["r1", "r2"])),
      where.not(where.eq("org", "acme")),
      where.not(where.oneOf("org", ["globex"])),
    ];

    for (const condition of conditions) {
      const selected = yield* database
        .select({ id: rows.id })
        .from(rows)
        .where(Drizzle.where(rows, condition))
        .orderBy(rows.id);

      expect(
        selected.map(({ id }) => id),
        JSON.stringify(condition),
      ).toEqual(data.flatMap((row) => (Condition.matches(condition, row) ? [row.id] : [])));
    }
  }).pipe(Effect.scoped, Effect.provide([Reactivity.layer, postgres])),
);

it.effect("selects by the fields of every source that Drizzle selects from", () =>
  Effect.gen(function* () {
    const client = yield* PgClient.make({ url: yield* PostgresContainer.database });

    const database = yield* PgDrizzle.makeWithDefaults().pipe(
      Effect.provideService(PgClient.PgClient, client),
    );

    const level = pgEnum("level", ["low", "high"]);

    const tag = () =>
      read(
        "text",
        (value: string) => `t_${value}`,
        (stored) => {
          if (!stored.startsWith("t_")) throw new Error("Not a tag");

          return stored.slice(2);
        },
      );

    const items = pgTable("items", {
      id: integer().primaryKey(),
      name: text().notNull(),
      level: level().notNull(),
      note: text(),
      tag: tag().notNull(),
    });

    const query = database
      .select({
        ...getColumns(items),
        // Without an alias, Drizzle throws when anything reads this field of a source.
        size: sql<number>`length(${items.name})`,
      })
      .from(items);

    const shown = pgView("shown").as(query);
    const kept = pgMaterializedView("kept").as(query);

    const existing = pgView("shown", {
      id: integer().notNull(),
      name: text().notNull(),
      level: level().notNull(),
      note: text(),
      tag: tag().notNull(),
    }).existing();

    yield* Effect.forEach(
      [
        `create type level as enum ('low', 'high')`,
        `create table items (
          id integer primary key, name text not null, level level not null, note text, tag text not null
        )`,
        `insert into items values
          (1, 'hi', 'low', null, 't_a'), (2, 'ho', 'high', 'x', 't_b'), (3, 'hi', 'high', 'y', 't_c')`,
        `create view shown as select *, length(name) as size from items`,
        `create materialized view kept as select *, length(name) as size from items`,
      ],
      (statement) => client.unsafe(statement),
      { discard: true },
    );

    const same = alias(items, "same");
    const other = alias(shown, "other");
    const sub = query.as("sub");
    const common = database.$with("common").as(query);

    const item = Condition.make<{
      readonly name: string;
      readonly level: "low" | "high";
      readonly note: string | null;
    }>();

    const last = item.and(
      item.eq("name", "hi"),
      item.not(item.eq("level", "low")),
      item.oneOf("note", [null, "y"]),
    );

    const second = Condition.make<{ readonly tag: string }>().eq("tag", "b");

    for (const { source, plain, declared, query } of [
      {
        source: "table",
        plain: Drizzle.where(items, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(items.tag, "text") }, second),
        query: database.select({ id: items.id }).from(items),
      },
      {
        source: "aliased table",
        plain: Drizzle.where(same, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(same.tag, "text") }, second),
        query: database.select({ id: same.id }).from(same),
      },
      {
        source: "view",
        plain: Drizzle.where(shown, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(shown.tag, "text") }, second),
        query: database.select({ id: shown.id }).from(shown),
      },
      {
        source: "existing view",
        plain: Drizzle.where(existing, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(existing.tag, "text") }, second),
        query: database.select({ id: existing.id }).from(existing),
      },
      {
        source: "aliased view",
        plain: Drizzle.where(other, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(other.tag, "text") }, second),
        query: database.select({ id: other.id }).from(other),
      },
      {
        source: "materialized view",
        plain: Drizzle.where(kept, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(kept.tag, "text") }, second),
        query: database.select({ id: kept.id }).from(kept),
      },
      {
        source: "subquery",
        plain: Drizzle.where(sub, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(sub.tag, "text") }, second),
        query: database.select({ id: sub.id }).from(sub),
      },
      {
        source: "common table expression",
        plain: Drizzle.where(common, last),
        declared: Drizzle.where({ tag: Drizzle.comparable(common.tag, "text") }, second),
        query: database.with(common).select({ id: common.id }).from(common),
      },
    ]) {
      expect(yield* query.where(plain), source).toEqual([{ id: 3 }]);
      expect(yield* query.where(declared), source).toEqual([{ id: 2 }]);
    }
  }).pipe(Effect.scoped, Effect.provide([Reactivity.layer, postgres])),
);

const citext = customType<{ data: string }>({ dataType: () => "citext" });

// Columns whose SQL equality differs from JavaScript's: numeric values arrive
// as decimal text, char values space padded, citext compares ignoring case and
// real rounds what it is compared with. An array equals no single value.
const ledger = pgTable("ledger", {
  id: text().primaryKey(),
  balance: numeric().notNull(),
  code: char({ length: 5 }).notNull(),
  handle: citext().notNull(),
  account: uuid().notNull(),
  rate: real().notNull(),
  tags: text().array().notNull(),
});

type Entry = Omit<typeof ledger.$inferSelect, "tags"> & { readonly tags: string };

const entry = Condition.make<Entry>();

const ledgerColumns: object = ledger;

// The columns the types take for the same values.
const comparableLedger = pgTable("ledger", {
  id: text().primaryKey(),
  balance: text().notNull(),
  code: text().notNull(),
  handle: text().notNull(),
  account: uuid().notNull(),
  rate: doublePrecision().notNull(),
  tags: text().notNull(),
});

// SAFETY: deliberately bypasses the type check the runtime check backs up.
const unchecked = ledgerColumns as typeof comparableLedger;

test("rejects columns whose SQL equality differs from JavaScript's", () => {
  expect(() => Drizzle.where(unchecked, entry.eq("balance", "1.00"))).toThrow(
    "Column balance (numeric) compares differently in PostgreSQL than in JavaScript",
  );
  expect(() => Drizzle.where(unchecked, entry.eq("code", "ab"))).toThrow(
    "Column code (char(5)) compares differently in PostgreSQL than in JavaScript",
  );
  expect(() => Drizzle.where(unchecked, entry.oneOf("handle", ["ada"]))).toThrow(
    "Column handle (citext) is a custom type, which Drizzle.comparable must declare",
  );
  // 0.5 has an exact real, and only refusing the column refuses it.
  expect(() => Drizzle.where(unchecked, entry.eq("rate", 0.5))).toThrow(
    "Column rate (real) compares differently in PostgreSQL than in JavaScript",
  );
  expect(() => Drizzle.where(unchecked, entry.eq("tags", "a"))).toThrow(
    "Column tags (text[]) compares differently in PostgreSQL than in JavaScript",
  );
});

test("rejects uuids PostgreSQL would read differently from how JavaScript compares them", () => {
  const canonical = "0190a5e2-0000-7000-8000-000000000001";

  expect(() => Drizzle.where(unchecked, entry.eq("account", canonical))).not.toThrow();
  expect(() => Drizzle.where(unchecked, entry.eq("account", canonical.toUpperCase()))).toThrow(
    `Column account cannot compare ${canonical.toUpperCase()}, which is not a lowercase and canonical uuid`,
  );
  expect(() => Drizzle.where(unchecked, entry.oneOf("account", ["{" + canonical + "}"]))).toThrow(
    "is not a lowercase and canonical uuid",
  );
  expect(() => Drizzle.where(unchecked, entry.eq("account", `${canonical} `))).toThrow(
    "is not a lowercase and canonical uuid",
  );
  expect(() => Drizzle.where(unchecked, entry.eq("account", `x${canonical}`))).toThrow(
    "is not a lowercase and canonical uuid",
  );
});

test("rejects a field without a column", () => {
  // As from a condition another version of the app serialized.
  const removed = new Condition.Eq({ field: "removed", value: "acme" });

  expect(() => Drizzle.where(rows, where.not(removed))).toThrow(
    "No column for condition field removed",
  );
});

const custom = <Value, Driver>(sqlType: string, toDriver: (value: Value) => Driver) =>
  customType<{ data: Value; driverData: Driver }>({ dataType: () => sqlType, toDriver })();

const profiles = pgTable("profiles", {
  handle: custom("citext", (value: string) => value),
  balance: custom("numeric(10, 2)", (value: string) => value),
  tag: custom("text", (value: string) => value.toLowerCase()).notNull(),
  account: custom("uuid", (value: string) => value).notNull(),
  aliases: custom("text[]", (value: string) => value),
  code: custom("CHARACTER VARYING(8)", (value: string) => value),
});

test("declares custom columns only as the SQL type they have", () => {
  expect(() => Drizzle.comparable(profiles.handle, "text")).toThrow(
    "Column handle is citext, not text",
  );
  expect(() => Drizzle.comparable(profiles.balance, "text")).toThrow(
    "Column balance is numeric(10, 2), not text",
  );
  expect(() => Drizzle.comparable(profiles.aliases, "text")).toThrow(
    "Column aliases is text[], not text",
  );
  expect(() => Drizzle.comparable(profiles.code, "varchar")).not.toThrow();
});

test("rejects values a custom column would store as another value", () => {
  const profile = Condition.make<{ readonly tag: string; readonly account: string }>();

  const columns = {
    tag: Drizzle.comparable(profiles.tag, "text"),
    account: Drizzle.comparable(profiles.account, "uuid"),
  };

  expect(() => Drizzle.where(columns, profile.oneOf("tag", ["ada"]))).not.toThrow();
  expect(() => Drizzle.where(columns, profile.oneOf("tag", ["ada", "Ada"]))).toThrow(
    "Column tag stores Ada as ada, which reads back as ada",
  );
  expect(() =>
    Drizzle.where(columns, profile.eq("account", "0190A5E2-0000-7000-8000-000000000001")),
  ).toThrow("is not a lowercase and canonical uuid");
});

const read = <Value, Driver>(
  sqlType: string,
  toDriver: (value: Value) => Driver,
  fromDriver: (stored: Driver) => Value,
) =>
  customType<{ data: Value; driverData: Driver }>({
    dataType: () => sqlType,
    toDriver,
    fromDriver,
  })();

const signed = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

const readings = pgTable("readings", {
  level: read("integer", Number, signed),
  depth: read("double precision", Number, signed),
  rounded: read(
    "bigint",
    (value: number) => BigInt(value) + 10n,
    (stored) => Number(stored - 10n),
  ),
  tens: read(
    "integer",
    (value: number) => value * 10,
    (stored) => Math.floor(stored / 10),
  ),
  coarse: read("double precision", (value: number) => value, Math.fround),
  folded: read(
    "text",
    (value: string) => value,
    (stored) => stored.toLowerCase(),
  ),
  shouted: read(
    "text",
    (value: string) => value,
    (stored) => stored.toUpperCase(),
  ),
  leading: read(
    "text",
    (value: string) => value,
    (stored) => stored.trimStart(),
  ),
  trailing: read(
    "varchar(20)",
    (value: string) => value,
    (stored) => stored.trimEnd(),
  ),
  tagged: read(
    "text",
    (value: string) => `u_${value}`,
    (stored) => stored.slice(2),
  ),
  marked: read(
    "text",
    (value: string) => `${value}_u`,
    (stored) => stored.slice(0, -2),
  ),
  prefix: read(
    "uuid",
    (value: string) => value,
    (stored) => `${stored.slice(0, -1)}0`,
  ),
  suffix: read(
    "uuid",
    (value: string) => value,
    (stored) => `0${stored.slice(1)}`,
  ),
  always: read(
    "boolean",
    (value: boolean) => value,
    () => true,
  ),
  strict: read(
    "integer",
    (value: number) => value,
    (stored) => {
      if (stored < 1) throw new Error("Out of range");

      return stored;
    },
  ),
});

const readingColumns = {
  level: Drizzle.comparable(readings.level, "integer"),
  depth: Drizzle.comparable(readings.depth, "double precision"),
  rounded: Drizzle.comparable(readings.rounded, "bigint"),
  tens: Drizzle.comparable(readings.tens, "integer"),
  coarse: Drizzle.comparable(readings.coarse, "double precision"),
  folded: Drizzle.comparable(readings.folded, "text"),
  shouted: Drizzle.comparable(readings.shouted, "text"),
  leading: Drizzle.comparable(readings.leading, "text"),
  trailing: Drizzle.comparable(readings.trailing, "varchar"),
  tagged: Drizzle.comparable(readings.tagged, "text"),
  marked: Drizzle.comparable(readings.marked, "text"),
  prefix: Drizzle.comparable(readings.prefix, "uuid"),
  suffix: Drizzle.comparable(readings.suffix, "uuid"),
  always: Drizzle.comparable(readings.always, "boolean"),
  strict: Drizzle.comparable(readings.strict, "integer"),
};

const reading = Condition.make<typeof readings.$inferSelect>();

test("rejects values that differ from others PostgreSQL finds equal", () => {
  const refuse = (
    condition: Condition.Condition<typeof readings.$inferSelect>,
    message: string,
  ) => {
    expect(() => Drizzle.where(readingColumns, condition)).toThrow(message);
    expect(() => Drizzle.where(readingColumns, reading.not(condition))).toThrow(message);
  };

  expect(() => Drizzle.where(readingColumns, reading.oneOf("level", ["0", "1"]))).not.toThrow();
  refuse(reading.eq("level", "-0"), "Column level stores -0 as 0, which reads back as 0");

  // PostgreSQL stores both zeros and finds them equal, but they read back as different strings.
  expect(() => Drizzle.where(readingColumns, reading.eq("depth", "1.5"))).not.toThrow();
  refuse(reading.eq("depth", "0"), "Column depth stores 0 as 0, which reads back as -0");
  refuse(reading.eq("depth", "-0"), "Column depth stores -0 as 0, which reads back as 0");
});

const canonical = (stored: string) => {
  const value = Number(stored);

  if (signed(value) !== stored) throw new Error("Not canonical");

  return value;
};

const stockColumns = {
  signed: read("text", signed, canonical),
  short: read("varchar(1)", signed, canonical),
  unsigned: read("text", String, canonical),
  capped: read(
    "smallint",
    (value: number) => value,
    (stored) => (stored === 1 ? 40_000 : stored),
  ),
  fraction: read(
    "integer",
    (value: number) => value,
    (stored) => (stored === 1 ? 0.5 : stored),
  ),
  wide: read(
    "bigint",
    (value: bigint) => value,
    (stored) => (stored === 1n ? 2n ** 64n : stored),
  ),
  code: read(
    "varchar(3)",
    (value: string) => value,
    (stored) => (stored === "a" ? "long" : stored),
  ),
  // Each cuts off one character of two UTF-16 units, by characters or by units.
  badge: read(
    "text",
    (value: string) => `😀${value}`,
    (stored) => Array.from(stored).slice(1).join(""),
  ),
  seal: read(
    "text",
    (value: string) => `${value}😀`,
    (stored) => Array.from(stored).slice(0, -1).join(""),
  ),
  badgeUnits: read(
    "text",
    (value: string) => `😀${value}`,
    (stored) => stored.slice(2),
  ),
  sealUnits: read(
    "text",
    (value: string) => `${value}😀`,
    (stored) => stored.slice(0, -2),
  ),
};

it.effect("selects what declared columns read as a value, or refuses the value", () =>
  Effect.gen(function* () {
    const client = yield* PgClient.make({ url: yield* PostgresContainer.database });

    const database = yield* PgDrizzle.makeWithDefaults().pipe(
      Effect.provideService(PgClient.PgClient, client),
    );

    const stock = pgTable("stock", { id: integer().primaryKey(), ...stockColumns });

    yield* client.unsafe(`create table stock (
      id integer primary key, signed text, short varchar(1), unsigned text, capped smallint,
      fraction integer, wide bigint, code varchar(3),
      badge text, seal text, "badgeUnits" text, "sealUnits" text
    )`);

    yield* client.unsafe(`insert into stock values
      (1, '0', '0', '0', 0, 0, 0, 'a', '😀ada', 'ada😀', '😀ada', 'ada😀'),
      (2, '-0', null, '-0', 1, 1, 1, 'b', '0ada', 'ada0', '😎ada', 'ada😎'),
      (3, '1', '1', '1', 2, 2, 2, null, '😀bob', 'bob😀', '😀bob', 'bob😀')`);

    const rows = yield* database.select().from(stock).orderBy(stock.id);

    const columns = {
      id: stock.id,
      signed: Drizzle.comparable(stock.signed, "text"),
      short: Drizzle.comparable(stock.short, "varchar"),
      unsigned: Drizzle.comparable(stock.unsigned, "text"),
      capped: Drizzle.comparable(stock.capped, "smallint"),
      fraction: Drizzle.comparable(stock.fraction, "integer"),
      wide: Drizzle.comparable(stock.wide, "bigint"),
      code: Drizzle.comparable(stock.code, "varchar"),
      badge: Drizzle.comparable(stock.badge, "text"),
      seal: Drizzle.comparable(stock.seal, "text"),
      badgeUnits: Drizzle.comparable(stock.badgeUnits, "text"),
      sealUnits: Drizzle.comparable(stock.sealUnits, "text"),
    };

    const item = Condition.make<typeof stock.$inferSelect>();

    // A row that reads as the value is one the negation must leave out.
    for (const { condition, matching } of [
      { condition: item.eq("signed", 0), matching: [1, 2] },
      { condition: item.eq("signed", -0), matching: [1, 2] },
      { condition: item.oneOf("signed", [-0, 1]), matching: [1, 2, 3] },
      { condition: item.eq("short", 1), matching: [3] },
      { condition: item.eq("unsigned", 1), matching: [3] },
      { condition: item.eq("capped", 2), matching: [3] },
      { condition: item.eq("code", "b"), matching: [2] },
    ])
      for (const [asked, expected] of [
        [condition, matching],
        [item.not(condition), [1, 2, 3].filter((id) => !matching.includes(id))],
      ] as const) {
        const selected = yield* database
          .select({ id: stock.id })
          .from(stock)
          .where(Drizzle.where(columns, asked))
          .orderBy(stock.id);

        expect(
          selected.map(({ id }) => id),
          inspect(asked, { depth: null }),
        ).toEqual(expected);
        expect(
          rows.flatMap((row) => (Condition.matches(asked, row) ? [row.id] : [])),
          inspect(asked, { depth: null }),
        ).toEqual(expected);
      }

    // A row reads as each of these, and the query could not find it.
    for (const { condition, matching, message } of [
      {
        condition: item.eq("short", 0),
        matching: [1],
        message: "Column short cannot hold -0, as which it stores 0",
      },
      {
        condition: item.oneOf("short", [1, -0]),
        matching: [1, 3],
        message: "Column short cannot hold -0, as which it stores -0",
      },
      {
        condition: item.eq("unsigned", 0),
        matching: [1, 2],
        message: "Column unsigned reads both 0 and -0 as 0",
      },
      {
        condition: item.eq("capped", 40_000),
        matching: [2],
        message: "Column capped cannot hold 40000, as which it stores 40000",
      },
      {
        condition: item.eq("fraction", 0.5),
        matching: [2],
        message: "Column fraction cannot hold 0.5, as which it stores 0.5",
      },
      {
        condition: item.eq("wide", 2n ** 64n),
        matching: [2],
        message: "Column wide cannot hold 18446744073709551616, as which",
      },
      {
        condition: item.eq("code", "long"),
        matching: [1],
        message: "Column code cannot hold long, as which it stores long",
      },
      {
        condition: item.eq("badge", "ada"),
        matching: [1, 2],
        message: "Column badge reads both 😀ada and",
      },
      {
        condition: item.eq("seal", "ada"),
        matching: [1, 2],
        message: "Column seal reads both ada😀 and",
      },
      {
        condition: item.eq("badgeUnits", "ada"),
        matching: [1, 2],
        message: "Column badgeUnits reads both 😀ada and",
      },
      {
        condition: item.eq("sealUnits", "ada"),
        matching: [1, 2],
        message: "Column sealUnits reads both ada😀 and",
      },
    ]) {
      expect(
        rows.flatMap((row) => (Condition.matches(condition, row) ? [row.id] : [])),
        message,
      ).toEqual(matching);

      for (const asked of [condition, item.not(condition)])
        expect(() => Drizzle.where(columns, asked), message).toThrow(message);
    }
  }).pipe(Effect.scoped, Effect.provide([Reactivity.layer, postgres])),
);

test("rejects values a custom column also reads from others it could store", () => {
  const refuse = (
    condition: Condition.Condition<typeof readings.$inferSelect>,
    message: string,
  ) => {
    expect(() => Drizzle.where(readingColumns, condition)).toThrow(message);
    expect(() => Drizzle.where(readingColumns, reading.not(condition))).toThrow(message);
  };

  expect(() =>
    Drizzle.where(readingColumns, reading.eq("rounded", Number.MAX_SAFE_INTEGER)),
  ).not.toThrow();
  refuse(
    reading.eq("rounded", 2 ** 53),
    "Column rounded reads both 9007199254741002 and 9007199254741003 as 9007199254740992",
  );
  refuse(reading.oneOf("tens", [2]), "Column tens reads both 20 and 21 as 2");
  refuse(reading.eq("coarse", 0.5), "Column coarse reads both 0.5 and");
  refuse(reading.eq("folded", "ada"), "Column folded reads both ada and ADA as ada");
  expect(() => Drizzle.where(readingColumns, reading.eq("folded", "42"))).not.toThrow();
  refuse(reading.eq("shouted", "ADA"), "Column shouted reads both ADA and ada as ADA");
  refuse(reading.eq("leading", "ada"), "Column leading reads both ada and  ada as ada");
  refuse(reading.eq("trailing", "ada"), "Column trailing reads both ada and ada  as ada");
  refuse(reading.eq("tagged", "ada"), "Column tagged reads both u_ada and 0_ada as ada");
  refuse(reading.eq("marked", "ada"), "Column marked reads both ada_u and ada_0 as ada");
  // A full column has no room for the space, so no row reads as this value too.
  expect(() => Drizzle.where(readingColumns, reading.eq("trailing", "a".repeat(20)))).not.toThrow();
  const zero = "00000000-0000-0000-0000-000000000000";

  refuse(reading.eq("prefix", zero), `Column prefix reads both ${zero} and ${zero.slice(0, -1)}1`);
  refuse(reading.eq("suffix", zero), `Column suffix reads both ${zero} and 1${zero.slice(1)}`);
  refuse(reading.eq("always", true), "Column always reads both true and false as true");

  // Not reading a neighbour at all is not reading it as the same value.
  expect(() => Drizzle.where(readingColumns, reading.eq("strict", 1))).not.toThrow();
});

test("looks for lost values on both sides of the one compared", () => {
  const rounding = (sqlType: "integer" | "double precision", round: (value: number) => number) =>
    read(
      sqlType,
      (value: number) => value * 2,
      (stored) => round(stored / 2),
    );

  const rounded = pgTable("rounded", {
    integerUp: rounding("integer", Math.ceil),
    integerDown: rounding("integer", Math.floor),
    doubleUp: rounding("double precision", Math.ceil),
    doubleDown: rounding("double precision", Math.floor),
    bigintUp: read(
      "bigint",
      (value: bigint) => value * 2n,
      (stored) => (stored + 1n) / 2n,
    ),
    bigintDown: read(
      "bigint",
      (value: bigint) => value * 2n,
      (stored) => stored / 2n,
    ),
  });

  const columns = {
    integerUp: Drizzle.comparable(rounded.integerUp, "integer"),
    integerDown: Drizzle.comparable(rounded.integerDown, "integer"),
    doubleUp: Drizzle.comparable(rounded.doubleUp, "double precision"),
    doubleDown: Drizzle.comparable(rounded.doubleDown, "double precision"),
    bigintUp: Drizzle.comparable(rounded.bigintUp, "bigint"),
    bigintDown: Drizzle.comparable(rounded.bigintDown, "bigint"),
  };

  const value = Condition.make<typeof rounded.$inferSelect>();

  for (const condition of [
    value.eq("integerUp", 3),
    value.eq("integerDown", 3),
    value.eq("doubleUp", 3),
    value.eq("doubleDown", 3),
    value.eq("doubleUp", 0),
    value.eq("doubleDown", 0),
    value.eq("bigintUp", 3n),
    value.eq("bigintDown", 3n),
  ])
    expect(() => Drizzle.where(columns, condition), inspect(condition)).toThrow("reads both");
});

test("rejects codecs that change what a custom column's fromDriver receives", () => {
  const counters = pgTable("counters", {
    exact: customType<{ data: bigint; driverData: bigint }>({
      dataType: () => "bigint",
      codec: "bigint",
    })(),
    // Drizzle reads the bigint as a number first, rounding it.
    rounded: customType<{ data: bigint; driverData: bigint }>({
      dataType: () => "bigint",
      codec: "bigint:number",
      fromDriver: BigInt,
    })(),
  });

  expect(() => Drizzle.comparable(counters.exact, "bigint")).not.toThrow();
  expect(() => Drizzle.comparable(counters.rounded, "bigint")).toThrow(
    "Column rounded has the codec bigint:number, not bigint's",
  );
});

test("rejects values missing from an enum, as rows may hold ones the schema lacks", () => {
  const stage = pgEnum("stage", ["idea", "outline"]);
  const drafts = pgTable("drafts", { stage: stage().notNull() });
  const draft = Condition.make<typeof drafts.$inferSelect>();

  // As from a condition another version of the app serialized.
  const added = new Condition.Eq({ field: "stage", value: "final" });

  expect(() => Drizzle.where(drafts, draft.eq("stage", "idea"))).not.toThrow();
  expect(() => Drizzle.where(drafts, draft.not(added))).toThrow(
    "Column stage cannot compare final, which is not a value of its enum",
  );
});
