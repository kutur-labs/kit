/**
 * Looks: what an element is drawn with. A look is a typed value made from an object of keys,
 * each a longhand or a group with its whole cascade. One key is one class.
 *
 * ```ts
 * export const control = Look.make({
 *   display: "inline-flex",
 *   paddingInline: "0.75rem",
 *   opacity: [1, Cond.state("disabled")(0.5)],
 * })
 * ```
 *
 * A style module imports this module. A view imports the looks and gives them to `Style`.
 *
 * @since 0.1.0
 */

import type { Cascade, When } from "./Cond.ts";
import type { Frames, Kind, ReadsOf, Value } from "./Css.ts";
import type { Key, Moved, Natural, PropName, PseudoName, Sets, ValueOf } from "./internal/table.ts";

import * as Predicate from "effect/Predicate";

import { atom, cascade, framed, tokens, type Entry } from "./internal/atom.ts";
import { Clash, InvalidValue, Unreachable, shown } from "./internal/errors.ts";
import { contentId } from "./internal/names.ts";
import { putKeyframes, store } from "./internal/registry.ts";
import { group, kebab, longhand, movedTo, pseudoLetter } from "./internal/table.ts";
import { token } from "./internal/token.ts";
import { read, wholeOf, type Single } from "./internal/value.ts";

declare const LookId: unique symbol;

/**
 * A look. `K` is the keys it sets: a group as its longhands, keyframes as what they animate, a
 * theme as `--group`, a pseudo-element as `::before`. `S` is the facts of a part it reads.
 *
 * Opaque: it has no member a program can read and no relation to `string`, so `.class(look)` is
 * a type error. `Style` puts looks on elements.
 */
export interface Look<out K extends string = never, out S extends string = never> {
  readonly [LookId]: { readonly keys: K; readonly facts: S };
}

/** Looks, holes and lists of them: what a component's `style` option takes. */
export type Items<L> = L | false | null | undefined | ReadonlyArray<Items<L>>;

/** What `Look.make` takes: each key with its value, or its cascade. */
export type Input = { readonly [K in Key]?: Cascade<ValueOf<K>> } & {
  readonly [K in keyof Moved]?: Moved[K];
};

// A number below 0 written as text for a key that reads none. A cascade's steps and a composed
// value are left to `Look.make`, which refuses the same text when the style module runs.
type Negative<K, V> = K extends Natural
  ? V extends string | number
    ? `${V}` extends `-${string}`
      ? `strict-css: "${K & string}" takes no value below 0`
      : V
    : V
  : V;

/** What `Look.make` says of an input: an unknown key's value type is the sentence the author reads. */
export type Checked<I> = {
  readonly [K in keyof I]: K extends Key
    ? Negative<K, I[K]>
    : K extends keyof Moved
      ? Moved[K]
      : `strict-css: "${K & string}" is not a property a look sets`;
};

// What one key's cascade reads: the facts of its conditions, and those its values read.
type StepFacts<V> =
  V extends ReadonlyArray<infer E>
    ? E extends When<infer W, infer S, boolean>
      ? S | ReadsOf<W>
      : ReadsOf<E>
    : ReadsOf<V>;

/** The facts of a part an input reads. */
export type FactsOf<I> = { readonly [K in keyof I]: StepFacts<I[K]> }[keyof I];

type FramesIn<V> =
  V extends Frames<infer P>
    ? P
    : V extends ReadonlyArray<infer E>
      ? FramesIn<E>
      : V extends When<infer W, string, boolean>
        ? FramesIn<W>
        : never;

type Animated<I> = I extends { readonly animationName: infer A } ? FramesIn<A> : never;

type KeysOf<I> = Sets<keyof I> | Animated<I>;

// A frame holds values, not cascades, and reads no fact of a part.
type Frame = {
  readonly [K in Key]?: Exclude<ValueOf<K>, Value<Kind, string>> | (Value<Kind> & ValueOf<K>);
};

type Stop = "from" | "to" | `${number}%`;

// SAFETY: a look is opaque. At runtime it is its tokens, which only `Style` reads.
const look = <K extends string, S extends string>(text: string): Look<K, S> =>
  text as string & Look<K, S>;

// What is written for the keys of a look or of a frame, by key.
type Entries = Readonly<Record<string, Entry | undefined>>;

const entriesOf = (where: string, input: Entries): ReadonlyArray<[string, Entry]> => {
  if (!Predicate.isObject(input)) {
    throw new InvalidValue({
      where,
      value: shown(input),
      takes: "It takes an object of keys and their values.",
    });
  }

  return Object.entries(input).flatMap(([name, written]) =>
    written === undefined ? [] : [[name, written]],
  );
};

const specOf = (where: string, name: string) => {
  const own = longhand(name);
  const shared = own === undefined ? group(name) : undefined;
  const spec = own ?? shared;

  if (spec === undefined) {
    throw new InvalidValue({
      where,
      value: `the key ${JSON.stringify(name)}`,
      takes:
        movedTo(name)?.replace("strict-css: w", "W").concat(".") ??
        "It is not a property a look sets.",
    });
  }

  return { spec, members: shared?.longhands };
};

const build = (where: string, input: Entries, pseudo: string): string => {
  const letter = pseudoLetter(pseudo) ?? "";
  const classes: Array<string> = [];
  const reads = new Set<string>();
  const set = new Set<string>();

  for (const [name, written] of entriesOf(where, input)) {
    const { spec, members } = specOf(where, name);
    const { steps, reads: facts } = cascade(name, spec, written);

    for (const fact of facts) reads.add(fact);

    if (members === undefined) {
      set.add(name);
      classes.push(
        atom(`${spec.key}${letter}`, { rank: "own", property: [kebab(name)], pseudo, steps }),
      );

      continue;
    }

    const earlier = members.find((member) => set.has(member));

    if (earlier !== undefined) {
      throw new Unreachable({
        key: earlier,
        reason: `${name}, set after it in the same look, replaces it. Set ${earlier} after ${name}.`,
      });
    }

    if (letter === "") {
      // The group's own atom, and a tombstone for each longhand: a look set later removes what a
      // look before it set.
      classes.push(
        atom(spec.key, { rank: "group", property: [kebab(name)], pseudo, steps }),
        ...members.map((member) => `${longhand(member)?.key ?? ""}!`),
      );

      continue;
    }

    // A pseudo-element holds longhands only, so its keys have one rank.
    for (const member of members) {
      classes.push(
        atom(`${longhand(member)?.key ?? ""}${letter}`, {
          rank: "own",
          property: [kebab(member)],
          pseudo,
          steps,
        }),
      );
    }
  }

  return tokens(classes, reads);
};

/**
 * Makes a look. A value is the value at rest, or a list: the value at rest, then each
 * condition's. A later step that applies wins. A list of steps alone sets nothing at rest.
 *
 * It throws `InvalidValue` for a value its key does not take, which is what a value behind a
 * cast meets, and `Unreachable` for a declaration that can never draw.
 *
 * @since 0.1.0
 */
export const make = <const I extends Input>(input: I & Checked<I>): Look<KeysOf<I>, FactsOf<I>> =>
  look(build("Look.make", input, ""));

/**
 * One look per name, made by one function: a scale.
 *
 * ```ts
 * export const stack = Look.each([1, 2, 3], (step) => ({ display: "grid", rowGap: `${step / 4}rem` }))
 *
 * stack[2]
 * ```
 *
 * @since 0.1.0
 */
export const each = <const N extends string | number, const I extends Input>(
  names: ReadonlyArray<N>,
  from: (name: N) => I & Checked<I>,
): { readonly [Name in N]: Look<KeysOf<I>, FactsOf<I>> } => {
  const looks = Object.fromEntries(
    names.map((name) => [name, look<KeysOf<I>, FactsOf<I>>(build("Look.each", from(name), ""))]),
  );

  // SAFETY: Object.fromEntries forgets its keys. They are `names`, each with its look.
  return looks as typeof looks & { readonly [Name in N]: Look<KeysOf<I>, FactsOf<I>> };
};

type KeysIn<L> = L extends Look<infer K, string> ? K : never;

type FactsIn<L> = L extends Look<string, infer S> ? S : never;

/**
 * Several looks as one, for a look that is more than one object of keys: a theme of a token
 * group with the declarations that read it, or an element with its pseudo-element. A later
 * look wins per key, as on an element.
 *
 * ```ts
 * export const solid = Look.all(
 *   Token.theme(layers, { edge: lift }),
 *   Look.make({ color: tone.on, backgroundColor: tone.base }),
 * )
 * ```
 *
 * @since 0.1.0
 */
export const all = <const L extends ReadonlyArray<Look<string, string>>>(
  ...looks: L
): Look<KeysIn<L[number]>, FactsIn<L[number]>> => {
  const byKey = new Map<string, string>();
  const reads = new Set<string>();

  for (const given of looks) {
    // A look is its tokens, here as on an element: one compiled by another build is text too.
    const items = Predicate.isString(given) ? given.split(" ").filter((item) => item !== "") : [];

    if (!Predicate.isString(given) || items.some((item) => !token.test(item))) {
      throw new InvalidValue({
        where: "Look.all",
        value: shown(given),
        takes: "It takes looks: what Look.make, Look.pseudo, Token.theme and a mark's look are.",
      });
    }

    for (const item of items) {
      if (item.startsWith("?")) reads.add(item.slice(1));
      // The key is the token's leading letters. A tombstone stays: it is what removes a
      // longhand of a look applied before this one.
      else byKey.set(item.replace(/[\d!].*$/, ""), item);
    }
  }

  return look(tokens([...byKey.values()], reads));
};

/**
 * Declarations on a pseudo-element of the element the look goes on. In a contract its key is the
 * pseudo-element's name.
 *
 * @since 0.1.0
 */
export const pseudo = <const E extends PseudoName, const I extends Input>(
  element: E,
  input: I & Checked<I>,
): Look<E, FactsOf<I>> => {
  if (pseudoLetter(element) === undefined) {
    throw new InvalidValue({
      where: "Look.pseudo",
      value: shown(element),
      takes: "It takes ::before, ::after, ::placeholder or ::backdrop.",
    });
  }

  return look(build(`Look.pseudo(${element})`, input, element));
};

/**
 * Keyframes, as a value of `animationName`. A frame holds values, not cascades: a condition has
 * no meaning inside an animation.
 *
 * ```ts
 * const pop = Look.keyframes({ from: { opacity: 0, scale: 0.96 } })
 *
 * export const appear = Look.make({ animationName: pop, animationDuration: "200ms" })
 * ```
 *
 * @since 0.1.0
 */
export const keyframes = <const F extends { readonly [S in Stop]?: Frame }>(
  frames: F & { readonly [S in keyof F]: Checked<F[S]> },
): Frames<Extract<{ readonly [S in keyof F]: Sets<keyof F[S]> }[keyof F], PropName>> => {
  const stops = Object.entries<Frame | undefined>(frames).map(([stop, frame]) => {
    if (!/^(?:from|to|(?:\d+\.?\d*|\.\d+)%)$/.test(stop) || !Predicate.isObject(frame)) {
      throw new InvalidValue({
        where: "Look.keyframes",
        value: shown(stop),
        takes: 'A stop is "from", "to" or a percentage, with an object of keys and their values.',
      });
    }

    return {
      stop,
      declarations: Object.entries<Single | undefined>(frame).flatMap(([name, written]) => {
        const where = `Look.keyframes: ${stop}: ${name}`;
        const { spec } = specOf("Look.keyframes", name);

        if (written === undefined) return [];

        if (Array.isArray(written)) {
          throw new InvalidValue({
            where,
            value: "a cascade",
            takes:
              "A frame holds values, not cascades: a condition has no meaning inside an animation.",
          });
        }

        const value = read(where, spec, written);

        if (value.reads.length > 0) {
          throw new InvalidValue({
            where,
            value: `a value that reads ${value.reads.join(", ")}`,
            takes: "A frame reads no fact of a part.",
          });
        }

        return [{ property: kebab(name), value: wholeOf(value) }];
      }),
    };
  });

  const encoding = JSON.stringify(stops);
  const id = contentId(encoding);
  const held = store().keyframes.get(id);

  if (held !== undefined && JSON.stringify(held.stops) !== encoding) {
    throw new Clash({
      named: `the keyframes ${id}`,
      first: JSON.stringify(held.stops),
      second: encoding,
      hashed: true,
    });
  }

  putKeyframes({ id, stops });

  const made = framed(id);

  // SAFETY: Frames is opaque. Its type holds what the keyframes animate; a cascade takes the
  // data back by the key `framed` set.
  return made as typeof made &
    Frames<Extract<{ readonly [S in keyof F]: Sets<keyof F[S]> }[keyof F], PropName>>;
};
