/**
 * Tokens: custom properties in groups, their defaults, and a subtree's theme.
 *
 * A token's type holds its group and its name, so two tokens are two types: a recipe's
 * `Recipe.Drawn` says which token a key draws, and a property whose branches give two tokens
 * is known to give two values.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type * as Cond from "./Cond.ts";
import type { In, Kind, KindOf, Value } from "./Css.ts";
import type { IsUnion, Wrong } from "./internal/wrong.ts";
import type { Branches, CheckedValue, Leaves, Look } from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { fieldOf, type Entry } from "./internal/branches.ts";
import { isPage, whereOf } from "./internal/cond.ts";
import { setKey } from "./internal/dynamic.ts";
import { InvalidValue, SelfReference, shown } from "./internal/errors.ts";
import { fromSlots, lookOf, type Slot } from "./internal/look.ts";
import { customKey, customName, dynamicName, groupKey } from "./internal/names.ts";
import { putDynamic, putGroup, putVariable } from "./internal/registry.ts";
import {
  compose,
  finite,
  isComposed,
  kindOf,
  kindOfWritten,
  read,
  readsVariable,
  Ref,
  refers,
  wholeOf,
  type Composed,
} from "./internal/value.ts";

/**
 * @since 0.1.0
 * @category type ids
 */
const TypeId = "~strict-css/Token";

/**
 * @since 0.1.0
 * @category type ids
 */
const AssignedTypeId = "~strict-css/Token/Assigned";

/**
 * A token: a value of its kind, read as `var(--group-name)`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Var<
  out K extends Kind,
  out G extends string,
  out N extends string,
> extends Value<K> {
  readonly "~token": `--${G}.${N}`;
}

/**
 * A group of tokens. It is the record of its tokens, and a value a contract names.
 *
 * @since 0.1.0
 * @category models
 */
export type Group<G extends string, D> = {
  readonly [N in keyof D & string]: Var<KindOf<Leaves<D[N]>>, G, N>;
} & { readonly [TypeId]: G };

/**
 * @since 0.1.0
 * @category models
 */
export declare namespace Group {
  /** Any group. */
  export type Any = { readonly [TypeId]: string };
  /** The name of a group. Distributive: a union of groups is the union of their names. */
  export type Name<V> = V extends { readonly [TypeId]: infer G extends string } ? G : never;
}

/**
 * @since 0.1.0
 * @category guards
 */
export const isGroup = (u: unknown): u is Group.Any => Predicate.hasProperty(u, TypeId);

/**
 * A token's value in a subtree: a field of the look `Token.theme` makes.
 *
 * @since 0.1.0
 * @category models
 */
export interface Assigned<out G extends string, out V> {
  readonly [AssignedTypeId]: { readonly group: G; readonly value: V };
}

/**
 * A number the page computes, written to an element's inline style.
 *
 * @since 0.1.0
 * @category models
 */
export interface Dynamic<out N extends string, out K extends Kind = Kind> extends Value<K> {
  readonly "~dynamic": N;
}

type Literal<N, What extends string> = string extends N
  ? Wrong<`${What} is a literal: this one was widened to string`>
  : unknown;

type Written =
  | Exclude<In["color" | "length" | "number" | "time" | "angle"], Value<Kind, string>>
  | Value<Kind>;

type Named<V> = V extends string | number | Value<Kind, string>
  ? never
  : Exclude<keyof V, "rest"> | { readonly [C in keyof V]: Named<V[C]> }[keyof V];

// A default is a value, or a value by the page's conditions with a value where none holds.
type CheckedDefault<N extends string, V> =
  IsUnion<KindOf<Leaves<V>>> extends true
    ? Wrong<`the values of "${N}" are of more than one kind`>
    : V extends string | number | Value<Kind, string>
      ? V
      : "rest" extends keyof V
        ? Cond.Page<Named<V>> extends true
          ? CheckedValue<N, false, V>
          : Wrong<`"${N}": a default takes conditions of the page (media, @supports), not of an element`>
        : Wrong<`"${N}": a default has a value where no condition holds: add rest`>;

/**
 * Makes a group of tokens from their defaults. The kind of each is its default's.
 *
 * ```ts
 * export const palette = Token.vars("palette", {
 *   bg: { rest: Css.lightDark("#fff", "#0a0a0a"), [Cond.forcedColors]: Css.system("Canvas") },
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const vars = <
  const G extends string,
  const D extends Readonly<Record<string, Written | Branches<Written>>>,
>(
  group: G & Literal<G, "a group's name">,
  defaults: D &
    (string extends keyof D
      ? Wrong<"a group's tokens are literals: these were widened to string">
      : { readonly [N in keyof D]: CheckedDefault<N & string, D[N]> }),
): Group<G, D> => {
  const groupName = named("Token.vars", group);

  putGroup(groupKey(groupName), groupName);

  const made = Object.fromEntries(
    // SAFETY: `CheckedDefault` holds each default to more than `Entry` says; `fieldOf` reads it
    // again when the style module runs.
    Object.entries<Entry>(defaults as never).map(([name, written]) => {
      const id = `${groupName}.${named(`Token.vars(${groupName})`, name)}`;
      const where = `Token.vars: ${id}`;
      const kinds = new Set<Kind>();

      const field = fieldOf(
        where,
        written,
        (input, reads) => {
          const kind = kindOfWritten(where, input);
          const value = read(where, { kinds: [kind], words: [] }, input);

          kinds.add(kind);

          for (const fact of value.reads) reads.add(fact);

          return wholeOf(value);
        },
        (lits) =>
          isPage(lits)
            ? undefined
            : "A token's default takes conditions of the page (Cond.reducedMotion, Cond.minWidth, Cond.supports): an element's state has no meaning at the root.",
      );

      const [kind, ...others] = kinds;
      const [rest] = field.branches;
      const follows = field.branches.some((branch) => refers(branch.value));

      if (kind === undefined || others.length > 0) {
        throw new InvalidValue({
          where,
          value: `values of the kinds ${[...kinds].join(", ")}`,
          takes: "The values of a token are of one kind.",
        });
      }

      if (field.reads.length > 0) {
        throw new InvalidValue({
          where,
          value: `a value that reads ${field.reads.join(", ")}`,
          takes: "A token's default reads no fact of a part.",
        });
      }

      if (rest === undefined || rest.lits.length > 0) {
        throw new InvalidValue({
          where,
          value: "branches with no rest",
          takes: "A default has a value where no condition holds: add rest.",
        });
      }

      if (follows && field.branches.length > 1) {
        throw new InvalidValue({
          where,
          value: "branches",
          takes:
            "A default that reads a token is a fallback where the token is read, so it takes no branches. Give the token it reads the branches.",
        });
      }

      const steps = field.branches.map((branch) => ({
        at: whereOf(branch.lits).at.map((rule) => rule.filter(Predicate.isString).join("")),
        value: branch.value,
      }));

      putVariable(
        { id, kind, steps, rooted: !follows, encoding: JSON.stringify([kind, steps]) },
        customName(id),
      );

      return [name, Object.freeze({ ...compose(kind, [Ref.Var({ id })]), [idKey]: id })];
    }),
  );

  // SAFETY: a token is opaque. Its type holds its kind, group and name; `read` and `theme` take
  // the data back by the keys set above.
  return Object.freeze({ ...made, [TypeId]: groupName }) as never;
};

const idKey = "~strict-css/var";

const isToken = (
  token: string | Value<Kind> | undefined,
): token is Var<Kind, string, string> & Composed =>
  !Predicate.isString(token) && isComposed(token) && Predicate.hasProperty(token, idKey);

const named = (where: string, name: string): string => {
  if (!Predicate.isString(name) || !/^[a-z][\dA-Za-z]*$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "A name is letters and digits, a lowercase letter first.",
    });
  }

  return name;
};

type ThemeValues<V> = {
  readonly [N in Exclude<keyof V, typeof TypeId>]?: V[N] extends Var<infer K, string, string>
    ? In[K] | Branches<In[K]>
    : never;
};

type CheckedTheme<V, T> =
  IsUnion<T> extends true
    ? Wrong<"these values are one of several records: a theme is one record">
    : IsUnion<V> extends true
      ? Wrong<"this group is one of several: a theme is of one group">
      : {
          readonly [N in keyof T]-?: {} extends Pick<T, N>
            ? Wrong<`"${N & string}" is optional: a theme sets a token or does not`>
            : N extends Exclude<keyof V, typeof TypeId>
              ? CheckedValue<N & string, false, T[N]>
              : Wrong<`"${N & string}" is not a token of this group`>;
        };

/**
 * A group's values in a subtree, as a look: one field a token, `--group.name`.
 *
 * ```ts
 * Token.theme(tone, { base: palette.accent, on: palette.onAccent })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const theme = <V extends Group.Any, const T extends ThemeValues<V>>(
  group: V,
  values: T & CheckedTheme<V, T>,
): Look<{
  readonly [N in keyof T & string as `--${Group.Name<V>}.${N}`]: Assigned<Group.Name<V>, T[N]>;
}> => {
  // What a cast gives in place of a group has no name.
  if (!Predicate.isString(group[TypeId])) {
    throw new InvalidValue({
      where: "Token.theme",
      value: shown(group),
      takes: "It takes a group made by Token.vars.",
    });
  }

  const groupName = group[TypeId];
  const tokens: Readonly<Record<string, Group.Any[typeof TypeId] | Value<Kind>>> = group;

  // SAFETY: `CheckedTheme` holds each value to more than `Entry` says; `fieldOf` reads it again
  // when the style module runs.
  const slots = Object.entries<Entry>(values as never).map(([name, written]): Slot => {
    const token = Object.hasOwn(tokens, name) ? tokens[name] : undefined;
    const id = `${groupName}.${name}`;
    const where = `Token.theme: ${id}`;

    if (!isToken(token)) {
      throw new InvalidValue({
        where: "Token.theme",
        value: shown(name),
        takes: `The group has ${Object.keys(group)
          .filter((key) => key !== TypeId)
          .join(", ")}.`,
      });
    }

    const spec = { kinds: [kindOf(token)], words: [] };

    const field = fieldOf(where, written, (input, reads) => {
      const value = read(where, spec, input);

      for (const fact of value.reads) reads.add(fact);

      return wholeOf(value);
    });

    if (field.branches.some((branch) => readsVariable(branch.value, id))) {
      throw new SelfReference({ token: id });
    }

    return {
      id: `--${id}`,
      holds: [`--${groupName}`],
      key: customKey(groupName, name),
      property: [Ref.Var({ id })],
      pseudo: "",
      field,
    };
  });

  return lookOf(fromSlots(slots));
};

const units = {
  "": { kind: "number", syntax: "<number>", suffix: "" },
  "%": { kind: "length", syntax: "<percentage>", suffix: "%" },
  px: { kind: "length", syntax: "<length>", suffix: "px" },
  // An initial value takes no rem, so the property is a number and the value reads it times 1rem.
  rem: { kind: "length", syntax: "<number>", suffix: "" },
  ms: { kind: "time", syntax: "<time>", suffix: "ms" },
  deg: { kind: "angle", syntax: "<angle>", suffix: "deg" },
} as const satisfies Readonly<Record<string, { kind: Kind; syntax: string; suffix: string }>>;

type Units = { readonly [U in keyof typeof units]: (typeof units)[U]["kind"] };

/**
 * Makes a dynamic property. A recipe lists it under `dynamic`, and the view gives its number.
 *
 * @since 0.1.0
 * @category constructors
 */
export const dynamic = <const N extends string, const U extends keyof Units>(
  name: N & Literal<N, "a dynamic property's name">,
  options: { readonly unit: U; readonly initial: number },
): Dynamic<N, Units[U]> => {
  const property = named("Token.dynamic", name);

  if (!Object.hasOwn(units, options.unit)) {
    throw new InvalidValue({
      where: `Token.dynamic(${property})`,
      value: shown(options.unit),
      takes: `A unit is one of ${Object.keys(units)
        .map((known) => JSON.stringify(known))
        .join(", ")}.`,
    });
  }

  const { kind, syntax, suffix } = units[options.unit];
  const custom = dynamicName(property);
  const start = `${finite(`Token.dynamic(${property})`, options.initial)}${suffix}`;
  const scaled = options.unit === "rem";
  const ref = Ref.Dynamic({ name: property });

  putDynamic(
    {
      name: property,
      syntax,
      initial: start,
      encoding: JSON.stringify([property, options.unit, start]),
    },
    custom,
  );

  // The value a look reads, and beside it what a recipe holds of it: its name, the custom
  // property and the unit.
  // SAFETY: a dynamic property is opaque. Its type holds its name and kind; `read` takes the
  // data back by the brand `compose` set.
  return Object.freeze({
    ...compose(kind, scaled ? [ref, "*1rem"] : [ref], { math: scaled }),
    [setKey]: [property, custom, suffix],
  }) as never;
};
