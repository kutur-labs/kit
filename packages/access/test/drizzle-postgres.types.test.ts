import { bigint, char, customType, numeric, pgTable, real, text } from "drizzle-orm/pg-core";
import { Schema } from "effect";
import { expectTypeOf, it } from "vitest";

import * as Drizzle from "../src/drizzle/postgres.ts";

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
