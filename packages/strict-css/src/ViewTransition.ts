/**
 * A view transition's name, and how its snapshots are drawn: `view-transition-name`,
 * `view-transition-class`, the `::view-transition-*` pseudo-elements and `@view-transition`.
 *
 * ```ts
 * // card.css.ts
 * const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
 *
 * // A move that plays where motion is welcome, and the fade in its place under reduced motion.
 * const slide = Motion.keyframes({ from: { translate: Css.xy(0, "1rem") } }, { reduced: fade })
 *
 * const hero = ViewTransition.make("hero", {
 *   navigation: "auto",
 *   group: { animationDuration: "300ms" },
 *   old: { animationName: "none" },
 *   new: { animationName: slide, animationDuration: "200ms" },
 * })
 *
 * const slow = ViewTransition.makeClass("slow", { group: { animationDuration: "1s" } })
 *
 * export const card = Look.make({ viewTransitionName: hero, viewTransitionClass: slow })
 * ```
 *
 * A transition is a value of `viewTransitionName`: the element that sets it is snapshotted
 * under that name, and the parts given here are the rules of its pseudo-elements, which are the
 * document's and no element's. Its name is its author's, as a mark's is, since a page snapshots
 * one element under each name: a second transition of the name with other parts is a `Clash`.
 *
 * The name in the stylesheet is a hash of the author's name, and a build gives a short one, so
 * no other stylesheet or package can name it. Where one must (a script that reads
 * `document.activeViewTransition`, a stylesheet this package does not write), `exposed` makes a
 * transition whose name in the stylesheet is the one given: the plugin refuses no other
 * stylesheet for naming it, and gives no short name that is one.
 *
 * A class is a value of `viewTransitionClass`, alone or in `Css.list`: its parts are drawn for
 * every element of the class, `::view-transition-group(*.class)`. It is named as a transition is.
 *
 * Chromium and WebKit read `@view-transition`: `navigation` and `types`.
 *
 * Under reduced motion the stylesheet stops every group, `::view-transition-group(*)`, which the
 * browser moves and sizes by its own animation: a named group, `auto` and `match-element` alike.
 * The snapshots still cross-fade. A part's own `animationName` is `Motion.keyframes` where its
 * keyframes move, with what plays in their place.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Cell, Named } from "./internal/ident.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { motion } from "./internal/access.ts";
import { expandedOf, expansionOf } from "./internal/branches.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { cellOf, identOf } from "./internal/ident.ts";
import { shared } from "./internal/realm.ts";
import { madeKeyframes, store } from "./internal/registry.ts";
import {
  block,
  declarationsOf,
  heldTo,
  named,
  oneOf,
  onlyOptions,
  optionsOf,
  refuse,
} from "./internal/rule.ts";
import { noFlashOf } from "./internal/statement.ts";
import { constructedBy } from "./internal/table.ts";
import { framesOf, listOf, type Loose } from "./internal/value.ts";

declare const NameTypeId: unique symbol;

/**
 * A view transition: a value of `viewTransitionName`. `N` is its author's name, which
 * `pseudoElement` reads.
 *
 * @since 0.1.0
 * @category models
 */
export interface ViewTransition<out N extends string = string> extends Value<"transition", never> {
  readonly [NameTypeId]?: N;
}

/**
 * A class of view transitions: a value of `viewTransitionClass`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Class<out N extends string = string> extends Value<"transitionClass", never> {
  readonly [NameTypeId]?: N;
}

// The name each transition and each class was made with, which a key of its pseudo-elements
// is written with: in the realm, as a copy of this module that a library loads makes values too.
const names = shared(
  "transition-names/1",
  () => new WeakMap<object, { readonly name: string; readonly isClass: boolean }>(),
);

const parts = [
  ["group", "group"],
  ["imagePair", "image-pair"],
  ["old", "old"],
  ["new", "new"],
] as const;

/**
 * How the snapshots of a transition or a class are drawn: the properties of
 * `::view-transition-group()`, `::view-transition-image-pair()`, `::view-transition-old()` and
 * `::view-transition-new()`, as a look names them. Left out, a part is drawn as the browser
 * draws it. A part is the document's, so it takes no value by a condition of an element; what it
 * plays under reduced motion is its keyframes' answer, `Motion.keyframes(frames, { reduced })`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Parts<
  G extends Look.Declarations = Look.Declarations,
  I extends Look.Declarations = Look.Declarations,
  O extends Look.Declarations = Look.Declarations,
  N extends Look.Declarations = Look.Declarations,
> {
  readonly group?: (G & Look.CheckedPart<G> & Look.Unmoving<G>) | undefined;
  readonly imagePair?: (I & Look.CheckedPart<I> & Look.Unmoving<I>) | undefined;
  readonly old?: (O & Look.CheckedPart<O> & Look.Unmoving<O>) | undefined;
  readonly new?: (N & Look.CheckedPart<N> & Look.Unmoving<N>) | undefined;
}

/**
 * What a view transition is made of: its parts, and what the page's stylesheet says of
 * transitions between documents.
 *
 * - `navigation`: `"auto"` where a page whose stylesheet has the transition takes part in a
 *   transition between two documents of one origin, `"none"` where it does not.
 * - `types`: the types such a transition is of, each a name: what `:active-view-transition-type`
 *   and a script read. `"none"` for none.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options<
  G extends Look.Declarations = Look.Declarations,
  I extends Look.Declarations = Look.Declarations,
  O extends Look.Declarations = Look.Declarations,
  N extends Look.Declarations = Look.Declarations,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
> extends Parts<G, I, O, N> {
  readonly navigation?: "auto" | "none" | undefined;
  readonly types?:
    | (T & { readonly [K in keyof T]: Named<T[K] & string> } & (T["length"] extends 0
          ? Wrong<'a transition is of a type or more: "none" for none'>
          : unknown))
    | "none"
    | undefined;
}

// The words a transition's name must not be beside the keywords of every name.
const taken = ["match-element"];

const nameOf = (where: string, name: Loose): string => identOf(where, name, taken);

const reduced = "@reduced-motion";

// The ways a part is drawn: at rest, under reduced motion and outside it. Each is written as a
// block of its own, and the two under a condition in a media query around the part's rule.
const ways = ["rest", reduced, `!${reduced}`] as const;

type Way = (typeof ways)[number];

const isWay = (key: string): key is Way => ways.some((way) => way === key);

// A part's value by condition: a record of its ways, where a value is text, a number, keyframes
// or what `Css` makes.
const isPaced = (value: Loose): value is Readonly<Record<string, Loose>> =>
  Predicate.isObject(value) &&
  !Array.isArray(value) &&
  framesOf(value) === undefined &&
  !Predicate.hasProperty(value, "tree");

// A part's value as it is read: keyframes `Motion.keyframes` made carry their answer under
// reduced motion, and the value stands for its branches. One written by hand is refused: the
// answer is the value's.
const readAs = (where: string, key: string, written: Loose): Loose => {
  const expanded = expansionOf(written);

  if (expanded === undefined && key === "animationName" && isPaced(written)) {
    refuse(
      `${where}.${key}`,
      "a value by Cond.reducedMotion",
      "The answer is the value's: Motion.keyframes(frames, { reduced }).",
    );
  }

  // SAFETY: a constructor's branches are values of the key it was given for.
  return expanded === undefined ? written : (expandedOf(expanded) as Loose);
};

// The fields of each way a part is drawn: its values, and each branch of a value by condition.
const waysOf = (where: string, fields: Readonly<Record<string, Loose>>) => {
  const out = new Map<Way, Record<string, Loose>>(ways.map((way) => [way, {}]));

  for (const [key, written] of Object.entries(fields)) {
    const value = readAs(where, key, written);

    if (!isPaced(value)) {
      (out.get("rest") ?? {})[key] = value;

      continue;
    }

    for (const [branch, inner] of Object.entries(value)) {
      const way = isWay(branch) ? branch : undefined;

      if (way === undefined) {
        refuse(
          `${where}.${key}`,
          `the branch ${JSON.stringify(branch)}`,
          "A part of a view transition is the document's: a value by condition is by Cond.reducedMotion alone.",
        );
      }

      (out.get(way ?? "rest") ?? {})[key] = inner;
    }
  }

  return out;
};

// The keyframes a value of `animationName` names: one, or each of a list.
const framedIn = (value: Loose): ReadonlyArray<string> => {
  const items =
    Predicate.isObject(value) && Predicate.hasProperty(value, "items") && Array.isArray(value.items)
      ? listOf(value.items)
      : [value];

  return items.flatMap((item) => {
    const id = framesOf(item);

    return id === undefined ? [] : [id];
  });
};

// A part of a view transition is drawn once, as the document changes once: a count of runs other
// than 1 repeats its frames, and its frames together change 8 times at most, as if in one second,
// unless keyframes state they make no flash (WCAG 2.2 2.3.1). The build counts the flashes of an
// element's rows alone, so a part's are held here (round neon C11: 0 to 1 to 0 in 100ms, 20
// times, was taken and emitted).
const flashHeld = (where: string, written: Readonly<Record<string, Loose>>): void => {
  const count = written["animationIterationCount"];

  if (count !== undefined && count !== 1 && count !== "1") {
    refuse(
      `${where}.animationIterationCount`,
      shown(count),
      "A part of a view transition plays once, as the document changes once: a count of more repeats its frames as flashes (WCAG 2.2 2.3.1). Leave the count out, or write 1.",
    );
  }

  const changes = framedIn(written["animationName"]).reduce((sum, id) => {
    const made = madeKeyframes(id);

    // Into the first stop and out of the last, and between each two.
    return made === undefined || noFlashOf(store(), id) !== undefined
      ? sum
      : sum + made.stops.length + 1;
  }, 0);

  if (changes >= 8) {
    refuse(
      `${where}.animationName`,
      `keyframes that change ${changes} times`,
      "A part of a view transition changes 7 times at most in its run, which the build counts as one second: more can be more than 3 flashes in a second (WCAG 2.2 2.3.1). Give the keyframes fewer stops, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.",
    );
  }
};

// The keys of an animation a part takes no value of, as `Motion.animate` takes no option of them:
// the transition ends when its parts' animations end, and one that is paused or follows a scroll
// never ends, which holds the page on its snapshots (round keys1 finding 21).
const untimed = {
  animationComposition:
    "A frame added to or accumulated with the part's own value draws a value neither states: write the value the frame draws.",
  animationPlayState:
    "A part of a view transition runs: one that is paused never ends, and holds the transition, and the page, on its snapshots.",
  animationTimeline:
    "A part of a view transition runs in time, as the document changes once: one along a scroll or a view never ends, and holds the transition, and the page, on its snapshots.",
  animationRangeStart:
    "A part of a view transition runs in time, and takes no range of a timeline.",
  animationRangeEnd: "A part of a view transition runs in time, and takes no range of a timeline.",
} as const;

const isUntimed = (key: string): key is keyof typeof untimed => Object.hasOwn(untimed, key);

// How long a part's run waits and lasts, as `Look.CheckedPart` holds it: the transition holds the
// page on its snapshots, and takes no input, until every part's run ends (round leftovers1: a
// delay or a run of a day held the page in Chromium, Firefox and WebKit). A time literal as
// JavaScript prints it, of 0s to 1s.
const partTimes = {
  animationDelay:
    "A part of a view transition starts at a moment the build knows, and soon: the page takes no input until the transition ends. Write a time literal from 0s to 1s as JavaScript prints it: 0s, 120ms or 0.5s.",
  animationDuration:
    "A part of a view transition ends soon: the page is held on its snapshots, and takes no input, until it ends. Write a time literal from 0s to 1s as JavaScript prints it: 300ms or 0.25s.",
} as const;

const partTime = (value: Loose): boolean => {
  if (!Predicate.isString(value)) return false;

  const time = /^(\d+(?:\.\d+)?)(m?s)$/.exec(value);

  if (time === null) return false;

  const number = time[1] ?? "";

  return String(Number(number)) === number && Number(number) <= (time[2] === "ms" ? 1000 : 1);
};

// A part's run starts at a moment the build knows and ends soon.
const timeHeld = (where: string, written: Readonly<Record<string, Loose>>): void => {
  for (const [key, value] of Object.entries(written)) {
    if (isUntimed(key) && !(key === "animationPlayState" && value === "running")) {
      refuse(`${where}.${key}`, shown(value), untimed[key]);
    }
  }

  for (const key of ["animationDelay", "animationDuration"] as const) {
    const value = written[key];

    const times =
      Predicate.isObject(value) &&
      Predicate.hasProperty(value, "items") &&
      Array.isArray(value.items)
        ? listOf(value.items)
        : [value];

    if (value !== undefined && !times.every(partTime)) {
      refuse(`${where}.${key}`, shown(value), partTimes[key]);
    }
  }
};

const preludeOf = (part: string, way: Way): string => (way === "rest" ? part : `${part}${way}`);

// What is drawn of each part, as a block a way. Keyframes that move are refused where they run
// under reduced motion with no answer (WCAG 2.2 2.3.3), and a fade is taken.
const partsOf = (where: string, given: Record<string, Loose>) =>
  parts.flatMap(([option, part]) => {
    if (given[option] === undefined) return [];

    const fields = optionsOf(`${where}: ${option}`, given[option]);

    // A part of a transition paints no fill and holds no scheme: the build reads those as a
    // Surface writes them, on an element. Its animation keys are its own: a part is the
    // document's, which times the browser's animation of it, and runs keyframes Motion.keyframes
    // made (M1, M4).
    for (const name of Object.keys(fields)) {
      const by = name.startsWith("animation") ? undefined : constructedBy(name);

      if (by !== undefined) {
        throw new InvalidValue({
          where: `${where}: ${option}`,
          value: `the key ${JSON.stringify(name)}`,
          takes: `${by.replace(/^"[^"]*" /, "It ")}, on an element.`,
        });
      }
    }

    const ways = waysOf(`${where}: ${option}`, fields);

    for (const written of ways.values()) {
      timeHeld(`${where}: ${option}`, written);
      flashHeld(`${where}: ${option}`, written);
    }

    // A way that sets nothing is no block; a part that sets nothing in any way is refused as a
    // part with no property.
    const drawn = [...ways].filter(
      ([way, written]) => way === "rest" || Object.keys(written).length > 0,
    );

    const blocks = drawn.flatMap(([way, written]) =>
      drawn.length > 1 && Object.keys(written).length === 0
        ? []
        : [[way, declarationsOf(`${where}: ${option}`, written)] as const],
    );

    const named = blocks.flatMap(([way, declarations]) =>
      declarations.flatMap((declaration) =>
        declaration.property === "animation-name"
          ? [{ lits: way === "rest" ? [] : [way], value: declaration.value }]
          : [],
      ),
    );

    motion(`${where}: ${option}.animationName`, named);

    return blocks.map(([way, declarations]) => block(preludeOf(part, way), declarations));
  });

// The block of `@view-transition`, where the options say anything of it.
const documentOf = (where: string, given: Record<string, Loose>) => {
  const declarations = [
    ...(given["navigation"] === undefined
      ? []
      : [
          {
            property: "navigation",
            value: [oneOf(`${where}: navigation`, given["navigation"], ["auto", "none"])],
          },
        ]),
    ...(given["types"] === undefined
      ? []
      : [
          {
            property: "types",
            value: [
              given["types"] === "none"
                ? "none"
                : listOf(given["types"]).length === 0
                  ? refuse(`${where}: types`, "no type", 'It takes a type or more, or "none".')
                  : listOf(given["types"])
                      .map((type) => identOf(`${where}: types`, type))
                      .join(" "),
            ],
          },
        ]),
  ];

  if (declarations.length === 0) return [];

  heldTo(where, "@view-transition|navigation|auto");

  return [block("", declarations)];
};

const transition = <N extends string>(
  where: string,
  name: Loose,
  options: Loose,
  exposed: boolean,
): ViewTransition<N> => {
  const given = optionsOf(where, options);

  onlyOptions(where, given, ["navigation", "types", ...parts.map(([option]) => option)]);

  const ident = nameOf(where, name);

  // Two elements of a page are never snapshotted under one name, so a transition is named by
  // its author as a mark is, and the name is part of what it is: a second transition of the
  // name with other parts is a `Clash`.
  const made = named("view-transition", "transition", `${exposed ? "=" : ""}${ident}`, [
    ...documentOf(where, given),
    ...partsOf(where, given),
  ]);

  // `nameOf` refused a name that is no text.
  names.set(made, { name: Predicate.isString(name) ? name : "", isClass: false });

  // SAFETY: the name is a type the value does not hold; `names` holds it when the module runs.
  return made as ViewTransition<N>;
};

/**
 * A view transition, named in the stylesheet by a hash of `name`. With no option it is a name
 * alone.
 *
 * It throws `InvalidValue` for what the types refuse: a name that is no name or is a keyword, an
 * option that is none, a part with no property, a value its key does not take, a value by
 * condition; and for `navigation` and `types` where the build's `engines` asks for more engines
 * than read them.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  const Name extends string,
  const G extends Look.Declarations = {},
  const I extends Look.Declarations = {},
  const O extends Look.Declarations = {},
  const N extends Look.Declarations = {},
  const T extends ReadonlyArray<string> = [],
>(
  name: Name & Named<Name, "match-element">,
  options: Options<G, I, O, N, T> = {},
): ViewTransition<Name> => transition("ViewTransition.make", name, options, false);

/**
 * A view transition named in the stylesheet by `name` itself: one another stylesheet or a
 * script can name. The plugin gives no short name that is one of these.
 *
 * It throws as `make` does.
 *
 * @since 0.1.0
 * @category constructors
 */
export const exposed = <
  const Name extends string,
  const G extends Look.Declarations = {},
  const I extends Look.Declarations = {},
  const O extends Look.Declarations = {},
  const N extends Look.Declarations = {},
  const T extends ReadonlyArray<string> = [],
>(
  name: Name & Named<Name, "match-element">,
  options: Options<G, I, O, N, T> = {},
): ViewTransition<Name> => transition("ViewTransition.exposed", name, options, true);

/**
 * A class of view transitions: the parts of every snapshot of an element of the class,
 * `::view-transition-old(*.slow)`. Named as `make` names a transition.
 *
 * It throws `InvalidValue` for a name that is no name, an option that is none, a class with no
 * part, a part with no property, a value its key does not take, a value by condition.
 *
 * @since 0.1.0
 * @category constructors
 */
export const makeClass = <
  const Name extends string,
  const G extends Look.Declarations = {},
  const I extends Look.Declarations = {},
  const O extends Look.Declarations = {},
  const N extends Look.Declarations = {},
>(
  name: Name & Named<Name, "match-element">,
  options: Parts<G, I, O, N> &
    ([keyof G | keyof I | keyof O | keyof N] extends [never]
      ? Wrong<"a class draws a part: give it group, imagePair, old or new">
      : unknown),
): Class<Name> => {
  const where = "ViewTransition.makeClass";
  const given = optionsOf(where, options);

  onlyOptions(
    where,
    given,
    parts.map(([option]) => option),
  );

  const blocks = partsOf(where, given);

  if (blocks.length === 0) {
    refuse(where, "no part", "A class draws a part: give it group, imagePair, old or new.");
  }

  const made = named("view-transition-class", "transitionClass", nameOf(where, name), blocks);

  names.set(made, { name, isClass: true });

  // SAFETY: the name is a type the value does not hold; `names` holds it when the module runs.
  return made as Class<Name>;
};

const partNames = {
  group: "group",
  groupChildren: "group-children",
  imagePair: "image-pair",
  old: "old",
  new: "new",
} as const;

/**
 * A part of a transition or of a class: `group`, `groupChildren`, `imagePair`, `old` or `new`.
 * `groupChildren` is `::view-transition-group-children()`, what holds the groups nested in a
 * group (`viewTransitionGroup`), which Chromium alone reads.
 *
 * @since 0.1.0
 * @category models
 */
export type Part = keyof typeof partNames;

/**
 * What `pseudoElement` is: the key of a transition's part, or of a class's.
 *
 * @since 0.1.0
 * @category models
 */
export interface PseudoElement {
  <const N extends string, const P extends Part>(
    of: ViewTransition<N> & Keyed<N>,
    part: P,
  ): `::view-transition-${(typeof partNames)[P]}(${N})`;
  <const N extends string, const P extends Part>(
    of: Class<N> & Keyed<N>,
    part: P,
  ): `::view-transition-${(typeof partNames)[P]}(*.${N})`;
}

// A key of a look holds the name as it was given: one of letters, digits, `-` and `_`.
type Keyed<N extends string> =
  Cell<N> extends Wrong<infer S>
    ? Wrong<`a key of a look names a transition of letters, digits, - and _: ${S}`>
    : unknown;

/**
 * The key of a look that draws a part of a transition, `::view-transition-old(hero)`, or of
 * every transition of a class, `::view-transition-old(*.slow)`. The pseudo-elements are the
 * document's: a look with the key is drawn on `<html>`, with `Style.htmlClass`, and a branch
 * under it reads the root, as `Cond.activeViewTransitionType("slide")` does. The parts
 * `make` was given are drawn under these rules, and a look's rule after them.
 *
 * It throws `InvalidValue` for a transition or a class `make` and `makeClass` did not make, and
 * for one whose name is no name of letters, digits, `-` and `_`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const pseudoElement: PseudoElement = (of: ViewTransition | Class, part: Part): never => {
  const where = "ViewTransition.pseudoElement";
  const held = names.get(of);

  if (held === undefined || !Object.hasOwn(partNames, part)) {
    throw new InvalidValue({
      where,
      value: shown(held === undefined ? of : part),
      takes:
        "It takes a transition or a class this module made, and group, groupChildren, imagePair, old or new.",
    });
  }

  const name = cellOf(where, held.name);

  // SAFETY: the overloads say which text this is.
  return `::view-transition-${partNames[part]}(${held.isClass ? "*." : ""}${name})` as never;
};
