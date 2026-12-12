/**
 * A custom function: `@function`, a value of one kind computed from parameters of typed kinds,
 * and the value of that kind that calls it with arguments.
 *
 * ```ts
 * // layout.css.ts
 * export const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
 *   Css.times(p.size, p.steps),
 * )
 *
 * export const card = Look.make({ paddingInline: CustomFunction.call(gutter, { size: "0.5rem", steps: 3 }) })
 * ```
 *
 * A parameter may have a default, `{ kind: "number", otherwise: 2 }`, which a call that leaves its
 * argument out computes with: `--gutter(--0 <length>, --1 <number>: 2)`.
 *
 * A parameter and the result are each of a kind a token registers (`color`, `length`,
 * `percentage`, `number`, `angle`, `time`), and the function is written with the
 * syntax of each: a browser computes an argument as its parameter's kind, and drops a call whose
 * result is not of the kind returned. A call is a value of the result's kind, so a key takes it
 * where its grammar takes that kind. The result is computed from the parameters by the
 * constructors of `Css`, and reads a token as any value does.
 *
 * Chromium and WebKit read `@function`: a build that takes what three engines read refuses it.
 * A parameter is read in the result of its function alone: one read anywhere else is refused
 * when the stylesheet is written.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Choices, In, Kind, PercentRead, ReadsOf, Value, ZoomsOf } from "./Css.ts";
import type { Printed, PrintedIn } from "./internal/printed.ts";
import type { Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import { shared } from "./internal/realm.ts";
import { registrable } from "./internal/registered.ts";
import { heldTo, named, optionsOf, refuse } from "./internal/rule.ts";
import {
  compose,
  isComposed,
  read,
  Ref,
  wholeOf,
  type Loose,
  type Single,
  type Tree,
  type Zoom,
  zoomOf,
} from "./internal/value.ts";

const TypeId: unique symbol = Symbol.for("@kutur-kit/strict-css/CustomFunction");

// A piece of a value that names a custom function: a call of it.
const isCall = (piece: string | Ref): boolean =>
  !Predicate.isString(piece) && Ref.$is("Rule")(piece) && piece.kind === "function";

/**
 * A kind a parameter and a result are of: one a token registers, with the syntax `@property`
 * gives it, and a key takes a value of. No key takes a resolution.
 *
 * @since 0.1.0
 * @category models
 */
export type Typed = Exclude<keyof typeof registrable, "resolution">;

const typedKinds: ReadonlyArray<Typed> = [
  "color",
  "length",
  "percentage",
  "number",
  "angle",
  "time",
];

/**
 * A parameter with a default: its kind, and the value a call that leaves its argument out
 * computes with, written as a value of the kind is.
 *
 * @since 0.1.0
 * @category models
 */
export interface Defaulted<K extends Typed = Typed> {
  readonly kind: K;
  readonly otherwise: Written<K>;
}

/**
 * A value of a kind written as text, as a default is: `"2px"`, `2`, `"#102030"`.
 *
 * @since 0.1.0
 * @category models
 */
export type Written<K extends Typed> = Exclude<In[K], Value<Kind, string>>;

/**
 * The parameters of a function, by name, each with its kind, or its kind and a default.
 *
 * @since 0.1.0
 * @category models
 */
export interface Parameters {
  readonly [name: string]: Typed | Defaulted;
}

/**
 * The kind of a parameter, given alone or with a default.
 *
 * @since 0.1.0
 * @category models
 */
export type ParameterKind<T> = T extends Typed ? T : T extends Defaulted<infer K> ? K : never;

/**
 * A custom function: its parameters, the kind it returns, what its result reads, and the result
 * as it was written, which the key a call is set on holds to its range.
 *
 * @since 0.1.0
 * @category models
 */
export interface CustomFunction<
  in out P extends Parameters,
  out K extends Typed,
  out R extends string = never,
  out V = unknown,
> {
  readonly [TypeId]: {
    readonly parameters: P;
    readonly returns: K;
    readonly reads: R;
    readonly result: V;
  };
}

/**
 * The parameters as the result reads them: each a value of its kind.
 *
 * @since 0.1.0
 * @category models
 */
export type Read<P extends Parameters> = {
  readonly [N in keyof P]: Value<ParameterKind<P[N]>, never>;
};

/**
 * The arguments of a call, by the name of each parameter: a value of its kind, which a parameter
 * with a default may leave out.
 *
 * @since 0.1.0
 * @category models
 */
export type Arguments<P extends Parameters> = {
  readonly [N in keyof P as P[N] extends Typed ? N : never]: In[ParameterKind<P[N]>];
} & {
  readonly [N in keyof P as P[N] extends Typed ? never : N]?: In[ParameterKind<P[N]>];
};

// A default of a value of its parameter's kind, written as a key reads it, in a record of the
// two fields a parameter with a default has.
type Defaults<P> = {
  readonly [N in keyof P]: P[N] extends {
    readonly kind: infer K extends Typed;
    readonly otherwise: infer O;
  }
    ? [Exclude<keyof P[N], "kind" | "otherwise">] extends [never]
      ? [O] extends [Written<K>]
        ? number extends O
          ? Wrong<`the default of "${N & string}" is a number written out: one widened to number is read by no check`>
          : Printed<`CustomFunction.make: ${N & string}`, O>
        : Wrong<`the default of "${N & string}" is a value of the kind ${K} written as text`>
      : Wrong<`a parameter with a default is { kind, otherwise }: "${Exclude<keyof P[N], "kind" | "otherwise"> & string}" is no field of it`>
    : unknown;
};

// A length that may be a percentage, among what a call reads: an argument of `"5%"` or one a
// calculation of a percentage made, a default of `"5%"` the call leaves to the function, and a
// result that is one. A
// length parameter is a `<length-percentage>`, so a key whose lengths are none refuses the call.
type PercentOf<V> = V extends `${string}%`
  ? PercentRead
  : V extends Value<"percentage", string>
    ? PercentRead
    : V extends Value<Kind, infer R>
      ? Extract<R, PercentRead>
      : never;

// What a call of a length is to page zoom: what its arguments, the defaults it leaves to the
// function, and the function's result are together. A result that reads a parameter is not
// followed through what it makes of it: `min(--0, 1rem)` of a length of the viewport is read as
// scaling, by the `1rem`.
type ZoomOfCall<K, V> = K extends "length" | "percentage" ? ZoomsOf<V> : never;

type DefaultsUsed<P, A> = {
  readonly [N in Exclude<keyof P, keyof A>]: P[N] extends { readonly otherwise: infer O }
    ? O
    : never;
}[Exclude<keyof P, keyof A>];

type Unknown<A, P> = {
  readonly [N in keyof A]: N extends keyof P
    ? undefined extends A[N]
      ? unknown
      : P[N] extends Typed | Defaulted
        ? A[N] extends In[ParameterKind<P[N]>]
          ? unknown
          : Wrong<`"${N & string}" is a parameter of the kind ${ParameterKind<P[N]>}: give it a value of that kind`>
        : unknown
    : Wrong<`"${N & string}" is no parameter`>;
};

// An argument of `undefined`, named on the arguments: a sentence on the value itself would be
// `undefined` and an object at once, which is `never` (round gemini1: "Type 'undefined' is not
// assignable to type 'never'").
type Undefined<A> = [
  { readonly [N in keyof A]: undefined extends A[N] ? N : never }[keyof A],
] extends [never]
  ? unknown
  : Wrong<`an argument has no value: give ${{ readonly [N in keyof A]: undefined extends A[N] ? N : never }[keyof A] & string} a value of its parameter's kind, or leave out a parameter of a default`>;

// The parameters of no default a call leaves out, named in one sentence.
type Given<A, P> = [
  Exclude<{ readonly [N in keyof P]: P[N] extends Typed ? N : never }[keyof P], keyof A>,
] extends [never]
  ? unknown
  : Wrong<`a call gives each parameter of no default: ${Exclude<
      { readonly [N in keyof P]: P[N] extends Typed ? N : never }[keyof P],
      keyof A
    > &
      string} has none`>;

// A calculation by the kind it makes, as a key holds one (`keyedEngines` of
// internal/functions.ts): `calc(--f(2))` in `cx` is a calculation of a number.
const calcOf: Readonly<Record<Exclude<Typed, "color">, string>> = {
  length: "calc()",
  percentage: "calc() of percentages",
  number: "calc() of numbers",
  angle: "calc() of angles",
  time: "calc() of times",
};

// What a function is held as, by the value `make` gave: the tree that names it, its parameters
// in their order and the kind it returns. Shared by every copy of the package in the realm.
interface Held {
  readonly tree: Tree;
  readonly parameters: ReadonlyArray<Parameter>;
  readonly returns: Typed;
  readonly result: Single;
  /** The result is a length that may be a percentage, which a call of the function is too. */
  readonly percent: boolean;
  /** What the result is to page zoom by its own terms. */
  readonly zoom: ReadonlyArray<Zoom>;
}

// A parameter as a call reads it: its name, its kind and its default, written.
interface Parameter {
  readonly name: string;
  readonly kind: Typed;
  readonly otherwise: string | undefined;
}

const functions = shared("custom-functions/1", () => new WeakMap<WeakKey, Held>());

// A parameter, as the result reads it: `var(--0)` in the function's own scope.
const parameterOf = <K extends Typed>(kind: K, index: number): Value<K, never> => {
  const made = compose(kind, [Ref.Param({ index })]);

  // SAFETY: Value is opaque: the key that takes it reads it back by the brand `compose` set.
  return made as typeof made & Value<K, never>;
};

const typedOf = (where: string, given: Loose): Typed =>
  typedKinds.find((kind) => kind === given) ??
  refuse(where, shown(given), `It takes one of ${typedKinds.join(", ")}.`);

// A parameter as `make` is given it: a kind, or a kind and a default of that kind, which reads
// nothing: a call leaves it out where the function's own scope computes it.
const parameterIn = (where: string, name: string, given: Loose): Parameter => {
  if (!Predicate.isObject(given))
    return { name, kind: typedOf(where, given), otherwise: undefined };

  const fields = optionsOf(where, given);

  for (const field of Object.keys(fields)) {
    if (field !== "kind" && field !== "otherwise") {
      refuse(where, shown(field), "A parameter with a default is { kind, otherwise }.");
    }
  }

  const kind = typedOf(where, fields["kind"]);

  if (fields["otherwise"] === undefined) {
    return refuse(where, "no default", "A parameter with a default is { kind, otherwise }.");
  }

  const text = fields["otherwise"];

  // A value Css makes may read a token, which the function's scope does not have.
  if (!Predicate.isString(text) && !Predicate.isNumber(text)) {
    return refuse(
      `${where}: otherwise`,
      shown(text),
      'A default is a value of the parameter\'s kind written as text: "2px", 2, "#102030".',
    );
  }

  const otherwise = read(`${where}: otherwise`, { kinds: [kind], words: [] }, text);

  // A value given as text is written as text: its tree is the one piece.
  return { name, kind, otherwise: otherwise.tree.filter(Predicate.isString).join("") };
};

/**
 * A custom function of these parameters, returning a value of `returns` that `result` computes
 * from them.
 *
 * It throws `InvalidValue` for what the types refuse: a kind of a parameter or a result that no
 * token registers, a result of another kind or one that reads a fact of a part. A build that
 * takes what three engines read refuses it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const P extends Parameters, const K extends Typed, V extends In[K]>(
  parameters: P & Defaults<P>,
  returns: K,
  result: ((parameters: Read<P>) => V) & Printed<"CustomFunction.make: result", V>,
): CustomFunction<P, K, ReadsOf<V>, V> => {
  const where = "CustomFunction.make";

  const typed = Object.entries(optionsOf(where, parameters)).map(([name, given]) =>
    parameterIn(`${where}: ${name}`, name, given),
  );

  const kind = typedOf(`${where}: returns`, returns);

  heldTo(where, "@function|result|1px", "@function");
  heldTo(where, `@function|returns|${registrable[kind].syntax}`);

  for (const each of typed) {
    heldTo(where, `@function|parameter|${registrable[each.kind].syntax}`);

    if (each.otherwise !== undefined) heldTo(where, "@function|default|<length-percentage>: 2px");
  }

  // SAFETY: a value of each parameter's kind, by its name: what `Read<P>` says.
  const values = Object.fromEntries(
    typed.map((each, index) => [each.name, parameterOf(each.kind, index)]),
  ) as Read<P>;

  const given = result(values);
  const written = read(`${where}: result`, { kinds: [kind], words: [] }, given);

  if (written.reads.length > 0) {
    refuse(
      `${where}: result`,
      `a value that reads ${written.reads.join(", ")}`,
      "It reads no fact of a part: give the fact as an argument.",
    );
  }

  const signature = `(${typed
    .map(
      (each, index) =>
        `--${index} ${registrable[each.kind].syntax}${each.otherwise === undefined ? "" : `:${each.otherwise}`}`,
    )
    .join(",")}) returns ${registrable[kind].syntax}`;

  const made = named("function", kind, [
    {
      prelude: signature,
      declarations: [{ property: "result", value: wholeOf(written) }],
      nested: [],
    },
  ]);

  // SAFETY: CustomFunction is opaque: `call` reads what it holds from `functions`.
  const fn = Object.freeze({}) as CustomFunction<P, K, ReadsOf<V>, V>;

  functions.set(fn, {
    tree: isComposed(made) ? made.tree : [],
    parameters: typed,
    returns: kind,
    result: given,
    percent: written.percent === true,
    zoom: zoomOf(written),
  });

  return fn;
};

/**
 * A call of a custom function with an argument for each parameter: a value of the kind it
 * returns, `--gutter(.5rem,3)`. A call of a measure is written in `calc()`,
 * `calc(--gutter(.5rem,3))`: a browser puts the result in place of the call as the value it
 * computed, and `calc()` rounds it where the key takes whole numbers and holds it to the key's
 * range.
 *
 * It throws `InvalidValue` for what the types refuse: no function `make` made, a parameter with
 * no argument, an argument of another kind or `undefined`, a name that is no parameter.
 *
 * @since 0.1.0
 * @category constructors
 */
export const call = <
  P extends Parameters,
  K extends Typed,
  R extends string,
  V,
  // No bound of the arguments' type: of a value of another kind the compiler would print every
  // form of the kind and no sentence (round neon M9). Each argument is held in `Unknown`.
  const A extends { readonly [N in keyof A]: unknown },
>(
  fn: CustomFunction<P, K, R, V>,
  args: A & Undefined<A> & Unknown<A, P> & Given<A, P> & PrintedIn<"CustomFunction.call", A>,
): Value<
  K,
  | R
  | ReadsOf<A[keyof A]>
  | PercentOf<A[keyof A] | DefaultsUsed<P, A> | V>
  | ZoomOfCall<K, A[keyof A] | DefaultsUsed<P, A> | V>
> &
  Choices<V> => {
  const where = "CustomFunction.call";
  const held = Predicate.isObject(fn) ? functions.get(fn) : undefined;

  if (held === undefined) {
    return refuse(where, shown(fn), "It calls a function CustomFunction.make made.");
  }

  const given = optionsOf(where, args);

  for (const name of Object.keys(given)) {
    if (!held.parameters.some((parameter) => parameter.name === name)) {
      refuse(
        where,
        `the argument ${JSON.stringify(name)}`,
        `It takes ${held.parameters.map((parameter) => parameter.name).join(", ") || "no argument"}.`,
      );
    }

    // A parameter with a default is left out to take it: `undefined` is a second spelling of that.
    if (given[name] === undefined) {
      refuse(where, `${name}: undefined`, "An argument is a value, or is left out.");
    }
  }

  // The arguments up to the last one given: a default after it is the function's own, and one
  // before it is written where the argument would be, as the function would compute it.
  const last = held.parameters.reduce(
    (found, parameter, index) =>
      given[parameter.name] !== undefined || parameter.otherwise === undefined ? index : found,
    -1,
  );

  const each = held.parameters.slice(0, last + 1).map(({ name, kind, otherwise }) => {
    const argument = given[name];

    if (argument === undefined && otherwise !== undefined) {
      return { kind, tree: [otherwise], math: false, reads: [] };
    }

    if (argument === undefined) {
      return refuse(
        where,
        `no argument ${JSON.stringify(name)}`,
        "It takes one of each parameter that has no default.",
      );
    }

    // SAFETY: `read` refuses what is no value of the parameter's kind.
    return read(`${where}: ${name}`, { kinds: [kind], words: [] }, argument as Single);
  });

  // A call of a custom function among the arguments is computed by fewer engines than one alone.
  const nested = each.some((argument) => argument.tree.some((piece) => isCall(piece)));

  if (nested) heldTo(where, "@function|argument|a call");

  // A browser puts the result in place of the call as the value it computed: `z-index:--f(.4)`
  // is `z-index:.4`, which it drops. In `calc()` the result is rounded and held to the key's
  // range, as any calculation is: `z-index:calc(--f(.4))` is 0 in Chromium and WebKit, and
  // `font-weight:calc(--f(2000))` is 1000. A color is no calculation.
  const math = held.returns !== "color";

  const made = compose(
    held.returns,
    [
      ...held.tree,
      "(",
      // A call given as an argument is computed as its parameter's kind: no `calc()` around it.
      ...each.flatMap((argument, index) => [
        ...(index === 0 ? [] : [","]),
        ...(isCall(argument.tree[0] ?? "") ? argument.tree : wholeOf(argument)),
      ]),
      ")",
    ],
    {
      math,
      reads: each.flatMap((argument) => argument.reads),
      // The result is held to the key the call is set on, as one value of it is.
      choices: [held.result],
      // What its arguments, the defaults it leaves and its result are to page zoom together, as
      // `ZoomOfCall` reads them.
      zoom:
        held.returns === "length" || held.returns === "percentage"
          ? [
              ...each.flatMap((argument) => zoomOf(argument)),
              ...held.parameters
                .slice(last + 1)
                .flatMap(({ kind, otherwise }) =>
                  otherwise === undefined ? [] : zoomOf({ kind, tree: [otherwise] }),
                ),
              ...held.zoom,
            ]
          : undefined,
      // And to the engines that read a call, and a call given as an argument, in that key: a
      // key Chromium alone reads takes no call of a call, which WebKit alone computes.
      held: [
        ...(held.returns === "color" ? [] : [calcOf[held.returns]]),
        "@function|result|1px",
        ...(nested ? ["@function|argument|a call"] : []),
      ],
      // A length parameter takes a percentage: a key whose lengths are none refuses the call.
      percent:
        held.percent ||
        each.some(
          (argument) =>
            argument.percent === true ||
            argument.tree.some((piece) => Predicate.isString(piece) && piece.endsWith("%")),
        ) ||
        held.parameters.some(
          ({ name, otherwise }) => given[name] === undefined && otherwise?.endsWith("%") === true,
        ),
    },
  );

  // SAFETY: Value is opaque: the key that takes it reads it back by the brand `compose` set.
  return made as typeof made &
    Value<K, R | ReadsOf<A[keyof A]> | PercentOf<A[keyof A] | DefaultsUsed<P, A>>> &
    Choices<V>;
};
