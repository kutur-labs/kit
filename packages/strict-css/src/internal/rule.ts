// The rules a value names: the faces of a font family, a counter style, a fallback of a position,
// a page, a view transition, named alternates and a custom function. Each is made of blocks of declarations, named by its content and
// read by a value of one kind, so the stylesheet has the rule where a class reads the value and
// nowhere else. `FontFace`, `CounterStyle`, `PositionTry`, `Page` and `ViewTransition` make them.

import type { Kind, Value } from "../Css.ts";
import type { Block, Declaration } from "./store.ts";

import * as Predicate from "effect/Predicate";

import { below } from "./baseline.ts";
import { InvalidValue, shown } from "./errors.ts";
import { contentId, emitter } from "./names.ts";
import { putRule, putRuleName } from "./registry.ts";
import { group, kebab, leadOf, longhand } from "./table.ts";
import {
  anchoredWithin,
  compose,
  framesOf,
  isComposed,
  kindOf,
  read,
  Ref,
  wholeOf,
  type Loose,
  type RuleKind,
  type Single,
} from "./value.ts";

/** Refuses with `InvalidValue`. */
export const refuse = (where: string, value: string, takes: string): never => {
  throw new InvalidValue({ where, value, takes });
};

/** By the id of a form of an at-rule, the engines that keep it. */
export interface ReadBy {
  readonly [form: string]: string;
}

/**
 * The forms of an at-rule that some engines keep and others drop, as scripts/engines.json has
 * them under `descriptors`, with the engines that keep each: what the build's `engines` holds a
 * rule to. A form every engine keeps is not here. test/rules-engines.test.ts holds this to the
 * file.
 */
export const readBy: ReadBy = {
  "@font-face|font-weight|auto": "Chromium",
  "@font-face|font-weight|bold 900": "Firefox",
  "@font-face|font-style|auto": "Chromium",
  "@font-face|font-stretch|auto": "Chromium",
  "@font-face|font-stretch|condensed expanded": "Firefox",
  '@font-face|font-variation-settings|"wght" 400': "Chromium and Firefox",
  "@font-face|font-variation-settings|normal": "Chromium and Firefox",
  "@font-face|font-language-override|normal": "Firefox",
  '@font-face|font-language-override|"TRK"': "Firefox",
  "@counter-style|speak-as|auto": "Chromium and Firefox",
  "@counter-style|speak-as|bullets": "Chromium and Firefox",
  "@counter-style|speak-as|numbers": "Chromium and Firefox",
  "@counter-style|speak-as|words": "Chromium and Firefox",
  "@counter-style|speak-as|spell-out": "Chromium",
  "@counter-style|speak-as|decimal": "Chromium and Firefox",
  '@font-face|src|format("collection")': "Chromium",
  '@font-face|src|format("svg")': "WebKit",
  "@font-face|src|tech(features-graphite)": "Firefox",
  "@font-face|src|tech(color-COLRv1)": "Chromium and Firefox",
  "@font-face|src|tech(color-SVG)": "Firefox and WebKit",
  "@font-face|src|tech(color-sbix)": "Chromium and WebKit",
  "@font-face|src|tech(color-CBDT)": "Chromium",
  "@page|size|10vw 20vh": "Chromium and WebKit",
  "@page|margin-top|10vw": "Chromium and WebKit",
  "@page|page-orientation|upright": "Chromium and Firefox",
  "@page|page-orientation|rotate-left": "Chromium and Firefox",
  "@page|page-orientation|rotate-right": "Chromium and Firefox",
  "@page|page-margin-safety|clamp": "Chromium",
  "@page|selector|:blank": "Firefox",
  "@page|box|top-center": "Chromium",
  "@view-transition|navigation|auto": "Chromium and WebKit",
  "@view-transition|navigation|none": "Chromium and WebKit",
  "@view-transition|types|slide": "Chromium and WebKit",
  "@function|result|1px": "Chromium and WebKit",
  "@function|parameter|<color>": "Chromium and WebKit",
  "@function|returns|<color>": "Chromium and WebKit",
  "@function|parameter|<length-percentage>": "Chromium and WebKit",
  "@function|returns|<length-percentage>": "Chromium and WebKit",
  "@function|parameter|<percentage>": "Chromium and WebKit",
  "@function|returns|<percentage>": "Chromium and WebKit",
  "@function|parameter|<number>": "Chromium and WebKit",
  "@function|returns|<number>": "Chromium and WebKit",
  "@function|parameter|<angle>": "Chromium and WebKit",
  "@function|returns|<angle>": "Chromium and WebKit",
  "@function|parameter|<time>": "Chromium and WebKit",
  "@function|returns|<time>": "Chromium and WebKit",
  "@function|default|<length-percentage>: 2px": "Chromium and WebKit",
  // A call given to another's argument: Chromium reads `--f(--f(1px))` and computes nothing of
  // it. test/browser/functions.test.ts asks each engine.
  "@function|argument|a call": "WebKit",
};

/**
 * Refuses a form of an at-rule fewer engines keep than the build asks for: `form` is its id in
 * `readBy`, the form the option is written as. `named` is what the sentence names in its place
 * where the form's text is no value the author wrote: `@function` for the rule itself.
 */
export const heldTo = (where: string, form: string, named?: string): void => {
  const engines = readBy[form];
  const said = engines === undefined ? undefined : below(engines);

  if (said !== undefined) refuse(where, named ?? form.split("|").slice(1).join(": "), said);
};

/** The options a constructor is given, by name: each is read back by what takes it. */
export interface Options {
  readonly [option: string]: Loose;
}

/** The options of a constructor, or `InvalidValue` for what is no object. */
export const optionsOf = (where: string, given: Loose): Options => {
  if (!Predicate.isObject(given) || Array.isArray(given) || Predicate.hasProperty(given, "tree")) {
    return refuse(where, shown(given), "It takes an object of its options.");
  }

  // SAFETY: an object that is no list and no composed value: its members are read by name.
  return given as Options;
};

/** Refuses an option the constructor does not have: one behind a cast, or a name mistyped. */
export const onlyOptions = (where: string, given: Options, known: ReadonlyArray<string>): void => {
  for (const name of Object.keys(given)) {
    if (!known.includes(name)) {
      refuse(where, `the option ${JSON.stringify(name)}`, `It takes ${known.join(", ")}.`);
    }
  }
};

/** One of some keywords, or `InvalidValue`. */
export const oneOf = <const W extends string>(
  where: string,
  given: Loose,
  known: ReadonlyArray<W>,
): W => {
  const found = known.find((word) => word === given);

  return found ?? refuse(where, shown(given), `It takes one of ${known.join(", ")}.`);
};

/** A percentage of 0 or more as text, or `InvalidValue`. */
export const percentOf = (where: string, given: Loose): string =>
  Predicate.isString(given) && /^(?:0|[1-9]\d*)(?:\.\d*[1-9])?%$/.test(given)
    ? given
    : refuse(where, shown(given), 'It takes a percentage of 0 or more, as "90%".');

/**
 * The declarations of a record of properties, each held to what its key takes: a value, never
 * branches, that reads no fact of a part. `allows` says of a key whether the rule takes it.
 */
export const declarationsOf = (
  where: string,
  fields: Loose,
  allows: (name: string) => string | undefined = () => undefined,
): ReadonlyArray<Declaration> => {
  const written = Object.entries(optionsOf(where, fields));

  if (written.length === 0) {
    refuse(where, "no property", "It sets a property: give it one, or leave it out.");
  }

  const seen = new Map<string, string>();

  evenly(where, written);

  return written.map(([name, given]) => {
    const own = longhand(name);
    const shared = own === undefined ? group(name) : undefined;
    const spec = own ?? shared;
    const refused = spec === undefined ? "It is not a property a look sets." : allows(name);

    if (spec === undefined || refused !== undefined) {
      return refuse(where, `the key ${JSON.stringify(name)}`, refused ?? "");
    }

    const frames = framesOf(given);

    if (
      frames === undefined &&
      Predicate.isObject(given) &&
      !Predicate.hasProperty(given, "tree")
    ) {
      refuse(
        `${where}: ${name}`,
        "branches",
        "It holds values, never branches: a condition has no meaning inside this rule.",
      );
    }

    if (frames !== undefined && !spec.frames) {
      refuse(`${where}: ${name}`, "keyframes", "Keyframes are a value of animationName.");
    }

    // SAFETY: `read` refuses what is no value of the key.
    const value =
      frames === undefined ? read(`${where}: ${name}`, spec, given as Single) : undefined;

    // A side of an anchor of the other axis is refused here as in a look: the types refuse it
    // in both.
    if (value !== undefined) anchoredWithin(`${where}: ${name}`, spec.range, value.tree);

    if (value !== undefined && value.reads.length > 0) {
      refuse(
        `${where}: ${name}`,
        `a value that reads ${value.reads.join(", ")}`,
        "It reads no fact of a part.",
      );
    }

    // A group and one of its longhands would be decided by their order in the rule.
    for (const member of shared?.longhands ?? [name]) {
      const other = seen.get(member);

      if (other !== undefined) {
        refuse(
          where,
          `the keys ${JSON.stringify(other)} and ${JSON.stringify(name)}`,
          "Both set one longhand: write the longhands.",
        );
      }

      seen.set(member, name);
    }

    return {
      property: kebab(name),
      value: value === undefined ? [Ref.Frames({ id: frames ?? "" })] : wholeOf(value),
    };
  });
};

// The lists a browser reads side by side are of one length in a rule as in a look: each has as
// many values as the key that leads the set, or is one value for every one of them.
const evenly = (where: string, written: ReadonlyArray<readonly [string, Loose]>): void => {
  const sets = new Map<string, Map<string, number>>();

  for (const [name, given] of written) {
    const lead = leadOf(name);

    if (lead === undefined) continue;

    // SAFETY: a value of a rule is a single value, or what `read` refuses below.
    const single = given as Single;

    const count =
      isComposed(single) && kindOf(single) === "list"
        ? (single.items?.length ?? 1)
        : name === lead
          ? 1
          : undefined;

    if (count === undefined) continue;

    const found = sets.get(lead) ?? new Map<string, number>();

    sets.set(lead, found.set(name, count));
  }

  for (const [lead, found] of sets) {
    if (new Set(found.values()).size > 1) {
      refuse(
        where,
        `lists of ${[...found.keys()].sort().join(", ")}`,
        `A browser reads these lists side by side: each has as many values as ${lead}, or is one value for every one of them.`,
      );
    }
  }
};

/** A block with no rule inside it. */
export const block = (prelude: string, declarations: ReadonlyArray<Declaration>): Block => ({
  prelude,
  declarations,
  nested: [],
});

/**
 * Holds a rule under the name of its content, and gives the value that names it: a value of one
 * kind, read by the keys that take that kind and by no other.
 */
export const named = <K extends Kind>(
  kind: RuleKind,
  of: K,
  ...given:
    | readonly [blocks: ReadonlyArray<Block>]
    | readonly [name: string, blocks: ReadonlyArray<Block>]
): Value<K, never> => {
  const [name, blocks] = given.length === 2 ? given : [undefined, given[0]];
  const encoding = JSON.stringify([emitter, kind, blocks]);

  // A rule its author names is that name's: one name, one content. A name that starts with `=`
  // is the rule's name in the stylesheet too: `ViewTransition.exposed`.
  const id =
    name === undefined
      ? contentId(encoding)
      : name.startsWith("=")
        ? name
        : contentId(JSON.stringify([kind, name]));

  if (name !== undefined) putRuleName(kind, name, encoding);

  putRule({ kind, id, blocks, encoding });

  const made = compose(of, [Ref.Rule({ kind, id })]);

  // SAFETY: Value is opaque: the key that takes it reads it back by the brand `compose` set.
  return made as typeof made & Value<K, never>;
};
