// A name an author gives, in the types and when a style module runs: any text but none, and no
// keyword of CSS. It is written as CSS writes an identifier of it (`CSS.escape`): `été` as it is,
// `a.b` as `a\.b` and `1a` as `\31 a`, so that every engine reads the name the author gave.
// `Css.ident`, `Css.dashed`, `Css.anchorName`, `Css.lines` and the names of `ViewTransition`
// read it. The cells of `Css.areas` are no identifiers and take no escape: `cellOf` reads them.

import type { Loose } from "./value.ts";
import type { Overlong, Wrong } from "./wrong.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";

/** The words a name must not be: each means something else where a name is read. */
export const reserved = [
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

const hex = (code: number): string => `\\${code.toString(16)} `;

/** A name as CSS writes an identifier of it: the CSSOM's serialization of an identifier. */
export const escaped = (name: string): string =>
  Array.from(name)
    .map((char, index) => {
      const code = char.codePointAt(0) ?? 0;

      if (code === 0) return "\uFFFD";

      if (code <= 0x1f || code === 0x7f) return hex(code);

      // A digit first, or after a `-` first, would start a number.
      if (/\d/.test(char) && (index === 0 || (index === 1 && name.startsWith("-")))) {
        return hex(code);
      }

      if (index === 0 && char === "-" && name.length === 1) return "\\-";

      return code >= 0x80 || /[\w-]/.test(char) ? char : `\\${char}`;
    })
    .join("");

/**
 * A name as an identifier, or `InvalidValue`. `also` are words the name must not be where it is
 * read.
 */
export const identOf = (where: string, name: Loose, also: ReadonlyArray<string> = []): string => {
  // A keyword of CSS is one in any case: `NONE` is `none`.
  if (
    !Predicate.isString(name) ||
    name === "" ||
    [...reserved, ...also].includes(name.toLowerCase())
  ) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: `It takes a name: a text of one character or more, and no keyword of CSS${also.length === 0 ? "" : ` nor ${also.join(", ")}`}.`,
    });
  }

  return escaped(name);
};

/**
 * A name as `identOf` reads it: written out, one character or more, and no keyword of CSS nor
 * one of `Also`.
 */
export type Named<N extends string, Also extends string = never> = string extends N
  ? Wrong<"a name is written out: a text widened to string is read by no check">
  : N extends ""
    ? Wrong<"a name is one character or more">
    : Lowercase<N> extends (typeof reserved)[number] | Also
      ? Wrong<`"${N}" is a keyword of CSS, and no name`>
      : unknown;

// At most 256 characters: the types read no longer name (`Overlong`).
const cellText = /^(?=.{1,256}$)-?[A-Z_a-z][\w-]*$/;

/** The name of a cell of `Css.areas`, or `InvalidValue`: a cell is written as it is. */
export const cellOf = (where: string, name: Loose): string => {
  if (
    !Predicate.isString(name) ||
    !cellText.test(name) ||
    reserved.some((word) => word === name.toLowerCase())
  ) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes:
        "It takes a name of at most 256 characters in letters, digits, - and _, that starts with no digit and is no keyword of CSS.",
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
 * A cell's name as `cellOf` reads it: written out, no keyword of CSS, in letters, digits, `-` and
 * `_`, and no digit first.
 */
export type Cell<N extends string, Also extends string = never> = string extends N
  ? Wrong<"a name is written out: a text widened to string is read by no check">
  : Overlong<N> extends true
    ? Wrong<"a name is at most 256 characters">
    : Lowercase<N> extends (typeof reserved)[number] | Also
      ? Wrong<`"${N}" is a keyword of CSS, and no name`>
      : (N extends `-${infer R}` ? R : N) extends `${infer First}${infer Others}`
        ? Lowercase<First> extends Letter | "_"
          ? Rest<Others> extends true
            ? unknown
            : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>
          : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>
        : Wrong<`"${N}" is no name: a name is letters, digits, - and _, and starts with no digit`>;

type TagCharacter =
  | Letter
  | Digit
  | (" " | "!" | "#" | "$" | "%" | "&" | "'" | "(" | ")" | "*" | "+" | "," | "-" | "." | "/")
  | (":" | ";" | "<" | "=" | ">" | "?" | "@" | "[" | "]" | "^" | "_" | "`" | "{" | "|" | "}" | "~");

/**
 * Whether a text is what an engine keeps as an OpenType tag: 1 to 4 characters of printable
 * ASCII, with no quote or backslash (each is written escaped, which an engine reads as more
 * characters).
 */
export type OpenTypeTag<
  T extends string,
  Read extends ReadonlyArray<unknown> = [],
> = string extends T
  ? false
  : T extends `${infer C}${infer R}`
    ? Lowercase<C> extends TagCharacter
      ? R extends ""
        ? true
        : Read["length"] extends 3
          ? false
          : OpenTypeTag<R, readonly [...Read, unknown]>
      : false
    : false;
