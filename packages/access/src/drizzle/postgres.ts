import type * as Condition from "../Condition.ts";

import {
  and,
  type ColumnType,
  getColumns,
  is,
  isNull,
  type IsUnion,
  or,
  type SQL,
  sql,
  Subquery,
  Table,
  View,
} from "drizzle-orm";
import {
  PgColumn,
  type PgColumnBaseConfig,
  PgEnumColumn,
  PgEnumObjectColumn,
} from "drizzle-orm/pg-core";
import * as Arr from "effect/Array";
import * as Data from "effect/Data";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { alike, isValue, same } from "../internal/value.ts";

type Scalar = NonNullable<Condition.Value>;

type Column = PgColumn<ColumnType>;

/** How a SQL type stores the values PostgreSQL's driver sends and returns. */
interface Stored {
  readonly type: SQL;
  /** What `accepts` requires, for errors. */
  readonly expected: string;
  readonly accepts: Predicate.Refinement<unknown, Scalar>;
  /**
   * Whether a column of the type can hold an accepted value. Casting one that it
   * cannot hold could round it to one that a row does hold.
   */
  readonly holds: (value: Scalar) => boolean;
  /** Other values the driver returns that SQL finds equal to this one. */
  readonly equals: (value: Scalar) => ReadonlyArray<Scalar>;
  /** Different values that a `fromDriver` which loses information could read as a held one. */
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

/**
 * Other characters than one, by code point as PostgreSQL counts them: one that a
 * uuid can have too, and one as long in UTF-16 and UTF-8, for a `fromDriver` that
 * cuts text by its units or bytes.
 */
const otherCharacters = (character: string): ReadonlyArray<string> => [
  character === "0" ? "1" : "0",
  // The last bit never makes a surrogate or changes how many units or bytes a code point takes.
  character.replace(/./su, (one) => String.fromCodePoint((one.codePointAt(0) ?? 0) ^ 1)),
];

/** A text with other first and with other last characters. */
const altered = (value: string): ReadonlyArray<string> => {
  const characters = Array.from(value);
  const [first = "", ...afterFirst] = characters;
  const last = characters.at(-1) ?? "";
  const beforeLast = characters.slice(0, -1).join("");

  return [
    ...otherCharacters(first).map((other) => other + afterFirst.join("")),
    ...otherCharacters(last).map((other) => beforeLast + other),
  ];
};

const string = (type: string, maxCharacters = Infinity) =>
  stored(sql.raw(type), "a string", Predicate.isString, {
    // PostgreSQL refuses NUL, and clients send lone surrogates as U+FFFD. It
    // counts characters, of which a string has at most as many as UTF-16 units.
    holds: (value) =>
      !value.includes("\0") &&
      !/\p{Surrogate}/u.test(value) &&
      (value.length <= maxCharacters || Array.from(value).length <= maxCharacters),
    // With a minus sign, as conditions find -0 equal to 0.
    near: (value) => [
      value.toLowerCase(),
      value.toUpperCase(),
      ` ${value}`,
      `${value} `,
      `-${value}`,
      ...altered(value),
    ],
    collated: true,
  });

const integer = (type: string, bits: number) => {
  const min = -(2 ** (bits - 1));
  const max = -min - 1;

  return stored(sql.raw(type), "a number", Predicate.isNumber, {
    holds: (value) => Number.isInteger(value) && value >= min && value <= max,
    near: (value) => [value + 1, value - 1],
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
  uuid: stored(sql.raw("uuid"), "a lowercase and canonical uuid", isCanonicalUuid, {
    near: altered,
  }),
  smallint: integer("smallint", 16),
  integer: integer("integer", 32),
  bigint: stored(sql.raw("bigint"), "a bigint", Predicate.isBigInt, {
    holds: (value) => value >= minBigint && value <= maxBigint,
    near: (value) => [value + 1n, value - 1n],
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

/**
 * A custom column declared comparable, for exactly the values it encodes. The
 * phantom members are required, so no type without them passes for one.
 */
class Declared<Value, NotNull extends boolean> extends Data.Class<{
  readonly column: Column;
  readonly stored: Stored;
}> {
  declare readonly "~value": (value: Value) => Value;
  declare readonly "~notNull": NotNull;
}

/** What `comparable` returns: a custom column with the values it encodes and whether it can be null. */
export type ComparableColumn<Value, NotNull extends boolean = boolean> = Declared<Value, NotNull>;

/** A column whose type hides which values it takes. */
interface HiddenValues {
  readonly "~hidden": "the type of the column itself, not a wider one or a union, says which values it takes";
}

/** Only `any` takes both branches. */
type IsAny<T> = boolean extends (T extends never ? true : false) ? true : false;

/** Whether a type is a union, also when some of its members extend others. */
type IsSeveral<C, All = C> = [C extends unknown ? ([All] extends [C] ? never : C) : never] extends [
  never,
]
  ? false
  : true;

/** What Drizzle states about a column besides its names and values, as one type each. */
type Stated = Exclude<keyof PgColumnBaseConfig, "name" | "tableName" | "data" | "driverParam">;

type IsOpen<T> = IsAny<T> | IsSeveral<T> | (unknown extends T ? true : false);

/**
 * Whether a column has a type written by hand, such as `AnyPgColumn` or a member
 * of `Columns`, as far as types show it: a type for several columns leaves some of
 * what Drizzle states open. A `PgColumn` that states all of it cannot be told from
 * a column's own type.
 */
type IsWidened<C> =
  C extends PgColumn<infer Kind, infer Config, infer _Runtime>
    ? true extends
        | { readonly [K in Stated]: IsOpen<Config[K]> }[Stated]
        | IsAny<Kind>
        | IsAny<Config["data"]>
      ? true
      : false
    : true;

/**
 * Declares that a `customType` column can be compared, and as which SQL type.
 * Values are encoded with the column's `toDriver`.
 *
 * Declare only columns whose `fromDriver` reads different stored values as
 * values that conditions tell apart. One that ignores case or rounds, for
 * example, reads rows as equal that the query keeps apart. `where` throws when
 * it finds that a stored value next to the compared one reads as that value
 * too: the next number, the other boolean, a uuid or text with another first or
 * last character, or text in another case, with a space before or after it or
 * with a minus sign. It cannot find every such column.
 *
 * It also throws for a value whose encoding the SQL type cannot hold, as nothing
 * says that no stored value reads as it, and when a value does not read back as
 * itself, as from a `toDriver` that maps different values to one.
 */
export const comparable = <
  const S extends keyof DriverTypes,
  C extends CustomColumn<DriverTypes[S]>,
>(
  // The values of several columns, or of a wider type, are not those of this one.
  column: C & (IsSeveral<C> | IsWidened<C> extends false ? unknown : HiddenValues),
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

  return new Declared<C["_"]["data"], C["_"]["notNull"]>({
    column,
    stored:
      sqlType === "varchar" && length !== undefined
        ? string("varchar", Number(length))
        : types[sqlType],
  });
};

/** The type of all values of the same kind, such as every string for a brand. */
type Widened<Value> = [Value] extends [string]
  ? string
  : [Value] extends [number]
    ? number
    : [Value] extends [bigint]
      ? bigint
      : [Value] extends [boolean]
        ? boolean
        : never;

/**
 * Column kinds whose SQL equality is JavaScript's, so a query selects exactly
 * the rows Condition.matches accepts. Excluded: numeric (decimal text), real
 * (rounds what it is compared with), char (space padded) and string-mode
 * bigints. Custom types hide theirs, so `comparable` declares them.
 *
 * By the values they hold, as `$type` can claim others. None holds values of
 * several kinds, such as strings and numbers.
 */
type Comparable<Value> = [Value] extends [string]
  ? "string" | "string enum" | "string uuid"
  : [Value] extends [number]
    ? "number int16" | "number int32" | "number int53" | "number double"
    : [Value] extends [bigint]
      ? "bigint int64"
      : [Value] extends [boolean]
        ? "boolean"
        : never;

type NotNull<Value> = null extends Value ? boolean : true;

type BuiltInColumn<Value> = PgColumn<
  ColumnType,
  PgColumnBaseConfig & {
    readonly dataType: Comparable<NonNullable<Value>>;
    readonly data: Widened<NonNullable<Value>>;
    readonly notNull: NotNull<Value>;
  }
>;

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
    | BuiltInColumn<T[K]>
    | ComparableColumn<NonNullable<T[K]>, NotNull<T[K]>>;
};

/** Values a condition may compare that the column's type does not have. */
interface MissingValues<Value> {
  readonly "~missing": Value;
}

/**
 * What keeps a column, or a member of a union of them, from taking every value
 * of its field. A declared column has exactly its field's.
 */
type Refusal<Held, Value> =
  Held extends Declared<infer _Value, infer _NotNull>
    ? never
    : IsWidened<Held> extends true
      ? HiddenValues
      : Held extends Column
        ? [Exclude<Value, Held["_"]["data"]>] extends [never]
          ? never
          : MissingValues<Exclude<Value, Held["_"]["data"]>>
        : HiddenValues;

/**
 * `C`, if each of its columns takes every value of its field, so none has
 * another brand or fewer literals. `Columns` cannot say this by itself, and a
 * function that passes the columns of any `T` on to `where` takes them as this.
 *
 * Built-in columns must have the types that Drizzle gives them. An annotation
 * such as `Columns<T>` or `AnyPgColumn` hides which values they take, so it is
 * refused, alone or in a union, unless it states all that Drizzle does. Check
 * columns with `satisfies` instead.
 */
export type AcceptingColumns<T, C extends Columns<T>> = C & {
  readonly [K in Condition.Field<T> & keyof C]: [Refusal<C[K], NonNullable<T[K]>>] extends [never]
    ? unknown
    : Refusal<C[K], NonNullable<T[K]>>;
};

/** The column of a field and how it stores values. */
interface Resolved {
  readonly field: string;
  readonly column: Column;
  readonly stored: Stored;
}

/** As `String`, but telling -0 from 0. */
const shown = (value: Condition.Value | undefined) => (Object.is(value, -0) ? "-0" : String(value));

/** The driver value a column stores for one that conditions compare. */
const encode = (
  { field, column, stored: { accepts, expected } }: Resolved,
  value: Scalar,
): Scalar => {
  const mapped: unknown = column.mapToDriverValue(value);

  // Integers have no -0, so it is read back as the 0 they store.
  const encoded = mapped === 0 ? 0 : mapped;

  if (!accepts(encoded))
    throw new Error(`Column ${field} cannot compare ${String(encoded)}, which is not ${expected}`);

  return encoded;
};

/**
 * The stored values a built-in column reads as a value. It reads what it holds
 * unchanged, so no row reads as a value it cannot hold: the only case in which
 * a value matches no row and its negation every one.
 */
const encodingsOfBuiltIn = (resolved: Resolved, value: Scalar): ReadonlyArray<Scalar> => {
  const encoded = encode(resolved, value);

  return resolved.stored.holds(encoded) ? [encoded] : [];
};

/**
 * The stored values a declared column reads as a value, at least one. Which
 * these are is up to its `fromDriver`, so whatever keeps the query from finding
 * them all is refused: under a negation, a row left out here would be selected.
 */
const encodingsOfDeclared = (
  resolved: Resolved,
  value: Scalar,
): Arr.NonEmptyReadonlyArray<Scalar> => {
  const { field, column, stored: target } = resolved;

  // Conditions find 0 and -0 equal, which a column can store as different text.
  const encodings = Arr.dedupe(Arr.map(alike(value), (one) => encode(resolved, one)));

  const read = (driverValue: Scalar) => {
    const decoded: unknown = column.mapFromDriverValue(driverValue);

    return isValue(decoded) ? decoded : undefined;
  };

  for (const encoded of encodings) {
    if (!target.holds(encoded))
      throw new Error(
        `Column ${field} cannot hold ${shown(encoded)}, as which it stores ${shown(value)}`,
      );

    // Rows holding these would be selected without matching.
    for (const selected of [encoded, ...target.equals(encoded)]) {
      const decoded = read(selected);

      if (!same(decoded, value))
        throw new Error(
          `Column ${field} stores ${shown(value)} as ${shown(encoded)}, which reads back as ${shown(decoded)}`,
        );
    }

    // Rows holding these would match without being selected. A value that
    // `fromDriver` refuses is not read as this one.
    for (const other of target.near(encoded))
      if (
        !encodings.includes(other) &&
        Option.exists(Option.liftThrowable(read)(other), (decoded) => same(decoded, value))
      )
        throw new Error(
          `Column ${field} reads both ${shown(encoded)} and ${shown(other)} as ${shown(value)}`,
        );
  }

  return encodings;
};

/** Translates a condition, such as a PermissionFilter's, into a PostgreSQL `where` clause. */
export const where = <T, C extends Columns<T>>(
  columns: AcceptingColumns<T, C>,
  condition: Condition.Condition<T>,
): SQL => {
  // The fields of a view or a subquery are not members of the object itself.
  const fields: object =
    is(columns, Table) || is(columns, View) || is(columns, Subquery)
      ? getColumns(columns)
      : columns;

  const resolve = (field: string) => {
    // One at a time, as a view or a subquery throws when a field of SQL without an alias is read.
    const found = Predicate.hasProperty(fields, field) ? fields[field] : undefined;

    if (found instanceof Declared)
      return {
        field,
        column: found.column,
        stored: found.stored,
        encodingsOf: encodingsOfDeclared,
      };

    if (!is(found, PgColumn)) throw new Error(`No column for condition field ${field}`);

    const known = storedBy(found);

    if (known === undefined)
      throw new Error(
        found.dataType === "custom"
          ? `Column ${field} (${sqlTypeOf(found)}) is a custom type, which Drizzle.comparable must declare`
          : `Column ${field} (${sqlTypeOf(found)}) compares differently in PostgreSQL than in JavaScript`,
      );

    return { field, column: found, stored: known, encodingsOf: encodingsOfBuiltIn };
  };

  const listed = (field: string, values: ReadonlyArray<Condition.Value>) => {
    const { encodingsOf, ...resolved } = resolve(field);
    const { column, stored: target } = resolved;

    const parameters = values
      .flatMap((value) => (value === null ? [] : encodingsOf(resolved, value)))
      // As text, since @effect/sql-pg types array elements one by one and
      // refuses integers next to fractions.
      .map((encoded) => (Predicate.isNumber(encoded) ? String(encoded) : encoded));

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
