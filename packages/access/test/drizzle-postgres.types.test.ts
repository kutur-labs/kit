import { type ColumnType, eq, getColumns, sql } from "drizzle-orm";
import { int as mysqlInt, mysqlTable } from "drizzle-orm/mysql-core";
import {
  alias,
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  char,
  customType,
  integer,
  numeric,
  type PgColumn,
  type PgColumnBaseConfig,
  pgEnum,
  pgMaterializedView,
  pgSchema,
  pgTable,
  pgView,
  QueryBuilder,
  real,
  serial,
  smallserial,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { Schema } from "effect";
import { expectTypeOf, it } from "vitest";

import * as Drizzle from "../src/drizzle/postgres.ts";
import { Condition } from "../src/index.ts";

const citext = customType<{ data: string }>({ dataType: () => "citext" });

it("accepts only columns whose SQL equality is JavaScript's", () => {
  const comparable = pgTable("comparable", { id: text().primaryKey() });

  expectTypeOf(comparable).toExtend<Drizzle.Columns<typeof comparable.$inferSelect>>();

  const decimals = pgTable("decimals", { id: text().primaryKey(), value: numeric().notNull() });
  const handles = pgTable("handles", { id: text().primaryKey(), value: citext().notNull() });

  const counters = pgTable("counters", {
    id: text().primaryKey(),
    value: bigint({ mode: "string" }).notNull(),
  });

  const measures = pgTable("measures", { id: text().primaryKey(), value: real().notNull() });

  expectTypeOf(measures).not.toExtend<Drizzle.Columns<typeof measures.$inferSelect>>();
  expectTypeOf(decimals).not.toExtend<Drizzle.Columns<typeof decimals.$inferSelect>>();
  expectTypeOf(handles).not.toExtend<Drizzle.Columns<typeof handles.$inferSelect>>();
  expectTypeOf(counters).not.toExtend<Drizzle.Columns<typeof counters.$inferSelect>>();
});

it("does not tell char from text in types, leaving it to the runtime check", () => {
  const padded = pgTable("padded", { id: char({ length: 5 }).primaryKey() });

  expectTypeOf(padded).toExtend<Drizzle.Columns<typeof padded.$inferSelect>>();
});

const ThingId = Schema.String.pipe(Schema.brand("ThingId"));

const CreatorId = Schema.String.pipe(Schema.brand("CreatorId"));

const branded = <Id extends string>(id: Schema.Codec<Id, string>) =>
  customType<{ data: Id; driverData: string }>({
    dataType: () => "uuid",
    toDriver: Schema.encodeSync(id),
    fromDriver: Schema.decodeSync(id),
  })();

const things = pgTable("things", {
  id: branded(ThingId).primaryKey(),
  creatorId: branded(CreatorId),
  meta: customType<{ data: { readonly pages: number }; driverData: string }>({
    dataType: () => "jsonb",
    toDriver: JSON.stringify,
  })(),
  pages: customType<{ data: number; driverData: number }>({ dataType: () => "integer" })(),
  owners: branded(CreatorId).array(),
  handle: customType<{ data: string }>({ dataType: () => "text" })(),
  title: text(),
});

type Thing = Pick<typeof things.$inferSelect, "id" | "creatorId">;

it("accepts a custom column once it is declared comparable, for the values it encodes", () => {
  const id = Drizzle.comparable(things.id, "uuid");
  const creatorId = Drizzle.comparable(things.creatorId, "uuid");

  expectTypeOf({ id, creatorId }).toExtend<Drizzle.Columns<Thing>>();
  expectTypeOf(things).not.toExtend<Drizzle.Columns<Thing>>();
  expectTypeOf({ id: creatorId, creatorId }).not.toExtend<Drizzle.Columns<Thing>>();
  expectTypeOf({ id }).not.toExtend<Drizzle.Columns<{ readonly id: string }>>();
});

it("declares custom columns only as SQL types whose equality is JavaScript's", () => {
  // Never called: the runtime check refuses most of these too.
  const refused = () => {
    // @ts-expect-error -- numeric compares by value, not by text
    Drizzle.comparable(things.id, "numeric");
    // @ts-expect-error -- char pads
    Drizzle.comparable(things.id, "char");
    // @ts-expect-error -- citext ignores case
    Drizzle.comparable(things.id, "citext");
    // @ts-expect-error -- an integer column's driver takes numbers
    Drizzle.comparable(things.pages, "text");
    // @ts-expect-error -- objects have no equality in conditions
    Drizzle.comparable(things.meta, "text");
    // @ts-expect-error -- an array column holds several values
    Drizzle.comparable(things.owners, "uuid");
    // @ts-expect-error -- the custom type does not state its driverData
    Drizzle.comparable(things.handle, "text");
    // @ts-expect-error -- built-in columns need no declaration
    Drizzle.comparable(things.title, "text");
  };

  expectTypeOf(refused).toBeFunction();
});

it("declares a custom column as one SQL type", () => {
  const refused = (
    either: "uuid" | "integer",
    alike: "uuid" | "text",
    every: keyof Drizzle.DriverTypes,
  ) => {
    // @ts-expect-error -- an integer column's driver takes numbers
    Drizzle.comparable(things.id, either);
    // @ts-expect-error -- the values of both are strings, but the column has one type
    Drizzle.comparable(things.id, alike);
    // @ts-expect-error -- the column has one type
    Drizzle.comparable(things.id, every);
  };

  expectTypeOf(refused).toBeFunction();
});

const status = pgEnum("status", ["draft", "published"]);

const members = pgTable("members", {
  id: text().primaryKey(),
  nickname: text(),
  age: integer().notNull(),
  scores: integer().array().notNull(),
  invoice: serial().notNull(),
  shelf: smallserial().notNull(),
  ticket: bigserial({ mode: "number" }).notNull(),
  revision: bigserial({ mode: "bigint" }).notNull(),
  account: uuid().notNull(),
  active: boolean().notNull(),
  creatorId: text().$type<typeof CreatorId.Type>().notNull(),
  role: text({ enum: ["owner", "guest"] }).notNull(),
  status: status().notNull(),
  slug: customType<{ data: string; driverData: string }>({ dataType: () => "text" })().notNull(),
});

it("accepts every column whose values are the field's", () => {
  type Member = Omit<typeof members.$inferSelect, "slug">;

  expectTypeOf(members).toExtend<Drizzle.Columns<Member>>();
  expectTypeOf(alias(members, "other")).toExtend<Drizzle.Columns<Member>>();
  expectTypeOf(getColumns(members)).toExtend<Drizzle.Columns<Member>>();
});

it("refuses columns whose values are not the field's", () => {
  expectTypeOf({ name: members.id }).toExtend<Drizzle.Columns<{ readonly name: string }>>();
  expectTypeOf({ name: members.age }).not.toExtend<Drizzle.Columns<{ readonly name: string }>>();
  expectTypeOf({ count: members.age }).toExtend<Drizzle.Columns<{ readonly count: number }>>();
  expectTypeOf({ count: members.id }).not.toExtend<Drizzle.Columns<{ readonly count: number }>>();
  expectTypeOf({ count: members.revision }).not.toExtend<
    Drizzle.Columns<{ readonly count: number }>
  >();
  expectTypeOf({ count: members.scores }).not.toExtend<
    Drizzle.Columns<{ readonly count: number }>
  >();

  const other = mysqlTable("other", { count: mysqlInt().notNull() });

  expectTypeOf(other).not.toExtend<Drizzle.Columns<{ readonly count: number }>>();
});

it("refuses nullable columns for fields that are never null", () => {
  expectTypeOf({ name: members.nickname }).not.toExtend<
    Drizzle.Columns<{ readonly name: string }>
  >();
  expectTypeOf({ name: members.nickname }).toExtend<
    Drizzle.Columns<{ readonly name: string | null }>
  >();
  expectTypeOf({ name: members.id }).toExtend<Drizzle.Columns<{ readonly name: string | null }>>();

  const creatorId = Drizzle.comparable(things.creatorId, "uuid");
  const slug = Drizzle.comparable(members.slug, "text");

  expectTypeOf({ creatorId }).not.toExtend<
    Drizzle.Columns<{ readonly creatorId: typeof CreatorId.Type }>
  >();
  expectTypeOf({ slug }).toExtend<Drizzle.Columns<{ readonly slug: string }>>();
  expectTypeOf({ slug }).toExtend<Drizzle.Columns<{ readonly slug: string | null }>>();
});

it("refuses a custom column of any string for a field of some strings", () => {
  const slug = Drizzle.comparable(members.slug, "text");

  expectTypeOf({ id: slug }).not.toExtend<Drizzle.Columns<{ readonly id: typeof ThingId.Type }>>();
  expectTypeOf({ role: slug }).not.toExtend<
    Drizzle.Columns<{ readonly role: "owner" | "guest" }>
  >();
});

it("translates conditions only over columns that take every value of the field", () => {
  const where = Condition.make<{
    readonly id: typeof ThingId.Type;
    readonly role: "owner" | "guest";
    readonly note: string;
  }>().all();

  const accepted = { id: members.id, role: members.role, note: members.id };

  const checked = () => {
    Drizzle.where(accepted, where);
    // A text column says nothing about which strings it holds.
    Drizzle.where({ ...accepted, role: members.id }, where);
    Drizzle.where({ ...accepted, id: Drizzle.comparable(things.id, "uuid") }, where);
    // @ts-expect-error -- the column has another entity's ids
    Drizzle.where({ ...accepted, id: members.creatorId }, where);
    // @ts-expect-error -- the column has other values
    Drizzle.where({ ...accepted, role: members.status }, where);
    // @ts-expect-error -- the enum lacks most strings, for which the runtime check throws
    Drizzle.where({ ...accepted, note: members.status }, where);
    // @ts-expect-error -- the column may be null
    Drizzle.where({ ...accepted, note: members.nickname }, where);
    // @ts-expect-error -- the column has numbers
    Drizzle.where({ ...accepted, note: members.age }, where);
    // @ts-expect-error -- `role` has no column
    Drizzle.where({ id: members.id, note: members.id }, where);
  };

  expectTypeOf(checked).toBeFunction();
});

it("refuses columns whose type hides which values they take", () => {
  type Target = { readonly id: typeof ThingId.Type; readonly role: "owner" | "guest" };

  const where = Condition.make<Target>().all();

  const guests = pgTable("guests", {
    id: text().$type<typeof ThingId.Type>().notNull(),
    role: text({ enum: ["guest"] }).notNull(),
  });

  const checked = (isOther: boolean) => {
    const annotated: Drizzle.Columns<Target> = { id: members.creatorId, role: members.role };

    // @ts-expect-error -- `id` is another entity's, which the annotation hides
    Drizzle.where(annotated, where);
    Drizzle.where({ id: members.id, role: members.role } satisfies Drizzle.Columns<Target>, where);

    // @ts-expect-error -- the type argument alone would skip the check of the columns
    Drizzle.where<Target>({ id: members.creatorId, role: members.role }, where);

    // @ts-expect-error -- one of the columns has another entity's ids
    Drizzle.where({ id: isOther ? members.creatorId : guests.id, role: members.role }, where);
    // @ts-expect-error -- one of the columns lacks a value
    Drizzle.where({ id: members.id, role: isOther ? guests.role : members.role }, where);
    Drizzle.where({ id: members.id, role: isOther ? members.id : members.role }, where);
  };

  expectTypeOf(checked).toBeFunction();
});

it("refuses built-in columns through any type wider than theirs", () => {
  type Target = { readonly id: typeof ThingId.Type; readonly role: "owner" | "guest" };

  type Member<K extends keyof Target> = Exclude<
    Drizzle.Columns<Target>[K],
    Drizzle.ComparableColumn<Target[K], true>
  >;

  type Wide<Data> = PgColumn<
    ColumnType,
    PgColumnBaseConfig & {
      readonly dataType: "string" | "string enum";
      readonly data: Data;
      readonly notNull: true;
    }
  >;

  const where = Condition.make<Target>().all();
  const accepted = { id: members.id, role: members.role };

  const refused = (isOther: boolean, columns: Drizzle.Columns<Target>) => {
    const id: Member<"id"> = members.creatorId;
    const role: Member<"role"> = members.status;
    const anyText: Wide<string> = members.creatorId;

    const roles: Wide<Target["role"]> = pgTable("guests", {
      role: text({ enum: ["guest"] }).notNull(),
    }).role;

    Drizzle.where(accepted, where);
    // @ts-expect-error -- the column has another entity's ids, hidden by the member of `Columns`
    Drizzle.where({ ...accepted, id }, where);
    // @ts-expect-error -- the column has other values
    Drizzle.where({ ...accepted, role }, where);
    // @ts-expect-error -- the column has another entity's ids, hidden by a type for any text
    Drizzle.where({ ...accepted, id: anyText }, where);
    // @ts-expect-error -- the column lacks a value that its type claims
    Drizzle.where({ ...accepted, role: roles }, where);
    // @ts-expect-error -- one of the columns hides its values
    Drizzle.where({ ...accepted, id: isOther ? id : members.id }, where);

    if ("_" in columns.id)
      // @ts-expect-error -- narrowing leaves the member of `Columns`
      Drizzle.where({ ...accepted, id: columns.id }, where);

    // Declared columns have exactly the field's values, whatever type they pass through.
    if (!("_" in columns.id)) Drizzle.where({ ...accepted, id: columns.id }, where);
  };

  expectTypeOf(refused).toBeFunction();
});

it("refuses columns of another brand however a program picks them", () => {
  type Target = { readonly id: typeof ThingId.Type };

  const where = Condition.make<Target>().all();

  const other = pgSchema("archive").table("members", {
    id: text().$type<typeof CreatorId.Type>().notNull(),
  });

  const refused = (isOther: boolean, any: AnyPgColumn, key: "id" | "creatorId") => {
    // @ts-expect-error -- one of the tables has another entity's ids
    Drizzle.where(isOther ? members : other, where);
    // @ts-expect-error -- the column could be any of the database
    Drizzle.where({ id: any }, where);
    // @ts-expect-error -- one of the columns has another entity's ids
    Drizzle.where({ id: members[key] }, where);
    // @ts-expect-error -- explicit type arguments hide the values as an annotation does
    Drizzle.where<Target, Drizzle.Columns<Target>>(other, where);

    // @ts-expect-error -- the caller may give any column
    return <C extends AnyPgColumn>(id: C) => Drizzle.where({ id }, where);
  };

  expectTypeOf(refused).toBeFunction();
});

it("refuses columns through annotations that leave some of their metadata open", () => {
  type Target = { readonly id: typeof ThingId.Type };

  const where = Condition.make<Target>().all();

  type Text = {
    readonly data: string;
    readonly dataType: "string";
    readonly notNull: true;
    readonly isAutoincrement: false;
  };

  type Whole = Text & {
    readonly hasDefault: false;
    readonly isPrimaryKey: false;
    readonly hasRuntimeDefault: false;
    readonly enumValues: undefined;
    readonly generated: undefined;
    readonly identity: undefined;
  };

  type Anything = ReturnType<typeof JSON.parse>;

  type Open<T> = PgColumn<ColumnType, PgColumnBaseConfig & Omit<Whole, keyof T> & T>;

  const refused = (
    text: AnyPgColumn<Text>,
    anyColumn: AnyPgColumn<Whole>,
    nothingOpen: Open<{}>,
    defaults: Open<{ readonly hasDefault: boolean }>,
    keys: Open<{ readonly isPrimaryKey: boolean }>,
    runtimeDefaults: Open<{ readonly hasRuntimeDefault: boolean }>,
    enums: Open<{ readonly enumValues: string[] | undefined }>,
    anyEnums: Open<{ readonly enumValues: Anything }>,
    generated: Open<{ readonly generated: unknown }>,
    identities: Open<{ readonly identity: "always" | undefined }>,
    kinds: Open<{ readonly dataType: "string" | "string uuid" }>,
    anyKind: Open<{ readonly dataType: Anything }>,
    anyData: Open<{ readonly data: Anything }>,
  ) => {
    const annotated: AnyPgColumn<Text> = members.creatorId;

    // @ts-expect-error -- the column has another entity's ids, which the annotation hides
    Drizzle.where({ id: annotated }, where);
    // @ts-expect-error -- most of the metadata is open
    Drizzle.where({ id: text }, where);
    // @ts-expect-error -- `AnyPgColumn` itself is for columns of any kind
    Drizzle.where({ id: anyColumn }, where);
    // @ts-expect-error -- `hasDefault` is open
    Drizzle.where({ id: defaults }, where);
    // @ts-expect-error -- `isPrimaryKey` is open
    Drizzle.where({ id: keys }, where);
    // @ts-expect-error -- `hasRuntimeDefault` is open
    Drizzle.where({ id: runtimeDefaults }, where);
    // @ts-expect-error -- `enumValues` is open
    Drizzle.where({ id: enums }, where);
    // @ts-expect-error -- `enumValues` is open
    Drizzle.where({ id: anyEnums }, where);
    // @ts-expect-error -- `generated` is open
    Drizzle.where({ id: generated }, where);
    // @ts-expect-error -- `identity` is open
    Drizzle.where({ id: identities }, where);
    // @ts-expect-error -- the column has one of two kinds
    Drizzle.where({ id: kinds }, where);
    // @ts-expect-error -- the column has any kind
    Drizzle.where({ id: anyKind }, where);
    // @ts-expect-error -- the column has any values
    Drizzle.where({ id: anyData }, where);

    // All of it is as Drizzle states it, so nothing shows that the type was written by hand.
    Drizzle.where({ id: nothingOpen }, where);
  };

  expectTypeOf(refused).toBeFunction();
});

it("refuses to declare a custom column through an annotation that adds values to it", () => {
  const admins = pgTable("admins", {
    role: customType<{ data: "admin"; driverData: string }>({ dataType: () => "text" })().notNull(),
  });

  const checked = () => {
    const wide: AnyPgColumn<{
      readonly data: "admin" | "member";
      readonly dataType: "custom";
      readonly driverParam: string;
      readonly notNull: true;
      readonly isAutoincrement: false;
    }> = admins.role;

    Drizzle.comparable(admins.role, "text");
    // @ts-expect-error -- the column lacks a value that its type claims
    Drizzle.comparable(wide, "text");
  };

  expectTypeOf(checked).toBeFunction();
});

it("refuses built-in columns for fields whose values are of several kinds", () => {
  const mixed = pgTable("mixed", {
    name: text().$type<string | number>().notNull(),
    count: integer().$type<string | number>().notNull(),
    flag: boolean().$type<boolean | string>().notNull(),
    either: customType<{ data: string | number; driverData: string }>({
      dataType: () => "text",
      toDriver: String,
    })().notNull(),
  });

  type Mixed = { readonly value: string | number };

  expectTypeOf({ value: mixed.name }).not.toExtend<Drizzle.Columns<Mixed>>();
  expectTypeOf({ value: mixed.count }).not.toExtend<Drizzle.Columns<Mixed>>();
  expectTypeOf({ value: members.id }).not.toExtend<Drizzle.Columns<Mixed>>();
  expectTypeOf({ value: mixed.flag }).not.toExtend<
    Drizzle.Columns<{ readonly value: boolean | string }>
  >();
  expectTypeOf({ value: Drizzle.comparable(mixed.either, "text") }).toExtend<
    Drizzle.Columns<Mixed>
  >();
});

it("accepts columns whose values PostgreSQL or Drizzle fills in", () => {
  const filled = pgTable("filled", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    code: varchar({ length: 4 })
      .$defaultFn(() => "new")
      .unique()
      .notNull(),
    parent: integer()
      .references((): AnyPgColumn => filled.id)
      .notNull(),
    total: integer()
      .generatedAlwaysAs(sql`1`)
      .notNull(),
  });

  type Target = Pick<typeof filled.$inferSelect, "id" | "code" | "parent" | "total">;

  const checked = () => Drizzle.where(filled, Condition.make<Target>().all());

  expectTypeOf(checked).toBeFunction();
});

it("accepts columns of every table, view and subquery that Drizzle types", () => {
  type Target = { readonly id: string; readonly role: "owner" | "guest" };

  const where = Condition.make<Target>().all();
  const query = new QueryBuilder().select({ id: members.id, role: members.role }).from(members);
  const view = pgView("shown").as(query);
  const materialized = pgMaterializedView("kept").as(query);

  const existing = pgView("known", {
    id: text().notNull(),
    role: text({ enum: ["owner", "guest"] }).notNull(),
  }).existing();

  const checked = (name: string) => {
    Drizzle.where(pgTable(name, { id: text().notNull(), role: text().notNull() }), where);
    Drizzle.where(view, where);
    Drizzle.where(materialized, where);
    Drizzle.where(existing, where);
    Drizzle.where(alias(view, "other"), where);
    Drizzle.where(query.as("sub"), where);

    const joined = new QueryBuilder()
      .select({ id: members.id, title: things.title })
      .from(members)
      .leftJoin(things, eq(things.title, members.id))
      .as("joined");

    const titles = Condition.make<{ readonly title: string | null }>().all();

    Drizzle.where(joined, titles);
    // @ts-expect-error -- the join leaves the title out of some rows
    Drizzle.where(joined, Condition.make<{ readonly title: string }>().all());
  };

  expectTypeOf(checked).toBeFunction();
});

it("declares one custom column at a time, of the type its table gives it", () => {
  const passes = pgTable("passes", {
    owner: customType<{ data: "owner"; driverData: string }>({
      dataType: () => "text",
    })().notNull(),
    guest: customType<{ data: "guest"; driverData: string }>({
      dataType: () => "text",
    })().notNull(),
    other: customType<{ data: "guest"; driverData: string }>({ dataType: () => "text" })(),
  });

  type Wide = PgColumn<
    ColumnType,
    PgColumnBaseConfig & {
      readonly dataType: "custom";
      readonly data: "owner" | "guest";
      readonly driverParam: string;
      readonly notNull: true;
    }
  >;

  const guests = Condition.make<{ readonly role: "guest" }>().all();

  const checked = (isOther: boolean) => {
    const wide: Wide = passes.owner;

    // @ts-expect-error -- each column has one of the values
    Drizzle.comparable(isOther ? passes.owner : passes.guest, "text");
    // @ts-expect-error -- one of the columns can be null
    Drizzle.comparable(isOther ? passes.other : passes.guest, "text");
    // @ts-expect-error -- the column has fewer values than its type says
    Drizzle.comparable(wide, "text");

    const [owner, guest] = [
      Drizzle.comparable(passes.owner, "text"),
      Drizzle.comparable(passes.guest, "text"),
    ];

    Drizzle.where({ role: guest }, guests);
    // @ts-expect-error -- one of the declared columns has another value
    Drizzle.where({ role: isOther ? owner : guest }, guests);

    const untagged: Pick<typeof owner, "column" | "stored"> = owner;

    // @ts-expect-error -- the type no longer says which values the column has
    Drizzle.where({ role: untagged }, guests);
  };

  expectTypeOf(checked).toBeFunction();
});

it("refuses a column of another kind that claims the field's values", () => {
  const claims = pgTable("claims", {
    name: integer().$type<string>().notNull(),
    count: text().$type<number>().notNull(),
    total: integer().$type<number>().notNull(),
  });

  expectTypeOf({ name: claims.name }).not.toExtend<Drizzle.Columns<{ readonly name: string }>>();
  expectTypeOf({ count: claims.count }).not.toExtend<Drizzle.Columns<{ readonly count: number }>>();
  expectTypeOf({ count: claims.total }).toExtend<Drizzle.Columns<{ readonly count: number }>>();
});

it("lets a function over any target pass its columns on", () => {
  const page = <T, C extends Drizzle.Columns<T>>(
    columns: Drizzle.AcceptingColumns<T, C>,
    condition: Condition.Condition<T>,
  ) => Drizzle.where<T, C>(columns, condition);

  const where = Condition.make<{ readonly id: typeof ThingId.Type }>();

  const checked = () => {
    page({ id: members.id }, where.all());
    // @ts-expect-error -- the column has another entity's ids
    page({ id: members.creatorId }, where.all());
  };

  expectTypeOf(checked).toBeFunction();
});
