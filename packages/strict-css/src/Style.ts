/**
 * The runtime: a recipe or a look onto an element. The one module of the package a view imports,
 * and all of it a compiled bundle holds.
 *
 * ```ts
 * h.section.pipe(Style.on(card))
 *
 * h.button.pipe(Style.on(button, { props: { variant: "solid", size: undefined }, override: options.style }))
 *
 * Style.on(h.button, button, { props, part: (element) => Button(h, { element }) })
 * ```
 *
 * A recipe is `[base, allowed, defaults, tables, dynamic, states]`: the classes every
 * combination has, the expression a caller's whole override must match, the case of each variant
 * left out, a table for each set of variants that decide a key together, the dynamic properties,
 * and the expression that names the state attributes its part writes. A table is the variants it
 * reads and, under their cases, the classes. A look is `[base]`. Drawing is one own-property
 * read a variant: nothing is merged, split or remembered.
 *
 * `Recipe.make` and `Look.make` give exactly these values, so a view draws the same with the
 * style modules run as they are (Node, Vitest) and with them compiled to literals by a build.
 * It refuses the same in every build.
 *
 * @since 0.1.0
 */

import type { Sealed, Unsealed } from "./internal/sealed.ts";
import type { IsUnion, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type * as Part from "./Part.ts";
import type * as Recipe from "./Recipe.ts";

import * as Data from "effect/Data";
import * as HtmlHead from "effect/ui/html/HtmlHead";
import * as View from "effect/ui/View";

export type {
  Sealed,
  SealedElement,
  SealedSvgElement,
  SealedVoidElement,
  Unsealed,
} from "./internal/sealed.ts";

/**
 * What was wrong.
 *
 * - `NotBare`: the element came with a class, a style, a `forward` hook or a state attribute of
 *   the recipe's part, or is no element. A part of effect/ui/kit is given as `part`.
 * - `Resealed`: a class, a style or a state attribute was written to a drawn element.
 * - `Uncompiled`: what was drawn is no look or recipe: a class string, a look that reads a fact
 *   of a part, a value a build left out.
 * - `UnknownCase`: a prop is no case of its variant.
 * - `Denied`: the override sets a key its recipe's contract refuses, or one key twice.
 * - `NotFinite`: a dynamic prop is no finite number.
 *
 * @since 0.1.0
 * @category models
 */
export type Reason = Data.TaggedEnum<{
  NotBare: { readonly tag: string };
  Resealed: { readonly tag: string };
  // What was drawn in place of a look or a recipe: anything a cast or JavaScript gives.
  Uncompiled: { readonly given: unknown };
  UnknownCase: {
    readonly variants: ReadonlyArray<string>;
    readonly props: Readonly<Record<string, string | number | boolean | undefined>>;
  };
  Denied: { readonly override: string };
  NotFinite: { readonly prop: string };
}>;

/**
 * A program the types reject, met at runtime: through a cast, from JavaScript, or from a builder
 * whose type was widened. One error, and what was wrong is its `reason`, as in
 * `effect/PlatformError`.
 *
 * It is thrown where the element is drawn. effect/ui keeps a view that threw out of the page,
 * logs the error and lists it in a server render's `failures`: the render itself does not fail.
 *
 * @since 0.1.0
 * @category errors
 */
export class StyleError extends Data.TaggedError("StyleError")<{
  readonly reason: Reason;
}> {
  // What effect/ui logs for a view that threw: the reason's name, then what it is about, as
  // `UnknownCase {"variants":"size","given":"xl"}`. A sentence for each reason is in the README
  // and not in every page's bytes.
  override get message(): string {
    const { _tag, ...about } = this.reason;

    return `${_tag} ${JSON.stringify(about)}`;
  }
}

/**
 * @since 0.1.0
 * @category guards
 */
export const isStyleError = (u: unknown): u is StyleError =>
  // By its tag and not by a type id or the class: an error of a second copy of this package, as
  // a library's own, is one too, and a field for an id is bytes of every page.
  // SAFETY: a read of one key, of anything: what is no object has none.
  (u as Partial<StyleError> | undefined)?._tag === "StyleError";

const fail = <T extends Reason["_tag"]>(
  _tag: T,
  about: Omit<Extract<Reason, { readonly _tag: T }>, "_tag">,
): never => {
  // SAFETY: the signature holds `about` to the fields of the reason named.
  throw new StyleError({ reason: { _tag, ...about } as never });
};

// --- What a compiled module holds ---------------------------------------------------------------

type Given = Readonly<Record<string, string | number | boolean | undefined>>;

// A table's rows: the classes, under one name for each of its variants' cases.
interface Nested {
  readonly [name: string]: Rows;
}

type Rows = string | Nested;

type Table = readonly [variants: ReadonlyArray<string>, rows: Rows];

type Compiled = readonly [
  base: string,
  allowed?: RegExp,
  defaults?: Given,
  tables?: ReadonlyArray<Table>,
  dynamic?: Readonly<Record<string, readonly [property: string, unit: string]>>,
  states?: RegExp,
];

// What `on` is given, as its body reads it: the types of `on` hold a view to more.
interface Loose {
  readonly props?: Given | undefined;
  readonly override?: string | undefined;
  readonly part?: ((element: Builder) => Builder | undefined) | undefined;
  readonly wrap?: ((drawn: Builder) => Builder) | undefined;
}

// What the signature of a pipe refuses by a sentence, as the implementation's signature reads it.
interface Refused {
  readonly part?: Wrong<string>;
  readonly wrap?: Wrong<string>;
}

type Builder = View.ElementBuilder<unknown, unknown, unknown, unknown>;

type Fields = Builder["elementAttrs"] | Builder["elementProps"];

const none: { readonly [name: string]: undefined } = {};

// An override's class is `O`, its longhand's letters and a number. Two of one longhand are a
// wrapper's and a caller's, and which is drawn would be their order in the sheet.
const twice = /(?:^| )(O[a-zA-Z]+)\d.* \1\d/;

// The overrides found to set no longhand twice. An override is a text a build wrote, or two of
// them joined, so an app has a few; the expression above reads a text once and not on every
// element drawn with it, which was a third of the time of an element with an override.
const once = new Set<string>();

// The row of a table for some props. A variant left out is its default, and one with none is
// the row "undefined": only an optional variant has it. The rows under a case have no prototype,
// as `Recipe.make` and a build write them, so a prop that names a member of `Object.prototype`
// is no case, and a read is the whole lookup.
const rowOf = (table: Table, props: Given, defaults: Given): string => {
  let at: Rows | undefined = table[1];

  for (const name of table[0]) {
    // SAFETY: a case is read by its text, which a property read makes of a boolean and of
    // `undefined`; under the last variant `at` is the row, and no variant is left to read it by.
    at = (at as Nested | undefined)?.[(props[name] ?? defaults[name]) as string];
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- this module is the bytes an app ships for every page, and this line runs once a table for every element drawn: a guard of effect's own is an import and a call more
  return typeof at === "string" ? at : fail("UnknownCase", { variants: table[0], props });
};

// The classes of a recipe for some props: its base and a row of each table. A row holds the
// space before its classes, so a row that draws nothing adds nothing.
const classesOf = (
  target: Compiled,
  { props = none, override }: Loose,
  inline?: Array<string>,
): string => {
  // A class string, a look that reads a fact of a part, a value a build left out, or anything
  // else that is no look or recipe.
  if (!Array.isArray(target)) fail("Uncompiled", { given: target });

  const [base, allowed, defaults = none, tables = [], dynamic] = target;
  let out = base;

  for (const table of tables) out += rowOf(table, props, defaults);

  for (const prop in dynamic) {
    const value = props[prop];

    if (!inline || !Number.isFinite(value)) return fail("NotFinite", { prop });

    inline.push(`${dynamic[prop]?.[0]}:${value}${dynamic[prop]?.[1]}`);
  }

  if (override) {
    // A look has no contract: nothing passes.
    if (!allowed?.test(override) || (!once.has(override) && twice.test(override))) {
      fail("Denied", { override });
    }

    once.add(override);
    out += ` ${override}`;
  }

  // A recipe with no base starts with a row's space, which a class attribute takes.
  return out;
};

const bare = (builder: Builder | undefined): Builder =>
  View.isElementBuilder(builder) ? builder : fail("NotBare", { tag: "" });

const sealed = /^(?:class(?:Name|List)?|style)$/i;

// Whether `fields` holds a sealed name with another value than `kept` has: a class, a style, or
// a state attribute of the part, which is the part's to write.
const written = (fields: Fields, kept: Fields, states?: RegExp): boolean => {
  for (const name in fields) {
    if ((sealed.test(name) || states?.test(name)) && fields[name] !== kept[name]) return true;
  }

  return false;
};

const draw = (given: Builder, target: Compiled, options: Loose = none) => {
  const inline: Array<string> = [];
  // First, as it refuses what is no look or recipe: nothing below reads one that is none.
  // No class at all for a recipe that draws nothing: an empty attribute is still an attribute.
  const classes = classesOf(target, options, inline) || undefined;
  const builder = bare(given);
  const states = target[5];

  if (written(builder.elementAttrs, none, states) || builder.hooks) {
    fail("NotBare", { tag: builder.tag });
  }

  let element = builder;

  if (options.part) {
    const decorated = options.part(builder);

    if (!decorated) return undefined;

    element = bare(decorated);
  }

  const kept = element.elementAttrs["style"];
  const style = (kept ? [kept, ...inline] : inline).join(";");

  // One attribute where there is no inline style: effect/ui copies the builder for each write,
  // and a class alone is what most elements are drawn with.
  const drawn = style ? element.attrs({ class: classes, style }) : element.attr("class", classes);

  const own = drawn.elementAttrs;

  // Set last, so it runs first: it gets what the caller's chain holds, before any part writes.
  // Read both ways, so a sealed attribute taken off is met as one that was changed.
  const out = drawn.forward((node: Builder) => {
    const now = node.elementAttrs;

    if (
      // A chain that wrote no attribute after the seal holds the same record.
      (now !== own && (written(now, own, states) || written(own, now, states))) ||
      written(node.elementProps, none) ||
      node.owned.some((layer) => layer.tokens["class"] !== undefined)
    ) {
      fail("Resealed", { tag: node.tag });
    }

    return node;
  });

  return options.wrap ? out.forward(options.wrap) : out;
};

// --- What a view writes -------------------------------------------------------------------------

/** What `Style.on` puts on an element: a recipe, or a look that reads no fact. */
export type Target = Recipe.Any | Look.Free;

type PropsFor<R> = R extends Recipe.Any ? Recipe.Props<R> : {};

type OverrideFor<R> = R extends Recipe.Any ? Recipe.Override<R> : undefined;

// The props given, held to the recipe's: a prop the recipe does not have is a sentence, also
// where the props come in a variable and TypeScript's own excess check is off.
type Exact<P, R> = {
  readonly [K in keyof P]: K extends keyof PropsFor<R>
    ? PropsFor<R>[K]
    : Wrong<`"${K & string}" is not a prop of this recipe`>;
};

// The props that are written: one given as `undefined` is written, one left out is not.
type Written<P> = { readonly [K in keyof P]-?: {} extends Pick<P, K> ? never : K }[keyof P];

type Named<P, R> = [Exclude<keyof PropsFor<R>, Written<P>>] extends [never]
  ? unknown
  : WrongKeys<
      "these props of the recipe are not given: name each, `undefined` for its default",
      Exclude<keyof PropsFor<R>, Written<P>> & string
    >;

/**
 * Every prop of a recipe, named: one left to its default is written `undefined`. What a view
 * that builds its props apart from `Style.on` annotates them with.
 *
 * @since 0.1.0
 * @category models
 */
export type Complete<R> = { readonly [K in keyof PropsFor<R>]-?: PropsFor<R>[K] };

/**
 * The options of `Style.on`.
 *
 * - `props`: the recipe's props, every one named: a prop left to its default is written
 *   `undefined`. A variant added to a recipe is then an error in each view that draws it.
 * - `override`: the caller's override, made with `Part.override` for the recipe's contract. A
 *   component passes its `style` option here.
 * - `part`: what a headless part of effect/ui/kit does to the element. It runs between the check
 *   of the bare element and the seal.
 * - `wrap`: places the drawn element in another (a portal, a positioner). It is given the
 *   element sealed and runs after the seal, so what it writes to the element is refused.
 *
 * @since 0.1.0
 * @category models
 */
export type Options<R, B, D, P = PropsFor<R>> = Drawing<R, P> & {
  readonly part?: ((element: B) => D) | undefined;
  readonly wrap?: ((drawn: Drawn<NoInfer<D>, NoInfer<B>, R>) => Placed) | undefined;
};

/**
 * The options of `Style.on` in a pipe: `props` and `override`. A part and a placement are typed
 * by the element they are given, which a pipe gives later: both go with the element, in
 * `Style.on(element, recipe, options)`.
 *
 * @since 0.1.0
 * @category models
 */
export type Piped<R, P = PropsFor<R>> = Drawing<R, P> & {
  readonly part?: Wrong<"a part is typed by its element: give it with the element, in Style.on(element, recipe, { part })">;
  readonly wrap?: Wrong<"a placement is typed by its element: give it with the element, in Style.on(element, recipe, { wrap })">;
};

// What both forms take: the props and the caller's override.
type Drawing<R, P> = ([keyof PropsFor<R>] extends [never]
  ? { readonly props?: undefined }
  : { readonly props: P & Exact<P, R> & Named<P, R> }) & {
  readonly override?: OverrideFor<R>;
};

// What `wrap` returns: effect/ui's own bound for a builder of any message and requirement.
// oxlint-disable-next-line typescript/no-explicit-any -- the four parameters are invariant or contravariant in turn, so no other bound takes every builder
type Placed = View.ElementBuilder<any, any, any, any>;

// What can be drawn on: a builder of effect/ui, by the two fields the runtime reads first.
type Drawable = Pick<Builder, "tag" | "elementAttrs">;

// A recipe for the head: there is no inline style there to hold a dynamic prop's number.
type Static<R> =
  R extends Recipe.Recipe<unknown, infer D>
    ? [keyof D["dynamic"]] extends [never]
      ? unknown
      : Wrong<`"${keyof D["dynamic"] & string}" is a dynamic prop: <html> and <body> take none`>
    : unknown;

// What is drawn is one recipe or one look. Of `flag ? a : b` the props of neither are checked,
// and what is neither is named: `R` has no bound, since a value that failed one would be
// reported as "not assignable to Target" and nothing more.
type One<R> =
  IsUnion<R> extends true
    ? Wrong<"what is drawn is one recipe or one look, and this is one of several: make the choice a variant of one recipe">
    : [R] extends [Recipe.Any]
      ? unknown
      : [R] extends [Look.Any]
        ? [R] extends [Look.Free]
          ? unknown
          : Wrong<"this look reads a state or a custom property of a part, or was widened to Look.Any: a recipe made for that part draws it">
        : [R] extends [Part.Part<infer _S, infer _W, infer _G>]
          ? Wrong<"a contract is not drawn: draw the recipe made with it">
          : [R] extends [Part.Override<string, string>]
            ? Wrong<"an override is drawn over a recipe: Style.on(recipe, { props, override })">
            : Wrong<"Style.on draws a recipe or a look made in a style module">;

// What is drawn, or the sentence alone: beside a union of two recipes the compiler prints the
// recipes and cuts the sentence off.
type Aimed<R> = One<R> extends Wrong<infer S> ? Wrong<S> : R;

// A recipe drawn with no options: one with no prop.
type Whole<R> =
  One<R> extends Wrong<infer S>
    ? Wrong<S>
    : [keyof PropsFor<R>] extends [never]
      ? unknown
      : Wrong<"this recipe has props: name each in { props }, `undefined` for its default">;

// A part of effect/ui/kit is generic in its builder and returns the builder's chain type. Given
// as `part` itself, its result is inferred from its constraint, which is `any`: the element
// drawn is then the chain type of the builder given.
type Drawn<D, B, R> = 0 extends 1 & D
  ? Sealed<B extends { readonly attr: (...args: never) => infer Chain } ? Chain : B, States<R>>
  : D extends undefined
    ? undefined
    : Sealed<D, States<R>>;

// The names of the states a recipe's part writes, as its element's `data-*` attributes spell
// them: a fact is a state, a state's value, or a custom property.
type States<R> =
  R extends Recipe.Recipe<Part.Part<infer S, infer _W, infer _G>, infer _D>
    ? S extends `--${string}`
      ? never
      : Lowercase<S extends `${infer N}=${string}` ? N : S>
    : never;

/**
 * Draws an element with a recipe or a look, and seals it: its class and its style are the
 * recipe's from then on.
 *
 * @since 0.1.0
 * @category combinators
 */
export function on<B extends Drawable, R, D = B, const P extends PropsFor<R> = PropsFor<R>>(
  self: B & Unsealed<B>,
  recipe: Aimed<R>,
  options: Options<R, NoInfer<B>, D, P>,
): Drawn<D, B, R>;
export function on<R>(
  recipe: R & Whole<R>,
): <B extends Drawable>(self: B & Unsealed<B>) => Drawn<B, B, R>;
export function on<R, const P extends PropsFor<R> = PropsFor<R>>(
  recipe: Aimed<R>,
  options: Piped<R, P>,
): <B extends Drawable>(self: B & Unsealed<B>) => Drawn<B, B, R>;
export function on(first: Builder | Compiled, second?: Compiled | Loose | Refused, third?: Loose) {
  // A look or a recipe is a list and an element is none, so the form is known by where the list
  // is. `classesOf` refuses what is neither.
  // SAFETY: the signatures above hold each argument to the form the list tells.
  return Array.isArray(first)
    ? (self: Builder) => draw(self, first as Compiled, second as Loose)
    : draw(first as Builder, second as Compiled, third);
}

const joined = (own: string, given: string | undefined): string =>
  given ? `${own} ${given}` : own;

type Apart<A extends string, B extends string> = [Extract<A, B>] extends [never]
  ? unknown
  : WrongKeys<"both overrides set these keys: narrow the contract with Part.narrow", Extract<A, B>>;

/**
 * A wrapper's own override and its caller's, as one. The two set no key in common: the caller's
 * is made for the contract `Part.narrow` gives, which refuses the wrapper's keys.
 *
 * ```ts
 * Button(h, { ...options, style: Style.compose(corner, options.style) })
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const compose: <
  A extends string,
  S extends string,
  B extends string = never,
  T extends string = never,
>(
  own: Part.Override<A, S>,
  given: (Part.Override<B, T> | undefined) & Apart<A, B>,
) => Part.Override<A | B, S | T> =
  // SAFETY: an override is opaque. It is its classes, so two joined are the classes of both,
  // and `on` refuses two of one longhand.
  joined as never;

// What the two below are given, as their bodies read it.
type Head<Entry> = <R>(
  recipe: R & One<R> & Static<R>,
  ...props: [keyof PropsFor<R>] extends [never] ? [] : [props: Complete<R>]
) => Entry;

const head =
  <Entry>(entry: (classes: string) => Entry) =>
  (recipe: Compiled, props?: Given): Entry =>
    entry(classesOf(recipe, { props }));

/**
 * A recipe or a look for `<html>`: an entry for the document's head.
 *
 * @since 0.1.0
 * @category head
 */
export const htmlClass: Head<HtmlHead.HtmlClass> =
  // SAFETY: a look and a recipe are opaque. Each is the list `classesOf` reads, or is refused.
  head(HtmlHead.htmlClass) as never;

/**
 * A recipe or a look for `<body>`: an entry for the document's head.
 *
 * @since 0.1.0
 * @category head
 */
export const bodyClass: Head<HtmlHead.BodyClass> =
  // SAFETY: as `htmlClass`.
  head(HtmlHead.bodyClass) as never;
