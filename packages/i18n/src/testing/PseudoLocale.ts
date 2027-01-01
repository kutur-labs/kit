import type * as Locale from "../Locale.ts";

import * as Translator from "../Translator.ts";

export interface PseudoOptions {
  /** `"rtl"` isolates the output as right-to-left. `pseudoTranslator` uses it as its `dir`. */
  readonly direction?: Locale.Direction | undefined;
  /** Fraction of the text's length added as padding. Defaults to `0.35`. */
  readonly expand?: number | undefined;
  /** Wraps the text in `[...]` so truncation and concatenation show. Defaults to `true`. */
  readonly brackets?: boolean | undefined;
}

const PLAIN = "abcdeghijklnorstuwyzABCDEGHIJKLNORSTUWYZ";
const ACCENTED = "àƀçďéĝĥîĵķĺñôŕšťüŵýžÀƁÇĎÉĜĤÎĴĶĹÑÔŔŠŤÜŴÝŽ";

const ACCENTS: ReadonlyMap<string, string> = new Map(
  Array.from(PLAIN, (letter, index) => [letter, ACCENTED.charAt(index)]),
);

const RLI = "⁧";
const PDI = "⁩";

/** Accents ASCII letters and pads the text to imitate a longer translation. */
export const pseudoText = (text: string, options?: PseudoOptions): string => {
  const accented = text.replace(/[A-Za-z]/g, (letter) => ACCENTS.get(letter) ?? letter);
  const expand = Math.max(0, options?.expand ?? 0.35);
  const padded = accented + "~".repeat(Math.ceil(text.length * expand));
  const bracketed = options?.brackets === false ? padded : `[${padded}]`;

  return options?.direction === "rtl" ? `${RLI}${bracketed}${PDI}` : bracketed;
};

/**
 * A translator for the same locale which accents and pads the literal text of messages.
 * Parameter values, and so interpolated URLs, are left as they are. Brackets and isolates are
 * left out because a message can have several literal chunks.
 */
export const pseudoTranslator = <L extends string>(
  translator: Translator.Translator<L>,
  options?: PseudoOptions,
): Translator.Translator<L> =>
  Translator.makeTranslator(translator.locale, {
    dir: options?.direction ?? translator.dir,
    transformText: (chunk) =>
      pseudoText(chunk, {
        expand: chunk.trim() === "" ? 0 : options?.expand,
        brackets: false,
      }),
  });
