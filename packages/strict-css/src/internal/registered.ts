// The kinds a token of `Token.registered` takes, with the syntax `@property` gives each and the
// value it has where no element sets it. A token is set at the root, so the initial value is
// read nowhere a page draws, and a zero needs no unit of the root's font.

import type { Kind } from "../Css.ts";

export const registrable = {
  color: { syntax: "<color>", initial: "transparent" },
  length: { syntax: "<length-percentage>", initial: "0px" },
  percentage: { syntax: "<percentage>", initial: "0%" },
  number: { syntax: "<number>", initial: "0" },
  angle: { syntax: "<angle>", initial: "0deg" },
  time: { syntax: "<time>", initial: "0s" },
  resolution: { syntax: "<resolution>", initial: "1dppx" },
} as const satisfies Partial<Record<Kind, { syntax: string; initial: string }>>;

/** The syntax and the initial value of a kind, or `undefined` for a kind with no syntax. */
export const syntaxOf = (kind: Kind): { syntax: string; initial: string } | undefined =>
  // SAFETY: `kind` is a key of `registrable`, as `hasOwn` asked.
  Object.hasOwn(registrable, kind) ? registrable[kind as keyof typeof registrable] : undefined;

/** The initial value of a syntax a registered token has. */
export const initialOf = (syntax: string): string | undefined =>
  Object.values(registrable).find((each) => each.syntax === syntax)?.initial;
