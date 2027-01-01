import type * as Param from "../Param.ts";
import type * as Slot from "../Slot.ts";

import * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";

import * as Catalog from "../Catalog.ts";
import * as Ast from "../internal/ast.ts";
import { parseExactMatchValue } from "../internal/cldr-plurals.ts";
import { renderAst } from "../internal/render.ts";
import * as MessageFormat from "../MessageFormat.ts";
import * as Translator from "../Translator.ts";

/** One check of a catalog. Run it with any test runner. It dies with what it found. */
export interface ContractCase {
  readonly name: string;
  readonly run: Effect.Effect<void>;
}

export interface CatalogContractOptions {
  /**
   * Parameters and slots which a translation may leave out, by message `key` or `locale:key`.
   * `true` allows all of them.
   */
  readonly allowUnused?: Readonly<Record<string, ReadonlyArray<string> | true>> | undefined;
  /** Keys of messages which are meant to contain HTML. */
  readonly allowHtml?: ReadonlyArray<string> | undefined;
  /** Instants to format date parameters with, besides the ones around DST changes. */
  readonly sampleDates?: ReadonlyArray<DateTime.DateTime> | undefined;
}

type Message<L extends string = string> = Catalog.MessageBase<L>;

type Inputs = Pick<Message, "params" | "slots">;

type Sample =
  | string
  | number
  | ReadonlyArray<string>
  | DateTime.DateTime
  | Redacted.Redacted<string>
  | Param.DynamicCurrencyValue
  | Param.DynamicRelativeTimeValue;

type Values = Readonly<Record<string, Sample>>;

type Handler = string | ((label: string) => string) | ((children: ReadonlyArray<string>) => string);

type Attempt<A> = { readonly value: A } | { readonly error: string };

const NUMBERS = [
  0, -0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 14, 21, 22, 25, 100, 101, 102, 112, 1_000_000, 1.5, -1,
];

const DST_INSTANTS = ["2026-03-29T00:30:00Z", "2026-10-25T01:30:00Z"];

const ZONES = ["UTC", "Europe/Warsaw", "America/New_York", "Pacific/Auckland"];

const SECRET = "kit-i18n-contract-secret-7f3a9c";

const HTML_TAG = /<[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\/?>/;

// Above this many combinations, parameters are varied one at a time.
const MAX_COMBINATIONS = 2000;

const DISPLAY_CODES: ReadonlyMap<unknown, string> = new Map([
  ["calendar", "gregory"],
  ["currency", "USD"],
  ["dateTimeField", "year"],
  ["language", "en"],
  ["region", "PL"],
  ["script", "Latn"],
]);

const defaultInstants = (): ReadonlyArray<DateTime.DateTime> =>
  DST_INSTANTS.map((instant) => DateTime.makeUnsafe(instant));

const zoned = (instant: DateTime.DateTime, timeZone: string): DateTime.Zoned =>
  DateTime.makeZonedUnsafe(DateTime.toEpochMillis(instant), { timeZone });

const dateValue = (param: Param.AnyParamDef, instant: DateTime.DateTime): DateTime.DateTime => {
  if (param.kind !== "zonedDate") return instant;

  return DateTime.isZoned(instant) ? instant : zoned(instant, "Europe/Warsaw");
};

const AstMatch = Data.taggedEnum<Ast.AstNode>().$match;

const collectExactNumbers = (nodes: ReadonlyArray<Ast.AstNode>, found: Set<number>): void => {
  for (const node of nodes) collectExactFromNode(node, found);
};

const collectPluralExact = (
  cases: Readonly<Record<string, ReadonlyArray<Ast.AstNode>>>,
  found: Set<number>,
): void => {
  for (const key of Object.keys(cases)) {
    const value = parseExactMatchValue(key);

    if (value !== undefined) found.add(value);
  }

  for (const body of Object.values(cases)) collectExactNumbers(body, found);
};

const collectMatchExact = (
  selectors: ReadonlyArray<Ast.MatchSelector>,
  cases: ReadonlyArray<Ast.MatchCase>,
  found: Set<number>,
): void => {
  for (const entry of cases) {
    collectMatchKeys(selectors, entry.keys, found);
    collectExactNumbers(entry.body, found);
  }
};

const collectMatchKeys = (
  selectors: ReadonlyArray<Ast.MatchSelector>,
  keys: ReadonlyArray<string>,
  found: Set<number>,
): void => {
  for (let i = 0; i < selectors.length; i++) {
    if (selectors[i]?.kind === "select") continue;

    const value = parseExactMatchValue(keys[i] ?? "");

    if (value !== undefined) found.add(value);
  }
};

const collectExactFromNode = (node: Ast.AstNode, found: Set<number>): void => {
  AstMatch(node, {
    Plural: ({ cases }) => collectPluralExact(cases, found),
    Select: ({ cases }) => {
      for (const body of Object.values(cases)) collectExactNumbers(body, found);
    },
    Match: ({ selectors, cases }) => collectMatchExact(selectors, cases, found),
    SlotText: ({ body }) => collectExactNumbers(body, found),
    SlotWrap: ({ body }) => collectExactNumbers(body, found),
    Text: () => undefined,
    Param: () => undefined,
    SlotNode: () => undefined,
  });
};

const numericSamples = (extras: ReadonlyArray<number>): ReadonlyArray<number> => {
  const values = [...NUMBERS];

  for (const extra of extras) {
    if (!values.some((known) => Object.is(known, extra))) values.push(extra);
  }

  return values;
};

/** The values a parameter takes. The first one is used while others vary. */
const samplesOf = (
  param: Param.AnyParamDef,
  instants: ReadonlyArray<DateTime.DateTime>,
  extras: ReadonlyArray<number>,
): ReadonlyArray<Sample> => {
  switch (param.kind) {
    case "string":
      return ["sample"];
    case "integer":
    case "number":
    case "currency":
    case "unit":
    case "relativeTime":
      return numericSamples(extras);
    case "percent":
      // Plural selection happens on the displayed scale.
      return numericSamples(extras).map((value) => value / 100);
    case "enum":
      return (param.values ?? []).map(String);
    case "date":
    case "zonedDate":
      return instants.map((instant) => dateValue(param, instant));
    case "dynamicCurrency":
      return [{ amount: 1.5, currency: "USD" }];
    case "dynamicRelativeTime":
      return [{ value: -1, unit: "day" }];
    case "list":
      return [["first", "second"]];
    case "displayName":
      return [DISPLAY_CODES.get(param.options["type"]) ?? "PL"];
    case "redacted":
      return [Redacted.make(SECRET)];
  }
};

const combinations = (
  message: Inputs,
  instants: ReadonlyArray<DateTime.DateTime>,
  ast: ReadonlyArray<Ast.AstNode>,
): ReadonlyArray<Values> => {
  const exactSet = new Set<number>();
  collectExactNumbers(ast, exactSet);
  const extras = [...exactSet];

  const axes = Object.entries(message.params).map(
    ([name, param]) => [name, samplesOf(param, instants, extras)] as const,
  );

  const baseline: Values = Object.fromEntries(
    axes.flatMap(([name, samples]) => samples.slice(0, 1).map((sample) => [name, sample])),
  );

  const size = axes.reduce((total, [, samples]) => total * samples.length, 1);

  if (size > MAX_COMBINATIONS) {
    return [
      baseline,
      ...axes.flatMap(([name, samples]) =>
        samples.map((sample) => ({ ...baseline, [name]: sample })),
      ),
    ];
  }

  return axes.reduce<ReadonlyArray<Values>>(
    (rows, [name, samples]) =>
      rows.flatMap((row) => samples.map((sample) => ({ ...row, [name]: sample }))),
    [baseline],
  );
};

// Slot tokens must not look like HTML.
const handlersOf = (slots: Slot.SlotMap): Readonly<Record<string, Handler>> =>
  Object.fromEntries(
    Object.entries(slots).map(([name, slot]): readonly [string, Handler] => {
      switch (slot.kind) {
        case "node":
          return [name, `⟦${name}⟧`];
        case "text":
          return [name, (label: string) => `⟦${name}:${label}⟧`];
        case "wrap":
          return [name, (children: ReadonlyArray<string>) => `⟦${name}:${children.join("")}⟧`];
      }
    }),
  );

const astOf = <L extends string>(message: Message<L>, locale: L) => message.asts[locale] ?? [];

const renderer = (message: Inputs, locale: string) => {
  const cache = Translator.makeFormatterCache();
  const handlers = handlersOf(message.slots);

  return (ast: ReadonlyArray<Ast.AstNode>, values: Values): string =>
    renderAst<string>(locale, ast, message.params, values, message.slots, handlers, cache).join("");
};

// Values are left out so that secrets cannot reach test output.
const describeValues = (message: Inputs, values: Values): string =>
  Object.entries(message.params)
    .filter(([, param]) => param.numeric || param.kind === "enum")
    .map(([name]) => `${name}=${JSON.stringify(values[name])}`)
    .join(", ");

const attempt = <A>(evaluate: () => A): Attempt<A> => {
  try {
    return { value: evaluate() };
  } catch (error) {
    return { error: String(error) };
  }
};

const report = (title: string, problems: ReadonlyArray<string>): Effect.Effect<void> =>
  problems.length === 0
    ? Effect.void
    : Effect.die(new Error(`${title}\n${problems.slice(0, 50).join("\n")}`));

// Why two renders of each value, and of all values when they must agree, are not the same.
const unstable = (
  attempts: ReadonlyArray<readonly [Attempt<string>, Attempt<string>]>,
  allAgree: boolean,
): string | undefined => {
  const outputs = new Set<string>();

  for (const pair of attempts) {
    const [once, again] = pair;

    if ("error" in once) return once.error;

    if ("error" in again) return again.error;

    if (once.value !== again.value) return "output differs between renders";

    outputs.add(once.value);
  }

  return allAgree && outputs.size > 1 ? "output depends on the zone of the value" : undefined;
};

export const cases = <L extends string>(
  catalog: Catalog.Catalog<L, Readonly<Record<string, Catalog.MessageBase<L>>>>,
  options: CatalogContractOptions = {},
): ReadonlyArray<ContractCase> => {
  const meta = Catalog.metaOf(catalog);
  const { id, locales } = meta;
  const entries: ReadonlyArray<readonly [string, Message<L>]> = Object.entries(meta.entries);
  const instants = [...defaultInstants(), ...(options.sampleDates ?? [])];

  const each = (
    visit: (message: Message<L>, locale: L, key: string, where: string) => ReadonlyArray<string>,
  ): ReadonlyArray<string> =>
    entries.flatMap(([key, message]) =>
      locales.flatMap((locale) => visit(message, locale, key, `${id}.${key} (${locale})`)),
    );

  const contract = (name: string, problems: () => ReadonlyArray<string>): ContractCase => ({
    name,
    run: Effect.suspend(() => report(`${id}: ${name}`, problems())),
  });

  const plurals = contract(
    "live CLDR plural rules match every Plural and Match node in every locale",
    () =>
      each((message, locale, key, where) => {
        const error = Ast.validateAst(astOf(message, locale), {
          catalog: id,
          key,
          locale,
          params: message.params,
          slots: message.slots,
        });

        return error === undefined ? [] : [`${where}: ${error.reason}`];
      }),
  );

  const boundaries = contract(
    "boundary plural and enum values render without throwing in every locale",
    () =>
      each((message, locale, _key, where) => {
        const ast = astOf(message, locale);
        const render = renderer(message, locale);

        for (const values of combinations(message, instants, ast)) {
          const result = attempt(() => render(ast, values));

          if ("error" in result) {
            return [`${where}: ${result.error} with ${describeValues(message, values)}`];
          }
        }

        return [];
      }),
  );

  const references = contract("declared params and slots are referenced in every locale", () =>
    each((message, locale, key, where) => {
      const allowed = [options.allowUnused?.[key], options.allowUnused?.[`${locale}:${key}`]];

      if (allowed.includes(true)) return [];

      const skipped = new Set(
        allowed.flatMap((names) => (names === undefined || names === true ? [] : names)),
      );

      const used = new Set([
        ...(message.referencedParams[locale] ?? []),
        ...(message.referencedSlots[locale] ?? []),
      ]);

      return [...Object.keys(message.params), ...Object.keys(message.slots)].flatMap((name) =>
        used.has(name) || skipped.has(name) ? [] : [`${where}: "${name}" is not used`],
      );
    }),
  );

  const html = contract("plain text output contains no raw HTML tags", () =>
    each((message, locale, key, where) => {
      if (options.allowHtml?.includes(key) === true) return [];

      const ast = astOf(message, locale);
      const render = renderer(message, locale);

      for (const values of combinations(message, instants, ast)) {
        const result = attempt(() => render(ast, values));

        if ("error" in result) return [`${where}: ${result.error}`];

        if (HTML_TAG.test(result.value)) return [`${where}: contains an HTML tag`];
      }

      return [];
    }),
  );

  const dateProblems = (
    message: Message<L>,
    locale: L,
    name: string,
    param: Param.AnyParamDef,
  ): ReadonlyArray<string> => {
    if (param.kind === "date" && param.options["timeZone"] === undefined) {
      return [`"${name}" has no explicit time zone`];
    }

    const ast = astOf(message, locale);
    const rows = combinations(message, instants, ast);
    const [baseline = {}] = rows;
    const renderRow = renderer(message, locale);
    const [firstInstant, secondInstant] = instants;

    const active =
      firstInstant === undefined
        ? baseline
        : (rows.find((row) => {
            const first = attempt(() =>
              renderRow(ast, { ...row, [name]: dateValue(param, firstInstant) }),
            );

            const second =
              secondInstant === undefined
                ? first
                : attempt(() =>
                    renderRow(ast, { ...row, [name]: dateValue(param, secondInstant) }),
                  );

            return (
              "error" in first ||
              "error" in second ||
              first.value !== second.value ||
              ZONES.some((zone) => {
                const zonedAttempt = attempt(() =>
                  renderRow(ast, { ...row, [name]: zoned(firstInstant, zone) }),
                );

                return "error" in zonedAttempt || zonedAttempt.value !== first.value;
              })
            );
          }) ?? baseline);

    const render = (value: DateTime.DateTime) =>
      attempt(() => renderRow(ast, { ...active, [name]: value }));

    for (const instant of instants) {
      // A `date` parameter must ignore the zone of the value. A `zonedDate` one uses it.
      const ignoresZone = param.kind === "date";
      const inZones = ZONES.map((zone) => zoned(instant, zone));
      const variants = ignoresZone ? [DateTime.toUtc(instant), ...inZones] : inZones;
      const attempts = variants.map((value) => [render(value), render(value)] as const);
      const problem = unstable(attempts, ignoresZone);

      if (problem !== undefined) {
        return [`"${name}" at ${DateTime.formatIso(instant)}: ${problem}`];
      }
    }

    return [];
  };

  const dates = contract("date parameters render deterministically regardless of host zone", () =>
    each((message, locale, _key, where) =>
      Object.entries(message.params).flatMap(([name, param]) =>
        param.kind === "date" || param.kind === "zonedDate"
          ? dateProblems(message, locale, name, param).map((problem) => `${where}: ${problem}`)
          : [],
      ),
    ),
  );

  const roundTripOne = (
    message: Message<L>,
    locale: L,
    key: string,
  ): Effect.Effect<ReadonlyArray<string>> => {
    const where = `${id}.${key} (${locale})`;
    const original = astOf(message, locale);
    const spec = { params: message.params, slots: message.slots, catalog: id, key };

    return Effect.suspend(() =>
      MessageFormat.parseMessage(MessageFormat.serializeMessage(original, spec), spec, locale),
    ).pipe(
      Effect.map((parsed) => {
        const render = renderer(message, locale);

        for (const values of combinations(message, instants, original)) {
          const before = attempt(() => render(original, values));
          const after = attempt(() => render(parsed, values));

          if ("error" in before) return [`${where}: ${before.error}`];

          if ("error" in after || before.value !== after.value) {
            return [`${where}: output changes with ${describeValues(message, values)}`];
          }
        }

        return [];
      }),
      Effect.catch((error) => Effect.succeed([`${where}: ${error.reason}`])),
      Effect.catchCause((cause) => Effect.succeed([`${where}: ${Cause.pretty(cause)}`])),
    );
  };

  const roundTripName = "MessageFormat 2 round-trip renders identically across boundary inputs";

  const roundTrip: ContractCase = {
    name: roundTripName,
    run: Effect.forEach(entries, ([key, message]) =>
      Effect.forEach(locales, (locale) => roundTripOne(message, locale, key)),
    ).pipe(Effect.flatMap((found) => report(`${id}: ${roundTripName}`, found.flat(2)))),
  };

  const secrets = contract(
    "redacted messages return Redacted and secrets never leak into fingerprints",
    () => {
      const checkMessage = (
        message: Message<L>,
        locale: L,
        where: string,
      ): ReadonlyArray<string> => {
        const declaresRedacted = Object.values(message.params).some((param) => param.redacted);

        if (!message.hasRedacted && !declaresRedacted) return [];

        const ast = astOf(message, locale);
        const translator = Translator.makeTranslator<L>(locale);
        // SAFETY: the handlers are built from the message's own slot declarations.
        const slots = handlersOf(message.slots) as Slot.SlotsInput<Slot.SlotMap, string>;

        for (const values of combinations(message, instants, ast)) {
          // SAFETY: message is checked at runtime against its own params and slots declarations.
          const typedMessage = message as Catalog.MessageDef<L, Param.ParamMap, Slot.SlotMap>;

          const richResult = attempt(() =>
            translator.rich<string, Param.ParamMap, Slot.SlotMap>(typedMessage, {
              params: values,
              slots,
            }),
          );

          // The error is not repeated because it may quote the secret.
          if ("error" in richResult) return [`${where}: could not render`];

          if (!Redacted.isRedacted(richResult.value)) return [`${where}: output is not Redacted`];

          // oxlint-disable-next-line typescript/no-base-to-string -- checks Redacted's runtime toString() does not expose SECRET
          if (richResult.value.toString().includes(SECRET)) {
            return [`${where}: String(output) leaks`];
          }

          const textResult = attempt(() =>
            translator.renderText<Param.ParamMap, Slot.SlotMap>(typedMessage, {
              params: values,
              slots,
            }),
          );

          if ("error" in textResult) return [`${where}: could not render text`];

          if (!Redacted.isRedacted(textResult.value)) {
            return [`${where}: text output is not Redacted`];
          }

          // oxlint-disable-next-line typescript/no-base-to-string -- checks Redacted's runtime toString() does not expose SECRET
          if (textResult.value.toString().includes(SECRET)) {
            return [`${where}: String(text output) leaks`];
          }
        }

        return [];
      };

      const failures = [
        ...each((message, locale, _key, where) => checkMessage(message, locale, where)),
      ];

      for (const locale of locales) {
        if (Catalog.fingerprint(catalog, locale).includes(SECRET)) {
          failures.push(`${id} (${locale}): fingerprint leaks`);
        }
      }

      return failures;
    },
  );

  const notPruned = contract("no translation is pruned from the catalog", () =>
    each((message, locale, _key, where) =>
      Ast.isPrunedAst(astOf(message, locale))
        ? [`${where}: translation was pruned from this bundle`]
        : [],
    ),
  );

  return [notPruned, plurals, boundaries, references, html, dates, roundTrip, secrets];
};
