import type * as Param from "../Param.ts";
import type { PluralCategory, PluralKind } from "./cldr-plurals.ts";

import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

import { FormattingError } from "../I18nError.ts";
import * as Locale from "../Locale.ts";
import { canonicalJson } from "./fingerprint.ts";

export interface FormatterCache {
  readonly maxEntries: number;
  readonly number: Map<string, Intl.NumberFormat>;
  readonly plural: Map<string, Intl.PluralRules>;
  readonly dateTime: Map<string, Intl.DateTimeFormat>;
  readonly relativeTime: Map<string, Intl.RelativeTimeFormat>;
  readonly list: Map<string, Intl.ListFormat>;
  readonly displayNames: Map<string, Intl.DisplayNames>;
  readonly collator: Map<string, Intl.Collator>;
}

interface CacheOptions {
  readonly maxEntries?: number;
}

export const makeFormatterCache = ({ maxEntries = 256 }: CacheOptions = {}): FormatterCache => ({
  maxEntries: Number.isFinite(maxEntries) ? Math.max(1, Math.floor(maxEntries)) : 1,
  number: new Map(),
  plural: new Map(),
  dateTime: new Map(),
  relativeTime: new Map(),
  list: new Map(),
  displayNames: new Map(),
  collator: new Map(),
});

export class FormatterCacheService extends Context.Reference<FormatterCache>(
  "@kutur-kit/i18n/FormatterCache",
  { defaultValue: () => makeFormatterCache() },
) {
  static readonly layer = (options?: CacheOptions) =>
    Layer.succeed(FormatterCacheService, makeFormatterCache(options));
}

type FormatterOptions =
  | Intl.NumberFormatOptions
  | Intl.PluralRulesOptions
  | Intl.DateTimeFormatOptions
  | Intl.RelativeTimeFormatOptions
  | Intl.ListFormatOptions
  | Intl.DisplayNamesOptions
  | Intl.CollatorOptions;

export const canonicalOptionsKey = (options: FormatterOptions = {}): string =>
  canonicalJson(options);

const cached = <T>(
  cache: FormatterCache,
  entries: Map<string, T>,
  locale: string,
  options: FormatterOptions,
  create: () => T,
): T => {
  const key = locale + ":" + canonicalOptionsKey(options);
  const formatter = entries.get(key) ?? create();
  entries.delete(key);
  entries.set(key, formatter);

  if (entries.size > cache.maxEntries) {
    const oldest = entries.keys().next();

    if (!oldest.done) entries.delete(oldest.value);
  }

  return formatter;
};

export const getNumberFormat = (
  cache: FormatterCache,
  locale: string,
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat =>
  cached(cache, cache.number, locale, options, () => new Intl.NumberFormat(locale, options));

export const getPluralRules = (
  cache: FormatterCache,
  locale: string,
  options: Intl.PluralRulesOptions = {},
): Intl.PluralRules =>
  cached(cache, cache.plural, locale, options, () => new Intl.PluralRules(locale, options));

export const getDateTimeFormat = (
  cache: FormatterCache,
  locale: string,
  options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat =>
  cached(cache, cache.dateTime, locale, options, () => new Intl.DateTimeFormat(locale, options));

export const getRelativeTimeFormat = (
  cache: FormatterCache,
  locale: string,
  options: Intl.RelativeTimeFormatOptions = {},
): Intl.RelativeTimeFormat =>
  cached(
    cache,
    cache.relativeTime,
    locale,
    options,
    () => new Intl.RelativeTimeFormat(locale, options),
  );

export const getListFormat = (
  cache: FormatterCache,
  locale: string,
  options: Intl.ListFormatOptions = {},
): Intl.ListFormat =>
  cached(cache, cache.list, locale, options, () => new Intl.ListFormat(locale, options));

export const getDisplayNames = (
  cache: FormatterCache,
  locale: string,
  options: Intl.DisplayNamesOptions,
): Intl.DisplayNames =>
  cached(cache, cache.displayNames, locale, options, () => new Intl.DisplayNames(locale, options));

export const getCollator = (
  cache: FormatterCache,
  locale: string,
  options: Intl.CollatorOptions = {},
): Intl.Collator =>
  cached(cache, cache.collator, locale, options, () => new Intl.Collator(locale, options));

const normalizeZero = (value: number): number => (value === 0 ? 0 : value);

export const formatParam = (
  locale: string,
  param: Param.AnyParamDef,
  value: Param.ParamValue<Param.ParamDef>,
  cache: FormatterCache,
): string => {
  const { options } = param;

  try {
    switch (param.kind) {
      case "string":
        return options["bidiIsolate"] === true ? Locale.isolateBidi(String(value)) : String(value);
      case "redacted":
        return Redacted.isRedacted(value) ? String(Redacted.value(value)) : String(value);
      case "integer":
      case "number":
      case "percent":
      case "currency":
      case "unit":
        // SAFETY: ParamsInput maps each of these numeric kinds to number.
        return getNumberFormat(cache, locale, options).format(normalizeZero(value as number));
      case "dynamicCurrency": {
        // SAFETY: Param.dynamicCurrency requires both an amount and a currency code.
        const { amount, currency } = value as Param.DynamicCurrencyValue;

        return getNumberFormat(cache, locale, { ...options, style: "currency", currency }).format(
          normalizeZero(amount),
        );
      }

      case "date":
        // SAFETY: Param.date takes a DateTime and supplies the time zone.
        return getDateTimeFormat(cache, locale, options).format(
          DateTime.toEpochMillis(value as DateTime.DateTime),
        );
      case "zonedDate": {
        // SAFETY: Param.zonedDate requires the value to carry its own time zone.
        const dt = value as DateTime.Zoned;
        const timeZone = DateTime.zoneToString(dt.zone);

        return getDateTimeFormat(cache, locale, { ...options, timeZone }).format(
          DateTime.toEpochMillis(dt),
        );
      }

      case "relativeTime": {
        const { unit: _unit, ...rtfOptions } = options;

        // RelativeTimeFormat distinguishes -0 ("0 seconds ago") from +0 ("in 0 seconds").
        // SAFETY: Param.relativeTime pairs a numeric value with a fixed Intl unit.
        return getRelativeTimeFormat(cache, locale, rtfOptions).format(
          value as number,
          param.unit as Intl.RelativeTimeFormatUnit,
        );
      }

      case "dynamicRelativeTime": {
        // SAFETY: Param.dynamicRelativeTime carries the unit on the input value.
        const relative = value as Param.DynamicRelativeTimeValue;

        return getRelativeTimeFormat(cache, locale, options).format(relative.value, relative.unit);
      }

      case "list":
        // SAFETY: Param.list accepts only arrays of strings.
        return getListFormat(cache, locale, options).format(value as ReadonlyArray<string>);
      case "displayName": {
        const code = String(value);

        // SAFETY: Param.displayName requires the Intl display type in its options.
        const display = Option.liftThrowable((c: string) =>
          getDisplayNames(cache, locale, {
            ...options,
            type: options["type"] as Intl.DisplayNamesOptions["type"],
          }).of(c),
        );

        return Option.getOrElse(display(code), () => code) ?? code;
      }

      case "enum":
        return String(value);
    }
  } catch {
    // Intl errors can quote invalid input verbatim.
    throw new FormattingError({ locale, reason: "Could not format parameter." });
  }
};

const numberPluralKinds: ReadonlySet<Param.ParamKind> = new Set([
  "integer",
  "number",
  "percent",
  "currency",
  "unit",
]);

type RoundingMode =
  | "ceil"
  | "floor"
  | "expand"
  | "trunc"
  | "halfCeil"
  | "halfFloor"
  | "halfExpand"
  | "halfTrunc"
  | "halfEven";

interface ExtendedResolvedNumberOptions extends Intl.ResolvedNumberFormatOptions {
  readonly roundingPriority?: "auto" | "morePrecision" | "lessPrecision" | undefined;
  readonly roundingMode?: RoundingMode | undefined;
  readonly roundingIncrement?: number | undefined;
  readonly trailingZeroDisplay?: "auto" | "stripIfInteger" | undefined;
}

interface MutablePluralOptions {
  type: PluralKind;
  minimumIntegerDigits?: number;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  minimumSignificantDigits?: number;
  maximumSignificantDigits?: number;
  notation?: "standard" | "scientific" | "engineering" | "compact";
  compactDisplay?: "short" | "long";
  roundingPriority?: "auto" | "morePrecision" | "lessPrecision";
  roundingMode?: RoundingMode;
  roundingIncrement?: number;
  trailingZeroDisplay?: "auto" | "stripIfInteger";
}

const assignFractionDigits = (
  target: MutablePluralOptions,
  resolved: ExtendedResolvedNumberOptions,
): void => {
  if (resolved.minimumFractionDigits !== undefined) {
    target.minimumFractionDigits = resolved.minimumFractionDigits;
  }

  if (resolved.maximumFractionDigits !== undefined) {
    target.maximumFractionDigits = resolved.maximumFractionDigits;
  }
};

const assignSignificantDigits = (
  target: MutablePluralOptions,
  resolved: ExtendedResolvedNumberOptions,
): void => {
  if (resolved.minimumSignificantDigits !== undefined) {
    target.minimumSignificantDigits = resolved.minimumSignificantDigits;
  }

  if (resolved.maximumSignificantDigits !== undefined) {
    target.maximumSignificantDigits = resolved.maximumSignificantDigits;
  }
};

const pluralOptionsFromResolved = (
  resolved: ExtendedResolvedNumberOptions,
  kind: PluralKind,
): Intl.PluralRulesOptions => {
  const options: MutablePluralOptions = {
    type: kind,
    minimumIntegerDigits: resolved.minimumIntegerDigits,
  };

  if (resolved.notation === "compact") {
    options.notation = "compact";

    if (resolved.compactDisplay !== undefined) options.compactDisplay = resolved.compactDisplay;
  }

  const priority = resolved.roundingPriority;

  const hasSignificant =
    resolved.minimumSignificantDigits !== undefined ||
    resolved.maximumSignificantDigits !== undefined;

  if (priority !== undefined && priority !== "auto") {
    options.roundingPriority = priority;
    assignFractionDigits(options, resolved);
    assignSignificantDigits(options, resolved);
  } else if (hasSignificant) {
    assignSignificantDigits(options, resolved);
  } else {
    assignFractionDigits(options, resolved);
  }

  if (resolved.roundingMode !== undefined) options.roundingMode = resolved.roundingMode;

  if (resolved.roundingIncrement !== undefined) {
    options.roundingIncrement = resolved.roundingIncrement;
  }

  if (resolved.trailingZeroDisplay !== undefined) {
    options.trailingZeroDisplay = resolved.trailingZeroDisplay;
  }

  // SAFETY: Every field copied comes from ResolvedNumberFormatOptions accepted by PluralRules.
  return options as Intl.PluralRulesOptions;
};

export const selectPluralCategory = (
  locale: string,
  param: Param.AnyParamDef,
  numericValue: number,
  kind: PluralKind,
  cache: FormatterCache,
): PluralCategory => {
  const isPercent = param.kind === "percent" || param.options["style"] === "percent";
  // Percent formatting multiplies by 100. Select on the displayed scale so 0.01 means 1%.
  const displayed = normalizeZero(isPercent ? numericValue * 100 : numericValue);

  try {
    const options: Intl.PluralRulesOptions = numberPluralKinds.has(param.kind)
      ? pluralOptionsFromResolved(
          getNumberFormat(cache, locale, param.options).resolvedOptions(),
          kind,
        )
      : { type: kind };

    return getPluralRules(cache, locale, options).select(displayed);
  } catch {
    throw new FormattingError({ locale, reason: "Could not select plural category." });
  }
};
