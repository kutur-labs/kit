/**
 * Named alternates of a font family: `@font-feature-values`, the indices of a font's swashes,
 * stylistic sets and character variants under names, and the value of `fontVariantAlternates`
 * that turns them on by those names.
 *
 * ```ts
 * // type.css.ts
 * const display = FontFace.family(
 *   FontFace.make({ sources: [FontFace.source(Css.url("/fonts/display.woff2"), { format: "woff2" })] }),
 * )
 *
 * export const alternates = FontFeatures.make(display, {
 *   swash: { flourish: 1 },
 *   styleset: { rounded: [3, 5] },
 * })
 *
 * export const title = Look.make({
 *   fontFamily: display,
 *   fontVariantAlternates: FontFeatures.alternates(alternates, { swash: "flourish" }),
 * })
 * ```
 *
 * `alternates` takes the names of the rule it is given and no other, so a name no block of the
 * family has is a type error. A browser draws the alternates where the element's font is of the
 * rule's family. The stylesheet has the rule where a class reads a value of it.
 *
 * Every engine reads the rule, its family, and a whole number 0 or more for an index. Each drops
 * a generic family, a negative index or one with a fraction, a second index of a swash, a
 * stylistic, an ornament or an annotation, and a third of a character variant: the options take
 * none of them. No engine reads `@historical-forms`; `historicalForms` turns on the font's own.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Family } from "./FontFace.ts";
import type { OutOfRange } from "./internal/decimal.ts";
import type { Cell } from "./internal/ident.ts";
import type { Block } from "./internal/store.ts";
import type { IsUnion, Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import { cellOf } from "./internal/ident.ts";
import { shared } from "./internal/realm.ts";
import { putRuleName } from "./internal/registry.ts";
import { named, optionsOf, refuse } from "./internal/rule.ts";
import { compose, isComposed, listOf, Ref, type Loose, type Tree } from "./internal/value.ts";

const TypeId: unique symbol = Symbol.for("@kutur-kit/strict-css/FontFeatures");

/**
 * The names of each kind of alternate a rule has: `never` for a kind it has none of.
 *
 * @since 0.1.0
 * @category models
 */
export interface Names {
  readonly swash: string;
  readonly stylistic: string;
  readonly ornaments: string;
  readonly annotation: string;
  readonly styleset: string;
  readonly characterVariant: string;
}

/**
 * Named alternates of a family: what `alternates` reads names from.
 *
 * @since 0.1.0
 * @category models
 */
export interface Features<out N extends Names> {
  readonly [TypeId]: N;
}

type Index = number;

/**
 * What a rule is made of: by each kind of alternate, its names, each with the index of the
 * font's alternate it stands for. A swash, a stylistic, an ornament and an annotation have one
 * index; a stylistic set a list of one or more, which are turned on together; a character
 * variant a list of the variant, or of the variant and the index of the glyph in it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options {
  readonly swash?: Readonly<Record<string, Index>>;
  readonly stylistic?: Readonly<Record<string, Index>>;
  readonly ornaments?: Readonly<Record<string, Index>>;
  readonly annotation?: Readonly<Record<string, Index>>;
  readonly styleset?: Readonly<Record<string, readonly [Index, ...ReadonlyArray<Index>]>>;
  readonly characterVariant?: Readonly<Record<string, readonly [Index] | readonly [Index, Index]>>;
}

/**
 * The names a rule of these options has, by the kind of alternate.
 *
 * @since 0.1.0
 * @category models
 */
export type NamesOf<O> = {
  readonly [K in keyof Names]: K extends keyof O ? keyof NonNullable<O[K]> & string : never;
};

type Said<S> = [S] extends [never] ? unknown : Wrong<S & string>;

// An index is what an engine reads of one: a whole number from 0 to 2,147,483,647.
type IndexWrong<N> = [OutOfRange<N, "0", "2147483647", true>] extends [never]
  ? never
  : `an index ${OutOfRange<N, "0", "2147483647", true> & string}, a whole number from 0 to 2147483647`;

type IndicesWrong<V> = V extends number
  ? IndexWrong<V>
  : V extends readonly [infer I, ...infer Rest]
    ? [IndexWrong<I>] extends [never]
      ? IndicesWrong<Rest>
      : IndexWrong<I>
    : never;

type NameWrong<N> = N extends string ? (Cell<N> extends Wrong<infer S> ? S : never) : never;

type BlockWrong<B> = {
  readonly [N in keyof B]: Said<NameWrong<N> | IndicesWrong<B[N]>>;
};

/**
 * What `make` says of its options: a sentence in place of one that is wrong.
 *
 * @since 0.1.0
 * @category models
 */
export type Checked<O> = [keyof O] extends [never]
  ? Wrong<"a rule names an alternate: give it a kind of alternate">
  : [Undefined<O>] extends [never]
    ? {
        readonly [K in keyof O]: K extends keyof Options
          ? IsUnion<O[K]> extends true
            ? Wrong<`"${K & string}" is one of several values: an option is one literal`>
            : [keyof O[K]] extends [never]
              ? Wrong<`"${K & string}" names no alternate: give it a name, or leave it out`>
              : BlockWrong<O[K]>
          : Wrong<`"${K & string}" is no kind of alternate`>;
      }
    : Wrong<`"${Undefined<O> & string}" is undefined: an option is a value, or is left out`>;

// The options given as undefined. A sentence in place of the field would be undefined and the
// sentence at once, which no type is: the record is refused instead, by the field's name.
type Undefined<O> = { readonly [K in keyof O]-?: [O[K]] extends [undefined] ? K : never }[keyof O];

// A choice of any shape: `ChosenChecked` holds each field, so one of another shape is told by its
// own key and not by the bound, which a value outside it was inferred as.
type AnyChoice<T> = {
  readonly [K in keyof T]?: string | ReadonlyArray<string> | boolean | undefined;
};

// Options that may be undefined, which `Checked` refuses with a sentence of their own.
type OrUndefined<T> = { readonly [K in keyof T]?: T[K] | undefined };

const where = "FontFeatures.make";

// Each kind of alternate: its option, the block it is written in, how many indices a name has
// and what a refusal of more says, and whether a value turns on one name of it or several. In the
// order the engines write the functions.
const one = "A name has one index, a number.";

const kinds = [
  { option: "stylistic", block: "@stylistic", most: 1, takes: one, several: false },
  {
    option: "styleset",
    block: "@styleset",
    most: Number.POSITIVE_INFINITY,
    takes: "A name has a list of one index or more.",
    several: true,
  },
  {
    option: "characterVariant",
    block: "@character-variant",
    most: 2,
    takes: "A name has a list of one index, or two.",
    several: true,
  },
  { option: "swash", block: "@swash", most: 1, takes: one, several: false },
  { option: "ornaments", block: "@ornaments", most: 1, takes: one, several: false },
  { option: "annotation", block: "@annotation", most: 1, takes: one, several: false },
] as const;

const indexOf = (option: string, given: Loose): string =>
  Predicate.isNumber(given) && Number.isInteger(given) && given >= 0 && given <= 2 ** 31 - 1
    ? String(given)
    : refuse(
        `${where}: ${option}`,
        shown(given),
        "An index is a whole number from 0 to 2147483647.",
      );

// The family's name, and the id of its faces' rule.
const familyOf = (given: Family): { readonly tree: Tree; readonly id: string } => {
  // SAFETY: what the types say is a family; read here as any value, behind a cast too.
  const loose: Loose = given as Loose;
  const tree = isComposed(given) ? given.tree : undefined;
  const [only] = tree ?? [];

  return tree?.length === 1 &&
    only !== undefined &&
    !Predicate.isString(only) &&
    Ref.$is("Rule")(only) &&
    only.kind === "font-face"
    ? { tree, id: only.id }
    : refuse(where, shown(loose), "Alternates are of a family FontFace.family made.");
};

// What a rule is held as, by the value `make` gave: the tree that names it, and its names by the
// option of their kind. Shared by every copy of the package in the realm.
interface Held {
  readonly tree: Tree;
  readonly names: Readonly<Record<string, ReadonlyArray<string>>>;
}

const rules = shared("font-features/1", () => new WeakMap<WeakKey, Held>());

/**
 * Named alternates of a family's font.
 *
 * It throws `InvalidValue` for what the types refuse: a family no `FontFace.family` made, a kind
 * of alternate the rule does not have, a kind with no name, a name that is no identifier, an
 * index that is no whole number 0 or more, more indices than a kind takes. A name given another
 * index by another rule of the family is a `Clash`: the stylesheet would read one of the two.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const O extends OrUndefined<Options>>(
  family: Family,
  options: O & Checked<O>,
): Features<NamesOf<O>> => {
  const given = optionsOf(where, options);
  const written = familyOf(family);

  for (const option of Object.keys(given)) {
    if (!kinds.some((kind) => kind.option === option)) {
      refuse(
        where,
        `the option ${JSON.stringify(option)}`,
        `It takes ${kinds.map((kind) => kind.option).join(", ")}.`,
      );
    }
  }

  const nested = kinds.flatMap((kind): Block["nested"] => {
    const names = given[kind.option];

    if (names === undefined && Object.hasOwn(given, kind.option)) {
      refuse(`${where}: ${kind.option}`, "undefined", "It names an alternate, or is left out.");
    }

    if (names === undefined) return [];

    const entries = Object.entries(optionsOf(`${where}: ${kind.option}`, names));

    if (entries.length === 0) {
      refuse(`${where}: ${kind.option}`, "no name", "It names an alternate, or is left out.");
    }

    return [
      {
        at: kind.block,
        declarations: entries.map(([name, indices]) => {
          // One index is a number, and the indices of a set or a variant a list: one spelling each.
          const many = kind.several
            ? Array.isArray(indices)
              ? listOf(indices)
              : []
            : Predicate.isNumber(indices)
              ? [indices]
              : [];

          if (many.length === 0 || many.length > kind.most) {
            refuse(`${where}: ${kind.option}`, shown(indices), kind.takes);
          }

          const value = many.map((index) => indexOf(kind.option, index)).join(" ");
          const own = cellOf(`${where}: ${kind.option}`, name);

          putRuleName(
            "font-feature-values",
            `${kind.block} ${own} of the family ${written.id}`,
            value,
          );

          return { property: own, value: [value] };
        }),
      },
    ];
  });

  if (nested.length === 0) {
    refuse(where, "no alternate", "It names an alternate: give it a kind of alternate.");
  }

  const made = named("font-feature-values", "alternates", [
    { prelude: "", declarations: [{ property: "font-family", value: written.tree }], nested },
  ]);

  // SAFETY: Features is opaque: `alternates` reads what it holds from `rules`.
  const features = Object.freeze({}) as Features<NamesOf<O>>;

  rules.set(features, {
    tree: isComposed(made) ? made.tree : [],
    names: Object.fromEntries(
      kinds.map((kind) => [
        kind.option,
        nested
          .find((block) => block.at === kind.block)
          ?.declarations.map((declaration) => declaration.property) ?? [],
      ]),
    ),
  });

  return features;
};

// An option given as undefined, refused: it is a second spelling of one left out.
const definedIn = (at: string, given: Readonly<Record<string, Loose>>): void => {
  for (const option of Object.keys(given)) {
    if (given[option] === undefined) {
      refuse(`${at}: ${option}`, "undefined", "It names an alternate, or is left out.");
    }
  }
};

/**
 * The alternates of a rule to turn on, by their names: one name of each kind, or several of a
 * stylistic set and of a character variant, and `historicalForms` beside them.
 *
 * @since 0.1.0
 * @category models
 */
export interface Chosen<N extends Names> {
  readonly stylistic?: N["stylistic"];
  readonly styleset?: readonly [N["styleset"], ...ReadonlyArray<N["styleset"]>];
  readonly characterVariant?: readonly [
    N["characterVariant"],
    ...ReadonlyArray<N["characterVariant"]>,
  ];
  readonly swash?: N["swash"];
  readonly ornaments?: N["ornaments"];
  readonly annotation?: N["annotation"];
  readonly historicalForms?: true;
}

type Twice<L> = L extends readonly [infer H, ...infer R]
  ? H extends R[number]
    ? H
    : Twice<R>
  : never;

/**
 * What `alternates` says of its choice: a sentence in place of one that is wrong.
 *
 * @since 0.1.0
 * @category models
 */
export type ChosenChecked<C, N extends Names = Names> = [
  Exclude<keyof C, "historicalForms">,
] extends [never]
  ? Wrong<'an alternate is chosen by name: "historical-forms" alone is the keyword'>
  : [Undefined<C>] extends [never]
    ? { readonly [K in keyof C]: OptionChecked<K & string, C[K], N> }
    : Wrong<`"${Undefined<C> & string}" is undefined: an option is a value, or is left out`>;

// One option of a choice, held to its own key.
type OptionChecked<K extends string, V, N extends Names> =
  IsUnion<V> extends true
    ? Wrong<`"${K}" is one of several values: an option is one literal`>
    : K extends "historicalForms"
      ? [V] extends [true]
        ? unknown
        : Wrong<'"historicalForms" is true, or is left out'>
      : K extends "styleset" | "characterVariant"
        ? Several<K, V, N[K]>
        : K extends keyof Names
          ? V extends string
            ? [V] extends [N[K]]
              ? unknown
              : Wrong<`"${V}" is no name of the rule's ${K}`>
            : Wrong<`"${K}" turns on one name: write it as text`>
          : Wrong<`"${K}" is no kind of alternate`>;

// The names of a set or a variant: a list of one or more, each once and each the rule's.
type Several<K extends string, V, Known> = V extends string
  ? Wrong<`"${K}" takes a list of names: ["${V}"]`>
  : V extends readonly [unknown, ...ReadonlyArray<unknown>]
    ? [Exclude<V[number], Known>] extends [never]
      ? [Twice<V>] extends [never]
        ? unknown
        : Wrong<`"${Twice<V> & string}" is named twice`>
      : Wrong<`"${Exclude<V[number], Known> & string}" is no name of the rule's ${K}`>
    : Wrong<`"${K}" takes a list of one name or more`>;

/**
 * The value of `fontVariantAlternates` that turns on alternates of a rule by their names:
 * `swash(flourish) styleset(rounded)`.
 *
 * It throws `InvalidValue` for what the types refuse: no rule `make` made, a name the rule does
 * not have, a name given twice, `historicalForms` alone.
 *
 * @since 0.1.0
 * @category constructors
 */
export const alternates = <N extends Names, const C extends AnyChoice<Chosen<N>>>(
  features: Features<N>,
  chosen: C & ChosenChecked<C, N>,
): Value<"alternates", never> => {
  const at = "FontFeatures.alternates";
  const held = Predicate.isObject(features) ? rules.get(features) : undefined;
  const [ref] = held?.tree ?? [];

  if (held === undefined || ref === undefined || Predicate.isString(ref) || !Ref.$is("Rule")(ref)) {
    return refuse(at, shown(features), "It takes named alternates FontFeatures.make made.");
  }

  const given = optionsOf(at, chosen);

  definedIn(at, given);

  const parts = kinds.flatMap((kind) => {
    const names = given[kind.option];

    if (names === undefined) return [];

    // A name of a kind that turns on one is text, and the names of a set or a variant a list.
    const many = kind.several
      ? Array.isArray(names)
        ? listOf(names)
        : []
      : Predicate.isString(names)
        ? [names]
        : [];

    const known = held.names[kind.option] ?? [];

    const taken = many.filter(
      (name, index): name is string =>
        Predicate.isString(name) && known.includes(name) && many.indexOf(name) === index,
    );

    if (many.length === 0 || taken.length < many.length || (!kind.several && many.length > 1)) {
      return refuse(
        `${at}: ${kind.option}`,
        shown(names),
        `It takes ${kind.several ? "a list of names, each once," : "a name"} of the rule's ${kind.block}: ${known.join(", ") || "none"}.`,
      );
    }

    return [`${kind.block.slice(1)}(${taken.join(",")})`];
  });

  for (const option of Object.keys(given)) {
    if (option !== "historicalForms" && !kinds.some((kind) => kind.option === option)) {
      refuse(at, `the option ${JSON.stringify(option)}`, "It is no kind of alternate.");
    }
  }

  if (given["historicalForms"] !== undefined && given["historicalForms"] !== true) {
    refuse(`${at}: historicalForms`, shown(given["historicalForms"]), "It takes true.");
  }

  if (parts.length === 0) {
    refuse(
      at,
      Object.keys(given).length === 0 ? "no alternate" : shown(chosen),
      "It turns on an alternate by name: historical-forms alone is the keyword.",
    );
  }

  // The functions in the order the engines write them, `historical-forms` after a stylistic.
  const [first, ...rest] = parts;

  const ordered =
    given["historicalForms"] === true
      ? first?.startsWith("stylistic(") === true
        ? [first, "historical-forms", ...rest]
        : ["historical-forms", ...parts]
      : parts;

  const made = compose("alternates", [ref, ordered.join(" ")]);

  // SAFETY: Value is opaque: the key that takes it reads it back by the brand `compose` set.
  return made as typeof made & Value<"alternates", never>;
};
