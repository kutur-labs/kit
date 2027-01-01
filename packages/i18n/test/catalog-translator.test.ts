// Catalogs and the translator, through the public API. Formatted text is written out as the ICU
// of the pinned Node gives it, so a change in what a reader sees fails here.
import { createHash } from "node:crypto";
import { format, inspect } from "node:util";

import { it } from "@effect/vitest";
import { DateTime, Effect, Option, Predicate, Redacted, Result, Schema } from "effect";
import { describe, expect, it as test } from "vitest";

import { Catalog, I18nError, Locale, Param, Slot, Translator } from "../src/index.ts";
import { sha256Hex } from "../src/internal/fingerprint.ts";

class App extends Catalog.Service<App>()("test/App", {
  locales: ["en", "en-GB", "pl", "ar"],
  default: "en",
  inherits: { "en-GB": "en" },
}) {}

class Plurals extends Catalog.Service<Plurals>()("test/Plurals", {
  locales: ["en", "pl", "fr", "es", "ar", "ja"],
  default: "en",
}) {}

const isI18nError = Schema.is(
  Schema.Union([
    I18nError.CatalogDefinitionError,
    I18nError.FormattingError,
    I18nError.InvalidLocaleTag,
    I18nError.LocalizedModuleError,
    I18nError.MessageFormatError,
  ]),
);

// The package's error that a call threw, or `undefined` when it returned. Anything else that is
// thrown fails the test as it is.
const thrownBy = (run: () => void): I18nError.I18nError | undefined =>
  Result.match(Result.try(run), {
    onSuccess: () => undefined,
    onFailure: (error) => {
      if (isI18nError(error)) return error;

      throw error;
    },
  });

// Every way a value is printed by accident: as a string, in a log and as JSON.
type Sensitive = Redacted.Redacted<string | ReadonlyArray<string | object>>;

type Printable = Sensitive | I18nError.I18nError | Readonly<Record<string, Sensitive>>;

const printed = (value: Printable): string =>
  [format("%s", value), inspect(value, { depth: 8 }), JSON.stringify(value)].join("\n");

const nbsp = "\u00a0";

describe("cardinal plurals", () => {
  // Each branch is the name of its category, so a test reads which one was chosen.
  const forms = Plurals.message(
    { params: { count: Param.integer() } },
    {
      en: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),
      pl: ({ m, p }) => m.plural(p.count, { one: "one", few: "few", many: "many", other: "other" }),
      fr: ({ m, p }) => m.plural(p.count, { one: "one", many: "many", other: "other" }),
      es: ({ m, p }) => m.plural(p.count, { one: "one", many: "many", other: "other" }),
      ar: ({ m, p }) =>
        m.plural(p.count, {
          zero: "zero",
          one: "one",
          two: "two",
          few: "few",
          many: "many",
          other: "other",
        }),
      ja: ({ m, p }) => m.plural(p.count, { other: "other" }),
    },
  );

  const decimals = Plurals.message(
    { params: { count: Param.number() } },
    {
      en: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),
      pl: ({ m, p }) => m.plural(p.count, { one: "one", few: "few", many: "many", other: "other" }),
      fr: ({ m, p }) => m.plural(p.count, { one: "one", many: "many", other: "other" }),
      es: ({ m, p }) => m.plural(p.count, { one: "one", many: "many", other: "other" }),
      ar: ({ m, p }) =>
        m.plural(p.count, {
          zero: "zero",
          one: "one",
          two: "two",
          few: "few",
          many: "many",
          other: "other",
        }),
      ja: ({ m, p }) => m.plural(p.count, { other: "other" }),
    },
  );

  test.each([
    [0, "many"],
    [1, "one"],
    [2, "few"],
    [3, "few"],
    [4, "few"],
    [5, "many"],
    [11, "many"],
    [12, "many"],
    [14, "many"],
    [21, "many"],
    [22, "few"],
    [24, "few"],
    [25, "many"],
    [100, "many"],
    [102, "few"],
    [-1, "one"],
  ])("chooses the Polish form of %d: %s", (count, category) => {
    expect(Plurals.forLocale("pl").text(forms, { count })).toBe(category);
  });

  test("chooses the Polish form of a fraction by the number as it is shown", () => {
    const pl = Plurals.forLocale("pl");

    // A fraction is `other` in Polish. An integer param shows 1.5 as 2, which is `few`.
    expect(pl.text(decimals, { count: 1.5 })).toBe("other");
    expect(pl.text(forms, { count: 1.5 })).toBe("few");
    expect(pl.text(decimals, { count: 5 })).toBe("many");
  });

  test.each([
    ["en", 0, "other"],
    ["en", 1, "one"],
    ["en", 2, "other"],
    ["en", 21, "other"],
    ["fr", 0, "one"],
    ["fr", 1, "one"],
    ["fr", 2, "other"],
    ["fr", 1_000_000, "many"],
    ["fr", 1_000_001, "other"],
    ["es", 0, "other"],
    ["es", 1, "one"],
    ["es", 1_000_000, "many"],
    ["es", 2_000_000, "many"],
    ["ar", 0, "zero"],
    ["ar", 1, "one"],
    ["ar", 2, "two"],
    ["ar", 3, "few"],
    ["ar", 10, "few"],
    ["ar", 11, "many"],
    ["ar", 99, "many"],
    ["ar", 100, "other"],
    ["ar", 102, "other"],
    ["ar", 103, "few"],
    ["ja", 0, "other"],
    ["ja", 1, "other"],
    ["ja", 2, "other"],
  ] as const)("chooses the %s form of %d: %s", (locale, count, category) => {
    expect(Plurals.forLocale(locale).text(forms, { count })).toBe(category);
  });

  test("puts the formatted number into the branch it chose", () => {
    const items = Plurals.message(
      { params: { count: Param.integer() } },
      {
        en: ({ m, p }) =>
          m.plural(p.count, { one: m`${p.count} item`, other: m`${p.count} items` }),
        pl: ({ m, p }) =>
          m.plural(p.count, {
            one: m`${p.count} produkt`,
            few: m`${p.count} produkty`,
            many: m`${p.count} produktów`,
            other: m`${p.count} produktu`,
          }),
        fr: ({ m, p }) =>
          m.plural(p.count, {
            one: m`${p.count} article`,
            many: m`${p.count} d'articles`,
            other: m`${p.count} articles`,
          }),
        es: ({ m, p }) =>
          m.plural(p.count, {
            one: m`${p.count} artículo`,
            many: m`${p.count} de artículos`,
            other: m`${p.count} artículos`,
          }),
        ar: "-",
        ja: ({ m, p }) => m.plural(p.count, { other: m`${p.count}個` }),
      },
    );

    expect(Plurals.forLocale("en").text(items, { count: 1 })).toBe("1 item");
    expect(Plurals.forLocale("en").text(items, { count: 1_000_000 })).toBe("1,000,000 items");
    expect(Plurals.forLocale("pl").text(items, { count: 22 })).toBe("22 produkty");
    expect(Plurals.forLocale("pl").text(items, { count: 1_000_000 })).toBe(
      `1${nbsp}000${nbsp}000 produktów`,
    );
    expect(Plurals.forLocale("es").text(items, { count: 1_000_000 })).toBe(
      "1.000.000 de artículos",
    );
    expect(Plurals.forLocale("ja").text(items, { count: 3 })).toBe("3個");
  });

  test("prefers an exact case to the category of the same number", () => {
    const exact = App.message(
      { params: { count: Param.integer() } },
      {
        en: ({ m, p }) =>
          m.plural(p.count, { one: "one", other: "other", "=0": "none", "=1": "exactly one" }),
        pl: ({ m, p }) =>
          m.plural(p.count, {
            "=0": "brak",
            one: "one",
            few: "few",
            many: "many",
            other: "other",
          }),
        ar: "-",
      },
    );

    const en = App.forLocale("en");

    expect(en.text(exact, { count: 0 })).toBe("none");
    expect(en.text(exact, { count: -0 })).toBe("none");
    expect(en.text(exact, { count: 1 })).toBe("exactly one");
    // English has `one` for -1 too, which no exact case names.
    expect(en.text(exact, { count: -1 })).toBe("one");
    expect(en.text(exact, { count: 2 })).toBe("other");
    expect(App.forLocale("pl").text(exact, { count: 0 })).toBe("brak");
    expect(App.forLocale("pl").text(exact, { count: 5 })).toBe("many");
  });
});

describe("ordinal plurals", () => {
  const place = App.message(
    { params: { rank: Param.integer() } },
    {
      en: ({ m, p }) =>
        m.ordinal(p.rank, {
          one: m`${p.rank}st`,
          two: m`${p.rank}nd`,
          few: m`${p.rank}rd`,
          other: m`${p.rank}th`,
        }),
      pl: ({ m, p }) => m.ordinal(p.rank, { other: m`${p.rank}.` }),
      ar: ({ m, p }) => m.ordinal(p.rank, { other: m`${p.rank}.` }),
    },
  );

  test.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [23, "23rd"],
    [101, "101st"],
    [111, "111th"],
  ])("ranks %d in English as %s", (rank, expected) => {
    expect(App.forLocale("en").text(place, { rank })).toBe(expected);
  });

  test("has one ordinal form in Polish", () => {
    for (const rank of [1, 2, 3, 22]) {
      expect(App.forLocale("pl").text(place, { rank })).toBe(`${rank}.`);
    }
  });

  test("keeps cardinal and ordinal rules apart for one number", () => {
    const both = App.message(
      { params: { count: Param.integer() } },
      {
        en: ({ m, p }) =>
          m`${m.plural(p.count, { one: "one", other: "other" })}/${m.ordinal(p.count, { one: "first", two: "second", few: "third", other: "nth" })}`,
        pl: "-",
        ar: "-",
      },
    );

    expect(App.forLocale("en").text(both, { count: 2 })).toBe("other/second");
    expect(App.forLocale("en").text(both, { count: 21 })).toBe("other/first");
  });
});

describe("plurals of formatted numbers", () => {
  const stars = (rating: Param.ParamDef<number, Param.ParamKind, false, true>) =>
    App.message(
      { params: { rating } },
      {
        en: ({ m, p }) =>
          m.plural(p.rating, { one: m`${p.rating} star`, other: m`${p.rating} stars` }),
        pl: ({ m, p }) =>
          m.plural(p.rating, {
            one: m`${p.rating} gwiazdka`,
            few: m`${p.rating} gwiazdki`,
            many: m`${p.rating} gwiazdek`,
            other: m`${p.rating} gwiazdki`,
          }),
        ar: "-",
      },
    );

  test("chooses the form of the digits that are shown", () => {
    const en = App.forLocale("en");

    // "1.0" is not singular in English, though 1 is.
    expect(en.text(stars(Param.number({ minimumFractionDigits: 1 })), { rating: 1 })).toBe(
      "1.0 stars",
    );
    expect(en.text(stars(Param.number()), { rating: 1 })).toBe("1 star");
    expect(en.text(stars(Param.integer()), { rating: 1 })).toBe("1 star");
    expect(
      App.forLocale("pl").text(stars(Param.number({ minimumFractionDigits: 1 })), { rating: 1 }),
    ).toBe("1,0 gwiazdki");
  });

  test("chooses the form of a percentage on the scale it is shown in", () => {
    const share = stars(Param.percent());

    expect(App.forLocale("en").text(share, { rating: 0.01 })).toBe("1% star");
    expect(App.forLocale("en").text(share, { rating: 1 })).toBe("100% stars");
    expect(App.forLocale("pl").text(share, { rating: 0.01 })).toBe("1% gwiazdka");
    expect(App.forLocale("pl").text(share, { rating: 0.02 })).toBe("2% gwiazdki");
    expect(App.forLocale("pl").text(share, { rating: 0.05 })).toBe("5% gwiazdek");
    expect(App.forLocale("pl").text(share, { rating: 1 })).toBe("100% gwiazdek");
  });
});

describe("m.select and m.match", () => {
  const gender = Param.enum(["feminine", "masculine", "other"]);

  const liked = App.message(
    { params: { gender, count: Param.integer(), name: Param.string() } },
    {
      en: ({ m, p }) =>
        m.match(
          [p.count, p.gender],
          [
            [["one", "*"], m`${p.name} liked ${p.count} post`],
            [["*", "*"], m`${p.name} liked ${p.count} posts`],
          ],
        ),
      pl: ({ m, p }) =>
        m.match(
          [p.count, p.gender],
          [
            [["=0", "*"], m`${p.name}: brak polubień`],
            [["one", "feminine"], m`${p.name} polubiła ${p.count} wpis`],
            [["few", "feminine"], m`${p.name} polubiła ${p.count} wpisy`],
            [["many", "feminine"], m`${p.name} polubiła ${p.count} wpisów`],
            [["other", "feminine"], m`${p.name} polubiła ${p.count} wpisu`],
            [["one", "masculine"], m`${p.name} polubił ${p.count} wpis`],
            [["few", "masculine"], m`${p.name} polubił ${p.count} wpisy`],
            [["many", "masculine"], m`${p.name} polubił ${p.count} wpisów`],
            [["other", "masculine"], m`${p.name} polubił ${p.count} wpisu`],
            [["one", "*"], m`${p.name}: ${p.count} polubiony wpis`],
            [["*", "*"], m`${p.name}: polubione wpisy (${p.count})`],
          ],
        ),
      ar: "-",
    },
  );

  test.each([
    ["feminine", 1, "Ola polubiła 1 wpis"],
    ["feminine", 2, "Ola polubiła 2 wpisy"],
    ["feminine", 5, "Ola polubiła 5 wpisów"],
    ["feminine", 22, "Ola polubiła 22 wpisy"],
    ["masculine", 1, "Ola polubił 1 wpis"],
    ["masculine", 4, "Ola polubił 4 wpisy"],
    ["masculine", 12, "Ola polubił 12 wpisów"],
    ["other", 1, "Ola: 1 polubiony wpis"],
    ["other", 2, "Ola: polubione wpisy (2)"],
    ["other", 5, "Ola: polubione wpisy (5)"],
    ["feminine", 0, "Ola: brak polubień"],
    ["masculine", -0, "Ola: brak polubień"],
    ["other", 0, "Ola: brak polubień"],
  ] as const)("matches %s and %d in Polish", (value, count, expected) => {
    expect(App.forLocale("pl").text(liked, { gender: value, count, name: "Ola" })).toBe(expected);
  });

  test("ranks match selectors left to right per MessageFormat 2", () => {
    const message = App.message(
      { params: { gender, count: Param.integer() } },
      {
        en: "-",
        pl: ({ m, p }) =>
          m.match(
            [p.gender, p.count],
            [
              [["*", "=0"], "zero"],
              [["feminine", "many"], "feminine-many"],
              [["*", "*"], "rest"],
            ],
          ),
        ar: "-",
      },
    );

    expect(App.forLocale("pl").text(message, { gender: "feminine", count: 0 })).toBe(
      "feminine-many",
    );
  });

  test("matches the plural rules of the locale that is rendered", () => {
    const en = App.forLocale("en");

    expect(en.text(liked, { gender: "feminine", count: 1, name: "Ola" })).toBe("Ola liked 1 post");
    expect(en.text(liked, { gender: "feminine", count: 22, name: "Ola" })).toBe(
      "Ola liked 22 posts",
    );
  });

  test("prefers an exact key to a category or wildcard written before it", () => {
    const message = App.message(
      { params: { gender, count: Param.integer() } },
      {
        en: ({ m, p }) =>
          m.match(
            [p.gender, p.count],
            [
              [["*", "*"], "rest"],
              [["feminine", "one"], "category"],
              [["feminine", "=1"], "exact"],
            ],
          ),
        pl: ({ m, p }) => m`${p.count} produktów`,
        ar: "-",
      },
    );

    expect(App.forLocale("en").text(message, { gender: "feminine", count: 1 })).toBe("exact");
    expect(App.forLocale("en").text(message, { gender: "feminine", count: 2 })).toBe("rest");
    expect(App.forLocale("pl").text(message, { gender: "other", count: -0 })).toBe("0 produktów");
  });

  test("selects the branch of an enum value", () => {
    const greeting = App.message(
      { params: { gender, name: Param.string() } },
      {
        en: ({ m, p }) => m`Welcome, ${p.name}`,
        pl: ({ m, p }) =>
          m.select(p.gender, {
            feminine: m`Witaj, droga ${p.name}`,
            masculine: m`Witaj, drogi ${p.name}`,
            other: m`Witaj, ${p.name}`,
          }),
        ar: "-",
      },
    );

    const pl = App.forLocale("pl");

    expect(pl.text(greeting, { gender: "feminine", name: "Ola" })).toBe("Witaj, droga Ola");
    expect(pl.text(greeting, { gender: "masculine", name: "Jan" })).toBe("Witaj, drogi Jan");
    expect(pl.text(greeting, { gender: "other", name: "Kit" })).toBe("Witaj, Kit");
    expect(App.forLocale("en").text(greeting, { gender: "other", name: "Kit" })).toBe(
      "Welcome, Kit",
    );
  });
});

describe("rich slots", () => {
  interface Element {
    readonly tag: string;
    readonly label?: string;
    readonly children?: ReadonlyArray<string | Element>;
  }

  const legal = App.catalog("legal", {
    accept: App.message(
      {
        params: { site: Param.string() },
        slots: { icon: Slot.node, terms: Slot.text, strong: Slot.wrap, note: Slot.wrap },
      },
      {
        en: ({ m, p, s }) =>
          m`${s.icon} ${s.strong(m`Read the ${s.terms(m`terms of ${p.site}`)}`)}${s.note(s.strong("!"))}`,
        pl: ({ m, p, s }) =>
          m`${s.icon} ${s.strong(m`Przeczytaj ${s.terms(m`regulamin ${p.site}`)}`)}${s.note(s.strong("!"))}`,
        ar: ({ m, p, s }) => m`${s.icon}${s.strong(s.terms(m`${p.site}`))}${s.note("")}`,
      },
    ),
  });

  test("returns the text and whatever each handler made, in order", () => {
    const parts = App.forLocale("en").rich<
      Element,
      typeof legal.accept.params,
      typeof legal.accept.slots
    >(legal.accept, {
      params: { site: "Kit" },
      slots: {
        icon: { tag: "icon" },
        terms: (label) => ({ tag: "a", label }),
        strong: (children) => ({ tag: "strong", children }),
        note: (children) => ({ tag: "small", children }),
      },
    });

    expect(parts).toEqual([
      { tag: "icon" },
      " ",
      { tag: "strong", children: ["Read the ", { tag: "a", label: "terms of Kit" }] },
      { tag: "small", children: [{ tag: "strong", children: ["!"] }] },
    ]);
  });

  test("renders one message as a plain-text and as an HTML email", () => {
    const pl = App.forLocale("pl");

    const plain = pl.renderText(legal.accept, {
      params: { site: "Kit" },
      slots: {
        icon: "",
        terms: (label) => `${label} (https://kit.test/terms)`,
        strong: (children) => children.join(""),
        note: (children) => children.join(""),
      },
    });

    const html = pl.renderText(legal.accept, {
      params: { site: "Kit" },
      slots: {
        icon: '<img src="icon.png" alt="">',
        terms: (label) => `<a href="https://kit.test/terms">${label}</a>`,
        strong: (children) => `<strong>${children.join("")}</strong>`,
        note: (children) => `<small>${children.join("")}</small>`,
      },
    });

    expect(plain).toBe(" Przeczytaj regulamin Kit (https://kit.test/terms)!");
    expect(html).toBe(
      '<img src="icon.png" alt=""> <strong>Przeczytaj <a href="https://kit.test/terms">regulamin Kit</a></strong><small><strong>!</strong></small>',
    );
  });

  test("puts a slot inside the branch of a plural", () => {
    const cart = App.message(
      { params: { count: Param.integer() }, slots: { link: Slot.text } },
      {
        en: ({ m, p, s }) =>
          m.plural(p.count, {
            "=0": m`Your cart is empty. ${s.link("Browse")}`,
            one: m`${p.count} item. ${s.link("Pay")}`,
            other: m`${p.count} items. ${s.link("Pay")}`,
          }),
        pl: ({ m, s }) => m`${s.link("-")}`,
        ar: ({ m, s }) => m`${s.link("-")}`,
      },
    );

    const render = (count: number) =>
      App.forLocale("en").renderText(cart, {
        params: { count },
        slots: { link: (label) => `[${label}]` },
      });

    expect(render(0)).toBe("Your cart is empty. [Browse]");
    expect(render(1)).toBe("1 item. [Pay]");
    expect(render(3)).toBe("3 items. [Pay]");
  });

  test("refuses to render a message with slots as text", () => {
    const thrown = thrownBy(() => {
      // @ts-expect-error -- the message declares slots, which `text` has no handlers for
      App.forLocale("en").text(legal.accept, { site: "Kit" });
    });

    expect(thrown).toBeInstanceOf(I18nError.FormattingError);
    expect(thrown).toMatchObject({ locale: "en", reason: "Message requires rich slots." });
  });
});

describe("redacted params", () => {
  const secret = "493021-kit-secret";

  const email = App.catalog("email", {
    code: App.message(
      { params: { code: Param.redacted(), name: Param.string() }, slots: { strong: Slot.text } },
      {
        en: ({ m, p, s }) => m`${p.name}, your code is ${s.strong(m`${p.code}`)}`,
        pl: ({ m, p, s }) => m`${p.name}, Twój kod to ${s.strong(m`${p.code}`)}`,
        ar: ({ m, p, s }) => m`${p.name} ${s.strong(m`${p.code}`)}`,
      },
    ),
    plain: App.message(
      { params: { code: Param.redacted() } },
      {
        en: ({ m, p }) => m`Code: ${p.code}`,
        pl: ({ m, p }) => m`Kod: ${p.code}`,
        ar: ({ m, p }) => m`${p.code}`,
      },
    ),
    subject: App.message(
      { params: { name: Param.string() } },
      {
        en: ({ m, p }) => m`Sign in, ${p.name}`,
        pl: ({ m, p }) => m`Zaloguj się, ${p.name}`,
        ar: ({ m, p }) => m`${p.name}`,
      },
    ),
  });

  const pl = App.forLocale("pl");

  test("returns the text of a message with a secret as Redacted", () => {
    const body = pl.text(email.plain, { code: Redacted.make(secret) });

    expect(Redacted.isRedacted(body)).toBe(true);
    expect(Redacted.value(body)).toBe(`Kod: ${secret}`);
    expect(printed(body)).not.toContain(secret);
    expect(printed({ body })).not.toContain(secret);
    // A message without a secret is a string as it is.
    expect(pl.text(email.subject, { name: "Ola" })).toBe("Zaloguj się, Ola");
  });

  test("returns rich parts and rendered text with a secret as Redacted", () => {
    const params = { code: Redacted.make(secret), name: "Ola" };

    const parts = pl.rich(email.code, {
      params,
      slots: { strong: (label) => ({ strong: label }) },
    });

    const html = pl.renderText(email.code, {
      params,
      slots: { strong: (label) => `<strong>${label}</strong>` },
    });

    expect(Redacted.isRedacted(parts)).toBe(true);
    // Text and a param beside it may be one string or two.
    expect(Redacted.value(parts).filter(Predicate.isString).join("")).toBe("Ola, Twój kod to ");
    expect(Redacted.value(parts).at(-1)).toEqual({ strong: secret });
    expect(Redacted.isRedacted(html)).toBe(true);
    expect(Redacted.value(html)).toBe(`Ola, Twój kod to <strong>${secret}</strong>`);
    expect(printed(html)).not.toContain(secret);
    expect(printed(parts)).not.toContain(secret);
  });

  test("keeps the secret out of the error when a handler throws with it", () => {
    const thrown = thrownBy(() => {
      pl.renderText(email.code, {
        params: { code: Redacted.make(secret), name: "Ola" },
        slots: {
          strong: (label) => {
            throw new Error(`cannot draw ${label}`);
          },
        },
      });
    });

    expect(thrown).toBeInstanceOf(I18nError.FormattingError);
    expect(thrown).toMatchObject({ locale: "pl" });
    expect(printed(thrown ?? {})).not.toContain(secret);
    // An error that did carry the label would show it.
    expect(printed(new I18nError.FormattingError({ locale: "pl", reason: secret }))).toContain(
      secret,
    );
    expect(thrown).not.toHaveProperty("cause");
  });

  test("keeps a value that Intl refuses out of the error", () => {
    const paid = App.message(
      { params: { price: Param.dynamicCurrency() } },
      {
        en: ({ m, p }) => m`Paid ${p.price}`,
        pl: ({ m, p }) => m`Zapłacono ${p.price}`,
        ar: ({ m, p }) => m`${p.price}`,
      },
    );

    // The same message renders with a currency Intl knows.
    expect(pl.text(paid, { price: { amount: 9.99, currency: "EUR" } })).toBe(
      `Zapłacono 9,99${nbsp}€`,
    );

    const thrown = thrownBy(() => {
      pl.text(paid, { price: { amount: 9.99, currency: "NOTACURRENCY" } });
    });

    expect(thrown).toBeInstanceOf(I18nError.FormattingError);
    expect(printed(thrown ?? {})).not.toContain("NOTACURRENCY");
  });

  test("leaves secrets out of the fingerprint, which is of the catalog alone", () => {
    const before = Catalog.fingerprint(email, "pl");

    pl.text(email.plain, { code: Redacted.make(secret) });

    expect(Catalog.fingerprint(email, "pl")).toBe(before);
    expect(before).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("dates", () => {
  const warsaw = { timeZone: "Europe/Warsaw", dateStyle: "long", timeStyle: "short" } as const;

  const event = App.message(
    { params: { at: Param.date(warsaw) } },
    {
      en: ({ m, p }) => m`Starts ${p.at}`,
      pl: ({ m, p }) => m`Początek: ${p.at}`,
      ar: ({ m, p }) => m`${p.at}`,
    },
  );

  const local = App.message(
    { params: { at: Param.zonedDate({ dateStyle: "long", timeStyle: "short" }) } },
    {
      en: ({ m, p }) => m`Starts ${p.at}`,
      pl: ({ m, p }) => m`Początek: ${p.at}`,
      ar: ({ m, p }) => m`${p.at}`,
    },
  );

  const pl = App.forLocale("pl");

  test("formats an instant in the declared zone on both sides of a DST change", () => {
    // Warsaw leaves 02:00 out on 29 March 2026 and has 02:30 twice on 25 October.
    const at = (instant: string) => pl.text(event, { at: DateTime.makeUnsafe(instant) });

    expect(at("2026-03-29T00:30:00Z")).toBe("Początek: 29 marca 2026 01:30");
    expect(at("2026-03-29T01:30:00Z")).toBe("Początek: 29 marca 2026 03:30");
    expect(at("2026-10-25T00:30:00Z")).toBe("Początek: 25 października 2026 02:30");
    expect(at("2026-10-25T01:30:00Z")).toBe("Początek: 25 października 2026 02:30");
    expect(at("2026-10-25T02:30:00Z")).toBe("Początek: 25 października 2026 03:30");
  });

  test("ignores the zone of a zoned value where the param declares one", () => {
    const instant = "2026-10-25T00:30:00Z";

    const zoned = (timeZone: string) =>
      pl.text(event, { at: DateTime.makeZonedUnsafe(instant, { timeZone }) });

    expect(zoned("America/New_York")).toBe("Początek: 25 października 2026 02:30");
    expect(zoned("Pacific/Auckland")).toBe("Początek: 25 października 2026 02:30");
    expect(pl.text(event, { at: DateTime.makeUnsafe(instant) })).toBe(zoned("America/New_York"));
  });

  test("formats a zoned date in the zone of its value", () => {
    const instant = "2026-10-25T00:30:00Z";

    const zoned = (timeZone: string) =>
      pl.text(local, { at: DateTime.makeZonedUnsafe(instant, { timeZone }) });

    expect(zoned("America/New_York")).toBe("Początek: 24 października 2026 20:30");
    expect(zoned("Europe/Warsaw")).toBe("Początek: 25 października 2026 02:30");
    expect(
      App.forLocale("en").text(local, {
        at: DateTime.makeZonedUnsafe(instant, { timeZone: "America/New_York" }),
      }),
    ).toBe("Starts October 24, 2026 at 8:30 PM");
  });
});

describe("formatted params", () => {
  const formatted = <Value>(param: Param.ParamDef<Value, Param.ParamKind, false>, value: Value) => {
    const message = App.message(
      { params: { value: param } },
      {
        en: ({ m, p }) => m`${p.value}`,
        pl: ({ m, p }) => m`${p.value}`,
        ar: ({ m, p }) => m`${p.value}`,
      },
    );

    // SAFETY: the message has the one param `value`, whose input is the `Value` of its def.
    const input = { value } as Param.ParamsInput<typeof message.params>;

    return (["en", "en-GB", "pl"] as const).map((locale) =>
      App.forLocale(locale).text(message, input),
    );
  };

  test("groups and rounds numbers as the locale does", () => {
    expect(formatted(Param.integer(), 1_234_567.6)).toEqual([
      "1,234,568",
      "1,234,568",
      `1${nbsp}234${nbsp}568`,
    ]);
    expect(formatted(Param.number(), 1234.5)).toEqual(["1,234.5", "1,234.5", "1234,5"]);
  });

  test("formats a fraction as a percentage", () => {
    expect(formatted(Param.percent(), 0.425)).toEqual(["43%", "43%", "43%"]);
    expect(formatted(Param.percent({ maximumFractionDigits: 1 }), 0.425)).toEqual([
      "42.5%",
      "42.5%",
      "42,5%",
    ]);
  });

  test("formats an amount in a fixed currency and in one given with the value", () => {
    expect(formatted(Param.currency("PLN"), 1234.5)).toEqual([
      `PLN${nbsp}1,234.50`,
      `PLN${nbsp}1,234.50`,
      `1234,50${nbsp}zł`,
    ]);
    expect(formatted(Param.currency("USD"), 1234.5)).toEqual([
      "$1,234.50",
      "US$1,234.50",
      `1234,50${nbsp}USD`,
    ]);
    expect(formatted(Param.dynamicCurrency(), { amount: 9.99, currency: "EUR" })).toEqual([
      "€9.99",
      "€9.99",
      `9,99${nbsp}€`,
    ]);
    expect(
      formatted(Param.dynamicCurrency({ currencyDisplay: "code" }), {
        amount: 5,
        currency: "JPY",
      }),
    ).toEqual([`JPY${nbsp}5`, `JPY${nbsp}5`, `5${nbsp}JPY`]);
  });

  test("formats a number with its unit", () => {
    expect(formatted(Param.unit("kilometer"), 5)).toEqual(["5 km", "5 km", "5 km"]);
    expect(formatted(Param.unit("kilometer", { unitDisplay: "long" }), 5)).toEqual([
      "5 kilometers",
      "5 kilometres",
      "5 kilometrów",
    ]);
  });

  test("formats relative time in a fixed unit and in one given with the value", () => {
    expect(formatted(Param.relativeTime({ unit: "day" }), -3)).toEqual([
      "3 days ago",
      "3 days ago",
      "3 dni temu",
    ]);
    expect(formatted(Param.relativeTime({ unit: "day", numeric: "auto" }), -1)).toEqual([
      "yesterday",
      "yesterday",
      "wczoraj",
    ]);
    expect(formatted(Param.dynamicRelativeTime(), { value: -2, unit: "hour" })).toEqual([
      "2 hours ago",
      "2 hours ago",
      "2 godziny temu",
    ]);
    expect(
      formatted(Param.dynamicRelativeTime({ numeric: "auto" }), { value: 1, unit: "week" }),
    ).toEqual(["next week", "next week", "w przyszłym tygodniu"]);
  });

  test("joins a list as the locale does", () => {
    expect(formatted(Param.list(), ["Ada", "Jan", "Ola"])).toEqual([
      "Ada, Jan, and Ola",
      "Ada, Jan and Ola",
      "Ada, Jan i Ola",
    ]);
    expect(formatted(Param.list({ type: "disjunction" }), ["Ada", "Jan"])).toEqual([
      "Ada or Jan",
      "Ada or Jan",
      "Ada lub Jan",
    ]);
  });

  test("names a code in the locale, or shows a code it cannot name", () => {
    expect(formatted(Param.displayName({ type: "language" }), "pl")).toEqual([
      "Polish",
      "Polish",
      "polski",
    ]);
    expect(formatted(Param.displayName({ type: "region" }), "DE")).toEqual([
      "Germany",
      "Germany",
      "Niemcy",
    ]);
    // `zz` is well formed and names no language. The other is no code at all.
    expect(formatted(Param.displayName({ type: "language" }), "zz")).toEqual(["zz", "zz", "zz"]);
    expect(formatted(Param.displayName({ type: "language" }), "not a code!")).toEqual([
      "not a code!",
      "not a code!",
      "not a code!",
    ]);
    expect(formatted(Param.displayName({ type: "region", fallback: "none" }), "XX")).toEqual([
      "XX",
      "XX",
      "XX",
    ]);
  });

  test("isolates a string from the direction of the text around it when asked to", () => {
    expect(formatted(Param.string({ bidiIsolate: true }), "שלום")).toEqual([
      "\u2068שלום\u2069",
      "\u2068שלום\u2069",
      "\u2068שלום\u2069",
    ]);
    expect(formatted(Param.string(), "שלום")).toEqual(["שלום", "שלום", "שלום"]);
  });
});

describe("translator.format", () => {
  const pl = App.forLocale("pl").format;
  const en = App.forLocale("en").format;

  test("formats values outside a message as the params of one do", () => {
    expect(pl.number(1_234_567.891)).toBe(`1${nbsp}234${nbsp}567,891`);
    expect(en.number(1_234_567.891)).toBe("1,234,567.891");
    expect(pl.percent(0.425, { maximumFractionDigits: 1 })).toBe("42,5%");
    expect(pl.currency(1234.5, "PLN")).toBe(`1234,50${nbsp}zł`);
    expect(pl.currency(9.99, "EUR", { currencyDisplay: "code" })).toBe(`9,99${nbsp}EUR`);
    expect(pl.unit(5, "kilometer", { unitDisplay: "long" })).toBe("5 kilometrów");
    expect(pl.relativeTime(-3, "day")).toBe("3 dni temu");
    expect(pl.relativeTime(-1, "day", { numeric: "auto" })).toBe("wczoraj");
    expect(pl.list(["Ada", "Jan", "Ola"])).toBe("Ada, Jan i Ola");
    expect(en.list(["Ada", "Jan"], { type: "disjunction" })).toBe("Ada or Jan");
  });

  test("names a code, and has no name for what is no code", () => {
    expect(pl.displayName("en", { type: "language" })).toEqual(Option.some("angielski"));
    expect(en.displayName("PL", { type: "region" })).toEqual(Option.some("Poland"));
    expect(pl.displayName("not a code!", { type: "language" })).toEqual(Option.none());
    expect(pl.displayName("XX", { type: "region", fallback: "none" })).toEqual(Option.none());
  });

  test("formats a UTC date in a given zone and a zoned date in its own", () => {
    const utc = DateTime.makeUnsafe("2026-10-25T00:30:00Z");
    const zoned = DateTime.makeZonedUnsafe(utc, { timeZone: "America/New_York" });
    const style = { dateStyle: "long", timeStyle: "short" } as const;

    expect(pl.date(utc, { ...style, timeZone: "Europe/Warsaw" })).toBe(
      "25 października 2026 02:30",
    );
    expect(pl.date(zoned, style)).toBe("24 października 2026 20:30");
    expect(pl.date(zoned)).toBe("24.10.2026");
    // A given zone has the last word over the zone of the value.
    expect(pl.date(zoned, { ...style, timeZone: "Europe/Warsaw" })).toBe(
      "25 października 2026 02:30",
    );
  });

  test("refuses a UTC date without a zone, which would take the host's", () => {
    const utc = DateTime.makeUnsafe("2026-10-25T00:30:00Z");

    const thrown = thrownBy(() => {
      // @ts-expect-error -- a UTC value needs options with a time zone
      pl.date(utc, { dateStyle: "long" });
    });

    expect(thrown).toBeInstanceOf(I18nError.FormattingError);
    expect(thrown).toMatchObject({
      locale: "pl",
      reason: "UTC dates require an explicit time zone.",
    });
  });

  test("sorts and counts by the rules of the locale", () => {
    expect(["z", "a", "ż", "ó", "ł", "ć"].sort(pl.collator().compare).join("")).toBe("aćłózż");
    expect(pl.pluralCategory(5)).toBe("many");
    expect(pl.pluralCategory(22)).toBe("few");
    expect(en.pluralCategory(2, { type: "ordinal" })).toBe("two");
  });
});

describe("a locale that inherits another", () => {
  const shop = App.catalog("shop", {
    save: { en: "Save", pl: "Zapisz", ar: "حفظ" },
    colour: { en: "Color", "en-GB": "Colour", pl: "Kolor", ar: "لون" },
    due: App.message(
      {
        params: {
          on: Param.date({ timeZone: "UTC", dateStyle: "long" }),
          total: Param.currency("USD"),
          count: Param.integer(),
        },
      },
      {
        en: ({ m, p }) =>
          m`${m.plural(p.count, { one: "1 order", other: m`${p.count} orders` })}: ${p.total} due ${p.on}`,
        pl: ({ m, p }) => m`${p.count} ${p.total} ${p.on}`,
        ar: ({ m, p }) => m`${p.count} ${p.total} ${p.on}`,
      },
    ),
  });

  const gb = App.forLocale("en-GB");

  test("takes the messages it leaves out from its parent and keeps its own", () => {
    expect(gb.text(shop.save)).toBe("Save");
    expect(gb.text(shop.colour)).toBe("Colour");
    expect(App.forLocale("en").text(shop.colour)).toBe("Color");
  });

  test("formats an inherited message as the inheriting locale does", () => {
    const params = { on: DateTime.makeUnsafe("2027-03-01T18:00:00Z"), total: 1234.5, count: 2 };

    expect(App.forLocale("en").text(shop.due, params)).toBe(
      "2 orders: $1,234.50 due March 1, 2027",
    );
    expect(gb.text(shop.due, params)).toBe("2 orders: US$1,234.50 due 1 March 2027");
    expect(gb.text(shop.due, { ...params, count: 1 })).toBe(
      "1 order: US$1,234.50 due 1 March 2027",
    );
  });

  test("refuses to inherit a plural without the forms of the inheriting locale", () => {
    // The types check a message against the locale it is written for, so only this catches it.
    const Mixed = Catalog.Service<"test/Mixed">()("test/Mixed", {
      locales: ["en", "pl"],
      default: "en",
      inherits: { pl: "en" },
    });

    const thrown = thrownBy(() => {
      Mixed.message(
        { params: { count: Param.integer() } },
        { en: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }) },
      );
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toMatchObject({
      locale: "pl",
      reason: 'Missing cardinal plural categories for "pl" on "count": few, many.',
    });
    // A message without a plural is inherited as it is.
    expect(Mixed.forLocale("pl").text(Mixed.message({}, { en: "Save" }))).toBe("Save");
  });

  test("resolves and negotiates among the locales of the service", () => {
    expect(App.locales).toEqual(["en", "en-GB", "pl", "ar"]);
    expect(App.defaultLocale).toBe("en");
    expect(App.resolve("pl-PL")).toBe("pl");
    expect(App.resolve("EN-gb")).toBe("en-GB");
    expect(App.resolve("ja")).toBe("en");
    expect(App.resolve("not a tag")).toBe("en");
    expect(App.resolve(undefined)).toBe("en");
    expect(App.negotiate("ar;q=0.4, en-GB;q=0.5, ja")).toBe("en-GB");
    expect(App.negotiate(undefined)).toBe("en");
  });

  test("reads in the direction of its language", () => {
    expect(App.forLocale("ar").dir).toBe("rtl");
    expect(gb.dir).toBe("ltr");
    expect(gb.locale).toBe("en-GB");
  });
});

describe("a catalog with one file per locale", () => {
  const base = App.defineCatalog("split", {
    title: "Shop",
    greeting: {
      description: "Shown above the cart.",
      params: { name: Param.string(), count: Param.integer() },
      slots: { strong: Slot.text },
      message: ({ m, p, s }) =>
        m`Welcome, ${s.strong(m`${p.name}`)}: ${m.plural(p.count, { one: "1 item", other: m`${p.count} items` })}`,
    },
  });

  const pl = App.localeTranslations(base, "pl", {
    title: "Sklep",
    greeting: ({ m, p, s }) =>
      m`Witaj, ${s.strong(m`${p.name}`)}: ${m.plural(p.count, {
        one: "1 produkt",
        few: m`${p.count} produkty`,
        many: m`${p.count} produktów`,
        other: m`${p.count} produktu`,
      })}`,
  });

  const ar = App.localeTranslations(base, "ar", {
    title: "متجر",
    greeting: ({ m, p, s }) => m`${s.strong(m`${p.name}`)} ${p.count}`,
  });

  const slots = { strong: (label: string) => `*${label}*` };

  test("assembles the default locale and its translations into one catalog", () => {
    const split = App.assembleCatalog(base, { pl, ar });

    expect(Catalog.metaOf(split).locales).toEqual(["en", "en-GB", "pl", "ar"]);
    expect(Catalog.metaOf(split).id).toBe("split");
    expect(split.greeting.description).toBe("Shown above the cart.");
    expect(App.forLocale("pl").text(split.title)).toBe("Sklep");
    expect(
      App.forLocale("pl").renderText(split.greeting, { params: { name: "Ola", count: 3 }, slots }),
    ).toBe("Witaj, *Ola*: 3 produkty");
    expect(
      App.forLocale("en").renderText(split.greeting, { params: { name: "Ola", count: 1 }, slots }),
    ).toBe("Welcome, *Ola*: 1 item");
    // No translation was given for en-GB, which inherits en.
    expect(App.forLocale("en-GB").text(split.title)).toBe("Shop");
  });

  test("takes a translation of an inheriting locale over its parent's", () => {
    const gb = App.localeTranslations(base, "en-GB", {
      title: "Shoppe",
      greeting: ({ m, p, s }) => m`Good day, ${s.strong(m`${p.name}`)} (${p.count})`,
    });

    const split = App.assembleCatalog(base, { pl, ar, "en-GB": gb });

    expect(App.forLocale("en-GB").text(split.title)).toBe("Shoppe");
    expect(App.forLocale("en").text(split.title)).toBe("Shop");
  });

  test("refuses translations that lack a message or have one too many", () => {
    const lacking = thrownBy(() => {
      // @ts-expect-error -- the translation of `greeting` is missing
      App.localeTranslations(base, "pl", { title: "Sklep" });
    });

    const extra = thrownBy(() => {
      // @ts-expect-error -- the base catalog has no `footer`
      App.localeTranslations(base, "pl", { title: "Sklep", greeting: "Witaj", footer: "Stopka" });
    });

    expect(lacking).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(lacking).toMatchObject({ catalog: "split", reason: "Missing key greeting" });
    expect(extra).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(extra).toMatchObject({ catalog: "split", reason: "Unexpected key footer" });
  });

  test("refuses a translation without the plural forms of its locale", () => {
    const thrown = thrownBy(() => {
      App.localeTranslations(base, "pl", {
        title: "Sklep",
        greeting: ({ m, p }) =>
          // @ts-expect-error -- Polish also has `few` and `many`
          m.plural(p.count, { one: "1 produkt", other: m`${p.count} produktu` }),
      });
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toMatchObject({
      catalog: "split",
      key: "greeting",
      locale: "pl",
      reason: 'Missing cardinal plural categories for "pl" on "count": few, many.',
    });
  });

  test("refuses to assemble without a locale or with another catalog's translations", () => {
    const other = App.defineCatalog("other", {
      title: "Other",
      greeting: {
        params: { name: Param.string(), count: Param.integer() },
        slots: { strong: Slot.text },
        message: ({ m, p, s }) => m`${s.strong(m`${p.name}`)} ${p.count}`,
      },
    });

    const lacking = thrownBy(() => {
      // @ts-expect-error -- the Arabic translations are missing
      App.assembleCatalog(base, { pl });
    });

    const foreign = thrownBy(() => {
      App.assembleCatalog(other, { pl, ar });
    });

    expect(lacking).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(lacking).toMatchObject({ catalog: "split", reason: "Missing key ar" });
    expect(foreign).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(foreign).toMatchObject({ catalog: "other", reason: "Mismatched translation." });
  });
});

describe("localizedModule", () => {
  it.effect("loads the module of a locale, and a parent's for a locale that inherits", () =>
    Effect.gen(function* () {
      const loaded: Array<string> = [];

      const load = (locale: string) => () => {
        loaded.push(locale);

        return Promise.resolve({ title: `page:${locale}` });
      };

      const pages = App.localizedModule({ en: load("en"), pl: load("pl"), ar: load("ar") });

      expect(pages.locales).toEqual(["en", "en-GB", "pl", "ar"]);
      // Nothing is loaded before it is asked for.
      expect(loaded).toEqual([]);
      expect(yield* pages.load("pl")).toEqual({ title: "page:pl" });
      expect(loaded).toEqual(["pl"]);
      expect(yield* pages.load("en-GB")).toEqual({ title: "page:en" });
      expect(loaded).toEqual(["pl", "en"]);
    }),
  );

  it.effect("fails with the locale when a module does not load", () =>
    Effect.gen(function* () {
      interface Page {
        readonly title: string;
      }

      const pages = App.localizedModule({
        en: (): Promise<Page> => Promise.resolve({ title: "page" }),
        pl: (): Promise<Page> => Promise.reject(new Error("chunk 0x51 is gone")),
        ar: (): Promise<Page> => {
          throw new Error("thrown before a promise");
        },
      });

      const rejected = yield* Effect.flip(pages.load("pl"));
      const threw = yield* Effect.flip(pages.load("ar"));

      expect(rejected).toBeInstanceOf(I18nError.LocalizedModuleError);
      expect(rejected).toMatchObject({ locale: "pl", reason: "Could not load localized module." });
      expect(threw).toBeInstanceOf(I18nError.LocalizedModuleError);
      expect(threw.locale).toBe("ar");
      expect(yield* pages.load("en")).toEqual({ title: "page" });
    }),
  );

  test("refuses loaders that lack a locale with no parent", () => {
    const thrown = thrownBy(() => {
      // @ts-expect-error -- the loader of `ar` is missing
      App.localizedModule({ en: () => Promise.resolve(1), pl: () => Promise.resolve(2) });
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toMatchObject({ reason: "Missing key ar" });
  });
});

describe("the service in Effect", () => {
  const words = App.catalog("words", {
    items: App.message(
      { params: { count: Param.integer() } },
      {
        en: ({ m, p }) => m`items ${p.count}`,
        pl: ({ m, p }) => m`produkty ${p.count}`,
        ar: ({ m, p }) => m`عناصر ${p.count}`,
      },
    ),
    link: App.message(
      { slots: { a: Slot.text } },
      {
        en: ({ m, s }) => m`See ${s.a("more")}`,
        pl: ({ m, s }) => m`Zobacz ${s.a("więcej")}`,
        ar: ({ m, s }) => m`${s.a("المزيد")}`,
      },
    ),
  });

  it.effect("provides the translator and the current locale of its layer", () =>
    Effect.gen(function* () {
      const translator = yield* App.translator;
      const current = yield* Locale.CurrentLocale;

      expect(translator.locale).toBe("ar");
      expect(current).toEqual({ locale: "ar", dir: "rtl" });
      expect(yield* App.text(words.items, { count: 3 })).toBe("عناصر 3");
    }).pipe(Effect.provide(App.layer("ar"))),
  );

  it.effect("renders text, rich parts and rendered text through the service", () =>
    Effect.gen(function* () {
      const slots = { a: (label: string) => `<a>${label}</a>` };

      expect(yield* App.text(words.items, { count: 2 })).toBe("produkty 2");
      expect(yield* App.rich(words.link, { slots: { a: (label) => ({ a: label }) } })).toEqual([
        "Zobacz ",
        { a: "więcej" },
      ]);
      expect(yield* App.renderText(words.link, { slots })).toBe("Zobacz <a>więcej</a>");
      expect((yield* Locale.CurrentLocale).dir).toBe("ltr");
    }).pipe(App.withLocale("pl")),
  );

  it.effect("keeps the locale of each fiber apart from the others running beside it", () =>
    Effect.gen(function* () {
      const word = { en: "items", pl: "produkty", ar: "عناصر" } as const;
      const direction = { en: "ltr", pl: "ltr", ar: "rtl" } as const;
      const locales = ["en", "pl", "ar"] as const;

      const jobs = Array.from({ length: 48 }, (_, count) => ({
        locale: locales[count % locales.length] ?? "en",
        count,
      }));

      const render = ({ count, locale }: (typeof jobs)[number]) =>
        Effect.gen(function* () {
          const before = yield* Locale.CurrentLocale;

          // Lets the other fibers run between the reads of this one.
          yield* Effect.yieldNow;

          const text = yield* App.text(words.items, { count });

          yield* Effect.yieldNow;

          const after = yield* Locale.CurrentLocale;

          return { before: before.locale, after: after.locale, dir: after.dir, text };
        }).pipe(App.withLocale(locale));

      const rendered = yield* Effect.forEach(jobs, render, { concurrency: 8 });

      expect(rendered).toEqual(
        jobs.map(({ count, locale }) => ({
          before: locale,
          after: locale,
          dir: direction[locale],
          text: `${word[locale]} ${count}`,
        })),
      );
    }),
  );

  it.effect("formats with a cache that is provided as a service", () =>
    Effect.gen(function* () {
      const cache = Translator.makeFormatterCache();

      expect(cache.number.size).toBe(0);

      const text = yield* App.text(words.items, { count: 1234 }).pipe(
        App.withLocale("pl"),
        Effect.provideService(Translator.FormatterCacheService, cache),
      );

      expect(text).toBe("produkty 1234");
      expect(cache.number.size).toBe(1);
    }),
  );
});

describe("the formatter cache", () => {
  test("drops the formatter that was used longest ago once it is full", () => {
    const cache = Translator.makeFormatterCache({ maxEntries: 2 });
    const { format } = Translator.makeTranslator("en", { cache });

    format.number(1, { maximumFractionDigits: 0 });

    const [first] = cache.number.values();

    format.number(1, { maximumFractionDigits: 1 });

    const second = [...cache.number.values()].find((formatter) => formatter !== first);

    // Using the first again makes the second the oldest.
    format.number(1, { maximumFractionDigits: 0 });
    format.number(1, { maximumFractionDigits: 2 });

    const kept = new Set<Intl.NumberFormat | undefined>(cache.number.values());

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(cache.number.size).toBe(2);
    expect(kept.has(first)).toBe(true);
    expect(kept.has(second)).toBe(false);
  });

  test("keeps one formatter for the same options, in whatever order they are given", () => {
    const cache = Translator.makeFormatterCache();
    const { format } = Translator.makeTranslator("pl", { cache });

    expect(format.number(1.5, { minimumFractionDigits: 2, maximumFractionDigits: 3 })).toBe("1,50");
    expect(format.number(2.5, { maximumFractionDigits: 3, minimumFractionDigits: 2 })).toBe("2,50");
    expect(cache.number.size).toBe(1);

    // Other options, or another locale, are another formatter.
    format.number(1.5, { minimumFractionDigits: 3 });
    Translator.makeTranslator("en", { cache }).format.number(1.5, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
    });

    expect(cache.number.size).toBe(3);
  });

  test("never holds more formatters than its limit", () => {
    const cache = Translator.makeFormatterCache({ maxEntries: 3 });
    const { format } = Translator.makeTranslator("en", { cache });

    for (let digits = 0; digits < 12; digits++) {
      format.number(1, { minimumFractionDigits: digits });
      format.relativeTime(digits, "day", { style: digits % 2 === 0 ? "long" : "short" });
    }

    expect(cache.number.size).toBe(3);
    expect(cache.relativeTime.size).toBe(2);
    expect(format.number(1, { minimumFractionDigits: 11 })).toBe("1.00000000000");
  });
});

describe("a service that is configured wrongly", () => {
  interface Config {
    readonly locales: ReadonlyArray<string>;
    readonly default: string;
    readonly inherits?: Readonly<Record<string, string>>;
  }

  // The types take a tuple of literal locales. These are the configs of callers without them.
  const refusal = (config: Config) =>
    thrownBy(() => {
      // @ts-expect-error -- a widened config is not the literal tuple the types ask for
      const service = Catalog.Service<"test/Refused">()("test/Refused", config);

      expect(service.locales).toEqual(config.locales);
    });

  test.each([
    ["no locales", { locales: [], default: "en" }, "nonempty locale list"],
    ["a default that is no locale", { locales: ["en", "pl"], default: "de" }, "default locale"],
    ["a locale twice", { locales: ["en", "pl", "en"], default: "en" }, "Duplicate locale."],
    ["a malformed locale", { locales: ["en", "en_US"], default: "en" }, "canonical BCP-47"],
    ["an umbrella locale", { locales: ["en", "und"], default: "en" }, "canonical BCP-47"],
    ["a locale in another case", { locales: ["en", "PL-pl"], default: "en" }, "canonical BCP-47"],
    [
      "a locale that inherits itself",
      { locales: ["en", "pl"], default: "en", inherits: { pl: "pl" } },
      "Locale inheritance cycle.",
    ],
    [
      "locales that inherit each other",
      { locales: ["en", "pl", "cs"], default: "en", inherits: { pl: "cs", cs: "pl" } },
      "Locale inheritance cycle.",
    ],
    [
      "a default that inherits",
      { locales: ["en", "pl"], default: "en", inherits: { en: "pl" } },
      "Invalid inheriting locale.",
    ],
    [
      "a parent that is no locale",
      { locales: ["en", "pl"], default: "en", inherits: { pl: "cs" } },
      "Invalid inheritance target.",
    ],
    [
      "an inheriting locale that is no locale",
      { locales: ["en", "pl"], default: "en", inherits: { cs: "en" } },
      "Invalid inheriting locale.",
    ],
  ] as const)("refuses %s", (_name, config, reason) => {
    const thrown = refusal(config);

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toMatchObject({ catalog: "test/Refused" });
    expect(thrown).toHaveProperty("reason", expect.stringContaining(reason));
  });

  test("accepts the same kind of config when it is right", () => {
    expect(
      refusal({ locales: ["en", "en-GB", "pl"], default: "en", inherits: { "en-GB": "en" } }),
    ).toBeUndefined();
  });
});

describe("a message that is written wrongly", () => {
  test("refuses a param in a plain template, which would print the reference", () => {
    const thrown = thrownBy(() => {
      App.catalog("broken", {
        items: App.message(
          { params: { count: Param.integer() } },
          {
            // @ts-expect-error -- a builder returns a message expression, and this is a string
            // oxlint-disable-next-line typescript/restrict-template-expressions, typescript/no-base-to-string -- the mistake this test makes: a param reference in a plain template
            en: ({ p }) => `${p.count} items`,
            pl: "-",
            ar: "-",
          },
        ),
      });
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toHaveProperty("reason", expect.stringContaining('symbolic param "count"'));
    expect(thrown).toHaveProperty("reason", expect.stringContaining("m`...`"));
  });

  test("refuses a message expression in a plain template", () => {
    const thrown = thrownBy(() => {
      App.message(
        { params: { count: Param.integer() } },
        {
          // oxlint-disable-next-line typescript/restrict-template-expressions, typescript/no-base-to-string -- the mistake this test makes: a message expression in a plain template
          en: ({ m, p }) => m`${m.text(`${m`${p.count}`} items`)}`,
          pl: "-",
          ar: "-",
        },
      );
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toHaveProperty("reason", expect.stringContaining("Cannot coerce"));
  });

  test("refuses a locale without a translation and a locale the service does not have", () => {
    const missing = thrownBy(() => {
      // @ts-expect-error -- `pl` and `ar` have no parent to take the message from
      App.catalog("broken", { save: { en: "Save" } });
    });

    const unknown = thrownBy(() => {
      // @ts-expect-error -- the service has no `de`
      App.catalog("broken", { save: { en: "Save", pl: "Zapisz", ar: "حفظ", de: "Speichern" } });
    });

    expect(missing).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(missing).toMatchObject({ catalog: "broken", reason: "Missing key pl" });
    expect(unknown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(unknown).toMatchObject({ catalog: "broken", reason: "Unexpected key de" });
  });

  test("refuses two variants of a match with the same keys", () => {
    const gender = Param.enum(["feminine", "masculine"]);

    const define = (second: "feminine" | "masculine") =>
      thrownBy(() => {
        App.catalog("broken", {
          who: App.message(
            { params: { gender } },
            {
              en: ({ m, p }) =>
                m.match(
                  [p.gender],
                  [
                    [["feminine"], "she"],
                    [[second], "he"],
                    [["*"], "they"],
                  ],
                ),
              pl: "-",
              ar: "-",
            },
          ),
        });
      });

    expect(define("masculine")).toBeUndefined();
    expect(define("feminine")).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(define("feminine")).toMatchObject({
      locale: "en",
      reason: "Duplicate match case keys: (feminine).",
    });
  });

  test("refuses a match without a catch-all", () => {
    const thrown = thrownBy(() => {
      App.message(
        { params: { gender: Param.enum(["feminine", "masculine"]) } },
        {
          en: ({ m, p }) =>
            m.match(
              [p.gender],
              [
                [["feminine"], "she"],
                [["masculine"], "he"],
              ],
            ),
          pl: "-",
          ar: "-",
        },
      );
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toHaveProperty("reason", expect.stringContaining("catch-all"));
  });

  test("names the locale and the missing forms of a plural it refuses", () => {
    const thrown = thrownBy(() => {
      App.catalog("cart", {
        items: App.message(
          { params: { count: Param.integer() } },
          {
            en: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),
            // @ts-expect-error -- Polish also has `few` and `many`
            pl: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),
            ar: "-",
          },
        ),
      });
    });

    expect(thrown).toBeInstanceOf(I18nError.CatalogDefinitionError);
    expect(thrown).toMatchObject({
      locale: "pl",
      reason: 'Missing cardinal plural categories for "pl" on "count": few, many.',
    });
  });
});

describe("Catalog.fingerprint", () => {
  const card = (
    copy: { readonly en: string; readonly pl: string },
    options?: Intl.NumberFormatOptions,
  ) =>
    App.catalog("og", {
      title: App.message(
        { params: { count: Param.number(options) } },
        {
          en: ({ m, p }) => m`${m.text(copy.en)} ${p.count}`,
          pl: ({ m, p }) => m`${m.text(copy.pl)} ${p.count}`,
          ar: ({ m, p }) => m`${p.count}`,
        },
      ),
      site: { en: "Kit", pl: "Kit", ar: "Kit" },
    });

  test("is the same for the same messages and differs between locales", () => {
    const first = card({ en: "Poems", pl: "Wiersze" });
    const again = card({ en: "Poems", pl: "Wiersze" });

    expect(Catalog.fingerprint(first, "pl")).toBe(Catalog.fingerprint(again, "pl"));
    expect(Catalog.fingerprint(first, "pl")).not.toBe(Catalog.fingerprint(first, "en"));
    // `en-GB` inherits every message of `en`, yet it formats them in its own way.
    expect(Catalog.fingerprint(first, "en-GB")).not.toBe(Catalog.fingerprint(first, "en"));
  });

  test("changes in the locale whose copy changes, and in no other", () => {
    const before = card({ en: "Poems", pl: "Wiersze" });
    const after = card({ en: "Poems", pl: "Dziwne wiersze" });

    expect(Catalog.fingerprint(after, "pl")).not.toBe(Catalog.fingerprint(before, "pl"));
    expect(Catalog.fingerprint(after, "en")).toBe(Catalog.fingerprint(before, "en"));
  });

  test("changes when a param is formatted otherwise, which changes the output", () => {
    const before = card({ en: "Poems", pl: "Wiersze" });
    const after = card({ en: "Poems", pl: "Wiersze" }, { minimumFractionDigits: 1 });

    expect(Catalog.fingerprint(after, "pl")).not.toBe(Catalog.fingerprint(before, "pl"));
  });

  test("does not depend on the order messages are declared in", () => {
    const one = App.catalog("order", {
      a: { en: "A", pl: "A", ar: "A" },
      b: { en: "B", pl: "B", ar: "B" },
    });

    const other = App.catalog("order", {
      b: { en: "B", pl: "B", ar: "B" },
      a: { en: "A", pl: "A", ar: "A" },
    });

    const swapped = App.catalog("order", {
      a: { en: "B", pl: "B", ar: "B" },
      b: { en: "A", pl: "A", ar: "A" },
    });

    expect(Catalog.fingerprint(one, "en")).toBe(Catalog.fingerprint(other, "en"));
    expect(Catalog.fingerprint(one, "en")).not.toBe(Catalog.fingerprint(swapped, "en"));
  });

  // The digest is the package's own, for runtimes without a synchronous one. The lengths are
  // those around the padding of a block: 55 and 56 bytes, 63 and 64, 119 and 120.
  test.each([0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000])(
    "hashes %d bytes as SHA-256 does",
    (length) => {
      const input = "a".repeat(length);

      expect(sha256Hex(input)).toBe(createHash("sha256").update(input).digest("hex"));
    },
  );

  test("hashes text outside ASCII as its UTF-8 bytes", () => {
    for (const input of ["zażółć gęślą jaźń", "عناصر", "個", "🙂".repeat(20), "\u0000\u00ff"]) {
      expect(sha256Hex(input), input).toBe(createHash("sha256").update(input).digest("hex"));
    }
  });
});

// What dziwne.com does with its catalogs: a sign-in email as text and as HTML, an Open Graph
// card cached by fingerprint and a line of statistics.
describe("an app's catalogs, end to end", () => {
  const email = App.catalog("email", {
    subject: { en: "Your sign-in code", pl: "Twój kod logowania", ar: "رمز الدخول" },
    code: App.message(
      {
        description: "The body of the sign-in email.",
        params: { code: Param.redacted(), minutes: Param.integer() },
        slots: { code: Slot.text, link: Slot.text },
      },
      {
        en: ({ m, p, s }) =>
          m`Your code is ${s.code(m`${p.code}`)}. It expires in ${m.plural(p.minutes, { one: m`${p.minutes} minute`, other: m`${p.minutes} minutes` })}. ${s.link("Sign in")}`,
        pl: ({ m, p, s }) =>
          m`Twój kod to ${s.code(m`${p.code}`)}. Wygasa za ${m.plural(p.minutes, {
            one: m`${p.minutes} minutę`,
            few: m`${p.minutes} minuty`,
            many: m`${p.minutes} minut`,
            other: m`${p.minutes} minuty`,
          })}. ${s.link("Zaloguj się")}`,
        ar: ({ m, p, s }) => m`${s.code(m`${p.code}`)} ${p.minutes} ${s.link("دخول")}`,
      },
    ),
  });

  it.effect("writes the sign-in email as text and as HTML without showing the code", () =>
    Effect.gen(function* () {
      const code = Redacted.make("493021");
      const url = "https://dziwne.test/in";

      const text = yield* App.renderText(email.code, {
        params: { code, minutes: 5 },
        slots: { code: (label) => label, link: (label) => `${label}: ${url}` },
      });

      const html = yield* App.renderText(email.code, {
        params: { code, minutes: 2 },
        slots: {
          code: (label) => `<strong>${label}</strong>`,
          link: (label) => `<a href="${url}">${label}</a>`,
        },
      });

      expect(yield* App.text(email.subject)).toBe("Twój kod logowania");
      expect(Redacted.value(text)).toBe(
        "Twój kod to 493021. Wygasa za 5 minut. Zaloguj się: https://dziwne.test/in",
      );
      expect(Redacted.value(html)).toBe(
        'Twój kod to <strong>493021</strong>. Wygasa za 2 minuty. <a href="https://dziwne.test/in">Zaloguj się</a>',
      );

      // What a log line or a trace of the email would hold.
      expect(printed({ text, html })).not.toContain("493021");
    }).pipe(App.withLocale("pl")),
  );

  test("writes the minutes of the email in each Polish form", () => {
    const body = (minutes: number) =>
      Redacted.value(
        App.forLocale("pl").renderText(email.code, {
          params: { code: Redacted.make("1"), minutes },
          slots: { code: () => "", link: () => "" },
        }),
      );

    expect(body(1)).toBe("Twój kod to . Wygasa za 1 minutę. ");
    expect(body(3)).toBe("Twój kod to . Wygasa za 3 minuty. ");
    expect(body(15)).toBe("Twój kod to . Wygasa za 15 minut. ");
    expect(body(22)).toBe("Twój kod to . Wygasa za 22 minuty. ");
  });

  test("keys a cache of Open Graph cards by fingerprint, so changed copy misses it", () => {
    const og = (byline: string) =>
      App.catalog("og", {
        title: App.message(
          { params: { author: Param.string(), poems: Param.integer() } },
          {
            en: ({ m, p }) => m`${p.author}: ${p.poems} poems`,
            pl: ({ m, p }) =>
              m`${p.author} ${m.text(byline)} ${m.plural(p.poems, {
                one: m`${p.poems} wiersz`,
                few: m`${p.poems} wiersze`,
                many: m`${p.poems} wierszy`,
                other: m`${p.poems} wiersza`,
              })}`,
            ar: ({ m, p }) => m`${p.author} ${p.poems}`,
          },
        ),
      });

    const cards = new Map<string, string>();

    const card = (catalog: ReturnType<typeof og>, author: string, poems: number): string => {
      const key = `${Catalog.fingerprint(catalog, "pl")}:${author}:${poems}`;
      const drawn = cards.get(key) ?? App.forLocale("pl").text(catalog.title, { author, poems });

      cards.set(key, drawn);

      return drawn;
    };

    expect(card(og("napisał"), "Tomik", 3)).toBe("Tomik napisał 3 wiersze");
    expect(card(og("napisał"), "Tomik", 3)).toBe("Tomik napisał 3 wiersze");
    expect(cards.size).toBe(1);
    // The copy changed, so the card drawn before it is not served.
    expect(card(og("ma"), "Tomik", 3)).toBe("Tomik ma 3 wiersze");
    expect(cards.size).toBe(2);
    expect(card(og("ma"), "Tomik", 5)).toBe("Tomik ma 5 wierszy");
    expect(cards.size).toBe(3);
  });

  test("writes the share of each language with its name, a percentage and a list", () => {
    const stats = App.catalog("stats", {
      share: App.message(
        {
          params: {
            language: Param.displayName({ type: "language" }),
            share: Param.percent({ maximumFractionDigits: 1 }),
            others: Param.list(),
          },
        },
        {
          en: ({ m, p }) => m`${p.language} is ${p.share} of poems, ahead of ${p.others}`,
          pl: ({ m, p }) => m`${p.language}: ${p.share} wierszy, przed: ${p.others}`,
          ar: ({ m, p }) => m`${p.language} ${p.share} ${p.others}`,
        },
      ),
    });

    const line = (locale: "en" | "pl") => {
      const translator = App.forLocale(locale);

      const others = ["de", "en", "not a code!"].flatMap((code) =>
        Option.toArray(translator.format.displayName(code, { type: "language" })),
      );

      return translator.text(stats.share, { language: "pl", share: 0.425, others });
    };

    expect(line("en")).toBe("Polish is 42.5% of poems, ahead of German and English");
    expect(line("pl")).toBe("polski: 42,5% wierszy, przed: niemiecki i angielski");
  });

  it.effect("surfaces dynamic currency FormattingError in the Effect error channel", () =>
    Effect.gen(function* () {
      const msg = App.message(
        { params: { total: Param.dynamicCurrency() } },
        {
          en: ({ m, p }) => m`Total: ${p.total}`,
          pl: ({ m, p }) => m`Suma: ${p.total}`,
          ar: ({ m, p }) => m`${p.total}`,
        },
      );

      const caught = yield* App.text(msg, { total: { amount: 1, currency: "oops" } }).pipe(
        App.withLocale("en"),
        Effect.catchTag("I18nFormattingError", (error) => Effect.succeed(error.reason)),
      );

      expect(caught).toBe("Could not format parameter.");
    }),
  );

  test("aligns plural selection with displayed percent, currency and compact numbers", () => {
    const percentMsg = Plurals.message(
      { params: { share: Param.percent() } },
      {
        en: ({ m, p }) =>
          m.plural(p.share, { one: m`${p.share} point`, other: m`${p.share} points` }),
        pl: ({ m, p }) =>
          m.plural(p.share, {
            one: m`${p.share} punkt`,
            few: m`${p.share} punkty`,
            many: m`${p.share} punktów`,
            other: m`${p.share} punktu`,
          }),
        fr: ({ m, p }) => m`${p.share}`,
        es: ({ m, p }) => m`${p.share}`,
        ar: ({ m, p }) => m`${p.share}`,
        ja: ({ m, p }) => m`${p.share}`,
      },
    );

    const numberPercentMsg = Plurals.message(
      { params: { share: Param.number({ style: "percent" }) } },
      {
        en: ({ m, p }) => m.plural(p.share, { one: "one", other: "other" }),
        pl: ({ m, p }) =>
          m.plural(p.share, { one: "one", few: "few", many: "many", other: "other" }),
        fr: ({ m, p }) => m`${p.share}`,
        es: ({ m, p }) => m`${p.share}`,
        ar: ({ m, p }) => m`${p.share}`,
        ja: ({ m, p }) => m`${p.share}`,
      },
    );

    const currencyMsg = Plurals.message(
      { params: { price: Param.currency("USD") } },
      {
        en: ({ m, p }) => m.plural(p.price, { one: m`one:${p.price}`, other: m`other:${p.price}` }),
        pl: ({ m, p }) =>
          m.plural(p.price, {
            one: m`one:${p.price}`,
            few: m`few:${p.price}`,
            many: m`many:${p.price}`,
            other: m`other:${p.price}`,
          }),
        fr: ({ m, p }) => m`${p.price}`,
        es: ({ m, p }) => m`${p.price}`,
        ar: ({ m, p }) => m`${p.price}`,
        ja: ({ m, p }) => m`${p.price}`,
      },
    );

    const compactMsg = Plurals.message(
      { params: { views: Param.number({ notation: "compact" }) } },
      {
        en: ({ m, p }) => m`${p.views}`,
        pl: ({ m, p }) => m`${p.views}`,
        fr: ({ m, p }) =>
          m.plural(p.views, {
            one: m`one:${p.views}`,
            many: m`many:${p.views}`,
            other: m`other:${p.views}`,
          }),
        es: ({ m, p }) => m`${p.views}`,
        ar: ({ m, p }) => m`${p.views}`,
        ja: ({ m, p }) => m`${p.views}`,
      },
    );

    expect(Plurals.forLocale("en").text(percentMsg, { share: 0.014 })).toBe("1% point");
    expect(Plurals.forLocale("pl").text(percentMsg, { share: 0.015 })).toBe("2% punkty");
    expect(Plurals.forLocale("en").text(numberPercentMsg, { share: 0.014 })).toBe("one");
    expect(Plurals.forLocale("en").text(currencyMsg, { price: 1 })).toBe("other:$1.00");
    expect(Plurals.forLocale("fr").text(compactMsg, { views: 1_500_000 })).toBe(`many:1,5${nbsp}M`);
  });

  test("preserves -0 sign in relativeTime and supports DateTime.zoneMakeOffset", () => {
    const ago = App.message(
      { params: { s: Param.relativeTime({ unit: "second" }) } },
      {
        en: ({ m, p }) => m`${p.s}`,
        pl: ({ m, p }) => m`${p.s}`,
        ar: ({ m, p }) => m`${p.s}`,
      },
    );

    expect(App.forLocale("en").text(ago, { s: -0 })).toBe("0 seconds ago");
    expect(App.forLocale("en").text(ago, { s: 0 })).toBe("in 0 seconds");

    const local = App.message(
      { params: { at: Param.zonedDate({ dateStyle: "short", timeStyle: "short" }) } },
      {
        en: ({ m, p }) => m`${p.at}`,
        pl: ({ m, p }) => m`${p.at}`,
        ar: ({ m, p }) => m`${p.at}`,
      },
    );

    const offsetInstant = DateTime.makeZonedUnsafe(
      DateTime.toEpochMillis(DateTime.makeUnsafe("2027-01-01T12:00:00Z")),
      {
        timeZone: DateTime.zoneMakeOffset(2 * 60 * 60 * 1000),
      },
    );

    expect(App.forLocale("en").text(local, { at: offsetInstant })).toContain("2:00");
  });

  test("preserves specific FormattingError reasons while sanitizing slot handler throws", () => {
    const needParam = App.message(
      { params: { name: Param.string() } },
      {
        en: ({ m, p }) => m`Hello ${p.name}`,
        pl: ({ m, p }) => m`Cześć ${p.name}`,
        ar: ({ m, p }) => m`${p.name}`,
      },
    );

    const secretMsg = App.message(
      { params: { code: Param.redacted() }, slots: { strong: Slot.text } },
      {
        en: ({ m, p, s }) => m`${s.strong(m`${p.code}`)}`,
        pl: ({ m, p, s }) => m`${s.strong(m`${p.code}`)}`,
        ar: ({ m, p, s }) => m`${s.strong(m`${p.code}`)}`,
      },
    );

    const translator = App.forLocale("en");
    // @ts-expect-error -- testing runtime FormattingError reason for missing input
    const missing = thrownBy(() => translator.text(needParam, {}));

    expect(missing?._tag).toBe("I18nFormattingError");

    if (missing?._tag === "I18nFormattingError") {
      expect(missing.reason).toBe("Missing message input or branch.");
    }

    const leaked = thrownBy(() =>
      translator.renderText(secretMsg, {
        params: { code: Redacted.make("TOP-SECRET-999") },
        slots: {
          strong: (label) => {
            throw new I18nError.FormattingError({ locale: "en", reason: `bad: ${label}` });
          },
        },
      }),
    );

    expect(leaked?._tag).toBe("I18nFormattingError");

    if (leaked?._tag === "I18nFormattingError") {
      expect(leaked.reason).toBe("Could not render message.");
      expect(leaked.reason).not.toContain("TOP-SECRET-999");
    }
  });
});
