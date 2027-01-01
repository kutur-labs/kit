import * as Context from "effect/Context";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { type Direction as DirectionType, directionOfTag } from "./internal/cldr-direction.ts";

// Rejects single-letter subtags (extensions and private-use sequences) and umbrella tags.
const SPECIFIC_LOCALE = /^(?!(?:mul|und|zxx)(?:-|$))[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

const canonicalFromIntl = Option.liftThrowable((tag: string) => Intl.getCanonicalLocales(tag)[0]);

/**
 * Canonicalizes a specific BCP-47 locale tag (for example `"PL-pl"` to `"pl-PL"`).
 * Returns `undefined` for malformed tags, extension/private-use subtags or umbrella tags
 * (`"mul"`, `"und"`, `"zxx"`).
 */
export const canonicalizeLocaleTag = (input: string): string | undefined => {
  const trimmed = input.trim();

  if (!SPECIFIC_LOCALE.test(trimmed)) return undefined;

  const canonical = Option.getOrUndefined(canonicalFromIntl(trimmed));

  // Re-test because Intl can turn variant subtags (for example "en-US-posix") into `-u-` extensions.
  return canonical !== undefined && SPECIFIC_LOCALE.test(canonical) ? canonical : undefined;
};

/**
 * A canonical specific BCP-47 locale tag such as `"en"`, `"pl"`, `"pt-BR"` or `"zh-Hant"`.
 */
export const LocaleTag = Schema.String.pipe(
  Schema.decodeTo(
    Schema.String.check(
      Schema.makeFilter((value) => canonicalizeLocaleTag(value) === value, {
        expected: "a canonical BCP-47 locale tag (not 'mul', 'und' or 'zxx')",
      }),
    ),
    SchemaTransformation.transform({
      decode: (value) => canonicalizeLocaleTag(value) ?? value,
      encode: (value) => value,
    }),
  ),
  Schema.brand("@kutur-kit/i18n/Locale/LocaleTag"),
);

export type LocaleTag = typeof LocaleTag.Type;

export const Direction = Schema.Literals(["ltr", "rtl"]);

export type Direction = DirectionType;

/**
 * Returns the static CLDR reading direction (`"ltr"` or `"rtl"`) for a locale tag.
 * An explicit script subtag overrides the primary language default.
 */
export const directionOf = (locale: string): Direction => directionOfTag(locale);

/**
 * Extracts the lowercase primary language subtag (for example `"pt-BR"` to `"pt"`).
 */
export const primarySubtag = (locale: string): string => {
  const trimmed = locale.trim();
  const dash = trimmed.indexOf("-");

  return (dash === -1 ? trimmed : trimmed.slice(0, dash)).toLowerCase();
};

export type FallbackMap = Readonly<Record<string, string | ReadonlyArray<string>>>;

export interface FallbackOptions {
  readonly fallbacks?: FallbackMap | undefined;
  readonly default?: string | undefined;
}

const toList = (value: string | ReadonlyArray<string> | undefined): ReadonlyArray<string> => {
  if (value === undefined) return [];

  return Predicate.isString(value) ? [value] : value;
};

/**
 * Computes a deduplicated, cycle-safe fallback chain for `locale`.
 * Expands explicit `fallbacks` entries first, then RFC 4647 subtag truncation and finally
 * `options.default` if provided.
 */
export const fallbackChain = (
  locale: string,
  options: FallbackOptions = {},
): ReadonlyArray<string> => {
  const fallbacks = options.fallbacks ?? {};
  const chain: Array<string> = [];
  const seen = new Set<string>();

  const lookupExplicit = (tag: string): ReadonlyArray<string> => {
    const direct = fallbacks[tag];

    if (direct !== undefined) return toList(direct);

    const lower = tag.toLowerCase();

    for (const [key, value] of Object.entries(fallbacks)) {
      if (key.toLowerCase() === lower) return toList(value);
    }

    return [];
  };

  const expand = (start: string): void => {
    const queue: Array<string> = [];

    const visitExplicit = (raw: string): void => {
      const tag = canonicalizeLocaleTag(raw) ?? raw.trim();

      if (tag === "" || seen.has(tag)) return;

      seen.add(tag);
      chain.push(tag);
      queue.push(tag);

      for (const next of lookupExplicit(tag)) {
        visitExplicit(next);
      }
    };

    visitExplicit(start);

    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];

      if (current === undefined) continue;

      const dash = current.lastIndexOf("-");

      if (dash !== -1) visitExplicit(current.slice(0, dash));
    }
  };

  expand(locale);

  if (options.default !== undefined) expand(options.default);

  return chain;
};

export interface NegotiateOptions<L extends string> {
  readonly default: L;
  readonly fallbacks?: FallbackMap | undefined;
}

interface ParsedRange {
  readonly range: string;
  readonly quality: number;
  readonly index: number;
}

const QVALUE_PATTERN = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

const parseQuality = (segments: ReadonlyArray<string>): number | undefined => {
  let quality = 1;

  for (let i = 1; i < segments.length; i++) {
    const param = segments[i]?.trim() ?? "";

    if (param === "") continue;

    const eq = param.indexOf("=");

    if (eq === -1) return undefined;

    const key = param.slice(0, eq).trim().toLowerCase();

    if (key !== "q") continue;

    const value = param.slice(eq + 1).trim();

    if (!QVALUE_PATTERN.test(value)) return undefined;

    quality = Number(value);
  }

  return quality;
};

const parseRangeEntry = (rawEntry: string, index: number): ParsedRange | undefined => {
  const entry = rawEntry.trim();

  if (entry === "") return undefined;

  const segments = entry.split(";");
  const rawRange = segments[0]?.trim() ?? "";

  if (rawRange === "") return undefined;

  const quality = parseQuality(segments);

  if (quality === undefined) return undefined;

  if (rawRange === "*") return { range: "*", quality, index };

  const canonical = canonicalizeLocaleTag(rawRange);

  return canonical === undefined ? undefined : { range: canonical, quality, index };
};

const parseAcceptLanguage = (header: string): ReadonlyArray<ParsedRange> => {
  const parsed: Array<ParsedRange> = [];
  const parts = header.split(",");

  for (let index = 0; index < parts.length; index++) {
    const entry = parseRangeEntry(parts[index] ?? "", index);

    if (entry !== undefined) parsed.push(entry);
  }

  return parsed;
};

const isTagExcluded = (
  tagLower: string,
  excluded: ReadonlySet<string>,
  positiveExact: ReadonlySet<string>,
): boolean => {
  let current = tagLower;

  for (;;) {
    if (excluded.has(current)) return true;

    if (positiveExact.has(current)) return false;

    const dash = current.lastIndexOf("-");

    if (dash === -1) return false;

    current = current.slice(0, dash);
  }
};

const matchSingle = <L extends string>(
  range: string,
  candidates: ReadonlyArray<L>,
  canonicalMap: ReadonlyMap<string, L>,
  excluded: ReadonlySet<string>,
  positiveExact: ReadonlySet<string>,
  fallbacks: FallbackMap | undefined,
): L | undefined => {
  if (range === "*") {
    return candidates.find(
      (locale) => !isTagExcluded(locale.toLowerCase(), excluded, positiveExact),
    );
  }

  const chain = fallbackChain(range, { fallbacks });

  for (const candidate of chain) {
    const lower = candidate.toLowerCase();

    if (isTagExcluded(lower, excluded, positiveExact)) continue;

    const exact = canonicalMap.get(lower);

    if (exact !== undefined) return exact;
  }

  for (const candidate of chain) {
    const prefix = `${candidate.toLowerCase()}-`;

    const match = candidates.find((locale) => {
      const lower = locale.toLowerCase();

      return lower.startsWith(prefix) && !isTagExcluded(lower, excluded, positiveExact);
    });

    if (match !== undefined) return match;
  }

  return undefined;
};

const classifyRanges = (ranges: ReadonlyArray<ParsedRange>) => {
  const excluded = new Set<string>();
  const positiveExact = new Set<string>();
  let wildcardExcluded = false;

  for (const entry of ranges) {
    if (entry.quality === 0) {
      if (entry.range === "*") wildcardExcluded = true;
      else excluded.add(entry.range.toLowerCase());
    } else if (entry.range !== "*") {
      positiveExact.add(entry.range.toLowerCase());
    }
  }

  return { excluded, positiveExact, wildcardExcluded };
};

const canonicalLower = (tag: string): string => (canonicalizeLocaleTag(tag) ?? tag).toLowerCase();

/**
 * Negotiates the best supported locale from an HTTP `Accept-Language` header following RFC 9110
 * quality weights, `q=0` exclusions, wildcard matching, order tie-breaking and fallback chains.
 */
export const negotiate = <const L extends string>(
  acceptLanguage: string | undefined,
  supported: ReadonlyArray<L>,
  options: NegotiateOptions<NoInfer<L>>,
): L => {
  if (acceptLanguage === undefined || acceptLanguage.trim() === "" || supported.length === 0) {
    return options.default;
  }

  const ranges = parseAcceptLanguage(acceptLanguage);

  if (ranges.length === 0) return options.default;

  const canonicalMap = new Map<string, L>();

  for (const locale of supported) {
    canonicalMap.set(canonicalLower(locale), locale);
    canonicalMap.set(locale.toLowerCase(), locale);
  }

  const { excluded, positiveExact, wildcardExcluded } = classifyRanges(ranges);

  const positive = ranges
    .filter((entry) => entry.quality > 0)
    .sort((a, b) => (b.quality !== a.quality ? b.quality - a.quality : a.index - b.index));

  for (const entry of positive) {
    if (entry.range === "*" && wildcardExcluded) continue;

    const matched = matchSingle(
      entry.range,
      supported,
      canonicalMap,
      excluded,
      positiveExact,
      options.fallbacks,
    );

    if (matched !== undefined) return matched;
  }

  if (isTagExcluded(canonicalLower(options.default), excluded, positiveExact)) {
    return (
      supported.find((locale) => !isTagExcluded(canonicalLower(locale), excluded, positiveExact)) ??
      options.default
    );
  }

  return options.default;
};

const FSI = "\u2068";
const PDI = "\u2069";

/**
 * Wraps text in Unicode First Strong Isolate (`U+2068`) and Pop Directional Isolate (`U+2069`)
 * so interpolated user content cannot corrupt surrounding BiDi layout.
 */
export const isolateBidi = (text: string): string => `${FSI}${text}${PDI}`;

/**
 * Active locale metadata carried in Effect `Context`.
 */
export interface CurrentLocaleInfo {
  readonly locale: LocaleTag;
  readonly dir: Direction;
}

/**
 * Generic Effect service exposing the active locale and reading direction.
 */
export class CurrentLocale extends Context.Service<CurrentLocale, CurrentLocaleInfo>()(
  "@kutur-kit/i18n/Locale/CurrentLocale",
) {}
