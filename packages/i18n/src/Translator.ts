import type { MessageBase, MessageDef } from "./Catalog.ts";
import type { PluralCategory } from "./internal/cldr-plurals.ts";
import type { FormatterCache } from "./internal/format.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Slot from "./Slot.ts";

import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

import { FormattingError } from "./I18nError.ts";
import { isPrunedAst } from "./internal/ast.ts";
import * as Format from "./internal/format.ts";
import { renderAst } from "./internal/render.ts";
import * as Locale from "./Locale.ts";
import * as Param from "./Param.ts";

export {
  FormatterCacheService,
  makeFormatterCache,
  type FormatterCache,
} from "./internal/format.ts";

export interface Formatters {
  readonly number: (value: number, options?: Intl.NumberFormatOptions) => string;
  readonly percent: (value: number, options?: Param.PercentParamOptions) => string;
  readonly currency: (
    amount: number,
    currency: string,
    options?: Param.CurrencyParamOptions,
  ) => string;
  readonly unit: (value: number, unit: string, options?: Param.UnitParamOptions) => string;
  readonly date: {
    (value: DateTime.Utc, options: Param.DateParamOptions): string;
    (value: DateTime.Zoned, options?: Intl.DateTimeFormatOptions): string;
    (value: DateTime.DateTime, options: Param.DateParamOptions): string;
  };
  readonly relativeTime: (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ) => string;
  readonly list: (items: ReadonlyArray<string>, options?: Intl.ListFormatOptions) => string;
  readonly displayName: (code: string, options: Intl.DisplayNamesOptions) => Option.Option<string>;
  readonly collator: (options?: Intl.CollatorOptions) => Intl.Collator;
  readonly pluralCategory: (value: number, options?: Intl.PluralRulesOptions) => PluralCategory;
}

const makeFormatters = (locale: string, cache: FormatterCache): Formatters => {
  const format = <D extends Param.AnyParamDef>(param: D, value: Param.ParamValue<D>) =>
    Format.formatParam(locale, param, value, cache);

  return {
    number: (value, options) => format(Param.number(options), value),
    percent: (value, options) => format(Param.percent(options), value),
    currency: (amount, currency, options) => format(Param.currency(currency, options), amount),
    unit: (value, unit, options) => format(Param.unit(unit, options), value),
    date: (value: DateTime.DateTime, options?: Intl.DateTimeFormatOptions) => {
      if (options?.timeZone !== undefined) {
        return format(Param.date({ ...options, timeZone: options.timeZone }), value);
      }

      if (DateTime.isZoned(value)) return format(Param.zonedDate(options), value);
      throw new FormattingError({ locale, reason: "UTC dates require an explicit time zone." });
    },
    relativeTime: (value, unit, options) => format(Param.relativeTime({ ...options, unit }), value),
    list: (items, options) => format(Param.list(options), items),
    displayName: (code, options) =>
      Option.flatMap(
        Option.liftThrowable(() => Format.getDisplayNames(cache, locale, options).of(code))(),
        Option.fromNullishOr,
      ),
    collator: (options) => Format.getCollator(cache, locale, options),
    pluralCategory: (value, options) => Format.getPluralRules(cache, locale, options).select(value),
  };
};

export type TextMessage<
  L extends string,
  P extends Param.ParamMap,
  S extends Slot.SlotMap,
> = MessageDef<L, P, S> &
  (Slot.HasSlots<S> extends true
    ? Wrong<"Message declares rich slots; use rich() or renderText()">
    : unknown);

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

type AllSlotsInput<S extends Slot.SlotMap, Out> = (IsUnion<S> extends true
  ? UnionToIntersection<S extends Slot.SlotMap ? Slot.SlotsInput<S, Out> : never>
  : Slot.SlotsInput<S, Out>) & {};

export type TextArgs<P extends Param.ParamMap> = [UnionKeys<P>] extends [never]
  ? []
  : [params: AllParamsInput<P>];

export type RichArgs<P extends Param.ParamMap, S extends Slot.SlotMap, Out> = [
  UnionKeys<P>,
] extends [never]
  ? [UnionKeys<S>] extends [never]
    ? [options?: { readonly params?: never; readonly slots?: never }]
    : [options: { readonly slots: AllSlotsInput<S, Out> }]
  : [UnionKeys<S>] extends [never]
    ? [options: { readonly params: AllParamsInput<P> }]
    : [options: { readonly params: AllParamsInput<P>; readonly slots: AllSlotsInput<S, Out> }];

export type Result<P extends Param.ParamMap, A> = [Param.HasRedacted<P>] extends [true]
  ? Redacted.Redacted<A>
  : [Param.HasRedacted<P>] extends [false]
    ? A
    : A | Redacted.Redacted<A>;

export type RichOutput<S extends Slot.SlotMap, Out> =
  Slot.HasSlots<S> extends true ? ReadonlyArray<string | Out> : ReadonlyArray<string>;

export type RichRenderer<L extends string, Out> = <
  P extends Param.ParamMap,
  S extends Slot.SlotMap,
>(
  message: MessageDef<L, P, S>,
  ...args: RichArgs<NoInfer<P>, NoInfer<S>, Out>
) => Result<P, RichOutput<S, Out>>;

export interface Translator<L extends string> {
  readonly locale: L;
  readonly dir: Locale.Direction;
  readonly format: Formatters;
  readonly text: <P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: TextMessage<L, P, S>,
    ...args: TextArgs<NoInfer<P>>
  ) => Result<P, string>;
  readonly rich: <Out, P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: MessageDef<L, P, S>,
    ...args: RichArgs<NoInfer<P>, NoInfer<S>, Out>
  ) => Result<P, RichOutput<S, Out>>;
  readonly richFor: <Out>() => RichRenderer<L, Out>;
  readonly renderText: <P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: MessageDef<L, P, S>,
    ...args: RichArgs<NoInfer<P>, NoInfer<S>, string>
  ) => Result<P, string>;
}

export interface MakeTranslatorOptions {
  readonly cache?: FormatterCache | undefined;
  readonly dir?: Locale.Direction | undefined;
  readonly transformText?: ((text: string) => string) | undefined;
}

type Values<A = unknown> = Readonly<Record<string, A>>;

interface RenderOptions {
  readonly params?: {} | undefined;
  readonly slots?: {} | undefined;
}

const asValues = (value: RenderOptions["params"]): Values =>
  // SAFETY: TextArgs and RichArgs constrain params and slots to readonly string-keyed records.
  (value ?? {}) as Values;

export const makeTranslator = <L extends string>(
  locale: L,
  options: MakeTranslatorOptions = {},
): Translator<L> => {
  const cache = options.cache ?? Format.makeFormatterCache();

  const render = <P extends Param.ParamMap, A, Out = string>(
    message: MessageBase<L>,
    inputs: RenderOptions | undefined,
    finish: (parts: ReadonlyArray<string | Out>) => A,
  ): Result<P, A> => {
    if (!Object.hasOwn(message.asts, locale)) {
      throw new FormattingError({ locale, reason: "Message has no translation for this locale." });
    }

    const ast = message.asts[locale];

    if (isPrunedAst(ast)) {
      throw new FormattingError({
        locale,
        reason: `Translation for locale "${locale}" was pruned from this bundle.`,
      });
    }

    const parts = renderAst<Out>(
      locale,
      ast,
      message.params,
      asValues(inputs?.params),
      message.slots,
      asValues(inputs?.slots),
      cache,
      options.transformText,
    );

    const output = finish(parts);

    // SAFETY: Catalog construction computes hasRedacted from the same definitions as HasRedacted<P>.
    return (message.hasRedacted ? Redacted.make(output) : output) as Result<P, A>;
  };

  const join = (parts: ReadonlyArray<unknown>) => parts.join("");

  const rich: Translator<L>["rich"] = <Out, P extends Param.ParamMap, S extends Slot.SlotMap>(
    message: MessageDef<L, P, S>,
    ...args: RichArgs<NoInfer<P>, NoInfer<S>, Out>
  ) =>
    // SAFETY: Without declared slots, renderAst produces only string parts.
    render<P, RichOutput<S, Out>, Out>(message, args[0], (parts) => parts as RichOutput<S, Out>);

  return {
    locale,
    dir: options.dir ?? Locale.directionOf(locale),
    format: makeFormatters(locale, cache),
    text: (message, ...args) => {
      if (message.hasSlots)
        throw new FormattingError({ locale, reason: "Message requires rich slots." });

      return render(message, { params: args[0] ?? {} }, join);
    },
    rich,
    richFor:
      <Out>(): RichRenderer<L, Out> =>
      <P extends Param.ParamMap, S extends Slot.SlotMap>(
        message: MessageDef<L, P, S>,
        ...args: RichArgs<NoInfer<P>, NoInfer<S>, Out>
      ) =>
        rich<Out, P, S>(message, ...args),
    renderText: (message, ...args) => render(message, args[0], join),
  };
};
