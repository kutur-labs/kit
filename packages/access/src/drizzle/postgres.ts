import type * as Condition from "../Condition.ts";

import { and, type ColumnType, is, isNull, type IsUnion, or, type SQL, sql } from "drizzle-orm";
import {
  type PgColumn,
  type PgColumnBaseConfig,
  PgEnumColumn,
  PgEnumObjectColumn,
} from "drizzle-orm/pg-core";
import * as Data from "effect/Data";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { isValue, same } from "../internal/value.ts";

type Scalar = NonNullable<Condition.Value>;

type Column = PgColumn<ColumnType>;

/** How a SQL type stores the values PostgreSQL's driver sends and returns. */
interface Stored {
  readonly type: SQL;
  /** What `accepts` requires, for errors. */
  readonly expected: string;
  readonly accepts: Predicate.Refinement<unknown, Scalar>;
  /**
   * Whether a column of the type can hold an accepted value. No row reads as one
   * it cannot hold, so the value matches none, negated all. Casting it to the
   * type could round it to one that a row does hold.
   */
  readonly holds: (value: Scalar) => boolean;
  /** Other values the driver returns that SQL finds equal to this one. */
  readonly equals: (value: Scalar) => ReadonlyArray<Scalar>;
  /** Different values a `fromDriver` that loses information could read as this one. */
  readonly near: (value: Scalar) => ReadonlyArray<Scalar>;
  /** Whether a collation decides which values are equal. */
  readonly collated: boolean;
}

const stored = <A extends Scalar>(
  type: SQL,
  expected: string,
  accepts: Predicate.Refinement<unknown, A>,
  options: {
    readonly holds?: (value: A) => boolean;
    readonly equals?: (value: A) => ReadonlyArray<A>;
    readonly near?: (value: A) => ReadonlyArray<A>;
    readonly collated?: boolean;
  } = {},
): Stored => {
  const { holds = () => true, equals = () => [], near = () => [], collated = false } = options;

  return {
    type,
    expected,
    accepts,
    holds: (value) => accepts(value) && holds(value),
    equals: (value) => (accepts(value) ? equals(value) : []),
    near: (value) =>
      accepts(value) ? near(value).filter((other) => other !== value && holds(other)) : [],
    collated,
  };
};

const string = (type: string, maxCharacters = Infinity) =>
  stored(sql.raw(type), "a string", Predicate.isString, {
    // PostgreSQL refuses NUL, and clients send lone surrogates as U+FFFD. It
    // counts characters, of which a string has at most as many as UTF-16 units.
    holds: (value) =>
      !value.includes("\0") &&
      !/\p{Surrogate}/u.test(value) &&
      (value.length <= maxCharacters || Array.from(value).length <= maxCharacters),
    near: (value) => [value.toLowerCase(), value.toUpperCase(), ` ${value}`, `${value} `],
    collated: true,
  });

const integer = (type: string, bits: number) => {
  const min = -(2 ** (bits - 1));
  const max = -min - 1;

  return stored(sql.raw(type), "a number", Predicate.isNumber, {
    holds: (value) => Number.isInteger(value) && value >= min && value <= max,
    // The limits are nearest to values out of range.
    near: (value) => [Math.floor(value) + 1, Math.ceil(value) - 1, min, max],
  });
};

const minBigint = -(2n ** 63n);

const maxBigint = 2n ** 63n - 1n;

/** The double precision numbers before and after one. NaN has none. */
const adjacent = (value: number): ReadonlyArray<number> => {
  if (value === 0) return [Number.MIN_VALUE, -Number.MIN_VALUE];

  const view = new DataView(new ArrayBuffer(8));

  view.setFloat64(0, value);

  const bits = view.getBigInt64(0);

  return [bits + 1n, bits - 1n].flatMap((next) => {
    view.setBigInt64(0, next);

    const found = view.getFloat64(0);

    return Number.isNaN(found) ? [] : [found];
  });
};

const canonicalUuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

// PostgreSQL reads uuids in any case and writes them lowercase.
const isCanonicalUuid = (value: unknown): value is string =>
  Predicate.isString(value) && canonicalUuid.test(value);

const types = {
  text: string("text"),
  // Cast without its length, as a cast to a length truncates.
  varchar: string("varchar"),
  uuid: stored(sql.raw("uuid"), "a lowercase and canonical uuid", isCanonicalUuid),
  smallint: integer("smallint", 16),
  integer: integer("integer", 32),
  bigint: stored(sql.raw("bigint"), "a bigint", Predicate.isBigInt, {
    holds: (value) => value >= minBigint && value <= maxBigint,
    near: (value) => [value + 1n, value - 1n, minBigint, maxBigint],
  }),
  boolean: stored(sql.raw("boolean"), "a boolean", Predicate.isBoolean, {
    near: (value) => [!value],
  }),
  "double precision": stored(sql.raw("double precision"), "a number", Predicate.isNumber, {
    equals: (value) => (value === 0 ? [-0] : []),
    near: adjacent,
  }),
} satisfies Record<keyof DriverTypes, Stored>;

// From 2^53 on, Drizzle reads several bigints as one number. Selecting them all
// would match what it returns, but the number no longer says which row it means.
const bigintAsNumber = stored(
  sql.raw("bigint"),
  "a safe integer",
  (value): value is number =>
    Predicate.isNumber(value) && (Number.isSafeInteger(value) || !Number.isInteger(value)),
  { holds: Number.isInteger },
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
  ["PgSmallSerial", types.smallint],
  ["PgSerial", types.integer],
  ["PgBigSerial53", bigintAsNumber],
  ["PgBigSerial64", types.bigint],
  ["PgBoolean", types.boolean],
  ["PgDoublePrecision", types["double precision"]],
]);

/** A column's SQL type, with the brackets Drizzle leaves out of an array's. */
const sqlTypeOf = (column: Column) => column.getSQLType() + "[]".repeat(column.dimensions);

const storedBy = (column: Column): Stored | undefined => {
  // An array column has the class of its elements.
  if (column.dimensions > 0) return undefined;

  if (is(column, PgEnumColumn) || is(column, PgEnumObjectColumn)) {
    const names: ReadonlySet<string> = new Set(column.enumValues);

    // Refused instead of matching no row, as the database's enum may have
    // values this schema lacks. The enum itself renders quoted and with its schema.
    return stored(
      sql`${column.enum}`,
      "a value of its enum",
      (value): value is string => Predicate.isString(value) && names.has(value),
    );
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

// The names PostgreSQL and Drizzle's codecs have for each type. Serial types are
// integers with a sequence.
const spellings: Readonly<Record<keyof DriverTypes, ReadonlyArray<string>>> = {
  text: ["text"],
  varchar: ["varchar", "character varying"],
  uuid: ["uuid"],
  smallint: ["smallint", "int2", "smallserial", "serial2"],
  integer: ["integer", "int", "int4", "serial", "serial4"],
  bigint: ["bigint", "int8", "bigserial", "serial8"],
  boolean: ["boolean", "bool"],
  "double precision": ["double precision", "float8"],
};

type CustomColumn<Driver> = PgColumn<
  ColumnType,
  PgColumnBaseConfig & {
    readonly dataType: "custom";
    readonly data: Scalar;
    readonly driverParam: Driver;
  }
>;

class Declared extends Data.Class<{ readonly column: Column; readonly stored: Stored }> {}

/**
 * A custom column declared comparable. The phantom members tie it to exactly
 * the values it encodes and to whether it can be null.
 */
export type ComparableColumn<Value, NotNull extends boolean = boolean> = Declared & {
  readonly "~value"?: (value: Value) => Value;
  readonly "~notNull"?: NotNull;
};

/**
 * Declares that a `customType` column can be compared, and as which SQL type.
 * Values are encoded with the column's `toDriver`.
 *
 * Declare only columns whose `fromDriver` reads different stored values as
 * different values. One that ignores case or rounds, for example, reads rows as
 * equal that the query keeps apart. `where` throws when it finds that the
 * numbers next to a value, the other boolean, or its text in another case or
 * with a space before or after it, read as that value too.
 * It cannot find every such column. It also throws when a value does not read
 * back as itself, as from a `toDriver` that maps different values to one.
 */
export const comparable = <
  const S extends keyof DriverTypes,
  C extends CustomColumn<DriverTypes[S]>,
>(
  column: C,
  // A union would only say that the column has one of several types.
  sqlType: IsUnion<S> extends true ? never : S,
): ComparableColumn<C["_"]["data"], C["_"]["notNull"]> => {
  const declared = sqlTypeOf(column);

  const [, name = "", length] = /^(.*?)\s*(?:\(\s*(\d+)\s*\))?$/.exec(declared.toLowerCase()) ?? [];

  if (!spellings[sqlType].includes(name))
    throw new Error(`Column ${column.name} is ${declared}, not ${sqlType}`);

  // Drizzle's codecs convert before `fromDriver`: bigint:number rounds. No type shows them.
  if (
    Predicate.hasProperty(column, "codec") &&
    Predicate.isString(column.codec) &&
    !spellings[sqlType].some((name) => name === column.codec)
  )
    throw new Error(`Column ${column.name} has the codec ${column.codec}, not ${sqlType}'s`);

  return new Declared({
    column,
    stored:
      sqlType === "varchar" && length !== undefined
        ? string("varchar", Number(length))
        : types[sqlType],
  });
};

/** The type of all values of the same kind, such as every string for a brand. */
type Widened<Value> = Value extends string
  ? string
  : Value extends number
    ? number
    : Value extends bigint
      ? bigint
      : Value extends boolean
        ? boolean
        : never;

/**
 * Column kinds whose SQL equality is JavaScript's, so a query selects exactly
 * the rows Condition.matches accepts. Excluded: numeric (decimal text), real
 * (rounds what it is compared with), char (space padded) and string-mode
 * bigints. Custom types hide theirs, so `comparable` declares them.
 *
 * By the values they hold, as `$type` can claim others.
 */
type Comparable<Value> = Value extends string
  ? "string" | "string enum" | "string uuid"
  : Value extends number
    ? "number int16" | "number int32" | "number int53" | "number double"
    : Value extends bigint
      ? "bigint int64"
      : Value extends boolean
        ? "boolean"
        : never;

type NotNull<Value> = null extends Value ? boolean : true;

/**
 * A comparable column for every field a condition over `T` can compare; a
 * Drizzle table without custom columns qualifies. Only a field that can be null
 * takes a nullable column.
 *
 * A built-in column qualifies for a brand or some literals too, such as a `text`
 * column for a branded id. A custom column must have exactly the field's values.
 */
export type Columns<T> = {
  readonly [K in Condition.Field<T>]:
    | PgColumn<
        ColumnType,
        PgColumnBaseConfig & {
          readonly dataType: Comparable<T[K]>;
          readonly data: Widened<T[K]>;
          readonly notNull: NotNull<T[K]>;
        }
      >
    | ComparableColumn<NonNullable<T[K]>, NotNull<T[K]>>;
};

/** Values a condition may compare that the column's type does not have. */
interface MissingValues<Value> {
  readonly "~missing": Value;
}

/** The values that some column of a union does not take. A declared column has exactly its field's. */
type Missing<Held, Value> = Held extends { readonly _: { readonly data: infer Data } }
  ? Exclude<Value, Data>
  : never;

/**
 * `C`, if each of its columns takes every value of its field, so none has
 * another brand or fewer literals. `Columns` cannot say this by itself, and a
 * function that passes the columns of any `T` on to `where` takes them as this.
 *
 * Columns annotated as `Columns<T>` are refused, as the annotation hides which
 * values they take. Check them with `satisfies` instead.
 */
export type AcceptingColumns<T, C extends Columns<T>> = C & {
  readonly [K in Condition.Field<T> & keyof C]: [Columns<T>[K]] extends [C[K]]
    ? MissingValues<NonNullable<T[K]>>
    : [Missing<C[K], NonNullable<T[K]>>] extends [never]
      ? unknown
      : MissingValues<Missing<C[K], NonNullable<T[K]>>>;
};

/** Translates a condition, such as a PermissionFilter's, into a PostgreSQL `where` clause. */
export const where = <T, C extends Columns<T>>(
  columns: AcceptingColumns<T, C>,
  condition: Condition.Condition<T>,
): SQL => {
  const byField = new Map<string, Column | Declared>(Object.entries(columns));

  const resolve = (field: string) => {
    const found = byField.get(field);

    if (found === undefined) throw new Error(`No column for condition field ${field}`);

    if (found instanceof Declared)
      return { column: found.column, stored: found.stored, isDeclared: true };

    const known = storedBy(found);

    if (known === undefined)
      throw new Error(
        found.dataType === "custom"
          ? `Column ${field} (${sqlTypeOf(found)}) is a custom type, which Drizzle.comparable must declare`
          : `Column ${field} (${sqlTypeOf(found)}) compares differently in PostgreSQL than in JavaScript`,
      );

    return { column: found, stored: known, isDeclared: false };
  };

  const listed = (field: string, values: ReadonlyArray<Condition.Value>) => {
    const { column, stored: target, isDeclared } = resolve(field);

    const parameters = values.flatMap((value) => {
      if (value === null) return [];

      const mapped: unknown = column.mapToDriverValue(value);

      // Integers have no -0, so it is read back as the 0 they store.
      const encoded = mapped === 0 ? 0 : mapped;

      if (!target.accepts(encoded))
        throw new Error(
          `Column ${field} cannot compare ${String(encoded)}, which is not ${target.expected}`,
        );

      const read = (driverValue: Scalar) => {
        const decoded: unknown = column.mapFromDriverValue(driverValue);

        return isValue(decoded) ? decoded : undefined;
      };

      const isHeld = target.holds(encoded);

      // Rows holding these values would be selected without matching. None holds
      // a value the column cannot, which `fromDriver` may refuse to read.
      for (const selected of isHeld ? [encoded, ...target.equals(encoded)] : []) {
        const decoded = read(selected);

        if (!same(decoded, value))
          throw new Error(
            `Column ${field} stores ${String(value)} as ${String(encoded)}, which reads back as ${String(decoded)}`,
          );
      }

      // Rows holding these values would match without being selected, and be
      // selected by the negation without matching it. A value `fromDriver`
      // refuses is not read as this one, and built-in columns lose nothing.
      for (const other of isDeclared ? target.near(encoded) : [])
        if (Option.exists(Option.liftThrowable(read)(other), (decoded) => same(decoded, value)))
          throw new Error(
            `Column ${field} reads both ${String(encoded)} and ${String(other)} as ${String(value)}`,
          );

      if (!isHeld) return [];

      // As text, since @effect/sql-pg types array elements one by one and
      // refuses integers next to fractions.
      return [Predicate.isNumber(encoded) ? String(encoded) : encoded];
    });

    if (parameters.length === 0) return sql`false`;

    // One array parameter however long the list, as PostgreSQL takes at most
    // 65535 parameters per statement.
    const operand =
      parameters.length === 1
        ? sql`${sql.param(parameters[0])}::${target.type}`
        : sql`any(${sql.param(parameters)}::${target.type}[])`;

    if (!target.collated) return sql`${column} = ${operand}`;

    // The column's collation may find different strings equal, such as in
    // another case. "C" compares bytes, but only indexes of that collation serve
    // it, so the column's own equality, which holds for equal bytes, comes first.
    // Without coalesce the planner would count both as independent and expect
    // too few rows.
    return sql`(${column} = ${operand} and coalesce(${column} collate "C" = ${operand}, false))`;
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
