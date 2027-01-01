import type { Translator } from "../src/index.ts";

import { it } from "@effect/vitest";
import { Cause, Effect, Exit, Option, Predicate, Redacted, Schema } from "effect";
import { Component, MessageLog, Router } from "effect/ui";
import { BrowserRouter, Html, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { DirectionProvider } from "effect/ui/kit/DirectionProvider";
import { Locator, Scene, Story, TestHost } from "effect/ui/testing";
import { Window } from "happy-dom";
import { assert, describe, expect, test, vi } from "vitest";

import { I18nHead, I18nUi, LocalizedRoute, Render } from "../src/effect-ui/index.ts";
import { Catalog, I18nError, MessageFormat, Param, Slot } from "../src/index.ts";
import { CatalogContract, PseudoLocale } from "../src/testing/index.ts";

class App extends Catalog.Service<App>()("ui/App", {
  locales: ["en", "pl", "ar"],
  default: "en",
}) {}

const AppUi = I18nUi.make(App);

const routes = LocalizedRoute.union(
  App,
  {
    Home: LocalizedRoute.shared("/"),
    Privacy: LocalizedRoute.route({ en: "/privacy", pl: "/prywatnosc", ar: "/khususia" }),
    Missing: LocalizedRoute.catchAll(),
  },
  { prefix: "except-default" },
);

const origin = "https://shop.test";

const messages = App.catalog("page", {
  save: { en: "Save", pl: "Zapisz", ar: "حفظ" },
  welcome: App.message(
    {
      params: { name: Param.string() },
      slots: { icon: Slot.node, bold: Slot.wrap, link: Slot.text },
    },
    {
      en: ({ m, p, s }) => m`${s.icon} ${s.bold(m`Hello ${p.name}, ${s.link("read")}`)}`,
      pl: ({ m, p, s }) => m`${s.icon} ${s.bold(m`Cześć ${p.name}, ${s.link("czytaj")}`)}`,
      ar: ({ m, p, s }) => m`${s.icon} ${s.bold(m`مرحبا ${p.name}, ${s.link("اقرأ")}`)}`,
    },
  ),
  secret: App.message(
    { params: { code: Param.redacted() } },
    {
      en: ({ m, p }) => m`Code: ${p.code}`,
      pl: ({ m, p }) => m`Kod: ${p.code}`,
      ar: ({ m, p }) => m`رمز: ${p.code}`,
    },
  ),
});

const stateless = { model: Schema.Null, message: Schema.Never };
const idle = { init: () => null, update: () => null };
const select = (props: { readonly locale: (typeof App.locales)[number] }) => props.locale;

const Reader = Html.component({
  name: "Reader",
  ...stateless,
  reads: { t: AppUi.key, dir: { provider: DirectionProvider, optional: true } },
}).make({
  ...idle,
  view: (h) =>
    h.p.children(
      `${h.reads.t.locale}/${h.reads.dir?.direction ?? "absent"}/${h.reads.t.text(messages.save)}`,
    ),
});

const Shell = Html.component({
  name: "Shell",
  ...stateless,
  props: Schema.Struct({
    locale: AppUi.localeSchema,
    route: routes.schema,
    seo: Schema.optional(Schema.Boolean),
  }),
}).make({
  ...idle,
  head: ({ props }) =>
    I18nHead.route({
      ...props,
      routes,
      origin,
      ogLocales: { ar: "ar_SA" },
    }),
  view: (h) =>
    h.main.children(
      h.h1.children(h.props.route._tag),
      Reader(h, { key: "before" }),
      AppUi.region(h, { locale: "ar", view: () => Reader(h, {}) }),
      Reader(h, { key: "after" }),
    ),
});

const Page = Shell.pipe(Component.provide([...AppUi.provide(select)]));

const template = '<html><head></head><body><div id="app"><!--app-html--></div></body></html>';

type AppLocale = (typeof App.locales)[number];

const up = (label: string) => label.toUpperCase();

// A translator whose members are on its prototype: spreading it copies none of them, and a method
// called without it as receiver cannot read `#inner`.
class Delegating implements Translator.Translator<AppLocale> {
  readonly #inner: Translator.Translator<AppLocale>;

  constructor(inner: Translator.Translator<AppLocale>) {
    this.#inner = inner;
  }

  get locale() {
    return this.#inner.locale;
  }

  get dir() {
    return this.#inner.dir;
  }

  get format() {
    return this.#inner.format;
  }

  text<P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: Translator.TextMessage<AppLocale, P, S>,
    ...args: Translator.TextArgs<NoInfer<P>>
  ) {
    return this.#inner.text<P, S>(message, ...args);
  }

  rich<Out, P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: Catalog.MessageDef<AppLocale, P, S>,
    ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
  ) {
    return this.#inner.rich<Out, P, S>(message, ...args);
  }

  richFor<Out>() {
    return this.#inner.richFor<Out>();
  }

  renderText<P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: Catalog.MessageDef<AppLocale, P, S>,
    ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, string>
  ) {
    return this.#inner.renderText<P, S>(message, ...args);
  }
}

const openWindow = () =>
  Effect.acquireRelease(
    Effect.sync(() => new Window({ url: origin + "/" })),
    (browser) => Effect.promise(() => browser.happyDOM.close()),
  );

describe("request-local providers and document head", () => {
  it.effect(
    "keeps the language, route, direction and canonical URL isolated across concurrent requests",
    () =>
      Effect.gen(function* () {
        const requests = [
          ["pl", routes.Privacy(), "pl/ltr/Zapisz", "/pl/prywatnosc", "ltr", "pl_PL"],
          ["ar", routes.Home(), "ar/rtl/حفظ", "/ar", "rtl", "ar_SA"],
          ["en", routes.Privacy(), "en/ltr/Save", "/privacy", "ltr", "en_US"],
        ] as const;

        const renders = yield* Effect.forEach(
          [...requests, ...requests, ...requests],
          ([locale, route, reader, path, dir, og]) =>
            Effect.map(HtmlServer.renderToHtml(Page, { locale, route }), (rendered) => ({
              locale,
              route,
              reader,
              path,
              dir,
              og,
              rendered,
            })),
          { concurrency: 8 },
        );

        const browser = yield* openWindow();

        for (const { locale, route, reader, path, dir, og, rendered } of renders) {
          expect(rendered.failures).toEqual([]);

          const doc = new browser.DOMParser().parseFromString(
            HtmlServer.document(template, rendered),
            "text/html",
          );

          expect(doc.documentElement.lang).toBe(locale);
          expect(doc.documentElement.dir).toBe(dir);
          expect(doc.querySelector("h1")?.textContent).toBe(route._tag);
          expect(Array.from(doc.querySelectorAll("p"), (p) => p.textContent)).toEqual([
            reader,
            "ar/rtl/حفظ",
            reader,
          ]);
          expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
            origin + path,
          );
          expect(doc.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe(og);
        }
      }),
  );

  it.effect("writes every alternate including x-default and distinct Open Graph siblings", () =>
    Effect.gen(function* () {
      const rendered = yield* HtmlServer.renderToHtml(Page, {
        locale: "pl",
        route: routes.Privacy(),
      });

      expect(rendered.failures).toEqual([]);
      const browser = yield* openWindow();

      const { head } = new browser.DOMParser().parseFromString(
        HtmlServer.document(template, rendered),
        "text/html",
      );

      expect(
        Array.from(head.querySelectorAll('link[rel="alternate"]'), (link) => [
          link.getAttribute("hreflang"),
          link.getAttribute("href"),
        ]),
      ).toEqual([
        ["en", origin + "/privacy"],
        ["pl", origin + "/pl/prywatnosc"],
        ["ar", origin + "/ar/khususia"],
        ["x-default", origin + "/privacy"],
      ]);
      expect(
        Array.from(head.querySelectorAll('meta[property="og:locale:alternate"]'), (meta) =>
          meta.getAttribute("content"),
        ),
      ).toEqual(["en_US", "ar_SA"]);
    }),
  );

  it.effect("keeps language and direction but omits SEO for catch-alls and private pages", () =>
    Effect.gen(function* () {
      for (const props of [
        { route: routes.Missing({ params: { "*": "gone" } }) },
        { route: routes.Privacy(), seo: false },
      ]) {
        const rendered = yield* HtmlServer.renderToHtml(Page, { ...props, locale: "ar" });
        expect(rendered.failures).toEqual([]);
        expect(rendered.htmlAttributes).toContain('lang="ar"');
        expect(rendered.htmlAttributes).toContain('dir="rtl"');
        expect(rendered.head).toBe("");
      }
    }),
  );

  test("uses likely territories unless the locale is invalid", () => {
    expect(I18nHead.ogLocale("pl")).toBe("pl_PL");
    expect(I18nHead.ogLocale("en-GB")).toBe("en_GB");
    expect(I18nHead.ogLocale("bad_tag")).toBe("bad_tag");
  });

  it.effect("allows a translator host to leave direction to its parent", () =>
    Effect.gen(function* () {
      const only = Shell.pipe(Component.provide([...AppUi.provide(select, { direction: false })]));
      const rendered = yield* HtmlServer.renderToHtml(only, { locale: "pl", route: routes.Home() });
      expect(rendered.failures).toEqual([]);
      expect(rendered.html).toContain("pl/absent/Zapisz");
      expect(rendered.html).toContain("ar/rtl/حفظ");
    }),
  );
});

describe("translator views", () => {
  it.effect("renders nested wrap, text and callable node slots and keeps secrets redacted", () =>
    Effect.gen(function* () {
      const t = AppUi.translator("pl");

      const Rich = Html.component({ name: "Rich", ...stateless }).make({
        ...idle,
        head: () => I18nHead.document("pl"),
        view: (h) => {
          const parts = t.view(h, messages.save);
          const secret = t.view(h, messages.secret, { params: { code: Redacted.make("01234") } });
          expect(parts).toEqual(["Zapisz"]);
          expect(Redacted.isRedacted(secret)).toBe(true);
          expect(Redacted.value(secret).join("")).toBe("Kod: 01234");

          return h.p.children(
            t.view(h, messages.welcome, {
              params: { name: "A & B" },
              slots: {
                icon: h.span,
                bold: (children) => h.strong.children(children),
                link: (label) => h.a.attr("href", "/help").children(label),
              },
            }),
          );
        },
      });

      const rendered = yield* HtmlServer.renderToHtml(Rich, {}).pipe(Render.strict);
      expect(rendered.failures).toEqual([]);
      expect(rendered.htmlAttributes).toContain('lang="pl"');
      expect(rendered.htmlAttributes).toContain('dir="ltr"');
      const browser = yield* openWindow();

      const { body } = new browser.DOMParser().parseFromString(
        HtmlServer.document(template, rendered),
        "text/html",
      );

      expect(body.querySelector("p > span")).not.toBeNull();
      expect(body.querySelector("strong")?.textContent).toBe("Cześć A & B, czytaj");
      expect(body.querySelector('strong > a[href="/help"]')?.textContent).toBe("czytaj");
      expect(body.textContent).not.toContain("01234");
    }),
  );

  it.effect("uses a supplied translator or a pseudo-locale in a Scene", () =>
    Effect.gen(function* () {
      const Text = Html.component({ name: "Text", ...stateless, reads: { t: AppUi.key } }).make({
        ...idle,
        view: (h) => h.p.children(h.reads.t.view(h, messages.save)),
      });

      const scene = yield* Scene.make(Text, {});
      const pl = AppUi.translator("pl");
      expect(I18nUi.fromTranslator(pl)).toBe(pl);
      expect(Locator.textOf(scene.shared(AppUi.key, pl).root)).toBe("Zapisz");
      const pseudo = I18nUi.fromTranslator(PseudoLocale.pseudoTranslator(App.forLocale("en")));
      expect(Locator.textOf(scene.shared(AppUi.key, pseudo).root)).toBe("Šàvé~~");
    }),
  );

  test("encodes just the locale and restores the memoized translator when replayed", () => {
    const codec = Schema.toCodecJson(AppUi.translatorSchema);
    const pl = AppUi.translator("pl");
    const json = JSON.stringify(Schema.encodeSync(codec)(pl));
    expect(json).toBe('"pl"');
    expect(Schema.decodeUnknownSync(codec)(JSON.parse(json))).toBe(pl);
    expect(() => Schema.decodeSync(codec)("de")).toThrow();
  });

  test("refuses to encode a translator the binding did not make", () => {
    const encode = Schema.encodeSync(Schema.toCodecJson(AppUi.translatorSchema));
    // Decoding `"pl"` gives the binding's own translator, which is neither of these.
    expect(() => encode(I18nUi.make(App, { name: "other" }).translator("pl"))).toThrow();
    expect(() => encode(I18nUi.fromTranslator(App.forLocale("pl")))).toThrow();
    expect(encode(AppUi.translator("pl"))).toBe("pl");
  });

  test("wraps a translator whose members are getters and prototype methods", () => {
    const wrapped = I18nUi.fromTranslator(new Delegating(App.forLocale("ar")));
    expect(wrapped.locale).toBe("ar");
    expect(wrapped.dir).toBe("rtl");
    expect(wrapped.format.number(0.5)).toBe(App.forLocale("ar").format.number(0.5));
    expect(wrapped.text(messages.save)).toBe("حفظ");
    expect(wrapped.rich(messages.save)).toEqual(["حفظ"]);
    expect(wrapped.richFor<string>()(messages.save)).toEqual(["حفظ"]);

    const slots = { icon: "*", bold: (parts: ReadonlyArray<string>) => parts.join(""), link: up };
    expect(wrapped.renderText(messages.welcome, { params: { name: "Ada" }, slots })).toBe(
      "* مرحبا Ada, اقرأ",
    );
  });
});

const Label = Html.component({
  name: "Label",
  model: Schema.String,
  message: Schema.Literal("translate"),
  reads: { t: AppUi.key },
}).make({
  init: () => "",
  update: ($) => $.reads.t.text(messages.save),
  view: (h, label) => h.p.children(label),
});

const pseudo = I18nUi.fromTranslator(PseudoLocale.pseudoTranslator(App.forLocale("en")));

// A provider of the binding's key which shares a translator the binding did not make.
const Pseudo = Component.define({
  name: AppUi.name,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: { key: AppUi.key, value: () => pseudo, schema: AppUi.translatorSchema },
}).make({ init: () => ({}), update: ($) => $.model });

describe("a logged session of a reader", () => {
  const encoded = (log: ReadonlyArray<MessageLog.Entry>) => {
    const warnings: Array<string> = [];
    const encoder = MessageLog.makeEncoder({ onWarning: (warning) => warnings.push(warning) });

    return { frames: log.map((entry) => encoder.encode(entry)), warnings };
  };

  it.effect("replays with the binding's translator and reaches the same Model", () =>
    Effect.gen(function* () {
      const root = yield* TestHost.mount(
        Label.pipe(Component.provide([...AppUi.provide(() => "pl")])),
        {},
      );

      root.send("translate");
      yield* TestHost.settle;
      expect(root.model()).toBe("Zapisz");
      const { frames, warnings } = encoded(root.log());
      expect(warnings).toEqual([]);
      const replay = Story.fromLog(Label, frames);
      expect(replay.replayed).toBe(1);
      expect(replay.divergence).toBeUndefined();
      expect(replay.model).toBe("Zapisz");
    }).pipe(Effect.provide(TestHost.layer())),
  );

  it.effect("refuses to log a pseudo-translator as its locale", () =>
    Effect.gen(function* () {
      const root = yield* TestHost.mount(
        Label.pipe(Component.provide([{ provider: Pseudo, props: () => ({}) }])),
        {},
      );

      root.send("translate");
      yield* TestHost.settle;
      expect(root.model()).toBe("Šàvé~~");
      const { frames, warnings } = encoded(root.log());
      expect(warnings).toEqual([expect.stringContaining(`${AppUi.name}.shares failed to encode`)]);
      // The frame holds a placeholder, so the replay stops instead of running with plain `en`.
      expect(() => Story.fromLog(Label, frames)).toThrow();
    }).pipe(Effect.provide(TestHost.layer())),
  );
});

describe("hydrated navigation", () => {
  it.effect(
    "adopts server nodes, follows local links and leaves both kinds of locale switch to the browser",
    () =>
      Effect.gen(function* () {
        const en = routes.forLocale("en");

        const Navigation = Html.component({
          name: "Navigation",
          props: Schema.Struct({ route: en }),
          model: en,
          message: en,
          reads: { t: AppUi.key },
        })
          .make({
            init: ($) => $.props.route,
            update: (_, route) => route,
            subscriptions: ({ model }) => [Router.subscription(en, model, (route) => route)],
            head: ({ model }) => I18nHead.route({ locale: "en", route: model, routes, origin }),
            view: (h, route) =>
              h.main.children(
                h.h1.children(route._tag, " ", h.reads.t.view(h, messages.save)),
                h.a.attr("id", "local").attr("href", en.Privacy.href()).children("Privacy"),
                h.a
                  .attr("id", "switch")
                  .attrs(AppUi.switchAttrs(routes, "pl", routes.Privacy()))
                  .children("Polski"),
                h.a
                  .attr("id", "external")
                  .attr("rel", "external")
                  .attr("href", en.Privacy.href())
                  .children("Reload"),
                h.a.attr("id", "plain").attr("href", "/pl/prywatnosc").children("Prywatność"),
              ),
          })
          .pipe(Component.provide([...AppUi.provide(() => "en")]));

        const rendered = yield* HtmlServer.renderToHtml(Navigation, Router.props(en)).pipe(
          Effect.provide(Router.static({ routes: en, url: "/" })),
        );

        expect(rendered.failures).toEqual([]);
        const browser = yield* openWindow();
        // SAFETY: happy-dom supplies the window, DOM nodes and event constructors used by the host.
        const host: globalThis.Window = browser as Window & globalThis.Window;
        const doc = host.document;
        const window = doc.defaultView;
        assert(window);

        const parsed = new window.DOMParser().parseFromString(
          HtmlServer.document(template, rendered),
          "text/html",
        );

        doc.replaceChildren(doc.importNode(parsed.documentElement, true));
        const container = doc.getElementById("app");
        const heading = doc.querySelector("h1");
        const state = doc.getElementById("state");
        assert(container && heading && state);
        expect(heading.textContent).toBe("Home Save");

        const snapshot = yield* Schema.decodeEffect(
          Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
        )(state.textContent);

        const layer = BrowserRouter.layer({
          routes: en,
          window,
          scroll: false,
          announce: false,
          focus: false,
        });

        yield* Effect.gen(function* () {
          const root = yield* HtmlHydrate.hydrateEffect(
            Navigation,
            Router.props(en),
            container,
            snapshot,
          );

          yield* root.adopted;
          expect(doc.querySelector("h1")).toBe(heading);

          // Observe the router's decision before cancelling happy-dom's native navigation.
          const click = (id: string) => {
            const anchor = doc.getElementById(id);
            assert(anchor);
            let intercepted: boolean | undefined;
            doc.addEventListener(
              "click",
              (event) => {
                intercepted = event.defaultPrevented;
                event.preventDefault();
              },
              { once: true },
            );
            anchor.dispatchEvent(
              new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
            );

            return intercepted;
          };

          expect(doc.getElementById("switch")?.getAttribute("rel")).toBe("external");
          expect(doc.getElementById("switch")?.getAttribute("href")).toBe("/pl/prywatnosc");
          expect(doc.getElementById("switch")?.getAttribute("hreflang")).toBe("pl");
          expect(doc.getElementById("switch")?.getAttribute("lang")).toBe("pl");
          expect(click("switch")).toBe(false);
          expect(click("plain")).toBe(false);
          expect(click("external")).toBe(false);
          expect(window.location.pathname).toBe("/");
          expect(click("local")).toBe(true);
          yield* Effect.yieldNow;
          expect(window.location.pathname).toBe("/privacy");
          expect(doc.querySelector("h1")?.textContent).toBe("Privacy Save");
        }).pipe(Effect.scoped, Effect.provide(layer));
      }),
  );
});

// The build plugin injects sentinels after type checking the author's catalog.
const partial = App.catalog("partial", {
  title: App.message(
    {},
    {
      // @ts-expect-error -- only a transformed module can supply the pruned sentinel
      en: Catalog.pruned,
      pl: "Tytuł",
      ar: "عنوان",
    },
  ),
});

describe("pruned translations", () => {
  test("keeps the active locale usable but refuses to render or export the missing text", () => {
    expect(Catalog.isPruned(Catalog.pruned)).toBe(true);
    expect(Catalog.isPruned("Tytuł")).toBe(false);
    expect(App.forLocale("pl").text(partial.title)).toBe("Tytuł");
    expect(() => App.forLocale("en").text(partial.title)).toThrow(I18nError.FormattingError);
    expect(MessageFormat.exportCatalog(partial, { locale: "pl" })).toContain("Tytuł");
    expect(() => MessageFormat.exportCatalog(partial, { locale: "en" })).toThrow(
      I18nError.MessageFormatError,
    );
  });

  test("refuses to fingerprint or serialize the missing text", () => {
    expect(Catalog.fingerprint(partial, "pl")).toMatch(/^[0-9a-f]{64}$/);
    expect(() => Catalog.fingerprint(partial, "en")).toThrow(
      new I18nError.FormattingError({
        locale: "en",
        reason: 'Cannot fingerprint pruned locale "en".',
      }),
    );
    expect(MessageFormat.serializeMessage(partial.title.asts.pl)).toBe("Tytuł");
    expect(() => MessageFormat.serializeMessage(partial.title.asts.en)).toThrow(
      new I18nError.MessageFormatError({ reason: "Cannot serialize a pruned translation." }),
    );
  });

  test("takes a brand for pruned or wrapped only when its value is true", () => {
    expect(Catalog.isPruned({ ...Catalog.pruned })).toBe(true);
    expect(Catalog.isPruned({ ...Catalog.pruned, [Catalog.PrunedBrand]: false })).toBe(false);
    expect(I18nUi.isUiTranslator(AppUi.translator("pl"))).toBe(true);
    expect(I18nUi.isUiTranslator({ [I18nUi.UiTranslatorBrand]: false })).toBe(false);

    // The registered key of a pruned AST, with the value of one that is not pruned.
    const nodes = Object.defineProperty(
      [...messages.save.asts.en],
      Symbol.for("@kutur-kit/i18n/PrunedAst/1"),
      { value: false },
    );

    const marked = App.catalog("marked", {
      save: { ...messages.save, asts: { ...messages.save.asts, en: nodes } },
    });

    expect(App.forLocale("en").text(marked.save)).toBe("Save");
  });

  it.effect("identifies the missing translation in the catalog contract", () =>
    Effect.gen(function* () {
      const check = CatalogContract.cases(partial).find(
        ({ name }) => name === "no translation is pruned from the catalog",
      );

      assert(check);
      const result = yield* Effect.exit(check.run);
      assert(Exit.isFailure(result));
      expect(Cause.pretty(result.cause)).toContain("partial.title (en): translation was pruned");
    }),
  );

  it.effect("fails a pruned lazy import with the requested locale", () =>
    Effect.gen(function* () {
      const modules = App.localizedModule({
        // @ts-expect-error -- the plugin replaces a loader only after type checking
        en: Catalog.pruned,
        pl: () => Promise.resolve("Tytuł"),
        ar: () => Promise.resolve("عنوان"),
      });

      expect(yield* modules.load("pl")).toBe("Tytuł");
      const error = Option.getOrThrow(Exit.findErrorOption(yield* Effect.exit(modules.load("en"))));
      expect(error).toBeInstanceOf(I18nError.LocalizedModuleError);
      expect(error.locale).toBe("en");
      expect(error.reason).toContain("pruned");
    }),
  );
});

const Broken = Html.component({
  name: "Broken",
  ...stateless,
  props: Schema.Struct({ format: Schema.Boolean }),
}).make({
  ...idle,
  view: (h) => {
    if (!h.props.format) throw new Error("unrelated view failure");

    return h.p.children(AppUi.translator("en").view(h, partial.title));
  },
});

describe("formatting failures", () => {
  it.effect("promotes a formatting failure to the strict render's error channel", () =>
    Effect.gen(function* () {
      const render = HtmlServer.renderToHtml(Broken, { format: true });
      const rendered = yield* render;
      const errors = Render.formattingErrors(rendered);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toBeInstanceOf(I18nError.FormattingError);
      const exit = yield* Effect.exit(Render.strict(render));
      const error = Option.getOrThrow(Exit.findErrorOption(exit));
      expect(error).toBeInstanceOf(I18nError.FormattingError);
      expect(error.locale).toBe("en");
      expect(error.reason).toContain("pruned");
    }),
  );

  it.effect(
    "preserves unrelated view failures and reports only formatting errors with their paths",
    () =>
      Effect.gen(function* () {
        const report = vi.fn<Render.OnFormattingError>();
        const layer = Render.layer(report);

        const unrelated = yield* HtmlServer.renderToHtml(Broken, { format: false }).pipe(
          Render.strict,
          Effect.provide(layer),
        );

        expect(unrelated.failures).toHaveLength(1);
        expect(Render.formattingErrors(unrelated)).toEqual([]);
        expect(report).not.toHaveBeenCalled();

        const rendered = yield* HtmlServer.renderToHtml(Broken, { format: true }).pipe(
          Effect.provide(layer),
        );

        expect(report).toHaveBeenCalledExactlyOnceWith(
          Render.formattingErrors(rendered)[0],
          "/Broken",
        );
      }),
  );

  it.effect("throws the original error outside the renderer by default", () =>
    Effect.gen(function* () {
      const memory = MessageLog.makeMemory({ size: 20 });

      const rendered = yield* HtmlServer.renderToHtml(Broken, { format: true }).pipe(
        Effect.provideService(MessageLog.MessageLog, memory),
      );

      const failure = memory.entries().find((entry) => Predicate.isTagged(entry, "Failed"));
      assert(failure);
      const log = yield* Effect.service(MessageLog.MessageLog).pipe(Effect.provide(Render.layer()));
      // Intercept only this synchronous handoff so Vitest never receives an uncaught exception.
      const scheduled = vi.spyOn(globalThis, "queueMicrotask").mockImplementation(() => {});

      try {
        log.record(failure);
        expect(scheduled).toHaveBeenCalledTimes(1);
        const task = scheduled.mock.calls[0]?.[0];
        assert(task);
        const [error] = Render.formattingErrors(rendered);
        assert(error);
        expect(task).toThrow(error);
      } finally {
        scheduled.mockRestore();
      }
    }),
  );
});
