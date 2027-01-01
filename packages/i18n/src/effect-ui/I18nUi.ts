/**
 * A catalog's translator as shared state of effect/ui.
 *
 * ```ts
 * export const AppUi = I18nUi.make(AppI18n);
 *
 * const Greeting = Html.component({
 *   name: "Greeting",
 *   model: Schema.Null,
 *   message: Schema.Never,
 *   reads: { i18n: AppUi.key },
 * }).make({
 *   init: () => null,
 *   update: ($) => $.model,
 *   view: (h) => h.p.children(h.reads.i18n.view(h, messages.greeting)),
 * });
 *
 * // The root hosts the translator and the reading direction, from its own props.
 * const App = Shell.pipe(
 *   Component.provide([...AppUi.provide((props: { readonly locale: "en" | "pl" }) => props.locale)]),
 * );
 * ```
 *
 * A reader renders again when the locale changes and at no other time: the binding keeps one
 * translator per locale, so the value a provider shares is the same object between renders.
 */

import type * as Catalog from "../Catalog.ts";
import type * as Param from "../Param.ts";
import type * as Slot from "../Slot.ts";
import type * as View from "effect/ui/View";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";
import * as Component from "effect/ui/Component";
import * as DirectionProvider from "effect/ui/kit/DirectionProvider";

import * as Locale from "../Locale.ts";
import * as Translator from "../Translator.ts";

/** What a rich slot returns for a view, and what a rendered message holds: a child of an element. */
export type ViewPart<Msg, R = never> = View.Content<Msg, R> | string | false | null | undefined;

/**
 * The children `view` renders a message to. A message without slots renders to text alone.
 */
export type UiRichOutput<S extends Slot.SlotMap, Msg, R> =
  Slot.HasSlots<S> extends true ? ReadonlyArray<ViewPart<Msg, R>> : ReadonlyArray<string>;

export const UiTranslatorBrand = Symbol.for("@kutur-kit/i18n/UiTranslator/1");

export const SlotChildrenBrand = Symbol.for("@kutur-kit/i18n/SlotChildren/1");

/**
 * What the children given to a `wrap` slot require. They hold what the slots nested in the wrap
 * returned, so they are of use only in what the handler returns to `view`, which takes this
 * requirement off and puts every slot's own in its place. Nothing provides it: children kept
 * for another place leave it on the component.
 */
export interface SlotChildrenRequirement {
  readonly [SlotChildrenBrand]: true;
}

type UnionKeys<T> = T extends unknown ? keyof T : never;

type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;

type UnionToIntersection<U> = (U extends unknown ? (x: U) => void : never) extends (
  x: infer I,
) => void
  ? I
  : never;

type AllParamsInput<P extends Param.ParamMap> = (IsUnion<P> extends true
  ? UnionToIntersection<P extends Param.ParamMap ? Param.ParamsInput<P> : never>
  : Param.ParamsInput<P>) & {};

type UiSlotPart<Msg> = View.Children<Msg>[number];

type UiSlotHandler<D, Msg> =
  D extends Slot.SlotDef<"node">
    ? UiSlotPart<Msg>
    : D extends Slot.SlotDef<"text">
      ? (label: string) => UiSlotPart<Msg>
      : D extends Slot.SlotDef<"wrap">
        ? (children: ReadonlyArray<ViewPart<Msg, SlotChildrenRequirement>>) => UiSlotPart<Msg>
        : never;

type SingleUiSlots<S extends Slot.SlotMap, Msg> = {
  readonly [K in keyof S]: UiSlotHandler<S[K], Msg>;
};

export type UiSlotsConstraint<S extends Slot.SlotMap, Msg> = (IsUnion<S> extends true
  ? UnionToIntersection<S extends Slot.SlotMap ? SingleUiSlots<S, Msg> : never>
  : SingleUiSlots<S, Msg>) & {};

type LastSignature<H> = H extends (...args: infer Args) => infer Out
  ? (...args: Args) => Out
  : never;

// A conditional type infers from the last call signature alone, while a call takes the first
// that fits. The last signature, with the handler's properties, stands for the handler only
// when it is assignable to every signature.
type HasOverloads<H> = 0 extends 1 & H
  ? false
  : [LastSignature<H> & Pick<H, keyof H>] extends [H]
    ? false
    : true;

// What any of the last four call signatures returns. A handler with one signature gives it four
// times. `HasOverloads` passes overloads that accept the last signature, which may still return
// builders of other requirements: this reads those of up to four.
type HandlerOutput<H> = H extends {
  (...args: never): infer O1;
  (...args: never): infer O2;
  (...args: never): infer O3;
  (...args: never): infer O4;
}
  ? O1 | O2 | O3 | O4
  : never;

type SlotKindAt<S extends Slot.SlotMap, K> = S extends unknown
  ? K extends keyof S
    ? S[K]["kind"]
    : never
  : never;

type OverloadedSlots<S extends Slot.SlotMap, Slots> = {
  readonly [K in keyof Slots]: [SlotKindAt<S, K>] extends ["node"]
    ? never
    : HasOverloads<Slots[K]> extends true
      ? K
      : never;
}[keyof Slots];

/**
 * Refuses `text` and `wrap` handlers with overloads: the requirements of what one returns would
 * be read from one signature and the handler called by another.
 *
 * It joins the options and not `slots` itself, which has to stay the contextual type of
 * unannotated handlers: a type that reads the handlers cannot also give them their parameters.
 */
export type UiSlotsChecked<S extends Slot.SlotMap, Slots> = [OverloadedSlots<S, Slots>] extends [
  never,
]
  ? unknown
  : Catalog.WrongKeys<"A slot handler has one call signature", OverloadedSlots<S, Slots>>;

/**
 * What the slots of a message require, less {@link SlotChildrenRequirement}: the children of a
 * `wrap` are what other slots returned, and those count for themselves.
 */
export type UiSlotsRequirements<S extends Slot.SlotMap, Slots> = S extends unknown
  ? Exclude<
      {
        readonly [K in keyof S & keyof Slots]: S[K] extends Slot.SlotDef<"node">
          ? View.Requirements<Slots[K]>
          : View.Requirements<HandlerOutput<Slots[K]>>;
      }[keyof S & keyof Slots],
      SlotChildrenRequirement
    >
  : never;

export type UiViewArgs<P extends Param.ParamMap, S extends Slot.SlotMap, Slots> = [
  UnionKeys<P>,
] extends [never]
  ? [UnionKeys<S>] extends [never]
    ? [options?: { readonly params?: never; readonly slots?: never }]
    : [options: { readonly slots: Slots } & UiSlotsChecked<S, Slots>]
  : [UnionKeys<S>] extends [never]
    ? [options: { readonly params: AllParamsInput<P> }]
    : [
        options: { readonly params: AllParamsInput<P>; readonly slots: Slots } & UiSlotsChecked<
          S,
          Slots
        >,
      ];

/**
 * A translator with `view`, which renders a message to the children of an element.
 *
 * ```ts
 * h.p.children(
 *   t.view(h, messages.terms, { slots: { link: (children) => h.a.attr("href", "/terms").children(children) } }),
 * )
 * ```
 *
 * `h` gives the message type of the view. What the slots require joins the element's
 * requirements, including unannotated `text` and `wrap` handlers. A message with a redacted
 * parameter renders to a `Redacted`, which is no child of an element: unwrap it where the secret
 * may show.
 */
export interface UiTranslator<L extends string> extends Translator.Translator<L> {
  readonly [UiTranslatorBrand]: true;
  readonly view: <
    Msg,
    P extends Param.ParamMap,
    S extends Slot.SlotMap,
    Slots extends UiSlotsConstraint<NoInfer<S>, Msg> = UiSlotsConstraint<NoInfer<S>, Msg>,
  >(
    h: View.HelperBase<Msg, unknown>,
    message: Catalog.MessageDef<L, P, S>,
    ...args: UiViewArgs<NoInfer<P>, NoInfer<S>, Slots>
  ) => Translator.Result<P, UiRichOutput<S, Msg, UiSlotsRequirements<NoInfer<S>, Slots>>>;
}

// Both look for an own brand whose value is `true`: a brand key with any other value marks
// nothing.
export const isUiTranslator = (u: unknown): u is UiTranslator<string> =>
  Predicate.isObject(u) && Object.getOwnPropertyDescriptor(u, UiTranslatorBrand)?.value === true;

const isWrapped = <L extends string>(
  translator: Translator.Translator<L>,
): translator is UiTranslator<L> =>
  Object.getOwnPropertyDescriptor(translator, UiTranslatorBrand)?.value === true;

/**
 * Adds `view` to any translator, such as a pseudo-locale or a test one. A `UiTranslator` is
 * returned as it is.
 */
export const fromTranslator = <L extends string>(
  translator: Translator.Translator<L>,
): UiTranslator<L> => {
  if (isWrapped(translator)) return translator;

  const viewImpl = <Msg, P extends Param.ParamMap, S extends Slot.SlotMap>(
    _h: View.HelperBase<Msg, unknown>,
    message: Catalog.MessageDef<L, P, S>,
    ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, UiSlotPart<Msg>>
  ) => translator.richFor<UiSlotPart<Msg>>()(message, ...args);

  // SAFETY: UiViewArgs matches RichArgs for the message's params and slots. UiSlotsRequirements
  // is what the handlers' results require: UiViewArgs refuses a handler whose signatures return
  // differently, and the children of a wrap are the results of other handlers.
  const view = viewImpl as UiTranslator<L>["view"];

  // Each member is read from `translator` and called on it. A spread would copy none of the
  // getters and methods of a class, and a method taken off its object loses its receiver.
  const wrapped: UiTranslator<L> = {
    get locale() {
      return translator.locale;
    },
    get dir() {
      return translator.dir;
    },
    get format() {
      return translator.format;
    },
    text: (message, ...args) => translator.text(message, ...args),
    rich: (message, ...args) => translator.rich(message, ...args),
    richFor: () => translator.richFor(),
    renderText: (message, ...args) => translator.renderText(message, ...args),
    [UiTranslatorBrand]: true,
    view,
  };

  return Object.freeze(wrapped);
};

/** What `make` reads of a catalog service. Every `Catalog.Service` fits. */
export interface CatalogLike<L extends string, Key extends string = string> {
  readonly key: Key;
  readonly locales: ReadonlyArray<L>;
  readonly defaultLocale: L;
  readonly forLocale: (
    locale: L,
    options?: { readonly cache?: Translator.FormatterCache },
  ) => Translator.Translator<L>;
}

export interface MakeOptions<Name extends string> {
  /** The name of the provider and its key. `${service.key}:i18n` by default. */
  readonly name?: Name | undefined;
  /** The formatter cache of every translator of the binding. One of its own by default. */
  readonly cache?: Translator.FormatterCache | undefined;
}

/** What the provider's `view` closure and `region` get. */
export interface ProviderParts<L extends string> {
  readonly i18n: UiTranslator<L>;
  readonly locale: L;
  readonly dir: Locale.Direction;
}

export interface ProviderProps<L extends string> {
  readonly locale: L;
}

/** The key readers list in `reads` to get the translator. */
export type Key<L extends string, Name extends string> = Component.SharedKey<Name, UiTranslator<L>>;

/** A headless provider of a locale's translator. It draws nothing and keeps no state. */
export type Provider<L extends string, Name extends string> = Component.Headless<
  ProviderProps<L>,
  never,
  ProviderParts<L>,
  never,
  never,
  Component.Shared<Name>,
  UiTranslator<L>,
  never,
  Key<L, Name>,
  {},
  never,
  {}
>;

/** An entry of `Component.provide`'s list: a provider with its props from the host's. */
export interface Hosted<P, Props, HostProps, HostModel> {
  readonly provider: P;
  readonly props: (props: HostProps, model: HostModel) => Props;
}

export type HostedProvider<L extends string, Name extends string, HostProps, HostModel> = Hosted<
  Provider<L, Name>,
  ProviderProps<L>,
  HostProps,
  HostModel
>;

export type HostedDirection<HostProps, HostModel> = Hosted<
  typeof DirectionProvider.DirectionProvider,
  DirectionProvider.DirectionProviderProps,
  HostProps,
  HostModel
>;

export interface Provide<L extends string, Name extends string> {
  /** The translator alone, for a host that is no HTML page. */
  <HostProps, HostModel = unknown>(
    selectLocale: (props: HostProps, model: HostModel) => L,
    options: { readonly direction: false },
  ): readonly [HostedProvider<L, Name, HostProps, HostModel>];
  /** The translator, and effect/ui's `DirectionProvider` with the locale's direction. */
  <HostProps, HostModel = unknown>(
    selectLocale: (props: HostProps, model: HostModel) => L,
    options?: { readonly direction?: true | undefined },
  ): readonly [
    HostedProvider<L, Name, HostProps, HostModel>,
    HostedDirection<HostProps, HostModel>,
  ];
}

export interface RegionOptions<L extends string, Msg, R> {
  readonly locale: L;
  /** The key of the region among its parent's. */
  readonly key?: string | undefined;
  readonly view: (parts: ProviderParts<L>) => View.Content<Msg, R>;
}

/** What `region` requires: what its view does, less the two providers it is inside. */
export type RegionRequirements<R, Name extends string> = Exclude<
  Exclude<R, Component.Shared.Of<typeof DirectionProvider.DirectionProvider>>,
  Component.Shared<Name>
>;

/** What `switchAttrs` reads of localized routes. */
export interface SwitchRoutes<L extends string, Route> {
  readonly switchHref: (
    targetLocale: L,
    route: Route,
    options?: { readonly onNotFound?: Route },
  ) => string;
}

export type SwitchAttrs<L extends string> = {
  readonly href: string;
  readonly rel: "external";
  readonly hreflang: L;
  readonly lang: L;
};

/**
 * The attributes of a link to the same page in another locale. `rel="external"` makes it a
 * navigation of the document, so the page loads with the other locale's catalog.
 */
export const switchAttrs = <L extends string, Route>(
  routes: SwitchRoutes<L, Route>,
  targetLocale: L,
  route: Route,
  options?: { readonly onNotFound?: Route },
): SwitchAttrs<L> => ({
  href: routes.switchHref(targetLocale, route, options),
  rel: "external",
  hreflang: targetLocale,
  lang: targetLocale,
});

export interface I18nUiBinding<L extends string, Name extends string> {
  readonly name: Name;
  readonly locales: ReadonlyArray<L>;
  readonly defaultLocale: L;
  /** The translator of a locale: the same object for each call. */
  readonly translator: (locale: L) => UiTranslator<L>;
  readonly localeSchema: Schema.Codec<L, L>;
  /** A translator as its locale, so a message log holds `"pl"` and a replay gets the translator. */
  readonly translatorSchema: Schema.Codec<UiTranslator<L>, L>;
  readonly key: Key<L, Name>;
  readonly Provider: Provider<L, Name>;
  /**
   * Entries for `Component.provide`'s list, which host the translator on a root from its
   * props and Model: `Component.provide([...AppUi.provide((props: Props) => props.locale)])`.
   */
  readonly provide: Provide<L, Name>;
  /**
   * A subtree in another locale: `Provider` and effect/ui's `DirectionProvider` around `view`.
   * Neither writes `lang` or `dir`: set them on the element `view` returns.
   */
  readonly region: <Msg, R = never>(
    h: View.HelperBase<Msg, unknown>,
    options: RegionOptions<L, Msg, R>,
  ) => View.Child<Msg, RegionRequirements<R, Name>>;
  readonly switchAttrs: <Route>(
    routes: SwitchRoutes<L, Route>,
    targetLocale: L,
    route: Route,
    options?: { readonly onNotFound?: Route },
  ) => SwitchAttrs<L>;
}

/**
 * Binds a catalog service to effect/ui: a key to read its translator by, a provider of it, and
 * the entries that host the provider on a root.
 */
export const make = <
  const L extends string,
  const ServiceKey extends string,
  const Name extends string = `${ServiceKey}:i18n`,
>(
  service: CatalogLike<L, ServiceKey>,
  options?: MakeOptions<Name>,
): I18nUiBinding<L, Name> => {
  // SAFETY: Name is inferred from options.name, and is the default's type without one.
  const name = (options?.name ?? `${service.key}:i18n`) as Name;
  const cache = options?.cache ?? Translator.makeFormatterCache();
  const translators = new Map<string, UiTranslator<L>>();

  // One translator per locale: effect/ui compares what a provider shares by identity first, so
  // a render in the same locale reaches no reader.
  const translator = (locale: L): UiTranslator<L> => {
    const made = translators.get(locale);

    if (made !== undefined) return made;

    const next = fromTranslator(service.forLocale(locale, { cache }));
    translators.set(locale, next);

    return next;
  };

  // Only the translator this binding made for the locale encodes as the locale. Another one of
  // the same locale, such as a pseudo-locale's or another binding's, would be replayed as this
  // one and render other text.
  const isOwn = (u: unknown): u is UiTranslator<L> =>
    isUiTranslator(u) && translators.get(u.locale) === u;

  const localeSchema = Schema.Literals(service.locales);

  const translatorSchema = localeSchema.pipe(
    Schema.decodeTo(
      Schema.declare(isOwn),
      SchemaTransformation.transform({
        decode: translator,
        encode: (shared: UiTranslator<L>) => shared.locale,
      }),
    ),
  );

  const key = Component.sharedKey({ name, schema: translatorSchema });

  // SAFETY: the parts hold no part of an element, so they require nothing. The compiler leaves
  // `View.PartRequirements` of them open while `L` is a parameter.
  const Provider = Component.define({
    name,
    props: Schema.Struct({ locale: localeSchema }),
    model: Schema.Struct({}),
    message: Schema.Never,
    shares: {
      key,
      value: ({ props }) => translator(props.locale),
      schema: translatorSchema,
    },
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p): ProviderParts<L> => {
      const i18n = translator(p.props.locale);

      return { i18n, locale: i18n.locale, dir: i18n.dir };
    },
  }) as Provider<L, Name>;

  function provide<HostProps, HostModel = unknown>(
    selectLocale: (props: HostProps, model: HostModel) => L,
    hosting: { readonly direction: false },
  ): readonly [HostedProvider<L, Name, HostProps, HostModel>];
  function provide<HostProps, HostModel = unknown>(
    selectLocale: (props: HostProps, model: HostModel) => L,
    hosting?: { readonly direction?: true | undefined },
  ): readonly [
    HostedProvider<L, Name, HostProps, HostModel>,
    HostedDirection<HostProps, HostModel>,
  ];
  function provide<HostProps, HostModel>(
    selectLocale: (props: HostProps, model: HostModel) => L,
    hosting?: { readonly direction?: boolean | undefined },
  ):
    | readonly [HostedProvider<L, Name, HostProps, HostModel>]
    | readonly [
        HostedProvider<L, Name, HostProps, HostModel>,
        HostedDirection<HostProps, HostModel>,
      ] {
    const provider: HostedProvider<L, Name, HostProps, HostModel> = {
      provider: Provider,
      props: (props, model) => ({ locale: selectLocale(props, model) }),
    };

    if (hosting?.direction === false) return [provider];

    const direction: HostedDirection<HostProps, HostModel> = {
      provider: DirectionProvider.DirectionProvider,
      props: (props, model) => ({ direction: Locale.directionOf(selectLocale(props, model)) }),
    };

    return [provider, direction];
  }

  const region = <Msg, R = never>(
    h: View.HelperBase<Msg, unknown>,
    regionOptions: RegionOptions<L, Msg, R>,
  ): View.Child<Msg, RegionRequirements<R, Name>> =>
    Provider(h, {
      key: regionOptions.key,
      props: { locale: regionOptions.locale },
      view: (parts) =>
        DirectionProvider.DirectionProvider(h, {
          props: { direction: parts.dir },
          view: () => regionOptions.view(parts),
        }),
    });

  return {
    name,
    locales: service.locales,
    defaultLocale: service.defaultLocale,
    translator,
    localeSchema,
    translatorSchema,
    key,
    Provider,
    provide,
    region,
    switchAttrs,
  };
};
