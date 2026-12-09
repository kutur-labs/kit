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

import type { In, ReadsOf, Value } from "./Css.ts";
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
} from "./internal/value.ts";

const TypeId: unique symbol = Symbol.for("@kutur-kit/strict-css/CustomFunction");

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
 * The parameters of a function, by name, each with its kind.
 *
 * @since 0.1.0
 * @category models
 */
export interface Parameters {
  readonly [name: string]: Typed;
}

/**
 * A custom function: its parameters, the kind it returns and what its result reads.
 *
 * @since 0.1.0
 * @category models
 */
export interface CustomFunction<
  in out P extends Parameters,
  out K extends Typed,
  out R extends string = never,
> {
  readonly [TypeId]: { readonly parameters: P; readonly returns: K; readonly reads: R };
}

/**
 * The parameters as the result reads them: each a value of its kind.
 *
 * @since 0.1.0
 * @category models
 */
export type Read<P extends Parameters> = { readonly [N in keyof P]: Value<P[N], never> };

/**
 * The arguments of a call, by the name of each parameter: a value of its kind.
 *
 * @since 0.1.0
 * @category models
 */
export type Arguments<P extends Parameters> = { readonly [N in keyof P]: In[P[N]] };

type Unknown<A, P> = {
  readonly [N in keyof A]: N extends keyof P ? unknown : Wrong<`"${N & string}" is no parameter`>;
};

// What a function is held as, by the value `make` gave: the tree that names it, its parameters
// in their order and the kind it returns. Shared by every copy of the package in the realm.
interface Held {
  readonly tree: Tree;
  readonly parameters: ReadonlyArray<readonly [name: string, kind: Typed]>;
  readonly returns: Typed;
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
  parameters: P,
  returns: K,
  result: (parameters: Read<P>) => V,
): CustomFunction<P, K, ReadsOf<V>> => {
  const where = "CustomFunction.make";

  const typed = Object.entries(optionsOf(where, parameters)).map(
    ([name, kind]) => [name, typedOf(`${where}: ${name}`, kind)] as const,
  );

  const kind = typedOf(`${where}: returns`, returns);

  heldTo(where, "@function|result|1px");
  heldTo(where, `@function|returns|${registrable[kind].syntax}`);

  for (const [, each] of typed) heldTo(where, `@function|parameter|${registrable[each].syntax}`);

  // SAFETY: a value of each parameter's kind, by its name: what `Read<P>` says.
  const values = Object.fromEntries(
    typed.map(([name, each], index) => [name, parameterOf(each, index)]),
  ) as Read<P>;

  const written = read(`${where}: result`, { kinds: [kind], words: [] }, result(values));

  if (written.reads.length > 0) {
    refuse(
      `${where}: result`,
      `a value that reads ${written.reads.join(", ")}`,
      "It reads no fact of a part: give the fact as an argument.",
    );
  }

  const signature = `(${typed.map(([, each], index) => `--${index} ${registrable[each].syntax}`).join(",")}) returns ${registrable[kind].syntax}`;

  const made = named("function", kind, [
    {
      prelude: signature,
      declarations: [{ property: "result", value: wholeOf(written) }],
      nested: [],
    },
  ]);

  // SAFETY: CustomFunction is opaque: `call` reads what it holds from `functions`.
  const fn = Object.freeze({}) as CustomFunction<P, K, ReadsOf<V>>;

  functions.set(fn, {
    tree: isComposed(made) ? made.tree : [],
    parameters: typed,
    returns: kind,
  });

  return fn;
};

/**
 * A call of a custom function with an argument for each parameter: a value of the kind it
 * returns, `--gutter(.5rem,3)`.
 *
 * It throws `InvalidValue` for what the types refuse: no function `make` made, a parameter with
 * no argument, an argument of another kind, a name that is no parameter.
 *
 * @since 0.1.0
 * @category constructors
 */
export const call = <
  P extends Parameters,
  K extends Typed,
  R extends string,
  const A extends Arguments<P>,
>(
  fn: CustomFunction<P, K, R>,
  args: A & Unknown<A, P>,
): Value<K, R | ReadsOf<A[keyof A]>> => {
  const where = "CustomFunction.call";
  const held = Predicate.isObject(fn) ? functions.get(fn) : undefined;

  if (held === undefined) {
    return refuse(where, shown(fn), "It calls a function CustomFunction.make made.");
  }

  const given = optionsOf(where, args);

  for (const name of Object.keys(given)) {
    if (!held.parameters.some(([parameter]) => parameter === name)) {
      refuse(
        where,
        `the argument ${JSON.stringify(name)}`,
        `It takes ${held.parameters.map(([parameter]) => parameter).join(", ") || "no argument"}.`,
      );
    }
  }

  const each = held.parameters.map(([name, kind]) => {
    const argument = given[name];

    if (argument === undefined) {
      return refuse(
        where,
        `no argument ${JSON.stringify(name)}`,
        "It takes one of each parameter.",
      );
    }

    // SAFETY: `read` refuses what is no value of the parameter's kind.
    return read(`${where}: ${name}`, { kinds: [kind], words: [] }, argument as Single);
  });

  const made = compose(
    held.returns,
    [
      ...held.tree,
      "(",
      ...each.flatMap((argument, index) => [...(index === 0 ? [] : [","]), ...wholeOf(argument)]),
      ")",
    ],
    { reads: each.flatMap((argument) => argument.reads) },
  );

  // SAFETY: Value is opaque: the key that takes it reads it back by the brand `compose` set.
  return made as typeof made & Value<K, R | ReadsOf<A[keyof A]>>;
};
