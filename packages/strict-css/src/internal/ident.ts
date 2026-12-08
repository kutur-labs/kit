// A name an author gives, in the types and when a style module runs: letters, digits, `-` and
// `_`, with no digit first and no keyword of CSS. `Css.ident`, `Css.dashed`, `Css.anchorName` and the
// names of `ViewTransition` read it.

import type { Loose } from "./value.ts";
import type { Wrong } from "./wrong.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";

const identText = /^-?[A-Z_a-z][\w-]*$/;

// The words a name must not be: each means something else where a name is read.
const reserved = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "revert-rule",
  "default",
  "none",
  "auto",
] as const;

/** A name, or `InvalidValue`. `also` are words the name must not be where it is read. */
export const identOf = (where: string, name: Loose, also: ReadonlyArray<string> = []): string => {
  // A keyword of CSS is one in any case: `NONE` is `none`.
  if (
    !Predicate.isString(name) ||
    !identText.test(name) ||
    [...reserved, ...also].includes(name.toLowerCase())
  ) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: `It takes a name in letters, digits, - and _, that starts with no digit and is no keyword of CSS${also.length === 0 ? "" : ` nor ${also.join(", ")}`}.`,
    });
  }

  return name;
};

type Letter =
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z");

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type Rest<S extends string> = S extends `${infer C}${infer R}`
  ? Lowercase<C> extends Letter | Digit | "-" | "_"
    ? Rest<R>
    : false
  : true;

/**
 * A name as `identOf` reads it: written out, no keyword of CSS nor one of `Also`, in letters,
 * digits, `-` and `_`, and no digit first.
 */
export type Named<N extends string, Also extends string = never> = string extends N
  ? Wrong<"a name is written out: a text widened to string is read by no check">
  : Lowercase<N> extends (typeof reserved)[number] | Also
    ? Wrong<`"${N}" is a keyword of CSS, and no name`>
    : (N extends `-${infer R}` ? R : N) extends `${infer First}${infer Others}`
      ? Lowercase<First> extends Letter | "_"
        ? Rest<Others> extends true
          ? unknown
          : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>
        : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>
      : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>;
