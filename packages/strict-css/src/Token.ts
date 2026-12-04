/**
 * Tokens: custom properties with a kind. A group of them with defaults, a theme that gives some
 * of a group other values on an element and what it holds, and the properties a view sets with a
 * number.
 *
 * ```ts
 * export const palette = Token.vars("palette", {
 *   bg: [Css.lightDark("#ffffff", "#0a0a0a"), Cond.forcedColors(Css.system("Canvas"))],
 *   accent: Css.lightDark("#0068d6", "#52a8ff"),
 * })
 *
 * export const brand = Token.theme(palette, { accent: "#7c3aed" })
 * ```
 *
 * A style module imports this module. A token exists while styles are built: a view imports
 * looks, themes and dynamic properties, never a token.
 *
 * @since 0.1.0
 */

import type { Cascade, When } from "./Cond.ts";
import type { In, Kind, KindOf, Value } from "./Css.ts";
import type { Where } from "./internal/cond.ts";
import type { FactsOf, Look } from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { atom, cascade, tokens, type Entry } from "./internal/atom.ts";
import { InvalidValue, SelfReference, shown } from "./internal/errors.ts";
import { customKey, customName, dynamicName, groupKey } from "./internal/names.ts";
import { putDynamic, putGroup, putVariable } from "./internal/registry.ts";
import {
  compose,
  finite,
  isComposed,
  kindOf,
  kindOfWritten,
  readsVariable,
  Ref,
  refers,
  type Composed,
} from "./internal/value.ts";

/** A custom property of a token group, read as `var(--x)`. */
export interface Var<out K extends Kind, out G extends string> extends Value<K> {
  readonly "~Group": G;
}

/** A custom property a view sets inline with `Style.set`. */
export interface Dynamic<out N extends string, out K extends Kind = Kind> extends Value<K> {
  readonly "~Dynamic": N;
  /**
   * The custom property and its unit, `--name|unit`: what `Style.set` writes. A compiled module
   * holds a dynamic property as this member alone.
   */
  readonly "~set": string;
}

// What a default is written as: the text forms that have a kind of their own, or a composed
// value that reads no fact of a part.
type Written =
  | Exclude<In["color" | "length" | "number" | "time" | "angle"], Value<Kind, string>>
  | Value<Kind>;

/** A default: a value, or a value and then its values under conditions of the page. */
type Default = Written | readonly [Written, ...ReadonlyArray<When<Written, never, true>>];

type RestOf<D> = D extends readonly [infer R, ...ReadonlyArray<unknown>] ? R : D;

// A default's steps are of the kind of its value at rest.
type CheckedDefaults<D> = {
  readonly [N in keyof D]: D[N] extends readonly [infer R, ...ReadonlyArray<unknown>]
    ? readonly [R, ...ReadonlyArray<When<In[KindOf<R>], never, true>>]
    : D[N];
};

/** A token group: each name's custom property, of the kind of its default. */
export type Vars<G extends string, D> = { readonly [N in keyof D]: Var<KindOf<RestOf<D[N]>>, G> };

type GroupOf<V> = V[keyof V] extends Var<Kind, infer G> ? G : never;

type ThemeValues<V> = {
  readonly [N in keyof V]?: V[N] extends Var<infer K, string> ? Cascade<In[K]> : never;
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

const idKey = "~strict-css/var";

interface Identified {
  readonly [idKey]: string;
}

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

const isIdentified = <V extends Var<Kind, string> | undefined>(
  value: V,
): value is V & Composed & Identified => isComposed(value) && Predicate.hasProperty(value, idKey);

const isStepped = (written: Default): written is Extract<Default, ReadonlyArray<unknown>> =>
  Array.isArray(written);

const pageOnly = (under: Where): string | undefined =>
  under.page
    ? undefined
    : "A token's default takes conditions of the page (Cond.reducedMotion, Cond.minWidth, Cond.supports): an element's state has no meaning at the root.";

/**
 * A group of custom properties with their defaults. The kind of each comes from its default.
 *
 * A default may have steps under conditions of the page (`Cond.reducedMotion`, `Cond.minWidth`,
 * `Cond.supports`) and no other. A default that reads no other token is declared once at the
 * root. One that reads another token is a fallback where it is read, so a subtree's theme of
 * that token reaches it; it takes no steps.
 *
 * @since 0.1.0
 */
export const vars = <const G extends string, const D extends Readonly<Record<string, Default>>>(
  group: G,
  defaults: D & CheckedDefaults<D>,
): Vars<G, D> => {
  const groupName = named("Token.vars", group);

  putGroup(groupKey(groupName), groupName);

  const made = Object.fromEntries(
    Object.entries<Default>(defaults).map(([name, written]) => {
      const id = `${groupName}.${named(`Token.vars(${groupName})`, name)}`;
      const where = `Token.vars: ${id}`;
      const kind = kindOfWritten(where, isStepped(written) ? written[0] : written);

      const { steps, reads } = cascade(
        where,
        { kinds: [kind], words: [], frames: false },
        written,
        pageOnly,
      );

      const follows = steps.some((step) => refers(step.value));

      if (reads.length > 0) {
        throw new InvalidValue({
          where,
          value: `a value that reads ${reads.join(", ")}`,
          takes: "A token's default reads no fact of a part.",
        });
      }

      if (follows && steps.length > 1) {
        throw new InvalidValue({
          where,
          value: "steps",
          takes:
            "A default that reads a token is a fallback where the token is read, so it takes no steps. Give the token it reads the steps.",
        });
      }

      const defaulted = steps.map((step) => ({ at: step.at, value: step.value }));

      putVariable(
        {
          id,
          kind,
          steps: defaulted,
          rooted: !follows,
          encoding: JSON.stringify([kind, defaulted]),
        },
        customName(id),
      );

      return [name, Object.freeze({ ...compose(kind, [Ref.Var({ id })]), [idKey]: id })];
    }),
  );

  const frozen = Object.freeze(made);

  // SAFETY: a token is opaque. Its type holds its kind and its group; `read` and `theme` take
  // the data back by the keys set above.
  return frozen as typeof frozen & Vars<G, D>;
};

/**
 * Other values for some of a group, on an element and what it holds. The result is a look, keyed
 * `--group` in a contract. It goes on any element, or on `<html>` with `Style.root`.
 *
 * @since 0.1.0
 */
export const theme = <
  V extends Readonly<Record<string, Var<Kind, string>>>,
  const T extends ThemeValues<V>,
>(
  group: V,
  values: T & {
    readonly [N in keyof T]: N extends keyof V
      ? T[N]
      : `strict-css: the group has no "${N & string}"`;
  },
): Look<`--${GroupOf<V>}`, FactsOf<T>> => {
  const classes: Array<string> = [];
  const reads = new Set<string>();

  for (const [name, written] of Object.entries<Entry | undefined>(values)) {
    const token = Object.hasOwn(group, name) ? group[name] : undefined;

    if (written === undefined) continue;

    if (!isIdentified(token)) {
      throw new InvalidValue({
        where: "Token.theme",
        value: shown(name),
        takes: `The group has ${Object.keys(group).join(", ")}.`,
      });
    }

    const id = token[idKey];

    const read = cascade(
      `Token.theme: ${id}`,
      { kinds: [kindOf(token)], words: [], frames: false },
      written,
    );

    if (read.steps.some((step) => readsVariable(step.value, id))) {
      throw new SelfReference({ token: id });
    }

    for (const fact of read.reads) reads.add(fact);

    const [groupName = "", tokenName = ""] = id.split(".");

    classes.push(
      atom(customKey(groupName, tokenName), {
        rank: "own",
        property: [Ref.Var({ id })],
        pseudo: "",
        steps: read.steps,
      }),
    );
  }

  const text = tokens(classes, reads);

  // SAFETY: a look is opaque. At runtime it is its tokens, which only `Style` reads.
  return text as typeof text & Look<`--${GroupOf<V>}`, FactsOf<T>>;
};

/**
 * A custom property a view sets inline with `Style.set`: a number, written with this unit. It is
 * registered with `@property`, so a value that is no number of the unit falls back to `initial`.
 *
 * ```ts
 * export const progress = Token.dynamic("progress", "%", 0)
 * export const bar = Look.make({ inlineSize: progress })
 *
 * h.div.pipe(Style.on(bar, Style.set(progress, 40)))
 * ```
 *
 * @since 0.1.0
 */
export const dynamic = <const N extends string, U extends keyof Units>(
  name: N,
  unit: U,
  initial: number,
): Dynamic<N, Units[U]> => {
  const property = named("Token.dynamic", name);

  if (!Object.hasOwn(units, unit)) {
    throw new InvalidValue({
      where: `Token.dynamic(${property})`,
      value: shown(unit),
      takes: `A unit is one of ${Object.keys(units)
        .map((known) => JSON.stringify(known))
        .join(", ")}.`,
    });
  }

  const { kind, syntax, suffix } = units[unit];
  const custom = dynamicName(property);
  const start = `${finite(`Token.dynamic(${property})`, initial)}${suffix}`;
  const scaled = unit === "rem";
  const ref = Ref.Dynamic({ name: property });

  putDynamic(
    { name: property, syntax, initial: start, encoding: JSON.stringify([property, unit, start]) },
    custom,
  );

  // The value a look reads, and beside it what `Style.set` and a compiled module hold of it:
  // the custom property and the unit.
  const made = Object.freeze({
    ...compose(kind, scaled ? [ref, "*1rem"] : [ref], { math: scaled }),
    "~set": `${custom}|${suffix}`,
  });

  // SAFETY: a dynamic property is opaque. Its type holds its name and kind; `read` takes the
  // data back by the brand `compose` set.
  return made as typeof made & Dynamic<N, Units[U]>;
};
