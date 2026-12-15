// The build's reading of a length or a time as CSS computes it: a number, a dimension, and
// `calc()`, `min()`, `max()`, `round()` and `clamp()` of them, with every token already put in. A unit is
// read by what the caller says one is worth, so one text is read under several zooms and widths.
// What it does not read is `undefined`, and the caller says what that means.

import * as Data from "effect/Data";

/** What one of each unit is worth, or `undefined` for a unit the caller does not read. */
export type Units = (unit: string) => number | undefined;

interface Reader {
  readonly text: string;
  at: number;
}

class Unread extends Data.TaggedError("Unread")<{}> {}

const unread = (): never => {
  throw new Unread();
};

const space = (reader: Reader): void => {
  while (/\s/.test(reader.text[reader.at] ?? "")) reader.at += 1;
};

const peek = (reader: Reader): string => {
  space(reader);

  return reader.text[reader.at] ?? "";
};

const take = (reader: Reader, char: string): void => {
  if (peek(reader) !== char) unread();

  reader.at += 1;
};

// A sum of terms, inside `calc()` or another function.
const sum = (reader: Reader, units: Units): number => {
  let total = product(reader, units);

  for (;;) {
    space(reader);

    const char = reader.text[reader.at];

    // An operator of a sum stands between spaces; a sign without them belongs to the number.
    if ((char === "+" || char === "-") && /\s/.test(reader.text[reader.at + 1] ?? "")) {
      reader.at += 1;

      const term = product(reader, units);

      total = char === "+" ? total + term : total - term;
    } else {
      return total;
    }
  }
};

const product = (reader: Reader, units: Units): number => {
  let total = operand(reader, units);

  for (;;) {
    const char = peek(reader);

    if (char !== "*" && char !== "/") return total;

    reader.at += 1;

    const factor = operand(reader, units);

    total = char === "*" ? total * factor : total / factor;
  }
};

const args = (reader: Reader, units: Units): ReadonlyArray<number> => {
  const out = [sum(reader, units)];

  while (peek(reader) === ",") {
    reader.at += 1;
    out.push(sum(reader, units));
  }

  take(reader, ")");

  return out;
};

// What a function of a calculation gives of its arguments.
const call = (name: string, values: ReadonlyArray<number>): number => {
  if (name === "min") return Math.min(...values);

  if (name === "max") return Math.max(...values);

  const [first, middle, high] = values;

  if (name === "round") {
    if (values.length !== 2 || first === undefined || middle === undefined || middle <= 0)
      return unread();

    return Math.round(first / middle) * middle;
  }

  if (name === "calc") return values.length === 1 && first !== undefined ? first : unread();

  return values.length === 3 && first !== undefined && middle !== undefined && high !== undefined
    ? Math.max(first, Math.min(middle, high))
    : unread();
};

const operand = (reader: Reader, units: Units): number => {
  space(reader);

  const rest = reader.text.slice(reader.at);

  if (rest.startsWith("(")) {
    reader.at += 1;

    const inner = sum(reader, units);

    take(reader, ")");

    return inner;
  }

  const called = /^(calc|min|max|clamp|round)\(/i.exec(rest);

  if (called !== null) {
    reader.at += called[0].length;

    return call((called[1] ?? "").toLowerCase(), args(reader, units));
  }

  const found = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)/i.exec(rest);

  if (found === null) return unread();

  reader.at += found[0].length;

  const unit = (found[2] ?? "").toLowerCase();
  const worth = unit === "" ? 1 : units(unit);

  return worth === undefined ? unread() : Number(found[1]) * worth;
};

/** The number one value is, with each unit worth what `units` says, or `undefined`. */
export const evaluate = (text: string, units: Units): number | undefined => {
  const reader: Reader = { text, at: 0 };

  try {
    const value = sum(reader, units);

    space(reader);

    return reader.at === text.length && Number.isFinite(value) ? value : undefined;
  } catch (cause) {
    if (cause instanceof Unread) return undefined;

    throw cause;
  }
};

/** The values of a list, split at separators outside any function. */
export const items = (text: string, separator = ","): ReadonlyArray<string> => {
  const out: Array<string> = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === separator && depth === 0) {
      out.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }

  out.push(text.slice(start).trim());

  return out;
};

const times = new Map([
  ["s", 1],
  ["ms", 0.001],
]);

/** What a time is worth in seconds. */
export const seconds: Units = (unit) => times.get(unit);
