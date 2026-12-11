// Animations and text sizes as a test of the build writes them: through the constructors that
// write them in an app (`Motion.animations`, `TypeScale.make`), from the keys a stylesheet has.
// A test of what the build reads of an animation names its keys as CSS does; this hands them to
// `Motion.animate` by option, so the program is one an author writes.
import type * as Css from "../src/Css.ts";
import type { Loose } from "../src/internal/value.ts";

import { Predicate } from "effect";

import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as TypeScale from "../src/TypeScale.ts";
import { untyped } from "./untyped.ts";

// The option of `Motion.animate` each key is written by.
const options = {
  animationDuration: "duration",
  animationDelay: "delay",
  animationTimingFunction: "easing",
  animationIterationCount: "iterations",
  animationDirection: "direction",
  animationFillMode: "fill",
  animationPlayState: "playState",
  animationComposition: "composition",
  animationTimeline: "timeline",
  animationRangeStart: "rangeStart",
  animationRangeEnd: "rangeEnd",
} as const;

// The option a key is written by, or `undefined` for a key no option writes.
const optionOf = (key: string): string | undefined =>
  Object.entries(options).find(([name]) => name === key)?.[1];

/** The fields of a stylesheet's look, by key: the values a test writes of each. */
export type Fields = Readonly<Record<string, Loose>>;

// The values of a list `Css.list` made, or the value alone.
const itemsOf = (value: Loose): ReadonlyArray<Loose> | undefined =>
  Predicate.isObject(value) && Predicate.hasProperty(value, "items") && Array.isArray(value.items)
    ? value.items
    : undefined;

/**
 * The look `Motion.animations` writes of the keys of animations a stylesheet has: one
 * `Motion.animate` of each keyframes `animationName` lists, with the value of each other key at
 * its place, and 0s where no duration is given.
 */
export const animated = (
  fields: Fields,
): Look.Look<Motion.Animations<Motion.Keyframes<never, never, never>>> => {
  const { animationName = "none", ...rest } = fields;
  const names = itemsOf(animationName) ?? [animationName];

  const each = names.map((name, index) => {
    const given = Object.fromEntries([
      ["duration", "0s"],
      ...Object.entries(rest).map(([key, value]) => {
        const option = optionOf(key);

        if (option === undefined) throw new Error(`no option of an animation writes ${key}`);

        const items = itemsOf(value);

        return [option, items === undefined ? value : items[index % items.length]] as const;
      }),
    ]);

    return untyped(Motion.animate)(name, given);
  });

  return untyped(Motion.animations)(...each);
};

/** A size of a type scale of one size: what a text size takes. */
export const size = <const V extends `${number}${"px" | "rem" | "pt" | "em" | "%"}`>(
  value: V,
): TypeScale.Size<V> =>
  // SAFETY: a scale of one size, which `TypeScale.make` reads again when the module runs.
  TypeScale.make({ value } as never)["value" as never] as TypeScale.Size<V>;

/** A size of a type scale of one size, of a value `Css` made: `Css.fluid` or a calculation. */
export const scaled = <const V extends Css.Value<"length", string>>(value: V): TypeScale.Size =>
  // SAFETY: a scale of one size, which `TypeScale.make` reads again when the module runs.
  TypeScale.make({ value: value as never })["value" as never] as TypeScale.Size;

/**
 * A look of fields a stylesheet has, its keys of animations written by `Motion.animations`
 * (`animated`) and the rest by `Look.make`, merged: what a test of the build writes as one record.
 */
export const looked = (fields: Fields): Look.Any => {
  const animation = Object.fromEntries(
    Object.entries(fields).filter(([key]) => key.startsWith("animation")),
  );

  const rest = Object.fromEntries(
    Object.entries(fields).filter(([key]) => !key.startsWith("animation")),
  );

  if (Object.keys(animation).length === 0) return untyped(Look.make)(rest);

  if (Object.keys(rest).length === 0) return animated(animation);

  return untyped(Look.merge)(untyped(Look.make)(rest), animated(animation));
};
