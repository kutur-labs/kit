// What the types accept and refuse. Each refusal also runs, so a test shows that the types refuse
// what the package refuses at run time, and no more than a message that would render wrongly.
import type { DateTime, Layer } from "effect";
import type * as View from "effect/ui/View";

import { Effect, Redacted, Schema } from "effect";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DirectionProvider } from "effect/ui/kit/DirectionProvider";
import { describe, expect, expectTypeOf, it } from "vitest";

import { I18nUi, LocalizedRoute } from "../src/effect-ui/index.ts";
import { Catalog, I18nError, Locale, Param, Slot, Translator } from "../src/index.ts";

class App extends Catalog.Service<App>()("types/App", {
  locales: ["en", "en-GB", "pl"],
  default: "en",
  inherits: { "en-GB": "en" },
}) {}

class Polish extends Catalog.Service<Polish>()("types/Polish", {
  locales: ["pl"],
  default: "pl",
}) {}

class English extends Catalog.Service<English>()("types/English", {
  locales: ["en"],
  default: "en",
}) {}

type AppLocale = "en" | "en-GB" | "pl";

const counted = { params: { count: Param.integer() } };

const items = App.message(counted, {
  en: ({ m, p }) => m.plural(p.count, { one: "1 item", other: m`${p.count} items` }),
  pl: ({ m, p }) =>
    m.plural(p.count, {
      one: "1 produkt",
      few: m`${p.count} produkty`,
      many: m`${p.count} produktów`,
      other: m`${p.count} produktu`,
    }),
});

const save = App.message({}, { en: "Save", pl: "Zapisz" });

const secret = App.message(
  { params: { code: Param.redacted() }, slots: { strong: Slot.text } },
  {
    en: ({ m, p, s }) => m`Code: ${s.strong(m`${p.code}`)}`,
    pl: ({ m, p, s }) => m`Kod: ${s.strong(m`${p.code}`)}`,
  },
);

const code = App.message(
  { params: { code: Param.redacted() } },
  { en: ({ m, p }) => m`Code: ${p.code}`, pl: ({ m, p }) => m`Kod: ${p.code}` },
);

const legal = App.message(
  { slots: { icon: Slot.node, terms: Slot.text, strong: Slot.wrap } },
  {
    en: ({ m, s }) => m`${s.icon} ${s.strong(m`Read the ${s.terms("terms")}`)}`,
    pl: ({ m, s }) => m`${s.icon} ${s.strong(m`Przeczytaj ${s.terms("regulamin")}`)}`,
  },
);

const refused = I18nError.CatalogDefinitionError;

describe("locales of a message", () => {
  it("types a message by the locales of its service, its params and its slots", () => {
    expectTypeOf(save).toEqualTypeOf<Catalog.MessageDef<AppLocale>>();
    expectTypeOf(items.params.count).toEqualTypeOf<
      Param.ParamDef<number, "integer", false, true>
    >();
    expectTypeOf(legal.slots.terms).toEqualTypeOf<Slot.SlotDef<"text">>();
    expectTypeOf(App.negotiate("pl")).toEqualTypeOf<AppLocale>();
    expectTypeOf(App.resolve("pl")).toEqualTypeOf<AppLocale>();
    expectTypeOf(App.forLocale("pl").locale).toEqualTypeOf<AppLocale>();
  });

  it("refuses a message without a locale that inherits none", () => {
    expect(() =>
      // @ts-expect-error -- `pl` has no translation and no parent
      App.message({}, { en: "Save" }),
    ).toThrow(refused);
    expect(() =>
      // @ts-expect-error -- `en` is the parent of `en-GB` and has no translation itself
      App.message({}, { "en-GB": "Save", pl: "Zapisz" }),
    ).toThrow(refused);
    // `en-GB` may have its own translation or take its parent's.
    expect(App.message({}, { en: "Color", "en-GB": "Colour", pl: "Kolor" }).asts["en-GB"]).toEqual([
      expect.objectContaining({ value: "Colour" }),
    ]);
  });

  it("refuses a message in a locale the service does not have", () => {
    expect(() =>
      // @ts-expect-error -- the service has no `de`
      App.message({}, { en: "Save", pl: "Zapisz", de: "Speichern" }),
    ).toThrow(refused);
  });

  it("refuses the same in the shorthand of a catalog", () => {
    expect(() =>
      // @ts-expect-error -- `pl` has no translation and no parent
      App.catalog("types", { save: { en: "Save" } }),
    ).toThrow(refused);
    expect(() =>
      // @ts-expect-error -- the service has no `de`
      App.catalog("types", { save: { en: "Save", pl: "Zapisz", de: "Speichern" } }),
    ).toThrow(refused);

    const catalog = App.catalog("types", { save: { en: "Save", pl: "Zapisz" }, items });

    expectTypeOf(catalog.save).toEqualTypeOf<Catalog.MessageDef<AppLocale>>();
    expectTypeOf(catalog.items).toEqualTypeOf<
      Catalog.MessageDef<AppLocale, typeof counted.params, {}>
    >();
  });

  it("refuses to render a message of another service's locales", () => {
    const foreign = Polish.message({}, { pl: "Zapisz" });

    expect(Polish.forLocale("pl").text(foreign)).toBe("Zapisz");
    expect(() =>
      // @ts-expect-error -- the message has no `en` or `en-GB`
      App.forLocale("en").text(foreign),
    ).toThrow(I18nError.FormattingError);
  });

  it("refuses translations of the default locale or of a locale the service lacks", () => {
    const base = App.defineCatalog("types", { save: "Save" });

    expectTypeOf(
      App.localeTranslations(base, "pl", { save: "Zapisz" }).locale,
    ).toEqualTypeOf<"pl">();
    expect(() =>
      // @ts-expect-error -- the default locale is the base catalog itself
      App.localeTranslations(base, "en", { save: "Save" }),
    ).toThrow(refused);
    expect(() =>
      // @ts-expect-error -- the service has no `de`
      App.localeTranslations(base, "de", { save: "Speichern" }),
    ).toThrow(refused);
  });
});

describe("plural categories", () => {
  it("refuses a Polish plural without `few`, `many` or `other`", () => {
    expect(() =>
      Polish.message(counted, {
        // @ts-expect-error -- Polish has `few`
        pl: ({ m, p }) => m.plural(p.count, { one: "a", many: "c", other: "d" }),
      }),
    ).toThrow(refused);
    expect(() =>
      Polish.message(counted, {
        // @ts-expect-error -- Polish has `many`
        pl: ({ m, p }) => m.plural(p.count, { one: "a", few: "b", other: "d" }),
      }),
    ).toThrow(refused);
    expect(() =>
      Polish.message(counted, {
        // @ts-expect-error -- Polish has `other`, for fractions
        pl: ({ m, p }) => m.plural(p.count, { one: "a", few: "b", many: "c" }),
      }),
    ).toThrow(refused);
    expect(
      Polish.message(counted, {
        pl: ({ m, p }) => m.plural(p.count, { one: "a", few: "b", many: "c", other: "d" }),
      }).key,
    ).toBe("");
  });

  it("refuses an English ordinal without `two` or `few`", () => {
    expect(() =>
      English.message(counted, {
        // @ts-expect-error -- English ordinals have `two`, as in 2nd
        en: ({ m, p }) => m.ordinal(p.count, { one: "st", few: "rd", other: "th" }),
      }),
    ).toThrow(refused);
    expect(() =>
      English.message(counted, {
        // @ts-expect-error -- English ordinals have `few`, as in 3rd
        en: ({ m, p }) => m.ordinal(p.count, { one: "st", two: "nd", other: "th" }),
      }),
    ).toThrow(refused);
    // The cardinal of the same locale has `one` and `other` alone.
    expect(
      English.message(counted, {
        en: ({ m, p }) => m.plural(p.count, { one: "item", other: "items" }),
      }).key,
    ).toBe("");
  });

  it("refuses a category the locale does not have, and takes exact numbers", () => {
    const extra = English.message(counted, {
      // @ts-expect-error -- English cardinals have no `few`
      en: ({ m, p }) => m.plural(p.count, { one: "item", few: "items", other: "items" }),
    });

    const exact = English.message(counted, {
      en: ({ m, p }) => m.plural(p.count, { "=0": "none", one: "item", other: "items" }),
    });

    expect(English.forLocale("en").text(extra, { count: 3 })).toBe("items");
    expect(English.forLocale("en").text(exact, { count: 0 })).toBe("none");
  });

  it("refuses to pluralize a param that is no number", () => {
    expect(() =>
      English.message(
        { params: { name: Param.string() } },
        {
          // @ts-expect-error -- a string has no plural form
          en: ({ m, p }) => m.plural(p.name, { one: "a", other: "b" }),
        },
      ),
    ).toThrow(refused);
  });
});

describe("selectors", () => {
  const role = { params: { role: Param.enum(["owner", "guest"]) } };

  it("refuses a select without a value of its enum, or with a value it lacks", () => {
    expect(() =>
      English.message(role, {
        // @ts-expect-error -- `guest` has no branch
        en: ({ m, p }) => m.select(p.role, { owner: "yours" }),
      }),
    ).toThrow(refused);
    expect(() =>
      English.message(role, {
        // @ts-expect-error -- the enum has no `admin`
        en: ({ m, p }) => m.select(p.role, { owner: "yours", guest: "theirs", admin: "all" }),
      }),
    ).toThrow(refused);
    expectTypeOf(
      English.message(role, {
        en: ({ m, p }) => m.select(p.role, { owner: "yours", guest: "theirs" }),
      }).params.role,
    ).toEqualTypeOf<Param.ParamDef<"owner" | "guest", "enum", false, false, "owner" | "guest">>();
  });

  it("refuses a key of a match that its selector does not have", () => {
    expect(() =>
      English.message(
        { params: { role: Param.enum(["owner", "guest"]), count: Param.integer() } },
        {
          en: ({ m, p }) =>
            m.match(
              [p.role, p.count],
              [
                // @ts-expect-error -- the enum has no `admin`
                [["admin", "one"], "one of all"],
                [["*", "*"], "rest"],
              ],
            ),
        },
      ),
    ).toThrow(refused);
  });
});

describe("slots", () => {
  it("refuses to render a message with slots as text", () => {
    expect(() =>
      // @ts-expect-error -- the message declares slots, which `text` has no handlers for
      App.forLocale("en").text(legal),
    ).toThrow(I18nError.FormattingError);
  });

  it("refuses rich parts without a handler of a slot", () => {
    const translator = App.forLocale("en");

    expect(() =>
      translator.rich(legal, {
        // @ts-expect-error -- `strong` has no handler
        slots: { icon: "*", terms: (label) => label },
      }),
    ).toThrow(I18nError.FormattingError);
    expect(() =>
      // @ts-expect-error -- the message has slots, which need handlers
      translator.rich(legal),
    ).toThrow(I18nError.FormattingError);
  });

  it("types each handler by the kind of its slot", () => {
    const translator = App.forLocale("en");

    const parts = translator.rich<number, typeof legal.params, typeof legal.slots>(legal, {
      slots: {
        icon: 1,
        terms: (label) => {
          expectTypeOf(label).toEqualTypeOf<string>();

          return label.length;
        },
        strong: (children) => {
          expectTypeOf(children).toEqualTypeOf<ReadonlyArray<string | number>>();

          return children.length;
        },
      },
    });

    expectTypeOf(parts).toEqualTypeOf<ReadonlyArray<string | number>>();
    // `richFor` fixes the output type once so `Slot.wrap` receives typed `children`.
    const render = translator.richFor<number>();

    expectTypeOf(
      render(legal, {
        slots: {
          icon: 1,
          terms: (label) => {
            expectTypeOf(label).toEqualTypeOf<string>();

            return label.length;
          },
          strong: (children) => {
            expectTypeOf(children).toEqualTypeOf<ReadonlyArray<string | number>>();

            return children.length;
          },
        },
      }),
    ).toEqualTypeOf<ReadonlyArray<string | number>>();

    const wrapOnly = App.message(
      { slots: { strong: Slot.wrap } },
      {
        en: ({ m, s }) => m`${s.strong("read")}`,
        pl: ({ m, s }) => m`${s.strong("czytaj")}`,
      },
    );

    expectTypeOf(
      render(wrapOnly, {
        slots: {
          strong: (children) => {
            expectTypeOf(children).toEqualTypeOf<ReadonlyArray<string | number>>();

            return children.length;
          },
        },
      }),
    ).toEqualTypeOf<ReadonlyArray<string | number>>();

    render(wrapOnly, {
      slots: {
        // @ts-expect-error -- `richFor<number>()` requires handlers to return numbers
        strong: (children) => children.join(""),
      },
    });

    expectTypeOf(
      translator.rich(legal, {
        slots: {
          icon: 1,
          terms: (label) => {
            expectTypeOf(label).toEqualTypeOf<string>();

            return label.length;
          },
          strong: (children) => children.length,
        },
      }),
    ).toEqualTypeOf<ReadonlyArray<string | number>>();
    expectTypeOf(
      translator.renderText(legal, {
        slots: { icon: "", terms: (label) => label, strong: (children) => children.join("") },
      }),
    ).toEqualTypeOf<string>();

    translator.renderText(legal, {
      slots: {
        icon: "",
        terms: (label) => label,
        // @ts-expect-error -- rendered text is made of strings
        strong: (children) => children.length,
      },
    });
  });

  it("refuses a slot inside a text slot", () => {
    const slots = { slots: { icon: Slot.node, link: Slot.text, strong: Slot.wrap } };

    expect(() =>
      English.message(slots, {
        // @ts-expect-error -- a text slot holds text and params, and `icon` is a slot
        en: ({ m, s }) => m`${s.strong("!")} ${s.link(m`${s.icon} more`)}`,
      }),
    ).toThrow(refused);
    // A wrap slot takes what a text slot refuses.
    expect(
      English.message(slots, {
        en: ({ m, s }) => m`${s.link("more")} ${s.strong(m`${s.icon} more`)}`,
      }).hasSlots,
    ).toBe(true);
  });

  it("refuses a message with slots that is written as a plain string", () => {
    expect(() =>
      English.message(
        { slots: { icon: Slot.node } },
        // @ts-expect-error -- a string cannot place the slot
        { en: "Saved" },
      ),
    ).toThrow(refused);
  });
});

describe("params", () => {
  it("types the input of a message by its params", () => {
    const params = {
      name: Param.string(),
      count: Param.integer(),
      share: Param.percent(),
      price: Param.dynamicCurrency(),
      at: Param.date({ timeZone: "UTC" }),
      local: Param.zonedDate(),
      ago: Param.dynamicRelativeTime(),
      tags: Param.list(),
      role: Param.enum(["owner", "guest"]),
      code: Param.redacted(),
    };

    expectTypeOf<Param.ParamsInput<typeof params>>().toEqualTypeOf<{
      readonly name: string;
      readonly count: number;
      readonly share: number;
      readonly price: Param.DynamicCurrencyValue;
      readonly at: DateTime.DateTime;
      readonly local: DateTime.Zoned;
      readonly ago: Param.DynamicRelativeTimeValue;
      readonly tags: ReadonlyArray<string>;
      readonly role: "owner" | "guest";
      readonly code: Redacted.Redacted<string>;
    }>();
    expectTypeOf<Param.HasRedacted<typeof params>>().toEqualTypeOf<true>();
    expectTypeOf<Param.HasRedacted<typeof counted.params>>().toEqualTypeOf<false>();
  });

  it("refuses a date param without a time zone", () => {
    expectTypeOf(Param.date).toBeCallableWith({ timeZone: "Europe/Warsaw", dateStyle: "long" });
    // @ts-expect-error -- a date needs a time zone, or it would take the host's
    expectTypeOf(Param.date).toBeCallableWith({ dateStyle: "long" });
    // @ts-expect-error -- a date needs a time zone, or it would take the host's
    expectTypeOf(Param.date).toBeCallableWith({});
    // A zoned date has the zone of its value and takes none.
    expectTypeOf(Param.zonedDate).toBeCallableWith({ dateStyle: "long" });
    // @ts-expect-error -- the zone of a zoned date is its value's
    expectTypeOf(Param.zonedDate).toBeCallableWith({ timeZone: "Europe/Warsaw" });
  });

  it("refuses text without the params of its message, or with others", () => {
    const translator = App.forLocale("en");

    expect(translator.text(items, { count: 2 })).toBe("2 items");
    expect(translator.text(save)).toBe("Save");
    expect(() =>
      // @ts-expect-error -- `count` is missing
      translator.text(items),
    ).toThrow(I18nError.FormattingError);
    expect(() =>
      // @ts-expect-error -- `count` is missing
      translator.text(items, {}),
    ).toThrow(I18nError.FormattingError);
    // @ts-expect-error -- `count` is a number
    translator.text(items, { count: "2" });
    // @ts-expect-error -- the message has no params
    translator.text(save, { count: 2 });
  });
});

describe("redacted results", () => {
  const value = Redacted.make("493021");
  const send = (body: string): number => body.length;

  it("returns Redacted from every way to render a message with a secret", () => {
    const translator = App.forLocale("pl");
    const slots = { strong: (label: string) => ({ strong: label }) };

    expectTypeOf(translator.text(code, { code: value })).toEqualTypeOf<Redacted.Redacted<string>>();
    expectTypeOf(translator.rich(secret, { params: { code: value }, slots })).toEqualTypeOf<
      Redacted.Redacted<ReadonlyArray<string | { strong: string }>>
    >();
    expectTypeOf(
      translator.renderText(secret, {
        params: { code: value },
        slots: { strong: (label) => label },
      }),
    ).toEqualTypeOf<Redacted.Redacted<string>>();
    // A message without a secret is a plain string, and slotless rich returns strings.
    expectTypeOf(translator.text(items, { count: 1 })).toEqualTypeOf<string>();
    expectTypeOf(translator.rich(items, { params: { count: 1 } })).toEqualTypeOf<
      ReadonlyArray<string>
    >();
  });

  it("refuses a redacted result where a string is asked for", () => {
    const translator = App.forLocale("pl");

    expect(send(translator.text(items, { count: 1 }))).toBe(9);
    // @ts-expect-error -- the text holds a secret and is Redacted, not a string
    send(translator.text(code, { code: value }));
    expect(send(Redacted.value(translator.text(code, { code: value })))).toBe(11);
  });

  it("refuses a secret that is given as a plain string", () => {
    // @ts-expect-error -- a redacted param takes a Redacted value
    App.forLocale("pl").text(code, { code: "493021" });
  });

  it("widens conditional redacted descriptors and preserves explicit MessageSpec", () => {
    const translator = App.forLocale("en");
    const flag = Boolean(1);
    const maybeSecret = flag ? Param.redacted() : Param.string();

    const mixed = App.message(
      { params: { value: maybeSecret } },
      { en: ({ m, p }) => m`${p.value}`, pl: "OK" },
    );

    expectTypeOf(translator.text(mixed, { value: Redacted.make("x") })).toEqualTypeOf<
      string | Redacted.Redacted<string>
    >();

    // @ts-expect-error -- a possibly redacted message may return Redacted, not plain string
    send(translator.text(mixed, { value: Redacted.make("x") }));

    const spec: Catalog.MessageSpec<{ readonly code: ReturnType<typeof Param.redacted> }> = {
      params: { code: Param.redacted() },
    };

    const specified = App.message(spec, {
      en: ({ m, p }) => m`Code: ${p.code}`,
      pl: "OK",
    });

    expectTypeOf(translator.text(specified, { code: value })).toEqualTypeOf<
      Redacted.Redacted<string>
    >();
  });
});

describe("the service in Effect", () => {
  const value = Redacted.make("493021");

  it("requires the service and keeps Redacted and FormattingError in text, rich parts and rendered text", () => {
    expectTypeOf(App.text(save)).toEqualTypeOf<
      Effect.Effect<string, I18nError.FormattingError, App>
    >();
    expectTypeOf(App.text(code, { code: value })).toEqualTypeOf<
      Effect.Effect<Redacted.Redacted<string>, I18nError.FormattingError, App>
    >();
    expectTypeOf(
      App.rich(secret, { params: { code: value }, slots: { strong: (label) => label.length } }),
    ).toEqualTypeOf<
      Effect.Effect<
        Redacted.Redacted<ReadonlyArray<string | number>>,
        I18nError.FormattingError,
        App
      >
    >();
    expectTypeOf(
      App.rich(legal, {
        slots: { icon: 0, terms: (label) => label.length, strong: (children) => children.length },
      }),
    ).toEqualTypeOf<
      Effect.Effect<ReadonlyArray<string | number>, I18nError.FormattingError, App>
    >();
    expectTypeOf(
      App.renderText(secret, { params: { code: value }, slots: { strong: (label) => label } }),
    ).toEqualTypeOf<Effect.Effect<Redacted.Redacted<string>, I18nError.FormattingError, App>>();
    expectTypeOf(
      App.renderText(legal, {
        slots: { icon: "", terms: (label) => label, strong: (children) => children.join("") },
      }),
    ).toEqualTypeOf<Effect.Effect<string, I18nError.FormattingError, App>>();
    expectTypeOf(App.translator).toEqualTypeOf<
      Effect.Effect<Effect.Success<typeof App.translator>, never, App>
    >();
  });

  it("provides the service and the current locale with a layer of one of its locales", () => {
    expectTypeOf(App.layer("pl")).toEqualTypeOf<Layer.Layer<App | Locale.CurrentLocale>>();
    expectTypeOf(App.text(save).pipe(App.withLocale("pl"))).toEqualTypeOf<
      Effect.Effect<string, I18nError.FormattingError>
    >();
    expectTypeOf(
      Effect.zip(App.text(save), Polish.text(Polish.message({}, { pl: "Zapisz" }))).pipe(
        App.withLocale("en-GB"),
      ),
    ).toEqualTypeOf<Effect.Effect<[string, string], I18nError.FormattingError, Polish>>();
    // @ts-expect-error -- the service has no `de`
    expectTypeOf(App.layer).toBeCallableWith("de");
    // @ts-expect-error -- the service has no `de`
    expectTypeOf(App.withLocale).toBeCallableWith("de");
  });

  it("enforces message variance, standalone translator locale, negotiate default, match leaf and CLDR rules", () => {
    const translator = App.forLocale("en");
    const condition = Boolean(0);
    const dynamicLocale: string = "de";

    expect(() =>
      // @ts-expect-error -- union includes `items`, which requires `{ count }`
      translator.text(condition ? save : items),
    ).toThrow(I18nError.FormattingError);
    expect(() =>
      // @ts-expect-error -- union includes `legal`, which declares slots
      translator.text(condition ? save : legal),
    ).toThrow(I18nError.FormattingError);
    expect(() =>
      // @ts-expect-error -- union includes `legal`, which requires slot handlers
      translator.richFor<number>()(condition ? save : legal),
    ).toThrow(I18nError.FormattingError);

    expectTypeOf(Translator.makeTranslator("en").text(save)).toEqualTypeOf<string>();
    expect(() =>
      // @ts-expect-error -- arbitrary string locale may not be translated by `save`
      Translator.makeTranslator(dynamicLocale).text(save),
    ).toThrow(I18nError.FormattingError);

    // @ts-expect-error -- default locale must be one of the supported locales
    Locale.negotiate(undefined, ["en", "pl"], { default: "de" });

    // `m.match` with leaf branches stays a LeafExpr and fits inside `Slot.text`.
    const leafMatch = App.message(
      { params: { count: Param.integer() }, slots: { link: Slot.text } },
      {
        en: ({ m, p, s }) => m`${s.link(m.match([p.count], [[["*"], "all"]]))}`,
        pl: ({ m, p, s }) => m`${s.link(m.match([p.count], [[["*"], "wszystkie"]]))}`,
      },
    );

    expectTypeOf(leafMatch.hasSlots).toEqualTypeOf<boolean>();

    const makeUnionDefault = () =>
      Catalog.Service<{}>()("unionDefault", {
        locales: ["en", "pl"],
        // @ts-expect-error -- union default locale is rejected
        default: condition ? "en" : "pl",
      });

    expect(makeUnionDefault).toBeInstanceOf(Function);

    const partialInherits: Partial<Record<"pl", "en">> = {};

    class OptionalInherits extends Catalog.Service<OptionalInherits>()("optInherits", {
      locales: ["en", "pl"],
      default: "en",
      inherits: partialInherits,
    }) {}

    expect(() =>
      // @ts-expect-error -- optional inherits key does not make `pl` optional
      OptionalInherits.message({}, { en: "Save" }),
    ).toThrow(refused);

    // Unknown language allows any CLDR category while still requiring `other`.
    class UnknownLang extends Catalog.Service<UnknownLang>()("unknownLang", {
      locales: ["xyz"],
      default: "xyz",
    }) {}

    expect(
      UnknownLang.message(
        { params: { n: Param.integer() } },
        { xyz: ({ m, p }) => m.plural(p.n, { one: "1", other: m`${p.n}` }) },
      ).key,
    ).toBe("");

    // Newly covered CLDR languages enforce strict categories.
    class Sami extends Catalog.Service<Sami>()("se", { locales: ["se"], default: "se" }) {}

    expect(() =>
      Sami.message(
        { params: { n: Param.integer() } },
        // @ts-expect-error -- Northern Sami requires `one`, `two` and `other`
        { se: ({ m, p }) => m.plural(p.n, { other: m`${p.n}` }) },
      ),
    ).toThrow(refused);

    class Anii extends Catalog.Service<Anii>()("blo", { locales: ["blo"], default: "blo" }) {}

    expect(() =>
      Anii.message(
        { params: { n: Param.integer() } },
        // @ts-expect-error -- Anii ordinals require `zero`, `one`, `few` and `other`
        { blo: ({ m, p }) => m.ordinal(p.n, { other: m`${p.n}` }) },
      ),
    ).toThrow(refused);
  });

  it("refuses through the service what the translator refuses", () => {
    // Each is an effect that fails to render once it runs. None runs here.
    const effects = [
      // @ts-expect-error -- the message declares slots, which `text` has no handlers for
      App.text(legal),
      // @ts-expect-error -- `count` is missing
      App.text(items),
      // @ts-expect-error -- the message is of another service's locales
      App.text(Polish.message({}, { pl: "Zapisz" })),
      // @ts-expect-error -- `strong` has no handler
      App.rich(secret, { params: { code: value }, slots: {} }),
      // @ts-expect-error -- rendered text is made of strings
      App.renderText(secret, { params: { code: value }, slots: { strong: () => 0 } }),
      App.text(items, { count: 1 }),
    ];

    expect(effects.every(Effect.isEffect)).toBe(true);
  });

  it("types a localized module by what its loaders resolve to", () => {
    const pages = App.localizedModule({
      en: () => Promise.resolve({ title: "Page" }),
      pl: () => Promise.resolve({ title: "Strona", note: "Nowa" }),
    });

    expectTypeOf(pages.load).parameter(0).toEqualTypeOf<AppLocale>();
    expectTypeOf(pages.load("pl")).toEqualTypeOf<
      Effect.Effect<
        { title: string } | { title: string; note: string },
        I18nError.LocalizedModuleError
      >
    >();
  });
});

describe("localized route definitions", () => {
  it("allows inheritance but requires a path in every base locale", () => {
    const paths = LocalizedRoute.route({ en: "/privacy", pl: "/prywatnosc" });
    const routes = LocalizedRoute.union(App, { Privacy: paths });
    expect(routes.Privacy.href("en-GB")).toBe("/en-gb/privacy");
    expect(() =>
      // @ts-expect-error -- Polish cannot inherit the English template
      LocalizedRoute.union(App, { Privacy: LocalizedRoute.route({ en: "/privacy" }) }),
    ).toThrow(/Missing route template for "pl"/);
    expect(() =>
      // @ts-expect-error -- a route constructor cannot replace a union method
      LocalizedRoute.union(App, { switchHref: paths }),
    ).toThrow(/reserved/);
  });

  it("requires the same path parameters and wildcard in every translation", () => {
    const options = { params: { slug: Schema.String } };

    const typo = LocalizedRoute.route(
      // @ts-expect-error -- the Polish parameter name differs
      { en: "/post/:slug", pl: "/wpis/:slgu" },
      options,
    );

    const missing = LocalizedRoute.route(
      // @ts-expect-error -- slug is missing from the Polish template
      { en: "/post/:slug", pl: "/wpis" },
      options,
    );

    const extra = LocalizedRoute.route(
      { en: "/post/:slug", pl: "/wpis/:slug" },
      {
        // @ts-expect-error -- neither template captures an owner
        params: { slug: Schema.String, owner: Schema.String },
      },
    );

    for (const Post of [typo, missing, extra]) {
      expect(() => LocalizedRoute.union(App, { Post })).toThrow(/Path params disagree/);
    }

    // @ts-expect-error -- a wildcard in one locale must be in all the others
    const Files = LocalizedRoute.route({ en: "/files/*", pl: "/pliki" });
    expect(() => LocalizedRoute.union(App, { Files })).toThrow(/Inconsistent wildcard/);
  });
});

describe("requirements of localized HTML", () => {
  const ui = I18nUi.make(App);
  const t = ui.translator("pl");
  const empty = { model: Schema.Null, message: Schema.Never };
  const stateless = { init: () => null, update: () => null };

  const NeedsFoo = Html.component({
    name: "NeedsFoo",
    ...empty,
    reads: { label: Component.sharedKey({ name: "Foo", schema: Schema.String }) },
  }).make({ ...stateless, view: (h) => h.span.children(h.reads.label) });

  const NeedsBar = Html.component({
    name: "NeedsBar",
    ...empty,
    reads: { label: Component.sharedKey({ name: "Bar", schema: Schema.String }) },
  }).make({ ...stateless, view: (h) => h.span.children(h.reads.label) });

  it("infers the combined requirements of unannotated wrap, text and node slots", () => {
    const plain = Html.component({ name: "Plain", ...empty }).make({
      ...stateless,
      view: (h) =>
        h.p.children(
          t.view(h, legal, {
            slots: {
              icon: h.span,
              strong: (children) => h.b.children(children),
              terms: (label) => label,
            },
          }),
        ),
    });

    const wrap = Html.component({ name: "Wrap", ...empty }).make({
      ...stateless,
      view: (h) =>
        h.p.children(
          t.view(h, legal, {
            slots: {
              icon: h.span,
              strong: (children) => h.b.children(NeedsFoo(h, {}), children),
              terms: (label) => label,
            },
          }),
        ),
    });

    const both = Html.component({ name: "Both", ...empty }).make({
      ...stateless,
      view: (h) =>
        h.p.children(
          t.view(h, legal, {
            slots: {
              icon: h.span,
              strong: (children) => h.b.children(NeedsFoo(h, {}), children),
              terms: (label) => h.a.children(label, NeedsBar(h, {})),
            },
          }),
        ),
    });

    const node = Html.component({ name: "Node", ...empty }).make({
      ...stateless,
      view: (h) =>
        h.p.children(
          t.view(h, legal, {
            slots: {
              icon: NeedsFoo(h, {}),
              strong: (children) => h.b.children(children),
              terms: (label) => label,
            },
          }),
        ),
    });

    expectTypeOf<Component.Requirements<typeof plain>>().toEqualTypeOf<never>();
    expectTypeOf<Component.Requirements<typeof wrap>>().toEqualTypeOf<Component.Shared<"Foo">>();
    expectTypeOf<Component.Requirements<typeof both>>().toEqualTypeOf<
      Component.Shared<"Foo"> | Component.Shared<"Bar">
    >();
    expectTypeOf<Component.Requirements<typeof node>>().toEqualTypeOf<Component.Shared<"Foo">>();
  });

  it("keeps the children of a wrap slot inside what the handler returns", () => {
    const free = (children: View.Children<never, never>) => children.length;

    const leaking = Html.component({ name: "Leaking", ...empty }).make({
      ...stateless,
      view: (h) => {
        const parts = t.view(h, legal, {
          slots: {
            icon: h.span,
            strong: (children) => {
              expectTypeOf(children).toEqualTypeOf<
                ReadonlyArray<I18nUi.ViewPart<never, I18nUi.SlotChildrenRequirement>>
              >();
              // @ts-expect-error -- the children hold what `terms` returned, which requires Bar
              free(children);

              return h.b.children(children, NeedsFoo(h, {}));
            },
            terms: (label) => h.a.children(label, NeedsBar(h, {})),
          },
        });

        expectTypeOf(parts).toEqualTypeOf<
          ReadonlyArray<I18nUi.ViewPart<never, Component.Shared<"Foo"> | Component.Shared<"Bar">>>
        >();

        return h.p.children(parts);
      },
    });

    // Outside what the handler returns, the children leave a requirement nothing provides.
    const moved = Html.component({ name: "Moved", ...empty }).make({
      ...stateless,
      view: (h) => {
        let taken: ReadonlyArray<I18nUi.ViewPart<never, I18nUi.SlotChildrenRequirement>> = [];

        const parts = t.view(h, legal, {
          slots: {
            icon: h.span,
            strong: (children) => {
              taken = children;

              return h.b;
            },
            terms: (label) => label,
          },
        });

        return h.p.children(parts, taken);
      },
    });

    expectTypeOf<Component.Requirements<typeof leaking>>().toEqualTypeOf<
      Component.Shared<"Foo"> | Component.Shared<"Bar">
    >();
    expectTypeOf<
      Component.Requirements<typeof moved>
    >().toEqualTypeOf<I18nUi.SlotChildrenRequirement>();
  });

  it("refuses a slot handler with overloads and counts the requirements of every signature", () => {
    type Bar = View.Content<never, Component.Shared<"Bar">>;

    type Slots = typeof legal.slots;

    type Refused<Keys> = Catalog.WrongKeys<"A slot handler has one call signature", Keys>;

    function terms(label: string): Bar;
    function terms(label: number): string;
    function terms(label: string | number): Bar | string {
      return String(label);
    }

    Html.component({ name: "Overloaded", ...empty }).make({
      ...stateless,
      view: (h) =>
        h.p.children(
          // @ts-expect-error -- `terms` gives a label what requires Bar, and its last signature requires nothing
          t.view(h, legal, {
            slots: { icon: h.span, strong: (children) => h.b.children(children), terms },
          }),
        ),
    });

    expectTypeOf<I18nUi.UiSlotsChecked<Slots, { terms: typeof terms }>>().toEqualTypeOf<
      Refused<"terms">
    >();
    expectTypeOf<I18nUi.UiSlotsRequirements<Slots, { terms: typeof terms }>>().toEqualTypeOf<
      Component.Shared<"Bar">
    >();

    // The last signature is assignable to the first, so the handler is accepted. A call with a
    // label takes the first, and its requirement counts.
    interface Covariant {
      (label: string): Bar;
      (label: string): View.Content<never>;
    }

    expectTypeOf<I18nUi.UiSlotsChecked<Slots, { terms: Covariant }>>().toEqualTypeOf<unknown>();
    expectTypeOf<I18nUi.UiSlotsRequirements<Slots, { terms: Covariant }>>().toEqualTypeOf<
      Component.Shared<"Bar">
    >();

    // A node slot may be a callable builder, which has several signatures of its own.
    expectTypeOf<I18nUi.UiSlotsChecked<Slots, { icon: typeof terms }>>().toEqualTypeOf<unknown>();
  });

  it("renders plain text as strings and excludes redacted values from HTML children", () => {
    const plain = Html.component({ name: "Text", ...empty }).make({
      ...stateless,
      view: (h) => {
        const parts = t.view(h, save);
        expectTypeOf(parts).toEqualTypeOf<ReadonlyArray<string>>();
        const sensitive = t.view(h, code, { params: { code: Redacted.make("123") } });
        expectTypeOf(sensitive).toEqualTypeOf<Redacted.Redacted<ReadonlyArray<string>>>();
        // @ts-expect-error -- a redacted message cannot be inserted into a public view
        h.p.children(sensitive);

        return h.p.children(parts);
      },
    });

    expectTypeOf<Component.Requirements<typeof plain>>().toEqualTypeOf<never>();
  });

  it("discharges only the providers the host actually installs", () => {
    const shell = Html.component({
      name: "Shell",
      ...empty,
      props: Schema.Struct({ locale: ui.localeSchema }),
      reads: { t: ui.key, dir: DirectionProvider },
    }).make({
      ...stateless,
      view: (h) => h.p.attr("dir", h.reads.dir.direction).children(h.reads.t.view(h, save)),
    });

    const select = (props: { readonly locale: AppLocale }) => props.locale;
    const full = shell.pipe(Component.provide([...ui.provide(select)]));
    const partial = shell.pipe(Component.provide([...ui.provide(select, { direction: false })]));
    expectTypeOf<Component.Requirements<typeof full>>().toEqualTypeOf<never>();
    expectTypeOf<Component.Requirements<typeof partial>>().toEqualTypeOf<
      Component.Shared<"DirectionProvider">
    >();
  });
});
