// Names. A hashed name is a function of the content it names, so a stylesheet that has a rule
// for a class has the right rule, whichever build wrote it.
//
// A class is a key and a value id with nothing between them: the key is the class's leading
// letters and the value id starts with a digit. A class of a caller's override has `O` before
// its key. That is all a contract's expression reads: `internal/contract.ts` writes it.

import { groupDigits } from "./group-id.ts";
import { groups, longhands } from "./table.ts";

/**
 * Raised when the rule text an encoding produces changes. It is in every hash, so two versions
 * of the package on one page name one content twice, each with its own rule, and never give one
 * class two rule texts.
 */
export const emitter = 2;

// cyrb53: 53 bits from a string, the same in every process. `Hash` of effect is not: its values
// are not stable across versions.
const hash = (text: string): number => {
  let a = 0xde_ad_be_ef;
  let b = 0x41_c6_ce_57;

  for (let index = 0; index < text.length; index++) {
    const code = text.codePointAt(index) ?? 0;

    a = Math.imul(a ^ code, 2_654_435_761);
    b = Math.imul(b ^ code, 1_597_334_677);
  }

  a = Math.imul(a ^ (a >>> 16), 2_246_822_507) ^ Math.imul(b ^ (b >>> 13), 3_266_489_909);
  b = Math.imul(b ^ (b >>> 16), 2_246_822_507) ^ Math.imul(a ^ (a >>> 13), 3_266_489_909);

  return 4_294_967_296 * (2_097_151 & b) + (a >>> 0);
};

const digits = (text: string, length: number, radix: number, from: number): string => {
  let rest = hash(`${emitter}:${text}`);
  let out = "";

  for (let index = 0; index < length; index++) {
    out += String.fromCodePoint(from + (rest % radix));
    rest = Math.floor(rest / radix);
  }

  return out;
};

const letters = (text: string, length: number): string => digits(text, length, 26, 97);

const base36 = (text: string, length: number): string =>
  hash(`${emitter}:${text}`).toString(36).padStart(length, "0").slice(-length);

/** An atom's value id: a digit, then five characters of the hash of its encoding. */
export const valueId = (encoding: string): string => {
  const whole = hash(encoding);

  return `${Math.floor(whole / 36 ** 5) % 10}${whole.toString(36).padStart(5, "0").slice(-5)}`;
};

/**
 * A token group's id: its label, `~` and a hash of its definition as written. The hash keeps two
 * groups of one label apart; the label lets a sentence name the group from its id alone
 * (`shownToken`).
 */
export const groupId = (label: string, definition: string): string =>
  `${label}~${base36(`group:${definition}`, groupDigits)}`;

/** How long the group's part of a custom property's key is. */
const groupLetters = 4;

const nameLetters = 3;

/** The letters of a token group in the keys of its properties: what a part allows a theme by. */
export const groupKey = (name: string): string => letters(`group:${name}`, groupLetters);

/** The key of a custom property: `X`, its group's letters, its own. */
export const customKey = (name: string, token: string): string =>
  `X${groupKey(name)}${letters(`token:${name}.${token}`, nameLetters)}`;

/** A token's custom property, by its `group.name`. */
export const customName = (id: string): string => `--x${base36(`var:${id}`, 6)}`;

/** The custom property a dynamic prop of a recipe is written to. */
export const dynamicName = (name: string): string => `--y${base36(`dynamic:${name}`, 6)}`;

/** A short id of some content, for a name that is made from it. */
export const contentId = (encoding: string): string => hash(encoding).toString(36);

/** Keyframes, by their content. */
export const framesName = (id: string): string => `k${base36(`frames:${id}`, 6)}`;

// The letter each kind of named rule starts with. A fallback of a position is a dashed name.
const ruleLetters = {
  "font-face": "f",
  "counter-style": "c",
  // A palette is a dashed name.
  "font-palette-values": "--q",
  "position-try": "--p",
  page: "g",
  "view-transition": "v",
  "view-transition-class": "w",
  // Named alternates are written under their family: the name orders the rules alone.
  "font-feature-values": "e",
  // A custom function is a dashed name.
  function: "--u",
} as const;

/** The name in the stylesheet of a rule named by its author there, or `undefined`. */
export const exposedName = (id: string): string | undefined =>
  id.startsWith("=") ? id.slice(1) : undefined;

/** A rule a value names, by its kind and its content. */
export const ruleName = (kind: keyof typeof ruleLetters, id: string): string =>
  exposedName(id) ?? `${ruleLetters[kind]}${base36(`${kind}:${id}`, 6)}`;

/** What a short name of a named rule starts with, before the build's prefix. */
export const ruleLead = (kind: keyof typeof ruleLetters): string =>
  ruleLetters[kind].startsWith("--") ? "--" : "";

/** The letter of a kind of named rule in a short name, after the build's prefix. */
export const ruleLetter = (kind: keyof typeof ruleLetters): string =>
  ruleLetters[kind].replace("--", "");

/** The dashed name of an anchor its author named. */
export const anchorText = (name: string): string => `--a${base36(`anchor:${name}`, 6)}`;

/** A mark's class. It has the shape of a token, and no rule. */
export const markClass = (name: string): string => `M${letters(`mark:${name}`, 5)}0`;

/** Every key of the table by its name, for the test that pins them. */
export const keyTable = (): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Object.entries({ ...longhands, ...groups }).map(([name, spec]) => [name, spec.key]),
  );
