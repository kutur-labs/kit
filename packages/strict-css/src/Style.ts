/**
 * The runtime: a recipe or a look onto an element. The one module of the package a view imports,
 * and all of it a compiled bundle holds.
 *
 * ```ts
 * Style.on(h, "section", card)
 *
 * Style.on(h, "button", button, { props, override, part: (element) => Button(h, { element }) })
 * ```
 *
 * `Style.on` takes the view's `h` and a tag, and makes the element itself: no element a caller
 * wrote to, and none a part of effect/ui/kit already decorated, can be given to it.
 *
 * What a drawn element is built with is its recipe's, and anything else is a `StyleError` where
 * effect/ui builds the element, in a page and in a server's render:
 *
 * - its class is the classes the recipe and the override come to, and no other;
 * - its inline style declares the recipe's dynamic properties and what the contract of its part
 *   says the part writes, and no other property;
 * - a state of its part is as the function given as `part` wrote it, where it was applied or in
 *   a hook it set, and no later write changed it.
 *
 * The check is the element's own `forward` hook, so it reads what effect/ui is about to draw
 * whatever wrote it: a method, a function generic in its builder, another hook, or a write to
 * the record the builder holds.
 *
 * A recipe is `[base, allowed, defaults, tables, dynamic, states, writes]`: the classes every
 * combination has, the expression a caller's whole override must match, the case of each variant
 * left out, a table for each set of variants that decide a key together, the dynamic properties,
 * the expression that names the state attributes its part writes, and the expression the part's
 * share of the inline style must match. A table is the variants it reads and, under their cases,
 * the classes. A look is `[base]`. Drawing is one own-property read a variant: nothing is
 * merged, split or remembered.
 *
 * `Recipe.make` and `Look.make` give exactly these values, so a view draws the same with the
 * style modules run as they are (Node, Vitest) and with them compiled to literals by a build.
 * It refuses the same in every build.
 *
 * @since 0.1.0
 */

import type {
  Borrowed,
  Lend,
  Lending,
  Lent,
  Placement,
  Placing,
  Sealed,
} from "./internal/sealed.ts";
import type { IsUnion, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type * as Part from "./Part.ts";
import type * as Recipe from "./Recipe.ts";

import * as Data from "effect/Data";
import * as HtmlHead from "effect/ui/html/HtmlHead";
import * as View from "effect/ui/View";

export type {
  Drawn,
  Lend,
  Lending,
  Lent,
  Placement,
  Sealed,
  SealedElement,
  SealedSvgElement,
  SealedVoidElement,
} from "./internal/sealed.ts";

/**
 * What was wrong.
 *
 * - `NotBare`: what `h` holds under the tag is no element, or one that was written to: an
 *   attribute, a property or a `forward` hook. A part of effect/ui/kit is given as `part`. Or
 *   `part` returned anything but the element it was given: what is no element, another element,
 *   or the given one with a class or a style written to it. Or `lend` names no element of a
 *   part that is running.
 * - `Resealed`: the element was built with anything but its recipe's classes; with an inline
 *   style that declares more than the recipe's dynamic properties and what its part's contract
 *   says the part writes; or with a class, a style or a state of the part written after `part`
 *   returned. However it was written: by a method, a function generic in its builder, a
 *   `forward` hook or to the builder's record. It says the class and the inline style the
 *   element held. An element built inside its part, before it is drawn, held neither.
 * - `Unplaced`: `wrap` returned an element that does not hold the drawn one.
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
  Resealed: {
    readonly tag: string;
    readonly class: string | undefined;
    readonly style: string | undefined;
  };
  Unplaced: { readonly tag: string };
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
 * It is thrown where the element is drawn or built. effect/ui keeps a view that threw out of
 * the page and lists the error in a server render's `failures`: the render itself does not
 * fail. `@kutur-kit/strict-css/Render` fails it.
 *
 * @since 0.1.0
 * @category errors
 */
export class StyleError extends Data.TaggedError("StyleError")<{
  readonly reason: Reason;
  /**
   * What effect/ui logs for a view that threw: the reason's name, then what it is about, as
   * `UnknownCase {"variants":["size"],"props":{"size":"xl"}}`. A sentence for each reason is in
   * the README and not in every page's bytes.
   */
  readonly message: string;
}> {}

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
  throw new StyleError({
    // SAFETY: the signature holds `about` to the fields of the reason named.
    reason: { _tag, ...about } as never,
    message: `${_tag} ${JSON.stringify(about)}`,
  });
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
  // A build writes an expression.
  allowed?: Pick<RegExp, "test">,
  defaults?: Given,
  tables?: ReadonlyArray<Table>,
  dynamic?: Readonly<Record<string, readonly [property: string, unit: string]>>,
  states?: RegExp,
  writes?: RegExp,
];

// What `on` is given, as its body reads it: the types of `on` hold a view to more.
interface Loose {
  readonly props?: Given | undefined;
  readonly override?: string | undefined;
  // The signature of `on` holds what it returns to more, and `on` refuses what is no builder.
  readonly part?: ((element: Builder) => Builder | undefined) | undefined;
  readonly wrap?: ((drawn: Builder) => Builder) | undefined;
  readonly lend?: Builder | undefined;
}

// What a part is inferred against, and what `draw` reads: the element, `undefined` where the
// part draws none, or by a mistake a value that is neither. A bound of the element alone would
// answer `part: () => "text"` with "not assignable to Pick<ElementBuilder<…>, …>"; `Returns`
// answers it with a sentence, and `draw` with `NotBare`.
type Returned = Drawable | Absent | string | number | boolean | null | undefined;

// The options as the implementation's signature reads them: `part` and `wrap` are typed by the
// element `h` makes, so this names no element.
interface Typed extends Omit<Loose, "part" | "wrap" | "lend"> {
  readonly part?: ((element: never) => Returned) | undefined;
  readonly wrap?: ((drawn: never) => Builder) | undefined;
  readonly lend?: Lending | undefined;
}

type Builder = View.ElementBuilder<unknown, unknown, unknown, unknown>;

type Fields = Builder["elementAttrs"] | Builder["elementProps"];

const none: { readonly [name: string]: undefined } = {};

// An override's class is `O`, its longhand's letters and a number. Two of one longhand are a
// wrapper's and a caller's, and which is drawn would be their order in the sheet.
const twice = /(?:^| )(O[a-zA-Z]+)\d.* \1\d/;

// The overrides found to set no longhand twice. An override is a text a build wrote, or two of
// them joined, so an app has a few; the expression above reads a text once and not on every
// element drawn with it, which was a third of the time of an element with an override. Only a
// text its contract takes is held, and that starts with `O`: no name of a prototype's member.
const once: Record<string, true> = {};

// The classes of a recipe for some props: its base and a row of each table. A row holds the
// space before its classes, so a row that draws nothing adds nothing.
//
// The row of a table is read by the case of each of its variants. A variant left out is its
// default, and one with none is the row "undefined": only an optional variant has it. The rows
// under a case have no prototype, as `Recipe.make` and a build write them, so a prop that names
// a member of `Object.prototype` is no case, and a read is the whole lookup.
const classesOf = (
  target: Compiled,
  props: Given = none,
  override?: string,
  inline?: Array<string>,
): string => {
  // A class string, a look that reads a fact of a part, a value a build left out, or anything
  // else that is no look or recipe.
  if (!Array.isArray(target)) fail("Uncompiled", { given: target });

  const [base, allowed, defaults = none, tables = [], dynamic] = target;
  let out = base;

  for (const table of tables) {
    let at: Rows | undefined = table[1];

    for (const name of table[0]) {
      // SAFETY: a case is read by its text, which a property read makes of a boolean and of
      // `undefined`; under the last variant `at` is the row, and no variant is left to read it by.
      at = (at as Nested | undefined)?.[(props[name] ?? defaults[name]) as string];
    }

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- this module is the bytes an app ships for every page, and this line runs once a table for every element drawn: a guard of effect's own is an import and a call more
    out += typeof at === "string" ? at : fail("UnknownCase", { variants: table[0], props });
  }

  for (const prop in dynamic) {
    const value = props[prop];

    if (!inline || !Number.isFinite(value)) return fail("NotFinite", { prop });

    // The property and its unit, with the number between them: `--a:40%`.
    // SAFETY: `prop` is a key of `dynamic`, read off it by the loop.
    inline.push((dynamic[prop] as readonly [string, string]).join(`:${value}`));
  }

  if (override) {
    // A look has no contract: nothing passes.
    // The contract is an expression: what a cast gives in its place is met as one that takes
    // nothing, whatever it holds under `test`.
    if (
      allowed?.test !== twice.test ||
      !allowed.test(override) ||
      (!once[override] && twice.test(override))
    ) {
      fail("Denied", { override });
    }

    once[override] = true;
    out += ` ${override}`;
  }

  // A recipe with no base starts with a row's space, which a class attribute takes.
  return out;
};

// `dataset` is the DOM property that writes every `data-*` attribute, a part's states among them.
const sealed = /^(class(name|list)?|style|dataset)$/i;

// Whether `fields` holds a name at all, or with `kept` a sealed name with another value than
// `kept` has: a class, a style, or a state attribute of the part, which is the part's to write.
// `undefined` for no: a second `return` is nine bytes of every page.
const written = (fields: Fields, kept?: Fields, states?: RegExp): true | undefined => {
  for (const name in fields) {
    // The values first: the expressions are read for a name whose value differs, and most
    // elements are built with none.
    if (!kept || (fields[name] !== kept[name] && (sealed.test(name) || states?.test(name)))) {
      return true;
    }
  }

  return undefined;
};

// Whether a node is an element with these classes, and with an inline style of these dynamic
// properties and of what a part's contract says the part writes; with `deep`, whether it is one
// or holds one.
const drawn = (
  node: View.Node<unknown, unknown>,
  classes: string | undefined,
  style: string,
  writes: RegExp | undefined,
  // The hooks the element had left where it was built: none for the node itself.
  deep: Builder["hooks"],
): boolean | undefined => {
  // SAFETY: a node that is no element has no attributes, and is read as one that has none.
  const { attrs, props = none, children } = node as Partial<View.Element<unknown, unknown>>;
  const inline = attrs?.["style"] ?? "";

  return (
    (attrs &&
      // The recipe's classes and no other: a part's class is a token of its layer, which
      // effect/ui joins to the attribute where it builds the element.
      attrs["class"] === classes &&
      // A recipe carries the expression the part's declarations must match.
      (inline === style || writes?.test(inline.replace(style, ""))) &&
      // A class or a style written as a DOM property is one too.
      !written(props, none)) ||
    (deep && children?.some((child) => drawn(child, classes, style, writes, deep)))
  );
};

// The element a running `part` was given: what `lend` names. One at a time, as a part is a
// call: a part that draws an element with a part of its own puts this back when that returns.
let lending: Builder | undefined;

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
 * - `part`: what a part or a component of effect/ui/kit does to the element. It is given the
 *   element `h` makes, before the seal, and returns that element: another one is `NotBare` in
 *   every build, and a type error wherever its type tells it from the one given.
 * - `wrap`: places the drawn element in another (a portal, a positioner), or gives it children
 *   after its caller's (a trigger's chevron). It is given the element sealed, with what its
 *   caller chained, and what it writes to the element's class, style or states is refused. It
 *   returns an element that holds the drawn one among its children, at any depth, or the drawn
 *   one: another is a type error and an `Unplaced`.
 * - `lend`: the element a part is given, named inside that part: what is drawn is an element
 *   the part takes beside its own, as a scrollbar takes its thumb. The part that takes it writes
 *   its states over the element's. An element no part took is sealed as any other.
 *
 * @since 0.1.0
 * @category models
 */
export type Options<R, B, Pt, P = PropsFor<R>, Wr = Outer> = Drawing<R, P> & {
  readonly lend?: Lending | undefined;
  readonly part?: (Pt & Returns<Pt, B>) | undefined;
  // Where the part draws nothing there is nothing to place, and `wrap` is not called.
  readonly wrap?:
    | ((drawn: Placing<NonNullable<Made<NoInfer<Pt>, NoInfer<B>>>, States<R>>) => Wr & Places<Wr>)
    | undefined;
};

// What `wrap` returns holds the element it was given, or is that element. A child's requirements
// are its parent's, so the parent of the drawn element requires `Placement`, and `h.section`
// alone does not. The drawn element requires it too: returned with children of the component's
// after its caller's, it is placed where the caller puts it.
type Places<D> = 0 extends 1 & D
  ? // `any` is every type, a sentence among them: the runtime refuses what holds no element.
    unknown
  : [D] extends [Outer]
    ? [D] extends [{ readonly "~R"?: (_: never) => infer Rq }]
      ? [Placement] extends [Rq]
        ? unknown
        : Wrong<Unplaced>
      : Wrong<Unplaced>
    : Wrong<Unplaced>;

type Unplaced = "wrap returns an element that holds the one it is given: h.section.children(drawn)";

// The props and the caller's override.
type Drawing<R, P> = ([keyof PropsFor<R>] extends [never]
  ? { readonly props?: undefined }
  : { readonly props: P & Exact<P, R> & Named<P, R> }) & {
  readonly override?: OverrideFor<R>;
};

// What `wrap` returns: effect/ui's own bound for a builder of any message and requirement.
// oxlint-disable-next-line typescript/no-explicit-any -- the four parameters are invariant or contravariant in turn, so no other bound takes every builder
type Outer = View.ElementBuilder<any, any, any, any>;

// What can be drawn on: a builder of effect/ui, by the two fields the runtime reads first.
type Drawable = Pick<Builder, "tag" | "elementAttrs">;

// A recipe for the head: there is no inline style there to hold a dynamic prop's number, and
// no part of effect/ui/kit writes a state or a custom property to `<html>` or `<body>`.
type Static<R> =
  R extends Recipe.Recipe<infer P, infer D>
    ? [keyof D["dynamic"]] extends [never]
      ? [Part.Owned<P>] extends [never]
        ? unknown
        : Wrong<"this recipe is for a part of effect/ui/kit, with its states and inline styles: <html> and <body> are no part">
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
          : [R] extends [Look.Bounded<string, `~dynamic:${string}`>]
            ? Wrong<"this look reads a dynamic property: a recipe that lists it under `dynamic` draws it, and its view gives the number">
            : Wrong<"this look reads a state or a custom property of a part, or was widened to Look.Any: a recipe made for that part draws it">
        : [R] extends [Part.Part<infer _S, infer _W, infer _G>]
          ? Wrong<"a contract is not drawn: draw the recipe made with it">
          : [R] extends [Part.Override<string, string>]
            ? Wrong<"an override is drawn over a recipe: Style.on(h, tag, recipe, { props, override })">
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

// What the builder's own methods return: the element as it is chained.
type Chain<B> = B extends { readonly attr: (...args: never) => infer Chained } ? Chained : B;

// What a part gives for the builder `B`. A part of effect/ui/kit is generic in its builder, and
// the result inferred from a generic function is its constraint's, which is `any`: `| undefined`
// is lost in it. So such a part is asked what it gives for this builder: its chain type, or that
// or `undefined` for a part that draws nothing in some states.
type Made<Pt, B> = Pt extends (element: B) => infer D
  ? 0 extends 1 & D
    ? [Pt] extends [(element: B) => Chain<B>]
      ? Chain<B>
      : [Pt] extends [(element: B) => Chain<B> | undefined]
        ? Chain<B> | undefined
        : Unheld
    : [D] extends [Absent]
      ? B
      : [D] extends [Drawable | undefined]
        ? [Strays<D, B>] extends [never]
          ? D
          : Unheld
        : Unheld
  : Unheld;

// What a part returns that is not the element it was given: `h.span`, an element drawn before,
// one of a variable, an element that holds the lent one. A sealed element is the lent one by
// its states: a part of effect/ui/kit that is generic in its builder returns the type it was
// given, and so does a function that chains the element's own methods. Any other is what a
// component such as `Button` returns: it has the lent one's tag and requires `Lent`, which an
// element that holds the lent one does not (see `Lent`).
type Strays<D, B> = D extends undefined
  ? never
  : D extends { readonly "~strict-css/sealed": true }
    ? D extends { readonly "~strict-css/states"?: (_: never) => infer St }
      ? [Borrowed] extends [St]
        ? never
        : D
      : D
    : D extends { readonly "~R"?: (_: never) => infer Rq }
      ? [Lent] extends [Rq]
        ? [TagOf<D>] extends [TagOf<B>]
          ? never
          : D
        : D
      : D;

type TagOf<B> = B extends { readonly "~Tag"?: infer Tag } ? Tag : never;

// What the part of a call with none returns: the default of `Pt`, which no part is.
interface Absent {
  readonly "~strict-css/absent": true;
}

type NoPart<B> = (element: B) => Absent;

type Unheld = Wrong<"a part returns the element it is given, or undefined where it draws none">;

// The sentence on `part` itself, where what it returns is neither. Inferred, so an error prints
// the sentence and not the name of an alias.
type Returns<Pt, B> = Made<Pt, B> extends Wrong<infer Said> ? Wrong<Said> : unknown;

type Drawn<Pt, B, R> =
  Made<Pt, B> extends infer D
    ? D extends Unheld
      ? never
      : D extends undefined
        ? undefined
        : Sealed<D, States<R>>
    : never;

// The names of the states a recipe's part writes, as its element's `data-*` attributes spell
// them: a fact is a state, a state's value, or a custom property.
type States<R> =
  R extends Recipe.Recipe<Part.Part<infer S, infer _W, infer _G>, infer _D>
    ? S extends `--${string}`
      ? never
      : Lowercase<S extends `${infer N}=${string}` ? N : S>
    : never;

// What a tag is inferred against: the names of `h`, which an editor offers, or any other text.
// `Held` answers a name that is no element of `h` with a sentence. The names are not held to
// the elements here: asking each member of `h` whether it is one, for every `h`, was a fifth of
// what an app's views cost to check.
type Tag<H> = (keyof H & string) | (string & {});

// `h` has members that are no element (`el`, `text`, `lazy`): they are functions.
type Held<H, T> = T extends keyof H
  ? H[T] extends Drawable
    ? unknown
    : Wrong<`h has no element "${T & string}"`>
  : Wrong<`h has no element "${T & string}"`>;

// The element `h` makes for a tag.
type At<H, T> = H[T & keyof H];

// The element a part is given: the one `h` makes, with its class, its style and `forward`
// refused as a drawn element's are, and marked as lent. A part of effect/ui/kit takes it as the
// builder it is; a function written in place that writes a style to it is a type error.
type Given_<B> = Lend<B>;

// `h`, and not an element: the sentence where an element is given in its place.
type Vocabulary<H> = H extends Drawable
  ? Wrong<'Style.on takes the view\'s h and a tag, and makes the element itself: Style.on(h, "div", recipe)'>
  : unknown;

/**
 * Draws the element `h` makes for a tag with a recipe or a look, and seals it: its class and its
 * style are the recipe's from then on, and the element is held to them where effect/ui builds
 * it.
 *
 * It takes `h` and the tag, not an element. An element a caller wrote a class to and one a part
 * of effect/ui/kit decorated have the type of a bare one, so a function that took an element
 * could not refuse either in the types. A part is given as `part`.
 *
 * @since 0.1.0
 * @category combinators
 */
export function on<
  H,
  const T extends Tag<H>,
  R,
  Pt extends (element: Given_<At<H, T>>) => Returned = NoPart<Given_<At<H, T>>>,
  const P extends PropsFor<R> = PropsFor<R>,
  // No bound: what failed one would be inferred as the bound, whose requirements are `any`.
  Wr = never,
>(
  h: H & Vocabulary<H>,
  tag: T & Held<H, T>,
  recipe: Aimed<R>,
  options: Options<R, NoInfer<Given_<At<H, T>>>, Pt, P, Wr>,
): Drawn<Pt, Given_<At<H, T>>, R>;
export function on<H, const T extends Tag<H>, R>(
  h: H & Vocabulary<H>,
  tag: T & Held<H, T>,
  // The sentence alone where the recipe is refused: beside the recipe the compiler prints its
  // whole definition first, and the sentence after some hundreds of characters.
  recipe: Whole<R> extends Wrong<infer Said> ? Wrong<Said> : R,
): Drawn<NoPart<At<H, T>>, At<H, T>, R>;
export function on(
  h: Readonly<Record<string, Builder | undefined>>,
  tag: string,
  target: Compiled,
  options: Typed = none,
) {
  // SAFETY: the signatures above hold `part` and `wrap` to the element `h` makes for the tag,
  // which no one type of `Loose` says.
  const { props, override, part, wrap, lend } = options as Loose;
  const dynamics: Array<string> = [];
  // First, as it refuses what is no look or recipe: nothing below reads one that is none.
  // No class at all for a recipe that draws nothing: an empty attribute is still an attribute.
  const classes = classesOf(target, props, override, dynamics) || undefined;
  const style = dynamics.join(";");
  const made = h[tag];
  const states = target[5];

  // The element as `h` made it, with nothing written: a record made by hand can hold another
  // under the tag. What is no builder has no layers; effect/ui's own guard would be a module of
  // its own in every page. An element is lent by the part that is running, and by no other code.
  if (
    !made?.owned ||
    made.hooks ||
    written(made.elementAttrs) ||
    written(made.elementProps) ||
    (lend && lend !== lending)
  ) {
    return fail("NotBare", { tag });
  }

  let placed: boolean | undefined;

  // What the element holds in place of its recipe's: a state of the part, where the two read
  // the same.
  const resealed = (held: Builder["elementAttrs"]) =>
    fail("Resealed", { tag, class: held["class"], style: held["style"] });

  // The one place the element is held to its recipe: its hook, where effect/ui builds it. An
  // element with a part has it twice, around the hooks the part set.
  //
  // Last of the hooks, so the first to run, it gets what the caller's chain holds: every write
  // since the part returned, by a method, a helper, a hook set later or to the record itself.
  // It builds the element, which runs the part's hooks and then this hook again: first of the
  // hooks, so the last to run, it builds the node effect/ui draws and reads that. No hook is
  // left to write to it. An element with no part has no hook between the two, and one call is
  // both.
  const seal = (node: Builder): View.Element<unknown, unknown> => {
    const now = node.elementAttrs;
    const left = node.hooks;

    if (
      (left || !part) &&
      // An element lent to a part, which that part took: effect/ui gives the element a new list
      // of layers where a part is applied, and keeps the list through every other write. The
      // part wrote its states over the element's, and its hooks ran before this one.
      !(lend && node.owned !== element.owned) &&
      // Read both ways, so a state taken off is met as one that was changed: a class or a
      // style taken off is missed where the element is built.
      (written(now, own, states) || (states && written(own, now, states)))
    ) {
      resealed(now);
    }

    placed = true;

    const built = View.build(node, []);

    // What the part's hooks made of the element is the node this hook built, or one that holds
    // it: a part puts a field's control in an element beside its hidden input. A hook that
    // built another element in the element's place, or changed the node, gave neither.
    return drawn(built, classes, style, target[6], left) ? built : resealed(built.attrs);
  };

  // The element is lent to a part with the seal as its first hook. effect/ui copies a builder
  // for every write and keeps the hooks it holds first, in a part of the kit too. So what a
  // part returns is the element it was lent where its first hook is this call's: no other
  // element has it, and one that holds the lent element among its children has hooks of its own.
  let element = made.forward(seal);

  if (part) {
    const outer = lending;

    lending = element;

    const returned = part(element);

    lending = outer;

    if (!returned) return undefined;

    // What is no builder has no hooks. The class and the style are the recipe's: a part of
    // effect/ui/kit writes neither to the builder. Its class is a layer's and its inline style
    // is written where the element is built, and the seal reads both there.
    const hooks = returned.hooks;

    if (hooks?.[0] !== seal || written(returned.elementAttrs, none)) fail("NotBare", { tag });

    element = returned;

    // The seal again, after the hooks the part set, so it runs before them. In place, and not
    // by a second `forward`: that is one more copy of the builder, a sixth of what an element
    // with a part of the kit costs to draw.
    // SAFETY: the list was made in this call, by the `forward` above or by a write of the part
    // to the lent element, and only builders made of that element hold it.
    (hooks as Array<unknown>).push(seal);
  }

  // What the element holds where it is sealed, in a record no caller has: the states the part
  // wrote, the class and the dynamic properties. A write to the element's own record is met
  // as any other.
  const own: Fields = { ...element.elementAttrs, class: classes, style: style || undefined };

  // One attribute where there is no inline style: effect/ui copies the builder for each write,
  // and a class alone is what most elements are drawn with.
  element = style ? element.attrs({ class: classes, style }) : element.attr("class", classes);

  return wrap
    ? element.forward((node: Builder) => {
        // The seal runs where the drawn element is built, which a parent does to its children:
        // what `wrap` returns without building it does not hold it. It runs after `wrap`, so
        // what `wrap` wrote to the element is refused as what a caller chained is.
        placed = false;

        const outer = wrap(node);

        // The element itself, with children after its caller's, is built once this hook
        // returns. It holds the hooks it was given with, the seal among them, so the seal still
        // runs on it; an element made apart has other hooks or none.
        return placed || outer.hooks === node.hooks ? outer : fail("Unplaced", { tag });
      })
    : element;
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
type Head<Entry> = <R, const P extends Complete<R> = Complete<R>>(
  recipe: R & One<R> & Static<R>,
  // Held to the recipe's props as `on` holds them: also where they come in a variable.
  ...props: [keyof PropsFor<R>] extends [never] ? [] : [props: P & Exact<P, R>]
) => Entry;

const head =
  <Entry>(entry: (classes: string) => Entry) =>
  (recipe: Compiled, props?: Given): Entry =>
    entry(classesOf(recipe, props));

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
