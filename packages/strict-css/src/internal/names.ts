// Names. A hashed name is a function of the content it names, so a stylesheet that has a rule
// for a class has the right rule, whichever build wrote it.
//
// A class token is a key and a value id with nothing between them: the key is the token's
// leading letters and the value id starts with a digit. That one fact is all `Style` knows: a
// part's two expressions are written here, by the code that names the keys.

import { InvalidValue } from "./errors.ts";
import { group, groupOf, groups, longhand, longhands, pseudoLetter } from "./table.ts";

/**
 * Raised when the rule text an encoding produces changes. It is in every hash, so two versions
 * of the package on one page name one content twice, each with its own rule, and never give one
 * class two rule texts.
 */
export const emitter = 1;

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

/** The custom property a view sets with `Style.set`. */
export const dynamicName = (name: string): string => `--y${base36(`dynamic:${name}`, 6)}`;

/** A short id of some content, for a name that is made from it. */
export const contentId = (encoding: string): string => hash(encoding).toString(36);

/** Keyframes, by their content. */
export const framesName = (id: string): string => `k${base36(`frames:${id}`, 6)}`;

/** A mark's class. It has the shape of a token, and no rule. */
export const markClass = (name: string): string => `M${letters(`mark:${name}`, 5)}0`;

/** What a part's facts come to: the markers a look on it may carry, and the longhands it writes. */
export interface PartFacts {
  readonly facts: ReadonlyArray<string>;
  readonly writes: ReadonlyArray<string>;
}

const keyOf = (name: string): string | undefined => (longhand(name) ?? group(name))?.key;

// The keys that set a longhand: its own, and its group's.
const settersOf = (names: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...new Set(
    names.flatMap((name) => [longhand(name)?.key, groupOf(name)?.key].flatMap((key) => key ?? [])),
  ),
];

const oneOf = (keys: ReadonlyArray<string>): string => `(?:${keys.join("|")})`;

// A marker of a fact the part lacks.
const reading = (facts: ReadonlyArray<string>): string =>
  facts.length === 0 ? String.raw`\?` : String.raw`\?(?!${oneOf(facts)}$)`;

const refusing = (alternatives: ReadonlyArray<string>): string =>
  alternatives.length === 1 ? `^${alternatives[0]}` : `^${oneOf(alternatives)}`;

// What no look on the part may be, the component's or a caller's: a key the part writes inline,
// a fact it lacks. A contract's second expression is what a caller's may not be besides, so
// nothing is written twice.
const own = (facts: PartFacts): string => {
  const written = settersOf(facts.writes);

  return refusing([
    ...(written.length === 0 ? [] : [String.raw`${oneOf(written)}[\d!]`]),
    reading(facts.facts),
  ]);
};

// A caller's token of a token group or a pseudo-element the contract does not list.
const extras = (also: ReadonlyArray<string>): ReadonlyArray<string> => {
  const themed = also.flatMap((name) => (name.startsWith("--") ? [groupKey(name.slice(2))] : []));

  const drawn = also.flatMap((name) => pseudoLetter(name) ?? []);

  return [
    themed.length === 0 ? "X" : String.raw`X(?!${oneOf(themed)}[a-z]{${nameLetters}}[\d!])`,
    drawn.length === 0 ? "[a-z]+[A-Z]" : `[a-z]+(?![${drawn.join("")}])[A-Z]`,
  ];
};

const unknownKey = (where: string, name: string): never => {
  throw new InvalidValue({
    where,
    value: JSON.stringify(name),
    takes: "It takes the keys a look sets, a token group as --group, or a pseudo-element.",
  });
};

const isExtra = (name: string): boolean =>
  name.startsWith("--") || pseudoLetter(name) !== undefined;

/** The expressions of a part whose caller may set every property but `denied`, and `also`. */
export const denying = (
  facts: PartFacts,
  denied: ReadonlyArray<string>,
  also: ReadonlyArray<string>,
): string => {
  for (const name of denied) if (longhand(name) === undefined) unknownKey("Part.deny", name);

  for (const name of also) if (!isExtra(name)) unknownKey("Part.deny", name);

  // An animation beats every declaration, so no contract can hold keyframes to a list.
  const keys = settersOf([...denied, "animationName"]);

  return `${own(facts)} ${refusing([String.raw`${oneOf(keys)}[\d!]`, ...extras(also)])}`;
};

/** The expressions of a part whose caller may set `allowed` and nothing else. */
export const allowing = (facts: PartFacts, allowed: ReadonlyArray<string>): string => {
  const names = new Set<string>();

  for (const name of allowed) {
    if (isExtra(name)) continue;

    const members =
      group(name)?.longhands ??
      (longhand(name) === undefined ? unknownKey("Part.allow", name) : [name]);

    for (const member of members) {
      if (facts.writes.includes(member) || member === "animationName") {
        throw new InvalidValue({
          where: "Part.allow",
          value: JSON.stringify(name),
          takes:
            member === "animationName"
              ? "A contract allows no animationName: an animation beats every declaration."
              : `effect/ui/kit writes ${member} inline on this part, so no class can set it.`,
        });
      }

      names.add(member);
    }
  }

  // A group is allowed with all of its longhands.
  const keys = [
    ...[...names].flatMap((name) => keyOf(name) ?? []),
    ...Object.values(groups).flatMap((spec) =>
      spec.longhands.every((member) => names.has(member)) ? [spec.key] : [],
    ),
  ];

  const others =
    keys.length === 0 ? String.raw`[a-z]+[\d!]` : String.raw`(?!${oneOf(keys)}[\d!])[a-z]+[\d!]`;

  return `${own(facts)} ${refusing([others, ...extras(allowed)])}`;
};

/** Every key of the table by its name, for the test that pins them. */
export const keyTable = (): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Object.entries({ ...longhands, ...groups }).map(([name, spec]) => [name, spec.key]),
  );
