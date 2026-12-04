/**
 * Conditions: when a step of a key's cascade applies. A closed set, with no selector text. A
 * condition is a function: `Cond.hover(value)` is that value under hover.
 *
 * ```ts
 * const disabled = Cond.state("disabled")
 *
 * Look.make({ opacity: [1, disabled(0.5)], cursor: ["pointer", disabled("not-allowed")] })
 * ```
 *
 * @since 0.1.0
 */

import type { Kind, Value } from "./Css.ts";
import type { Key, ValueOf } from "./internal/table.ts";
import type { Look } from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { condition, whereIs, type Where } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { markClass } from "./internal/names.ts";
import { putLook } from "./internal/registry.ts";
import { group, kebab, longhand } from "./internal/table.ts";
import { stateName, stateValue } from "./internal/token.ts";
import { finite, read, Ref, refers, wholeOf } from "./internal/value.ts";

declare const WhenId: unique symbol;

declare const CondId: unique symbol;

/** A value under a condition: a step of a cascade. */
export interface When<out V, out S extends string = never, out M extends boolean = boolean> {
  readonly [WhenId]: { readonly facts: S; readonly page: M };
  readonly value: V;
}

/**
 * A condition. `S` is the facts of a part it reads: a state as `name` or `name=value`. `M` is
 * `true` for a condition of the page (media, `@supports`), the only kind a token's default takes.
 */
export interface Cond<out S extends string = never, out M extends boolean = false> {
  <const V>(value: V): When<V, S, M>;
  readonly [CondId]: { readonly facts: S; readonly page: M };
}

/**
 * A value, or a list: the value at rest and then each condition's. A later step that applies
 * wins. A list of steps alone sets nothing at rest.
 */
export type Cascade<V, S extends string = string, M extends boolean = boolean> =
  | V
  | readonly [V | When<V, S, M>, ...ReadonlyArray<When<V, S, M>>];

/** An element other looks refer to. `Cond.mark` makes one. */
export interface Mark {
  /** Goes on the element the mark names. It sets nothing. */
  readonly look: Look;
  /** The styled element is inside the marked one, while that one is in `cond`. */
  readonly within: (cond?: Cond) => Cond;
  /** The styled element comes after the marked one in one parent, while that one is in `cond`. */
  readonly after: (cond?: Cond) => Cond;
  /** The marked element is in the styled one's parent, before or after it, and in `cond`. */
  readonly beside: (cond?: Cond) => Cond;
}

const make = <S extends string = never, M extends boolean = false>(
  where: Partial<Where>,
): Cond<S, M> => {
  const made = condition(where);

  // SAFETY: Cond and When are opaque. Their types hold what a condition reads; a cascade takes
  // the data back by the keys `condition` set.
  return made as typeof made & Cond<S, M>;
};

const selector = (own: string): Cond => make({ own: [own] });

const media = (query: string): Cond<never, true> => make({ at: [`@media ${query}`], page: true });

/**
 * Under a pointer. Pair it with `Cond.hoverable` where a touch must not leave it stuck.
 *
 * @since 0.1.0
 */
export const hover: Cond = selector(":hover");

/**
 * While pressed.
 *
 * @since 0.1.0
 */
export const active: Cond = selector(":active");

/**
 * Focused, where the browser shows focus: after a key press, or in a text field.
 *
 * @since 0.1.0
 */
export const focusVisible: Cond = selector(":focus-visible");

/**
 * The element or something inside it is focused.
 *
 * @since 0.1.0
 */
export const focusWithin: Cond = selector(":focus-within");

/**
 * A form control that is disabled. A part of effect/ui/kit marks it with `data-disabled`, which
 * is `Cond.state("disabled")`.
 *
 * @since 0.1.0
 */
export const disabled: Cond = selector(":disabled");

/**
 * A checkbox or radio that is checked.
 *
 * @since 0.1.0
 */
export const checked: Cond = selector(":checked");

/**
 * A field that shows its placeholder.
 *
 * @since 0.1.0
 */
export const placeholderShown: Cond = selector(":placeholder-shown");

/**
 * The first child of its parent.
 *
 * @since 0.1.0
 */
export const first: Cond = selector(":first-child");

/**
 * The last child of its parent.
 *
 * @since 0.1.0
 */
export const last: Cond = selector(":last-child");

/**
 * An element with no children and no text.
 *
 * @since 0.1.0
 */
export const empty: Cond = selector(":empty");

/**
 * An element with the `hidden` attribute. A headless part hides what it has not measured yet
 * with it, so `mark.beside(Cond.not(Cond.hidden))` is "beside the marked one once it shows".
 *
 * @since 0.1.0
 */
export const hidden: Cond = selector("[hidden]");

/**
 * Where text runs right to left.
 *
 * @since 0.1.0
 */
export const rtl: Cond = selector(":dir(rtl)");

/**
 * The first frame of an element that appears: `@starting-style`, where a transition starts from.
 *
 * @since 0.1.0
 */
export const starting: Cond = make({ at: ["@starting-style"] });

/**
 * The user asked for less motion.
 *
 * @since 0.1.0
 */
export const reducedMotion: Cond<never, true> = media("(prefers-reduced-motion:reduce)");

/**
 * The user's colors replace the page's.
 *
 * @since 0.1.0
 */
export const forcedColors: Cond<never, true> = media("(forced-colors:active)");

/**
 * A finger, or another pointer that cannot aim.
 *
 * @since 0.1.0
 */
export const coarse: Cond<never, true> = media("(pointer:coarse)");

/**
 * A pointer that can hover.
 *
 * @since 0.1.0
 */
export const hoverable: Cond<never, true> = media("(hover:hover)");

/**
 * A viewport at least `rem` wide.
 *
 * @since 0.1.0
 */
export const minWidth = (rem: number): Cond<never, true> => {
  if (!(rem >= 0)) {
    throw new InvalidValue({
      where: "Cond.minWidth",
      value: shown(rem),
      takes: "It takes a width in rem, 0 or more.",
    });
  }

  return media(`(min-width:${finite("Cond.minWidth", rem)}rem)`);
};

/**
 * A viewport narrower than `rem`: where `Cond.minWidth(rem)` is not.
 *
 * @since 0.1.0
 */
export const maxWidth = (rem: number): Cond<never, true> => {
  if (!(rem > 0)) {
    throw new InvalidValue({
      where: "Cond.maxWidth",
      value: shown(rem),
      takes: "It takes a width in rem, above 0.",
    });
  }

  return media(`(width<${finite("Cond.maxWidth", rem)}rem)`);
};

/**
 * A screen with at least `dppx` device pixels to a CSS pixel.
 *
 * @since 0.1.0
 */
export const minResolution = (dppx: number): Cond<never, true> => {
  if (!(dppx > 0)) {
    throw new InvalidValue({
      where: "Cond.minResolution",
      value: shown(dppx),
      takes: "It takes a number of device pixels to a CSS pixel, above 0.",
    });
  }

  return media(`(min-resolution:${finite("Cond.minResolution", dppx)}dppx)`);
};

/**
 * The browser draws this value of a property: `@supports (property: value)`. The value is one of
 * the property's own keywords, or a composed value that reads no token.
 *
 * @since 0.1.0
 */
export const supports = <const K extends Key>(
  property: K,
  value: Extract<ValueOf<K>, string> | (Value<Kind> & ValueOf<K>),
): Cond<never, true> => {
  const spec = longhand(property) ?? group(property);

  if (spec === undefined) {
    throw new InvalidValue({
      where: "Cond.supports",
      value: shown(property),
      takes: "It takes a key a look sets.",
    });
  }

  const where = `Cond.supports(${property})`;

  const text = read(
    where,
    { kinds: Predicate.isString(value) ? [] : spec.kinds, words: spec.words },
    value,
  );

  // A query is text of the stylesheet's own: it has no name a build could give again.
  if (refers(text.tree)) {
    throw new InvalidValue({
      where,
      value: "a value that reads a token",
      takes: "It takes a keyword of the property, or a composed value that reads no token.",
    });
  }

  return make({
    at: [`@supports (${kebab(property)}:${wholeOf(text).filter(Predicate.isString).join("")})`],
    page: true,
  });
};

const named = (where: string, pattern: RegExp, text: string, takes: string): string => {
  if (!Predicate.isString(text) || !pattern.test(text)) {
    throw new InvalidValue({ where, value: shown(text), takes });
  }

  return text;
};

/**
 * A state of a part: the `data-*` attribute effect/ui/kit writes. `state("open")` is
 * `[data-open]`; `state("side", "top")` is `[data-side="top"]`.
 *
 * A look that reads a state has it in its type, and goes only on a part that has the state.
 *
 * @since 0.1.0
 */
export function state<const S extends string>(name: S): Cond<S>;
export function state<const S extends string, const V extends string>(
  name: S,
  value: V,
): Cond<`${S}=${V}`>;
export function state(name: string, value?: string): Cond<string> {
  const attribute = named(
    "Cond.state",
    stateName,
    name,
    "A state is named in lowercase letters, digits and hyphens, as its data-* attribute is.",
  );

  if (value === undefined) return make({ own: [`[data-${attribute}]`], reads: [attribute] });

  const text = named(
    "Cond.state",
    stateValue,
    value,
    "A state's value is letters, digits, hyphens and underscores.",
  );

  return make({ own: [`[data-${attribute}="${text}"]`], reads: [`${attribute}=${text}`] });
}

const ariaNames = [
  "busy",
  "checked",
  "current",
  "disabled",
  "expanded",
  "hidden",
  "invalid",
  "pressed",
  "readonly",
  "required",
  "selected",
] as const;

/**
 * An `aria-*` attribute: present, or with a value. It is not held to the element: a look may
 * read an attribute nothing writes, and the step then never applies.
 *
 * @since 0.1.0
 */
export const aria = (
  name: (typeof ariaNames)[number],
  value?: "true" | "false" | "mixed" | "page" | "step" | "location" | "date" | "time",
): Cond => {
  if (!ariaNames.includes(name)) {
    throw new InvalidValue({
      where: "Cond.aria",
      value: shown(name),
      takes: `It takes one of ${ariaNames.join(", ")}.`,
    });
  }

  if (value === undefined) return selector(`[aria-${name}]`);

  return selector(
    `[aria-${name}="${named("Cond.aria", stateValue, value, "It takes a keyword.")}"]`,
  );
};

// What `not`, `has` and a mark take: a condition of the element alone, since `:not()` and
// `:has()` hold a selector and no at-rule.
const alone = (from: string, cond: Cond<string, boolean>): Where => {
  const where = whereIs(from, cond);

  if (where.at.length > 0 || where.around.length > 0 || where.own.length === 0) {
    throw new InvalidValue({
      where: from,
      value: "a condition of the page or of another element",
      takes: "It takes a condition of the element itself, such as Cond.hover or Cond.state.",
    });
  }

  return where;
};

/**
 * Something inside the element is in `cond`: `:has(...)`.
 *
 * @since 0.1.0
 */
export const has = (cond: Cond): Cond => {
  const inside = alone("Cond.has", cond);

  if (inside.reads.length > 0) {
    throw new InvalidValue({
      where: "Cond.has",
      value: `a condition that reads ${inside.reads.join(", ")}`,
      takes: "It takes a condition that reads no state of a part.",
    });
  }

  return make({ own: [":has(", ...inside.own, ")"] });
};

/**
 * Names an element, so other looks can refer to it. `mark.look` goes on the element;
 * `mark.within(cond)` is "inside it while it is in `cond`" and `mark.after(cond)` is "after it,
 * in one parent".
 *
 * ```ts
 * const row = Cond.mark("row")
 * const cell = Look.make({ opacity: [0.6, row.within(Cond.hover)(1)] })
 *
 * h.tr.pipe(Style.on(row.look)).children(h.td.pipe(Style.on(cell)))
 * ```
 *
 * @since 0.1.0
 */
export const mark = (name: string): Mark => {
  const id = named(
    "Cond.mark",
    /^[a-z][\dA-Za-z]*$/,
    name,
    "A mark is named in letters and digits, a lowercase letter first.",
  );

  const from =
    (where: string, end: string) =>
    (cond?: Cond): Cond =>
      make({
        around: [
          [".", Ref.Mark({ name: id }), ...(cond === undefined ? [] : alone(where, cond).own), end],
        ],
      });

  const className = putLook(markClass(id));

  return {
    // SAFETY: a look is opaque. At runtime it is its tokens, which only `Style` reads.
    look: className as typeof className & Look,
    within: from("Cond.mark.within", " *"),
    after: from("Cond.mark.after", "~*"),
    beside: (cond?: Cond): Cond => {
      const marked = [
        ".",
        Ref.Mark({ name: id }),
        ...(cond === undefined ? [] : alone("Cond.mark.beside", cond).own),
      ];

      // After it, or before it: the second is what `:has()` with a sibling inside says.
      return make({ around: [[...marked, "~*,:has(~", ...marked, ")"]] });
    },
  };
};

type FactsIn<C> = C extends Cond<infer S, boolean> ? S : never;

type PageIn<C> = C extends Cond<string, infer M> ? M : never;

/**
 * All of them at once.
 *
 * ```ts
 * Cond.all(Cond.hover, Cond.hoverable, Cond.not(Cond.disabled))
 * ```
 *
 * @since 0.1.0
 */
export const all = <
  const C extends readonly [
    Cond<string, boolean>,
    Cond<string, boolean>,
    ...ReadonlyArray<Cond<string, boolean>>,
  ],
>(
  ...conds: C
): Cond<FactsIn<C[number]>, [PageIn<C[number]>] extends [true] ? true : false> => {
  const each = conds.map((cond: Cond<string, boolean>) => whereIs("Cond.all", cond));

  if (each.length < 2) {
    throw new InvalidValue({
      where: "Cond.all",
      value: `${each.length} conditions`,
      takes: "It takes two conditions or more.",
    });
  }

  return make({
    at: [...new Set(each.flatMap((where) => where.at))],
    own: each.flatMap((where) => where.own),
    around: each.flatMap((where) => where.around),
    reads: [...new Set(each.flatMap((where) => where.reads))],
    page: each.every((where) => where.page),
  });
};

const query = /^@(media|supports) (\(.*\))$/;

/**
 * Not in this condition: a condition of the element itself, or one query of the page.
 * `Cond.not(Cond.forcedColors)` is where the page's colors are its own, and
 * `Cond.not(Cond.reducedMotion)` where the user asked for nothing less.
 *
 * @since 0.1.0
 */
export const not = <A extends string, M extends boolean>(a: Cond<A, M>): Cond<A, M> => {
  const where = whereIs("Cond.not", a);
  const [only = ""] = where.at;
  const asked = query.exec(only);

  if (where.page && where.at.length === 1 && asked !== null) {
    return make({ at: [`@${asked[1] ?? ""} not ${asked[2] ?? ""}`], page: true });
  }

  const negated = alone("Cond.not", a);

  return make({ own: [":not(", ...negated.own, ")"], reads: negated.reads });
};
