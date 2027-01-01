import type { AstNode } from "../src/internal/ast.ts";

// The helpers an app tests its catalogs with: the contract, pseudo-localization and the layers
// that stand in for the translator.
import { it } from "@effect/vitest";
import { Cause, Data, DateTime, Effect, Exit, Redacted } from "effect";
import { describe, expect, it as test } from "vitest";

import { Catalog, Locale, Param, Slot } from "../src/index.ts";
import { CatalogContract, PseudoLocale, TestI18n } from "../src/testing/index.ts";
import { shop } from "./fixtures/shop.ts";

class App extends Catalog.Service<App>()("test/Helpers", {
  locales: ["en", "pl"],
  default: "en",
}) {}

const Node = Data.taggedEnum<AstNode>();

const app = App.catalog("app", {
  save: { en: "Save", pl: "Zapisz" },
  greeting: App.message(
    { params: { name: Param.string(), url: Param.string() } },
    {
      en: ({ m, p }) => m`Hello ${p.name}, see ${p.url}`,
      pl: ({ m, p }) => m`Cześć ${p.name}, zobacz ${p.url}`,
    },
  ),
  total: App.message(
    { params: { count: Param.integer(), price: Param.number({ minimumFractionDigits: 2 }) } },
    {
      en: ({ m, p }) =>
        m.plural(p.count, {
          one: m`${p.count} item for ${p.price}`,
          other: m`${p.count} items for ${p.price}`,
        }),
      pl: ({ m, p }) =>
        m.plural(p.count, {
          one: m`${p.count} produkt za ${p.price}`,
          few: m`${p.count} produkty za ${p.price}`,
          many: m`${p.count} produktów za ${p.price}`,
          other: m`${p.count} produktu za ${p.price}`,
        }),
    },
  ),
  terms: App.message(
    { slots: { link: Slot.text } },
    {
      en: ({ m, s }) => m`Read the ${s.link("terms")}`,
      pl: ({ m, s }) => m`Przeczytaj ${s.link("regulamin")}`,
    },
  ),
  code: App.message(
    { params: { code: Param.redacted(), name: Param.string() }, slots: { strong: Slot.text } },
    {
      en: ({ m, p, s }) => m`${p.name}, your code is ${s.strong(m`${p.code}`)}`,
      pl: ({ m, p, s }) => m`${p.name}, Twój kod to ${s.strong(m`${p.code}`)}`,
    },
  ),
});

describe("PseudoLocale.pseudoText", () => {
  test("accents letters, pads by about a third and wraps the text in brackets", () => {
    expect(PseudoLocale.pseudoText("Save changes")).toBe("[Šàvé çĥàñĝéš~~~~~]");
    // Digits and punctuation stay, so a number still reads as one.
    expect(PseudoLocale.pseudoText("Total: 100%")).toBe("[Ťôťàĺ: 100%~~~~]");
    expect(PseudoLocale.pseudoText("")).toBe("[]");
  });

  test("pads by the fraction it is given, and not at all by none", () => {
    const text = "a".repeat(20);

    const padding = (options?: PseudoLocale.PseudoOptions): number =>
      PseudoLocale.pseudoText(text, { ...options, brackets: false }).length - text.length;

    expect(padding()).toBe(7);
    expect(padding({ expand: 1 })).toBe(20);
    expect(padding({ expand: 0.01 })).toBe(1);
    expect(padding({ expand: 0 })).toBe(0);
    expect(padding({ expand: -1 })).toBe(0);
  });

  test("leaves the brackets out when asked to", () => {
    expect(PseudoLocale.pseudoText("Save", { brackets: false, expand: 0 })).toBe("Šàvé");
    expect(PseudoLocale.pseudoText("Save", { expand: 0 })).toBe("[Šàvé]");
  });

  test("isolates the text as right to left", () => {
    expect(PseudoLocale.pseudoText("Save", { direction: "rtl", expand: 0 })).toBe(
      "\u2067[Šàvé]\u2069",
    );
    expect(PseudoLocale.pseudoText("Save", { direction: "ltr", expand: 0 })).toBe("[Šàvé]");
  });
});

describe("PseudoLocale.pseudoTranslator", () => {
  const values = { name: "Ola", url: "https://kit.test/a?b=c" };

  test("accents the text of a message and leaves the values of its params alone", () => {
    const pseudo = PseudoLocale.pseudoTranslator(App.forLocale("en"), { expand: 0 });

    expect(pseudo.text(app.greeting, values)).toBe("Ĥéĺĺô Ola, šéé https://kit.test/a?b=c");
    expect(pseudo.text(app.save)).toBe("Šàvé");
    // The translator it was made from is as it was.
    expect(App.forLocale("en").text(app.greeting, values)).toBe(
      "Hello Ola, see https://kit.test/a?b=c",
    );
  });

  test("pads each piece of text, so a layout is tried with a longer translation", () => {
    const pseudo = PseudoLocale.pseudoTranslator(App.forLocale("en"));
    const text = pseudo.text(app.greeting, values);

    expect(text).toBe("Ĥéĺĺô ~~~Ola, šéé ~~~https://kit.test/a?b=c");
    expect(PseudoLocale.pseudoTranslator(App.forLocale("en"), { expand: 1 }).text(app.save)).toBe(
      "Šàvé~~~~",
    );
  });

  test("keeps the locale, so numbers and plural forms are those of the translation", () => {
    const pseudo = PseudoLocale.pseudoTranslator(App.forLocale("pl"), { expand: 0 });

    expect(pseudo.locale).toBe("pl");
    expect(pseudo.text(app.total, { count: 3, price: 12.5 })).toBe("3 pŕôďüķťý žà 12,50");
    expect(pseudo.text(app.total, { count: 5, price: 12.5 })).toBe("5 pŕôďüķťóŵ žà 12,50");
    expect(pseudo.format.number(1.5)).toBe("1,5");
  });

  test("accents the label it hands to a slot and returns a secret as Redacted", () => {
    const pseudo = PseudoLocale.pseudoTranslator(App.forLocale("en"), { expand: 0 });

    const body = pseudo.renderText(app.code, {
      params: { code: Redacted.make("493021"), name: "Ola" },
      slots: { strong: (label) => `<b>${label}</b>` },
    });

    expect(pseudo.renderText(app.terms, { slots: { link: (label) => `<a>${label}</a>` } })).toBe(
      "Ŕéàď ťĥé <a>ťéŕmš</a>",
    );
    expect(Redacted.isRedacted(body)).toBe(true);
    expect(Redacted.value(body)).toBe("Ola, ýôüŕ çôďé îš <b>493021</b>");
  });

  test("reads in the direction of its translator, or in the one it is given", () => {
    expect(PseudoLocale.pseudoTranslator(App.forLocale("en")).dir).toBe("ltr");
    expect(PseudoLocale.pseudoTranslator(App.forLocale("en"), { direction: "rtl" }).dir).toBe(
      "rtl",
    );
  });
});

// The names of the cases, as an app sees them in its test report.
const contract = {
  notPruned: "no translation is pruned from the catalog",
  plurals: "live CLDR plural rules match every Plural and Match node in every locale",
  boundaries: "boundary plural and enum values render without throwing in every locale",
  references: "declared params and slots are referenced in every locale",
  html: "plain text output contains no raw HTML tags",
  dates: "date parameters render deterministically regardless of host zone",
  roundTrip: "MessageFormat 2 round-trip renders identically across boundary inputs",
  secrets: "redacted messages return Redacted and secrets never leak into fingerprints",
};

type Cases = ReadonlyArray<CatalogContract.ContractCase>;

// The cases that fail, each with what it reports.
const failuresOf = (cases: Cases): Effect.Effect<Readonly<Record<string, string>>> =>
  Effect.map(
    Effect.forEach(cases, ({ name, run }) =>
      Effect.map(Effect.exit(run), (exit) =>
        Exit.isFailure(exit) ? [[name, Cause.pretty(exit.cause)] as const] : [],
      ),
    ),
    (failed) => Object.fromEntries(failed.flat()),
  );

describe("CatalogContract.cases", () => {
  test("names one case for each thing it checks", () => {
    expect(CatalogContract.cases(app).map(({ name }) => name)).toEqual(Object.values(contract));
  });

  describe("on a catalog with nothing wrong", () => {
    for (const { name, run } of CatalogContract.cases(shop)) {
      it.effect(name, () => run);
    }

    for (const { name, run } of CatalogContract.cases(app)) {
      it.effect(`${name} (with a secret)`, () => run);
    }
  });

  it.effect("fails the case of references for a param a locale leaves out", () =>
    Effect.gen(function* () {
      const unused = App.catalog("unused", {
        greeting: App.message(
          { params: { name: Param.string() }, slots: { icon: Slot.node } },
          {
            en: ({ m, p, s }) => m`${s.icon} Hello ${p.name}`,
            pl: ({ m, s }) => m`${s.icon} Cześć`,
          },
        ),
        bare: App.message(
          { params: { name: Param.string() }, slots: { icon: Slot.node } },
          { en: ({ m }) => m`Hello`, pl: ({ m, p, s }) => m`${s.icon} ${p.name}` },
        ),
      });

      const failures = yield* failuresOf(CatalogContract.cases(unused));

      expect(Object.keys(failures)).toEqual([contract.references]);
      expect(failures[contract.references]).toContain('unused.greeting (pl): "name" is not used');
      expect(failures[contract.references]).toContain('unused.bare (en): "name" is not used');
      expect(failures[contract.references]).toContain('unused.bare (en): "icon" is not used');
      expect(failures[contract.references]).not.toContain("unused.greeting (en)");
      expect(failures[contract.references]).not.toContain("unused.bare (pl)");
    }),
  );

  it.effect("allows a param to be left out by message, by locale and by name", () =>
    Effect.gen(function* () {
      const unused = App.catalog("unused", {
        greeting: App.message(
          { params: { name: Param.string() } },
          { en: ({ m, p }) => m`Hello ${p.name}`, pl: ({ m }) => m`Cześć` },
        ),
      });

      const failing = (allowUnused: CatalogContract.CatalogContractOptions["allowUnused"]) =>
        Effect.map(failuresOf(CatalogContract.cases(unused, { allowUnused })), Object.keys);

      expect(yield* failing({ greeting: ["name"] })).toEqual([]);
      expect(yield* failing({ greeting: true })).toEqual([]);
      expect(yield* failing({ "pl:greeting": ["name"] })).toEqual([]);
      // The English message is not the one that leaves it out, and `title` is another param.
      expect(yield* failing({ "en:greeting": true })).toEqual([contract.references]);
      expect(yield* failing({ greeting: ["title"] })).toEqual([contract.references]);
    }),
  );

  it.effect("fails the case of HTML for a tag in a message, unless the message may have it", () =>
    Effect.gen(function* () {
      const markup = App.catalog("markup", {
        bold: { en: "Click <b>here</b>", pl: "Kliknij tutaj" },
        link: { en: "Less < more > less", pl: 'Zobacz <a href="/x">tutaj</a>' },
      });

      const failures = yield* failuresOf(CatalogContract.cases(markup));

      expect(Object.keys(failures)).toEqual([contract.html]);
      expect(failures[contract.html]).toContain("markup.bold (en): contains an HTML tag");
      expect(failures[contract.html]).toContain("markup.link (pl): contains an HTML tag");
      // A comparison is no tag.
      expect(failures[contract.html]).not.toContain("markup.link (en)");
      expect(failures[contract.html]).not.toContain("markup.bold (pl)");
      expect(
        yield* failuresOf(CatalogContract.cases(markup, { allowHtml: ["bold", "link"] })),
      ).toEqual({});
      expect(
        Object.keys(yield* failuresOf(CatalogContract.cases(markup, { allowHtml: ["bold"] }))),
      ).toEqual([contract.html]);
    }),
  );

  it.effect("fails the case of boundary values for a message that cannot be formatted", () =>
    Effect.gen(function* () {
      // Intl has no such unit, which shows only when a number is formatted.
      const speed = App.catalog("speed", {
        top: App.message(
          { params: { speed: Param.unit("furlong-per-fortnight") } },
          { en: ({ m, p }) => m`Top speed ${p.speed}`, pl: ({ m, p }) => m`Do ${p.speed}` },
        ),
      });

      const failures = yield* failuresOf(CatalogContract.cases(speed));

      expect(Object.keys(failures)).toContain(contract.boundaries);
      expect(failures[contract.boundaries]).toContain("speed.top (en)");
      expect(failures[contract.boundaries]).toContain("speed=0");
    }),
  );

  it.effect("fails the case of dates for a date without a time zone", () =>
    Effect.gen(function* () {
      const events = App.catalog("events", {
        starts: App.message(
          {
            params: {
              // @ts-expect-error -- the types ask for the zone that this test leaves out
              at: Param.date({ dateStyle: "long", timeStyle: "short" }),
            },
          },
          { en: ({ m, p }) => m`Starts ${p.at}`, pl: ({ m, p }) => m`Początek: ${p.at}` },
        ),
        ends: App.message(
          { params: { at: Param.date({ timeZone: "Europe/Warsaw", dateStyle: "long" }) } },
          { en: ({ m, p }) => m`Ends ${p.at}`, pl: ({ m, p }) => m`Koniec: ${p.at}` },
        ),
        local: App.message(
          { params: { at: Param.zonedDate({ dateStyle: "long", timeStyle: "short" }) } },
          { en: ({ m, p }) => m`Locally ${p.at}`, pl: ({ m, p }) => m`Lokalnie ${p.at}` },
        ),
      });

      const failures = yield* failuresOf(
        CatalogContract.cases(events, {
          sampleDates: [DateTime.makeUnsafe("2027-01-01T12:00:00Z")],
        }),
      );

      expect(Object.keys(failures)).toEqual([contract.dates]);
      expect(failures[contract.dates]).toContain(
        'events.starts (en): "at" has no explicit time zone',
      );
      expect(failures[contract.dates]).not.toContain("events.ends");
      expect(failures[contract.dates]).not.toContain("events.local");
    }),
  );

  // A message is validated as it is defined, so a catalog cannot be made with a wrong plural. These
  // are catalogs as another build of the plural data would have left them: the Polish message
  // with the English forms, and a match with a variant twice.
  const withPolish = (ast: ReadonlyArray<AstNode>) => {
    const meta = Catalog.metaOf(app);
    const total = { ...meta.entries.total, asts: { ...meta.entries.total.asts, pl: ast } };
    const entries = { ...meta.entries, total };

    return Object.assign({ ...entries }, { [Catalog.CatalogMeta]: { ...meta, entries } });
  };

  it.effect("fails the cases of plurals and of MessageFormat 2 for a plural without a form", () =>
    Effect.gen(function* () {
      const failures = yield* failuresOf(CatalogContract.cases(withPolish(app.total.asts.en)));

      expect(Object.keys(failures)).toEqual([contract.plurals, contract.roundTrip]);
      expect(failures[contract.plurals]).toContain(
        'app.total (pl): Missing cardinal plural categories for "pl" on "count": few, many.',
      );
      expect(failures[contract.roundTrip]).toContain(
        'app.total (pl): The cardinal plural of "$count" in "pl" has no few, many.',
      );
    }),
  );

  it.effect("fails the same cases for a match with one variant twice", () =>
    Effect.gen(function* () {
      const twice = [
        Node.Match({
          selectors: [{ param: "count", kind: "cardinal" }],
          cases: [
            { keys: ["one"], body: [Node.Param({ name: "price" })] },
            { keys: ["one"], body: [Node.Text({ value: "again" })] },
            { keys: ["*"], body: [Node.Param({ name: "count" })] },
          ],
        }),
      ];

      const failures = yield* failuresOf(CatalogContract.cases(withPolish(twice)));

      expect(Object.keys(failures)).toEqual([contract.plurals, contract.roundTrip]);
      expect(failures[contract.plurals]).toContain(
        "app.total (pl): Duplicate match case keys: (one).",
      );
      expect(failures[contract.roundTrip]).toContain(
        "app.total (pl): The same variant is given twice.",
      );
      // The same catalog with the variant once passes.
      expect(
        yield* failuresOf(
          CatalogContract.cases(
            withPolish([
              Node.Match({
                selectors: [{ param: "count", kind: "cardinal" }],
                cases: [
                  { keys: ["one"], body: [Node.Param({ name: "price" })] },
                  { keys: ["*"], body: [Node.Param({ name: "count" })] },
                ],
              }),
            ]),
          ),
        ),
      ).toEqual({});
    }),
  );

  it.effect("fails the secrets contract when a redacted message loses Redacted wrapping", () =>
    Effect.gen(function* () {
      const meta = Catalog.metaOf(app);
      const tamperedCode = { ...meta.entries.code, hasRedacted: false };
      const entries = { ...meta.entries, code: tamperedCode };

      const tampered = Object.assign(
        { ...entries },
        { [Catalog.CatalogMeta]: { ...meta, entries } },
      );

      const failures = yield* failuresOf(CatalogContract.cases(tampered));

      expect(Object.keys(failures)).toEqual([contract.secrets]);
      expect(failures[contract.secrets]).toContain("app.code (en): output is not Redacted");
    }),
  );

  it.effect(
    "catches self-closing HTML, custom exact matches, Romance many and conditional dates",
    () =>
      Effect.gen(function* () {
        class Three extends Catalog.Service<Three>()("three", {
          locales: ["en", "pl", "fr"],
          default: "en",
        }) {}

        const sneaky = Three.catalog("sneaky", {
          br: { en: "Line 1<br/>Line 2", pl: "Linia 1<br/>Linia 2", fr: "Ligne 1<br/>Ligne 2" },
          exact: Three.message(
            { params: { n: Param.integer() } },
            {
              en: ({ m, p }) =>
                m.plural(p.n, { "=42": "<b>Answer</b>", one: m`${p.n}`, other: m`${p.n}` }),
              pl: ({ m, p }) =>
                m.plural(p.n, {
                  one: m`${p.n}`,
                  few: m`${p.n}`,
                  many: m`${p.n}`,
                  other: m`${p.n}`,
                }),
              fr: ({ m, p }) =>
                m.plural(p.n, { one: m`${p.n}`, many: m`<b>${p.n}</b>`, other: m`${p.n}` }),
            },
          ),
          hiddenDate: Three.message(
            {
              params: {
                n: Param.integer(),
                // @ts-expect-error -- testing missing time zone behind a non-zero plural branch
                at: Param.date({ dateStyle: "long" }),
              },
            },
            {
              en: ({ m, p }) =>
                m.plural(p.n, { "=0": "None", one: m`On ${p.at}`, other: m`Next ${p.at}` }),
              pl: ({ m, p }) =>
                m.plural(p.n, {
                  "=0": "Brak",
                  one: m`${p.at}`,
                  few: m`${p.at}`,
                  many: m`${p.at}`,
                  other: m`${p.at}`,
                }),
              fr: ({ m, p }) =>
                m.plural(p.n, {
                  "=0": "Aucun",
                  one: m`${p.at}`,
                  many: m`${p.at}`,
                  other: m`${p.at}`,
                }),
            },
          ),
        });

        const failures = yield* failuresOf(CatalogContract.cases(sneaky));

        expect(failures[contract.html]).toContain("sneaky.br (en): contains an HTML tag");
        expect(failures[contract.html]).toContain("sneaky.exact (en): contains an HTML tag");
        expect(failures[contract.html]).toContain("sneaky.exact (fr): contains an HTML tag");
        expect(failures[contract.dates]).toContain(
          'sneaky.hiddenDate (en): "at" has no explicit time zone',
        );
      }),
  );

  it.effect("falls back cleanly when a message exceeds MAX_COMBINATIONS", () =>
    Effect.gen(function* () {
      const wide = App.catalog("wide", {
        summary: App.message(
          {
            params: {
              a: Param.integer(),
              b: Param.integer(),
              c: Param.integer(),
            },
          },
          {
            en: ({ m, p }) => m`${p.a} ${p.b} ${p.c}`,
            pl: ({ m, p }) => m`${p.a} ${p.b} ${p.c}`,
          },
        ),
      });

      expect(yield* failuresOf(CatalogContract.cases(wide))).toEqual({});
    }),
  );
});

describe("TestI18n.layer", () => {
  it.effect("provides the real translator and the current locale", () =>
    Effect.gen(function* () {
      expect(yield* App.text(app.total, { count: 3, price: 12.5 })).toBe("3 produkty za 12,50");
      expect(yield* Locale.CurrentLocale).toEqual({ locale: "pl", dir: "ltr" });
      expect((yield* App.translator).locale).toBe("pl");
    }).pipe(Effect.provide(TestI18n.layer(App, "pl"))),
  );
});

describe("TestI18n.keyEcho", () => {
  it.effect("renders a message as its catalog, its key and the names of its params", () =>
    Effect.gen(function* () {
      expect(yield* App.text(app.save)).toBe("[app.save]");
      expect(yield* App.text(app.greeting, { name: "Ola", url: "/" })).toBe(
        "[app.greeting name,url]",
      );
      expect(yield* App.text(app.total, { count: 3, price: 1 })).toBe("[app.total count,price]");
      expect(yield* Locale.CurrentLocale).toEqual({ locale: "pl", dir: "ltr" });
    }).pipe(Effect.provide(TestI18n.keyEcho(App, "pl"))),
  );

  it.effect("echoes rich and rendered messages without calling their handlers", () =>
    Effect.gen(function* () {
      const called: Array<string> = [];

      const link = (label: string): string => {
        called.push(label);

        return label;
      };

      expect(yield* App.rich(app.terms, { slots: { link } })).toEqual(["[app.terms]"]);
      expect((yield* App.translator).richFor<string>()(app.terms, { slots: { link } })).toEqual([
        "[app.terms]",
      ]);
      expect(yield* App.renderText(app.terms, { slots: { link } })).toBe("[app.terms]");
      expect(called).toEqual([]);
    }).pipe(Effect.provide(TestI18n.keyEcho(App, "en"))),
  );

  it.effect("echoes a message with a secret as Redacted, and without the secret", () =>
    Effect.gen(function* () {
      const params = { code: Redacted.make("493021"), name: "Ola" };
      const slots = { strong: (label: string) => label };

      const text = yield* App.renderText(app.code, { params, slots });
      const parts = yield* App.rich(app.code, { params, slots });
      const typedParts = (yield* App.translator).richFor<string>()(app.code, { params, slots });

      expect(Redacted.isRedacted(text)).toBe(true);
      expect(Redacted.value(text)).toBe("[app.code code,name]");
      expect(Redacted.isRedacted(parts)).toBe(true);
      expect(Redacted.value(parts)).toEqual(["[app.code code,name]"]);
      expect(Redacted.isRedacted(typedParts)).toBe(true);
      expect(Redacted.value(typedParts)).toEqual(["[app.code code,name]"]);
    }).pipe(Effect.provide(TestI18n.keyEcho(App, "en"))),
  );

  it.effect("still formats values as the locale does", () =>
    Effect.gen(function* () {
      const translator = yield* App.translator;

      expect(translator.format.number(1234.5)).toBe("1234,5");
      expect(translator.locale).toBe("pl");
    }).pipe(Effect.provide(TestI18n.keyEcho(App, "pl"))),
  );
});

describe("TestI18n.recording", () => {
  it.effect("renders as the real translator does and lists the calls in order", () =>
    Effect.gen(function* () {
      const recording = yield* TestI18n.recording(App, "pl");

      expect(yield* recording.calls).toEqual([]);

      const rendered = yield* Effect.gen(function* () {
        const link = (label: string) => `<a>${label}</a>`;

        return [
          yield* App.text(app.save),
          yield* App.renderText(app.terms, { slots: { link } }),
          yield* App.rich(app.terms, { slots: { link } }),
          (yield* App.translator).richFor<string>()(app.terms, { slots: { link } }),
          yield* App.text(app.total, { count: 5, price: 2 }),
        ];
      }).pipe(Effect.provide(recording.layer));

      expect(rendered).toEqual([
        "Zapisz",
        "Przeczytaj <a>regulamin</a>",
        ["Przeczytaj ", "<a>regulamin</a>"],
        ["Przeczytaj ", "<a>regulamin</a>"],
        "5 produktów za 2,00",
      ]);
      expect(yield* recording.calls).toEqual([
        { catalogId: "app", key: "save", locale: "pl", kind: "text" },
        { catalogId: "app", key: "terms", locale: "pl", kind: "renderText" },
        { catalogId: "app", key: "terms", locale: "pl", kind: "rich" },
        { catalogId: "app", key: "terms", locale: "pl", kind: "rich" },
        { catalogId: "app", key: "total", locale: "pl", kind: "text" },
      ]);
    }),
  );

  it.effect("keeps the calls of each recording apart", () =>
    Effect.gen(function* () {
      const polish = yield* TestI18n.recording(App, "pl");
      const english = yield* TestI18n.recording(App, "en");

      expect(yield* App.text(app.save).pipe(Effect.provide(polish.layer))).toBe("Zapisz");
      expect(yield* App.text(app.save).pipe(Effect.provide(english.layer))).toBe("Save");
      expect(yield* App.text(app.save).pipe(Effect.provide(english.layer))).toBe("Save");
      expect((yield* polish.calls).map((call) => call.locale)).toEqual(["pl"]);
      expect((yield* english.calls).map((call) => call.locale)).toEqual(["en", "en"]);
    }),
  );
});
