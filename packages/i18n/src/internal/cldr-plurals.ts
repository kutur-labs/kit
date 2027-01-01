/**
 * CLDR plural category tables verified against Node 26 ICU (`Intl.PluralRules`).
 * Compile-time maps enforce strict category exhaustiveness for known languages and permit any
 * CLDR category for languages outside the table so live ICU validation never deadlocks authoring.
 */

export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

export type ExactMatch = `=${number}`;

export type PluralKind = "cardinal" | "ordinal";

export type PrimarySubtag<L extends string> = L extends `${infer Primary}-${string}`
  ? Lowercase<Primary>
  : Lowercase<L>;

// Cardinal plural groups from Node 26 ICU 78.3 `Intl.PluralRules(lang, { type: "cardinal" })`.
type CardinalOtherOnly =
  | "id"
  | "ig"
  | "ja"
  | "jv"
  | "km"
  | "ko"
  | "lo"
  | "ms"
  | "my"
  | "su"
  | "th"
  | "vi"
  | "yo"
  | "yue"
  | "zh";

type CardinalZeroOneOther = "blo" | "cv" | "ksh" | "lag" | "lv" | "prg";

type CardinalOneTwoOther =
  | "he"
  | "iu"
  | "iw"
  | "naq"
  | "sat"
  | "se"
  | "sma"
  | "smi"
  | "smj"
  | "smn"
  | "sms";

type CardinalOneFewOther = "bs" | "hr" | "ro" | "shi" | "sr";

type CardinalOneManyOther = "ca" | "es" | "fr" | "it" | "lld" | "pt" | "scn" | "vec";

type CardinalOneTwoFewOther = "dsb" | "gd" | "hsb" | "sl";

type CardinalOneFewManyOther = "be" | "cs" | "lt" | "pl" | "ru" | "sk" | "uk";

type CardinalOneTwoFewManyOther = "br" | "ga" | "gv" | "mt" | "sgs";

type CardinalAllSix = "ar" | "ars" | "cy" | "kw";

type CardinalOneOther =
  | "af"
  | "ak"
  | "am"
  | "an"
  | "as"
  | "asa"
  | "ast"
  | "az"
  | "bal"
  | "bem"
  | "bez"
  | "bg"
  | "bho"
  | "bn"
  | "brx"
  | "ceb"
  | "ce"
  | "cgg"
  | "chr"
  | "ckb"
  | "csw"
  | "da"
  | "de"
  | "doi"
  | "dv"
  | "ee"
  | "el"
  | "en"
  | "eo"
  | "et"
  | "eu"
  | "fa"
  | "ff"
  | "fi"
  | "fil"
  | "fo"
  | "fur"
  | "fy"
  | "gl"
  | "gsw"
  | "gu"
  | "guw"
  | "ha"
  | "haw"
  | "hi"
  | "hu"
  | "hy"
  | "ia"
  | "ie"
  | "io"
  | "is"
  | "jgo"
  | "jmc"
  | "ka"
  | "kab"
  | "kaj"
  | "kcg"
  | "kk"
  | "kkj"
  | "kl"
  | "kn"
  | "kok"
  | "ks"
  | "ksb"
  | "ku"
  | "ky"
  | "lb"
  | "lg"
  | "lij"
  | "ln"
  | "mas"
  | "mg"
  | "mgo"
  | "mk"
  | "ml"
  | "mn"
  | "mr"
  | "nah"
  | "nb"
  | "nd"
  | "ne"
  | "nl"
  | "nn"
  | "nnh"
  | "no"
  | "nr"
  | "nso"
  | "ny"
  | "nyn"
  | "om"
  | "or"
  | "os"
  | "pa"
  | "pap"
  | "pcm"
  | "ps"
  | "rm"
  | "rof"
  | "rwk"
  | "sa"
  | "saq"
  | "sc"
  | "sd"
  | "sdh"
  | "seh"
  | "si"
  | "sn"
  | "so"
  | "sq"
  | "ss"
  | "ssy"
  | "st"
  | "sv"
  | "sw"
  | "syr"
  | "ta"
  | "te"
  | "teo"
  | "ti"
  | "tig"
  | "tk"
  | "tn"
  | "tr"
  | "ts"
  | "tzm"
  | "ug"
  | "ur"
  | "uz"
  | "ve"
  | "vo"
  | "vun"
  | "wa"
  | "wae"
  | "xh"
  | "xog"
  | "yi"
  | "zu";

// Ordinal plural groups from Node 26 ICU 78.3 `Intl.PluralRules(lang, { type: "ordinal" })`.
type OrdinalOneOther =
  | "bal"
  | "fil"
  | "fr"
  | "ga"
  | "hu"
  | "hy"
  | "lo"
  | "ms"
  | "ne"
  | "ro"
  | "sv"
  | "vi";

type OrdinalFewOther = "be" | "tk" | "uk";

type OrdinalManyOther = "it" | "kk" | "lij" | "lld" | "sc" | "scn" | "vec";

type OrdinalOneManyOther = "ka" | "kw" | "sq";

type OrdinalZeroOneFewOther = "blo";

type OrdinalOneTwoFewOther = "ca" | "en" | "gd" | "kok" | "mr" | "sa";

type OrdinalOneTwoManyOther = "mk";

type OrdinalOneFewManyOther = "az";

type OrdinalOneTwoFewManyOther = "as" | "bn" | "gu" | "hi" | "or";

type OrdinalAllSix = "cy";

type OrdinalOtherOnly =
  | "af"
  | "ak"
  | "am"
  | "an"
  | "ar"
  | "ars"
  | "asa"
  | "ast"
  | "bem"
  | "bez"
  | "bg"
  | "bho"
  | "br"
  | "brx"
  | "bs"
  | "ce"
  | "ceb"
  | "cgg"
  | "chr"
  | "ckb"
  | "cs"
  | "csw"
  | "cv"
  | "da"
  | "de"
  | "doi"
  | "dsb"
  | "dv"
  | "ee"
  | "el"
  | "eo"
  | "es"
  | "et"
  | "eu"
  | "fa"
  | "ff"
  | "fi"
  | "fo"
  | "fur"
  | "fy"
  | "gl"
  | "gsw"
  | "guw"
  | "gv"
  | "ha"
  | "haw"
  | "he"
  | "hr"
  | "hsb"
  | "ia"
  | "id"
  | "ie"
  | "ig"
  | "io"
  | "is"
  | "iu"
  | "iw"
  | "ja"
  | "jgo"
  | "jmc"
  | "jv"
  | "kab"
  | "kaj"
  | "kcg"
  | "kkj"
  | "kl"
  | "km"
  | "kn"
  | "ko"
  | "ks"
  | "ksb"
  | "ksh"
  | "ku"
  | "ky"
  | "lag"
  | "lb"
  | "lg"
  | "ln"
  | "lt"
  | "lv"
  | "mas"
  | "mg"
  | "mgo"
  | "ml"
  | "mn"
  | "mt"
  | "my"
  | "nah"
  | "naq"
  | "nb"
  | "nd"
  | "nl"
  | "nn"
  | "nnh"
  | "no"
  | "nr"
  | "nso"
  | "ny"
  | "nyn"
  | "om"
  | "os"
  | "pa"
  | "pap"
  | "pcm"
  | "pl"
  | "prg"
  | "ps"
  | "pt"
  | "rm"
  | "rof"
  | "ru"
  | "rwk"
  | "saq"
  | "sat"
  | "sd"
  | "sdh"
  | "se"
  | "seh"
  | "sgs"
  | "shi"
  | "si"
  | "sk"
  | "sl"
  | "sma"
  | "smi"
  | "smj"
  | "smn"
  | "sms"
  | "sn"
  | "so"
  | "sr"
  | "ss"
  | "ssy"
  | "st"
  | "su"
  | "sw"
  | "syr"
  | "ta"
  | "te"
  | "teo"
  | "th"
  | "ti"
  | "tig"
  | "tn"
  | "tr"
  | "ts"
  | "tzm"
  | "ug"
  | "ur"
  | "uz"
  | "ve"
  | "vo"
  | "vun"
  | "wa"
  | "wae"
  | "xh"
  | "xog"
  | "yi"
  | "yo"
  | "yue"
  | "zh"
  | "zu";

export type KnownCardinalLanguage =
  | CardinalOtherOnly
  | CardinalZeroOneOther
  | CardinalOneTwoOther
  | CardinalOneFewOther
  | CardinalOneManyOther
  | CardinalOneTwoFewOther
  | CardinalOneFewManyOther
  | CardinalOneTwoFewManyOther
  | CardinalAllSix
  | CardinalOneOther;

export type KnownOrdinalLanguage =
  | OrdinalOtherOnly
  | OrdinalOneOther
  | OrdinalFewOther
  | OrdinalManyOther
  | OrdinalOneManyOther
  | OrdinalZeroOneFewOther
  | OrdinalOneTwoFewOther
  | OrdinalOneTwoManyOther
  | OrdinalOneFewManyOther
  | OrdinalOneTwoFewManyOther
  | OrdinalAllSix;

export type CardinalCategories<L extends string> = string extends L
  ? PluralCategory
  : PrimarySubtag<L> extends CardinalAllSix
    ? "zero" | "one" | "two" | "few" | "many" | "other"
    : PrimarySubtag<L> extends CardinalOneTwoFewManyOther
      ? "one" | "two" | "few" | "many" | "other"
      : PrimarySubtag<L> extends CardinalOneFewManyOther
        ? "one" | "few" | "many" | "other"
        : PrimarySubtag<L> extends CardinalOneTwoFewOther
          ? "one" | "two" | "few" | "other"
          : PrimarySubtag<L> extends CardinalOneManyOther
            ? "one" | "many" | "other"
            : PrimarySubtag<L> extends CardinalOneFewOther
              ? "one" | "few" | "other"
              : PrimarySubtag<L> extends CardinalOneTwoOther
                ? "one" | "two" | "other"
                : PrimarySubtag<L> extends CardinalZeroOneOther
                  ? "zero" | "one" | "other"
                  : PrimarySubtag<L> extends CardinalOtherOnly
                    ? "other"
                    : PrimarySubtag<L> extends CardinalOneOther
                      ? "one" | "other"
                      : "other";

export type OrdinalCategories<L extends string> = string extends L
  ? PluralCategory
  : PrimarySubtag<L> extends OrdinalAllSix
    ? "zero" | "one" | "two" | "few" | "many" | "other"
    : PrimarySubtag<L> extends OrdinalOneTwoFewManyOther
      ? "one" | "two" | "few" | "many" | "other"
      : PrimarySubtag<L> extends OrdinalOneFewManyOther
        ? "one" | "few" | "many" | "other"
        : PrimarySubtag<L> extends OrdinalOneTwoManyOther
          ? "one" | "two" | "many" | "other"
          : PrimarySubtag<L> extends OrdinalOneTwoFewOther
            ? "one" | "two" | "few" | "other"
            : PrimarySubtag<L> extends OrdinalZeroOneFewOther
              ? "zero" | "one" | "few" | "other"
              : PrimarySubtag<L> extends OrdinalOneManyOther
                ? "one" | "many" | "other"
                : PrimarySubtag<L> extends OrdinalManyOther
                  ? "many" | "other"
                  : PrimarySubtag<L> extends OrdinalFewOther
                    ? "few" | "other"
                    : PrimarySubtag<L> extends OrdinalOneOther
                      ? "one" | "other"
                      : PrimarySubtag<L> extends OrdinalOtherOnly
                        ? "other"
                        : "other";

export type AllowedCardinalCategories<L extends string> = string extends L
  ? PluralCategory
  : PrimarySubtag<L> extends KnownCardinalLanguage
    ? CardinalCategories<L>
    : PluralCategory;

export type AllowedOrdinalCategories<L extends string> = string extends L
  ? PluralCategory
  : PrimarySubtag<L> extends KnownOrdinalLanguage
    ? OrdinalCategories<L>
    : PluralCategory;

export type PluralCategoriesFor<L extends string, Kind extends PluralKind> = Kind extends "ordinal"
  ? OrdinalCategories<L>
  : CardinalCategories<L>;

const categoryOrder: ReadonlyArray<PluralCategory> = ["zero", "one", "two", "few", "many", "other"];

export const isPluralCategory = (key: string): key is PluralCategory =>
  key === "zero" ||
  key === "one" ||
  key === "two" ||
  key === "few" ||
  key === "many" ||
  key === "other";

const exactPattern = /^=-?(?:\d+(?:\.\d+)?|\.\d+)$/;

export const isExactMatchKey = (key: string): key is ExactMatch => exactPattern.test(key);

export const parseExactMatchValue = (key: string): number | undefined => {
  if (!isExactMatchKey(key)) return undefined;

  const value = Number(key.slice(1));

  return Number.isFinite(value) ? value : undefined;
};

const sortCategories = (categories: ReadonlyArray<string>): ReadonlyArray<PluralCategory> =>
  categoryOrder.filter((category) => categories.includes(category));

const categoriesFor = (locale: string, type: PluralKind): ReadonlyArray<PluralCategory> =>
  sortCategories(new Intl.PluralRules(locale, { type }).resolvedOptions().pluralCategories);

export const cardinalCategoriesOf = (locale: string): ReadonlyArray<PluralCategory> =>
  categoriesFor(locale, "cardinal");

export const ordinalCategoriesOf = (locale: string): ReadonlyArray<PluralCategory> =>
  categoriesFor(locale, "ordinal");

export const pluralCategoriesOf = (
  locale: string,
  kind: PluralKind,
): ReadonlyArray<PluralCategory> => categoriesFor(locale, kind);

export const KNOWN_CLDR_LANGUAGES: ReadonlyArray<string> = [
  "af",
  "ak",
  "am",
  "an",
  "ar",
  "ars",
  "as",
  "asa",
  "ast",
  "az",
  "bal",
  "be",
  "bem",
  "bez",
  "bg",
  "bho",
  "blo",
  "bn",
  "br",
  "brx",
  "bs",
  "ca",
  "ce",
  "ceb",
  "cgg",
  "chr",
  "ckb",
  "cs",
  "csw",
  "cv",
  "cy",
  "da",
  "de",
  "doi",
  "dsb",
  "dv",
  "ee",
  "el",
  "en",
  "eo",
  "es",
  "et",
  "eu",
  "fa",
  "ff",
  "fi",
  "fil",
  "fo",
  "fr",
  "fur",
  "fy",
  "ga",
  "gd",
  "gl",
  "gsw",
  "gu",
  "guw",
  "gv",
  "ha",
  "haw",
  "he",
  "hi",
  "hr",
  "hsb",
  "hu",
  "hy",
  "ia",
  "id",
  "ie",
  "ig",
  "io",
  "is",
  "it",
  "iu",
  "iw",
  "ja",
  "jgo",
  "jmc",
  "jv",
  "ka",
  "kab",
  "kaj",
  "kcg",
  "kk",
  "kkj",
  "kl",
  "km",
  "kn",
  "ko",
  "kok",
  "ks",
  "ksb",
  "ksh",
  "ku",
  "kw",
  "ky",
  "lag",
  "lb",
  "lg",
  "lij",
  "lld",
  "ln",
  "lo",
  "lt",
  "lv",
  "mas",
  "mg",
  "mgo",
  "mk",
  "ml",
  "mn",
  "mr",
  "ms",
  "mt",
  "my",
  "nah",
  "naq",
  "nb",
  "nd",
  "ne",
  "nl",
  "nn",
  "nnh",
  "no",
  "nr",
  "nso",
  "ny",
  "nyn",
  "om",
  "or",
  "os",
  "pa",
  "pap",
  "pcm",
  "pl",
  "prg",
  "ps",
  "pt",
  "rm",
  "ro",
  "rof",
  "ru",
  "rwk",
  "sa",
  "saq",
  "sat",
  "sc",
  "scn",
  "sd",
  "sdh",
  "se",
  "seh",
  "sgs",
  "shi",
  "si",
  "sk",
  "sl",
  "sma",
  "smi",
  "smj",
  "smn",
  "sms",
  "sn",
  "so",
  "sq",
  "sr",
  "ss",
  "ssy",
  "st",
  "su",
  "sv",
  "sw",
  "syr",
  "ta",
  "te",
  "teo",
  "th",
  "ti",
  "tig",
  "tk",
  "tn",
  "tr",
  "ts",
  "tzm",
  "ug",
  "uk",
  "ur",
  "uz",
  "ve",
  "vec",
  "vi",
  "vo",
  "vun",
  "wa",
  "wae",
  "xh",
  "xog",
  "yi",
  "yo",
  "yue",
  "zh",
  "zu",
];
