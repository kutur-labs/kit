import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { describe, expect, it as test } from "vitest";

import { Locale } from "../src/index.ts";

describe("canonicalizeLocaleTag", () => {
  test("gives a tag its canonical case and its current subtags", () => {
    expect(Locale.canonicalizeLocaleTag("PL-pl")).toBe("pl-PL");
    expect(Locale.canonicalizeLocaleTag("zh-hant-tw")).toBe("zh-Hant-TW");
    expect(Locale.canonicalizeLocaleTag("  pt-br  ")).toBe("pt-BR");
    // A deprecated language subtag becomes the one that replaced it.
    expect(Locale.canonicalizeLocaleTag("iw")).toBe("he");
  });

  test.each(["mul", "und", "zxx", "MUL", "und-PL", "mul-Latn"])(
    "refuses the umbrella tag %s",
    (tag) => {
      expect(Locale.canonicalizeLocaleTag(tag)).toBeUndefined();
    },
  );

  test.each(["en-x-pirate", "de-u-co-phonebk", "x-private", "en-a-bbb", "i-klingon"])(
    "refuses %s, which has an extension or a private-use subtag",
    (tag) => {
      expect(Locale.canonicalizeLocaleTag(tag)).toBeUndefined();
    },
  );

  test.each(["", "e", "en_US", "en--US", "en-US-", "123", "toolongtag", "pl PL", "en-US-posix"])(
    "refuses the malformed or variant-extension tag %j",
    (tag) => {
      expect(Locale.canonicalizeLocaleTag(tag)).toBeUndefined();
    },
  );
});

describe("LocaleTag", () => {
  const decode = Schema.decodeUnknownEffect(Locale.LocaleTag);
  const encode = Schema.encodeEffect(Locale.LocaleTag);

  it.effect("decodes a tag to its canonical form and encodes it unchanged", () =>
    Effect.gen(function* () {
      const tag = yield* decode("PL-pl");

      expect(tag).toBe("pl-PL");
      expect(yield* encode(tag)).toBe("pl-PL");
      expect(yield* decode(yield* encode(tag))).toBe(tag);
    }),
  );

  it.effect("fails on umbrella, extended and malformed tags", () =>
    Effect.gen(function* () {
      for (const tag of ["und", "zxx", "en-x-pirate", "de-u-co-phonebk", "en_US", "", 7]) {
        const exit = yield* Effect.exit(decode(tag));

        expect(exit._tag, String(tag)).toBe("Failure");
      }
    }),
  );
});

describe("negotiate", () => {
  const supported = ["en", "pl", "de"] as const;
  const options = { default: "en" } as const;

  test("prefers the highest quality over the order of the header", () => {
    expect(Locale.negotiate("de;q=0.5, pl;q=0.9", supported, options)).toBe("pl");
    expect(Locale.negotiate("en;q=0.1, pl", supported, options)).toBe("pl");
  });

  test("breaks a tie of qualities by the order of the header", () => {
    expect(Locale.negotiate("de;q=0.8, pl;q=0.8", supported, options)).toBe("de");
    expect(Locale.negotiate("pl;q=0.8, de;q=0.8", supported, options)).toBe("pl");
  });

  test("never returns a tag the header excludes with q=0", () => {
    // Without the exclusion the wildcard takes the first supported locale.
    expect(Locale.negotiate("*", ["pl", "de"], { default: "de" })).toBe("pl");
    expect(Locale.negotiate("pl;q=0, *", ["pl", "de"], { default: "de" })).toBe("de");
    // Truncating pl-PL would reach the excluded pl.
    expect(Locale.negotiate("pl-PL", ["pl", "en"], options)).toBe("pl");
    expect(Locale.negotiate("pl;q=0, pl-PL", ["pl", "en"], options)).toBe("en");
    // A region of the asked language would match, were it not excluded.
    expect(Locale.negotiate("de", ["de-AT", "en"], options)).toBe("de-AT");
    expect(Locale.negotiate("de-AT;q=0, de", ["de-AT", "en"], options)).toBe("en");
    // A custom fallback would reach the excluded de.
    const fallbacks = { fr: "de" };

    expect(Locale.negotiate("fr", ["de", "en"], { default: "en", fallbacks })).toBe("de");
    expect(Locale.negotiate("fr, de;q=0", ["de", "en"], { default: "en", fallbacks })).toBe("en");
  });

  test("excludes only the tag named with q=0, not its language", () => {
    expect(Locale.negotiate("en-US;q=0, en", ["en", "pl"], { default: "pl" })).toBe("en");
    expect(Locale.negotiate("pl-PL;q=0, pl", ["pl-PL", "pl"], { default: "pl" })).toBe("pl");
  });

  test("takes the first supported locale for a wildcard, unless the wildcard has q=0", () => {
    expect(Locale.negotiate("ja, *;q=0.1", ["pl", "de"], { default: "de" })).toBe("pl");
    expect(Locale.negotiate("*;q=0", ["pl", "de"], { default: "de" })).toBe("de");
    expect(Locale.negotiate("pl, *;q=0", ["pl", "de"], { default: "de" })).toBe("pl");
  });

  test("ignores an entry whose quality is malformed", () => {
    for (const quality of ["abc", "1.5", "0.1234", "-1", ""]) {
      expect(Locale.negotiate(`pl;q=${quality}, de;q=0.8`, supported, options), quality).toBe("de");
    }

    // The same entry with a valid quality wins, so the cases above are ignored and not ranked low.
    expect(Locale.negotiate("pl;q=0.9, de;q=0.8", supported, options)).toBe("pl");
  });

  test("reads the quality after other parameters and ignores malformed ranges", () => {
    expect(Locale.negotiate("pl;level=1;q=0.2, de;q=0.5", supported, options)).toBe("de");
    expect(Locale.negotiate("en_US, not a tag, pl", supported, options)).toBe("pl");
  });

  test("falls back from a region to its language and from a language to a region", () => {
    expect(Locale.negotiate("pl-PL", ["en", "pl"], options)).toBe("pl");
    expect(Locale.negotiate("pl", ["en", "pl-PL"], options)).toBe("pl-PL");
    expect(Locale.negotiate("zh-Hant-TW", ["en", "zh-Hant"], options)).toBe("zh-Hant");
  });

  test("matches without regard to case and returns the supported spelling", () => {
    expect(Locale.negotiate("PL-pl", ["en", "pl-PL"], options)).toBe("pl-PL");
    expect(Locale.negotiate("pt-br", ["en", "pt-BR"], options)).toBe("pt-BR");
  });

  test("follows custom fallbacks before the default", () => {
    const fallbacks = { "pt-BR": "pt-PT", ca: ["es", "fr"] };

    expect(Locale.negotiate("pt-BR", ["en", "pt-PT"], { default: "en", fallbacks })).toBe("pt-PT");
    expect(Locale.negotiate("ca", ["en", "fr"], { default: "en", fallbacks })).toBe("fr");
    expect(Locale.negotiate("ca", ["en", "fr", "es"], { default: "en", fallbacks })).toBe("es");
  });

  test("returns the default for an unknown language and for no header", () => {
    expect(Locale.negotiate("ja", ["en", "pl"], { default: "pl" })).toBe("pl");
    expect(Locale.negotiate(undefined, ["en", "pl"], { default: "pl" })).toBe("pl");
    expect(Locale.negotiate("   ", ["en", "pl"], { default: "pl" })).toBe("pl");
    expect(Locale.negotiate("ja;q=abc", ["en", "pl"], { default: "pl" })).toBe("pl");
  });
});

describe("fallbackChain", () => {
  test("lists explicit fallbacks, then shorter tags, then the default", () => {
    expect(
      Locale.fallbackChain("zh-Hant-TW", {
        fallbacks: { "zh-Hant": ["zh-HK", "zh"] },
        default: "en",
      }),
    ).toEqual(["zh-Hant-TW", "zh-Hant", "zh-HK", "zh", "en"]);
  });

  test("ends on a cycle of fallbacks and lists each locale once", () => {
    expect(Locale.fallbackChain("aa", { fallbacks: { aa: "bb", bb: "aa" } })).toEqual(["aa", "bb"]);
    expect(
      Locale.fallbackChain("pt-BR", {
        fallbacks: { "pt-BR": "pt-PT", "pt-PT": "pt-BR" },
        default: "en",
      }),
    ).toEqual(["pt-BR", "pt-PT", "pt", "en"]);
    expect(Locale.fallbackChain("aa", { fallbacks: { aa: "aa" } })).toEqual(["aa"]);
  });

  test("does not repeat a default the chain already reached", () => {
    expect(Locale.fallbackChain("en-GB", { default: "en" })).toEqual(["en-GB", "en"]);
  });

  test("prefers explicit fallbacks and regional parents before broader truncation", () => {
    expect(Locale.fallbackChain("zh-Hant-TW", { fallbacks: { "zh-Hant-TW": "zh-HK" } })).toEqual([
      "zh-Hant-TW",
      "zh-HK",
      "zh-Hant",
      "zh",
    ]);
  });

  test("excludes subtags and falls back from excluded default or regional siblings", () => {
    expect(Locale.negotiate("en;q=0", ["en", "pl"], { default: "en" })).toBe("pl");
    expect(Locale.negotiate("pl;q=0, *", ["pl-PL", "en"], { default: "en" })).toBe("en");
    expect(Locale.negotiate("pl;q=0, pl-PL;q=0.8", ["pl-PL", "en"], { default: "en" })).toBe(
      "pl-PL",
    );
    expect(Locale.negotiate("en-US, pl;q=0.5", ["en-GB", "pl"], { default: "pl" })).toBe("en-GB");
  });

  test("finds a fallback whatever the case of the tag or of its key", () => {
    expect(Locale.fallbackChain("PT-br", { fallbacks: { "pt-br": "es" } })).toEqual([
      "pt-BR",
      "es",
      "pt",
    ]);
  });
});

describe("directionOf", () => {
  test("reads right to left for the languages written so", () => {
    for (const tag of ["ar", "he", "fa", "ur", "ps", "yi", "ckb", "ar-EG", "he-IL", "AR"]) {
      expect(Locale.directionOf(tag), tag).toBe("rtl");
    }

    for (const tag of ["en", "pl", "ja", "zh-Hant-TW", "ku", "az"]) {
      expect(Locale.directionOf(tag), tag).toBe("ltr");
    }
  });

  test.each([
    ["az-Arab", "rtl"],
    ["az-Latn", "ltr"],
    ["ku-Arab", "rtl"],
    ["ku-Latn", "ltr"],
    ["sr-Arab", "rtl"],
    ["en-Arab", "rtl"],
    ["ar-Latn", "ltr"],
    ["he-Latn-IL", "ltr"],
    ["uz-Arab-AF", "rtl"],
    ["en-arab", "rtl"],
    ["pa-PK", "rtl"],
    ["ku-IQ", "rtl"],
    ["az-IR", "rtl"],
    ["uz-AF", "rtl"],
    ["sd-IN", "ltr"],
    ["ug-KZ", "ltr"],
    ["arz", "rtl"],
    ["pnb", "rtl"],
    ["syr", "rtl"],
    ["nqo", "rtl"],
  ] as const)("lets the script of %s decide: %s", (tag, direction) => {
    expect(Locale.directionOf(tag)).toBe(direction);
  });
});

describe("isolateBidi", () => {
  test("wraps text in a first strong isolate and its end", () => {
    expect(Locale.isolateBidi("שלום")).toBe("\u2068שלום\u2069");
    expect(Locale.isolateBidi("")).toBe("\u2068\u2069");
  });
});

describe("primarySubtag", () => {
  test("is the language of a tag, in lower case", () => {
    expect(Locale.primarySubtag("pt-BR")).toBe("pt");
    expect(Locale.primarySubtag(" ZH-hant ")).toBe("zh");
    expect(Locale.primarySubtag("en")).toBe("en");
  });
});
