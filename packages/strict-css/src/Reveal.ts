/**
 * Reveal: an element hidden until the pointer is over it, or over a mark around it. A look
 * hides nothing by the pointer: `Reveal.onHover` writes the one form the build reads exactly, in
 * which a keyboard's focus shows the element too and a device that cannot hover always shows it
 * (WCAG 2.2 1.4.13, 2.1.1).
 *
 * ```ts
 * import * as Reveal from "@kutur-kit/strict-css/Reveal"
 *
 * const row = Cond.mark("row")
 * const actions = Reveal.onHover(Look.make({ opacity: 0 }), {
 *   focus: Cond.within(row, Cond.focusWithin),
 *   touch: "shown",
 * })
 * ```
 *
 * The element is hidden where the device can hover, the pointer is not over the mark (or the
 * element) and the focus is not in it: `@media (hover: hover)`, `:not(:hover)` and
 * `:not(:focus-within)` together. Everywhere else it draws what the rest of its look draws.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type * as Cond from "./Cond.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { literals } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { fromFields, heldBy, lookOf } from "./internal/look.ts";

/**
 * The keys a reveal hides by.
 *
 * @since 0.1.0
 * @category models
 */
export type Key = "opacity" | "visibility" | "display";

const keys: ReadonlyArray<string> = ["opacity", "visibility", "display"];

// The keys that hide an element from the pointer and from focus: it is shown by a mark's.
const unreached: ReadonlyArray<string> = ["visibility", "display"];

// The focus of the element itself.
const ownFocus = [":focus", ":focus-visible", ":focus-within", ":has(:focus-visible)"] as const;

type OwnFocus = (typeof ownFocus)[number];

// A mark's focus: `Cond.within(mark, Cond.focusWithin)` and its kin, as its literal.
type MarkFocus = `~${string}(${string}:${"focus" | "focus-visible" | "focus-within"})`;

/**
 * What `Reveal.onHover` takes as `focus`: a focus of the element (`Cond.focusWithin`) or of a mark
 * around it (`Cond.within(mark, Cond.focusWithin)`). The pointer over the same element or mark
 * reveals it. An element hidden by `visibility` or `display` takes no pointer and no focus, so its
 * reveal is a mark's.
 *
 * @since 0.1.0
 * @category models
 */
export type Focus<F, L> = F extends MarkFocus
  ? unknown
  : F extends OwnFocus
    ? [Extract<keyof L, "visibility" | "display">] extends [never]
      ? unknown
      : Wrong<"an element hidden by visibility or display takes no pointer and no focus: reveal it on a mark's, Cond.within(mark, Cond.focusWithin)">
    : Wrong<"focus is the element's (Cond.focusWithin) or a mark's around it (Cond.within(mark, Cond.focusWithin))">;

// The fields of the hidden look: keys a reveal hides by, each one value.
type Hidden<L> = [keyof L] extends [never]
  ? Wrong<"a reveal hides by a look that sets opacity, visibility or display">
  : [Exclude<keyof L, Key>] extends [never]
    ? [Exclude<L[keyof L], string | number>] extends [never]
      ? unknown
      : Wrong<"a reveal hides by one value a key, with no branches">
    : Wrong<"a reveal hides by opacity, visibility or display alone">;

/**
 * What a reveal writes: the hidden look's keys, each under the condition that hides it.
 *
 * @since 0.1.0
 * @category models
 */
export type Revealed<L> = { readonly [K in keyof L]: Written<L[K]> };

/**
 * A field as a reveal writes it: the build reads it, and a type reads only the value it hides
 * by, `H` (a region takes a reveal that hides by an opacity of 0).
 *
 * @since 0.1.0
 * @category models
 */
export interface Written<out H = unknown> {
  readonly "~strict-css/Reveal/written": true;
  readonly "~strict-css/Reveal/hides": (hidden: never) => H;
}

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Reveal",
    value: "a mark",
    takes: "A reveal is marked by Look.merge with the look that holds the mark.",
  });
};

// The pointer over what the focus is of: the element's own `:hover`, or the mark's.
const hoverOf = (focus: string): string | undefined => {
  if (ownFocus.some((own) => own === focus)) return ":hover";

  const found = /^(~[a-z]+\(.*):(?:focus|focus-visible|focus-within)\)$/.exec(focus);

  return found === null ? undefined : `${found[1]}:hover)`;
};

/**
 * Hides an element until the pointer is over it or a mark around it, or the focus is in it:
 * `hidden` is a look of the values that hide it (`opacity: 0`, `visibility: "hidden"`). Where the
 * device cannot hover the element is shown (`touch: "shown"`), as a tap gives no hover.
 *
 * @since 0.1.0
 * @category constructors
 */
export const onHover = <const L extends Look.Any, const F extends Cond.Any>(
  hidden: L & Hidden<Look.FieldsOf<L>>,
  options: { readonly focus: F & Focus<F, Look.FieldsOf<L>>; readonly touch: "shown" },
): Look.Look<Revealed<Look.FieldsOf<L>>> => {
  const where = "Reveal.onHover";
  const focus: unknown = options.focus;
  const [literal, ...more] = Predicate.isString(focus) ? literals(focus) : [];
  const hover = literal === undefined || more.length > 0 ? undefined : hoverOf(literal);

  if (literal === undefined || hover === undefined) {
    throw new InvalidValue({
      where: `${where}: focus`,
      value: shown(focus),
      takes:
        "It takes a focus of the element (Cond.focusWithin) or of a mark around it (Cond.within(mark, Cond.focusWithin)).",
    });
  }

  if (options.touch !== "shown") {
    throw new InvalidValue({
      where: `${where}: touch`,
      value: shown(options.touch),
      takes: 'It takes "shown": a device that cannot hover shows the element.',
    });
  }

  const slots = [...heldBy(where, hidden).slots.values()];

  const fields = Object.fromEntries(
    slots.map((slot) => {
      const [branch, ...others] = slot.field.branches;
      const [value, ...rest] = branch?.value ?? [];

      if (
        !keys.includes(slot.id) ||
        branch === undefined ||
        others.length > 0 ||
        branch.lits.length > 0 ||
        rest.length > 0 ||
        !Predicate.isString(value)
      ) {
        throw new InvalidValue({
          where,
          value: `the key ${JSON.stringify(slot.id)}`,
          takes:
            "A reveal hides by opacity, visibility or display, each one value with no branches.",
        });
      }

      if (unreached.includes(slot.id) && hover === ":hover") {
        throw new InvalidValue({
          where,
          value: `the key ${JSON.stringify(slot.id)} and the element's own focus`,
          takes:
            "An element hidden by visibility or display takes no pointer and no focus: reveal it on a mark's, Cond.within(mark, Cond.focusWithin).",
        });
      }

      // Hidden where the device hovers, the pointer is not over it and the focus not in it.
      const text = /^-?\d*\.?\d+$/.test(value) ? Number(value) : value;

      return [slot.id, { "@hover": { [`!${hover}`]: { [`!${literal}`]: text } } }];
    }),
  );

  if (slots.length === 0) {
    throw new InvalidValue({
      where,
      value: "a look that sets nothing",
      takes: "It takes a look of the values that hide the element.",
    });
  }

  return lookOf(fromFields(where, fields, unmarked, new Set(keys)));
};
