// Places among the children, decided in the types as internal/cond.ts decides them at run time:
// exactly, for steps and offsets from -999 to 999. A size is the length of a tuple of ones, so
// the arithmetic is the checker's own; past 999 the tuples cost more than a check is worth, and
// the run refuses the same conjunctions.

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type Ones = Array<1>;

interface DigitOnes {
  readonly "0": [];
  readonly "1": [1];
  readonly "2": [1, 1];
  readonly "3": [1, 1, 1];
  readonly "4": [1, 1, 1, 1];
  readonly "5": [1, 1, 1, 1, 1];
  readonly "6": [1, 1, 1, 1, 1, 1];
  readonly "7": [1, 1, 1, 1, 1, 1, 1];
  readonly "8": [1, 1, 1, 1, 1, 1, 1, 1];
  readonly "9": [1, 1, 1, 1, 1, 1, 1, 1, 1];
}

type Ten<T extends Ones> = [...T, ...T, ...T, ...T, ...T, ...T, ...T, ...T, ...T, ...T];

// The size a text of digits names.
type SizeOf<
  S extends string,
  Acc extends Ones = [],
> = S extends `${infer D extends Digit}${infer R}`
  ? SizeOf<R, [...Ten<Acc>, ...DigitOnes[D]]>
  : Acc;

// A whole number: its sign and its size.
type Int = readonly ["-" | "+", Ones];

type IntOf<S extends string> = S extends `-${infer M}`
  ? readonly ["-", SizeOf<M>]
  : readonly ["+", SizeOf<S>];

/** What a literal of a place counts. */
export type Counted = "nth-child" | "nth-last-child" | "nth-of-type" | "nth-last-of-type";

/** A literal that names places among the children. */
export type PlaceLiteral =
  | `:${Counted}(${string})`
  | ":first-child"
  | ":only-child"
  | ":last-child"
  | ":first-of-type"
  | ":only-of-type"
  | ":last-of-type";

// The places, counted from 1: every `step` from an offset upward, one place, every `step` from an
// offset down to 1, or none.
type Up<C, A extends Ones, B extends Int> = readonly ["up", C, A, B];

type At<C, P extends Ones> = readonly ["at", C, P];

type Down<C, D extends Ones, B extends Ones> = readonly ["down", C, D, B];

type None<C> = readonly ["none", C];

type Stepped<C, A extends Int, B extends Int> = A[1] extends []
  ? B[0] extends "+"
    ? B[1] extends []
      ? None<C>
      : At<C, B[1]>
    : None<C>
  : A[0] extends "+"
    ? Up<C, A[1], B>
    : B[0] extends "+"
      ? B[1] extends []
        ? None<C>
        : Down<C, A[1], B[1]>
      : None<C>;

type PlacesOf<L> = L extends ":nth-child(odd)"
  ? Up<"nth-child", [1, 1], readonly ["+", [1]]>
  : L extends ":nth-child(even)"
    ? Up<"nth-child", [1, 1], readonly ["+", []]>
    : L extends ":first-child" | ":only-child"
      ? At<"nth-child", [1]>
      : L extends ":last-child"
        ? At<"nth-last-child", [1]>
        : L extends ":first-of-type" | ":only-of-type"
          ? At<"nth-of-type", [1]>
          : L extends ":last-of-type"
            ? At<"nth-last-of-type", [1]>
            : L extends `:${infer C extends Counted}(${infer A}n+${infer B} of ~${infer N})`
              ? Stepped<`${C} of ${N}`, IntOf<A>, IntOf<B>>
              : L extends `:${infer C extends Counted}(${infer A}n+${infer B})`
                ? Stepped<C, IntOf<A>, IntOf<B>>
                : never;

type Mod<T extends Ones, M extends Ones> = T extends [...Ten<M>, ...infer R extends Ones]
  ? Mod<R, M>
  : T extends [...M, ...infer R extends Ones]
    ? Mod<R, M>
    : T;

type Divides<T extends Ones, M extends Ones> = Mod<T, M> extends [] ? true : false;

type Gcd<A extends Ones, B extends Ones> = B extends [] ? A : Gcd<B, Mod<A, B>>;

type AbsDiff<X extends Ones, Y extends Ones> = X extends [...Y, ...infer R extends Ones]
  ? R
  : Y extends [...X, ...infer R extends Ones]
    ? R
    : [];

// The size of `x - y`.
type Apart<X extends Int, Y extends Int> = X[0] extends Y[0]
  ? AbsDiff<X[1], Y[1]>
  : [...X[1], ...Y[1]];

// Whether the place `P`, 1 or more, is one of `Y`.
type Holds<P extends Ones, Y> =
  Y extends Up<unknown, infer A, infer B>
    ? B[0] extends "-"
      ? Divides<[...P, ...B[1]], A>
      : P extends [...B[1], ...Ones]
        ? Divides<AbsDiff<P, B[1]>, A>
        : false
    : Y extends At<unknown, infer Q>
      ? P["length"] extends Q["length"]
        ? true
        : false
      : Y extends Down<unknown, infer D, infer B>
        ? B extends [...P, ...infer R extends Ones]
          ? Divides<R, D>
          : false
        : false;

// Down from `P` by `D`, while a place is 1 or more, for `Left` places at most: one of them is of
// `Y`. Two places a step, so the walk of 999 places stays within the checker's depth.
type Walk<P extends Ones, D extends Ones, Y, Left extends Ones> = P extends []
  ? false
  : Holds<P, Y> extends true
    ? true
    : Left extends [1, 1, ...infer L extends Ones]
      ? P extends [...D, ...infer Q extends Ones]
        ? Q extends []
          ? false
          : Holds<Q, Y> extends true
            ? true
            : Q extends [...D, ...infer R extends Ones]
              ? Walk<R, D, Y, L>
              : false
        : false
      : false;

// The highest place of `D` steps down from `B` that is `Top` or less.
type Below<B extends Ones, D extends Ones, Top extends Ones> = Top extends [...B, ...Ones]
  ? B
  : Mod<AbsDiff<B, Top>, D> extends infer R extends Ones
    ? R extends []
      ? Top
      : Top extends [...AbsDiff<D, R>, ...infer P extends Ones]
        ? P
        : []
    : [];

// Whether a place is one of both. In a whole period of the other's places the walk meets one or
// none ever.
type Meet<X, Y> =
  X extends None<unknown>
    ? false
    : Y extends None<unknown>
      ? false
      : X extends At<unknown, infer P>
        ? Holds<P, Y>
        : Y extends At<unknown, infer P>
          ? Holds<P, X>
          : X extends Up<unknown, infer A1, infer B1>
            ? Y extends Up<unknown, infer A2, infer B2>
              ? Divides<Apart<B1, B2>, Gcd<A1, A2>>
              : Y extends Down<unknown, infer D, infer B>
                ? Walk<B, D, X, A1>
                : false
            : X extends Down<unknown, infer D1, infer B1>
              ? Y extends Up<unknown, infer A2, Int>
                ? Walk<B1, D1, Y, A2>
                : Y extends Down<unknown, infer D2, infer B2>
                  ? Walk<Below<B1, D1, B2>, D1, Y, D2>
                  : false
              : false;

type Bounded<S extends string> = (
  S extends `-${infer M}` ? M : S
) extends `${Digit}${Digit}${Digit}${Digit}${string}`
  ? false
  : true;

// The offset of a literal, less the marked elements it counts among.
type Offset<B> = B extends `${infer O} of ~${string}` ? O : B;

// Whether a literal has a step or an offset past what the types compare.
type Past<L> = L extends `:${Counted}(${infer A}n+${infer B})`
  ? Bounded<A> extends true
    ? Bounded<Offset<B>> extends true
      ? false
      : true
    : true
  : false;

// What a literal counts, read from its text: no size is built for it. Of the children that are
// marked, a count is of those alone.
type CountOf<L> = L extends `:${infer C extends Counted}(${string} of ~${infer N})`
  ? `${C} of ${N}`
  : L extends `:${infer C extends Counted}(${string})`
    ? C
    : L extends ":first-child" | ":only-child"
      ? "nth-child"
      : L extends ":last-child"
        ? "nth-last-child"
        : L extends ":first-of-type" | ":only-of-type"
          ? "nth-of-type"
          : L extends ":last-of-type"
            ? "nth-last-of-type"
            : never;

/** A literal that names no place: `Cond.nth(0, 0)`, `Cond.nth(-1, 0)`. Read from its signs. */
export type Placeless<L> = L extends `:${Counted}(${infer A}n+${infer B})`
  ? A extends "0" | `-${string}`
    ? Offset<B> extends "0" | `-${string}`
      ? L
      : never
    : never
  : never;

/**
 * `true` where no child is at a place of both literals: two of one count whose places never
 * meet, or one that names no place. As the run decides it, for steps and offsets from -999 to
 * 999; past them two literals are `Far`.
 */
export type PlacedApart<A, B> =
  Extract<A, PlaceLiteral> extends infer X
    ? X extends PlaceLiteral
      ? Extract<B, PlaceLiteral> extends infer Y
        ? Y extends PlaceLiteral
          ? CountOf<X> extends CountOf<Y>
            ? [X] extends [Y]
              ? [Placeless<X>] extends [never]
                ? never
                : true
              : true extends Past<X> | Past<Y>
                ? never
                : Meet<PlacesOf<X>, PlacesOf<Y>> extends true
                  ? never
                  : true
            : never
          : never
        : never
      : never
    : never;

/** Two literals of one count, one with a step or an offset past what the types compare. */
export type Far<L> =
  Extract<L, `:${Counted}(${string})`> extends infer X
    ? X extends PlaceLiteral
      ? true extends Past<X>
        ? CountOf<X> extends CountOf<Exclude<Extract<L, PlaceLiteral>, X>>
          ? X
          : never
        : never
      : never
    : never;

/** A text of a whole number as `Cond.nth` writes it: `0`, `12`, `-3`. */
export type Whole<S extends string> = S extends "0"
  ? true
  : (S extends `-${infer M}` ? M : S) extends `${Exclude<Digit, "0">}${infer R}`
    ? AllDigits<R>
    : false;

type AllDigits<S extends string> = S extends ""
  ? true
  : S extends `${Digit}${infer R}`
    ? AllDigits<R>
    : false;
