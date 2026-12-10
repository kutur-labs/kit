/**
 * Motion: what moves on the page, and what is drawn in its place where the reader asks the page
 * to move less (`prefers-reduced-motion: reduce`), which no engine stops by itself. A look writes
 * no transition, no smooth scrolling and no moving keyframes without their answer: each is a
 * value or a look of this module, which carries the answer in what it is.
 *
 * - `Motion.keyframes(frames, { reduced })` is keyframes that move, with what plays in their
 *   place under reduced motion: still keyframes, or `"none"`.
 * - `Motion.transitions(...)` is a look's transitions, each a `Motion.fade` of keys that move
 *   nothing or a `Motion.move` of keys that move, whose duration is 0s under reduced motion.
 * - `Motion.calmed(t)` is a duration of `t`, and 0s under reduced motion.
 * - `Motion.smoothScroll` scrolls smoothly where motion is welcome.
 * - `Motion.noFlash({ because })` states that keyframes make no flash.
 *
 * ```ts
 * import * as Motion from "@kutur-kit/strict-css/Motion"
 *
 * const fade = Look.keyframes({ from: { opacity: 0 } })
 * const appear = Motion.keyframes(Look.keyframes({ from: { opacity: 0, scale: 0.96 } }), { reduced: fade })
 * const pop = Motion.transitions(Motion.fade("opacity", time.fast, time.out), Motion.move("scale", Motion.calmed(time.fast), time.out))
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Frames, Hinted, Physical, PropNames, Transitional, Value } from "./Css.ts";
import type { Because } from "./Forced.ts";
import type { Entry } from "./internal/branches.ts";
import type { Key, Still } from "./internal/table.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type { Var } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import * as Css from "./Css.ts";
import { expandedOf, expanding, expansionOf, isBranched } from "./internal/branches.ts";
import { literals, whereOf } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { fromFields, lookOf } from "./internal/look.ts";
import { madeKeyframes, madeVariable } from "./internal/registry.ts";
import { becauseOf, putNoFlash, putStatement } from "./internal/statement.ts";
import { isStill, isStillName, keyOfName } from "./internal/table.ts";
import { framesOf, isComposed, kindOf, type Loose, type Single } from "./internal/value.ts";

const reduced = "@reduced-motion";

// --- Keyframes ----------------------------------------------------------------------------------

/**
 * Keyframes that move, with what is drawn in their place under reduced motion: `R`, still
 * keyframes or `"none"`. A look's `animationName` takes keyframes that move only so.
 *
 * @since 0.1.0
 * @category models
 */
export type Keyframes<P extends string, FR extends string, R> = Frames<P, FR> & {
  readonly "~Reduced": R;
};

/**
 * A statement that keyframes make no general or red flash, which the build's count of flashes
 * takes, and its report lists.
 *
 * @since 0.1.0
 * @category models
 */
export interface NoFlash<out B extends string = string> {
  readonly "~strict-css/Motion/noFlash": B;
}

/**
 * States that keyframes make no flash: eight equal spokes that turn change no area's luminance.
 * Given to `Motion.keyframes` as `flashes`, the build counts no flash of them, and its report
 * lists the statement.
 *
 * @since 0.1.0
 * @category constructors
 */
export const noFlash = <const B extends string>(statement: {
  readonly because: B & Because<B>;
}): NoFlash<B> => {
  const because = becauseOf("Motion.noFlash", statement);

  // SAFETY: a statement is opaque; `Motion.keyframes` reads its reason.
  return Object.freeze({ "~strict-css/Motion/noFlash": because }) as NoFlash<B>;
};

// The longhands keyframes move: those outside the still set.
type MovingOf<P> = Exclude<P, Still>;

// What is taken under reduced motion: still keyframes, or none.
type Quiet<D> = D extends "none"
  ? unknown
  : D extends Frames<infer P, string>
    ? [MovingOf<P>] extends [never]
      ? unknown
      : Wrong<'under reduced motion keyframes move nothing: give still keyframes (opacity, colors, visibility) or "none"'>
    : Wrong<'reduced takes still keyframes or "none"'>;

/**
 * Keyframes that move, with their answer under reduced motion, as a value of `animationName`:
 * `animation-name` names the keyframes, and `@media (prefers-reduced-motion: reduce)` names
 * `reduced` in their place. `flashes: Motion.noFlash({ because })` states that they make no
 * flash, which the build's count of flashes takes.
 *
 * Still keyframes take no `reduced`: they are drawn under reduced motion too. They are given here
 * only to state `flashes`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const keyframes = <
  const P extends string,
  const FR extends string,
  const D = never,
  const B extends string = never,
>(
  frames: Frames<P, FR>,
  options: ([MovingOf<P>] extends [never]
    ? { readonly reduced?: D & Quiet<D> }
    : { readonly reduced: D & Quiet<D> }) & { readonly flashes?: NoFlash<B> },
): Keyframes<P, FR, D> => {
  const id = framesOf(frames);
  const made = id === undefined ? undefined : madeKeyframes(id);

  if (id === undefined || made === undefined) {
    throw new InvalidValue({
      where: "Motion.keyframes",
      value: shown(frames),
      takes: "It takes keyframes made by Look.keyframes.",
    });
  }

  // SAFETY: the options' type is a choice by the frames; each member is read again below.
  const given = options as { readonly reduced?: Loose; readonly flashes?: Loose };

  calmHeld(made.animates, given.reduced);

  if (given.flashes !== undefined) flashesHeld(id, given.flashes);

  if (given.reduced === undefined) {
    // SAFETY: still keyframes with no answer are the keyframes, which a field reads as written.
    return frames as Keyframes<P, FR, D>;
  }

  // SAFETY: the type is the keyframes', which a field reads in their place; the run reads the
  // branches the value stands for, of keyframes and their answer, each an entry.
  return expanding("Motion.keyframes", {
    rest: frames as Entry,
    [reduced]: given.reduced as Entry,
  }) as never;
};

// What keyframes take under reduced motion: still keyframes or none, and something where they
// move.
const calmHeld = (animates: ReadonlyArray<string>, given: Loose): void => {
  if (given === undefined) {
    const moving = animates.filter((name) => !isStill(name));

    if (moving.length === 0) return;

    throw new InvalidValue({
      where: "Motion.keyframes",
      value: `keyframes that move ${moving.join(", ")}`,
      takes:
        'They need { reduced }: still keyframes or "none", which no engine draws in their place by itself.',
    });
  }

  if (given === "none") return;

  const calmId = framesOf(given);
  const calm = calmId === undefined ? undefined : madeKeyframes(calmId);

  if (calm !== undefined && calm.animates.every((name) => isStill(name))) return;

  throw new InvalidValue({
    where: "Motion.keyframes: reduced",
    value: shown(given),
    takes:
      'Under reduced motion keyframes move nothing: give still keyframes (opacity, colors, visibility) or "none".',
  });
};

// A statement that keyframes make no flash: kept for the count of flashes and for the report.
const flashesHeld = (id: string, flashes: Loose): void => {
  const because = Predicate.hasProperty(flashes, "~strict-css/Motion/noFlash")
    ? flashes["~strict-css/Motion/noFlash"]
    : undefined;

  if (!Predicate.isString(because)) {
    throw new InvalidValue({
      where: "Motion.keyframes: flashes",
      value: shown(flashes),
      takes: "It takes Motion.noFlash({ because }).",
    });
  }

  putNoFlash(id, because);
  putStatement({ by: "Motion.noFlash", because, stack: new Error("at").stack });
};

// --- Durations ----------------------------------------------------------------------------------

/**
 * A duration of `T`, and 0s under reduced motion: what `Motion.move` takes, and a token's default
 * may be.
 *
 * @since 0.1.0
 * @category models
 */
export type Calmed<T> = (T extends string ? Value<"time", never> : T) & { readonly "~Calm": true };

/**
 * A duration of `t` where motion is welcome, and 0s where the reader asks the page to move less:
 * `{ rest: t, [Cond.reducedMotion]: "0s" }`. A token whose default is one is calm too.
 *
 * @since 0.1.0
 * @category constructors
 */
export const calmed = <const T>(duration: T & Timed<T>): Calmed<T> => {
  // SAFETY: the types hold it to a duration; a cast may hand anything, which is read again here.
  const given = duration as Loose;

  // SAFETY: what is no string is asked whether it is a composed duration.
  if (!Predicate.isString(given) && !isComposed(given as Single)) {
    throw new InvalidValue({
      where: "Motion.calmed",
      value: shown(given),
      takes: "It takes a duration.",
    });
  }

  // SAFETY: the type is the duration's, which a field reads in its place.
  return expanding("Motion.calmed", { rest: given as Entry, [reduced]: "0s" }) as never;
};

// A duration, as a key of a duration takes it.
type Timed<V> =
  Look.Checked<{ readonly animationDuration: V }> extends infer C
    ? "animationDuration" extends keyof C
      ? C["animationDuration"]
      : C
    : never;

// An easing, as a key of one takes it.
type Eased<V> =
  Look.Checked<{ readonly animationTimingFunction: V }> extends infer C
    ? "animationTimingFunction" extends keyof C
      ? C["animationTimingFunction"]
      : C
    : never;

/**
 * A duration a transition of a key that moves takes: 0s, `Motion.calmed(t)`, or a token whose
 * default is `Motion.calmed(t)`.
 *
 * @since 0.1.0
 * @category models
 */
export type Calm<D> = D extends "0s" | "0ms" | { readonly "~Calm": true }
  ? unknown
  : D extends Var<"time", string, string, string, infer A>
    ? "calm" extends A
      ? unknown
      : Wrong<"a transition of a key that moves needs a duration of 0s under reduced motion: Motion.move(props, Motion.calmed(t))">
    : Wrong<"a transition of a key that moves needs a duration of 0s under reduced motion: Motion.move(props, Motion.calmed(t))">;

// --- Transitions --------------------------------------------------------------------------------

// The names a value of properties holds: a key, or the keys `Css.props` names.
type NamesOf<V> = V extends string ? V : V extends PropNames<infer N> ? N : never;

// A token a transition runs between two values of is no key the still set holds.
type StillNames<V> = [Exclude<NamesOf<V>, Still | "overlay">] extends [never]
  ? unknown
  : Wrong<`a fade takes keys that move nothing (opacity, colors, visibility, display, overlay): write Motion.move for the others`>;

// A move's keys: a key a look writes, or `Css.props`, which holds its names itself; never `all`,
// which would run a transition of every key, as `itemOf` refuses when the module runs.
type MovedNames<V> = [NamesOf<V>] extends [never]
  ? Wrong<'It takes a key ("scale") or Css.props(...keys)'>
  : "all" extends NamesOf<V>
    ? Wrong<"a move takes the keys that change: all would run a transition of every key, moving ones among them">
    : V extends string
      ? V extends Key | Physical | Transitional | Hinted
        ? unknown
        : Wrong<`"${V}" is no key a look writes: a move takes a key ("scale") or Css.props(...keys)`>
      : unknown;

const ItemTypeId = "~strict-css/Motion/item";

/**
 * One transition of a list: some properties, their duration and easing, and whether they move.
 *
 * @since 0.1.0
 * @category models
 */
export interface Item<out M extends "fade" | "move" | "discrete" = "fade" | "move" | "discrete"> {
  readonly [ItemTypeId]: M;
}

interface Held {
  readonly names: ReadonlyArray<string | Single>;
  readonly duration: Single;
  readonly calm: boolean;
  readonly easing: Single | undefined;
  readonly discrete: boolean;
  /** How long it waits before it runs, where it waits. */
  readonly delay: Single | undefined;
}

/**
 * What a transition waits before it runs: a hover card's open delay, so that a pass of the
 * pointer opens nothing. A delay of 0s or more: a negative one starts it part way, at a moment
 * between its ends.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options<Dl> {
  readonly delay: Dl & Delayed<Dl>;
}

// A delay, read where one is given: an item with none, most of them, costs no check.
type Delayed<Dl> = [Dl] extends [never] ? unknown : Timed<Dl> & Unhurried<Dl>;

// A delay below 0 starts a transition part way.
type Unhurried<Dl> = Dl extends `-${string}`
  ? Wrong<"a transition's delay is 0s or more: a negative one starts it part way, between its ends">
  : unknown;

const items = new WeakMap<object, Held>();

// Whether a value is an item `fade`, `move` or `discrete` made.
const isItem = <A>(value: A): value is A & Item => Predicate.isObject(value) && items.has(value);

// The names of the properties a value names: a key, or each `Css.props` names.
const namesIn = <V>(where: string, given: V): ReadonlyArray<string | Single> => {
  if (Predicate.isString(given)) return [given];

  // SAFETY: what is no string is a value `Css.props` made, or a cast's, which is asked here.
  const made = given as Single;

  if (Predicate.isObject(made) && isComposed(made) && kindOf(made) === "properties") {
    // SAFETY: `Css.props` holds the names it was given as its items.
    return ((made as { readonly items?: ReadonlyArray<string | Single> }).items ?? []).slice();
  }

  throw new InvalidValue({
    where,
    value: shown(given),
    takes: 'It takes a key ("opacity") or Css.props(...keys).',
  });
};

// The text of a name as CSS spells it, for the still set.
const cssName = (name: string | Single): string | undefined =>
  Predicate.isString(name)
    ? name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    : undefined;

// A fade and a discrete transition take keys that move nothing.
const stillHeld = (where: string, names: ReadonlyArray<string | Single>): void => {
  const moving = names.filter((name) => {
    const css = cssName(name);

    return css === undefined || !(isStillName(css) || isStill(keyOfName(css) ?? ""));
  });

  if (moving.length === 0) return;

  throw new InvalidValue({
    where: `${where}: props`,
    value: moving.map((name) => shown(name)).join(", "),
    takes:
      "A fade takes keys that move nothing (opacity, colors, visibility, display, overlay): write Motion.move for the others.",
  });
};

const itemOf = <K extends "fade" | "move" | "discrete", V, D, E, Dl>(
  where: string,
  kind: K,
  props: V,
  duration: D,
  easing: E | undefined,
  options: { readonly delay: Dl } | undefined,
): Item<K> => {
  // A cast may hand anything: the delay is read again as the run sees it.
  const delay: unknown = Predicate.isObject(options) ? options.delay : undefined;

  if (
    options !== undefined &&
    (!Predicate.isObject(options) ||
      Object.keys(options).some((key) => key !== "delay") ||
      (Predicate.isString(delay) && delay.trim().startsWith("-")) ||
      (!Predicate.isString(delay) && !Predicate.isObject(delay)))
  ) {
    throw new InvalidValue({
      where: `${where}: options`,
      value:
        Predicate.isObject(options) && "delay" in options
          ? `the delay ${shown(delay)}`
          : shown(options),
      takes:
        "It takes { delay }: a time of 0s or more, as a key of a time takes it. A negative delay starts it part way, between its ends.",
    });
  }

  const names = namesIn(`${where}: props`, props);

  if (names.some((name) => name === "all")) {
    throw new InvalidValue({
      where: `${where}: props`,
      value: '"all"',
      takes:
        "It takes the keys that change: all would run a transition of every key, moving ones among them.",
    });
  }

  if (kind !== "move") stillHeld(where, names);

  const calmedBy = expansionOf(duration);
  const calm = calmedBy?.by === "Motion.calmed" || duration === "0s" || duration === "0ms";

  if (kind === "move" && !calm && !calmToken(duration)) {
    throw new InvalidValue({
      where: `${where}: duration`,
      value: shown(duration),
      takes:
        "A transition of a key that moves needs a duration of 0s under reduced motion: no engine stops it there. Write Motion.calmed(t), or a token whose default is one.",
    });
  }

  const made: Item<K> = Object.freeze({ [ItemTypeId]: kind });

  // SAFETY: a duration and an easing, as the types hold them; the keys read each again when the
  // look is made.
  items.set(made, {
    names,
    duration: duration as Single,
    calm: calmedBy?.by === "Motion.calmed",
    easing: easing as Single | undefined,
    discrete: kind === "discrete",
    // SAFETY: a time, as the types hold it; `transitionDelay` reads it again when the look is
    // made.
    delay: delay as Single | undefined,
  });

  return made;
};

// A token whose default is 0s under reduced motion: `Motion.calmed` in it.
const calmToken = <D>(duration: D): boolean => {
  // SAFETY: what is no composed value is no token, which is asked here.
  const made = duration as Single;

  if (!Predicate.isObject(made) || !isComposed(made)) return false;

  const [only] = made.tree;

  if (!Predicate.isObject(only) || !Predicate.hasProperty(only, "id")) return false;

  const id = only.id;

  if (!Predicate.isString(id)) return false;

  const steps = madeVariableOf(id);

  return steps.some((step) => step.reduced && step.text === "0s");
};

// The steps of a token's default, each with whether it holds under reduced motion alone.
const madeVariableOf = (
  id: string,
): ReadonlyArray<{ readonly reduced: boolean; readonly text: string }> => {
  const at = JSON.stringify(
    whereOf([reduced]).at.map((rule) => rule.filter(Predicate.isString).join("")),
  );

  return (madeVariable(id)?.steps ?? []).map((step) => ({
    reduced: JSON.stringify(step.at) === at,
    text: step.value.filter(Predicate.isString).join(""),
  }));
};

/**
 * A transition of keys that move nothing: opacity, a color, visibility. It runs under reduced
 * motion too, as fades are kept on purpose. `{ delay }` waits before it runs: a hover card's
 * open delay, `Motion.fade("opacity", "150ms", "ease-out", { delay: "500ms" })`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const fade = <const V, const D, const E = never, const Dl = never>(
  props: V & StillNames<V>,
  duration: D & Timed<D>,
  easing?: E & Eased<E>,
  options?: Options<Dl>,
): Item<"fade"> => itemOf("Motion.fade", "fade", props, duration, easing, options);

/**
 * A transition of keys that move (`scale`, `translate`, a size), whose duration is 0s under
 * reduced motion: `Motion.calmed(t)`, a token whose default is one, or `"0s"`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const move = <const V, const D, const E = never, const Dl = never>(
  props: V & MovedNames<V>,
  duration: D & Calm<D>,
  easing?: E & Eased<E>,
  options?: Options<Dl>,
): Item<"move"> => itemOf("Motion.move", "move", props, duration, easing, options);

/**
 * A transition of `display` or `overlay` (`transition-behavior: allow-discrete`), which a popup
 * that leaves with a fade names: it moves nothing.
 *
 * @since 0.1.0
 * @category constructors
 */
export const discrete = <const V, const D, const E = never, const Dl = never>(
  props: V & StillNames<V>,
  duration: D & Timed<D>,
  easing?: E & Eased<E>,
  options?: Options<Dl>,
): Item<"discrete"> => itemOf("Motion.discrete", "discrete", props, duration, easing, options);

/**
 * What `Motion.transitions` writes.
 *
 * @since 0.1.0
 * @category models
 */
export type Transitions = {
  readonly transitionProperty: Written;
  readonly transitionDuration: Written;
  readonly transitionTimingFunction: Written;
};

/**
 * A transition's field as `Motion.transitions` writes it: the build reads it, and no type does.
 *
 * @since 0.1.0
 * @category models
 */
export interface Written {
  readonly "~strict-css/Motion/written": true;
}

/**
 * Lists of transitions by condition of the element.
 *
 * @since 0.1.0
 * @category models
 */
export interface ByCondition {
  readonly [condition: string]: ReadonlyArray<Item> | ByCondition | undefined;
}

// The conditions of a page a list of transitions is not branched by: the answer to reduced motion
// is each item's own.
const pageWords = /^!?@reduced-motion$/;

const transitionWrites: ReadonlySet<string> = new Set([
  "transitionProperty",
  "transitionDuration",
  "transitionTimingFunction",
  "transitionBehavior",
  "transitionDelay",
]);

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Motion",
    value: "a mark",
    takes: "A look of Motion is marked by Look.merge with the look that holds the mark.",
  });
};

const notItems = <A>(where: string, given: A): never => {
  throw new InvalidValue({
    where,
    value: shown(given),
    takes: "It takes items made by Motion.fade, Motion.move and Motion.discrete.",
  });
};

// One value of a list, or the list of several.
const one = (values: ReadonlyArray<Single>): Single => {
  const [first, ...rest] = values;

  if (first !== undefined && rest.length === 0) return first;

  // SAFETY: each value is one of a key of transitions, as an item holds it; the key reads the list
  // again when the look is made.
  return (Css.list as (...all: ReadonlyArray<Single>) => Single)(...values);
};

// The duration of an item where motion is welcome: `t` of `Motion.calmed(t)`.
const restOf = (item: Held): Single => {
  const expanded = expansionOf(item.duration);
  const rest = expanded === undefined ? item.duration : expandedOf(expanded)["rest"];

  // SAFETY: `Motion.calmed` stands for `{ rest: t, [reduced]: "0s" }`, of a duration `t`.
  return rest as Single;
};

// One list's fields: each property with its item's duration and easing, side by side.
const listFields = (
  where: string,
  given: ReadonlyArray<Item>,
  answered = false,
): ReadonlyMap<string, Entry> => {
  // A cast may hand anything: the list is asked again.
  if (!isList(given) || given.length === 0) return notItems(where, given);

  const held = given.map(
    (item) => (isItem(item) ? items.get(item) : undefined) ?? notItems(where, item),
  );

  const each = held.flatMap((item) => item.names.map((name) => ({ name, item })));

  // A key named twice in one list is drawn by the later item, by its place in the list (round
  // c2): a list names each key once.
  const named = each.flatMap(({ name }) =>
    (Predicate.isString(name)
      ? name
      : isComposed(name)
        ? name.tree.filter(Predicate.isString).join("")
        : ""
    )
      .split(",")
      .map((single) => single.trim())
      .filter((single) => single !== ""),
  );

  const twice = named.find((name, index) => named.indexOf(name) !== index);

  if (twice !== undefined) {
    throw new InvalidValue({
      where,
      value: `the key ${JSON.stringify(twice)} named twice`,
      takes:
        "A list names each key once: of two items of one key, the later would be drawn by its place in the list.",
    });
  }

  const durations = each.map(({ item }) => restOf(item));
  const calmDurations = each.map(({ item }) => (item.calm ? "0s" : restOf(item)));
  const anyCalm = each.some(({ item }) => item.calm);

  // SAFETY: each name is a key or a value `Css.props` made, as an item holds it; the key reads
  // them again when the look is made.
  const property = (Css.props as (...all: ReadonlyArray<string | Single>) => Single)(
    ...each.map(({ name }) => name),
  );

  const fields = new Map<string, Entry>([
    ["transitionProperty", property],
    // Where another list of the look answers reduced motion, this one answers it too, so the two
    // branches meet in one of both.
    [
      "transitionDuration",
      anyCalm || answered
        ? { rest: one(durations), [reduced]: one(calmDurations) }
        : one(durations),
    ],
    ["transitionTimingFunction", one(each.map(({ item }) => item.easing ?? "ease"))],
  ]);

  if (held.some((item) => item.discrete)) {
    fields.set(
      "transitionBehavior",
      one(each.map(({ item }) => (item.discrete ? "allow-discrete" : "normal"))),
    );
  }

  if (held.some((item) => item.delay !== undefined)) {
    fields.set("transitionDelay", one(each.map(({ item }) => item.delay ?? "0s")));
  }

  return fields;
};

// One value of a key at the conditions of its place: `rest` is the place's own.
interface Leaf {
  readonly path: ReadonlyArray<string>;
  readonly value: Entry;
}

// The values of an entry each at its conditions: a duration's answer to reduced motion is nested
// at its place.
const leavesOf = (path: ReadonlyArray<string>, value: Entry): ReadonlyArray<Leaf> =>
  isBranched(value)
    ? Object.entries(value).flatMap(([name, inside]) =>
        leavesOf(name === "rest" ? path : [...path, name], inside),
      )
    : [{ path, value }];

// The value by condition of leaves: a branch of `rest` alone is its value.
const nested = (leaves: ReadonlyArray<Leaf>): Entry => {
  const own = leaves.find((leaf) => leaf.path.length === 0)?.value;
  const groups = new Map<string, Array<Leaf>>();

  for (const leaf of leaves) {
    const [step, ...more] = leaf.path;

    if (step === undefined) continue;

    groups.set(step, [...(groups.get(step) ?? []), { path: more, value: leaf.value }]);
  }

  if (groups.size === 0 && own !== undefined) return own;

  const branched: Record<string, Entry> = {};

  if (own !== undefined) branched["rest"] = own;

  for (const [step, inside] of groups) branched[step] = nested(inside);

  return branched;
};

const isList = (value: ReadonlyArray<Item> | ByCondition): value is ReadonlyArray<Item> =>
  Array.isArray(value);

// Whether a list of the look has a move whose duration answers reduced motion.
const calmIn = (value: ReadonlyArray<Item> | ByCondition | undefined): boolean => {
  if (value === undefined) return false;

  if (isList(value)) return value.some((item) => isItem(item) && items.get(item)?.calm === true);

  return Object.values(value).some(calmIn);
};

// A list of transitions by condition, read into one field a key: each key's branches are the
// list's, and a duration's answer to reduced motion is nested in each.
const branchedFields = (where: string, given: ByCondition): ReadonlyMap<string, Entry> => {
  const byKey = new Map<string, Array<Leaf>>();
  const answered = calmIn(given);

  const walk = (
    value: ReadonlyArray<Item> | ByCondition | undefined,
    path: ReadonlyArray<string>,
  ) => {
    if (value !== undefined && isList(value)) {
      for (const [key, entry] of listFields(where, value, answered)) {
        byKey.set(key, [...(byKey.get(key) ?? []), ...leavesOf(path, entry)]);
      }

      return;
    }

    if (value === undefined || !Predicate.isObject(value)) {
      throw new InvalidValue({
        where,
        value: shown(value),
        takes: "It takes lists of items, by condition.",
      });
    }

    for (const [name, inside] of Object.entries<ReadonlyArray<Item> | ByCondition | undefined>(
      value,
    )) {
      if (name !== "rest" && literals(name).some((literal) => pageWords.test(literal))) {
        throw new InvalidValue({
          where,
          value: `the branch ${JSON.stringify(name)}`,
          takes:
            "Each item says what it draws under reduced motion: a list branches by the element's conditions alone.",
        });
      }

      walk(inside, name === "rest" ? path : [...path, name]);
    }
  };

  walk(given, []);

  return new Map([...byKey].map(([key, leaves]) => [key, nested(leaves)]));
};

const transitionsOf = (...given: ReadonlyArray<Item | ByCondition>): Look.Look<Transitions> => {
  const [first, ...more] = given;

  const fields =
    first !== undefined && more.length === 0 && !isItem(first) && !Array.isArray(first)
      ? branchedFields("Motion.transitions", first)
      : listFields(
          "Motion.transitions",
          given.flatMap((item) => (isItem(item) ? [item] : notItems("Motion.transitions", item))),
        );

  return lookOf(
    fromFields("Motion.transitions", Object.fromEntries(fields), unmarked, transitionWrites),
  );
};

const none = lookOf<Look.Look<Transitions>>(
  fromFields(
    "Motion.transitions.none",
    { transitionProperty: "none", transitionDuration: "0s", transitionTimingFunction: "ease" },
    unmarked,
    transitionWrites,
  ),
);

/**
 * A look's transitions, as one list: each item names its properties with their duration and
 * easing. A list may be given by condition of the element as a whole,
 * `Motion.transitions({ rest: [...], [hover]: [...] })`. A pseudo-element takes the look:
 * `Look.make({ "::details-content": Motion.transitions(...) })`. `Motion.transitions.none` runs
 * none.
 *
 * @since 0.1.0
 * @category constructors
 */
export const transitions: {
  (...items: readonly [Item, ...ReadonlyArray<Item>]): Look.Look<Transitions>;
  (byCondition: ByCondition): Look.Look<Transitions>;
  readonly none: Look.Look<Transitions>;
} = Object.assign(transitionsOf, { none });

// --- Smooth scrolling ---------------------------------------------------------------------------

/**
 * Smooth scrolling where motion is welcome, and none where the reader asks the page to move
 * less: `scroll-behavior: auto`, and `smooth` under `not (prefers-reduced-motion: reduce)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const smoothScroll: Look.Look<{ readonly scrollBehavior: Written }> = lookOf(
  fromFields(
    "Motion.smoothScroll",
    { scrollBehavior: { rest: "auto", [`!${reduced}`]: "smooth" } },
    unmarked,
    new Set(["scrollBehavior"]),
  ),
);
