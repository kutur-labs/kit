import type * as DateTime from "effect/DateTime";
import type * as Redacted from "effect/Redacted";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

export interface DynamicCurrencyValue {
  readonly amount: number;
  readonly currency: string;
}

export interface DynamicRelativeTimeValue {
  readonly value: number;
  readonly unit: Intl.RelativeTimeFormatUnit;
}

export type ParamKind =
  | "string"
  | "integer"
  | "number"
  | "percent"
  | "currency"
  | "dynamicCurrency"
  | "unit"
  | "date"
  | "zonedDate"
  | "relativeTime"
  | "dynamicRelativeTime"
  | "list"
  | "displayName"
  | "enum"
  | "redacted";

export type ParamOptionValue = string | number | boolean;

export type ParamOptions = Readonly<Record<string, ParamOptionValue>>;

export interface StringParamOptions {
  readonly bidiIsolate?: boolean | undefined;
}

export type DateParamOptions = Omit<Intl.DateTimeFormatOptions, "timeZone"> & {
  readonly timeZone: string;
};

export type ZonedDateParamOptions = Omit<Intl.DateTimeFormatOptions, "timeZone">;

export type CurrencyParamOptions = Omit<Intl.NumberFormatOptions, "style" | "currency">;

export type UnitParamOptions = Omit<Intl.NumberFormatOptions, "style" | "unit">;

export type PercentParamOptions = Omit<Intl.NumberFormatOptions, "style">;

export type RelativeTimeParamOptions = Intl.RelativeTimeFormatOptions & {
  readonly unit: Intl.RelativeTimeFormatUnit;
};

export interface ParamDef<
  out Value = unknown,
  out Kind extends ParamKind = ParamKind,
  out IsRedacted extends boolean = boolean,
  out IsNumeric extends boolean = boolean,
  out EnumValues extends string = string,
> {
  readonly _tag: "ParamDef";
  readonly kind: Kind;
  readonly numeric: IsNumeric;
  readonly selectable: boolean;
  readonly redacted: IsRedacted;
  readonly options: ParamOptions;
  readonly currency?: string | undefined;
  readonly unit?: string | undefined;
  readonly values?: ReadonlyArray<EnumValues> | undefined;
  readonly "~Value"?: (_: never) => Value;
}

export type AnyParamDef = ParamDef<unknown, ParamKind, boolean, boolean, string>;

export type ParamMap = Readonly<Record<string, AnyParamDef>>;

export type ParamValue<D> =
  D extends ParamDef<infer V, ParamKind, boolean, boolean, string> ? V : never;

export type ParamsInput<P extends ParamMap> = {
  readonly [K in keyof P]: ParamValue<P[K]>;
};

type ParamRedactedFlag<D> =
  D extends ParamDef<unknown, ParamKind, infer R, boolean, string> ? R : never;

type KeyRedaction<D> = [ParamRedactedFlag<D>] extends [true]
  ? "always"
  : true extends ParamRedactedFlag<D>
    ? "maybe"
    : "never";

type MapRedaction<P extends ParamMap> = "always" extends {
  [K in keyof P]: KeyRedaction<P[K]>;
}[keyof P]
  ? true
  : "maybe" extends { [K in keyof P]: KeyRedaction<P[K]> }[keyof P]
    ? boolean
    : false;

export type HasRedacted<P extends ParamMap> = P extends unknown ? MapRedaction<P> : never;

export type NumericParamNames<P extends ParamMap> = {
  [K in keyof P & string]: P[K] extends ParamDef<unknown, ParamKind, boolean, true, string>
    ? K
    : never;
}[keyof P & string];

export type EnumParamNames<P extends ParamMap> = {
  [K in keyof P & string]: P[K] extends ParamDef<unknown, "enum", boolean, boolean, string>
    ? K
    : never;
}[keyof P & string];

export type EnumValuesOf<D> =
  D extends ParamDef<unknown, "enum", boolean, boolean, infer V> ? V : never;

type RawOptions =
  | StringParamOptions
  | Intl.NumberFormatOptions
  | Intl.DateTimeFormatOptions
  | Intl.RelativeTimeFormatOptions
  | Intl.ListFormatOptions
  | Intl.DisplayNamesOptions;

const isOptionValue = (value: unknown): value is ParamOptionValue =>
  Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value);

const compactOptions = (input: RawOptions | undefined): ParamOptions => {
  if (input === undefined) return Object.freeze({});

  const out: Record<string, ParamOptionValue> = {};

  for (const [key, value] of Object.entries(input)) {
    const candidate: unknown = value;

    if (isOptionValue(candidate)) out[key] = candidate;
  }

  return Object.freeze(out);
};

type TaggedParamDef = Data.TaggedEnum<{
  readonly ParamDef: {
    readonly kind: ParamKind;
    readonly numeric: boolean;
    readonly selectable: boolean;
    readonly redacted: boolean;
    readonly options: ParamOptions;
    readonly currency?: string | undefined;
    readonly unit?: string | undefined;
    readonly values?: ReadonlyArray<string> | undefined;
  };
}>;

const makeTaggedParam = Data.taggedEnum<TaggedParamDef>().ParamDef;

const makeParam = <
  Value,
  Kind extends ParamKind,
  IsRedacted extends boolean,
  IsNumeric extends boolean,
  EnumValues extends string = never,
>(
  def: Omit<ParamDef<Value, Kind, IsRedacted, IsNumeric, EnumValues>, "~Value" | "_tag">,
): ParamDef<Value, Kind, IsRedacted, IsNumeric, EnumValues> => {
  const tagged: ParamDef<Value, ParamKind, boolean, boolean, string> = makeTaggedParam(def);

  // SAFETY: tagged descriptor carries exact kind, numeric, redacted and enum values from def.
  return Object.freeze(tagged) as ParamDef<Value, Kind, IsRedacted, IsNumeric, EnumValues>;
};

/** Plain string parameter, optionally wrapped in Unicode BiDi isolates. */
export const string = (options?: StringParamOptions): ParamDef<string, "string", false, false> =>
  makeParam({
    kind: "string",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Integer parameter formatted with zero fraction digits and usable in plural selectors. */
export const integer = (
  options?: Omit<Intl.NumberFormatOptions, "maximumFractionDigits">,
): ParamDef<number, "integer", false, true> =>
  makeParam({
    kind: "integer",
    numeric: true,
    selectable: false,
    redacted: false,
    options: compactOptions({ ...options, maximumFractionDigits: 0 }),
  });

/** Numeric parameter whose formatting options are also applied to `Intl.PluralRules`. */
export const number = (
  options?: Intl.NumberFormatOptions,
): ParamDef<number, "number", false, true> =>
  makeParam({
    kind: "number",
    numeric: true,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Percentage parameter (`0.42` formats as `42%`) usable in plural selectors. */
export const percent = (options?: PercentParamOptions): ParamDef<number, "percent", false, true> =>
  makeParam({
    kind: "percent",
    numeric: true,
    selectable: false,
    redacted: false,
    options: compactOptions({ ...options, style: "percent" }),
  });

/** Currency parameter with a fixed ISO 4217 currency code. */
export const currency = (
  code: string,
  options?: CurrencyParamOptions,
): ParamDef<number, "currency", false, true> =>
  makeParam({
    kind: "currency",
    numeric: true,
    selectable: false,
    redacted: false,
    currency: code,
    options: compactOptions({ ...options, style: "currency", currency: code }),
  });

/** Currency parameter whose ISO 4217 code is supplied per call. */
export const dynamicCurrency = (
  options?: CurrencyParamOptions,
): ParamDef<DynamicCurrencyValue, "dynamicCurrency", false, false> =>
  makeParam({
    kind: "dynamicCurrency",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions({ ...options, style: "currency" }),
  });

/** Unit-formatted numeric parameter (for example `"kilometer"` or `"byte"`). */
export const unit = (
  unitName: string,
  options?: UnitParamOptions,
): ParamDef<number, "unit", false, true> =>
  makeParam({
    kind: "unit",
    numeric: true,
    selectable: false,
    redacted: false,
    unit: unitName,
    options: compactOptions({ ...options, style: "unit", unit: unitName }),
  });

/**
 * Date/time parameter for `effect/DateTime` values. Requires an explicit `timeZone` so SSR and
 * browsers format the same instant identically.
 */
export const date = (
  options: DateParamOptions,
): ParamDef<DateTime.DateTime, "date", false, false> =>
  makeParam({
    kind: "date",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Date/time parameter for `effect/DateTime.Zoned` values using the value's embedded zone. */
export const zonedDate = (
  options?: ZonedDateParamOptions,
): ParamDef<DateTime.Zoned, "zonedDate", false, false> =>
  makeParam({
    kind: "zonedDate",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Relative time parameter with a fixed unit (for example `"day"`). */
export const relativeTime = (
  options: RelativeTimeParamOptions,
): ParamDef<number, "relativeTime", false, true> =>
  makeParam({
    kind: "relativeTime",
    numeric: true,
    selectable: false,
    redacted: false,
    unit: options.unit,
    options: compactOptions(options),
  });

/** Relative time parameter whose value and unit are supplied per call. */
export const dynamicRelativeTime = (
  options?: Intl.RelativeTimeFormatOptions,
): ParamDef<DynamicRelativeTimeValue, "dynamicRelativeTime", false, false> =>
  makeParam({
    kind: "dynamicRelativeTime",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Localized list parameter formatted via `Intl.ListFormat`. */
export const list = (
  options?: Intl.ListFormatOptions,
): ParamDef<ReadonlyArray<string>, "list", false, false> =>
  makeParam({
    kind: "list",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Localized code display name parameter formatted via `Intl.DisplayNames`. */
export const displayName = (
  options: Intl.DisplayNamesOptions,
): ParamDef<string, "displayName", false, false> =>
  makeParam({
    kind: "displayName",
    numeric: false,
    selectable: false,
    redacted: false,
    options: compactOptions(options),
  });

/** Closed string-union parameter usable in `m.select` and `m.match` selectors. */
export const enumOf = <const Values extends readonly [string, ...ReadonlyArray<string>]>(
  values: Values,
): ParamDef<Values[number], "enum", false, false, Values[number]> =>
  makeParam({
    kind: "enum",
    numeric: false,
    selectable: true,
    redacted: false,
    values: Object.freeze([...values]),
    options: Object.freeze({}),
  });

export { enumOf as enum };

/**
 * Redacted secret string parameter. Any message declaring a redacted parameter automatically
 * returns `Redacted.Redacted<...>` when rendered.
 */
export const redacted = (): ParamDef<Redacted.Redacted<string>, "redacted", true, false> =>
  makeParam({
    kind: "redacted",
    numeric: false,
    selectable: false,
    redacted: true,
    options: Object.freeze({}),
  });
