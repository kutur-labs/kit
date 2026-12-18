import type { Plain } from "./internal/decimal.ts";
import type { Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import * as Css from "./Css.ts";
import { InvalidValue } from "./internal/errors.ts";

type Length = Exclude<Css.In["length"], 0>;

export interface Layout {
  readonly axis: "row" | "column";
  readonly gap: `${number}px`;
  readonly corners: "concentric";
  readonly sizing?: "uniform";
  readonly name?: string;
}

type Gap<L extends Layout> = L["gap"] extends `${infer N}px`
  ? Plain<N> extends true
    ? unknown
    : Wrong<"gap must be a nonnegative CSS pixel length">
  : never;

const pixels = (input: string, name: string) => {
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?px$/.test(input) || !Number.isFinite(parseFloat(input)))
    throw new InvalidValue({
      where: "Geometry.group " + name,
      value: input,
      takes: "Write a nonnegative CSS pixel length.",
    });

  return parseFloat(input);
};

/** Use this subset for an audit preset when the radii and insets come from theme tokens. */
export const contract = <const L extends Layout>(layout: L & Gap<L>) => ({
  // SAFETY: Return the supplied axis unchanged, preserving its literal type.
  axis: layout.axis as L["axis"],
  corners: layout.corners,
  sizing: layout.sizing,
  gap: pixels(layout.gap, layout.name ?? "gap"),
  name: layout.name,
});

export interface Group<A extends Length, B extends Length, L extends Layout> {
  readonly radius: A;
  readonly inset: B;
  readonly gap: L["gap"];
  readonly innerRadius: ReturnType<typeof Css.innerRadius<A, B>>;
  readonly audit: ReturnType<typeof contract<L>> & {
    readonly radius: number | undefined;
    readonly inset: number | undefined;
  };
}

/** A single source for the CSS lengths and the corresponding browser checks. */
export const group = <const A extends Length, const B extends Length, const L extends Layout>(
  input: L &
    Gap<L> & {
      readonly radius: Parameters<typeof Css.innerRadius<A, B>>[0];
      readonly inset: Parameters<typeof Css.innerRadius<A, B>>[1];
    },
): Group<A, B, L> => {
  const { radius, inset, gap } = input;
  const innerRadius = Css.innerRadius<A, B>(radius, inset);

  const absolute = (value: Length) =>
    Predicate.isString(value) && value.endsWith("px")
      ? pixels(value, input.name ?? "length")
      : undefined;

  return {
    radius,
    inset,
    gap,
    innerRadius,
    audit: { ...contract<L>(input), radius: absolute(radius), inset: absolute(inset) },
  } as const;
};
