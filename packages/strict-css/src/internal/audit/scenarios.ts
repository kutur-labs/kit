import type * as Scope from "effect/Scope";

import * as Data from "effect/Data";
import * as Effect from "effect/Effect";

export interface Scenario {
  readonly width: number;
  readonly scheme: "light" | "dark";
  readonly direction: "ltr" | "rtl";
  readonly textScale: number;
  readonly content: string;
  readonly pointer: "fine" | "coarse";
}

type Choices<A> = readonly [A, ...A[]];

export interface Scenarios {
  readonly widths: Choices<number>;
  readonly schemes?: Choices<Scenario["scheme"]>;
  readonly directions?: Choices<Scenario["direction"]>;
  readonly textScales?: Choices<number>;
  readonly content?: Choices<string>;
  readonly pointer?: Choices<Scenario["pointer"]>;
  readonly coverage?: "exhaustive" | "pairwise";
}

type Row = number[];

// Extend the existing rows by the value covering the most unused pairs. Fill any
// remaining pairs with extra rows. Memory grows with the pairs, not the full product.
const extend = (rows: Row[], sizes: readonly number[], size: number) => {
  const pending = sizes.map((length) =>
    Array.from({ length }, () => new Set(Array.from({ length: size }, (_, i) => i))),
  );

  const consume = (row: Row[], values: Row, next: number) => {
    values.forEach((value, i) => pending[i]?.[value]?.delete(next));
    row.push([...values, next]);
  };

  const result: Row[] = [];

  for (const row of rows) {
    let best = 0;
    let score = -1;

    for (let next = 0; next < size; next++) {
      const covered = row.filter((value, i) => pending[i]?.[value]?.has(next)).length;

      if (covered > score) {
        score = covered;
        best = next;
      }
    }

    consume(result, row, best);
  }

  for (const axis of pending) {
    for (const remaining of axis) {
      for (const next of remaining) {
        const row = pending.map((each) =>
          Math.max(
            0,
            each.findIndex((values) => values.has(next)),
          ),
        );

        consume(result, row, next);
      }
    }
  }

  return result;
};

export const scenarios = (options: Scenarios): readonly Scenario[] => {
  const {
    widths,
    schemes = ["light"],
    directions = ["ltr"],
    textScales = [1],
    content = ["default"],
    pointer = ["fine"],
  } = options;

  const axes = [widths, schemes, directions, textScales, content, pointer] as const;

  if (
    axes.some((axis) => !axis.length) ||
    widths.some((width) => !Number.isSafeInteger(width) || width <= 0) ||
    textScales.some((scale) => !Number.isFinite(scale) || scale <= 0)
  )
    throw new RangeError(
      "Expected nonempty scenario axes, positive integer widths and positive finite text scales",
    );
  const sizes: number[] = [];
  let rows: Row[] = [[]];

  for (const axis of axes) {
    const indexes = axis.map((_, i) => i);
    rows =
      options.coverage === "exhaustive" || sizes.length < 2
        ? rows.flatMap((row) => indexes.map((index) => [...row, index]))
        : extend(rows, sizes, axis.length);
    sizes.push(axis.length);
  }

  return rows.map(([w = 0, s = 0, d = 0, t = 0, c = 0, p = 0]) => ({
    width: widths[w] ?? widths[0],
    scheme: schemes[s] ?? schemes[0],
    direction: directions[d] ?? directions[0],
    textScale: textScales[t] ?? textScales[0],
    content: content[c] ?? content[0],
    pointer: pointer[p] ?? pointer[0],
  }));
};

export class ScenarioFailed<E> extends Data.TaggedError("ScenarioFailed")<{
  readonly scenario: Scenario;
  readonly cause: E;
}> {
  override get message() {
    return JSON.stringify(this.scenario) + " " + String(this.cause);
  }
}

/** Open the fixture inside check. Its scope is closed before the next case starts. */
export const checkScenarios = <A, E, R>(
  options: Scenarios & { readonly check: (scenario: Scenario) => Effect.Effect<A, E, R> },
): Effect.Effect<void, ScenarioFailed<E>, Exclude<R, Scope.Scope>> =>
  Effect.forEach(
    scenarios(options),
    (scenario) =>
      Effect.scoped(Effect.suspend(() => options.check(scenario))).pipe(
        Effect.mapError((cause) => new ScenarioFailed({ scenario, cause })),
      ),
    { discard: true },
  );

// Playwright serializes this function into the document.
export const boundaries = (initialFontSize: number) => {
  const widths = new Set<number>();

  const read = (rule: CSSMediaRule) => {
    for (const match of rule.conditionText.matchAll(
      /(?:(?<![\w-])(?:min-|max-)?width\s*(?:[<>]=?|:|=)\s*([\d.]+)(px|r?em)|([\d.]+)(px|r?em)(?=\s*[<>]=?\s*width\b))/gi,
    )) {
      const value =
        Number(match[1] ?? match[3]) * ((match[2] ?? match[4]) === "px" ? 1 : initialFontSize);

      for (const width of [Math.ceil(value) - 1, Math.ceil(value), Math.floor(value) + 1])
        if (width > 0) widths.add(width);
    }
  };

  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule) {
        read(rule);
      }

      if (rule instanceof CSSGroupingRule) visit(rule.cssRules);
    }
  };

  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    try {
      visit(sheet.cssRules);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "SecurityError")) throw error;
    }
  }

  return [...widths].sort((a, b) => a - b);
};
