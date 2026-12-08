// The data of an SVG path, held to its grammar when a style module runs. An engine drops
// `path()` whose data it cannot parse, which nothing reports. The grammar is SVG's: commands of
// one letter, each with its arguments once or more, numbers apart by spaces or one comma or
// nothing where a sign or a point starts the next. What one engine alone lets by is refused: a
// path is held to what every engine reads (test/browser/engines.test.ts).

const numberAt = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;

const flagAt = /[01]/y;

const gapAt = /[\t\n\f\r ]*(?:,[\t\n\f\r ]*)?/y;

const spaceAt = /[\t\n\f\r ]*/y;

// A gap and the start of a number after it: the command's numbers are given again.
const againAt = /[\t\n\f\r ]*(?:,[\t\n\f\r ]*)?[+-]?(?:\d|\.\d)/y;

/** What a command takes each time, by its letter in lower case. */
interface Commands {
  readonly [letter: string]: ReadonlyArray<RegExp>;
}

const numbers = (count: number): ReadonlyArray<RegExp> =>
  Array.from({ length: count }, () => numberAt);

const commands: Commands = {
  m: numbers(2),
  l: numbers(2),
  h: numbers(1),
  v: numbers(1),
  c: numbers(6),
  s: numbers(4),
  q: numbers(4),
  t: numbers(2),
  // Two radii, a rotation, two flags of one digit each, and the point the arc ends at.
  a: [numberAt, numberAt, numberAt, flagAt, flagAt, numberAt, numberAt],
  z: [],
};

// The data and how far it is read.
interface Scan {
  readonly data: string;
  at: number;
}

const follows = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  return pattern.test(scan.data);
};

const take = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  const found = pattern.exec(scan.data);

  if (found === null) return false;

  scan.at += found[0].length;

  return true;
};

// The numbers of one command, once: a gap before each but the first after the letter.
const once = (scan: Scan, patterns: ReadonlyArray<RegExp>, first: boolean): boolean =>
  patterns.every((pattern, index) => {
    if (!(first && index === 0)) take(scan, gapAt);

    return take(scan, pattern);
  });

// One command with its numbers, as often as they are given: what is wrong with it, or
// `undefined`.
const command = (scan: Scan): string | undefined => {
  const letter = scan.data[scan.at] ?? "";
  const patterns = commands[letter.toLowerCase()];

  if (patterns === undefined) {
    return `${JSON.stringify(letter)} at ${scan.at} is no command of a path.`;
  }

  scan.at += 1;
  take(scan, spaceAt);

  let whole = once(scan, patterns, true);

  while (whole && patterns.length > 0 && follows(scan, againAt)) {
    whole = once(scan, patterns, false);
  }

  return whole
    ? undefined
    : `${letter} before ${scan.at} lacks a number: a command of a path takes its numbers in full, once or more.`;
};

/**
 * What is wrong with the data of a path, or `undefined` for data every engine parses: it starts
 * with a move, and every command has the numbers it takes.
 */
export const pathProblem = (data: string): string | undefined => {
  const scan: Scan = { data, at: 0 };

  take(scan, spaceAt);

  if (!follows(scan, /[Mm]/y)) return "It starts with a move: M or m.";

  while (scan.at < data.length) {
    const problem = command(scan);

    if (problem !== undefined) return problem;

    take(scan, spaceAt);
  }

  return undefined;
};
