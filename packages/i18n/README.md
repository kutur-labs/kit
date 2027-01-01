# @kutur-kit/i18n

Typed message catalogs for Effect. Messages are written with a tagged template builder, their params and rich slots are checked by type, and plural forms follow the CLDR categories of each locale.

Tested with Effect 4.2.2.

```sh
pnpm add @kutur-kit/i18n effect
```

The `kit-i18n` command also needs `@effect/platform-node`:

```sh
pnpm add -D @effect/platform-node
```

| Export                       | Contents                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `.`                          | `Catalog`, `I18nError`, `Locale`, `MessageFormat`, `Param`, `Slot` and `Translator` as namespaces |
| `./Catalog`                  | `Service`, `fingerprint`, `metaOf`, `isCatalog`, `pruned` and `isPruned`                          |
| `./Locale`                   | Locale tags, negotiation, fallbacks and text direction                                            |
| `./Param`                    | Param types and their `Intl` options                                                              |
| `./Slot`                     | `node`, `text` and `wrap` slots                                                                   |
| `./Translator`               | `makeTranslator` and formatter caches                                                             |
| `./MessageFormat`            | Unicode MessageFormat 2 export and import                                                         |
| `./I18nError`                | Tagged errors                                                                                     |
| `./effect-ui`                | `I18nHead`, `I18nUi`, `LocalizedRoute` and `Render` as namespaces                                 |
| `./effect-ui/I18nHead`       | Language, direction, canonical, alternate and Open Graph head entries                             |
| `./effect-ui/I18nUi`         | A catalog's translator as shared state of `effect/ui`                                             |
| `./effect-ui/LocalizedRoute` | Route unions with a URL per locale                                                                |
| `./effect-ui/Render`         | Reporting of formatting errors in `effect/ui` renders                                             |
| `./testing`                  | `CatalogContract`, `PseudoLocale` and `TestI18n`                                                  |
| `./vite`                     | Vite plugin for locale chunks and pruning. Needs the optional peer `vite`                         |
| `kit-i18n` (bin)             | Catalog checks, export and import                                                                 |

## Catalogs

A `Catalog.Service` names the locales of an app and is also the service that holds the translator for one of them:

```ts
import { Catalog, Param } from "@kutur-kit/i18n";

export class App extends Catalog.Service<App>()("app/App", {
  locales: ["en", "en-GB", "pl"],
  default: "en",
  inherits: { "en-GB": "en" },
}) {}

export const common = App.catalog("common", {
  save: { en: "Save", pl: "Zapisz" },
  greeting: App.message(
    { params: { name: Param.string() } },
    {
      en: ({ m, p }) => m`Hello ${p.name}`,
      pl: ({ m, p }) => m`Cześć ${p.name}`,
    },
  ),
});
```

Every locale needs a translation. A locale listed in `inherits` may leave one out and takes it from its parent. `fallbacks` adds entries to the chain that `App.negotiate` searches; it does not supply missing translations.

Render with the translator, with `App.text`, `App.rich` or `App.renderText`, and provide a locale with `App.layer` or `App.withLocale`:

```ts
import { Effect } from "effect";

const program = Effect.gen(function* () {
  const t = yield* App.translator;

  return t.text(common.greeting, { name: "Ola" });
}).pipe(App.withLocale("pl"));
```

Outside Effect, `App.forLocale("pl")` returns a translator.

### Plurals and selectors

`m.plural` takes the cardinal categories of the locale it is written for, such as `one`, `few`, `many` and `other` in Polish. A missing or extra category is a type error. Exact matches such as `"=0"` may be added.

```ts
export const cart = App.catalog("cart", {
  items: App.message(
    { params: { count: Param.integer() } },
    {
      en: ({ m, p }) => m.plural(p.count, { one: m`${p.count} item`, other: m`${p.count} items` }),
      pl: ({ m, p }) =>
        m.plural(p.count, {
          one: m`${p.count} produkt`,
          few: m`${p.count} produkty`,
          many: m`${p.count} produktów`,
          other: m`${p.count} produktu`,
        }),
    },
  ),
  place: App.message(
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
    },
  ),
});
```

`m.select` takes every value of a `Param.enum`. `m.match` selects on several params at once, with `*` as the catch-all:

```ts
export const activity = App.catalog("activity", {
  shared: App.message(
    { params: { role: Param.enum(["owner", "guest"]), count: Param.integer() } },
    {
      en: ({ m, p }) =>
        m.match(
          [p.role, p.count],
          [
            [["owner", "one"], m`You shared ${p.count} file`],
            [["owner", "*"], m`You shared ${p.count} files`],
            [["*", "*"], m`Files shared: ${p.count}`],
          ],
        ),
      pl: ({ m, p }) => m`Udostępnione pliki: ${p.count}`,
    },
  ),
});
```

### Rich slots

Declare the inline parts of a message as slots. `Slot.node` stands alone, `Slot.text` wraps a label that holds no other slots and `Slot.wrap` wraps content that may hold them. The caller supplies a handler for each, returning whatever its UI renders:

```ts
import { Slot } from "@kutur-kit/i18n";

export const legal = App.catalog("legal", {
  accept: App.message(
    { slots: { icon: Slot.node, terms: Slot.text, strong: Slot.wrap } },
    {
      en: ({ m, s }) => m`${s.icon} ${s.strong(m`Read the ${s.terms("terms")}`)}`,
      pl: ({ m, s }) => m`${s.icon} ${s.strong(m`Przeczytaj ${s.terms("regulamin")}`)}`,
    },
  ),
});

const t = App.forLocale("en");

type RichNode =
  | { readonly tag: "icon" }
  | { readonly tag: "a"; readonly label: string }
  | { readonly tag: "strong"; readonly children: ReadonlyArray<string | RichNode> };

const renderRich = t.richFor<RichNode>();

const parts = renderRich(legal.accept, {
  slots: {
    icon: { tag: "icon" },
    terms: (label) => ({ tag: "a", label }),
    strong: (children) => ({ tag: "strong", children }),
  },
});

const plain = t.renderText(legal.accept, {
  slots: {
    icon: "",
    terms: (label) => `${label} (https://example.com/terms)`,
    strong: (children) => children.join(""),
  },
});
```

`t.rich` returns an array of strings and handler results (`ReadonlyArray<string>` when a message has no slots). Use `t.richFor<Out>()` to fix the output node type once so `Slot.wrap` handlers receive typed `children` without repeating message type arguments. `t.renderText` takes handlers that return strings and joins the result. `t.text` does not accept a message with slots. On a service, `App.text`, `App.rich` and `App.renderText` report formatting failures as `I18nError.FormattingError` in the Effect error channel.

### Emails, images and dates

A message with a `Param.redacted()` param takes a `Redacted<string>` and returns a redacted result, so a code or token in an email is not printed by accident:

```ts
import { Redacted } from "effect";

export const email = App.catalog("email", {
  code: App.message(
    { params: { code: Param.redacted() } },
    {
      en: ({ m, p }) => m`Your sign-in code is ${p.code}`,
      pl: ({ m, p }) => m`Twój kod logowania to ${p.code}`,
    },
  ),
});

const body = App.forLocale("pl").text(email.code, { code: Redacted.make("493021") });
//    ^? Redacted.Redacted<string>
```

`Catalog.fingerprint(catalog, locale)` returns a SHA-256 hash of the catalog's messages in that locale. Use it in the cache key of generated output, such as an Open Graph image, together with the inputs of the messages.

`Param.date` takes an `effect/DateTime` and requires a `timeZone`, so a server and a browser format the same instant alike. `Param.zonedDate` uses the zone of a `DateTime.Zoned`.

```ts
import { DateTime } from "effect";

export const event = App.catalog("event", {
  starts: App.message(
    { params: { at: Param.date({ timeZone: "Europe/Warsaw", dateStyle: "long" }) } },
    {
      en: ({ m, p }) => m`Starts on ${p.at}`,
      pl: ({ m, p }) => m`Początek: ${p.at}`,
    },
  ),
});

App.forLocale("en").text(event.starts, { at: DateTime.makeUnsafe("2027-03-01T18:00:00Z") });
```

## One file per locale

`defineCatalog` declares the default locale with the params and slots. `localeTranslations` checks another locale against it and `assembleCatalog` joins them:

```ts
// shop.ts
export const base = App.defineCatalog("shop", {
  title: "Shop",
  greeting: { params: { name: Param.string() }, message: ({ m, p }) => m`Welcome, ${p.name}` },
});

// shop.pl.ts
export const pl = App.localeTranslations(base, "pl", {
  title: "Sklep",
  greeting: ({ m, p }) => m`Witaj, ${p.name}`,
});

// shop.all.ts
export const shop = App.assembleCatalog(base, { pl });
```

`localizedModule` takes a loader for each locale, so a bundler can split them:

```ts
const pages = App.localizedModule({
  en: () => import("./page.en.js"),
  pl: () => import("./page.pl.js"),
});

const page = pages.load("pl");
```

`load` returns an Effect that fails with `LocalizedModuleError`. An inheriting locale without its own loader uses its parent's.

## Locales

- `Locale.LocaleTag` is a Schema that decodes a BCP 47 tag to its canonical form. It refuses `mul`, `und`, `zxx`, extensions and private-use subtags.
- `Locale.negotiate(header, supported, { default })` picks a locale from an `Accept-Language` header. `App.negotiate` and `App.resolve` apply it to the service's locales.
- `Locale.fallbackChain(locale, { fallbacks, default })` lists the locales to try in order.
- `Locale.directionOf(locale)` returns `"ltr"` or `"rtl"`. `App.layer` also provides `Locale.CurrentLocale` with the locale and direction.
- `Locale.isolateBidi(text)` wraps text in Unicode isolates. `Param.string({ bidiIsolate: true })` does it for a param.

## Effect UI

`I18nUi.make` binds a catalog service to `effect/ui`. `AppUi.provide` hosts the translator and the reading direction on a root, and a component lists `AppUi.key` in `reads` to render with it:

```ts
import { I18nUi } from "@kutur-kit/i18n/effect-ui";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";

export const AppUi = I18nUi.make(App);

const Greeting = Html.component({
  name: "Greeting",
  model: Schema.Null,
  message: Schema.Never,
  reads: { i18n: AppUi.key },
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.p.children(h.reads.i18n.view(h, common.greeting, { params: { name: "Ola" } })),
});

const Shell = Html.component({
  name: "Shell",
  props: Schema.Struct({ locale: AppUi.localeSchema }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.main.children(Greeting(h, {})),
});

const Root = Shell.pipe(
  Component.provide([
    ...AppUi.provide((props: { readonly locale: "en" | "en-GB" | "pl" }) => props.locale),
  ]),
);
```

- Annotate `props` when the selector of `AppUi.provide` stands alone, as above. On a host that is no HTML page, pass `{ direction: false }` to leave out `DirectionProvider`.
- `view` takes `params` and `slots`. What the slot handlers require becomes a requirement of the element, including unannotated `text` and `wrap` handlers.
- A message with a redacted param renders to a `Redacted`, which the type of an element's children rejects. Unwrap it where the secret may show.
- `AppUi.region(h, { locale, view })` renders a subtree in another locale. Set `lang` and `dir` on the element that `view` returns.
- `I18nUi.fromTranslator` adds `view` to any translator, such as a pseudo-locale or a test one.
- `AppUi.switchAttrs` or `I18nUi.switchAttrs` returns the attributes of a link to the same page in another locale. Its `rel="external"` makes the link load a new document.

## Localized routes

`LocalizedRoute.union` builds a route union for each locale of a service:

```ts
import { LocalizedRoute } from "@kutur-kit/i18n/effect-ui";

export const routes = LocalizedRoute.union(
  App,
  {
    Home: LocalizedRoute.shared("/"),
    Product: LocalizedRoute.route(
      { en: "/products/:id", pl: "/produkty/:id" },
      { params: { id: Schema.String } },
    ),
    NotFound: LocalizedRoute.catchAll(),
  },
  {
    prefix: "except-default",
    redirects: [
      LocalizedRoute.redirect({ en: "/shop/:id", pl: "/sklep/:id" }, ({ id }) => ({
        _tag: "Product",
        params: { id },
        search: {},
      })),
    ],
  },
);

const product = routes.Product({ params: { id: "42" } });

routes.Product.href("pl", { params: { id: "42" } }); // "/pl/produkty/42"

const resolution = routes.resolve("/pl/produkty/42");

routes.switchHref("en", product);
routes.canonical("pl", product, { origin: "https://example.com" });
routes.alternates(product, { origin: "https://example.com" });
routes.prerenderPaths([routes.Home(), product]);
```

- `shared` uses one template in every locale. `route` takes a template per locale, and an inheriting locale may leave its template out.
- `prefix` is `"always"` by default, so every locale has a prefix such as `/pl`. With `"except-default"` the default locale has none. `base` is a path before the prefix.
- `slugRedirect`, on by default, redirects a path written in another locale's slug to the active locale's one.
- `forLocale(locale)` returns the union of one locale. Resolving never changes a router's base, so concurrent server renders can share the routes. With `"except-default"`, the default locale's union does not match another locale's prefix.
- `resolve` returns `Matched`, `Redirect` or `NotFound`. A `Redirect` holds the `location`, the `status` and `varyAcceptLanguage`. `Matched.notFound` is `true` when the catch-all matched. Pass `acceptLanguage` or `preferredLocale` to choose the locale of a path without a prefix.
- `switchHref` keeps the path of the catch-all route unless `onNotFound` names another page.
- `alternates` adds `x-default` for the default locale. Change it with `xDefault`.

## Document head

`I18nHead.route` returns head entries for a localized page: `lang`, `dir`, the canonical link, `hreflang` alternates and `og:locale` tags.

```ts
import { I18nHead } from "@kutur-kit/i18n/effect-ui";

const head = I18nHead.route({
  locale: "pl",
  routes,
  route: product,
  origin: "https://example.com",
});

const errorHead = I18nHead.document("pl");

I18nHead.ogLocale("en"); // "en_US"
```

Each `hreflang` link and `og:locale:alternate` tag has its own key, so one does not replace another. On the `catchAll` route `seo` is `false` by default, so only the `lang` and `dir` entries are returned. `availableLocales` limits the alternates, `openGraph: false` drops the Open Graph tags and `ogLocales` overrides their values.

## Strict rendering

`effect/ui` drops a view that throws and renders the rest of the page. `Render` reports the `FormattingError`s that a message raised there:

```ts
import { Render } from "@kutur-kit/i18n/effect-ui";
import * as Layer from "effect/Layer";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as HtmlServer from "effect/ui/html/HtmlServer";

const server = HtmlServer.renderToHtml(Root, { locale: "pl" }).pipe(Render.strict);

const browser = BrowserHost.mount(Root, { locale: "pl" }, container).pipe(
  Layer.provide(Render.layer()),
);
```

- `Render.formattingErrors(rendered)` lists the errors of a server render. `Render.strict` fails with the first one.
- `Render.layer` takes an optional `(error, path)` handler. By default it throws the error outside `effect/ui`, as an uncaught error.
- `Render.log` is the `MessageLog` behind the layer. `effect/ui` has one, so join it with yours through `MessageLog.fanoutAll`. An enabled log builds an entry for every message.

## Locale chunks with Vite

Install `vite`, then add the plugin:

```ts
// vite.config.ts
import { i18n, localeEnvironments } from "@kutur-kit/i18n/vite";
import { defineConfig } from "vite";

export default defineConfig({
  builder: {},
  environments: localeEnvironments({ locales: ["en", "en-GB"], input: "src/client.ts" }),
  plugins: [
    i18n({
      locales: ["en", "en-GB"],
      default: "en",
      inherits: { "en-GB": "en" },
      services: ["App"],
      locale: { client_en: "en", client_en_GB: "en-GB" },
    }),
  ],
});
```

`localeEnvironments` makes a client environment for each locale, named such as `client_en_GB`. The `locale` option prunes each one to its locale and those it inherits from. Without `locale`, nothing is pruned.

- List the app's catalog services in `services`. Without it the plugin does not prune the default texts of `defineCatalog` on an imported service or calls on a namespace receiver such as `ns.App.message`. `"App"` matches `App` and `ns.App`, and neither `App.logger` nor a parameter or other local value named `App`.
- A translation map is pruned only if every key is a literal name of one of the `locales`. One with a spread is left as it is.
- `inherits` must match the catalog service's `inherits`.
- Only locale modules loaded with `import()` go into `i18n-<locale>` chunks. A statically imported module stays with its importer. The plugin marks the `localeTranslations` calls of pruned locales `/* @__PURE__ */`, so the bundler can drop them.
- A pruned module has no source map of its own (`map: null`), so its line numbers are off by the added import.
- A pruned translation fails at run time: formatting with `FormattingError`, MessageFormat export with `MessageFormatError` and `localizedModule` loading with `LocalizedModuleError`.
- `pruneSource(code, options)` prunes one module's source. It does not add the `/* @__PURE__ */` annotations, which only the plugin does.

The build writes `.vite/i18n-manifest.json`. A server reads it to preload a locale's chunks:

```ts
import { readFile } from "node:fs/promises";

import { parseManifest, preloadHtml, preloadPaths } from "@kutur-kit/i18n/vite";

const manifest = parseManifest(
  await readFile("dist/client/en-GB/.vite/i18n-manifest.json", "utf8"),
);

const paths = preloadPaths(manifest, "en-GB");
const links = preloadHtml(manifest, "en-GB", { base: "/" });
```

## MessageFormat 2

`MessageFormat.exportCatalog` writes one locale of a catalog as text, or as JSON with `format: "json"`. `MessageFormat.importCatalog` reads such a file back and fails at the first message that is wrong, unknown, repeated or missing. `serializeMessage` and `parseMessage` convert one message.

```ts
import { MessageFormat } from "@kutur-kit/i18n";

const file = MessageFormat.exportCatalog(cart, { locale: "pl" });

const messages = MessageFormat.importCatalog(cart, "pl", file);
```

The `kit-i18n` command does the same for a module that exports catalogs:

```sh
kit-i18n check catalog.ts
kit-i18n export catalog.ts --locale pl --out pl.mf2
kit-i18n import catalog.ts --locale pl --from pl.mf2
```

`check` validates every message in every locale, sends it through MessageFormat 2 and back and refuses params and slots that no locale uses. `--allow-unused` reports those without failing. `import` reports errors and the keys that differ from the catalog; `--check-only` leaves the differences out. Both `export` and `import` take `--format json` and, where a module exports several catalogs, `--catalog <id>`.

## Testing

```ts
import { it } from "@effect/vitest";
import { CatalogContract, PseudoLocale, TestI18n } from "@kutur-kit/i18n/testing";

for (const { name, run } of CatalogContract.cases(cart)) {
  it.effect(name, () => run);
}

const pseudo = PseudoLocale.pseudoTranslator(App.forLocale("en"));

const layer = TestI18n.keyEcho(App, "en");
```

- `CatalogContract.cases` checks plural rules, boundary values, unused params and slots, raw HTML, date determinism, the MessageFormat 2 round trip, redaction and that no translation is pruned from the catalog.
- `PseudoLocale` accents and pads message text and leaves param values unchanged.
- `TestI18n.layer` provides the real translator, `keyEcho` renders `[catalog.key params]` and `recording` also collects the calls made.

## Limitations

- A plural or select inside other text, a branch or a slot is exported as `{{.input ... .match ...}}`. This extends MessageFormat 2, so other MF2 tools may not read those messages.
- Importing checks a translated file and returns its messages. Neither `importCatalog` nor `kit-i18n import` writes catalog source.
- `kit-i18n` loads modules with `import()`, which runs their code. Run it only on code you trust. TypeScript modules need a Node version that strips types.
