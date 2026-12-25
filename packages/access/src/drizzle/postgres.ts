import { and, type Column, is, isNull, or, type SQL, sql } from "drizzle-orm";
import { PgEnumColumn, PgEnumObjectColumn } from "drizzle-orm/pg-core";
import * as Data from "effect/Data";
import * as Match from "effect/Match";
import * as Predicate from "effect/Predicate";

import * as Condition from "../Condition.ts";

/**
 * Column kinds whose SQL equality is JavaScript's, so a query selects exactly
 * the rows Condition.matches accepts. Excluded: numeric (decimal text), real
 * (rounds what it is compared with), char (space padded) and string-mode
 * bigints. Custom types hide theirs, so `comparable` declares them.
 */
type Comparable =
  | "string"
  | "string enum"
  | "string uuid"
  | "number int16"
  | "number int32"
  | "number int53"
  | "bigint int64"
  | "boolean"
  | "number double";

type Scalar = NonNullable<Condition.Value>;

/** How a SQL type stores the values PostgreSQL's driver sends and returns. */
interface Stored {
  readonly type: SQL;
  /** What `accepts` requires, for errors. */
  readonly expected: string;
  readonly accepts: Predicate.Refinement<unknown, Scalar>;
  /**
   * Whether a column of the type can hold an accepted value. One it cannot hold
   * equals no row, but casting it to the type could round it to one that does.
   */
  readonly holds: (value: Scalar) => boolean;
}

const stored = <A extends Scalar>(
  type: SQL,
  expected: string,
  accepts: Predicate.Refinement<unknown, A>,
  holds: (value: A) => boolean = () => true,
): Stored => ({ type, expected, accepts, holds: (value) => accepts(value) && holds(value) });

// PostgreSQL refuses NUL, and clients send lone surrogates as U+FFFD.
const isStorableText = (value: string) => !value.includes("\0") && !/\p{Surrogate}/u.test(value);

const integer = (type: string, bits: number) =>
  stored(
    sql.raw(type),
    "a number",
    Predicate.isNumber,
    (value) => Number.isInteger(value) && value >= -(2 ** (bits - 1)) && value < 2 ** (bits - 1),
  );

const canonicalUuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

// PostgreSQL reads uuids in any case and writes them lowercase.
const isCanonicalUuid = (value: unknown): value is string =>
  Predicate.isString(value) && canonicalUuid.test(value);

const types = {
  text: stored(sql.raw("text"), "a string", Predicate.isString, isStorableText),
  // Without its length, as a cast to a length truncates.
  varchar: stored(sql.raw("varchar"), "a string", Predicate.isString, isStorableText),
  uuid: stored(sql.raw("uuid"), "a lowercase and canonical uuid", isCanonicalUuid),
  smallint: integer("smallint", 16),
  integer: integer("integer", 32),
  bigint: stored(
    sql.raw("bigint"),
    "a bigint",
    Predicate.isBigInt,
    (value) => BigInt.asIntN(64, value) === value,
  ),
  boolean: stored(sql.raw("boolean"), "a boolean", Predicate.isBoolean),
  "double precision": stored(sql.raw("double precision"), "a number", Predicate.isNumber),
} satisfies Record<keyof DriverTypes, Stored>;

const bigintAsNumber = stored(
  sql.raw("bigint"),
  "a number",
  Predicate.isNumber,
  Number.isSafeInteger,
);

// char shares text's dataType and numeric's bigint mode shares bigint's, so
// the runtime check names column classes.
const builtIn: ReadonlyMap<string, Stored> = new Map([
  ["PgText", types.text],
  ["PgVarchar", types.varchar],
  ["PgUUID", types.uuid],
  ["PgSmallInt", types.smallint],
  ["PgInteger", types.integer],
  ["PgBigInt53", bigintAsNumber],
  ["PgBigInt64", types.bigint],
  ["PgBoolean", types.boolean],
  ["PgDoublePrecision", types["double precision"]],
]);

const storedBy = (column: Column): Stored | undefined => {
  if (is(column, PgEnumColumn) || is(column, PgEnumObjectColumn)) {
    const names: ReadonlySet<string> = new Set(column.enumValues);

    // The enum itself renders quoted and with its schema.
    return stored(sql`${column.enum}`, "a string", Predicate.isString, (value) => names.has(value));
  }

  return builtIn.get(column.columnType);
};

/** The SQL types a custom column can be compared as, with the values its `toDriver` must return. */
export interface DriverTypes {
  readonly text: string;
  readonly varchar: string;
  readonly uuid: string;
  readonly smallint: number;
  readonly integer: number;
  readonly bigint: bigint;
  readonly boolean: boolean;
  readonly "double precision": number;
}

// The names PostgreSQL has for each type.
const spellings: Readonly<Record<keyof DriverTypes, ReadonlyArray<string>>> = {
  text: ["text"],
  varchar: ["varchar", "character varying"],
  uuid: ["uuid"],
  smallint: ["smallint", "int2"],
  integer: ["integer", "int", "int4"],
  bigint: ["bigint", "int8"],
  boolean: ["boolean", "bool"],
  "double precision": ["double precision", "float8"],
};

/** A SQL type as `spellings` has it: in lowercase and without a length. */
const nameOf = (sqlType: string) => sqlType.toLowerCase().replace(/\s*\(\s*\d+\s*\)$/, "");

type CustomColumn<Driver> = Column & {
  readonly dataType: "custom";
  readonly _: {
    readonly data: Scalar;
    readonly driverParam: Driver;
  };
};

class Declared extends Data.Class<{ readonly column: Column; readonly stored: Stored }> {}

/** A custom column declared comparable. The phantom member ties it to the values it encodes. */
export type ComparableColumn<Value> = Declared & { readonly "~value"?: (value: Value) => void };

/**
 * Declares that a `customType` column can be compared, and as which SQL type.
 * Values are encoded with the column's `toDriver`.
 *
 * Declare only columns whose `fromDriver` reads different stored values as
 * different values. One that ignores case, for example, reads rows as equal
 * that the query keeps apart, and nothing detects it. The opposite, a
 * `toDriver` that maps different values to one, fails when `where` encodes a
 * value that does not read back as itself.
 */
export const comparable = <
  const S extends keyof DriverTypes,
  C extends CustomColumn<DriverTypes[S]>,
>(
  column: C,
  sqlType: S,
): ComparableColumn<C["_"]["data"]> => {
  if (!spellings[sqlType].includes(nameOf(column.getSQLType())))
    throw new Error(`Column ${column.name} is ${column.getSQLType()}, not ${sqlType}`);

  return new Declared({ column, stored: types[sqlType] });
};

/**
 * A comparable column for every field a condition over `T` can compare; a
 * Drizzle table without custom columns qualifies.
 */
export type Columns<T> = {
  readonly [K in Condition.Field<T>]:
    | (Column & { readonly dataType: Comparable })
    | ComparableColumn<NonNullable<T[K]>>;
};

/** Translates a condition, such as a PermissionFilter's, into a PostgreSQL `where` clause. */
export const where = <T>(columns: Columns<T>, condition: Condition.Condition<T>): SQL => {
  const byField = new Map<string, Column | Declared>(Object.entries(columns));

  const resolve = (field: string) => {
    const found = byField.get(field);

    if (found === undefined) throw new Error(`No column for condition field ${field}`);

    if (found instanceof Declared) return found;

    const known = storedBy(found);

    if (known === undefined)
      throw new Error(
        found.dataType === "custom"
          ? `Column ${field} (${found.getSQLType()}) is a custom type, which Drizzle.comparable must declare`
          : `Column ${field} (${found.getSQLType()}) compares differently in PostgreSQL than in JavaScript`,
      );

    return { column: found, stored: known };
  };

  const listed = (field: string, values: ReadonlyArray<Condition.Value>) => {
    const { column, stored: target } = resolve(field);

    const parameters = values.flatMap((value) => {
      if (value === null) return [];

      const encoded: unknown = column.mapToDriverValue(value);

      if (!target.accepts(encoded))
        throw new Error(
          `Column ${field} cannot compare ${String(encoded)}, which is not ${target.expected}`,
        );

      const decoded: unknown = column.mapFromDriverValue(encoded);

      // Rows holding the encoded value would be selected without matching.
      if (!Condition.matches(new Condition.Eq({ field, value }), { [field]: decoded }))
        throw new Error(
          `Column ${field} stores ${String(value)} as ${String(encoded)}, which reads back as ${String(decoded)}`,
        );

      if (!target.holds(encoded)) return [];

      // As text, since @effect/sql-pg types array elements one by one and
      // refuses integers next to fractions.
      return [Predicate.isNumber(encoded) ? String(encoded) : encoded];
    });

    if (parameters.length === 0) return sql`false`;

    // One array parameter however long the list: @effect/sql-pg sends at
    // most 32767 parameters per statement.
    return parameters.length === 1
      ? sql`${column} = ${sql.param(parameters[0])}::${target.type}`
      : sql`${column} = any(${sql.param(parameters)}::${target.type}[])`;
  };

  const compare = (field: string, values: ReadonlyArray<Condition.Value>): SQL => {
    const found = listed(field, values);

    // SQL equality never matches NULL, while Condition.matches finds null in the list.
    return values.includes(null) ? (or(found, isNull(resolve(field).column)) ?? found) : found;
  };

  const translate: (node: Condition.Node) => SQL = Match.type<Condition.Node>().pipe(
    Match.tagsExhaustive({
      All: () => sql`true`,
      None: () => sql`false`,
      Eq: ({ field, value }) => compare(field, [value]),
      OneOf: ({ field, values }) => compare(field, values),
      And: ({ conditions }) => and(sql`true`, ...conditions.map(translate)) ?? sql`true`,
      Or: ({ conditions }) => or(sql`false`, ...conditions.map(translate)) ?? sql`false`,
      // Comparisons with NULL columns are NULL, which WHERE, AND and OR treat as
      // false like Condition.matches does; NOT would keep it NULL, so negate with
      // IS NOT TRUE instead.
      Not: ({ condition: inner }) => sql`(${translate(inner)}) is not true`,
    }),
  );

  return translate(condition);
};
