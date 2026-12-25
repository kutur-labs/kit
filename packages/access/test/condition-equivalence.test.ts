import * as PgClient from "@effect/sql-pg/PgClient";
import { it } from "@effect/vitest";
import * as PostgresContainer from "@kutur-kit/testcontainers/PostgresContainer";
import { postgres } from "@kutur-kit/testcontainers/vitest";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api-postgres";
import { getColumns } from "drizzle-orm";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import {
  bigint,
  boolean,
  customType,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { Effect, Exit, Schema, SchemaTransformation } from "effect";
import * as Reactivity from "effect/reactivity/Reactivity";
import { expect } from "vitest";

import * as Drizzle from "../src/drizzle/postgres.ts";
import { Condition } from "../src/index.ts";

// Drizzle.where must select exactly the rows Condition.matches accepts, or a
// list would show what a check refuses or hide what it allows.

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

// PostgreSQL folds the name unless it is quoted.
const stage = pgEnum("Stage", ["idea", "Outline"]);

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
});

const columns = {
  ...getColumns(documents),
  creatorId: Drizzle.comparable(documents.creatorId, "uuid"),
  slug: Drizzle.comparable(documents.slug, "varchar"),
  unlisted: Drizzle.comparable(documents.unlisted, "boolean"),
  position: Drizzle.comparable(documents.position, "bigint"),
  weight: Drizzle.comparable(documents.weight, "double precision"),
};

type Document = typeof documents.$inferSelect;

const values = {
  workspaceId: ["acme", "globex", "ACME", "acme "],
  ownerId: ["ada", "bo", "O'Brien", ""],
  reviewerId: ["ada", "cy", null],
  status: ["draft", "published", "archived", "in_review"],
  confidential: [false, true],
  pinned: [true, false, null],
  title: ["Plans", "plans", "Zo\u00eb", "Zoe\u0308", "📄 Q3 %_report", "", " Plans "],
  priority: [0, 1, -1, 5, null],
  score: [0, 0.1 + 0.2, 0.3, -2.5, 1e21, Number.NaN],
  views: [0n, 9_007_199_254_740_993n, -5n, 42n],
  reads: [0, 1, 5_000_000_000],
  ref: ["0190a5e2-0000-7000-8000-000000000001", "ffffffff-ffff-4fff-bfff-ffffffffffff", null],
  code: ["acme", "a", "", null],
  stage: ["idea", "Outline"],
  creatorId: [
    CreatorId.make("crtr_0190a5e2000070008000000000000001"),
    CreatorId.make("crtr_ffffffffffff4fffbfffffffffffffff"),
    null,
  ],
  slug: ["plans", "Plans", 'a"b,{c}'].map((slug) => Slug.make(slug)),
  unlisted: [true, false],
  position: [0, -1_000, 5_000_000_000, null],
  weight: [0, 1, 0.1 + 0.2, Number.NaN],
} satisfies { readonly [K in keyof Omit<Document, "id">]: ReadonlyArray<Document[K]> };

// Values of the fields' types that their columns cannot hold, so no row has them.
const unstorable = {
  title: ["\ud800", "a\0"],
  priority: [1.4, 5_000_000_000],
  views: [2n ** 64n],
  reads: [1.4],
  code: ["acme-corp"],
} satisfies { readonly [K in keyof typeof values]?: ReadonlyArray<Document[K]> };

const hasUnstorable = (field: string): field is keyof typeof unstorable => field in unstorable;

const cycle = <A>(pool: ReadonlyArray<A>, index: number): A => {
  const position = index % pool.length;

  if (!(position in pool)) throw new Error("Pools are never empty");

  // SAFETY: position is an index of pool, checked above.
  return pool[position] as A;
};

// Strides coprime with every pool's size spread the combinations over the rows.
const rows: ReadonlyArray<Document> = Array.from({ length: 120 }, (_, index) => ({
  id: `d${String(index).padStart(3, "0")}`,
  workspaceId: cycle(values.workspaceId, index),
  ownerId: cycle(values.ownerId, index * 3),
  reviewerId: cycle(values.reviewerId, index * 7),
  status: cycle(values.status, index * 5),
  confidential: cycle(values.confidential, index * 11),
  pinned: cycle(values.pinned, index * 13),
  title: cycle(values.title, index * 17),
  priority: cycle(values.priority, index * 19),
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
  ["bigints beyond 2^53", where.eq("views", 9_007_199_254_740_993n)],
  ["negative bigints", where.oneOf("views", [-5n, 42n])],
  ["integers next to fractions", where.oneOf("score", [0, 0.3])],
  ["fractions no integer column holds", where.oneOf("priority", [1.4])],
  ["bigints out of range", where.oneOf("views", [2n ** 64n, 42n])],
  ["integers of different sizes", where.oneOf("reads", [1, 5_000_000_000])],
  ["strings longer than the column", where.oneOf("code", ["acme-corp"])],
  ["enum values", where.oneOf("stage", ["Outline"])],
  ["encoded ids", where.eq("creatorId", CreatorId.make("crtr_0190a5e2000070008000000000000001"))],
  ["encoded ids in a list, including unknown", where.oneOf("creatorId", values.creatorId.slice(1))],
  ["anything but an encoded id", where.not(where.eq("creatorId", cycle(values.creatorId, 1)))],
  ["values encoded to others of their type", where.eq("unlisted", true)],
  ["values encoded to another type", where.oneOf("position", [0, 5_000_000_000])],
  ["all", where.all()],
  ["none", where.none()],
  ["empty and, empty or", where.or(where.and(), where.and(where.or()))],
  ["negated empty or", where.not(where.or())],
];

// A small seeded generator, so failures reproduce.
const random = (seed: number) => {
  let state = seed;

  return (bound: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;

    return state % bound;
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
      : where.oneOf(field, Array.from({ length: next(4) }, pick) as never);
  }

  const children = () => Array.from({ length: next(4) }, () => generate(next, depth - 1));

  if (kind === 2) return where.and(...children());

  if (kind === 3) return where.or(...children());

  if (kind === 4) return where.not(generate(next, depth - 1));

  return next(2) === 0 ? where.all() : where.none();
};

const next = random(20_261_016);

const generated = Array.from(
  { length: 400 },
  (_, index) => [`generated #${index}`, generate(next, 4)] as const,
);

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

  yield* Effect.forEach(statements, (statement) => client.unsafe(statement), { discard: true });
  yield* database.insert(documents).values([...rows]);

  return (condition: Condition.Condition<Document>) =>
    database
      .select({ id: documents.id })
      .from(documents)
      .where(Drizzle.where(columns, condition))
      .orderBy(documents.id)
      .pipe(Effect.map((selected) => selected.map(({ id }) => id)));
}).pipe(Effect.provide(Reactivity.layer));

const matching = (condition: Condition.Condition<Document>) =>
  rows.flatMap((row) => (Condition.matches(condition, row) ? [row.id] : []));

it.effect(
  "selects in PostgreSQL exactly the rows each condition matches in memory",
  () =>
    Effect.gen(function* () {
      const select = yield* seeded;

      for (const [name, condition] of [...policies, ...generated])
        expect(yield* select(condition), name).toEqual(matching(condition));
    }).pipe(Effect.scoped, Effect.provide(postgres)),
  60_000,
);

it.effect("handles membership lists longer than PostgreSQL's parameter limit", () =>
  Effect.gen(function* () {
    const select = yield* seeded;

    const shared = Array.from({ length: 70_000 }, (_, index) => `s${index}`).concat([
      "d001",
      "d050",
    ]);

    expect(yield* select(where.oneOf("id", shared))).toEqual(["d001", "d050"]);
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);

// Not supported yet. Each test below states the behaviour we want and fails
// today; `fails` passes while it does, and fails once the behaviour exists.

// Each comparison is a parameter, and @effect/sql-pg sends at most 65535.
it.effect.fails("selects with more separate comparisons than the parameter limit", () =>
  Effect.gen(function* () {
    const select = yield* seeded;

    const shared = Array.from({ length: 70_000 }, (_, index) => where.eq("id", `s${index}`));

    // Only the outcome, as the failed query would print all of its parameters.
    const exit = yield* select(where.or(...shared, where.eq("id", "d001"))).pipe(Effect.exit);

    expect(Exit.isSuccess(exit) ? exit.value : "failed").toEqual(["d001"]);
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);

// Translation recurses once per level, so thousands of levels overflow the stack.
it.effect.fails("selects with deeply nested conditions", () =>
  Effect.gen(function* () {
    const select = yield* seeded;

    const deep = Array.from({ length: 5_000 }).reduce<Condition.Condition<Document>>(
      (condition) => where.not(where.not(condition)),
      where.eq("id", "d001"),
    );

    expect(yield* select(deep)).toEqual(["d001"]);
  }).pipe(Effect.scoped, Effect.provide(postgres)),
);
