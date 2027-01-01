import type {
  AllowedCardinalCategories,
  AllowedOrdinalCategories,
  CardinalCategories,
  ExactMatch,
  OrdinalCategories,
  PluralCategory,
} from "./internal/cldr-plurals.ts";
import type { Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Param from "./Param.ts";
import type * as Slot from "./Slot.ts";

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";

import { CatalogDefinitionError, FormattingError, LocalizedModuleError } from "./I18nError.ts";
import * as Ast from "./internal/ast.ts";
import { canonicalJson, sha256Hex } from "./internal/fingerprint.ts";
import { FormatterCacheService, type FormatterCache } from "./internal/format.ts";
import * as Locale from "./Locale.ts";
import * as Translator from "./Translator.ts";

export type {
  AllowedCardinalCategories,
  AllowedOrdinalCategories,
  CardinalCategories,
  ExactMatch,
  OrdinalCategories,
  PluralCategory,
} from "./internal/cldr-plurals.ts";

export type {
  AstNode,
  LeafExpr,
  MessageExpr,
  ParamRef,
  SlotNodeRef,
  SlotTextRef,
  SlotWrapRef,
} from "./internal/ast.ts";

export type { Wrong, WrongKeys } from "./internal/wrong.ts";

export const CatalogMeta = Symbol.for("@kutur-kit/i18n/CatalogMeta/1");

export const PrunedBrand = Symbol.for("@kutur-kit/i18n/PrunedTranslation/1");

export interface PrunedTranslation {
  readonly _tag: "PrunedTranslation";
  readonly [PrunedBrand]: true;
}

/**
 * Sentinel injected by `@kutur-kit/i18n/vite` for locales pruned from a client bundle.
 * Keeps locale lists and parameter/slot schemas intact while skipping unused ASTs.
 */
export const pruned: PrunedTranslation = Object.freeze({
  _tag: "PrunedTranslation" as const,
  [PrunedBrand]: true as const,
});

// An own brand whose value is `true`: a brand key with any other value marks nothing.
const isPrunedValue = <A>(value: A | PrunedTranslation): value is PrunedTranslation =>
  Predicate.isTagged(value, "PrunedTranslation") &&
  Object.getOwnPropertyDescriptor(value, PrunedBrand)?.value === true;

export const isPruned = (value: unknown): value is PrunedTranslation => isPrunedValue(value);

export type MessageSpec<Params extends Param.ParamMap = {}, Slots extends Slot.SlotMap = {}> = {
  readonly description?: string | undefined;
} & (keyof Params extends never
  ? { readonly params?: Params | undefined }
  : { readonly params: Params }) &
  (keyof Slots extends never ? { readonly slots?: Slots | undefined } : { readonly slots: Slots });

export interface MessageBase<Locales extends string = string> {
  readonly _tag: "MessageDef";
  readonly catalogId: string;
  readonly key: string;
  readonly description: string | undefined;
  readonly params: Param.ParamMap;
  readonly slots: Slot.SlotMap;
  readonly asts: Readonly<Record<Locales, ReadonlyArray<Ast.AstNode>>>;
  readonly referencedParams: Readonly<Record<Locales, ReadonlyArray<string>>>;
  readonly referencedSlots: Readonly<Record<Locales, ReadonlyArray<string>>>;
  readonly hasRedacted: boolean;
  readonly hasSlots: boolean;
  readonly "~Locales"?: (locale: Locales) => void;
}

export interface MessageDef<
  Locales extends string = string,
  Params extends Param.ParamMap = {},
  Slots extends Slot.SlotMap = {},
> extends MessageBase<Locales> {
  readonly params: Params;
  readonly slots: Slots;
  readonly "~Params"?: (params: Params) => Params;
  readonly "~Slots"?: (slots: Slots) => Slots;
}

export type AnyMessageDef = MessageBase<never>;

export type EntryMap = Readonly<Record<string, AnyMessageDef>>;

export interface CatalogMetaInfo<L extends string = string, Entries extends EntryMap = EntryMap> {
  readonly id: string;
  readonly locales: ReadonlyArray<L>;
  readonly defaultLocale: L;
  readonly fallbacks?: Locale.FallbackMap | undefined;
  readonly inherits?: Readonly<Record<string, string>> | undefined;
  readonly entries: Entries;
}

export type Catalog<L extends string, Entries extends EntryMap> = Entries & {
  readonly [CatalogMeta]: CatalogMetaInfo<L, Entries>;
};

// oxlint-disable-next-line typescript/no-explicit-any -- CatalogMetaInfo is invariant in L across heterogeneous catalogs
export type AnyCatalog = Catalog<any, EntryMap>;

export const isCatalog = (value: unknown): value is AnyCatalog =>
  Predicate.isObject(value) && Object.hasOwn(value, CatalogMeta);

export const metaOf = <L extends string, Entries extends EntryMap>(
  catalog: Catalog<L, Entries>,
): CatalogMetaInfo<L, Entries> => catalog[CatalogMeta];

export const fingerprint = <L extends string>(
  catalog: Catalog<L, Readonly<Record<string, MessageBase<L>>>>,
  locale: NoInfer<L>,
): string => {
  const { id, entries } = metaOf(catalog);

  // A pruned locale has no text to hash: its fingerprint would be the same for every translation.
  const messages = Object.fromEntries(
    Object.entries(entries).map(([key, message]) => {
      const ast = message.asts[locale];

      if (Ast.isPrunedAst(ast)) {
        throw new FormattingError({
          locale,
          reason: `Cannot fingerprint pruned locale "${locale}".`,
        });
      }

      return [key, { ast, params: message.params, slots: message.slots }];
    }),
  );

  return sha256Hex(canonicalJson({ id, locale, messages }));
};

export interface LocalizedModule<L extends string, T> {
  readonly locales: ReadonlyArray<L>;
  readonly load: (locale: L) => Effect.Effect<T, LocalizedModuleError>;
}

type NumericRef = Ast.ParamRef<string, true, false>;

type EnumRef = Ast.ParamRef<string, false, true, string>;

type AnyRef = Ast.ParamRef<string, boolean, boolean, string>;

type Selector = NumericRef | EnumRef;

type Branch = string | Ast.MessageExpr;

type Cases = Readonly<Record<string, Branch>>;

type LeafValue = AnyRef | Ast.LeafExpr;

type TemplateValue = AnyRef | Ast.SlotNodeRef | Ast.MessageExpr;

export type CatalogCheckKeys<
  T,
  Required extends PropertyKey,
  Allowed extends PropertyKey = Required,
> = [Exclude<Required, keyof T>] extends [never]
  ? [Exclude<keyof T, Allowed>] extends [never]
    ? unknown
    : WrongKeys<"Unexpected keys", Exclude<keyof T, Allowed>>
  : WrongKeys<"Missing required keys", Exclude<Required, keyof T>>;

export type CatalogCheckedCases<
  C extends Cases,
  Keys extends string,
  Extra extends string = never,
> = C & CatalogCheckKeys<C, Keys, Keys | Extra>;

export type CatalogBranchExpr<B> = [B] extends [string | Ast.LeafExpr]
  ? Ast.LeafExpr
  : Ast.MessageExpr;

export type CatalogMatchKeys<T extends ReadonlyArray<Selector>> = {
  readonly [I in keyof T]:
    | "*"
    | (T[I] extends NumericRef ? PluralCategory | ExactMatch : T[I]["~Enum"] & string);
};

export interface MessageBuilder<L extends string> {
  <const Values extends ReadonlyArray<TemplateValue>>(
    strings: TemplateStringsArray,
    ...values: Values
  ): Values[number] extends LeafValue ? Ast.LeafExpr : Ast.MessageExpr;
  readonly text: (value: string) => Ast.LeafExpr;
  readonly plural: <const C extends Cases>(
    ref: NumericRef,
    cases: CatalogCheckedCases<C, CardinalCategories<L>, AllowedCardinalCategories<L> | ExactMatch>,
  ) => CatalogBranchExpr<C[keyof C]>;
  readonly ordinal: <const C extends Cases>(
    ref: NumericRef,
    cases: CatalogCheckedCases<C, OrdinalCategories<L>, AllowedOrdinalCategories<L> | ExactMatch>,
  ) => CatalogBranchExpr<C[keyof C]>;
  readonly select: <V extends string, const C extends Cases>(
    ref: Ast.ParamRef<string, false, true, V>,
    cases: CatalogCheckedCases<C, NoInfer<V>>,
  ) => CatalogBranchExpr<C[keyof C]>;
  readonly match: <
    const T extends readonly [Selector, ...ReadonlyArray<Selector>],
    const CaseList extends ReadonlyArray<readonly [CatalogMatchKeys<NoInfer<T>>, Branch]>,
  >(
    selectors: T,
    cases: CaseList,
  ) => CatalogBranchExpr<CaseList[number][1]>;
}

export type CatalogParamRefs<P extends Param.ParamMap> = {
  readonly [K in keyof P & string]: Ast.ParamRef<
    K,
    P[K]["numeric"],
    P[K]["kind"] extends "enum" ? true : false,
    Param.EnumValuesOf<P[K]>
  >;
};

export type CatalogSlotRefs<S extends Slot.SlotMap> = {
  readonly [K in keyof S & string]: S[K]["kind"] extends "node"
    ? Ast.SlotNodeRef<K>
    : S[K]["kind"] extends "text"
      ? Ast.SlotTextRef<K>
      : Ast.SlotWrapRef<K>;
};

export interface MessageContext<
  L extends string,
  P extends Param.ParamMap,
  S extends Slot.SlotMap,
> {
  readonly m: MessageBuilder<L>;
  readonly p: CatalogParamRefs<P>;
  readonly s: CatalogSlotRefs<S>;
  readonly params: CatalogParamRefs<P>;
  readonly slots: CatalogSlotRefs<S>;
  readonly locale: L;
}

export type MessageDefinition<L extends string, P extends Param.ParamMap, S extends Slot.SlotMap> =
  | (keyof S extends never ? string : never)
  | ((ctx: MessageContext<L, P, S>) => Ast.MessageExpr);

type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;

type SingleDefault<D extends string> = D &
  (IsUnion<D> extends true ? Wrong<"Default locale must be a single literal locale"> : unknown);

export type CatalogInheritance = Readonly<Record<string, string | undefined>>;

export type CatalogInheritedKeys<I> = {
  [K in keyof I]-?: {} extends Pick<I, K> ? never : undefined extends I[K] ? never : K;
}[keyof I];

export type CatalogBaseLocales<L extends string, I> = Exclude<L, CatalogInheritedKeys<I>>;

export type CatalogByLocale<L extends string, I, A> = Readonly<
  Record<CatalogBaseLocales<L, I>, A>
> &
  Partial<Readonly<Record<Extract<L, CatalogInheritedKeys<I>>, A>>>;

export type CatalogDefinitions<
  L extends string,
  I,
  P extends Param.ParamMap,
  S extends Slot.SlotMap,
> = {
  readonly [K in CatalogBaseLocales<L, I>]: MessageDefinition<K, P, S>;
} & { readonly [K in Extract<L, CatalogInheritedKeys<I>>]?: MessageDefinition<K, P, S> };

export type CatalogEntry<L extends string, I> = MessageBase<L> | CatalogByLocale<L, I, string>;

export type CatalogEntriesOf<L extends string, T> = {
  readonly [K in keyof T]: T[K] extends {
    readonly _tag: "MessageDef";
    readonly params: infer P extends Param.ParamMap;
    readonly slots: infer S extends Slot.SlotMap;
  }
    ? MessageDef<L, P, S>
    : MessageDef<L>;
};

export type CatalogParamsOf<T> = T extends { readonly params?: infer P }
  ? Exclude<P, undefined> extends infer Q extends Param.ParamMap
    ? [Q] extends [never]
      ? {}
      : Q
    : {}
  : {};

export type CatalogSlotsOf<T> = T extends { readonly slots?: infer S }
  ? Exclude<S, undefined> extends infer Q extends Slot.SlotMap
    ? [Q] extends [never]
      ? {}
      : Q
    : {}
  : {};

export type CatalogDefaultEntries<D extends string, T> = {
  readonly [K in keyof T]:
    | string
    | ({ readonly [F in keyof T[K]]: T[K][F] } & Spec & {
          readonly message: MessageDefinition<D, CatalogParamsOf<T[K]>, CatalogSlotsOf<T[K]>>;
        });
};

export type CatalogSchemaEntries<D extends string, T> = {
  readonly [K in keyof T]: MessageDef<D, CatalogParamsOf<T[K]>, CatalogSlotsOf<T[K]>>;
};

export type CatalogTranslations<L extends string, T extends EntryMap> = {
  readonly [K in keyof T]: MessageDefinition<L, T[K]["params"], T[K]["slots"]>;
};

export interface LocaleTranslations<L extends string, T extends EntryMap> {
  readonly locale: L;
  readonly catalogId: string;
  readonly asts: { readonly [K in keyof T]: ReadonlyArray<Ast.AstNode> };
}

export type CatalogTranslationMap<L extends string, I, T extends EntryMap> = {
  readonly [K in CatalogBaseLocales<L, I>]: LocaleTranslations<K, T>;
} & { readonly [K in Extract<L, CatalogInheritedKeys<I>>]?: LocaleTranslations<K, T> };

export type CatalogLoader<A = unknown> = () => Promise<A>;

export interface CatalogAuthoring<L extends string, D extends L, I extends CatalogInheritance> {
  readonly message: <const M extends Spec, const Keys extends string>(
    spec: M,
    definitions: Record<Keys, string | CallableFunction> &
      CatalogDefinitions<L, I, CatalogParamsOf<M>, CatalogSlotsOf<M>> &
      CatalogCheckKeys<Record<Keys, string | CallableFunction>, CatalogBaseLocales<L, I>, L>,
  ) => MessageDef<L, CatalogParamsOf<M>, CatalogSlotsOf<M>>;
  readonly catalog: <const T extends Dictionary<CatalogEntry<L, I>>>(
    id: string,
    entries: T & {
      readonly [K in keyof T]: T[K] extends AnyMessageDef
        ? unknown
        : CatalogCheckKeys<T[K], CatalogBaseLocales<L, I>, L>;
    },
  ) => Catalog<L, CatalogEntriesOf<L, T>>;
  readonly defineCatalog: <const T extends Dictionary<unknown>>(
    id: string,
    entries: CatalogDefaultEntries<D, T>,
  ) => Catalog<D, CatalogSchemaEntries<D, T>>;
  readonly localeTranslations: <
    T extends EntryMap,
    const Target extends Exclude<L, D>,
    const Keys extends string,
  >(
    base: Catalog<D, T>,
    target: Target,
    translations: Record<Keys, string | CallableFunction> &
      CatalogTranslations<NoInfer<Target>, NoInfer<T>> &
      CatalogCheckKeys<Record<Keys, string | CallableFunction>, keyof T>,
  ) => LocaleTranslations<Target, T>;
  readonly assembleCatalog: <
    T extends EntryMap,
    const U extends CatalogTranslationMap<Exclude<L, D>, I, T>,
  >(
    base: Catalog<D, T>,
    translations: U & CatalogCheckKeys<U, CatalogBaseLocales<Exclude<L, D>, I>, Exclude<L, D>>,
  ) => Catalog<L, CatalogEntriesOf<L, T>>;
  readonly localizedModule: <const T extends CatalogByLocale<L, I, CatalogLoader>>(
    loaders: T & CatalogCheckKeys<T, CatalogBaseLocales<L, I>, L>,
  ) => LocalizedModule<L, Awaited<ReturnType<Extract<T[keyof T], CatalogLoader>>>>;
}

export interface CatalogService<
  Self,
  Key extends string,
  Locales extends readonly [string, ...ReadonlyArray<string>],
  Default extends Locales[number],
  Inherits extends CatalogInheritance,
>
  extends
    Context.ServiceClass<Self, Key, Translator.Translator<Locales[number]>>,
    CatalogAuthoring<Locales[number], Default, Inherits> {
  readonly locales: Locales;
  readonly defaultLocale: Default;
  readonly inherits: Inherits;
  readonly fallbacks: Locale.FallbackMap | undefined;
  readonly resolve: (hint: string | undefined) => Locales[number];
  readonly negotiate: (acceptLanguage: string | undefined) => Locales[number];
  readonly forLocale: (
    locale: Locales[number],
    options?: { readonly cache?: FormatterCache },
  ) => Translator.Translator<Locales[number]>;
  readonly layer: (locale: Locales[number]) => Layer.Layer<Self | Locale.CurrentLocale>;
  readonly withLocale: (
    locale: Locales[number],
  ) => <A, E, R>(
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E, Exclude<R, Self | Locale.CurrentLocale>>;
  readonly translator: Effect.Effect<Translator.Translator<Locales[number]>, never, Self>;
  readonly text: <P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: Translator.TextMessage<Locales[number], P, S>,
    ...args: Translator.TextArgs<NoInfer<P>>
  ) => Effect.Effect<Translator.Result<P, string>, FormattingError, Self>;
  readonly rich: <Out, P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: MessageDef<Locales[number], P, S>,
    ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
  ) => Effect.Effect<Translator.Result<P, Translator.RichOutput<S, Out>>, FormattingError, Self>;
  readonly renderText: <P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: MessageDef<Locales[number], P, S>,
    ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, string>
  ) => Effect.Effect<Translator.Result<P, string>, FormattingError, Self>;
}

const fail = (catalog: string, reason: string): never => {
  throw new CatalogDefinitionError({ catalog, reason });
};

type RuntimeMessage = MessageBase<string>;

const Node = Data.taggedEnum<Ast.AstNode | RuntimeMessage>();

const expression = (nodes: ReadonlyArray<Ast.AstNode>): Ast.MessageExpr =>
  Ast.makeExpr(nodes, !Ast.containsSlots(nodes));

const template = (strings: TemplateStringsArray, ...values: ReadonlyArray<TemplateValue>) => {
  const nodes: Array<Ast.AstNode> = [];

  for (const [i, text] of strings.entries()) {
    nodes.push(Node.Text({ value: text }));

    if (i === values.length) continue;
    const value = values[i];

    if (Ast.isMessageExpr(value)) nodes.push(...Ast.nodesOf(value));
    else if (Ast.isSymbolicRef(value) && value[Ast.RefBrand] === "param") {
      nodes.push(Object.freeze(Node.Param({ name: value.name })));
    } else if (Ast.isSymbolicRef(value) && value[Ast.RefBrand] === "slot-node") {
      nodes.push(Object.freeze(Node.SlotNode({ name: value.name })));
    } else fail("<message>", "Interpolate a parameter, slot or message expression.");
  }

  return expression(Ast.mergeAdjacentText(nodes));
};

const branches = (cases: Cases) =>
  Object.freeze(
    Object.fromEntries(Object.entries(cases).map(([key, body]) => [key, Ast.nodesOf(body)])),
  );

const plural = (kind: "cardinal" | "ordinal") => (ref: NumericRef, cases: Cases) =>
  expression([Object.freeze(Node.Plural({ kind, param: ref.name, cases: branches(cases) }))]);

const builder = Object.freeze(
  Object.assign(template, {
    text: (value: string) => Ast.makeExpr(Ast.nodesOf(value), true),
    plural: plural("cardinal"),
    ordinal: plural("ordinal"),
    select: (ref: EnumRef, cases: Cases) =>
      expression([Object.freeze(Node.Select({ param: ref.name, cases: branches(cases) }))]),
    match: (
      selectors: ReadonlyArray<Selector>,
      cases: ReadonlyArray<readonly [ReadonlyArray<string>, Branch]>,
    ) =>
      expression([
        Object.freeze(
          Node.Match({
            selectors: selectors.map((ref): Ast.MatchSelector => ({
              param: ref.name,
              kind: ref.numeric ? "cardinal" : "select",
            })),
            cases: cases.map(([keys, body]) => ({ keys: [...keys], body: Ast.nodesOf(body) })),
          }),
        ),
      ]),
  }),
);

type Spec = {
  readonly params?: Param.ParamMap | undefined;
  readonly slots?: Slot.SlotMap | undefined;
  readonly description?: string | undefined;
};

type RuntimeDefinition = string | ((ctx: never) => Ast.MessageExpr);

const compile = (
  catalog: string,
  key: string,
  locale: string,
  spec: Spec,
  definition: RuntimeDefinition,
): ReadonlyArray<Ast.AstNode> => {
  if (isPrunedValue(definition)) return Ast.PRUNED_AST;

  if (Predicate.isString(definition)) {
    if (Object.keys(spec.slots ?? {}).length > 0) fail(catalog, "Rich messages require a builder.");

    return Ast.nodesOf(definition);
  }

  if (!Predicate.isFunction(definition))
    return fail(catalog, "Expected text or a message builder.");

  const p = Object.fromEntries(
    Object.entries(spec.params ?? {}).map(([name, def]) => [
      name,
      Ast.makeParamRef(catalog, key, name, def.numeric, def.selectable),
    ]),
  );

  const s = Object.fromEntries<Ast.SlotNodeRef | Ast.SlotTextRef | Ast.SlotWrapRef>(
    Object.entries(spec.slots ?? {}).map(([name, def]) => {
      switch (def.kind) {
        case "node":
          return [name, Ast.makeSlotNodeRef(catalog, key, name)];
        case "text":
          return [name, Ast.makeSlotTextRef(catalog, key, name)];
        case "wrap":
          return [name, Ast.makeSlotWrapRef(catalog, key, name)];
      }
    }),
  );

  const context = { m: builder, p, s, params: p, slots: s, locale };

  // SAFETY: Each reference was built from the corresponding declaration in this callback's spec.
  const invoke = definition as (ctx: typeof context) => Ast.MessageExpr;

  const result = invoke(context);

  if (!Ast.isMessageExpr(result))
    return fail(catalog, "A message builder must return a message expression.");

  return Ast.nodesOf(result);
};

type Asts = Readonly<Record<string, ReadonlyArray<Ast.AstNode>>>;

type Dictionary<T> = Readonly<Record<string, T>>;

const own = <A>(id: string, record: Dictionary<A>, key: string): A => {
  const value = Object.hasOwn(record, key) ? record[key] : undefined;

  return value === undefined ? fail(id, "Missing key " + key) : value;
};

interface TaggedMessage {
  readonly _tag: "MessageDef";
}

const castMessage = <L extends string, P extends Param.ParamMap, S extends Slot.SlotMap>(
  value: TaggedMessage,
): MessageDef<L, P, S> =>
  // SAFETY: build and compile preserve the spec's params, slots and resolved locale keys.
  value as MessageDef<L, P, S>;

const makeMessage = <
  L extends string = string,
  P extends Param.ParamMap = Param.ParamMap,
  S extends Slot.SlotMap = Slot.SlotMap,
>(
  catalogId: string,
  key: string,
  locales: ReadonlyArray<string>,
  spec: Spec,
  asts: Asts,
): MessageDef<L, P, S> => {
  const params = Object.freeze({ ...spec.params });
  const slots = Object.freeze({ ...spec.slots });

  const references = (collect: (nodes: ReadonlyArray<Ast.AstNode>) => ReadonlySet<string>) =>
    Object.freeze(
      Object.fromEntries(
        locales.map((locale) => [
          locale,
          Object.freeze([...collect(own(catalogId, asts, locale))]),
        ]),
      ),
    );

  for (const locale of locales) {
    const ast = own(catalogId, asts, locale);

    if (Ast.isPrunedAst(ast)) continue;

    const error = Ast.validateAst(ast, {
      catalog: catalogId,
      key,
      locale,
      params,
      slots,
    });

    if (error !== undefined) throw error;
  }

  return castMessage<L, P, S>(
    Object.freeze(
      Node.MessageDef({
        catalogId,
        key,
        description: spec.description,
        params,
        slots,
        asts: Object.freeze(asts),
        referencedParams: references(Ast.collectReferencedParams),
        referencedSlots: references(Ast.collectReferencedSlots),
        hasRedacted: Object.values(params).some((param) => param.redacted),
        hasSlots: Object.keys(slots).length > 0,
      }),
    ),
  );
};

const makeCatalog = <L extends string, Entries extends EntryMap>(
  meta: CatalogMetaInfo<L, Entries>,
): Catalog<L, Entries> => {
  const catalog = { ...meta.entries };
  Object.defineProperty(catalog, CatalogMeta, { value: Object.freeze(meta) });

  // SAFETY: defineProperty added the metadata without exposing it in Object.keys.
  return Object.freeze(catalog) as Catalog<L, Entries>;
};

const checkKeys = <T extends object>(
  catalog: string,
  entries: T,
  required: ReadonlyArray<string>,
  allowed = required,
) => {
  for (const name of required) {
    if (!Object.hasOwn(entries, name)) fail(catalog, "Missing key " + name);
  }

  for (const name of Object.keys(entries)) {
    if (!allowed.includes(name)) fail(catalog, "Unexpected key " + name);
  }
};

const validateConfig = (
  key: string,
  locales: ReadonlyArray<string>,
  defaultLocale: string,
  inherits: CatalogInheritance,
) => {
  if (!locales.includes(defaultLocale)) {
    fail(key, "The default locale must belong to a nonempty locale list.");
  }

  if (new Set(locales).size !== locales.length) fail(key, "Duplicate locale.");

  if (
    !locales.every(
      (locale) => Predicate.isString(locale) && Locale.canonicalizeLocaleTag(locale) === locale,
    )
  ) {
    fail(key, "Expected a canonical BCP-47 locale.");
  }

  for (const source of Object.keys(inherits)) {
    if (source === defaultLocale || !locales.includes(source))
      fail(key, "Invalid inheriting locale.");
    const seen = new Set<string>();
    let locale = source;

    while (Object.hasOwn(inherits, locale)) {
      if (seen.has(locale)) fail(key, "Locale inheritance cycle.");
      seen.add(locale);
      const target = inherits[locale];

      if (target === undefined || !locales.includes(target))
        return fail(key, "Invalid inheritance target.");
      locale = target;
    }
  }
};

const wrapRender = <L extends string, A>(
  locale: L,
  run: () => A,
): Effect.Effect<A, FormattingError> =>
  Effect.try({
    try: run,
    catch: (error) =>
      error instanceof FormattingError
        ? error
        : new FormattingError({ locale, reason: "Could not render message." }),
  });

const authoring = <L extends string, D extends L, I extends CatalogInheritance>(
  locales: ReadonlyArray<L>,
  defaultLocale: D,
  inherits: I,
  fallbacks: Locale.FallbackMap | undefined,
): CatalogAuthoring<L, D, I> => {
  const required = locales.filter((locale) => !Object.hasOwn(inherits, locale));
  const other = locales.filter((locale) => locale !== defaultLocale);

  const resolveEntry = <A>(catalog: string, map: Dictionary<A>, locale: string): A => {
    let source = locale;

    while (!Object.hasOwn(map, source)) {
      if (!Object.hasOwn(inherits, source))
        return fail(catalog, "Missing translation for " + source);
      source = own(catalog, inherits, source) ?? fail(catalog, "Missing parent locale.");
    }

    return own(catalog, map, source);
  };

  const complete = <T extends EntryMap>(id: string, entries: EntryMap): Catalog<L, T> =>
    makeCatalog({
      id,
      entries: Object.freeze(castEntries<T>(entries)),
      locales,
      defaultLocale,
      // SAFETY: validateConfig ensures every declared target is a supported locale.
      inherits: inherits as Dictionary<string>,
      fallbacks,
    });

  const build = (
    id: string,
    key: string,
    spec: Spec,
    definitions: Dictionary<RuntimeDefinition>,
  ) => {
    checkKeys(id, definitions, required, locales);

    const compiled = Object.fromEntries(
      Object.entries(definitions).map(([locale, entry]) => [
        locale,
        compile(id, key, locale, spec, entry),
      ]),
    );

    const asts = Object.fromEntries(
      locales.map((locale) => [locale, resolveEntry(id, compiled, locale)]),
    );

    return makeMessage(id, key, locales, spec, asts);
  };

  const castEntries = <Entries extends EntryMap>(entries: EntryMap): Entries =>
    // SAFETY: Each message retains its key, resolved locales and original parameter/slot schema.
    entries as Entries;

  const message: CatalogAuthoring<L, D, I>["message"] = (spec, definitions) =>
    // SAFETY: CatalogDefinitions enforces string or message builder functions for every locale key.
    castMessage(build("<message>", "", spec, definitions as Dictionary<RuntimeDefinition>));

  const catalog: CatalogAuthoring<L, D, I>["catalog"] = (id, entries) => {
    const stamped = Object.fromEntries(
      Object.entries(entries).map(([key, entry]) => {
        if (Predicate.isTagged(entry, "MessageDef")) {
          return [key, makeMessage(id, key, locales, entry, entry.asts)];
        }

        // SAFETY: The only other entry form is a locale map of shorthand strings.
        return [key, build(id, key, {}, entry as Dictionary<string>)];
      }),
    );

    return complete(id, stamped);
  };

  const defineCatalog: CatalogAuthoring<L, D, I>["defineCatalog"] = (id, entries) => {
    const defaults = Object.fromEntries(
      Object.entries<string | PrunedTranslation | (Spec & { readonly message: RuntimeDefinition })>(
        entries,
      ).map(([key, entry]) => {
        const isDirect = Predicate.isString(entry) || isPrunedValue(entry);
        const spec = isDirect ? {} : entry;
        // SAFETY: isPruned and Predicate.isString narrow direct entries to RuntimeDefinition.
        const body = (isDirect ? entry : entry.message) as RuntimeDefinition;
        const nodes = compile(id, key, defaultLocale, spec, body);

        return [key, makeMessage(id, key, [defaultLocale], spec, { [defaultLocale]: nodes })];
      }),
    );

    return makeCatalog({
      id,
      locales: [defaultLocale],
      defaultLocale,
      entries: castEntries(defaults),
    });
  };

  const localeTranslations: CatalogAuthoring<L, D, I>["localeTranslations"] = (
    base,
    target,
    translations,
  ) => {
    const { id, entries } = metaOf(base);

    if (!other.includes(target)) fail(id, "Invalid translation locale.");
    checkKeys(id, translations, Object.keys(entries));

    const asts = Object.fromEntries(
      Object.entries<AnyMessageDef>(entries).map(([key, entry]) => {
        const nodes = compile(
          id,
          key,
          target,
          entry,
          // SAFETY: CatalogTranslations maps every catalog message key to a RuntimeDefinition.
          own<RuntimeDefinition>(id, translations as Dictionary<RuntimeDefinition>, key),
        );

        const error = Ast.validateAst(nodes, {
          catalog: id,
          key,
          locale: target,
          params: entry.params,
          slots: entry.slots,
        });

        if (error !== undefined) throw error;

        return [key, nodes];
      }),
    );

    // SAFETY: checkKeys verified every entry is translated exactly once.
    return {
      locale: target,
      catalogId: id,
      asts: asts as LocaleTranslations<typeof target, typeof entries>["asts"],
    };
  };

  const assembleCatalog: CatalogAuthoring<L, D, I>["assembleCatalog"] = (base, translations) => {
    const { id, entries } = metaOf(base);
    checkKeys(
      id,
      translations,
      required.filter((locale) => locale !== defaultLocale),
      other,
    );

    const byLocale: Record<string, Asts> = {};
    byLocale[defaultLocale] = Object.fromEntries(
      Object.entries<AnyMessageDef>(entries).map(([key, entry]) => [
        key,
        own(id, entry.asts, defaultLocale),
      ]),
    );

    for (const [locale, translation] of Object.entries<
      LocaleTranslations<string, EntryMap> | PrunedTranslation
    >(translations)) {
      if (isPrunedValue(translation)) {
        byLocale[locale] = Object.fromEntries(
          Object.keys(entries).map((key) => [key, Ast.PRUNED_AST]),
        );

        continue;
      }

      if (translation.catalogId !== id || translation.locale !== locale)
        fail(id, "Mismatched translation.");
      checkKeys(id, translation.asts, Object.keys(entries));
      byLocale[locale] = translation.asts;
    }

    const merged = Object.fromEntries(
      Object.entries<AnyMessageDef>(entries).map(([key, entry]) => {
        const asts = Object.fromEntries(
          locales.map((locale) => [locale, own(id, resolveEntry(id, byLocale, locale), key)]),
        );

        return [key, makeMessage(id, key, locales, entry, asts)];
      }),
    );

    return complete(id, merged);
  };

  const localizedModule: CatalogAuthoring<L, D, I>["localizedModule"] = (loaders) => {
    checkKeys("<module>", loaders, required, locales);

    return {
      locales,
      load: (locale) => {
        const loader = resolveEntry<CatalogLoader | PrunedTranslation>("<module>", loaders, locale);

        if (isPrunedValue(loader)) {
          return Effect.fail(
            new LocalizedModuleError({
              locale,
              reason: `Localized module for "${locale}" was pruned from this bundle.`,
            }),
          );
        }

        return Effect.tryPromise({
          // SAFETY: Non-pruned entries are caller loader functions for this locale.
          try: () => loader() as Promise<never>,
          catch: () =>
            new LocalizedModuleError({ locale, reason: "Could not load localized module." }),
        });
      },
    };
  };

  return { message, catalog, defineCatalog, localeTranslations, assembleCatalog, localizedModule };
};

export const Service =
  <Self>() =>
  <
    const Key extends string,
    const Locales extends readonly [string, ...ReadonlyArray<string>],
    const Default extends Locales[number],
    const Inherits extends Partial<Record<Exclude<Locales[number], Default>, Locales[number]>> = {},
  >(
    key: Key,
    config: {
      readonly locales: Locales;
      readonly default: SingleDefault<Default>;
      readonly inherits?: Inherits;
      readonly fallbacks?: Locale.FallbackMap;
    },
  ): CatalogService<Self, Key, Locales, Default, Inherits> => {
    type L = Locales[number];

    // SAFETY: Copying and freezing preserves the exact locale tuple and its order.
    const locales = Object.freeze([...config.locales] as const) as Locales;
    const defaultLocale = config.default;
    // SAFETY: Absent inheritance corresponds to the empty default map.
    const inherits = Object.freeze({ ...config.inherits }) as Inherits;
    const fallbacks = config.fallbacks;
    validateConfig(key, locales, defaultLocale, inherits);

    const ServiceKey = Context.Service<Self, Translator.Translator<L>>()(key);
    const translator = Effect.service(ServiceKey);

    const forLocale = (locale: L, options?: { readonly cache?: FormatterCache }) =>
      Translator.makeTranslator<L>(locale, options);

    const layer = (locale: L): Layer.Layer<Self | Locale.CurrentLocale> =>
      Layer.effectContext(
        Effect.contextWith((context) => {
          // Effect memoizes reference defaults. Only share an explicitly supplied cache across layers.
          const cache = Context.getOrUndefined(context, FormatterCacheService);
          const instance = forLocale(locale, cache === undefined ? undefined : { cache });

          return Effect.succeed(
            Context.add(Context.make(ServiceKey, instance), Locale.CurrentLocale, {
              // SAFETY: validateConfig checked every configured locale for canonical spelling.
              locale: locale as Locale.LocaleTag,
              dir: instance.dir,
            }),
          );
        }),
      );

    const withLocale =
      (locale: L) =>
      <A, E, R>(
        effect: Effect.Effect<A, E, R>,
      ): Effect.Effect<A, E, Exclude<R, Self | Locale.CurrentLocale>> =>
        Effect.provide(effect, layer(locale));

    const text = <P extends Param.ParamMap, S extends Slot.SlotMap>(
      message: Translator.TextMessage<L, P, S>,
      ...args: Translator.TextArgs<NoInfer<P>>
    ) =>
      Effect.flatMap(translator, (t) => wrapRender(t.locale, () => t.text<P, S>(message, ...args)));

    const rich = <Out, P extends Param.ParamMap, S extends Slot.SlotMap>(
      message: MessageDef<L, P, S>,
      ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
    ) =>
      Effect.flatMap(translator, (t) =>
        wrapRender(t.locale, () => t.rich<Out, P, S>(message, ...args)),
      );

    const renderText = <P extends Param.ParamMap, S extends Slot.SlotMap>(
      message: MessageDef<L, P, S>,
      ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, string>
    ) =>
      Effect.flatMap(translator, (t) =>
        wrapRender(t.locale, () => t.renderText<P, S>(message, ...args)),
      );

    const negotiate = (acceptLanguage: string | undefined): L =>
      Locale.negotiate(acceptLanguage, locales, { default: defaultLocale, fallbacks });

    const resolve = (hint: string | undefined): L => {
      const locale = hint === undefined ? undefined : Locale.canonicalizeLocaleTag(hint);

      return locale === undefined ? defaultLocale : negotiate(locale);
    };

    return Object.assign(ServiceKey, {
      locales,
      defaultLocale,
      inherits,
      fallbacks,
      resolve,
      negotiate,
      forLocale,
      layer,
      withLocale,
      translator,
      text,
      rich,
      renderText,
      ...authoring<L, Default, Inherits>(locales, defaultLocale, inherits, fallbacks),
    });
  };
