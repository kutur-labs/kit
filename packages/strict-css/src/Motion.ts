/**
 * Motion: what moves on the page, and what is drawn in its place where the reader asks the page
 * to move less (`prefers-reduced-motion: reduce`), which no engine stops by itself. A look writes
 * no transition, no smooth scrolling and no moving keyframes without their answer: each is a
 * value or a look of this module, which carries the answer in what it is.
 *
 * - `Motion.keyframes(frames, { reduced })` is keyframes, the one way a page's are written: frames
 *   that move take what plays in their place under reduced motion, still keyframes or `"none"`.
 * - `Motion.animations(Motion.animate(keyframes, { duration, delay, ... }))` runs them, with a
 *   delay of 0s or more and a whole count, so the build knows every stop an element is held at.
 * - `Motion.transitions(...)` is a look's transitions, each a `Motion.fade` of keys that move
 *   nothing or a `Motion.move` of keys that move, whose duration is 0s under reduced motion.
 * - `Motion.calmed(t)` is a duration of `t`, and 0s under reduced motion.
 * - `Motion.smoothScroll` scrolls smoothly where motion is welcome.
 * - `Motion.noFlash({ because })` states that keyframes make no flash.
 *
 * ```ts
 * import * as Motion from "@kutur-kit/strict-css/Motion"
 *
 * const fade = Motion.keyframes({ from: { opacity: 0 } })
 * const appear = Motion.keyframes({ from: { opacity: 0, scale: 0.96 } }, { reduced: fade })
 * const appears = Motion.animations(Motion.animate(appear, { duration: time.fast, easing: time.out }))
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
import type { Key, PropName, Sets, Still } from "./internal/table.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type { Var } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import * as Css from "./Css.ts";
import { expandedOf, expanding, expansionOf, isBranched } from "./internal/branches.ts";
import { literals, whereOf } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { keyframesOf } from "./internal/keyframes.ts";
import { fieldHeld, fromFields, lookOf } from "./internal/look.ts";
import { madeKeyframes, madeVariable } from "./internal/registry.ts";
import { becauseOf, putNoFlash, putStatement } from "./internal/statement.ts";
import { isStill, isStillName, keyOfName } from "./internal/table.ts";
import { framed, framesOf, isComposed, kindOf, type Loose, type Single } from "./internal/value.ts";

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
    : Wrong<'reduced takes still keyframes, Motion.keyframes of opacity, colors or visibility, or "none"'>;

// Frames that move are given what plays in their place under reduced motion. Asked of the frames,
// where an options argument left out is said in a sentence (round clash1: an options argument
// the frames required was said as "Expected 2 arguments, but got 1").
type Answered<P, D> = [MovingOf<P>] extends [never]
  ? unknown
  : [D] extends [never]
    ? Wrong<'frames that move are given what plays in their place under reduced motion: Motion.keyframes(frames, { reduced }), still keyframes or "none"'>
    : unknown;

// The longhands the frames of a record set.
type AnimatedBy<F> = Extract<{ readonly [S in keyof F]: Sets<keyof F[S]> }[keyof F], PropName>;

/**
 * Keyframes, the one way a page's frames are written: a record of stops, `from`, `to` or a
 * percentage, each with a value of each key it sets. Frames that move (`scale`, `translate`, a
 * size) take `{ reduced }`, what plays in their place under reduced motion: still keyframes or
 * `"none"`; `animation-name` names the keyframes, and `@media (prefers-reduced-motion: reduce)`
 * names `reduced` in their place. Still frames (opacity, colors, visibility) are drawn under
 * reduced motion too, and take no `reduced`. `flashes: Motion.noFlash({ because })` states that
 * they make no flash, which the build's count of flashes takes.
 *
 * A frame takes no key a constructor writes and no text size: the check reads the states an
 * element is drawn in. `Motion.animate` runs them.
 *
 * @since 0.1.0
 * @category constructors
 */
export const keyframes = <
  const F extends { readonly [S in Look.Stop]?: Look.Frame },
  const D = never,
  const B extends string = never,
>(
  frames: F & Look.CheckedFrames<F> & Answered<AnimatedBy<F>, D>,
  options?: { readonly reduced?: D & Quiet<D>; readonly flashes?: NoFlash<B> },
  // `Exclude`: of frames the types refuse (`translate: "100% 0"`), the stops are inferred as the
  // bound's, each optional, and what they read as `undefined`. Keyframes of that type were then
  // refused a second time where an animation ran them, as no keyframes Motion.keyframes made
  // (round a11y examples): the refusal is the frame's alone.
): Keyframes<AnimatedBy<F>, Exclude<Look.FrameReads<F>, undefined>, D> => {
  // SAFETY: the options as given, each member read again below.
  const given = (options ?? {}) as { readonly reduced?: Loose; readonly flashes?: Loose };
  const because = given.flashes === undefined ? undefined : flashesHeld(given.flashes);
  const id = framesOf(keyframesOf("Motion.keyframes", frames, because));
  const made = id === undefined ? undefined : madeKeyframes(id);

  if (id === undefined || made === undefined) {
    throw new InvalidValue({
      where: "Motion.keyframes",
      value: shown(frames),
      takes: "It takes a record of stops, each with a value of each key it sets.",
    });
  }

  calmHeld(made.animates, given.reduced);

  if (because !== undefined) {
    putNoFlash(id, because);
    putStatement({ by: "Motion.noFlash", because, stack: new Error("at").stack });
  }

  const value = framed(id);

  if (given.reduced === undefined) {
    // SAFETY: still keyframes with no answer are the keyframes, which a field reads as written.
    return value as never;
  }

  // SAFETY: the type is the keyframes', which a field reads in their place; the run reads the
  // branches the value stands for, of keyframes and their answer, each an entry.
  return expanding("Motion.keyframes", {
    rest: value as never,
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

// A statement that keyframes make no flash, as its reason: kept for the count of flashes, for
// the report and in the keyframes' name.
const flashesHeld = (flashes: Loose): string => {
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

  return because;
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
  Look.Checked<{ readonly animationDuration: V }, "animationDuration"> extends infer C
    ? "animationDuration" extends keyof C
      ? C["animationDuration"]
      : C
    : never;

// An easing, as a key of one takes it.
type Eased<V> =
  Look.Checked<{ readonly animationTimingFunction: V }, "animationTimingFunction"> extends infer C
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
 * What `Motion.transitions` writes: `C` is the conditions its lists are given under.
 *
 * @since 0.1.0
 * @category models
 */
export type Transitions<C extends string = never> = {
  readonly transitionProperty: Written<C>;
  readonly transitionDuration: Written<C>;
  readonly transitionTimingFunction: Written<C>;
};

/**
 * A field as `Motion.transitions` or `Motion.animations` writes it: the build reads it, and a type
 * reads only the conditions `C` an author gave its values or lists, as written (the facts of a
 * part they read, and the states of a part that shadow them).
 *
 * @since 0.1.0
 * @category models
 */
export interface Written<out C extends string = never> extends Look.Branched<C> {
  readonly "~strict-css/Motion/written": true;
}

// The conditions lists or a value by condition are given under, at any depth, as written: no
// list, animation or value is read into.
type ConditionsIn<C> = C extends
  | string
  | number
  | Css.Value<Css.Kind, string>
  | Animation
  | Item
  | ReadonlyArray<unknown>
  ? never
  : C extends object
    ? {
        readonly [K in keyof C]: Exclude<K, "rest" | symbol | number> | ConditionsIn<C[K]>;
      }[keyof C]
    : never;

/**
 * Lists of transitions by condition of the element.
 *
 * @since 0.1.0
 * @category models
 */
export interface ByCondition {
  readonly [condition: string]: ReadonlyArray<Item> | ByCondition | undefined;
}

// Lists of items by condition of the element: transitions' and animations'.
interface Conditioned<I> {
  readonly [condition: string]: ReadonlyArray<I> | Conditioned<I> | undefined;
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
const branchedFields = <I>(
  where: string,
  given: Conditioned<I>,
  fieldsOfList: (list: ReadonlyArray<I>) => ReadonlyMap<string, Entry>,
): ReadonlyMap<string, Entry> => {
  const byKey = new Map<string, Array<Leaf>>();

  const walk = (
    value: ReadonlyArray<I> | Conditioned<I> | undefined,
    path: ReadonlyArray<string>,
  ) => {
    if (value !== undefined && Array.isArray(value)) {
      for (const [key, entry] of fieldsOfList(value)) {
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

    // SAFETY: what is no list is a record of conditions, as the types hold it; each entry is
    // read again where it is walked.
    for (const [name, inside] of Object.entries(value as Conditioned<I>)) {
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
      ? branchedFields("Motion.transitions", first, (list) =>
          listFields("Motion.transitions", list, calmIn(first)),
        )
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

// SAFETY: the overloads are what `transitionsOf` reads its arguments as; the conditions a list is
// given under are a phantom of the type, which no code reads at run time.
const transitionsTyped: never = Object.assign(transitionsOf, { none }) as never;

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
  <const C extends ByCondition>(byCondition: C): Look.Look<Transitions<ConditionsIn<C>>>;
  readonly none: Look.Look<Transitions>;
} = transitionsTyped;

// --- Animations ---------------------------------------------------------------------------------

// The longhand each option of an animation writes.
interface OptionKeys {
  readonly duration: "animationDuration";
  readonly delay: "animationDelay";
  readonly easing: "animationTimingFunction";
  readonly iterations: "animationIterationCount";
  readonly direction: "animationDirection";
  readonly fill: "animationFillMode";
  readonly playState: "animationPlayState";
  readonly timeline: "animationTimeline";
  readonly rangeStart: "animationRangeStart";
  readonly rangeEnd: "animationRangeEnd";
}

const optionKeys = {
  duration: "animationDuration",
  delay: "animationDelay",
  easing: "animationTimingFunction",
  iterations: "animationIterationCount",
  direction: "animationDirection",
  fill: "animationFillMode",
  playState: "animationPlayState",
  timeline: "animationTimeline",
  rangeStart: "animationRangeStart",
  rangeEnd: "animationRangeEnd",
} as const satisfies OptionKeys;

// The option a name is, or `undefined` for one that is none.
const optionOf = (name: string): keyof OptionKeys | undefined =>
  Object.keys(optionKeys).find((option): option is keyof OptionKeys => option === name);

// The value CSS draws of a key every animation writes where an option is left out.
const alwaysOf = (key: string): Loose => Object.entries(always).find(([name]) => name === key)?.[1];

// What every animation writes, with the value CSS draws where an option is left out: a look of
// animations replaces each of them, so no row runs one look's keyframes at another's delay.
const always = {
  animationTimingFunction: "ease",
  animationDelay: "0s",
  animationIterationCount: 1,
  animationDirection: "normal",
  animationFillMode: "none",
} as const;

// A field of an option, as the key it writes takes it.
type Keyed<K extends Key, V> =
  Look.Checked<{ readonly [P in K]: V }, K> extends infer C
    ? K extends keyof C
      ? C[K]
      : C
    : never;

// A delay the build knows: a literal time, with its unit as CSS takes it. A negative one starts
// the run part way, at a frame the build reads exactly, and refuses on text (S7); a token or a
// calculation starts it at a moment the build does not know.
type KnownDelay<Dl> = Dl extends `${number}s` | `${number}ms`
  ? unknown
  : Wrong<"the option delay is a time literal, 0s or 120ms, so the build knows the frame the run starts at: no token, calculation or value by condition">;

// A count the build knows: a number literal of 0 or more, or infinite.
type KnownCount<N> = N extends "infinite"
  ? unknown
  : N extends number
    ? `${N}` extends `-${string}`
      ? Wrong<"an animation runs 0 times or more, or infinite">
      : unknown
    : Wrong<"an animation's count is a number literal, or infinite, so the build knows the frame it ends at">;

/**
 * How an animation runs: its duration, and what else it is given. Each is a value of the key it
 * writes (`duration` of `animationDuration`), and a value by condition of the element where one
 * animation is given; a delay is a time literal and a count a number literal or `"infinite"`, so
 * the build knows the frame each run starts and ends at. On text, the build refuses a run that
 * starts or ends between two stops (S7).
 *
 * @since 0.1.0
 * @category models
 */
export interface AnimateOptions {
  readonly duration: unknown;
  readonly delay?: unknown;
  readonly easing?: unknown;
  readonly iterations?: unknown;
  readonly direction?: unknown;
  readonly fill?: unknown;
  readonly playState?: unknown;
  readonly timeline?: unknown;
  readonly rangeStart?: unknown;
  readonly rangeEnd?: unknown;
}

// What each option takes, as its sentence says it.
interface OptionTakes {
  readonly duration: "a time literal, 200ms or 1.5s, a token of a time, or Motion.calmed(time)";
  readonly delay: "a time literal, 0s or 120ms";
  readonly easing: 'an easing keyword, "ease-out", Css.cubicBezier, Css.steps or Css.linear, or a token of one';
  readonly iterations: 'a number literal of 0 or more, or "infinite"';
  readonly direction: '"normal", "reverse", "alternate" or "alternate-reverse"';
  readonly fill: '"none", "forwards", "backwards" or "both"';
  readonly playState: '"running" or "paused"';
  readonly timeline: '"auto", "none", Css.scroll() or Css.view()';
  readonly rangeStart: '"normal", or a range of a timeline and an offset';
  readonly rangeEnd: '"normal", or a range of a timeline and an offset';
}

// A sentence of the key an option writes, said of the option: the author wrote `delay`, not
// `animationDelay`, and Css.list is no fix of one animation's option (round keys1).
type Rephrased<
  O extends keyof OptionKeys,
  S extends string,
> = S extends `"${OptionKeys[O]}" does not take ${infer V}: Css.list makes a value it takes`
  ? `the option ${O} does not take ${V}: it takes ${OptionTakes[O]}`
  : S extends `${infer A}write 1rem, 0.5rem${infer B}`
    ? Rephrased<O, `${A}write 0.5s, 120ms${B}`>
    : S extends `"${OptionKeys[O]}"${infer Rest}`
      ? `the option ${O}${Rest}`
      : S;

// A field of an option, as the key it writes takes it, refused in a sentence of the option.
type Optioned<O extends keyof OptionKeys, V> =
  Keyed<OptionKeys[O], V> extends infer C
    ? C extends Wrong<infer S>
      ? V & Wrong<Rephrased<O, S>>
      : C
    : never;

// What the options of an animation say of each: a value of its key, and a known delay and count.
type CheckedOptions<O> = {
  readonly [K in keyof O]: K extends keyof OptionKeys
    ? K extends "delay"
      ? [KnownDelay<O[K]>] extends [Wrong<string>]
        ? O[K] & KnownDelay<O[K]>
        : Optioned<K, O[K]>
      : K extends "iterations"
        ? [KnownCount<O[K]>] extends [Wrong<string>]
          ? O[K] & KnownCount<O[K]>
          : Optioned<K, O[K]>
        : Optioned<K, O[K]>
    : K extends "composition"
      ? Wrong<Uncomposed>
      : Wrong<`"${K & string}" is no option of an animation: duration, delay, easing, iterations, direction, fill, playState, timeline, rangeStart or rangeEnd`>;
};

// Why an animation is not composed with the element's own value (round keys2 C1, F4: #595959
// added to #595959 drew text at 2.12:1, and a scale of 0.5 added to one of 0.5 drew a button at a
// quarter, in Chromium, Firefox and WebKit). The build reads a frame as the value drawn.
type Uncomposed =
  "composition is no option of an animation: a frame added to or accumulated with the element's own value draws a value neither states, which the build does not read. Write the value the frame draws";

const uncomposed =
  "Composition is no option of an animation: a frame added to or accumulated with the element's own value draws a value neither states, which the build does not read. Write the value the frame draws.";

// Keyframes an animation runs: what `Motion.keyframes` made, or none.
type Runnable<A> = A extends "none" | Frames<string, string>
  ? unknown
  : Wrong<'Motion.animate runs keyframes Motion.keyframes made, or "none"'>;

// The keys a look of animations writes.
const animationWrites: ReadonlySet<string> = new Set<string>([
  ...Object.values(optionKeys),
  "animationName",
]);

const AnimationTypeId = "~strict-css/Motion/animation";

/**
 * One animation of a list: keyframes and how they run. `A` is the keyframes, and `K` the keys its
 * options write.
 *
 * @since 0.1.0
 * @category models
 */
export interface Animation<
  out A = unknown,
  out K extends string = string,
  out B extends boolean = boolean,
  out C extends string = string,
> {
  readonly [AnimationTypeId]: {
    readonly keyframes: A;
    readonly keys: K;
    readonly branched: B;
    readonly conditions: C;
  };
}

// Whether an option is a value by condition: a record of branches, which no list of several holds.
type ByConditionIn<O> = true extends {
  readonly [K in keyof O]: O[K] extends string | number | Css.Value<Css.Kind, string>
    ? false
    : true;
}[keyof O]
  ? true
  : false;

// The conditions the options' values by condition are given under.
type OptionConditions<O> = { readonly [K in keyof O]: ConditionsIn<O[K]> }[keyof O];

interface Run {
  readonly keyframes: Loose;
  readonly fields: ReadonlyMap<string, Loose>;
}

const runs = new WeakMap<object, Run>();

const isAnimation = <A>(value: A): value is A & Animation =>
  Predicate.isObject(value) && runs.has(value);

// A time literal, as the types take a delay.
const knownDelay = (value: Loose): boolean =>
  Predicate.isString(value) && /^-?(?:\d+\.?\d*|\.\d+)m?s$/.test(value);

// A count of 0 or more, or infinite.
const knownCount = (value: Loose): boolean =>
  value === "infinite" || (Predicate.isNumber(value) && Number.isFinite(value) && value >= 0);

// The key an option of `Motion.animate` writes, once its value is held as the types hold it: a
// known delay and count, and a value of the key.
const optionHeld = (where: string, option: string, value: Loose): string => {
  const named = optionOf(option);
  const key = named === undefined ? undefined : optionKeys[named];

  if (key === undefined) {
    throw new InvalidValue({
      where: `${where}: options`,
      value: `the option ${JSON.stringify(option)}`,
      takes:
        option === "composition"
          ? uncomposed
          : "It takes duration, delay, easing, iterations, direction, fill, playState, timeline, rangeStart and rangeEnd.",
    });
  }

  if (option === "delay" && !knownDelay(value)) {
    throw new InvalidValue({
      where: `${where}: delay`,
      value: shown(value),
      takes:
        "A delay is a time literal, 0s or 120ms, so the build knows the frame the run starts at: a token or a calculation starts it at a moment the build does not know.",
    });
  }

  if (option === "iterations" && !knownCount(value)) {
    throw new InvalidValue({
      where: `${where}: iterations`,
      value: shown(value),
      takes:
        'A count is a number literal of 0 or more, or "infinite", so the build knows the frame the run ends at.',
    });
  }

  // Each option is held as the key it writes takes it, where the call is written.
  // SAFETY: an option's value, read again by the key's own check.
  fieldHeld(`${where}: ${option}`, key, value as Entry, animationWrites);

  return key;
};

/**
 * An animation: keyframes `Motion.keyframes` made, or `"none"`, run for `duration`, with the
 * other options of `AnimateOptions`. `Motion.animations` writes it, alone or with others.
 *
 * ```ts
 * Motion.animate(appear, { duration: time.fast, easing: time.out })
 * Motion.animate(pulse, { duration: "1.6s", iterations: "infinite", direction: "alternate" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const animate = <const A, const O extends AnimateOptions>(
  keyframes: A & Runnable<A>,
  options: O & CheckedOptions<O>,
): Animation<A, OptionKeys[keyof O & keyof OptionKeys], ByConditionIn<O>, OptionConditions<O>> => {
  const where = "Motion.animate";
  // SAFETY: a cast may hand anything: the keyframes and the options are read again here.
  const given = keyframes as Loose;
  const expanded = expansionOf(given);

  if (given !== "none" && framesOf(given) === undefined && expanded?.by !== "Motion.keyframes") {
    throw new InvalidValue({
      where,
      value: shown(given),
      takes: 'It runs keyframes Motion.keyframes made, or "none".',
    });
  }

  if (!Predicate.isObject(options) || Array.isArray(options)) {
    throw new InvalidValue({
      where: `${where}: options`,
      value: shown(options),
      takes: "It takes { duration } and the other options of an animation.",
    });
  }

  const fields = new Map<string, Loose>();

  // SAFETY: the options as given, each read again below.
  const given_: Readonly<Record<string, Loose>> = options as never;

  for (const [option, value] of Object.entries(given_)) {
    fields.set(optionHeld(where, option, value), value);
  }

  if (!fields.has("animationDuration")) {
    throw new InvalidValue({
      where: `${where}: options`,
      value: shown(options),
      takes: "It takes { duration }: an animation of no duration runs no frame.",
    });
  }

  const made: Animation<
    A,
    OptionKeys[keyof O & keyof OptionKeys],
    ByConditionIn<O>,
    OptionConditions<O>
  > = Object.freeze({
    // SAFETY: the phantom's members are types alone: the keyframes as given, and what the types
    // read of the options, which no code reads at run time.
    [AnimationTypeId]: {
      keyframes,
      keys: undefined as never,
      branched: undefined as never,
      conditions: undefined as never,
    },
  });

  runs.set(made, { keyframes: given, fields });

  return made;
};

/**
 * What `Motion.animations` writes: the keyframes each runs as `animationName`, which a contract
 * reads for the keys they animate, and each other key as the build reads it.
 *
 * @since 0.1.0
 * @category models
 */
export type Animations<A, K extends string = never, C extends string = never> = {
  readonly animationName: A;
  readonly animationDuration: Written<C>;
  readonly animationTimingFunction: Written<C>;
  readonly animationDelay: Written<C>;
  readonly animationIterationCount: Written<C>;
  readonly animationDirection: Written<C>;
  readonly animationFillMode: Written<C>;
} & { readonly [P in Exclude<K, keyof typeof always | "animationDuration">]: Written<C> };

// The value of a key in each animation of a list, by its place: one value where the list holds
// one, and a list of each otherwise. A value by condition is one animation's alone: a list's
// items are values.
const columnOf = (key: string, all: ReadonlyArray<Run>): Entry => {
  const values = all.map((run) =>
    key === "animationName" ? run.keyframes : (run.fields.get(key) ?? alwaysOf(key)),
  );

  const [first, ...rest] = values;

  // One value where every animation has it: a browser repeats a list that is shorter than the
  // names, so one value is the value of each.
  const same =
    key !== "animationName" &&
    (Predicate.isString(first) || Predicate.isNumber(first)) &&
    rest.every((value) => value === first);

  if (rest.length === 0 || same) {
    // SAFETY: a value of the key, as the types and `animate` held it; the key reads it again
    // when the look is made.
    return first as Entry;
  }

  // Keyframes with their answer under reduced motion stand for two lists: the keyframes where
  // motion is welcome, and their answers under reduced motion.
  if (key === "animationName" && values.some((value) => expansionOf(value) !== undefined)) {
    const atRest = values.map((value) => {
      const expanded = expansionOf(value);

      return expanded === undefined ? value : expandedOf(expanded)["rest"];
    });

    const calm = values.map((value) => {
      const expanded = expansionOf(value);

      return expanded === undefined ? value : expandedOf(expanded)[reduced];
    });

    // SAFETY: keyframes and "none", each a value of `animationName`, as `Css.list` takes them.
    const listed = Css.list as (...all: ReadonlyArray<Loose>) => Single;

    // The two lists stand for the value, as `Motion.keyframes` stands for its two: the answer is
    // each keyframes' own, and no author wrote the branch.
    // SAFETY: two lists of keyframes, each an entry of `animationName`.
    return expanding("Motion.animations", {
      rest: listed(...atRest) as Entry,
      [reduced]: listed(...calm) as Entry,
    }) as never;
  }

  // SAFETY: each value is an option as `animate` held it, which is asked here whether it branches.
  const branched = values.find((value) => isBranched(value as Entry));

  if (branched !== undefined) {
    throw new InvalidValue({
      where: "Motion.animations",
      value: shown(branched),
      takes:
        "A value by condition is one animation's: a list of animations holds values, and branches as a whole, Motion.animations({ rest: [...], [condition]: [...] }).",
    });
  }

  // SAFETY: values of one key, as `Css.list` takes them; the key reads the list again.
  return (Css.list as (...all: ReadonlyArray<Loose>) => Single)(...values);
};

// Whether a value is a list, as a cast may hand anything in its place.
const isAnimationList = (value: ReadonlyArray<Animation>): value is ReadonlyArray<Animation> =>
  Array.isArray(value);

// The fields of one list of animations: each key with the value of each animation, side by side.
const animationFields = (
  where: string,
  given: ReadonlyArray<Animation>,
): ReadonlyMap<string, Entry> => {
  if (!isAnimationList(given) || given.length === 0) return notAnimations(where, given);

  const all = given.map(
    (each) => (isAnimation(each) ? runs.get(each) : undefined) ?? notAnimations(where, each),
  );

  const keys = [
    "animationName",
    "animationDuration",
    ...Object.keys(always),
    ...Object.values(optionKeys).filter(
      (key) => !Object.hasOwn(always, key) && all.some((run) => run.fields.has(key)),
    ),
  ];

  return new Map([...new Set(keys)].map((key) => [key, columnOf(key, all)]));
};

const notAnimations = <A>(where: string, given: A): never => {
  throw new InvalidValue({
    where,
    value: shown(given),
    takes: "It takes animations made by Motion.animate.",
  });
};

const animationsOf = (
  ...given: ReadonlyArray<Animation | Conditioned<Animation>>
): Look.Look<Animations<unknown>> => {
  const where = "Motion.animations";
  const [first, ...more] = given;

  // Under a condition, an empty list runs none, as `Motion.animations.none` does (round keys1:
  // the types took `{ rest: [], [condition]: [...] }`, and the run refused it). Where a list of
  // another branch plays keyframes with an answer under reduced motion, each list names its
  // keyframes in both preferences, so the answer is nested in each branch (round keys2: an empty
  // list under `:open` beside keyframes with `{ reduced }` was refused as an ambiguous branch).
  const fields =
    first !== undefined && more.length === 0 && !isAnimation(first) && !Array.isArray(first)
      ? branchedFields(where, first, (list) => {
          const listed =
            Array.isArray(list) && list.length === 0 ? noneFields : animationFields(where, list);

          return answered(first) ? bothPreferences(listed) : listed;
        })
      : animationFields(
          where,
          given.flatMap((each) => (isAnimation(each) ? [each] : notAnimations(where, each))),
        );

  return lookOf<Look.Look<Animations<unknown>>>(
    fromFields(where, Object.fromEntries(fields), unmarked, animationWrites),
  );
};

// Whether lists by condition play keyframes with an answer under reduced motion, at any depth.
const answered = (given: Loose): boolean =>
  Array.isArray(given)
    ? given.some(
        (each: Loose) => isAnimation(each) && expansionOf(runs.get(each)?.keyframes) !== undefined,
      )
    : // SAFETY: a record of conditions, each entry asked again where it is walked.
      Predicate.isObject(given) &&
      Object.values(given as Readonly<Record<string, Loose>>).some(answered);

// The fields of a list with its keyframes named in both preferences of motion: the same where
// they have no answer of their own.
const bothPreferences = (fields: ReadonlyMap<string, Entry>): ReadonlyMap<string, Entry> => {
  const name = fields.get("animationName");

  if (name === undefined || expansionOf(name) !== undefined) return fields;

  return new Map([
    ...fields,
    // SAFETY: the list's own value of `animationName` in each preference, an entry of the key.
    ["animationName", expanding("Motion.animations", { rest: name, [reduced]: name }) as never],
  ]);
};

// The fields of no animation.
const noneFields: ReadonlyMap<string, Entry> = new Map(
  Object.entries({ animationName: "none", animationDuration: "0s", ...always }),
);

const noAnimation = lookOf<Look.Look<Animations<"none">>>(
  fromFields("Motion.animations.none", Object.fromEntries(noneFields), unmarked, animationWrites),
);

// A list of several animations holds values: a value by condition is one animation's.
type Several<L extends ReadonlyArray<Animation>> = L["length"] extends 0
  ? Wrong<"Motion.animations takes an animation or more, Motion.animate(keyframes, { duration }): Motion.animations.none runs none">
  : L["length"] extends 1
    ? unknown
    : true extends (L[number] extends Animation<unknown, string, infer B> ? B : never)
      ? Wrong<"a value by condition is one animation's: a list of animations holds values, and branches as a whole, Motion.animations({ rest: [...], [condition]: [...] })">
      : unknown;

// The keyframes of a list of animations, and the keys their options write.
type KeyframesOf<L> = L extends Animation<infer A, string> ? A : never;

type KeysOf<L> = L extends Animation<unknown, infer K> ? K : never;

// The conditions the options of a list of animations are given under.
type OptionConditionsOf<L> = L extends Animation<unknown, string, boolean, infer C> ? C : never;

// The animations of lists by condition.
type InConditioned<C> =
  C extends ReadonlyArray<infer I>
    ? I
    : C extends object
      ? { readonly [K in keyof C]: InConditioned<C[K]> }[keyof C]
      : never;

// Whether lists by condition branch by reduced motion, at any depth.
type ByReduced<C> =
  C extends ReadonlyArray<unknown>
    ? false
    : true extends {
          readonly [K in keyof C]: K extends `${string}@reduced-motion${string}`
            ? true
            : ByReduced<C[K]>;
        }[keyof C]
      ? true
      : false;

// Whether lists by condition branch by forced colors, or by the scheme around keyframes of a
// color, at any depth.
type Schemed<C> =
  C extends ReadonlyArray<unknown>
    ? false
    : true extends {
          readonly [K in keyof C]: K extends `${string}@forced-colors${string}`
            ? true
            : K extends `${string}@dark${string}`
              ? true extends Look.ColoredFrames<KeyframesOf<InConditioned<C[K]>>>
                ? true
                : Schemed<C[K]>
              : Schemed<C[K]>;
        }[keyof C]
      ? true
      : false;

// What lists of animations by condition say: no branch of reduced motion, whose answer is the
// keyframes', none of forced colors, which keyframes would draw over the user's colors, and none
// of the scheme around keyframes of a color, as a look's `animationName` says of them.
type CheckedConditions<C> = C extends
  | Look.Any
  | Frames<string, string>
  | Animation
  | ReadonlyArray<unknown>
  ? Wrong<"Motion.animations takes animations Motion.animate made, Motion.animations(Motion.animate(keyframes, { duration })), or lists of them by condition">
  : ByReduced<C> extends true
    ? Wrong<"animations are not branched by Cond.reducedMotion: the answer is the keyframes', Motion.keyframes(frames, { reduced })">
    : Schemed<C> extends true
      ? Wrong<"animations are not branched by forced colors, whose keyframes draw over the user's colors, nor keyframes of a color by the scheme: animate Css.lightDark(light, dark)">
      : C extends Conditioned<Animation>
        ? unknown
        : Wrong<"Motion.animations takes animations Motion.animate made, Motion.animations(Motion.animate(keyframes, { duration })), or lists of them by condition">;

/**
 * What `Motion.animations` takes: a list of animations, or lists by condition, and `none`.
 *
 * @since 0.1.0
 * @category models
 */
export interface AnimationsOf {
  <const L extends ReadonlyArray<Animation>>(
    ...animations: L & Several<L>
  ): Look.Look<
    Animations<KeyframesOf<L[number]>, KeysOf<L[number]>, OptionConditionsOf<L[number]>>
  >;
  <const C extends object>(
    byCondition: C & CheckedConditions<C>,
  ): Look.Look<
    Animations<
      KeyframesOf<InConditioned<C>>,
      KeysOf<InConditioned<C>>,
      ConditionsIn<C> | OptionConditionsOf<InConditioned<C>>
    >
  >;
  readonly none: Look.Look<Animations<"none">>;
}

// SAFETY: the overloads are what `animationsOf` reads its arguments as: a list, or lists by
// condition, each checked again when it runs.
const animationsTyped: AnimationsOf = Object.assign(animationsOf, { none: noAnimation }) as never;

/**
 * A look's animations, as one list: each `Motion.animate` names its keyframes with how they run.
 * A list may be given by condition of the element as a whole, `Motion.animations({ rest: [...],
 * [condition]: [...] })`. Every animation writes its name, duration, easing, delay, count,
 * direction and fill, so a look of animations replaces another's whole. `Motion.animations.none`
 * runs none.
 *
 * ```ts
 * export const appears = Motion.animations(Motion.animate(appear, { duration: time.fast, easing: time.out }))
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const animations: AnimationsOf = animationsTyped;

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
