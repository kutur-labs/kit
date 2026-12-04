// A condition as data: what the stylesheet's writer makes a rule's selector from. `Cond` gives
// each one its type; `Look` and `Token` read them back here.

import type { Cond, When } from "../Cond.ts";
import type { Single, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";

/** Where a step applies. */
export interface Where {
  /** The rules around the rule, outermost first: `@media (...)`, `@supports (...)`. */
  readonly at: ReadonlyArray<string>;
  /** A compound selector the element itself matches. */
  readonly own: Tree;
  /** Selectors that end at the element: what a mark's `within` and `after` make. */
  readonly around: ReadonlyArray<Tree>;
  /** The facts of a part it reads. */
  readonly reads: ReadonlyArray<string>;
  /** A condition of the page alone. */
  readonly page: boolean;
}

const whereKey = "~strict-css/cond";

const stepKey = "~strict-css/when";

/** A value under a condition, as data. */
export interface Stepped {
  readonly [stepKey]: Where;
  readonly value: Single;
}

interface Conditional {
  readonly [whereKey]: Where;
}

/** A condition: a function from a value to a step, with where it applies beside it. */
export const condition = (where: Partial<Where>) => {
  const whole: Where = Object.freeze({
    at: where.at ?? [],
    own: where.own ?? [],
    around: where.around ?? [],
    reads: where.reads ?? [],
    page: where.page ?? false,
  });

  return Object.assign((value: Single): Stepped => Object.freeze({ [stepKey]: whole, value }), {
    [whereKey]: whole,
  });
};

const isConditional = (
  value: Cond<string, boolean>,
): value is Cond<string, boolean> & Conditional =>
  Predicate.isFunction(value) && Predicate.hasProperty(value, whereKey);

const isStepped = <V extends Single | When<Single, string>>(value: V): value is V & Stepped =>
  Predicate.isObject(value) && Predicate.hasProperty(value, stepKey);

/** Whether an entry of a cascade is a value under a condition. */
export const isWhen = (entry: Single | When<Single, string>): entry is When<Single, string> =>
  isStepped(entry);

/** Where a step applies. */
export const whereOf = (step: When<Single, string>): Where => {
  if (isStepped(step)) return step[stepKey];

  throw new InvalidValue({
    where: "a cascade",
    value: shown(step),
    takes: "A step is a condition of Cond given a value: Cond.hover(value).",
  });
};

/** Where a condition applies, or `InvalidValue` for what is no condition. */
export const whereIs = (from: string, cond: Cond<string, boolean>): Where => {
  if (isConditional(cond)) return cond[whereKey];

  throw new InvalidValue({
    where: from,
    value: shown(cond),
    takes: "It takes a condition of Cond.",
  });
};

/** A condition's selector and the rules around it, as one text: what tells two steps apart. */
export const sameAs = (where: Where): string => JSON.stringify([where.at, where.own, where.around]);
