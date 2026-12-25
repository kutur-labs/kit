import { inspect } from "node:util";

import * as PgClient from "@effect/sql-pg/PgClient";
import { it } from "@effect/vitest";
import * as PostgresContainer from "@kutur-kit/testcontainers/PostgresContainer";
import { postgres } from "@kutur-kit/testcontainers/vitest";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api-postgres";
import { getColumns, sql } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import {
  bigint,
  bigserial,
  boolean,
  customType,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  serial,
  smallint,
  smallserial,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { Effect, Exit, Predicate, Schema, SchemaTransformation } from "effect";
import * as Reactivity from "effect/reactivity/Reactivity";
import { expect, it as test } from "vitest";

import * as Drizzle from "../src/drizzle/postgres.ts";
import { Condition } from "../src/index.ts";

// Drizzle.where must select exactly the rows Condition.matches accepts, or a
// list would show what a check refuses or hide what it allows. The rows matched
// in memory are those the driver returns, not those inserted.

const CreatorId = Schema.TemplateLiteral(["crtr_", Schema.String]).pipe(Schema.brand("CreatorId"));

const Slug = Schema.String.pipe(Schema.brand("Slug"));

const CreatorIdFromUuid = Schema.String.check(Schema.isUUID()).pipe(
  Schema.decodeTo(
    CreatorId,
    SchemaTransformation.transform({
      decode: (stored) => `crtr_${stored.replaceAll("-", "")}` as const,
      encode: (id) =>
        id.slice("crtr_".length).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"),
    }),
  ),
);

/** A column of a schema's decoded values, as apps declare them for branded and prefixed ids. */
const schemaColumn = <Value, Driver>(schema: Schema.Codec<Value, Driver>, sqlType: string) =>
  customType<{ data: Value; driverData: Driver }>({
    dataType: () => sqlType,
    toDriver: Schema.encodeSync(schema),
    fromDriver: Schema.decodeSync(schema),
  })();

const negated = customType<{ data: boolean; driverData: boolean }>({
  dataType: () => "boolean",
  toDriver: (value) => !value,
  fromDriver: (stored) => !stored,
});

const offset = customType<{ data: number; driverData: bigint }>({
  dataType: () => "bigint",
  toDriver: (value) => BigInt(value) + 1_000n,
  fromDriver: (stored) => Number(stored - 1_000n),
});

const halved = customType<{ data: number; driverData: number }>({
  dataType: () => "double precision",
  toDriver: (value) => value / 2,
  fromDriver: (stored) => stored * 2,
});

/** A column that writes any value but refuses to read those its SQL type cannot hold. */
const strict = <Value>(schema: Schema.Codec<Value>, sqlType: string) =>
  customType<{ data: Value; driverData: Value }>({
    dataType: () => sqlType,
    fromDriver: Schema.decodeSync(schema),
  })();

const Int32 = Schema.Int.check(Schema.isBetween({ minimum: -(2 ** 31), maximum: 2 ** 31 - 1 }));

const Int64 = Schema.BigInt.check(
  Schema.isBetweenBigInt({ minimum: -(2n ** 63n), maximum: 2n ** 63n - 1n }),
);

// Without NUL, and counting characters as PostgreSQL does.
const Label = Schema.String.check(Schema.isPattern(/^[^\0]{0,4}$/u));

// PostgreSQL folds the name unless it is quoted.
const stage = pgEnum("Stage", [
  "idea",
  "Outline",
  "Final Cut",
  "outline ",
  "NULL",
  'say "{a,b}\\"',
]);

const documents = pgTable("documents", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  ownerId: text("owner_id").notNull(),
  reviewerId: text("reviewer_id"),
  status: text().notNull(),
  confidential: boolean().notNull(),
  pinned: boolean(),
  title: text().notNull(),
  priority: integer(),
  rank: smallint(),
  score: doublePrecision().notNull(),
  views: bigint({ mode: "bigint" }).notNull(),
  reads: bigint({ mode: "number" }).notNull(),
  ref: uuid(),
  code: varchar({ length: 4 }),
  stage: stage().notNull(),
  creatorId: schemaColumn(CreatorIdFromUuid, "uuid"),
  slug: schemaColumn(Slug, "character varying(8)").notNull(),
  unlisted: negated().notNull(),
  position: offset(),
  weight: halved().notNull(),
  shelf: smallserial().notNull(),
  invoice: serial().notNull(),
  ticket: bigserial({ mode: "number" }).notNull(),
  revision: bigserial({ mode: "bigint" }).notNull(),
  receipt: strict(Int32, "serial").notNull(),
  edition: strict(Int64, "bigint").notNull(),
  label: strict(Label, "varchar(4)"),
});

const columns = {
  ...getColumns(documents),
  creatorId: Drizzle.comparable(documents.creatorId, "uuid"),
  slug: Drizzle.comparable(documents.slug, "varchar"),
  unlisted: Drizzle.comparable(documents.unlisted, "boolean"),
  position: Drizzle.comparable(documents.position, "bigint"),
  weight: Drizzle.comparable(documents.weight, "double precision"),
  receipt: Drizzle.comparable(documents.receipt, "integer"),
  edition: Drizzle.comparable(documents.edition, "bigint"),
  label: Drizzle.comparable(documents.label, "varchar"),
};

type Document = typeof documents.$inferSelect;

const values = {
  workspaceId: ["acme", "globex", "ACME", "acme "],
  ownerId: ["ada", "bo", "O'Brien", ""],
  reviewerId: ["ada", "cy", null],
  status: ["draft", "published", "archived", "in_review"],
  confidential: [false, true],
  pinned: [true, false, null],
  title: [
    "Plans",
    "plans",
    "Zo\u00eb",
    "Zoe\u0308",
    "📄 Q3 %_report",
    "",
    " Plans ",
    "Plans\n",
    "NULL",
    'C:\\new {"a", b}',
  ],
  priority: [0, 1, -1, 5, 2 ** 31 - 1, -(2 ** 31), null],
  rank: [0, 1, 2 ** 15 - 1, -(2 ** 15), null],
  score: [
    0,
    -0,
    0.1 + 0.2,
    0.3,
    -2.5,
    1e21,
    Number.NaN,
    Infinity,
    -Infinity,
    Number.MIN_VALUE,
    -Number.MAX_VALUE,
    // The smallest double that is not subnormal, and one of 17 digits.
    2 ** -1022,
    1.7976931348623155e308,
  ],
  views: [0n, 9_007_199_254_740_993n, -5n, 42n, -(2n ** 63n), 2n ** 63n - 1n],
  reads: [0, 1, 5_000_000_000, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER],
  ref: ["0190a5e2-0000-7000-8000-000000000001", "ffffffff-ffff-4fff-bfff-ffffffffffff", null],
  code: ["acme", "Acme", "a", "a   ", "", null],
  stage: ["idea", "Outline", "Final Cut", "outline ", "NULL", 'say "{a,b}\\"'],
  creatorId: [
    CreatorId.make("crtr_0190a5e2000070008000000000000001"),
    CreatorId.make("crtr_ffffffffffff4fffbfffffffffffffff"),
    null,
  ],
  slug: ["plans", "Plans", 'a"b,{c}'].map((slug) => Slug.make(slug)),
  unlisted: [true, false],
  position: [0, -1_000, 5_000_000_000, null],
  weight: [0, -0, 1, 0.1 + 0.2, Number.NaN],
  // Sequences count from 1, but the columns take any integer of their size.
  shelf: [1, 0, -(2 ** 15), 2 ** 15 - 1],
  invoice: [1, 2, -(2 ** 31), 2 ** 31 - 1],
  ticket: [1, 5_000_000_000, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER],
  revision: [1n, 9_007_199_254_740_993n, -(2n ** 63n), 2n ** 63n - 1n],
  receipt: [1, 2, 3, 2 ** 31 - 1],
  edition: [1n, 2n, 2n ** 63n - 1n, -(2n ** 63n)],
  label: ["acme", "a", "📄📄📄📄", "a   ", null],
} satisfies { readonly [K in keyof Omit<Document, "id">]: ReadonlyArray<Document[K]> };

// Values of the fields' types that their columns cannot hold, so no row has them.
// Declared columns refuse such values instead.
const unstorable = {
  title: ["\ud800", "a\0"],
  priority: [1.4, 5_000_000_000, 2 ** 31, -(2 ** 31) - 1, Number.NaN],
  rank: [0.5, 2 ** 15, -(2 ** 15) - 1],
  views: [2n ** 63n, -(2n ** 64n)],
  reads: [1.4, Number.NaN, Infinity],
  code: ["acme-corp", "a    "],
  shelf: [1.4, 2 ** 15, -(2 ** 15) - 1],
  invoice: [1.4, 5_000_000_000, 2 ** 31, Number.NaN],
  ticket: [1.4, Number.NaN, -Infinity],
  revision: [2n ** 63n, -(2n ** 63n) - 1n],
} satisfies { readonly [K in keyof typeof values]?: ReadonlyArray<Document[K]> };

const hasUnstorable = (field: string): field is keyof typeof unstorable => field in unstorable;

// Stored next to each other, and read by number mode as 2^53, 2^53 and 2^63.
const unsafeReads = ["9007199254740992", "9007199254740993", "9223372036854775807"];

const cycle = <A>(pool: ReadonlyArray<A>, index: number): A => {
  const position = index % pool.length;

  if (!(position in pool)) throw new Error("Pools are never empty");

  // SAFETY: position is an index of pool, checked above.
  return pool[position] as A;
};

// Strides coprime with every pool's size spread the combinations over the rows.
const inserted: ReadonlyArray<Document> = Array.from({ length: 120 }, (_, index) => ({
  id: `d${String(index).padStart(3, "0")}`,
  workspaceId: cycle(values.workspaceId, index),
  ownerId: cycle(values.ownerId, index * 3),
  reviewerId: cycle(values.reviewerId, index * 7),
  status: cycle(values.status, index * 5),
  confidential: cycle(values.confidential, index * 11),
  pinned: cycle(values.pinned, index * 13),
  title: cycle(values.title, index * 17),
  priority: cycle(values.priority, index * 19),
  rank: cycle(values.rank, index * 71),
  score: cycle(values.score, index * 23),
  views: cycle(values.views, index * 29),
  reads: cycle(values.reads, index * 67),
  ref: cycle(values.ref, index * 31),
  code: cycle(values.code, index * 37),
  stage: cycle(values.stage, index * 41),
  creatorId: cycle(values.creatorId, index * 43),
  slug: cycle(values.slug, index * 47),
  unlisted: cycle(values.unlisted, index * 53),
  position: cycle(values.position, index * 59),
  weight: cycle(values.weight, index * 61),
  shelf: cycle(values.shelf, index * 73),
  invoice: cycle(values.invoice, index * 79),
  ticket: cycle(values.ticket, index * 83),
  revision: cycle(values.revision, index * 89),
  receipt: cycle(values.receipt, index * 97),
  edition: cycle(values.edition, index * 101),
  label: cycle(values.label, index * 103),
}));

const where = Condition.make<Document>();

const member = (user: string, workspaces: ReadonlyArray<string>) =>
  where.and(
    where.oneOf("workspaceId", workspaces),
    where.not(where.eq("status", "archived")),
    where.or(
      where.eq("status", "published"),
      where.eq("ownerId", user),
      where.and(where.eq("status", "draft"), where.not(where.eq("confidential", true))),
    ),
  );

const policies: ReadonlyArray<readonly [string, Condition.Condition<Document>]> = [
  ["a member's documents", member("ada", ["acme", "globex"])],
  ["a member with no workspaces", member("ada", [])],
  [
    "a review queue: assigned to me or unassigned, and not my own",
    where.and(
      where.eq("status", "in_review"),
      where.or(where.eq("reviewerId", "cy"), where.eq("reviewerId", null)),
      where.not(where.eq("ownerId", "cy")),
    ),
  ],
  ["documents not reviewed by me, including unassigned", where.not(where.eq("reviewerId", "ada"))],
  ["reviewers among a list that includes unassigned", where.oneOf("reviewerId", ["cy", null])],
  ["anything but unassigned", where.not(where.oneOf("reviewerId", [null]))],
  ["not pinned, where unknown counts as not pinned", where.not(where.eq("pinned", true))],
  ["explicitly unpinned only", where.eq("pinned", false)],
  ["priorities other than urgent, including none", where.not(where.oneOf("priority", [5]))],
  [
    "an agent restricted to documents it was shared",
    where.and(member("bo", ["acme"]), where.oneOf("id", ["d001", "d004", "d040", "d999"])),
  ],
  [
    "neither archived nor confidential, written as a negated disjunction",
    where.not(where.or(where.eq("status", "archived"), where.eq("confidential", true))),
  ],
  ["double negation", where.not(where.not(where.eq("workspaceId", "acme")))],
  ["exact strings: quotes, case, accents, spaces, emoji", where.oneOf("ownerId", ["O'Brien", ""])],
  ["case and trailing spaces differ", where.oneOf("workspaceId", ["ACME", "acme "])],
  ["composed and decomposed accents differ", where.eq("title", "Zo\u00eb")],
  ["LIKE wildcards are literal", where.eq("title", "📄 Q3 %_report")],
  ["empty string is not unknown", where.eq("title", "")],
  ["inexact floats compare exactly", where.eq("score", 0.1 + 0.2)],
  ["large floats", where.eq("score", 1e21)],
  ["NaN equals NaN, as in SQL", where.eq("score", Number.NaN)],
  ["anything but NaN", where.not(where.oneOf("score", [Number.NaN]))],
  ["uuids, including unknown", where.oneOf("ref", ["0190a5e2-0000-7000-8000-000000000001", null])],
  ["zero priority is not unknown", where.eq("priority", 0)],
  ["anything but the largest safe number", where.not(where.eq("reads", Number.MAX_SAFE_INTEGER))],
  ["bigints beyond 2^53", where.eq("views", 9_007_199_254_740_993n)],
  ["negative bigints", where.oneOf("views", [-5n, 42n])],
  ["integers next to fractions", where.oneOf("score", [0, 0.3])],
  ["fractions no integer column holds", where.oneOf("priority", [1.4])],
  ["bigints out of range", where.oneOf("views", [2n ** 64n, 42n])],
  ["integers of different sizes", where.oneOf("reads", [1, 5_000_000_000])],
  ["strings longer than the column", where.oneOf("code", ["acme-corp"])],
  ["anything but a string longer than the column", where.not(where.eq("code", "acme-corp"))],
  ["several lengths of string", where.oneOf("code", ["acme", "a", "acme-corp"])],
  ["enum values", where.oneOf("stage", ["Outline"])],
  ["several enum values", where.oneOf("stage", ["Outline", "Final Cut"])],
  ["encoded ids", where.eq("creatorId", CreatorId.make("crtr_0190a5e2000070008000000000000001"))],
  ["encoded ids in a list, including unknown", where.oneOf("creatorId", values.creatorId)],
  ["anything but an encoded id", where.not(where.eq("creatorId", cycle(values.creatorId, 1)))],
  ["encoded strings that differ in case", where.oneOf("slug", values.slug.slice(1))],
  ["values encoded to others of their type", where.eq("unlisted", true)],
  ["values encoded to another type", where.oneOf("position", [0, 5_000_000_000])],
  ["empty lists over a column with unknowns", where.oneOf("code", [])],
  ["neither listed nor unknown", where.not(where.oneOf("code", ["acme", null]))],
  ["the largest and smallest integers", where.oneOf("priority", [2 ** 31 - 1, -(2 ** 31)])],
  ["the largest and smallest small integers", where.oneOf("rank", [2 ** 15 - 1, -(2 ** 15)])],
  ["just past the small integers", where.oneOf("rank", [2 ** 15, -(2 ** 15) - 1])],
  ["just past the integers", where.oneOf("priority", [2 ** 31, -(2 ** 31) - 1])],
  ["the smallest and largest doubles", where.oneOf("score", [Number.MIN_VALUE, -Number.MAX_VALUE])],
  ["infinities of one sign", where.eq("score", -Infinity)],
  ["trailing spaces the column keeps", where.eq("code", "a   ")],
  ["trailing spaces past the column's length", where.eq("code", "a    ")],
  ["the word NULL next to unknown", where.oneOf("title", ["NULL", "Plans\n"])],
  ["enum values that differ in case and spaces", where.oneOf("stage", ["Outline", "NULL"])],
  ["quotes, braces and backslashes in lists", where.oneOf("stage", ["idea", 'say "{a,b}\\"'])],
  ["one serial number", where.eq("invoice", 1)],
  ["serial numbers of each size", where.or(where.eq("shelf", 0), where.eq("ticket", 1))],
  ["serial numbers next to fractions", where.oneOf("invoice", [2, 1.4, 2 ** 31])],
  ["bigint serial numbers beyond 2^53", where.oneOf("revision", [1n, 9_007_199_254_740_993n])],
  ["anything but a serial number out of range", where.not(where.eq("shelf", 2 ** 15))],
  ["characters outside the basic plane", where.eq("label", "📄📄📄📄")],
  ["all", where.all()],
  ["none", where.none()],
  ["empty and, empty or", where.or(where.and(), where.and(where.or()))],
  ["negated empty or", where.not(where.or())],
];

// A small seeded generator (mulberry32), so failures reproduce. Math.imul keeps
// 32 bits, where a plain product would lose the low ones and repeat itself.
const random = (seed: number) => {
  let state = seed;

  return (bound: number) => {
    state = (state + 0x6d_2b_79_f5) | 0;

    let mixed = Math.imul(state ^ (state >>> 15), state | 1);

    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    return ((mixed ^ (mixed >>> 14)) >>> 0) % bound;
  };
};

// SAFETY: values has exactly these keys.
const fields = Object.keys(values) as ReadonlyArray<keyof typeof values>;

const generate = (
  next: (bound: number) => number,
  depth: number,
): Condition.Condition<Document> => {
  const kind = next(depth === 0 ? 2 : 6);

  if (kind < 2) {
    const field = cycle(fields, next(fields.length));

    const pool: ReadonlyArray<unknown> = [
      ...values[field],
      ...(hasUnstorable(field) ? unstorable[field] : []),
    ];

    const pick = () => pool[next(pool.length)];

    // SAFETY: values pairs each field with values of that field's type.
    return kind === 0
      ? where.eq(field, pick() as never)
      : where.oneOf(field, Array.from({ length: next(6) }, pick) as never);
  }

  const children = () => Array.from({ length: 1 + next(3) }, () => generate(next, depth - 1));

  if (kind === 2) return where.and(...children());

  if (kind === 3) return where.or(...children());

  if (kind === 4) return where.not(generate(next, depth - 1));

  return next(2) === 0 ? where.all() : where.none();
};

const next = random(20_261_016);

const shown = (condition: Condition.Node) => inspect(condition, { depth: null });

// Distinct, as small conditions such as `all()` come up often.
const generated = [
  ...new Map(
    Array.from({ length: 1_000 }, () => generate(next, 4)).map((condition) => [
      shown(condition),
      condition,
    ]),
  ).values(),
].slice(0, 400);

const nodesOf = (node: Condition.Node): ReadonlyArray<Condition.Node> => {
  if (Predicate.isTagged(node, "Not")) return [node, ...nodesOf(node.condition)];

  if (Predicate.isTagged(node, "And") || Predicate.isTagged(node, "Or"))
    return [node, ...node.conditions.flatMap((child) => nodesOf(child))];

  return [node];
};

test("generates different conditions of every kind, over every field", () => {
  expect(generated).toHaveLength(400);

  const nodes = generated.flatMap((condition) => nodesOf(condition));

  const several = (tag: "And" | "Or") =>
    nodes.filter((node) => Predicate.isTagged(node, tag) && node.conditions.length > 1);

  expect(several("And").length).toBeGreaterThan(50);
  expect(several("Or").length).toBeGreaterThan(50);

  const negations = nodes.flatMap((node) => (Predicate.isTagged(node, "Not") ? [node] : []));

  expect(negations.length).toBeGreaterThan(50);
  expect(negations.some(({ condition }) => Predicate.isTagged(condition, "Not"))).toBe(true);

  const lists = nodes.flatMap((node) => (Predicate.isTagged(node, "OneOf") ? [node] : []));

  const compared = (matches: (values: ReadonlyArray<Condition.Value>) => boolean) =>
    fields.filter((field) => lists.some((list) => list.field === field && matches(list.values)));

  // Several values are sent as an array, whose cast differs from a single one's.
  expect(
    compared((list) => new Set(list.filter((value) => value !== null)).size > 1),
    "fields compared with several values",
  ).toEqual(fields);

  expect(
    compared((list) => list.length > 1 && list.includes(null)),
    "fields compared with null among others",
  ).toEqual(fields.filter((field) => new Set<unknown>(values[field]).has(null)));
});

const seeded = Effect.gen(function* () {
  const client = yield* PgClient.make({ url: yield* PostgresContainer.database });

  const database = yield* PgDrizzle.makeWithDefaults().pipe(
    Effect.provideService(PgClient.PgClient, client),
  );

  const statements = yield* Effect.promise(async () =>
    generateMigration(
      await generateDrizzleJson({}),
      await generateDrizzleJson({ stage, documents }),
    ),
  );

  yield* Effect.forEach(
    [
      ...statements,
      // Text whose own equality ignores case, which Drizzle's types do not show.
      `create collation nocase (provider = icu, locale = 'und-u-ks-level2', deterministic = false)`,
      `alter table documents
        alter column workspace_id type text collate nocase,
        alter column title type text collate nocase,
        alter column code type varchar(4) collate nocase,
        alter column slug type varchar(8) collate nocase`,
      // Before the rows, as PostgreSQL does not use an index made after their updates while an
      // older transaction is open, such as one of another test's database.
      `create index on documents (title)`,
    ],
    (statement) => client.unsafe(statement),
    { discard: true },
  );

  yield* database.insert(documents).values([...inserted]);

  yield* Effect.forEach(
    unsafeReads,
    (stored, index) =>
      client.unsafe(
        `update documents set reads = ${stored} where id = '${cycle(inserted, index).id}'`,
      ),
    { discard: true },
  );

  const rows = yield* database.select().from(documents).orderBy(documents.id);

  const query = (condition: Condition.Condition<Document>) =>
    database
      .select({ id: documents.id })
      .from(documents)
      .where(Drizzle.where(columns, condition))
      .orderBy(documents.id);

  return {
    database,
    query,
    select: (condition: Condition.Condition<Document>) =>
      query(condition).pipe(Effect.map((selected) => selected.map(({ id }) => id))),
    matching: (condition: Condition.Condition<Document>) =>
      rows.flatMap((row) => (Condition.matches(condition, row) ? [row.id] : [])),
  };
}).pipe(Effect.provide(Reactivity.layer));

it.effect(
  "selects in PostgreSQL exactly the rows each condition matches in memory",
  () =>
    Effect.gen(function* () {
      const { select, matching } = yield* seeded;

      const conditions = [
        ...policies,
        ...generated.map((condition, index) => [`generated #${index}`, condition] as const),
      ];

      // Also negated, where a comparison that finds too little finds too much.
      for (const [name, condition] of conditions) {
        expect(yield* select(condition), name).toEqual(matching(condition));

        const negation = where.not(condition);

        expect(yield* select(negation), `not ${name}`).toEqual(matching(negation));
      }
    }).pipe(Effect.scoped, Effect.provide(postgres)),
  60_000,
);

it.effect("refuses numbers that name several bigints", () =>
  Effect.gen(function* () {
    const { database, matching, query } = yield* seeded;

    const [stored] = yield* database
      .select({ reads: documents.reads })
      .from(documents)
      .where(sql`${documents.reads} = 9007199254740993`);

    // Two rows read as the same number, so the number cannot choose between them.
    expect(stored).toEqual({ reads: 2 ** 53 });
    expect(matching(where.eq("reads", 2 ** 53))).toHaveLength(2);

    for (const condition of [
      where.eq("reads", 2 ** 53),
      where.not(where.eq("reads", 2 ** 53)),
      where.oneOf("reads", [1, -(2 ** 53)]),
      where.not(where.oneOf("reads", [2 ** 63, 1])),
      where.eq("reads", 1e300),
      where.eq("ticket", 2 ** 53),
      where.not(where.oneOf("ticket", [1, -(2 ** 53)])),
    ])
      expect(() => query(condition)).toThrow("is not a safe integer");
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);

test("refuses values that a declared column cannot hold", () => {
  for (const condition of [
    where.eq("receipt", 1.4),
    where.oneOf("receipt", [1, 2 ** 31]),
    where.eq("edition", 2n ** 63n),
    where.eq("edition", -(2n ** 63n) - 1n),
    where.eq("label", "acme-corp"),
    where.eq("label", "a    "),
    where.eq("label", "a\0"),
    where.eq("label", "\ud800"),
  ])
    for (const asked of [condition, where.not(condition)])
      expect(() => Drizzle.where(columns, asked), shown(asked)).toThrow("cannot hold");
});

it.effect("finds text with the index of its column, whatever its collation", () =>
  Effect.gen(function* () {
    const { database, query } = yield* seeded;

    const plans = yield* database.transaction(
      Effect.fn(function* (transaction) {
        yield* transaction.execute(sql`set local enable_seqscan = off`);

        return yield* Effect.forEach(
          [
            where.eq("title", "Plans"),
            where.oneOf("title", ["Plans", "plans"]),
            where.oneOf("id", ["d001", "d002"]),
          ],
          (condition) => transaction.execute(sql`explain ${query(condition)}`),
        );
      }),
    );

    for (const plan of plans) expect(inspect(plan)).toContain("Index Cond");
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);

it.effect(
  "handles membership lists longer than PostgreSQL's parameter limit",
  () =>
    Effect.gen(function* () {
      const { select } = yield* seeded;

      const shared = Array.from({ length: 70_000 }, (_, index) => `s${index}`).concat([
        "d001",
        "d050",
      ]);

      expect(yield* select(where.oneOf("id", shared))).toEqual(["d001", "d050"]);
    }).pipe(Effect.scoped, Effect.provide(postgres)),
  60_000,
);

// Not supported yet. Each test below states the behaviour we want and fails
// today; `fails` passes while it does, and fails once the behaviour exists.

// Each comparison has its own parameters, and a statement at most 65535.
it.effect.fails(
  "selects with more separate comparisons than the parameter limit",
  () =>
    Effect.gen(function* () {
      const { select } = yield* seeded;

      const shared = Array.from({ length: 70_000 }, (_, index) => where.eq("id", `s${index}`));

      // Only the outcome, as the failed query would print all of its parameters.
      const exit = yield* select(where.or(...shared, where.eq("id", "d001"))).pipe(Effect.exit);

      expect(Exit.isSuccess(exit) ? exit.value : "failed").toEqual(["d001"]);
    }).pipe(Effect.scoped, Effect.provide(postgres)),
  60_000,
);

// Translation recurses once per level, so thousands of levels overflow the stack.
it.effect.fails("selects with deeply nested conditions", () =>
  Effect.gen(function* () {
    const { select } = yield* seeded;

    const deep = Array.from({ length: 5_000 }).reduce<Condition.Condition<Document>>(
      (condition) => where.not(where.not(condition)),
      where.eq("id", "d001"),
    );

    expect(yield* select(deep)).toEqual(["d001"]);
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);
