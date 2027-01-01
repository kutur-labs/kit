// The package's static CLDR tables against the ICU of the pinned Node. The types of a plural come
// from a table of languages and validation at run time from `Intl.PluralRules`. When the two part,
// the types ask for a category that validation refuses, or accept a message that it refuses.
//
// `cardinal` and `ordinal` below are what `Intl.PluralRules` of Node 26.15.1 answers. One test
// holds ICU to them and another holds the types to them, language by language.
import { describe, expect, expectTypeOf, it } from "vitest";

import { Locale } from "../src/index.ts";
import { RTL_LANGUAGES, RTL_SCRIPTS } from "../src/internal/cldr-direction.ts";
import {
  type CardinalCategories,
  cardinalCategoriesOf,
  KNOWN_CLDR_LANGUAGES,
  type OrdinalCategories,
  ordinalCategoriesOf,
  pluralCategoriesOf,
} from "../src/internal/cldr-plurals.ts";

// The languages of each set of categories, both as words.
const cardinal = {
  other: "id ig ja jv km ko lo ms my su th vi yo yue zh",
  "one other":
    "af ak am an as asa ast az bal bem bez bg bho bn brx ce ceb cgg chr ckb csw da de doi dv ee el en eo et eu fa ff fi fil fo fur fy gl gsw gu guw ha haw hi hu hy ia ie io is jgo jmc ka kab kaj kcg kk kkj kl kn kok ks ksb ku ky lb lg lij ln mas mg mgo mk ml mn mr nah nb nd ne nl nn nnh no nr nso ny nyn om or os pa pap pcm ps rm rof rwk sa saq sc sd sdh seh si sn so sq ss ssy st sv sw syr ta te teo ti tig tk tn tr ts tzm ug ur uz ve vo vun wa wae xh xog yi zu",
  "one few other": "bs hr ro shi sr",
  "one many other": "ca es fr it lld pt scn vec",
  "one two other": "he iu iw naq sat se sma smi smj smn sms",
  "zero one other": "blo cv ksh lag lv prg",
  "one few many other": "be cs lt pl ru sk uk",
  "one two few other": "dsb gd hsb sl",
  "one two few many other": "br ga gv mt sgs",
  "zero one two few many other": "ar ars cy kw",
} as const;

const ordinal = {
  other:
    "af ak am an ar ars asa ast bem bez bg bho br brx bs ce ceb cgg chr ckb cs csw cv da de doi dsb dv ee el eo es et eu fa ff fi fo fur fy gl gsw guw gv ha haw he hr hsb ia id ie ig io is iu iw ja jgo jmc jv kab kaj kcg kkj kl km kn ko ks ksb ksh ku ky lag lb lg ln lt lv mas mg mgo ml mn mt my nah naq nb nd nl nn nnh no nr nso ny nyn om os pa pap pcm pl prg ps pt rm rof ru rwk saq sat sd sdh se seh sgs shi si sk sl sma smi smj smn sms sn so sr ss ssy st su sw syr ta te teo th ti tig tn tr ts tzm ug ur uz ve vo vun wa wae xh xog yi yo yue zh zu",
  "few other": "be tk uk",
  "many other": "it kk lij lld sc scn vec",
  "one other": "bal fil fr ga hu hy lo ms ne ro sv vi",
  "one many other": "ka kw sq",
  "zero one few other": "blo",
  "one few many other": "az",
  "one two few other": "ca en gd kok mr sa",
  "one two many other": "mk",
  "one two few many other": "as bn gu hi or",
  "zero one two few many other": "cy",
} as const;

// Tail-recursive, for the sixty languages of one row.
type Words<S extends string, Found = never> = S extends `${infer Head} ${infer Rest}`
  ? Words<Rest, Found | Head>
  : Found | S;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// The languages of a table whose categories in the types are not the table's.
type CardinalMismatches<Table> = {
  [Categories in keyof Table & string]: Words<Table[Categories] & string> extends infer Language
    ? Language extends string
      ? Same<CardinalCategories<Language>, Words<Categories>> extends true
        ? never
        : Language
      : never
    : never;
}[keyof Table & string];

type OrdinalMismatches<Table> = {
  [Categories in keyof Table & string]: Words<Table[Categories] & string> extends infer Language
    ? Language extends string
      ? Same<OrdinalCategories<Language>, Words<Categories>> extends true
        ? never
        : Language
      : never
    : never;
}[keyof Table & string];

const rows = (table: Readonly<Record<string, string>>): ReadonlyArray<readonly [string, string]> =>
  Object.entries(table).flatMap(([categories, languages]) =>
    languages.split(" ").map((language) => [language, categories] as const),
  );

const sorted = (values: ReadonlyArray<string>): ReadonlyArray<string> => [...values].sort();

describe("plural categories", () => {
  it("covers every known language once in each table", () => {
    const known = sorted(KNOWN_CLDR_LANGUAGES);

    expect(new Set(known).size).toBe(known.length);
    expect(sorted(rows(cardinal).map(([language]) => language))).toEqual(known);
    expect(sorted(rows(ordinal).map(([language]) => language))).toEqual(known);
  });

  it.each(rows(cardinal))("gives %s the cardinal categories of ICU: %s", (language, expected) => {
    expect(
      sorted(new Intl.PluralRules(language).resolvedOptions().pluralCategories),
      "ICU of this Node has other categories than the table of this test",
    ).toEqual(sorted(expected.split(" ")));
    expect(cardinalCategoriesOf(language)).toEqual(expected.split(" "));
    expect(pluralCategoriesOf(language, "cardinal")).toEqual(expected.split(" "));
  });

  it.each(rows(ordinal))("gives %s the ordinal categories of ICU: %s", (language, expected) => {
    expect(
      sorted(
        new Intl.PluralRules(language, { type: "ordinal" }).resolvedOptions().pluralCategories,
      ),
      "ICU of this Node has other categories than the table of this test",
    ).toEqual(sorted(expected.split(" ")));
    expect(ordinalCategoriesOf(language)).toEqual(expected.split(" "));
    expect(pluralCategoriesOf(language, "ordinal")).toEqual(expected.split(" "));
  });

  it("types every known language with the categories ICU has for it", () => {
    expectTypeOf<CardinalMismatches<typeof cardinal>>().toEqualTypeOf<never>();
    expectTypeOf<OrdinalMismatches<typeof ordinal>>().toEqualTypeOf<never>();
    // The check can fail: English has no cardinal `few`.
    expectTypeOf<CardinalMismatches<{ "one few other": "en hr" }>>().toEqualTypeOf<"en">();
    expectTypeOf<OrdinalMismatches<{ other: "en pl" }>>().toEqualTypeOf<"en">();
  });

  it("types the cardinal categories of a locale", () => {
    expectTypeOf<CardinalCategories<"pl">>().toEqualTypeOf<"one" | "few" | "many" | "other">();
    expectTypeOf<CardinalCategories<"en">>().toEqualTypeOf<"one" | "other">();
    expectTypeOf<CardinalCategories<"fr">>().toEqualTypeOf<"one" | "many" | "other">();
    expectTypeOf<CardinalCategories<"es">>().toEqualTypeOf<"one" | "many" | "other">();
    expectTypeOf<CardinalCategories<"ar">>().toEqualTypeOf<
      "zero" | "one" | "two" | "few" | "many" | "other"
    >();
    expectTypeOf<CardinalCategories<"ja">>().toEqualTypeOf<"other">();
    expectTypeOf<CardinalCategories<"he">>().toEqualTypeOf<"one" | "two" | "other">();
    expectTypeOf<CardinalCategories<"hr">>().toEqualTypeOf<"one" | "few" | "other">();
    expectTypeOf<CardinalCategories<"sl">>().toEqualTypeOf<"one" | "two" | "few" | "other">();
    expectTypeOf<CardinalCategories<"ga">>().toEqualTypeOf<
      "one" | "two" | "few" | "many" | "other"
    >();
    expectTypeOf<CardinalCategories<"lv">>().toEqualTypeOf<"zero" | "one" | "other">();
    expectTypeOf<CardinalCategories<"cy">>().toEqualTypeOf<
      "zero" | "one" | "two" | "few" | "many" | "other"
    >();
    expectTypeOf<CardinalCategories<"uk">>().toEqualTypeOf<"one" | "few" | "many" | "other">();
    expectTypeOf<CardinalCategories<"it">>().toEqualTypeOf<"one" | "many" | "other">();
    expectTypeOf<CardinalCategories<"mk">>().toEqualTypeOf<"one" | "other">();
    expectTypeOf<CardinalCategories<"as">>().toEqualTypeOf<"one" | "other">();
    expectTypeOf<CardinalCategories<"az">>().toEqualTypeOf<"one" | "other">();
  });

  it("types the ordinal categories of a locale", () => {
    expectTypeOf<OrdinalCategories<"pl">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"en">>().toEqualTypeOf<"one" | "two" | "few" | "other">();
    expectTypeOf<OrdinalCategories<"fr">>().toEqualTypeOf<"one" | "other">();
    expectTypeOf<OrdinalCategories<"es">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"ar">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"ja">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"he">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"hr">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"sl">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"ga">>().toEqualTypeOf<"one" | "other">();
    expectTypeOf<OrdinalCategories<"lv">>().toEqualTypeOf<"other">();
    expectTypeOf<OrdinalCategories<"cy">>().toEqualTypeOf<
      "zero" | "one" | "two" | "few" | "many" | "other"
    >();
    expectTypeOf<OrdinalCategories<"uk">>().toEqualTypeOf<"few" | "other">();
    expectTypeOf<OrdinalCategories<"it">>().toEqualTypeOf<"many" | "other">();
    expectTypeOf<OrdinalCategories<"mk">>().toEqualTypeOf<"one" | "two" | "many" | "other">();
    expectTypeOf<OrdinalCategories<"as">>().toEqualTypeOf<
      "one" | "two" | "few" | "many" | "other"
    >();
    expectTypeOf<OrdinalCategories<"az">>().toEqualTypeOf<"one" | "few" | "many" | "other">();
  });

  it("takes the categories of a region or a script from its language", () => {
    expectTypeOf<CardinalCategories<"pl-PL">>().toEqualTypeOf<"one" | "few" | "many" | "other">();
    expectTypeOf<CardinalCategories<"pt-BR">>().toEqualTypeOf<"one" | "many" | "other">();
    expectTypeOf<OrdinalCategories<"en-GB">>().toEqualTypeOf<"one" | "two" | "few" | "other">();
    expectTypeOf<CardinalCategories<"sr-Latn-RS">>().toEqualTypeOf<"one" | "few" | "other">();

    expect(cardinalCategoriesOf("pl-PL")).toEqual(["one", "few", "many", "other"]);
    expect(cardinalCategoriesOf("pt-BR")).toEqual(["one", "many", "other"]);
    expect(ordinalCategoriesOf("en-GB")).toEqual(["one", "two", "few", "other"]);
    expect(cardinalCategoriesOf("sr-Latn-RS")).toEqual(["one", "few", "other"]);
  });
});

describe("text direction", () => {
  // TypeScript's library does not declare `getTextInfo` yet.
  interface WithTextInfo extends Intl.Locale {
    readonly getTextInfo: () => { readonly direction: string };
  }

  const hasTextInfo = (locale: Intl.Locale): locale is WithTextInfo => "getTextInfo" in locale;

  const icuDirection = (tag: string): string => {
    const locale = new Intl.Locale(tag);

    if (!hasTextInfo(locale)) throw new Error("This Node has no Intl.Locale#getTextInfo.");

    return locale.getTextInfo().direction;
  };

  it.each([
    ...KNOWN_CLDR_LANGUAGES,
    ...RTL_LANGUAGES,
    ...Array.from(RTL_SCRIPTS, (script) => `en-${script}`),
    "az-Arab",
    "az-Latn",
    "ku-Arab",
    "ku-Latn",
    "sr-Arab",
    "en-Arab",
    "ar-Latn",
    "he-Latn-IL",
    "uz-Arab-AF",
    "pa-Arab",
    "sd-Deva",
    "ks-Deva",
    "zh-Hant-TW",
    "sr-Cyrl-RS",
    "ar-EG",
    "he-IL",
    "pa-PK",
    "ku-IQ",
    "az-IR",
    "uz-AF",
    "sd-IN",
    "ug-KZ",
    "arz",
    "pnb",
    "syr",
    "nqo",
  ])("reads %s in the direction ICU has for it", (tag) => {
    expect(Locale.directionOf(tag)).toBe(icuDirection(tag));
  });
});
