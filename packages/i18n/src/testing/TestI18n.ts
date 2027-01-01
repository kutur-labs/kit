import type * as Catalog from "../Catalog.ts";
import type * as Param from "../Param.ts";
import type * as Slot from "../Slot.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import * as Locale from "../Locale.ts";
import * as Translator from "../Translator.ts";

/** A translator service key, such as a class created with `Catalog.Service`. */
export type ServiceLike<Self, L extends string> = Context.Key<Self, Translator.Translator<L>>;

export interface RecordedCall {
  readonly catalogId: string;
  readonly key: string;
  readonly locale: string;
  readonly kind: "text" | "rich" | "renderText";
}

const isolated = <L extends string>(locale: L): Translator.Translator<L> =>
  Translator.makeTranslator(locale, { cache: Translator.makeFormatterCache() });

const provide = <Self, L extends string>(
  service: ServiceLike<Self, L>,
  build: () => Translator.Translator<L>,
): Layer.Layer<Self | Locale.CurrentLocale> =>
  Layer.effectContext(
    Effect.sync(() => {
      const translator = build();

      return Context.make(service, translator).pipe(
        Context.add(Locale.CurrentLocale, {
          locale: Locale.LocaleTag.make(translator.locale),
          dir: translator.dir,
        }),
      );
    }),
  );

/** The real translator for `locale`, with a formatter cache of its own. */
export const layer = <Self, L extends string>(
  service: ServiceLike<Self, L>,
  locale: L,
): Layer.Layer<Self | Locale.CurrentLocale> => provide(service, () => isolated(locale));

const echo = (message: {
  readonly catalogId: string;
  readonly key: string;
  readonly params: Param.ParamMap;
}): string => {
  const names = Object.keys(message.params).sort().join(",");
  const path = `${message.catalogId}.${message.key}`;

  return names === "" ? `[${path}]` : `[${path} ${names}]`;
};

const redactedIf = <P extends Param.ParamMap, A>(
  redacted: boolean,
  value: A,
): Translator.Result<P, A> =>
  // SAFETY: `hasRedacted` is the run-time form of `HasRedacted<P>`.
  (redacted ? Redacted.make(value) : value) as Translator.Result<P, A>;

/**
 * A translator which renders every message as `[catalogId.key param1,param2]`, so that
 * assertions do not depend on the wording. Slot handlers are not called.
 */
export const keyEcho = <Self, L extends string>(
  service: ServiceLike<Self, L>,
  locale: L,
): Layer.Layer<Self | Locale.CurrentLocale> =>
  provide(service, () => {
    const translator = isolated(locale);

    const rich: Translator.Translator<L>["rich"] = <
      Out,
      P extends Param.ParamMap,
      S extends Slot.SlotMap,
    >(
      message: Catalog.MessageDef<L, P, S>,
      ..._args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
    ) =>
      // SAFETY: Echo output is a single-element string array, valid for every RichOutput<S, Out>.
      redactedIf<P, Translator.RichOutput<S, Out>>(message.hasRedacted, [
        echo(message),
      ] as Translator.RichOutput<S, Out>);

    return {
      locale,
      dir: translator.dir,
      format: translator.format,
      text: <P extends Param.ParamMap, S extends Slot.SlotMap>(
        message: Translator.TextMessage<L, P, S>,
        ..._args: Translator.TextArgs<NoInfer<P>>
      ) => redactedIf<P, string>(message.hasRedacted, echo(message)),
      rich,
      richFor:
        <Out>(): Translator.RichRenderer<L, Out> =>
        <P extends Param.ParamMap, S extends Slot.SlotMap>(
          message: Catalog.MessageDef<L, P, S>,
          ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
        ) =>
          rich<Out, P, S>(message, ...args),
      renderText: <P extends Param.ParamMap, S extends Slot.SlotMap>(
        message: Catalog.MessageDef<L, P, S>,
        ..._args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, string>
      ) => redactedIf<P, string>(message.hasRedacted, echo(message)),
    };
  });

/**
 * The real translator for `locale` plus the calls made to it, in order. Each result of
 * `recording` has its own list.
 */
export const recording = <Self, L extends string>(
  service: ServiceLike<Self, L>,
  locale: L,
): Effect.Effect<{
  readonly layer: Layer.Layer<Self | Locale.CurrentLocale>;
  readonly calls: Effect.Effect<ReadonlyArray<RecordedCall>>;
}> =>
  Effect.map(Ref.make<ReadonlyArray<RecordedCall>>([]), (ref) => {
    const record = (
      message: { readonly catalogId: string; readonly key: string },
      kind: RecordedCall["kind"],
    ): void => {
      const call = { catalogId: message.catalogId, key: message.key, locale, kind };

      // Translator methods are synchronous.
      Effect.runSync(Ref.update(ref, (calls) => [...calls, call]));
    };

    return {
      calls: Ref.get(ref),
      layer: provide(service, () => {
        const translator = isolated(locale);

        const rich: Translator.Translator<L>["rich"] = <
          Out,
          P extends Param.ParamMap,
          S extends Slot.SlotMap,
        >(
          message: Catalog.MessageDef<L, P, S>,
          ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
        ) => {
          record(message, "rich");

          return translator.rich<Out, P, S>(message, ...args);
        };

        return {
          locale,
          dir: translator.dir,
          format: translator.format,
          text: (message, ...args) => {
            record(message, "text");

            return translator.text(message, ...args);
          },
          rich,
          richFor:
            <Out>(): Translator.RichRenderer<L, Out> =>
            <P extends Param.ParamMap, S extends Slot.SlotMap>(
              message: Catalog.MessageDef<L, P, S>,
              ...args: Translator.RichArgs<NoInfer<P>, NoInfer<S>, Out>
            ) =>
              rich<Out, P, S>(message, ...args),
          renderText: (message, ...args) => {
            record(message, "renderText");

            return translator.renderText(message, ...args);
          },
        };
      }),
    };
  });
