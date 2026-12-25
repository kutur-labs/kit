import type { Value } from "../Condition.ts";
import type * as Arr from "effect/Array";

import * as Predicate from "effect/Predicate";

export const isValue = (value: unknown): value is Value =>
  value === null ||
  Predicate.isString(value) ||
  Predicate.isNumber(value) ||
  Predicate.isBoolean(value) ||
  Predicate.isBigInt(value);

/** Whether conditions find two values equal. NaN equals NaN and 0 equals -0, as in SQL. */
export const same = (actual: Value | undefined, value: Value): boolean =>
  actual === value || Object.is(actual, value);

/** The values `same` finds equal to one, itself included. */
export const alike = <V extends Value>(value: V): Arr.NonEmptyReadonlyArray<V | number> =>
  value === 0 ? [0, -0] : [value];
