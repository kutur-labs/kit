import type {
  CatalogBaseLocales,
  CatalogByLocale,
  CatalogCheckKeys,
  CatalogInheritance,
} from "../Catalog.ts";
import type { Wrong } from "../internal/wrong.ts";
import type * as Schema from "effect/Schema";

import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Route from "effect/ui/Route";

type Fields = Schema.Struct.Fields;

type Paths = Readonly<Record<string, string>>;

type Templates<P> = P extends string ? P : Extract<P[keyof P], string>;

type MissingParams<Path extends string, All> = Path extends string
  ? Exclude<All, Route.PathParams<Path>>
  : never;

type CheckTemplates<T extends string> = [MissingParams<T, Route.PathParams<T>>] extends [never]
  ? [Extract<T, `${string}*`>] extends [never]
    ? unknown
    : [T] extends [`${string}*`]
      ? "/*" extends T
        ? [T] extends ["/*"]
          ? unknown
          : Wrong<"All locale templates must agree on the root catch-all">
        : unknown
      : Wrong<"All locale templates must agree on a trailing *">
  : Wrong<"All locale templates must have the same path params">;

type Options<T extends string, Params extends Fields, Search extends Fields> = [
  Route.PathParams<T>,
] extends [never]
  ? [
      options?: {
        readonly params?: (Params & CatalogCheckKeys<Params, never>) | undefined;
        readonly search?: Search | undefined;
      },
    ]
  : [
      options: {
        readonly params: Params & CatalogCheckKeys<Params, Route.PathParams<T>>;
        readonly search?: Search | undefined;
      },
    ];

export interface LocalizedRoute<
  P extends Paths | string = Paths | string,
  Params extends Fields = Fields,
  Search extends Fields = Fields,
> {
  readonly paths: P;
  readonly params: Params;
  readonly search: Search;
}

const definition = <P extends Paths | string, Params extends Fields, Search extends Fields>(
  paths: P,
  options?: { readonly params?: Params | undefined; readonly search?: Search | undefined },
): LocalizedRoute<P, Params, Search> => ({
  paths,
  // SAFETY: An omitted field map infers the empty map in all three factories.
  params: (options?.params ?? {}) as Params,
  // SAFETY: Search fields have the same empty default as params.
  search: (options?.search ?? {}) as Search,
});

/** Define translated templates. The catalog supplied to union determines the required locales. */
export const route = <
  const P extends Paths,
  const Params extends Fields = {},
  const Search extends Fields = {},
>(
  paths: P & CheckTemplates<Templates<P>>,
  ...[options]: Options<Templates<P>, Params, Search>
): LocalizedRoute<P, NoInfer<Params>, NoInfer<Search>> =>
  definition<P, Params, Search>(paths, options);

/** Use one template in every locale. */
export const shared = <
  const P extends string,
  const Params extends Fields = {},
  const Search extends Fields = {},
>(
  path: P & CheckTemplates<P>,
  ...[options]: Options<P, Params, Search>
): LocalizedRoute<P, NoInfer<Params>, NoInfer<Search>> =>
  definition<P, Params, Search>(path, options);

export const catchAll = <const Search extends Fields = {}, const Params extends Fields = {}>(
  ...[options]: Options<"/*", Params, Search>
): LocalizedRoute<"/*", NoInfer<Params>, NoInfer<Search>> =>
  definition<"/*", Params, Search>("/*", options);

type Target = { readonly _tag: string };

export interface LocalizedRedirect<
  P extends Paths | string = Paths | string,
  To extends Target = Target,
> {
  readonly paths: P;
  readonly to: (...args: Parameters<Route.Redirect["to"]>) => To;
}

type RedirectParams<Path extends string> =
  | Route.PathParams<Path>
  | (Path extends `${string}*` ? "*" : never);

/** Redirect templates receive raw path and search strings, as in Route.redirect. */
export const redirect = <const P extends Paths | string, const To extends Target>(
  paths: P & CheckTemplates<Templates<P>>,
  to: (
    params: Readonly<Record<RedirectParams<Templates<P>>, string>>,
    search: Parameters<Route.Redirect["to"]>[1],
  ) => To,
): LocalizedRedirect<P, To> => ({
  paths,
  // SAFETY: Route passes the params captured from the matching, parity-checked template.
  to: to as LocalizedRedirect<P, To>["to"],
});

export type Prefix = "always" | "except-default";

export interface RouteService<L extends string, I extends CatalogInheritance> {
  readonly locales: ReadonlyArray<L>;
  readonly defaultLocale: NoInfer<L>;
  readonly inherits?: I | undefined;
  readonly negotiate: (acceptLanguage: string | undefined) => NoInfer<L>;
}

export interface UnionOptions<
  L extends string,
  I extends CatalogInheritance,
  To extends Target = Target,
> {
  readonly prefix?: Prefix | undefined;
  readonly base?: string | undefined;
  readonly slugRedirect?: boolean | undefined;
  readonly redirects?:
    | ReadonlyArray<LocalizedRedirect<string | CatalogByLocale<L, I, string>, To>>
    | undefined;
}

export interface ResolveOptions<L extends string> {
  readonly acceptLanguage?: string | undefined;
  readonly preferredLocale?: L | undefined;
}

export type Resolution<L extends string, R> =
  | { readonly _tag: "Matched"; readonly locale: L; readonly route: R; readonly notFound: boolean }
  | {
      readonly _tag: "Redirect";
      readonly locale: L;
      readonly route: R;
      readonly location: string;
      readonly status: 301 | 302;
      readonly varyAcceptLanguage: boolean;
      readonly invalid: ReadonlyArray<string>;
    }
  | { readonly _tag: "NotFound"; readonly locale: L };

export interface CanonicalOptions {
  readonly origin: string;
  readonly includeSearch?: boolean | undefined;
}

export interface AlternateOptions<L extends string> extends CanonicalOptions {
  readonly xDefault?: L | "root" | false | undefined;
  readonly locales?: ReadonlyArray<L> | undefined;
}

export interface Alternate {
  readonly hreflang: string;
  readonly href: string;
}

type Definitions = Readonly<Record<string, LocalizedRoute>>;

type RoutesOf<D extends Definitions> = {
  readonly [K in keyof D]: Route.Route<Templates<D[K]["paths"]>, D[K]["params"], D[K]["search"]>;
};

type RouteSchema<D extends Definitions> = Schema.TaggedUnion<Route.Union.Cases<RoutesOf<D>>>;

type Value<D extends Definitions> = RouteSchema<D>["Type"];

type RouteInput<D extends Definitions> = {
  [K in keyof D & string]: { readonly _tag: K } & RouteSchema<D>["cases"][K]["~type.make.in"];
}[keyof D & string];

export interface LocalizedRouteBase<L extends string, D extends Definitions> extends Pick<
  RouteSchema<D>,
  "match" | "guards" | "isAnyOf" | "make"
> {
  readonly schema: RouteSchema<D>;
  readonly catchAll: (keyof D & string) | undefined;
  readonly locales: ReadonlyArray<L>;
  readonly defaultLocale: L;
  readonly prefix: Prefix;
  readonly base: string;
  readonly forLocale: (locale: L) => Route.Union<RoutesOf<D>>;
  readonly resolve: (url: string, options?: ResolveOptions<L>) => Resolution<L, Value<D>>;
  readonly print: (locale: L, route: Value<D>) => string;
  readonly printPath: (locale: L, route: Value<D>) => string;
  readonly localePrefix: (locale: L) => string;
  /** Keeps the unmatched path unless onNotFound supplies a replacement page. */
  readonly switchHref: (
    locale: L,
    route: Value<D>,
    options?: { readonly onNotFound?: Value<D> },
  ) => string;
  readonly canonical: (locale: L, route: Value<D>, options: CanonicalOptions) => string;
  readonly alternates: (route: Value<D>, options: AlternateOptions<L>) => ReadonlyArray<Alternate>;
  readonly prerenderPaths: (routes: ReadonlyArray<Value<D>>) => ReadonlyArray<string>;
}

type Constructors<D extends Definitions> = Route.Union.Constructors<RoutesOf<D>>;

export type LocalizedRouteUnion<L extends string, D extends Definitions> = LocalizedRouteBase<
  L,
  D
> & {
  readonly [K in keyof Constructors<D>]: {
    (...args: Parameters<Constructors<D>[K]>): ReturnType<Constructors<D>[K]>;
    readonly href: (locale: L, ...args: Parameters<Constructors<D>[K]>) => string;
  };
};

export type ReservedTag = Route.Union.ReservedTag | keyof LocalizedRouteBase<string, {}>;

type CheckRoutes<D extends Definitions, L extends string, I extends CatalogInheritance> = {
  readonly [K in keyof D]: K extends ReservedTag
    ? Wrong<"Reserved route tag">
    : D[K]["paths"] extends string
      ? unknown
      : CatalogCheckKeys<D[K]["paths"], CatalogBaseLocales<L, I>, L>;
};

// Route.union checks runtime schema members. Include its type-only members and our own API too.
const reserved: ReadonlySet<string> = new Set<ReservedTag>([
  "Type",
  "Encoded",
  "DecodingServices",
  "EncodingServices",
  "Iso",
  "Rebuild",
  "~type.parameters",
  "~type.make.in",
  "~type.make",
  "~type.constructor.default",
  "~type.mutability",
  "~type.optionality",
  "~encoded.mutability",
  "~encoded.optionality",
  "__proto__",
  "constructor",
  "then",
  "schema",
  "locales",
  "defaultLocale",
  "prefix",
  "forLocale",
  "localePrefix",
  "switchHref",
  "canonical",
  "alternates",
  "prerenderPaths",
]);

const templateFor = (
  paths: Paths | string,
  locale: string,
  inherits: CatalogInheritance,
): string => {
  if (Predicate.isString(paths)) return paths;

  const seen = new Set<string>();
  let current: string | undefined = locale;

  while (current !== undefined && !seen.has(current)) {
    const path = paths[current];

    if (Object.hasOwn(paths, current) && Predicate.isString(path)) return path;

    seen.add(current);
    current = inherits[current];
  }

  throw new Error(`Missing route template for "${locale}"`);
};

const paramNames = (path: string): ReadonlySet<string> => {
  const names = new Set<string>();
  const segments = path.slice(1).split("/");

  for (const [index, segment] of segments.entries()) {
    if (segment === "*" && index === segments.length - 1) continue;

    if (!/[:*]/.test(segment)) continue;

    const name = segment.slice(1);

    if (!/^:[a-zA-Z_][a-zA-Z0-9_]*$/.test(segment) || name === "__proto__" || names.has(name)) {
      throw new Error(`Invalid parameter or wildcard in route template "${path}"`);
    }

    names.add(name);
  }

  return names;
};

const checkPaths = (paths: Paths | string, locales: ReadonlyArray<string>, params?: Fields) => {
  const templates = Predicate.isString(paths) ? [paths] : Object.values(paths);
  const first = templates[0];

  if (first === undefined) throw new Error("Missing route templates");

  if (!Predicate.isString(paths) && Object.keys(paths).some((key) => !locales.includes(key))) {
    throw new Error("Unexpected locale in route templates");
  }

  const keys = params === undefined ? [...paramNames(first)] : Object.keys(params);

  for (const path of templates) {
    const names = paramNames(path);

    if (keys.length !== names.size || keys.some((key) => !names.has(key))) {
      throw new Error(`Path params disagree for route template "${path}"`);
    }

    if (path.endsWith("*") !== first.endsWith("*") || (path === "/*") !== (first === "/*")) {
      throw new Error(`Inconsistent wildcard in route template "${path}"`);
    }
  }
};

const validate = (
  routes: Definitions,
  redirects: ReadonlyArray<LocalizedRedirect>,
  locales: ReadonlyArray<string>,
) => {
  for (const [tag, entry] of Object.entries(routes)) {
    if (reserved.has(tag) || tag in Object.prototype || tag in Function.prototype) {
      throw new Error(`Route tag "${tag}" is reserved`);
    }

    checkPaths(entry.paths, locales, entry.params);
  }

  for (const entry of redirects) checkPaths(entry.paths, locales);
};

const trimBase = (base: string): string => base.replace(/\/+$/, "");

const normalizeBase = (base: string): string => {
  const path = trimBase(base);

  return path === "" || path.startsWith("/") || path === "#" ? path : "/" + path;
};

const relativePath = (path: string, base: string): string | undefined => {
  if (path === base) return "/";

  return path.startsWith(`${base}/`) ? path.slice(base.length) : undefined;
};

const splitUrl = (url: string) => {
  const hash = url.indexOf("#");
  const href = hash < 0 ? url : url.slice(0, hash);
  const at = href.indexOf("?");
  const path = at < 0 ? href : href.slice(0, at);

  return {
    path,
    normalized: trimBase(path.replace(/\/{2,}/g, "/")) || "/",
    search: at < 0 ? "" : href.slice(at),
  };
};

const firstSegment = (path: string): string => path.split("/", 2)[1]?.toLowerCase() ?? "";

interface LocaleBase {
  readonly base: string;
  readonly prefix: string;
  readonly foreignPrefix: (path: string) => boolean;
}

const mountedBase = ({ base, prefix }: LocaleBase, next: string): string => {
  const path = normalizeBase(next);

  if (path === "") return base + prefix;

  return path === "#" || path.endsWith(prefix) ? path : path + prefix;
};

const reservedPath = (config: LocaleBase, base: string, url: string): boolean => {
  if (config.prefix !== "") return false;

  const path =
    base === "#" ? splitUrl(url.slice(1)).normalized : relativePath(splitUrl(url).normalized, base);

  return path !== undefined && config.foreignPrefix(path);
};

// Route constructors call the union's print method, so this also guards Tag.href.
const guardPrint = <T extends Record<string, Route.Any>>(
  inner: Route.Union.Base<T>,
  config: LocaleBase,
  sync: () => string,
): void => {
  const guard = (print: typeof inner.print) => (page: typeof inner.Type) => {
    const base = sync();
    const href = print(page);

    if (reservedPath(config, base, href)) {
      throw new Error(`Cannot print "${href}": first segment conflicts with a locale prefix`);
    }

    return href;
  };

  Object.assign(inner, { print: guard(inner.print), printPath: guard(inner.printPath) });
};

// Effect scopes track our wrapped setter by union identity. Each subset therefore
// needs its own base to restore, even when it follows a currently mounted parent.
const browserUnion = <T extends Record<string, Route.Any>>(
  inner: Route.Union<T>,
  config: LocaleBase,
  parentBase?: () => string,
): Route.Union<T> => {
  const { base, setBase, resolve } = inner;
  const initial = config.base + config.prefix;
  let mounted: string | undefined;

  const sync = () => {
    const active = mounted ?? parentBase?.() ?? initial;

    if (base() !== active) setBase(active);

    return base();
  };

  const guardedResolve = (url: string) =>
    reservedPath(config, sync(), url) ? Option.none() : resolve(url);

  guardPrint(inner, config, sync);

  return Object.assign(inner, {
    base: () => mounted ?? initial,
    setBase: (next: string) => {
      // Scope release supplies the saved locale base. An empty mount can
      // resolve to that same path but must still override a mounted parent.
      mounted = next === initial && mounted !== undefined ? undefined : mountedBase(config, next);
      sync();
    },
    resolve: guardedResolve,
    parse: (url: string) => Option.map(guardedResolve(url), (match) => match.route),
    subset: <const K extends keyof T & string>(tags: ReadonlyArray<K>) => {
      type Subset = Pick<T, K>;

      // SAFETY: Each selected tag belongs to the validated parent table.
      const table = Object.fromEntries(tags.map((tag) => [tag, inner.routes[tag]])) as Parameters<
        typeof Route.union<Subset>
      >[0];

      return browserUnion(Route.union<Subset>(table), config, sync);
    },
  });
};

interface Compiled<D extends Definitions> {
  readonly routes: Route.Union<RoutesOf<D>>;
  readonly staticUnion: Route.Union<RoutesOf<D>>;
  readonly lookup: (
    slug: string,
    search: string,
  ) => Option.Option<Route.Resolved<Value<D>> | undefined>;
  readonly fallback: (slug: string, search: string) => Route.Resolved<Value<D>> | undefined;
}

const hrefOf = (base: string, slug: string, search: string) =>
  (slug === "/" ? base || "/" : base + slug) + search;

// Keep the original pairs (including malformed escapes) and supply only missing
// fields from the callback, so required fields don't hide invalid optional ones.
const validationUrl = (target: string, search: string): string => {
  const encoded = splitUrl(target);
  const missing = new URLSearchParams(encoded.search);

  new URLSearchParams(search).forEach((_, key) => missing.delete(key));

  return encoded.path + search + (missing.size === 0 ? "" : "&" + missing.toString());
};

const lookupOf = <D extends Definitions>(
  routes: Route.Union.Base<RoutesOf<D>>,
): Compiled<D>["lookup"] => {
  // An invalid callback is different from an unmatched slug: translating it
  // could send the visitor to an unrelated page with the same spelling.
  return Option.liftThrowable((slug: string, search: string) => {
    const match = Option.getOrUndefined(routes.resolve(hrefOf(routes.base(), slug, search)));

    if (!match?.redirected || !search || match.notFound) return match;

    const href = routes.print(match.route);
    const target = Option.getOrUndefined(routes.resolve(validationUrl(href, search)));

    return target && tagOf<D>(target.route) === tagOf<D>(match.route)
      ? { ...match, invalid: target.invalid }
      : match;
  });
};

const fallbackOf = <D extends Definitions>(routes: Route.Union.Base<RoutesOf<D>>) => {
  const fallback = routes.catchAll === undefined ? undefined : routes.subset([routes.catchAll]);

  return (url: string): Option.Option<Route.Resolved<Value<D>>> =>
    fallback?.resolve(url) ?? Option.none();
};

const buildLocale = <D extends Definitions>(
  locale: string,
  config: LocaleBase,
  inherits: CatalogInheritance,
  definitions: D,
  redirects: ReadonlyArray<LocalizedRedirect<Paths | string, RouteInput<D>>>,
): Compiled<D> => {
  const template = (paths: Paths | string) => {
    const path = templateFor(paths, locale, inherits);

    if (config.foreignPrefix(path)) {
      throw new Error(`Default route template "${path}" conflicts with a locale prefix`);
    }

    return path;
  };

  const entries = Object.entries(definitions).map(([tag, entry]): [string, Route.Any] => [
    tag,
    Route.make(template(entry.paths), { params: entry.params, search: entry.search }),
  ]);

  // SAFETY: Each tag keeps its schemas and one of its checked templates. validate rejects reserved tags.
  const table = Object.fromEntries(entries) as Parameters<typeof Route.union<RoutesOf<D>>>[0];

  const aliases = redirects.map((entry) =>
    Route.redirect(template(entry.paths), (params, search): Target => {
      const input = entry.to(params, search);

      if (!Object.hasOwn(staticUnion.cases, input._tag)) throw new Error("Unknown redirect target");

      // SAFETY: Each case constructs a tagged value and validates the input, including defaults.
      return staticUnion.cases[input._tag].make(input) as Target;
    }),
  );

  const staticUnion = Route.union<RoutesOf<D>>(table, ...aliases);
  staticUnion.setBase(config.base + config.prefix);
  guardPrint(staticUnion, config, staticUnion.base);

  const fallback = fallbackOf<D>(staticUnion);

  const routes = Route.union<RoutesOf<D>>(table, ...aliases);

  if (aliases.length > 0) {
    const missing = fallbackOf<D>(routes);
    const attempt = Option.liftThrowable(routes.resolve);
    const resolve = (url: string) => Option.getOrElse(attempt(url), () => missing(url));

    Object.assign(routes, { resolve });
  }

  return {
    routes: browserUnion(routes, config),
    staticUnion,
    lookup: lookupOf<D>(staticUnion),
    fallback: (slug, search) =>
      Option.getOrUndefined(fallback(hrefOf(staticUnion.base(), slug, search))),
  };
};

const decodeKey = Option.liftThrowable((pair: string) =>
  decodeURIComponent(pair.split("=", 1)[0]?.replaceAll("+", " ") ?? ""),
);

// Preserve repeated keys, ordering and the original encoding of tracking parameters.
const withUnknownSearch = (href: string, search: string, fields: Fields): string => {
  if (search === "") return href;

  const pairs = search
    .slice(1)
    .split("&")
    .filter((pair) => {
      const key = decodeKey(pair);

      return pair !== "" && Option.isSome(key) && !Object.hasOwn(fields, key.value);
    });

  if (pairs.length === 0) return href;

  return href + (href.includes("?") ? "&" : "?") + pairs.join("&");
};

interface Routing<L extends string, D extends Definitions> extends Pick<
  LocalizedRouteBase<L, D>,
  "locales" | "defaultLocale" | "prefix" | "base" | "localePrefix"
> {
  readonly forLocale: (locale: L) => Route.Union.Base<RoutesOf<D>>;
  readonly lookup: (locale: L, slug: string, search: string) => ReturnType<Compiled<D>["lookup"]>;
  readonly fallback: (
    locale: L,
    slug: string,
    search: string,
  ) => Route.Resolved<Value<D>> | undefined;
  readonly result: Data.TaggedEnum.Constructor<Resolution<L, Value<D>>>;
  readonly localeBySegment: ReadonlyMap<string, L>;
  readonly negotiate: RouteService<L, CatalogInheritance>["negotiate"];
  readonly slugRedirect: boolean;
}

const findTranslation = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
  active: L,
  path: string,
  search: string,
) => {
  for (const locale of routing.locales) {
    if (locale === active) continue;

    const found = Option.getOrUndefined(routing.lookup(locale, path, search));

    if (found !== undefined && !found.notFound) return { locale, found };
  }

  return undefined;
};

// SAFETY: Every case built by Route.union is a tagged struct keyed by its definition.
const tagOf = <D extends Definitions>(page: Value<D>) =>
  (page as { readonly _tag: keyof D & string })._tag;

const parseRequest = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
  url: string,
) => {
  const { path, normalized, search } = splitUrl(url);
  const relative = relativePath(normalized, routing.base);

  if (relative === undefined) return { path, search, explicit: undefined, slug: undefined };

  const segment = firstSegment(relative);
  const explicit = routing.localeBySegment.get(segment);
  const slug = explicit === undefined ? relative : relative.slice(segment.length + 1) || "/";

  return { path, search, explicit, slug };
};

const resolveStep = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
  request: ReturnType<typeof parseRequest<L, D>>,
  options?: ResolveOptions<L>,
): Resolution<L, Value<D>> => {
  const { base, defaultLocale } = routing;
  const { path, search, explicit, slug } = request;

  if (slug === undefined) return routing.result.NotFound({ locale: defaultLocale });

  const negotiate = explicit === undefined && routing.prefix === "always";
  const preferred = options?.preferredLocale;

  const active =
    explicit ??
    (negotiate ? (preferred ?? routing.negotiate(options?.acceptLanguage)) : defaultLocale);

  const attempt = routing.lookup(active, slug, search);

  if (Option.isNone(attempt)) return missingPage(routing, active, slug, search);

  const own = attempt.value;

  const translated =
    (own === undefined || own.notFound) && (negotiate || routing.slugRedirect)
      ? findTranslation(routing, active, slug, search)
      : undefined;

  const found = translated?.found ?? own;

  if (found === undefined) return routing.result.NotFound({ locale: active });

  const { route: page, invalid, notFound, redirected } = found;
  const locale = explicit ?? (negotiate ? preferred : undefined) ?? translated?.locale ?? active;
  const canonicalPath = base + routing.localePrefix(locale) + (slug === "/" ? "" : slug) || "/";

  if (notFound || (!redirected && !translated && path === canonicalPath && invalid.length === 0)) {
    return routing.result.Matched({ locale, route: page, notFound });
  }

  const routes = routing.forLocale(locale);
  const fields = routes.routes[tagOf<D>(page)]?.search ?? {};
  const href = Option.liftThrowable(routes.print)(page);

  if (Option.isNone(href)) return missingPage(routing, locale, slug, search);

  return routing.result.Redirect({
    locale,
    route: page,
    location: withUnknownSearch(href.value, search, fields),
    status: negotiate || invalid.length > 0 ? 302 : 301,
    varyAcceptLanguage: negotiate && preferred === undefined,
    invalid,
  });
};

const missingPage = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
  locale: L,
  slug: string,
  search: string,
): Resolution<L, Value<D>> => {
  const match = routing.fallback(locale, slug, search);

  return match === undefined
    ? routing.result.NotFound({ locale })
    : routing.result.Matched({ locale, route: match.route, notFound: true });
};

const resolveUrl = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
  url: string,
  options?: ResolveOptions<L>,
): Resolution<L, Value<D>> => {
  const request = parseRequest(routing, url);
  const first = resolveStep(routing, request, options);

  if (!Predicate.isTagged(first, "Redirect")) return first;

  const visited = new Set([url]);
  let next = first;

  // A callback can generate endlessly changing URLs without revisiting one.
  while (!visited.has(next.location) && visited.size <= 32) {
    visited.add(next.location);
    const target = resolveStep(routing, parseRequest(routing, next.location));

    if (Predicate.isTagged(target, "NotFound") || target.locale !== first.locale) break;

    if (tagOf<D>(target.route) !== tagOf<D>(first.route)) break;

    if (Predicate.isTagged(target, "Matched")) {
      if (!target.notFound) return { ...first, location: next.location, route: target.route };

      break;
    }

    next = target;
  }

  return missingPage(routing, first.locale, request.slug ?? "/", request.search);
};

const originOf = (options: CanonicalOptions): string => trimBase(options.origin);

const links = <L extends string, D extends Definitions>(
  routing: Routing<L, D>,
): Pick<
  LocalizedRouteBase<L, D>,
  "print" | "printPath" | "canonical" | "alternates" | "prerenderPaths" | "switchHref"
> => {
  const { forLocale, defaultLocale, base, locales } = routing;
  const print = (locale: L, page: Value<D>) => forLocale(locale).print(page);
  const printPath = (locale: L, page: Value<D>) => forLocale(locale).printPath(page);

  const canonical = (locale: L, page: Value<D>, options: CanonicalOptions) =>
    originOf(options) + (options.includeSearch ? print(locale, page) : printPath(locale, page));

  return {
    print,
    printPath,
    canonical,
    switchHref: (locale, page, options) =>
      print(
        locale,
        tagOf<D>(page) === forLocale(locale).catchAll ? (options?.onNotFound ?? page) : page,
      ),
    prerenderPaths: (pages) =>
      locales.flatMap((locale) => pages.map((page) => printPath(locale, page))),
    alternates: (page, options) => {
      const available = [...new Set(options.locales ?? locales)];

      const result: Array<Alternate> = available.map((locale) => ({
        hreflang: locale,
        href: canonical(locale, page, options),
      }));

      const fallback = options.xDefault ?? (available.includes(defaultLocale) && defaultLocale);

      if (fallback !== false) {
        const href =
          fallback === "root"
            ? originOf(options) + (base || "/")
            : canonical(fallback, page, options);

        result.push({ hreflang: "x-default", href });
      }

      return result;
    },
  };
};

const localizedConstructor = <L extends string, Args extends ReadonlyArray<unknown>, A>(
  make: (...args: Args) => A,
  href: (locale: L) => (...args: Args) => string,
) =>
  Object.assign((...args: Args) => make(...args), {
    href: (locale: L, ...args: Args) => href(locale)(...args),
  });

/** Browser mounts have independent bases from server resolution and localized links. */
export const union = <
  const L extends string,
  const D extends Definitions,
  const I extends CatalogInheritance = {},
>(
  service: RouteService<L, I>,
  definitions: D & CheckRoutes<D, NoInfer<L>, NoInfer<I>>,
  options: UnionOptions<NoInfer<L>, NoInfer<I>, RouteInput<NoInfer<D>>> = {},
): LocalizedRouteUnion<L, D> => {
  const { locales, defaultLocale, inherits = {} } = service;
  const { prefix = "always", redirects = [], slugRedirect = true } = options;
  const base = normalizeBase(options.base ?? "");
  const localeBySegment = new Map(locales.map((locale) => [locale.toLowerCase(), locale]));

  const localePrefix = (locale: L) =>
    prefix === "except-default" && locale === defaultLocale ? "" : `/${locale.toLowerCase()}`;

  validate(definitions, redirects, locales);

  const routers = new Map<L, Compiled<D>>();

  for (const locale of locales) {
    const segment = localePrefix(locale);

    const foreignPrefix = (path: string) =>
      segment === "" && localeBySegment.has(firstSegment(path));

    routers.set(
      locale,
      buildLocale<D>(
        locale,
        { base, prefix: segment, foreignPrefix },
        inherits,
        definitions,
        redirects,
      ),
    );
  }

  const compiled = (locale: L) => {
    const routes = routers.get(locale);

    if (routes === undefined) throw new Error(`Unsupported locale "${locale}"`);

    return routes;
  };

  const forLocale = (locale: L) => compiled(locale).routes;
  const schema = forLocale(defaultLocale);

  const routing: Routing<L, D> = {
    base,
    prefix,
    locales,
    defaultLocale,
    forLocale: (locale) => compiled(locale).staticUnion,
    localePrefix,
    lookup: (locale, slug, search) => compiled(locale).lookup(slug, search),
    fallback: (locale, slug, search) => compiled(locale).fallback(slug, search),
    result: Data.taggedEnum<Resolution<L, Value<D>>>(),
    localeBySegment,
    slugRedirect,
    negotiate: (input) => service.negotiate(input),
  };

  const sharedSchema: RouteSchema<D> = schema;

  const result: LocalizedRouteBase<L, D> = {
    base,
    prefix,
    locales,
    defaultLocale,
    forLocale,
    localePrefix,
    schema,
    match: schema.match,
    guards: schema.guards,
    isAnyOf: schema.isAnyOf,
    make: (input, opts) => sharedSchema.make(input, opts),
    catchAll: schema.catchAll,
    resolve: (url, opts) => resolveUrl(routing, url, opts),
    ...links(routing),
  };

  for (const tag of Object.keys(definitions)) {
    // SAFETY: The schema and definitions have the same route tags.
    const key = tag as keyof D & string;

    Object.assign(result, {
      [tag]: localizedConstructor(
        schema[key],
        (locale: L) => compiled(locale).staticUnion[key].href,
      ),
    });
  }

  // SAFETY: The loop installs a forwarding constructor and localized href for every tag.
  return result as LocalizedRouteUnion<L, D>;
};
