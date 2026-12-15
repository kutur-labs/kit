/**
 * Tokens: custom properties in groups, their defaults, and a theme of a group.
 *
 * `Token.vars` makes a group that is inherited, so its theme is a subtree's. `Token.local` makes
 * one that is not: its theme is one element's.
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
import type {
  In,
  Kind,
  KindOf,
  PercentRead,
  TintRead,
  ZoomRead,
  ReadsOf,
  ForcedSystemColor,
  System,
  ThemeRead,
  TokenRead,
  Value,
} from "./Css.ts";
import type { Alike, Untold } from "./internal/identity.ts";
import type { IsUnion, Name, Wrong } from "./internal/wrong.ts";
import type {
  Branches,
  ByPointer,
  CheckedValue,
  Leaves,
  Look,
  TokenZoom,
  UnzoomedField,
} from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { answered, calmThemed, forcedHeld, pointerThemed, unzoomed } from "./internal/access.ts";
import { fieldOf, type Entry } from "./internal/branches.ts";
import { isPage, whereOf } from "./internal/cond.ts";
import { given, setKey } from "./internal/dynamic.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { shownToken } from "./internal/group-id.ts";
import { fromSlots, lookOf, placed, uncircular, type Slot } from "./internal/look.ts";
import { running } from "./internal/makers.ts";
import { customKey, customName, dynamicName, groupId, groupKey } from "./internal/names.ts";
import { registrable, syntaxOf } from "./internal/registered.ts";
import { putCustomKey, putDynamic, putGroup, putVariable } from "./internal/registry.ts";
import {
  groundMade,
  groupsApart,
  putGroupDefinition,
  SurfaceTypeId,
} from "./internal/statement.ts";
import { unvisitable, visits } from "./internal/table.ts";
import {
  compose,
  finite,
  isComposed,
  isUnzoomed,
  kindOf,
  kindOfWritten,
  read,
  Ref,
  refers,
  tokenZoom,
  wholeOf,
  zoomOf,
  type Composed,
  type Zoom,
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
 * @since 0.1.0
 * @category type ids
 */
const FixedTypeId = "~strict-css/Token/Fixed";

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
  // What reading the token reads, as a value's `R` says it: the token's group where an element
  // around can set it, which is a group made by `Token.vars`, the token by its name, and what its
  // default reads. The default is what a token of `Token.vars` reads when its default reads none.
  out R extends string = `~token:${G}` | ThemeRead<`${G}.${N}`>,
  // What the token's default answers for the user: `"forced"` where its value under forced
  // colors is the user's own (`Answers`). `string` is a token whose default is not known here.
  out A extends string = string,
  // The group's `Group.Identity`: what tells two groups of one label apart in the types where a
  // token meets another (a theme that reads a token of another group, a contract that lists a
  // group of its label). `unknown` is a token of some group of the label: a theme of the group
  // reads it as one that may be its own.
  out I = unknown,
> extends Value<K, R> {
  readonly "~token": `--${G}.${N}`;
  readonly "~Answers": A;
  readonly "~group": I;
}

// What tells a token group from another of its label in the types (`Group.Identity`): what made
// it, its tokens and the types of their defaults, a token a default reads by its key and its own
// group's identity. The build's id holds the defaults as written, so two groups whose defaults
// are of one type and differ in value where the type holds no value (two calculations of
// different lengths) are one group here and two in the build: `Untold` names them.
type IdentityOf<D, M extends Made> = {
  readonly [N in keyof D | "~made"]: N extends keyof D ? Spelling<D[N]> : M;
};

// A default as `IdentityOf` holds it: a token it reads by its key and its group's identity.
type Spelling<V> = V extends { readonly "~token": infer T; readonly "~group": infer J }
  ? readonly [T, J]
  : V;

// What made a group, as the build's id holds it.
type Made = "Token.vars" | "Token.local" | "Token.consts" | "Token.registered" | "Surface.ground";

/**
 * What a token's default answers for the user, as `Var`'s last parameter holds it: `"forced"`
 * where its branch `[Cond.forcedColors]` is a system color, `currentColor` or a token that
 * answers forced colors, or where the default is one. A key of a color under forced
 * colors takes such a token, as it takes a system color.
 *
 * @since 0.1.0
 * @category models
 */
export type Answers<D> =
  D extends Var<Kind, string, string, string, infer A>
    ? string extends A
      ? never
      : A
    : | (Forced<D> extends true
          ? "forced"
          : D extends { readonly "@forced-colors": infer F }
            ? Forced<F> extends true
              ? "forced"
              : never
            : // A default whose every branch but `rest` excludes forced colors is its `rest`
              // there.
              D extends { readonly rest: infer R }
              ? [Exclude<keyof D, "rest">] extends ["!@forced-colors"]
                ? Forced<R> extends true
                  ? "forced"
                  : never
                : never
              : never)
      | (D extends { readonly "~Calm": true } ? "calm" : never)
      | (D extends { readonly "~Size": string } ? "sized" : never);

/**
 * Whether a value is the user's own under forced colors: a system color, `currentColor`, or a
 * token whose default answers forced colors.
 *
 * @since 0.1.0
 * @category models
 */
export type Forced<V> = V extends
  | System<ForcedSystemColor>
  | "currentColor"
  | { readonly "~ForcedAs": string }
  ? true
  : V extends Var<Kind, string, string, string, infer A>
    ? string extends A
      ? false
      : "forced" extends A
        ? true
        : false
    : false;

/**
 * A group of tokens. It is the record of its tokens, and a value a contract names.
 *
 * @since 0.1.0
 * @category models
 */
export type Group<G extends string, D, M extends Made = "Token.vars"> = {
  readonly [N in keyof D & string]: Var<
    KindOf<Leaves<D[N]>>,
    G,
    N,
    | `~token:${G}`
    | ThemeRead<`${G}.${N}`>
    | ReadsOf<Leaves<D[N]>>
    | PercentOf<Leaves<D[N]>>
    | TokenZoom<Leaves<D[N]>>,
    Answers<D[N]>,
    IdentityOf<D, M>
  >;
} & { readonly [TypeId]: G };

/**
 * `PercentRead` where a token's default is a length that may be a percentage: `"5%"`, or a
 * calculation of one. A key whose lengths are none refuses the token, as it refuses `"5%"`.
 *
 * @since 0.1.0
 * @category models
 */
export type PercentOf<V> = V extends `${string}%`
  ? PercentRead
  : V extends Value<Kind, infer R>
    ? Extract<R, PercentRead>
    : never;

/**
 * @since 0.1.0
 * @category models
 */
export declare namespace Group {
  /** Any group. */
  export type Any = { readonly [TypeId]: string };
  /** The name of a group. Distributive: a union of groups is the union of their names. */
  export type Name<V> = V extends { readonly [TypeId]: infer G extends string } ? G : never;
  /**
   * What tells a group from another of its label in the types: what made it, its tokens and the
   * types of their defaults, a token a default reads by its key and its own group's identity. A
   * token carries it (`Var`'s last parameter), and so does a theme's value (`Assigned`). Two
   * groups whose defaults differ only where their types hold no value (two calls of `Css.mix` of
   * other shares) have one identity, and are two groups to the build.
   */
  export type Identity<V> = GroupIdentity<V>;
}

/**
 * A group no theme sets: what `Token.consts` makes. Its tokens are what their defaults say on
 * every element of the page.
 *
 * @since 0.1.0
 * @category models
 */
export type Constants<G extends string, D> = {
  readonly [N in keyof D & string]: Var<
    KindOf<Leaves<D[N]>>,
    G,
    N,
    ReadsOf<Leaves<D[N]>> | PercentOf<Leaves<D[N]>> | TokenZoom<Leaves<D[N]>>,
    Answers<D[N]>,
    IdentityOf<D, "Token.consts">
  >;
} & { readonly [TypeId]: G } & { readonly [FixedTypeId]: true };

/**
 * A group of tokens that are an element's own: what `Token.local` makes. No element around sets
 * one, so reading the token reads what its default reads, and the token by its name, which a
 * recipe that themes it in the same look follows (`Css.ThemeRead`).
 *
 * @since 0.1.0
 * @category models
 */
export type Local<G extends string, D> = {
  readonly [N in keyof D & string]: Var<
    KindOf<Leaves<D[N]>>,
    G,
    N,
    | ThemeRead<`${G}.${N}`>
    | ReadsOf<Leaves<D[N]>>
    | PercentOf<Leaves<D[N]>>
    | TokenZoom<Leaves<D[N]>>,
    Answers<D[N]>,
    IdentityOf<D, "Token.local">
  > &
    LocalDefault<D[N]>;
} & { readonly [TypeId]: G };

/**
 * The default of a token of `Token.local`, which no rule writes: where no element sets the token
 * it has no value, and a read takes the default as its fallback. `Cond.ownToken` and `Cond.token`
 * refuse a test of it, which never holds.
 *
 * @since 0.1.0
 * @category models
 */
export interface LocalDefault<out D> {
  readonly "~LocalDefault": D;
}

/**
 * `unknown` for a group a theme can set, and a sentence for one made by `Token.consts`.
 *
 * @since 0.1.0
 * @category models
 */
export type Themable<V> = V extends { readonly [FixedTypeId]: true }
  ? Wrong<"a group made by Token.consts takes no theme: make it with Token.vars, or with Token.local for one element's own">
  : V extends { readonly [SurfaceTypeId]: string }
    ? Wrong<"a ground takes no theme: Surface.make(ground, { fill, ink }) makes a surface of it, and the build checks what lies on a surface against its fill">
    : unknown;

/**
 * `true` for a group made by `Token.consts`, which no theme sets and no contract lists.
 *
 * @since 0.1.0
 * @category models
 */
export type IsConstant<V> = V extends { readonly [FixedTypeId]: true } ? true : false;

/**
 * What `Token.vars` says of the default `V` of the token `N`: the default, or a sentence.
 *
 * @since 0.1.0
 * @category models
 */
export type Default<N extends string, V> = CheckedDefault<N, V>;

/**
 * What `Token.theme` says of its values: each as the token takes it, or a sentence.
 *
 * @since 0.1.0
 * @category models
 */
export type Theme<V, T> = CheckedTheme<V, T>;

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
export interface Assigned<out G extends string, out V, out I = unknown> {
  // `identity`: the group's `Identity`, which tells two themes of one key of two groups of one
  // label apart where two looks meet (`Look.merge`).
  readonly [AssignedTypeId]: { readonly group: G; readonly value: V; readonly identity: I };
}

/**
 * A number the page computes, written to an element's inline style.
 *
 * It is read as a fact of a part is, `~dynamic:name`: the element must have it, and the recipe
 * that lists it under `dynamic` is what gives it. So a look that reads one is drawn by such a
 * recipe alone, as a look that reads a part's state is drawn by a recipe of that part.
 *
 * @since 0.1.0
 * @category models
 */
export interface Dynamic<out N extends string, out K extends Kind = Kind> extends Value<
  K,
  `~dynamic:${N}`
> {
  readonly "~dynamic": N;
}

// One literal: not `string`, and not a pattern such as `a${string}`, which is an index signature
// as a record's key just as `string` is.
type Literal<N, What extends string> =
  {} extends Record<N & string, 1>
    ? Wrong<`${What} is a literal: this one was widened to string`>
    : unknown;

// A literal, spelt as the build takes it: the name is part of a custom property's.
type Spelt<N extends string, What extends string> =
  Literal<N, What> extends Wrong<infer S> ? Wrong<S> : Name<N, What>;

// A token's name, then what `Each` says of its default.
type Token_<N extends string, Each> =
  Name<N, "a token's name"> extends Wrong<infer S> ? Wrong<S> : Each;

// A composed default reads tokens, and may be a length that is a percentage.
type Written =
  | Exclude<In["color" | "length" | "number" | "time" | "angle"], Value<Kind, string>>
  | Value<Kind, TokenRead | PercentRead | ZoomRead | TintRead>;

type Named<V> = V extends string | number | Value<Kind, string>
  ? never
  : Exclude<keyof V, "rest"> | { readonly [C in keyof V]: Named<V[C]> }[keyof V];

// A default is a value, or a value by the page's conditions with a value where none holds.
type CheckedDefault<N extends string, V> =
  IsUnion<KindOf<Leaves<V>>> extends true
    ? Wrong<`the values of "${N}" are of more than one kind`>
    : [Extract<KindOf<Leaves<V>>, "list" | "seq">] extends [never]
      ? V extends string | number | Value<Kind, string>
        ? CheckedValue<N, never, V>
        : "rest" extends keyof V
          ? Cond.Page<Named<V>> extends true
            ? ForcedDefault<N, V, CheckedValue<N, never, V>>
            : Wrong<`"${N}": a default takes conditions of the page (media, @supports), not of an element`>
          : Wrong<`"${N}": a default has a value where no condition holds: add rest`>
      : Wrong<`"${N}": a token is one value, and a list or a sequence is the key's to read`>;

// A default's branch under forced colors of a color is refused as a look's is (`CheckedValue`):
// the answer is `Forced.as` in its value.
type ForcedDefault<_N extends string, _V, Checked> = Checked;

// A local token's default is one value: where it is read is where its default is written, and
// a declaration under a query has no such place.
type CheckedLocal<N extends string, V> = [Extract<KindOf<V>, "list" | "seq">] extends [never]
  ? V extends string | number | Value<Kind, string>
    ? CheckedValue<N, never, V>
    : Wrong<`"${N}": a local token's default is one value, read where the token is: give its branches to a token it reads`>
  : Wrong<`"${N}": a token is one value, and a list or a sequence is the key's to read`>;

type Defaults = Readonly<Record<string, Written | Branches<Written>>>;

// The names of a group's tokens are literals, and each default is held by `Each`.
type CheckedGroup<D, Each> = [keyof D] extends [never]
  ? unknown
  : {} extends Record<keyof D, 1>
    ? Wrong<"a group's tokens are literals: these were widened to string">
    : Each;

// What each constructor but `Token.vars` adds to a token's encoding.
const madeTags = {
  "Token.local": "local",
  "Token.consts": "consts",
  "Token.registered": "registered",
} as const;

// The syntax of a registered token's kind, or a refusal of a kind `@property` has none for.
const registeredOf = (where: string, kind: Kind): { syntax: string; initial: string } =>
  syntaxOf(kind) ??
  ((): never => {
    throw new InvalidValue({
      where,
      value: `a value of the kind ${kind}`,
      takes: `A registered token is of a kind @property has a syntax for: ${Object.keys(registrable).join(", ")}.`,
    });
  })();

const groupOf = (
  given: "Token.vars" | keyof typeof madeTags,
  group: string,
  defaults: Readonly<Record<string, Entry>>,
): Group.Any => {
  // `Surface.ground` makes its group by `Token.vars`, and marks it: a ground and a `Token.vars`
  // group of the same tokens are two groups, as a theme takes one and refuses the other.
  const made =
    given === "Token.vars" && Predicate.hasProperty(defaults, groundMade)
      ? "Surface.ground"
      : given;

  const local = made === "Token.local";
  const fixed = made === "Token.consts";
  const label = named(made, group);

  // Every token is read before any is held: the group's id is a hash of them all.
  const drafted = Object.entries(defaults).map(([given, written]) => {
    const name = named(`${made}(${label})`, given);
    const where = `${made}: ${label}.${name}`;
    const kinds = new Set<Kind>();
    // A default that is a length that may be a percentage makes the token one.
    let percent = false;
    // What each branch of the default is to page zoom, and whether one carries a color.
    const zooms: Array<ReadonlyArray<Zoom>> = [];
    let tinted = false;
    // Whether every value of the default is a size of a type scale: a text size reads it then.
    let sized = true;

    const field = fieldOf(
      where,
      written,
      (input, reads) => {
        const kind = kindOfWritten(where, input);
        const value = read(where, { kinds: [kind], words: [] }, input);

        kinds.add(kind);
        percent ||= value.percent === true;
        zooms.push(zoomOf(value));
        tinted ||= value.tinted === true || kind === "shadow" || kind === "textShadow";
        sized &&= isComposed(input) && input.sized === true;

        for (const fact of value.reads) reads.add(fact);

        return wholeOf(value);
      },
      (lits) =>
        isPage(lits)
          ? undefined
          : "A token's default takes conditions of the page (Cond.reducedMotion, Cond.minWidth, Cond.supports): an element's state has no meaning at the root.",
      (input, at) => forcedHeld(where, "", input, at, false),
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

    // A color's branch under forced colors is the user's own, as in a look.

    const registered = made === "Token.registered" ? registeredOf(where, kind) : undefined;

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

    if ((follows || local) && field.branches.length > 1) {
      throw new InvalidValue({
        where,
        value: "branches",
        takes: local
          ? "A local token's default is a fallback where the token is read, so it takes no branches. Give them to a token it reads."
          : "A default that reads a token is a fallback where the token is read, so it takes no branches. Give the token it reads the branches.",
      });
    }

    const steps = field.branches.map((branch) => ({
      at: whereOf(branch.lits).at.map((rule) => rule.filter(Predicate.isString).join("")),
      value: branch.value,
    }));

    return { name, kind, steps, field, follows, registered, percent, zooms, tinted, sized };
  });

  // The group as written: what made it, and each token's kind, default and syntax, by name, with
  // every fact of the token a theme or a key reads from it (round tokens1: a step of a type scale
  // and the same length written as a literal were one id, so a theme of the literal's group set
  // the step's). A token a default reads is its id, which holds its own group's definition.
  // `percent`, `zooms` and `tinted` are read off the default's text and the tokens it reads, so
  // they follow from `kind` and `steps` where every constructor writes what it read (no pair
  // that differs in them alone was found, round tokens2); they are held as `sized` is, so a
  // constructor that does not cannot join two groups a theme tells apart.
  const id = groupId(
    label,
    JSON.stringify([
      made,
      [...drafted]
        .sort((a, b) => (a.name < b.name ? -1 : 1))
        .map((token) => [
          token.name,
          token.kind,
          token.steps,
          token.registered?.syntax ?? null,
          [token.percent, token.zooms, token.tinted, token.sized],
        ]),
    ]),
  );

  putGroupDefinition({ id, label, made, stack: new Error("at").stack, module: running() });
  // After the definition: a clash of key letters names where each group was made.
  putGroup(groupKey(id), id, groupsApart);

  const tokens = Object.fromEntries(
    drafted.map(
      ({ name, kind, steps, field, follows, registered, percent, zooms, tinted, sized }) => {
        const token = `${id}.${name}`;

        putVariable(
          {
            id: token,
            kind,
            steps,
            lits: field.branches.map((branch) => branch.lits),
            rooted: !follows && !local,
            local,
            fixed,
            syntax: registered?.syntax,
            shown: `a default of ${steps
              .map(
                (step) =>
                  `${step.at.length === 0 ? "" : `${step.at.join(" ")} `}${step.value
                    .map((piece) =>
                      Predicate.isString(piece)
                        ? piece
                        : Ref.$is("Var")(piece)
                          ? shownToken(piece.id)
                          : piece._tag,
                    )
                    .join("")}`,
              )
              .join(
                "; ",
              )}${made === "Token.vars" || made === "Surface.ground" ? "" : `, made by ${made}`}`,
            encoding: JSON.stringify(
              made === "Token.vars" || made === "Surface.ground"
                ? [kind, steps]
                : [kind, steps, madeTags[made]],
            ),
          },
          customName(token),
        );
        putCustomKey(customKey(id, name), token);

        const zoom = tokenZoom(zooms);

        return [
          name,
          Object.freeze({
            ...compose(kind, [Ref.Var({ id: token })], { percent, zoom, tinted, sized }),
            [idKey]: token,
          }),
        ];
      },
    ),
  );

  const made_ = { ...tokens, [TypeId]: id };

  return Object.freeze(fixed ? { ...made_, [FixedTypeId]: true } : made_);
};

/**
 * Makes a group of tokens from their defaults. The kind of each is its default's.
 *
 * A token of this group is inherited, as a custom property is: `Token.theme` on an element
 * sets it for that element and for every element inside it. So a recipe that draws a key its
 * contract refuses to a caller with such a token is refused (`Refusal.Exposed`) unless the
 * contract lists the group: any element around could change what the key draws.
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
export const vars = <const G extends string, const D extends Defaults>(
  group: G & Spelt<G, "a group's name">,
  defaults: D &
    CheckedGroup<
      D,
      { readonly [N in keyof D]: Token_<N & string, CheckedDefault<N & string, D[N]>> }
    >,
): Group<G, D> =>
  // SAFETY: a token is opaque. Its type holds its kind, group and name; `read` and `theme` take
  // the data back by the keys `groupOf` sets. `CheckedDefault` holds each default to more than
  // `Entry` says, and `fieldOf` reads it again when the style module runs.
  groupOf("Token.vars", group, defaults as never) as never;

// A registered token's default: as a token of `Token.vars`, of a kind `@property` has a syntax
// for.
type CheckedRegistered<N extends string, V> =
  KindOf<Leaves<V>> extends keyof typeof registrable
    ? CheckedDefault<N, V>
    : Wrong<`"${N}": a registered token is of a kind @property has a syntax for: ${keyof typeof registrable}`>;

/**
 * Makes a group of tokens as `Token.vars` does, each registered with `@property` under the
 * syntax of its kind: `<color>`, `<length-percentage>`, `<percentage>`, `<number>`, `<angle>`,
 * `<time>` or `<resolution>`, inherited. A registered token is computed where it is set and
 * inherited as computed (`1rem` set at the root is `16px` in every element), a value of another
 * syntax that a stylesheet from elsewhere sets is dropped, so the element keeps the value it
 * inherits, and a transition or an animation of the token interpolates it.
 *
 * ```ts
 * export const sweep = Token.registered("sweep", { angle: "0deg", tint: "#0068d6" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const registered = <const G extends string, const D extends Defaults>(
  group: G & Spelt<G, "a group's name">,
  defaults: D &
    CheckedGroup<
      D,
      { readonly [N in keyof D]: Token_<N & string, CheckedRegistered<N & string, D[N]>> }
    >,
): Group<G, D, "Token.registered"> =>
  // SAFETY: as `vars`.
  groupOf("Token.registered", group, defaults as never) as never;

/**
 * Makes a group of tokens that are an element's own: `Token.theme` of it sets a token for the
 * element it is drawn on and for no element inside. The custom property is registered with
 * `inherits: false`.
 *
 * It is the group for what one recipe sets by variant and reads in the same element, such as
 * the layers of a box shadow: a recipe around cannot set it for the one inside, and neither
 * can a caller, unless the element's contract lists the group for an override.
 *
 * A default is one value, read where the token is read.
 *
 * ```ts
 * const layers = Token.local("layers", { edge: "none", ring: "none" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const local = <const G extends string, const D extends Defaults>(
  group: G & Spelt<G, "a group's name">,
  defaults: D &
    CheckedGroup<
      D,
      { readonly [N in keyof D]: Token_<N & string, CheckedLocal<N & string, D[N]>> }
    >,
): Local<G, D> =>
  // SAFETY: as `vars`.
  groupOf("Token.local", group, defaults as never) as never;

/**
 * Makes a group of tokens no theme sets: the page's own values, such as its spacing and its
 * breakpoints' sizes. A default takes the page's conditions, as one of `Token.vars` does.
 *
 * `Token.theme` refuses the group, so no element around another changes what its tokens are.
 * A recipe so reads them in a key its contract refuses a caller, and no contract lists the
 * group.
 *
 * ```ts
 * export const space = Token.consts("space", {
 *   sm: "0.5rem",
 *   md: { rest: "0.75rem", [Cond.minWidth("48rem")]: "1rem" },
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const consts = <const G extends string, const D extends Defaults>(
  group: G & Spelt<G, "a group's name">,
  defaults: D &
    CheckedGroup<
      D,
      { readonly [N in keyof D]: Token_<N & string, CheckedDefault<N & string, D[N]>> }
    >,
): Constants<G, D> =>
  // SAFETY: as `vars`.
  groupOf("Token.consts", group, defaults as never) as never;

const idKey = "~strict-css/var";

const isToken = (
  token: string | Value<Kind> | undefined,
): token is Var<Kind, string, string> & Composed =>
  !Predicate.isString(token) && isComposed(token) && Predicate.hasProperty(token, idKey);

const named = (where: string, name: string): string => {
  if (!Predicate.isString(name) || !/^[a-z][\dA-Za-z]{0,255}$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "A name is at most 256 letters and digits, a lowercase letter first.",
    });
  }

  return name;
};

// What a theme is inferred against: the group's tokens by name, with any value. Held to each
// token's kind here, one value of another kind failed the constraint, and the error was the
// union of everything the token takes with the sentence cut off after it. `CheckedTheme` holds
// each value to its token.
type ThemeValues<V> = {
  readonly [N in Exclude<keyof V, typeof TypeId | typeof FixedTypeId>]?: Entry;
};

// A value of the token's kind, checked as a look's field is; or what is wrong with it. Each value
// is asked of its kind, and `CheckedValue` asks its branches: held to `Branches` of the kind, a
// value by condition was related to a record of every condition, which was a fifth of what an
// app's style modules cost to check.
type Themed<N extends string, Vr, T> =
  Vr extends Var<infer K, string, string, string>
    ? [Leaves<T>] extends [In[K]]
      ? [Widened<Vr, T>] extends [never]
        ? K extends "color"
          ? T extends string | number | Value<Kind, string>
            ? ForcedTheme<N, Vr, T>
            : // A value by condition is held as a look's branch is, under forced colors too.
              [T] extends [CheckedValue<N, never, T>]
              ? ForcedTheme<N, Vr, T>
              : CheckedValue<N, never, T>
          : Vr extends Value<"length", infer R>
            ? ZoomRead<"fixed"> extends R
              ? CheckedValue<N, never, T>
              : [UnzoomedField<T>] extends [never]
                ? CheckedValue<N, never, T>
                : Wrong<`"${N}" scales with page zoom in its default, and this theme gives it a length of the viewport or a container, or a term against zoom: a text size that reads the token may not double when the page is zoomed. Bound it by Css.fluid(min, preferred, max)`>
            : CheckedValue<N, never, T>
        : Wrong<`"${N}" is a length that is no percentage, as its default is: a key that takes no percentage reads it. A token that may be one has a default that is one`>
      : Wrong<`"${N}" is a token of the kind "${K}": it takes a value of that kind, and this is none${K extends "color" ? '. A color is written as hex ("#0068d6"), or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark' : ""}`>
    : Wrong<`"${N}" is not a token of this group`>;

// A theme's value of a token whose default answers forced colors answers them too.
type ForcedTheme<N extends string, Vr, T> =
  Forced<Vr> extends true
    ? AnswersForced<T> extends true
      ? CheckedValue<N, never, T>
      : Wrong<`"${N}" answers forced colors in its default, and this theme gives it ${ShownValue<T>} with no answer: an element under this theme with forced-color-adjust: none draws it in place of the user's colors. Write Forced.as(value, name), as its default is`>
    : CheckedValue<N, never, T>;

// Whether a theme's value answers forced colors: it is the user's own, or its branch
// `[Cond.forcedColors]` is.
type AnswersForced<T> =
  Forced<T> extends true
    ? true
    : T extends { readonly "@forced-colors": infer F }
      ? Forced<F>
      : false;

// A theme's value as a sentence names it.
type ShownValue<T> =
  T extends Var<Kind, infer G, infer N, string>
    ? `${G}.${N}`
    : T extends string
      ? `"${T}"`
      : T extends Value<Kind, string>
        ? "a composed color"
        : "values by condition";

// A percentage given to a token whose default is a length that is no percentage, or `never`.
type Widened<Vr, T> =
  Vr extends Value<"length", infer R>
    ? PercentRead extends R
      ? never
      : PercentOf<Leaves<T>> | Extract<Leaves<T>, Value<"percentage", string>>
    : never;

type CheckedTheme<V, T> =
  IsUnion<T> extends true
    ? Wrong<"these values are one of several records: a theme is one record">
    : IsUnion<V> extends true
      ? Wrong<"this group is one of several: a theme is of one group">
      : [keyof T] extends [never]
        ? Wrong<"a theme sets a token: this one sets none">
        : {
            readonly [N in keyof T]-?: {} extends Pick<T, N>
              ? Wrong<`"${N & string}" is optional: a theme sets a token or does not`>
              : N extends Exclude<keyof V, typeof TypeId | typeof FixedTypeId>
                ? [Loop<Group.Name<V>, GroupIdentity<V>, T, N>] extends [never]
                  ? SizeThemed<V[N], T[N]> extends true
                    ? Wrong<`"${N & string}" is a size of a type scale in its default: a theme of it is a size of a type scale too, TypeScale.make(sizes)`>
                    : CalmThemed<V[N], T[N]> extends true
                      ? Wrong<`"${N & string}" is 0s under reduced motion in its default, Motion.calmed: a theme of it is "0s" or Motion.calmed(t), so a transition that reads it stops there too`>
                      : PointerThemed<V[N], T[N]> extends true
                        ? Wrong<`"${N & string}" is branched by the pointer: a token so themed is a color or a shadow, as a key that reads a token of another kind can hide the element by it. Hiding by the pointer is written by Reveal.onHover(look, { focus, touch })`>
                        : Themed<N & string, V[N], T[N]>
                  : Wrong<`"${N & string}" reads ${Loop<Group.Name<V>, GroupIdentity<V>, T, N> extends N ? "itself" : `"${Loop<Group.Name<V>, GroupIdentity<V>, T, N> & string}", which reads "${N & string}"`}: a token's value in a subtree does not read the token${[Untold<GroupIdentity<V>>] extends [never] ? "" : ". The types read a token of another group of this label as this group's where the defaults differ only in a value Css made (some constructors omit arguments from their types): if the token read is another group's, give that group another label"}`>
                : Wrong<`"${N & string}" is not a token of this group`>;
          };

// Whether a theme of a sized token (a size of a type scale in its default) gives it a value that
// is no size of a scale.
type SizeThemed<Vr, T> =
  Vr extends Var<"length", string, string, string, infer A>
    ? "sized" extends A
      ? [Exclude<Leaves<T>, { readonly "~Size": string }>] extends [never]
        ? false
        : true
      : false
    : false;

// Whether a theme of a token that is no color or shadow is branched by the pointer
// (`pointerThemed` of internal/access.ts).
type PointerThemed<Vr, T> =
  Vr extends Var<"color" | "shadow" | "textShadow", string, string, string> ? false : ByPointer<T>;

// Whether a theme of a calm token (`Motion.calmed` in its default) gives it a duration that is not
// calm (`calmThemed` of internal/access.ts).
type CalmThemed<Vr, T> =
  Vr extends Var<"time", string, string, string, infer A>
    ? "calm" extends A
      ? T extends "0s" | "0ms" | { readonly "~Calm": true }
        ? false
        : true
      : false
    : false;

// The `Identity` of a group's tokens.
type GroupIdentity<V> = V[Exclude<keyof V, typeof TypeId | typeof FixedTypeId>] extends {
  readonly "~group": infer I;
}
  ? I
  : never;

// The tokens of the group `G` a themed value is, by name: of the group itself, as its identity
// tells it from another group of its label (round tokens1: a theme of an app's palette that read
// effect-ui's palette was said to read itself). A token typed with no identity may be the
// group's (round tokens2: a token through a helper typed `Token.Var` of five parameters escaped
// the check).
// A token of another group whose default reads one of the group, as its identity spells it, reads
// that token where it is read (round tokens2: a theme of a library's `palette.fg` to an app's
// token whose default is `palette.fg` was refused at build alone).
type Read<G extends string, I, V> =
  Leaves<V> extends infer L
    ? L extends { readonly "~token": infer T; readonly "~group": infer J }
      ? Followed<G, I, T, J>
      : never
    : never;

// The token of the group `G` the token `T` of the group of identity `J` is, or reads by its
// default, by name.
type Followed<G extends string, I, T, J> = T extends `--${G}.${infer M}`
  ? Alike<I, J> extends true
    ? M | FollowedDefault<G, I, M, J>
    : FollowedDefault<G, I, M, J>
  : T extends `--${string}.${infer M}`
    ? FollowedDefault<G, I, M, J>
    : never;

type FollowedDefault<G extends string, I, M, J> = M extends keyof J
  ? J[M] extends readonly [infer T, infer K]
    ? Followed<G, I, T, K>
    : never
  : never;

// The tokens of this theme that read `N` and that `N` reads: itself, or one other. A longer
// cycle, and one through a composed value, is refused when the style module runs.
type Loop<G extends string, I, T, N extends keyof T> = {
  readonly [M in keyof T]: N extends Read<G, I, T[M]>
    ? M extends Read<G, I, T[N]>
      ? M
      : never
    : never;
}[keyof T];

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
  group: V & Themable<V>,
  values: T & CheckedTheme<V, T>,
): Look<{
  readonly [N in keyof T & string as `--${Group.Name<V>}.${N}`]: Assigned<
    Group.Name<V>,
    T[N],
    GroupIdentity<V>
  >;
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
  // A sentence names the group by its label.
  const label = shownToken(groupName);
  const tokens: Readonly<Record<string, Group.Any[typeof TypeId] | Value<Kind>>> = group;

  if (Predicate.hasProperty(group, SurfaceTypeId)) {
    throw new InvalidValue({
      where: `Token.theme(${label})`,
      value: "a ground made by Surface.ground",
      takes:
        "A ground takes no theme: Surface.make(ground, { fill, ink }) makes a surface of it, and the build checks what lies on a surface against its fill.",
    });
  }

  if (Predicate.hasProperty(group, FixedTypeId)) {
    throw new InvalidValue({
      where: `Token.theme(${label})`,
      value: "a group made by Token.consts",
      takes:
        "Such a group takes no theme. Make it with Token.vars, or with Token.local for one element's own.",
    });
  }

  if (!Predicate.isObject(values) || Object.keys(values).length === 0) {
    throw new InvalidValue({
      where: `Token.theme(${label})`,
      value: shown(values),
      takes: "A theme sets a token: it takes an object of at least one token and its value.",
    });
  }

  // SAFETY: `CheckedTheme` holds each value to more than `Entry` says; `fieldOf` reads it again
  // when the style module runs.
  const slots = Object.entries<Entry>(values as never).map(([name, written]): Slot => {
    const token = Object.hasOwn(tokens, name) ? tokens[name] : undefined;
    const id = `${groupName}.${name}`;
    const shownId = `${label}.${name}`;
    const where = `Token.theme: ${shownId}`;

    if (!isToken(token)) {
      throw new InvalidValue({
        where: "Token.theme",
        value: shown(name),
        takes: `The group has ${Object.keys(group)
          .filter((key) => key !== TypeId && key !== FixedTypeId)
          .join(", ")}.`,
      });
    }

    // A length that is no percentage stays one: a key that takes no percentage takes the token.
    const spec =
      kindOf(token) === "length" && token.percent !== true
        ? { kinds: [kindOf(token)], words: [], range: { percent: false } as const }
        : { kinds: [kindOf(token)], words: [] };

    // A token that scales with page zoom stays one: a text size reads it.
    const zooms = kindOf(token) === "length" && !isUnzoomed(token.zoom ?? []);

    const field = fieldOf(
      where,
      written,
      (input, reads) => {
        const value = read(where, spec, input);

        // A theme of a size of a type scale is one: a text size that reads the token takes no
        // other.
        if (token.sized === true && !(isComposed(input) && input.sized === true)) {
          throw new InvalidValue({
            where,
            value: shown(input),
            takes: `${shownId} is a size of a type scale in its default: a theme of it is a size of a type scale too, TypeScale.make(sizes), so a text size that reads it is one the scale checked.`,
          });
        }

        if (zooms && unzoomed(input)) {
          throw new InvalidValue({
            where,
            value: "a length of the viewport or a container, or a term against zoom",
            takes: `${shownId} scales with page zoom in its default: a text size that reads it may not double when the page is zoomed. Bound it by Css.fluid(min, preferred, max).`,
          });
        }

        for (const fact of value.reads) reads.add(fact);

        return wholeOf(value);
      },
      // A custom property is none of what a browser draws on a visited link.
      (lits) => (visits(lits) ? unvisitable : undefined),
      (input, at) => forcedHeld(where, "", input, at, false),
    );

    answered(where, id, field);
    pointerThemed(where, kindOf(token), field);
    calmThemed(where, id, written);

    return {
      id: `--${id}`,
      holds: [`--${groupName}`],
      key: customKey(groupName, name),
      property: [Ref.Var({ id })],
      pseudo: "",
      field,
    };
  });

  uncircular(slots);
  placed(slots, new Error("at"));

  return lookOf(fromSlots(slots));
};

const units = {
  "": { kind: "number", syntax: "<number>", suffix: "" },
  // A percentage, which a key whose lengths are none refuses.
  "%": { kind: "percentage", syntax: "<percentage>", suffix: "%" },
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
  name: N & Spelt<N, "a dynamic property's name">,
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
    ...compose(kind, scaled ? [ref, "*1rem"] : [ref], { math: scaled, reads: [given(property)] }),
    [setKey]: [property, custom, suffix],
  }) as never;
};
