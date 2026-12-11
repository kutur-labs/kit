// Selector text read at its top level: outside strings, brackets and parentheses, where a comma
// separates a list and a combinator separates compounds. Read by UTF-16 unit, as `slice` counts:
// every delimiter is one.

// Each unit of `text` with whether it lies at the top level.
const levels = (text: string): ReadonlyArray<boolean> => {
  const top: Array<boolean> = [];
  let depth = 0;
  let quote: string | undefined;
  let escaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    top.push(depth === 0 && quote === undefined && !escaped);

    if (escaped) {
      escaped = false;
    } else if (character === "\\") {
      escaped = true;
    } else if (quote !== undefined) {
      if (character === quote) quote = undefined;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "(" || character === "[") {
      depth += 1;
    } else if (character === ")" || character === "]") {
      depth = Math.max(0, depth - 1);
    }
  }

  return top;
};

// The indexes of the top-level units of `text` that `pattern` matches.
const topLevel = (text: string, pattern: RegExp): ReadonlyArray<number> =>
  levels(text).flatMap((isTop, index) => (isTop && pattern.test(text[index] ?? "") ? [index] : []));

/** The complex selectors of a selector list, as `a, .b > c` gives `a` and `.b > c`. */
export const complexSelectors = (list: string): ReadonlyArray<string> =>
  [-1, ...topLevel(list, /,/)].flatMap((comma, index, commas) => {
    const part = list.slice(comma + 1, commas[index + 1] ?? list.length).trim();

    return part === "" ? [] : [part];
  });

/** The compound a complex selector matches: what follows its last top-level combinator. */
export const subjectOf = (complex: string): string => {
  const text = complex.trim();

  return text.slice((topLevel(text, /[\s>+~]/).at(-1) ?? -1) + 1);
};

/** Whether a compound names a class at its top level, not inside `:not()` or an attribute. */
export const namesClass = (compound: string): boolean =>
  topLevel(compound, /\./).some((index) => /[\w-]/.test(compound[index + 1] ?? ""));

/** Whether `selector` parses as a selector list in this engine. */
export const parses = (selector: string): boolean => {
  try {
    document.createDocumentFragment().querySelector(selector);

    return true;
  } catch {
    return false;
  }
};
