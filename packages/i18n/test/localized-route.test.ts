import { it } from "@effect/vitest";
import { Effect, Exit, Layer, Option, Predicate, Schema, Scope } from "effect";
import * as BrowserRouter from "effect/ui/html/BrowserRouter";
import * as HtmlHead from "effect/ui/html/HtmlHead";
import { Window } from "happy-dom";
import { assert, describe, expect, test } from "vitest";

import { I18nHead, LocalizedRoute as Route } from "../src/effect-ui/index.ts";
import { Catalog } from "../src/index.ts";

class App extends Catalog.Service<App>()("routes/App", {
  locales: ["en", "pl", "en-GB"],
  default: "en",
  inherits: { "en-GB": "en" },
}) {}

const pages = {
  Home: Route.shared("/"),
  Privacy: Route.route({ en: "/privacy", pl: "/prywatnosc" }),
  Account: Route.route({ en: "/account", pl: "/konto" }),
  Thing: Route.route(
    { en: "/creators/:ownerSlug/things/:slug", pl: "/tworcy/:ownerSlug/rzeczy/:slug" },
    {
      params: { ownerSlug: Schema.String, slug: Schema.String },
      search: { page: Schema.Finite.pipe(Schema.withDecodingDefaultKey(Effect.succeed(1))) },
    },
  ),
  Missing: Route.catchAll(),
};

const always = Route.union(App, pages, { prefix: "always", slugRedirect: true });
const except = Route.union(App, pages, { prefix: "except-default" });

const redirected = (result: ReturnType<typeof always.resolve>) => {
  assert(Predicate.isTagged(result, "Redirect"), `Expected a redirect, got ${result._tag}`);

  return result;
};

describe("localized URLs", () => {
  test("decodes the two slugs independently and switches language without losing the page", () => {
    const routes = Route.union(App, pages, { base: "/app/", prefix: "except-default" });
    const params = { ownerSlug: "zoë", slug: "a b" };
    const thing = routes.Thing({ params, search: { page: 2 } });
    const url = "/app/pl/tworcy/zo%C3%AB/rzeczy/a%20b?page=2";
    const resolved = routes.resolve(url + "#reviews");
    expect(resolved._tag).toBe("Matched");
    expect(resolved).toMatchObject({
      route: thing,
      locale: "pl",
      notFound: false,
    });
    expect(routes.Thing.href("pl", { params, search: { page: 2 } })).toBe(url);
    expect(routes.switchHref("en", thing)).toBe("/app/creators/zo%C3%AB/things/a%20b?page=2");
    expect(routes.resolve("/app/creators/zo%C3%AB/things/a%20b")).toMatchObject({
      notFound: false,
      locale: "en",
      route: { params, search: { page: 1 } },
    });
    expect(routes.resolve("/application/pl/konto")._tag).toBe("NotFound");
    expect(routes.resolve("/app/pl/konto")).toMatchObject({
      notFound: false,
      route: routes.Account(),
    });
  });

  test("repairs only invalid search fields and keeps repeated tracking parameters byte for byte", () => {
    const path = "/pl/tworcy/ada/rzeczy/kot";
    expect(
      redirected(always.resolve(path + "?utm_source=a+b&page=oops&utm_source=c%20d#top")),
    ).toMatchObject({
      locale: "pl",
      status: 302,
      varyAcceptLanguage: false,
      invalid: ["page"],
      location: path + "?utm_source=a+b&utm_source=c%20d",
      route: always.Thing({ params: { ownerSlug: "ada", slug: "kot" } }),
    });
  });

  test.each([
    ["/PL/prywatnosc", "/pl/prywatnosc"],
    ["/en", "/"],
    ["/en/privacy", "/privacy"],
    ["/pl//konto///#top", "/pl/konto"],
    ["/privacy/", "/privacy"],
    ["/pl/privacy?utm_source=x", "/pl/prywatnosc?utm_source=x"],
    ["/en/konto", "/account"],
    ["/prywatnosc", "/pl/prywatnosc"],
  ])("canonicalizes %s in one permanent redirect", (url, location) => {
    expect(redirected(except.resolve(url))).toMatchObject({
      status: 301,
      location,
      varyAcceptLanguage: false,
    });
    expect(except.resolve(location)).toMatchObject({ notFound: false });
  });

  test("keeps an explicit locale on a translated slug unless redirects are off", () => {
    expect(redirected(always.resolve("/pl/account"))).toMatchObject({
      status: 301,
      location: "/pl/konto",
      locale: "pl",
    });
    const strict = Route.union(App, pages, { slugRedirect: false, prefix: "except-default" });

    for (const [url, slug] of [
      ["/pl/account", "account"],
      ["/prywatnosc", "prywatnosc"],
    ] as const) {
      expect(strict.resolve(url)).toMatchObject({
        notFound: true,
        route: strict.Missing({ params: { "*": slug } }),
      });
    }

    const withoutFallback = Route.union(App, { Privacy: pages.Privacy }, { slugRedirect: false });
    expect(withoutFallback.resolve("/pl/privacy")._tag).toBe("NotFound");
  });

  test("varies only negotiated redirects and never redirects an unknown path", () => {
    const acceptLanguage = "pl-PL, en;q=0.3";
    expect(redirected(always.resolve("/", { acceptLanguage }))).toMatchObject({
      status: 302,
      location: "/pl",
      varyAcceptLanguage: true,
    });
    expect(
      redirected(always.resolve("/privacy", { acceptLanguage: "en", preferredLocale: "pl" })),
    ).toMatchObject({ status: 302, location: "/pl/prywatnosc", varyAcceptLanguage: false });
    expect(redirected(always.resolve("/prywatnosc"))).toMatchObject({
      status: 302,
      location: "/pl/prywatnosc",
      varyAcceptLanguage: true,
    });
    expect(always.resolve("/nope", { acceptLanguage })).toMatchObject({
      locale: "pl",
      notFound: true,
      route: always.Missing({ params: { "*": "nope" } }),
    });
    expect(Route.union(App, { Home: pages.Home }).resolve("/nope")._tag).toBe("NotFound");
  });

  test("checks the destination search schema before making a registered redirect permanent", () => {
    const routes = Route.union(App, pages, {
      base: "/app",
      redirects: [
        Route.redirect({ en: "/old/:slug", pl: "/stare/:slug" }, ({ slug }) =>
          always.Thing({ params: { ownerSlug: "ada", slug } }),
        ),
      ],
    });

    const location = "/app/pl/tworcy/ada/rzeczy/kot?utm_source=x";
    expect(redirected(routes.resolve("/app/pl/stare/kot?utm_source=x"))).toMatchObject({
      status: 301,
      location,
      invalid: [],
    });
    expect(redirected(routes.resolve("/app/pl/stare/kot?page=bad&utm_source=x"))).toMatchObject({
      status: 302,
      location,
      invalid: ["page"],
    });
  });

  test("keeps foreign locale segments out of the default router, including its catch-all subset", () => {
    const en = except.forLocale("en");

    for (const router of [en, en.subset(["Missing"])]) {
      for (const url of ["/pl", "/pl/prywatnosc", "/PL/konto", "/en", "/EN/privacy"]) {
        expect(router.parse(url)).toEqual(Option.none());
        expect(router.resolve(url)).toEqual(Option.none());
      }

      expect(Option.getOrThrow(router.resolve("/planets")).route.params).toEqual({
        "*": "planets",
      });
    }
  });

  test("inherits translated paths and selects a fallback for missing pages only on request", () => {
    expect(always.prerenderPaths([always.Home(), always.Privacy()])).toEqual([
      "/en",
      "/en/privacy",
      "/pl",
      "/pl/prywatnosc",
      "/en-gb",
      "/en-gb/privacy",
    ]);
    const missing = always.Missing({ params: { "*": "old/deep" } });
    expect(always.switchHref("pl", missing)).toBe("/pl/old/deep");
    expect(always.switchHref("pl", missing, { onNotFound: always.Home() })).toBe("/pl");
  });

  test("builds absolute links with optional search and a configurable x-default", () => {
    const routes = Route.union(App, pages, { base: "/app" });
    const options = { origin: "https://shop.test/" };
    const page = routes.Thing({ params: { ownerSlug: "ada", slug: "cat" }, search: { page: 3 } });
    const href = "https://shop.test/app/pl/tworcy/ada/rzeczy/cat";
    expect(routes.canonical("pl", page, options)).toBe(href);
    expect(routes.canonical("pl", page, { ...options, includeSearch: true })).toBe(
      href + "?page=3",
    );
    const privacy = routes.Privacy();

    const links = [
      { hreflang: "en", href: "https://shop.test/app/en/privacy" },
      { hreflang: "pl", href: "https://shop.test/app/pl/prywatnosc" },
      { hreflang: "en-GB", href: "https://shop.test/app/en-gb/privacy" },
    ];

    expect(routes.alternates(privacy, options)).toEqual([
      ...links,
      { hreflang: "x-default", href: "https://shop.test/app/en/privacy" },
    ]);
    expect(routes.alternates(privacy, { ...options, xDefault: "root" })).toEqual([
      ...links,
      { hreflang: "x-default", href: "https://shop.test/app" },
    ]);
    expect(routes.alternates(privacy, { ...options, xDefault: false })).toEqual(links);
  });

  test("validates dynamic tags and translated redirect templates at runtime", () => {
    const tag: string = "canonical";
    expect(() => Route.union(App, { [tag]: pages.Home })).toThrow(/reserved/);

    const legacy = (pl: string) =>
      Route.union(App, pages, {
        redirects: [Route.redirect({ en: "/old/:slug/*", pl }, () => always.Home())],
      });

    expect(() => legacy("/stare/:id/*")).toThrow(/Path params disagree/);
    expect(() => legacy("/stare/:slug")).toThrow(/Inconsistent wildcard/);
  });

  test("refuses a default path shadowed by a foreign locale prefix", () => {
    expect(() =>
      Route.union(App, { Shop: Route.shared("/PL/shop") }, { prefix: "except-default" }),
    ).toThrow(/conflicts with a locale prefix/);
  });
});

describe("BrowserRouter bases", () => {
  for (const [mode, mounted] of [
    [undefined, "/pl/konto"],
    ["/app", "/app/pl/konto"],
    ["/pl", "/pl/konto"],
    ["#", "#/konto"],
  ] as const) {
    it.effect(`preserves the Polish base across a ${mode ?? "default"} mount`, () =>
      Effect.gen(function* () {
        const localized = Route.union(App, pages);
        const routes = localized.forLocale("pl");

        const browser = yield* Effect.acquireRelease(
          Effect.sync(() => new Window({ url: "https://shop.test" + mounted })),
          (instance) => Effect.promise(() => instance.happyDOM.close()),
        );

        // SAFETY: happy-dom implements the browser APIs used by BrowserRouter with its own DOM types.
        const options = { window: browser as Window & globalThis.Window, routes };

        const layer =
          mode === "#"
            ? BrowserRouter.layerHash(options)
            : BrowserRouter.layer({ ...options, base: mode });

        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Layer.build(layer);
            expect(routes.Account.href()).toBe(mounted);
            expect(routes.parse(mounted)).toEqual(Option.some(routes.Account()));
            const account = localized.Account();
            expect(localized.Account.href("pl")).toBe("/pl/konto");
            expect(localized.print("pl", account)).toBe("/pl/konto");
            expect(localized.switchHref("pl", account)).toBe("/pl/konto");
            expect(localized.prerenderPaths([account])).toContain("/pl/konto");
            expect(localized.resolve("/pl/account")).toMatchObject({ location: "/pl/konto" });
            const origin = "https://shop.test";
            expect(localized.alternates(account, { origin })).toContainEqual({
              hreflang: "pl",
              href: origin + "/pl/konto",
            });
          }),
        );
        expect(routes.Account.href()).toBe("/pl/konto");
      }),
    );
  }
});

it.effect("releases overlapping parent and subset mounts in either order", () =>
  Effect.gen(function* () {
    const parent = Route.union(App, pages).forLocale("pl");
    const subset = parent.subset(["Account"]);

    const mount = (routes: typeof parent | typeof subset, base: string) =>
      Effect.gen(function* () {
        const scope = yield* Scope.fork(yield* Effect.scope);

        const browser = yield* Effect.acquireRelease(
          Effect.sync(() => new Window({ url: "https://shop.test" + base + "/pl/konto" })),
          (instance) => Effect.promise(() => instance.happyDOM.close()),
        );

        // SAFETY: happy-dom implements the browser APIs used by BrowserRouter with its own DOM types.
        const window = browser as Window & globalThis.Window;
        yield* Layer.buildWithScope(BrowserRouter.layer({ routes, base, window }), scope);

        return scope;
      });

    const first = yield* mount(parent, "/a");
    expect(subset.base()).toBe("/pl");
    expect(subset.Account.href()).toBe("/a/pl/konto");
    expect(subset.parse("/a/pl/konto")).toEqual(Option.some(parent.Account()));
    const second = yield* mount(subset, "/b");
    expect(parent.Account.href()).toBe("/a/pl/konto");
    yield* Scope.close(first, Exit.void);
    expect(subset.base()).toBe("/b/pl");
    expect(subset.Account.href()).toBe("/b/pl/konto");
    yield* Scope.close(second, Exit.void);
    expect(subset.Account.href()).toBe("/pl/konto");
    expect(parent.Account.href()).toBe("/pl/konto");

    const remount = yield* mount(parent, "/a");
    const defaults = yield* mount(subset, "");
    expect(subset.Account.href()).toBe("/pl/konto");
    yield* Scope.close(defaults, Exit.void);
    expect(subset.Account.href()).toBe("/a/pl/konto");
    yield* Scope.close(remount, Exit.void);
  }),
);

test("normalizes configured and mounted bases before appending the locale", () => {
  const routes = Route.union(App, pages, { base: "app/" });
  expect(routes.base).toBe("/app");
  expect(routes.resolve("/app/pl/konto")).toMatchObject({ route: routes.Account() });
  const pl = routes.forLocale("pl");
  pl.setBase("/shop/pl/");
  expect(pl.Account.href()).toBe("/shop/pl/konto");
  pl.setBase("");
  expect(pl.Account.href()).toBe("/app/pl/konto");
});

const userInput = Schema.TaggedStruct("User", { params: Schema.Struct({ id: Schema.String }) });

describe("unprefixed routes", () => {
  const User = Route.shared("/:id", { params: { id: Schema.String } });
  const options = { base: "/app", prefix: "except-default" } as const;

  test("reserves the default locale itself in static templates", () => {
    expect(() => Route.union(App, { Shop: Route.shared("/EN/shop") }, options)).toThrow(
      /locale prefix/,
    );
  });

  test.each(["pl", "EN", "en-gb"])("refuses to print %s as the first segment", (id) => {
    const routes = Route.union(App, { User }, options);
    const input = { params: { id } };
    expect(() => routes.print("en", routes.User(input))).toThrow(/locale prefix/);
    expect(() => routes.User.href("en", input)).toThrow(/locale prefix/);
    expect(() => routes.forLocale("en").User.href(input)).toThrow(/locale prefix/);
    expect(routes.resolve("/app/en/" + id)._tag).toBe("NotFound");
    expect(routes.User.href("pl", input)).toBe("/app/pl/" + id);
  });

  test("falls back when the canonical destination would select another route", () => {
    const routes = Route.union(
      App,
      { User, Home: pages.Home, Missing: pages.Missing },
      {
        ...options,
        redirects: [Route.redirect("/legacy", () => userInput.make({ params: { id: "pl" } }))],
      },
    );

    expect(routes.resolve("/app/legacy")).toMatchObject({
      locale: "en",
      notFound: true,
      route: routes.Missing({ params: { "*": "legacy" } }),
    });
  });
});

describe("registered redirects", () => {
  const User = Route.shared("/:id", { params: { id: Schema.String } });

  const toUser = (from: string, id: string) =>
    Route.redirect(from, () => userInput.make({ params: { id } }));

  test("rejects self-loops, cycles and destinations shadowed by a static route", () => {
    const routes = Route.union(
      App,
      { User, Account: pages.Account },
      {
        redirects: [
          toUser("/loop", "loop"),
          toUser("/a", "b"),
          toUser("/b", "a"),
          toUser("/old", "account"),
        ],
      },
    );

    for (const url of ["/en/loop", "/en/a", "/en/old"]) {
      expect(routes.resolve(url)._tag).toBe("NotFound");
    }
  });

  test("follows a finite redirect chain and falls back on the original slug for cycles", () => {
    const routes = Route.union(
      App,
      { User, Missing: pages.Missing },
      {
        redirects: [toUser("/a", "b"), toUser("/b", "c"), toUser("/loop", "loop")],
      },
    );

    expect(routes.resolve("/pl/a?ref=a+b")).toMatchObject({
      location: "/pl/c?ref=a+b",
      route: routes.User({ params: { id: "c" } }),
    });
    expect(routes.resolve("/pl/loop")).toMatchObject({
      notFound: true,
      route: routes.Missing({ params: { "*": "loop" } }),
    });
  });

  test("validates redirect inputs at the type and runtime boundaries", () => {
    const missingId = Schema.TaggedStruct("User", {});
    const numericId = Schema.TaggedStruct("User", { params: Schema.Struct({ id: Schema.Finite }) });

    const routes = Route.union(
      App,
      { User },
      {
        redirects: [
          // @ts-expect-error -- only User is registered
          Route.redirect("/unknown", () => always.Missing({ params: { "*": "unknown" } })),
          // @ts-expect-error -- a User needs params.id
          Route.redirect("/absent", () => missingId.make({})),
          // @ts-expect-error -- params.id must be a string
          Route.redirect("/wrong", () => numericId.make({ params: { id: 1 } })),
        ],
      },
    );

    for (const url of ["/en/unknown", "/en/absent", "/en/wrong"]) {
      expect(routes.resolve(url)._tag).toBe("NotFound");
    }
  });

  test("does not translate an invalid registered target into a different page", () => {
    const routes = Route.union(
      App,
      {
        Account: Route.route({ en: "/account", pl: "/old" }),
        Missing: pages.Missing,
      },
      {
        redirects: [
          // @ts-expect-error -- unknown callbacks from JavaScript cannot select an unrelated page
          Route.redirect({ en: "/old", pl: "/stare" }, () =>
            userInput.make({ params: { id: "x" } }),
          ),
        ],
      },
    );

    expect(routes.resolve("/en/old")).toMatchObject({
      notFound: true,
      route: routes.Missing({ params: { "*": "old" } }),
    });
  });

  test("constructs schema values from wildcard targets and checks optional query fields alongside required ones", () => {
    const searchInput = Schema.TaggedStruct("Search", {
      search: Schema.Struct({ q: Schema.String }),
    });

    const routes = Route.union(
      App,
      {
        Search: Route.shared("/search", {
          search: {
            q: Schema.String,
            page: Schema.Finite.pipe(Schema.withDecodingDefaultKey(Effect.succeed(1))),
          },
        }),
      },
      {
        redirects: [
          Route.redirect("/find/*", (params) => searchInput.make({ search: { q: params["*"] } })),
        ],
      },
    );

    const result = routes.resolve("/pl/find/a/b?page=no&utm=1");
    assert(Predicate.isTagged(result, "Redirect"));
    expect(Schema.is(routes.schema)(result.route)).toBe(true);
    expect(result).toMatchObject({
      route: routes.Search({ search: { q: "a/b" } }),
      invalid: ["page"],
      status: 302,
      location: "/pl/search?q=a%2Fb&utm=1",
    });
    expect(routes.forLocale("pl").parse("/pl/find/a/b")).toEqual(Option.some(result.route));
    expect(routes.resolve("/pl/find/a/b?page=2")).toMatchObject({ invalid: [], status: 301 });
  });

  test("requires all translations to agree on the root catch-all", () => {
    // @ts-expect-error -- only the Polish template is a catch-all
    const Files = Route.route({ en: "/files/*", pl: "/*" });
    expect(() => Route.union(App, { Files })).toThrow(/wildcard/);
  });
});

describe("localized head entries", () => {
  const origin = "https://shop.test";
  test("deduplicates hreflang and always includes the current page", () => {
    const page = always.Home();
    expect(always.alternates(page, { origin, locales: ["pl", "pl"] })).toEqual([
      { hreflang: "pl", href: origin + "/pl" },
    ]);

    const entries = I18nHead.route({
      locale: "en",
      routes: always,
      route: page,
      origin,
      availableLocales: ["pl", "pl"],
    });

    const head = HtmlHead.merge({ entries, children: [] });
    expect(head.links.map((link) => link.attributes.hreflang)).toContain("en");
  });

  test("merges a child OG override and emits each other OG locale once", () => {
    const routes = Route.union(
      {
        locales: ["en", "en-US", "sr-Latn-RS", "sr-Cyrl-RS"],
        defaultLocale: "en",
        negotiate: () => "en",
      },
      { Home: pages.Home },
    );

    const entries = I18nHead.route({ locale: "en", route: routes.Home(), routes, origin });
    const override = HtmlHead.meta({ property: "og:locale", content: "en_CA" });
    const head = HtmlHead.merge({ entries, children: [{ entries: [override], children: [] }] });
    expect(head.meta.filter((meta) => meta.property === "og:locale")).toEqual([override]);
    expect(head.meta.filter((meta) => meta.property === "og:locale:alternate")).toEqual([
      HtmlHead.meta({
        property: "og:locale:alternate",
        content: "sr_RS",
        key: "i18n:og:locale:alternate:sr_RS",
      }),
    ]);
  });

  test("leaves unspecified and non-specific locales unchanged", () => {
    expect(I18nHead.ogLocale("und")).toBe("und");
    expect(I18nHead.ogLocale("en-u-ca-gregory")).toBe("en-u-ca-gregory");
  });
});
