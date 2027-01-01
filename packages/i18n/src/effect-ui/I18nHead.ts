import type * as LocalizedRoute from "./LocalizedRoute.ts";

import * as Option from "effect/Option";
import * as HtmlHead from "effect/ui/html/HtmlHead";

import * as Locale from "../Locale.ts";

export interface DocumentOptions {
  readonly dir?: Locale.Direction | undefined;
}

/** Document language and writing direction, including on error pages. */
export const document = (
  locale: string,
  options?: DocumentOptions,
): ReadonlyArray<HtmlHead.Entry> => [
  HtmlHead.lang(locale),
  HtmlHead.dir(options?.dir ?? Locale.directionOf(locale)),
];

const maximize = Option.liftThrowable((locale: string) => new Intl.Locale(locale).maximize());

/** Use likely subtags for the territory, leaving invalid tags unchanged. */
export const ogLocale = (locale: string): string => {
  const canonical = Locale.canonicalizeLocaleTag(locale);

  if (canonical === undefined) return locale;

  const maximized = maximize(canonical);

  if (Option.isNone(maximized)) return locale;

  const { language, region } = maximized.value;

  if (language === "und") return locale;

  return region === undefined ? language : `${language}_${region}`;
};

export interface RouteOptions<L extends string, R extends { readonly _tag: string }>
  extends DocumentOptions, LocalizedRoute.CanonicalOptions {
  readonly locale: L;
  readonly routes: {
    readonly locales: ReadonlyArray<L>;
    readonly catchAll: string | undefined;
    readonly canonical: (locale: L, route: R, options: LocalizedRoute.CanonicalOptions) => string;
    readonly alternates: (
      route: R,
      options: LocalizedRoute.AlternateOptions<L>,
    ) => ReadonlyArray<LocalizedRoute.Alternate>;
  };
  readonly route: R;
  readonly seo?: boolean | undefined;
  readonly xDefault?: L | "root" | false | undefined;
  readonly availableLocales?: ReadonlyArray<L> | undefined;
  readonly openGraph?: boolean | undefined;
  readonly ogLocales?: Partial<Readonly<Record<L, string>>> | undefined;
}

/** Catch-all pages omit canonical, alternate and Open Graph entries unless SEO is explicit. */
export const route = <L extends string, R extends { readonly _tag: string }>(
  options: RouteOptions<L, R>,
): ReadonlyArray<HtmlHead.Entry> => {
  const { locale, routes, route: page, origin, includeSearch, xDefault, ogLocales } = options;
  const entries = [...document(locale, options)];

  if (!(options.seo ?? page._tag !== routes.catchAll)) return entries;

  const available = options.availableLocales ?? routes.locales;
  const locales = available.includes(locale) ? available : [...available, locale];
  const href = routes.canonical(locale, page, { origin, includeSearch });

  entries.push(HtmlHead.link({ rel: "canonical", href }));

  for (const alt of routes.alternates(page, { origin, xDefault, locales, includeSearch })) {
    entries.push(
      HtmlHead.link({ rel: "alternate", ...alt, key: `i18n:alternate:${alt.hreflang}` }),
    );
  }

  if (options.openGraph === false) return entries;

  const content = (tag: L) => ogLocales?.[tag] ?? ogLocale(tag);

  const currentOg = content(locale);
  const seen = new Set([currentOg]);

  entries.push(HtmlHead.meta({ property: "og:locale", content: currentOg }));

  for (const alt of locales) {
    const og = content(alt);

    if (seen.has(og)) continue;

    seen.add(og);

    entries.push(
      HtmlHead.meta({
        property: "og:locale:alternate",
        content: og,
        key: `i18n:og:locale:alternate:${og}`,
      }),
    );
  }

  return entries;
};
