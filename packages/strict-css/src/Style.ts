/**
 * The runtime: looks onto elements. This is the one module of the package a view imports, and
 * all of the package a compiled bundle holds.
 *
 * ```ts
 * h.section.pipe(Style.on(card, dense && compact))
 *
 * h.div.pipe(Style.part(meter, [bar, Style.set(progress, percent)], options.style))
 *
 * Style.part(h.button, root, [base], options.style, (element) => Button(h, { element }))
 * ```
 *
 * Everything it handles is a string. A look is its tokens, separated by spaces:
 *
 * - an atom: a key (letters) and a value id (a digit first), `co1x8f3a`. It reaches the element.
 * - a tombstone: a key and `!`. A look that sets a group carries one for each longhand.
 * - a marker: `?` and a fact the look reads, `?disabled`. It never reaches the element.
 *
 * A part is two expressions separated by a space: what no token on it may be, and what a
 * caller's may not be besides. `Style.set` returns `=--name:40%`.
 *
 * It does the same in every build: there is no development mode.
 *
 * @since 0.1.0
 */

import type { PropName } from "./internal/table.ts";
import type { Items, Look } from "./Look.ts";
import type { Part } from "./Part.ts";
import type { Dynamic } from "./Token.ts";
import type * as Html from "effect/ui/html/Html";

import * as Data from "effect/Data";
import * as HtmlHead from "effect/ui/html/HtmlHead";
import * as View from "effect/ui/View";

import { token } from "./internal/token.ts";

declare const SetId: unique symbol;

/**
 * A program the types reject, met at runtime: through a cast, from JavaScript, or from a builder
 * whose type was widened. Match it by `_tag`: `instanceof` is false across two copies of the
 * package.
 *
 * - `NotAToken`: something in a list of looks that is no look, such as a class string.
 * - `Denied`: a look the part's contract refuses, or one that reads a fact the element lacks.
 * - `NotBare`: the element already has a class, a style or a `forward` hook.
 * - `Sealed`: the element's class or style was written after its looks were.
 * - `NotFinite`: `Style.set` with a value that is no finite number.
 *
 * @since 0.1.0
 */
export class StyleViolation extends Data.TaggedError("StyleViolation")<{
  readonly reason: "Denied" | "NotBare" | "Sealed" | "NotFinite" | "NotAToken";
  /** What was refused: a token, a tag, an attribute or a custom property. */
  readonly detail: string;
  readonly message: string;
}> {}

/** What `Style.set` returns: one dynamic property and its number, for a component's own looks. */
export interface Assignment<out N extends string = string> {
  readonly [SetId]: N;
}

/** What a sealed element says where a class or a style is written on it. */
export interface SealedBy<Hint extends string> {
  readonly "strict-css": Hint;
}

type Hint =
  SealedBy<"this element's class and style are set by its looks: pass a look to the component's style option, or Style.set for a number">;

type Again =
  SealedBy<"this element has its looks already: give every look to one Style.on or Style.part">;

// effect/ui folds ASCII case in an attribute's name, so `Style` and `CLASS` are the two sealed
// attributes too.
type SealedName<Name extends string> = (Name extends `aria-${string}`
  ? keyof Html.AriaAttributes
  : Name) &
  (Lowercase<Name> extends "class" | "style" ? Hint : unknown);

type SealedValue<Name extends string> = Name extends keyof Html.AriaAttributes | "role"
  ? Html.Attributes[Name]
  : string | undefined;

type SealedAttributes<A> = {
  readonly [Name in keyof A]: Lowercase<Name & string> extends "class" | "style" ? Hint : A[Name];
};

// The DOM properties that write the same two things.
type SealedProp<Name extends string> = Name &
  (Name extends "className" | "classList" | "style" ? Hint : unknown);

interface SealedProps {
  readonly className?: never;
  readonly classList?: never;
  readonly style?: never;
}

/**
 * An element whose class and style are its looks'. It is the builder it was, less the methods
 * that write either, through every method that returns the builder.
 */
export interface SealedElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
> extends Html.Element<Msg, R, E, Node, Tag> {
  readonly "~With"?: SealedElement<Msg, R | this["~Add"], E, Node, Tag>;
  /** Sealed: this element's classes are its looks'. Pass a look to the component's `style`. */
  readonly class: never;
  /** Sealed: this element's inline style is its looks'. Use `Style.set` for a number. */
  readonly style: never;
  /** Sealed: a hook set now would get the element after its looks were checked. */
  readonly forward: never;
  attr<Name extends string>(name: SealedName<Name>, value: SealedValue<Name>): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: SealedProp<Name>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps): this;
}

/** `SealedElement`, for an element that takes no children. */
export interface SealedVoidElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
> extends Html.VoidElement<Msg, R, E, Node, Tag> {
  readonly "~With"?: SealedVoidElement<Msg, R | this["~Add"], E, Node, Tag>;
  /** Sealed: this element's classes are its looks'. Pass a look to the component's `style`. */
  readonly class: never;
  /** Sealed: this element's inline style is its looks'. Use `Style.set` for a number. */
  readonly style: never;
  /** Sealed: a hook set now would get the element after its looks were checked. */
  readonly forward: never;
  attr<Name extends string>(name: SealedName<Name>, value: SealedValue<Name>): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: SealedProp<Name>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps): this;
}

/** A builder, sealed. */
export type Sealed<B> =
  B extends Html.Element<infer Msg, infer R, infer E, infer Node, infer Tag>
    ? SealedElement<Msg, R, E, Node, Tag>
    : B extends Html.VoidElement<infer Msg, infer R, infer E, infer Node, infer Tag>
      ? SealedVoidElement<Msg, R, E, Node, Tag>
      : B & { readonly class: never; readonly style: never; readonly forward: never };

/** A builder that has no looks yet: a sealed one is the sentence that says so. */
export type Unsealed<B> = B extends { readonly class: never } ? Again : unknown;

/**
 * What a decorated builder is. A part of a headless component is generic in its builder and
 * returns the builder's chain type; any other function returns what it says.
 */
export type Decorated<D extends (builder: never) => object | undefined, B> =
  unknown extends ReturnType<D>
    ? B extends { readonly attr: (...args: never) => infer Chain }
      ? Chain
      : B
    : NonNullable<ReturnType<D>>;

type Hole = false | null | undefined;

/** A look that reads no fact: what an element with no part takes. */
type Free = Look<string>;

/**
 * A component's own look that the part cannot take becomes the sentence that says why, so the
 * error names the property or the state and not two unions of a hundred names.
 */
export type Taken<L, S extends string, W extends PropName> =
  L extends Look<infer K, infer R>
    ? [K & W] extends [never]
      ? [R] extends [S]
        ? L
        : `strict-css: this part has no state "${Exclude<R, S>}"`
      : `strict-css: effect/ui/kit writes "${K & W}" inline on this part`
    : L;

/** One of a component's own looks on a part, or a list of them. */
export type OwnItem = Look<string, string> | Assignment | Hole | ReadonlyArray<OwnItem>;

/** A component's own looks on a part: looks, holes, `Style.set` results and lists of them. */
export type Own = ReadonlyArray<OwnItem>;

// A list among the looks is held as the looks are, four lists deep: deeper ones are left to the
// runtime, which refuses the same looks.
type TakenItem<L, S extends string, W extends PropName, Depth extends ReadonlyArray<0>> =
  L extends ReadonlyArray<unknown>
    ? Depth["length"] extends 4
      ? L
      : TakenAll<L, S, W, [...Depth, 0]>
    : Taken<L, S, W>;

type TakenAll<L, S extends string, W extends PropName, Depth extends ReadonlyArray<0> = []> = {
  readonly [I in keyof L]: TakenItem<L[I], S, W, Depth>;
};

// What the seal reads of effect/ui's builder: `elementAttrs`, `elementProps`, `owned`, `hooks`
// and `tag`. They are typed here by effect itself, so a release that renames one fails the
// typecheck on the line that reads it.
type Builder = View.ElementBuilder<unknown, unknown, unknown, unknown>;

// What a list of looks holds at runtime: every look and every `Style.set` result is a string.
type Given = string | Hole | ReadonlyArray<Given>;

// What the public functions are given: looks and assignments, which are opaque types over
// strings. `Look.make`, `Token.theme`, `Style.set` and a compiled style module all give strings,
// and what is none is refused below by its text: nothing here trusts that a string is a look.
type Opaque = ReadonlyArray<Items<Look<string, string> | Assignment>>;

const fail = (reason: StyleViolation["reason"], detail: string): never => {
  throw new StyleViolation({ reason, detail, message: `${reason}: ${detail}` });
};

const assignment = /^=--[\w-]+:-?[\d.]+(?:e[+-]?\d+)?[a-z%]*$/;

// An element with no part: its looks read no fact.
const free = "^\\?";

// The merge is remembered per contract, in a tree walked by the look strings themselves: they
// are constants of the bundle, so a walk builds no key.
interface Memo extends Map<Given | 1, Memo> {
  out?: string;
  deny?: ReadonlyArray<RegExp>;
}

const memo: Memo = new Map();

const step = (from: Memo, item: Given | 1): Memo => {
  let next = from.get(item);

  if (!next) from.set(item, (next = new Map()));

  return next;
};

const isList: (items: Given) => items is ReadonlyArray<Given> = Array.isArray;

// Follows a list of looks down the tree, one step a look. What `Style.set` returned is no step:
// it goes to `inline`, and is refused where there is none to take it, as in a caller's override.
const walk = (from: Memo, items: Given, inline?: Array<string>): Memo => {
  if (!items) return from;

  if (isList(items)) return items.reduce((at, item) => walk(at, item, inline), from);

  if (items[0] !== "=") return step(from, items);

  if (inline && assignment.test(items)) inline.push(items.slice(1));
  else fail("NotAToken", items);

  return from;
};

// A list as one text. What a cast put there that is no string becomes text that is no token.
const flat = (items: ReadonlyArray<Given>): string =>
  items.map((item) => (item && isList(item) ? flat(item) : item || "")).join(" ");

// Later wins per key. Run once for each list of looks an element is given.
const merge = (contract: Memo, part: string, own: Given, over: Given): string => {
  // A part's expressions, made once: what no token on it may be, and what a caller's may not be
  // besides. A part always has the first: the default is never read.
  const [all = token, callers] = (contract.deny ??= part
    .split(" ")
    .map((source) => new RegExp(source)));

  const byKey: Record<string, string> = {};

  const take = (looks: Given, caller?: RegExp) => {
    for (const item of flat([looks]).split(" ")) {
      if (item && item[0] !== "=") {
        // A token's key is its leading letters; a marker has none, and never reaches the element.
        const key = (token.exec(item) ?? fail("NotAToken", item))[1];

        if (all.test(item) || caller?.test(item)) fail("Denied", item);

        if (key) byKey[key] = item;
      }
    }
  };

  let out = "";

  take(own);
  take(over, callers);

  for (const key in byKey) {
    if (!byKey[key]?.endsWith("!")) out += (out && " ") + byKey[key];
  }

  return out;
};

const resolve = (part: string, own: Given, over?: Given, inline?: Array<string>): string => {
  const contract = step(memo, part);
  // `1` is no look: it parts the component's looks from the caller's.
  const at = walk(step(walk(contract, own, inline), 1), over);

  return (at.out ??= merge(contract, part, own, over));
};

const bare = <B>(builder: B): B & Builder =>
  View.isElementBuilder(builder) ? builder : fail("NotBare", "");

// The names that write an element's class or its style: the two attributes, and the DOM
// properties `className`, `classList` and `style`. effect/ui folds the case of an attribute's
// name, so `Style` and `CLASS` are the two attributes as well.
const sealed = /^(?:class(?:Name|List)?|style)$/i;

// Whether a record of attributes or of properties holds one of those names with a value other
// than `allowed` gives it. With none allowed, the name alone is too much.
const written = (
  fields: Builder["elementAttrs"] | Builder["elementProps"],
  allowed?: { readonly [name: string]: string | undefined },
): boolean => {
  // A loop, and no list of the names: this runs twice for every element drawn.
  for (const name in fields) {
    if (sealed.test(name) && (!allowed || fields[name] !== allowed[name])) return true;
  }

  return false;
};

// What a bare element's class and style are: nothing.
const none = {};

const seal = (decorated: Builder, classes: string, inline: ReadonlyArray<string>): Builder => {
  const kept = decorated.elementAttrs["style"];

  // What the element's class and style are, from here on.
  const own = {
    class: classes || undefined,
    style: (kept ? [kept, ...inline] : inline).join(";") || undefined,
  };

  // Set last, so it runs first: it gets what the caller's chain holds, before any part writes.
  return decorated.attrs(own).forward((node: Builder) => {
    const now = node.elementAttrs;

    if (
      now["class"] !== own.class ||
      now["style"] !== own.style ||
      written(now, own) ||
      written(node.elementProps) ||
      node.owned.some((layer) => layer.tokens["class"] !== undefined)
    ) {
      fail("Sealed", node.tag);
    }

    return node;
  });
};

const draw = <B>(
  given: B,
  part: string,
  looks: Opaque,
  over?: Opaque[number],
  decorate?: (builder: B) => object | undefined,
): Builder | undefined => {
  const builder = bare(given);
  const inline: Array<string> = [];

  // The element before anything is written on it: a hook set before the seal's would run after
  // it, and could write what the seal has passed. A name set to `undefined` is an attribute
  // removed: the element is bare of it.
  if (written(builder.elementAttrs, none) || builder.hooks) fail("NotBare", builder.tag);

  // SAFETY: see `Opaque`. At runtime these are strings, holes and lists of them.
  const classes = resolve(part, looks as ReadonlyArray<Given>, over as Given, inline);
  const decorated = decorate ? decorate(builder) : builder;

  return decorated && seal(bare(decorated), classes, inline);
};

/**
 * Puts looks on an element of your own, and seals it. Later looks win per key; a hole is left
 * out. A `Style.set` result writes its number to the element's inline style.
 *
 * @since 0.1.0
 */
export const on =
  (...looks: ReadonlyArray<Items<Free | Assignment>>) =>
  <B>(builder: B & Unsealed<B>): Sealed<B> =>
    // SAFETY: with no part to decorate it, `draw` returns the builder it sealed. `Sealed`
    // describes that builder less the methods that write a class or a style, which the seal's
    // hook refuses at runtime.
    draw(builder, free, looks) as Builder & Sealed<B>;

type Over<A extends string, S extends string> = Items<Look<NoInfer<A>, NoInfer<S>>>;

// What a decorated builder is once sealed, or `undefined` where the part drew nothing.
type SealedOr<D> = D extends undefined ? undefined : Sealed<D>;

/**
 * Puts looks on an element with a contract, and seals it: the component's own looks, then the
 * caller's override, which is held to what the contract allows.
 *
 * `decorate` is what the part does to its element: a headless part of effect/ui/kit, or the
 * wrap of a part of your own. It runs between the check of the bare element and the seal, so
 * what it writes inline is kept and what a caller writes is refused. Where it returns
 * `undefined`, as a closed panel's part does, so does this.
 *
 * Given the element first, `decorate` reads its type from it:
 *
 * ```ts
 * Style.part(h.button, root, [base], options.style, (element) => Button(h, { element }))
 * ```
 *
 * @since 0.1.0
 */
export function part<
  S extends string,
  W extends PropName,
  A extends string,
  const L extends Own,
  D extends (builder: never) => object,
>(
  contract: Part<S, W, A>,
  own: L & TakenAll<NoInfer<L>, S, W>,
  over: Over<A, S>,
  decorate: D,
): <B extends Parameters<D>[0]>(builder: B & Unsealed<B>) => Sealed<Decorated<D, B>>;
export function part<
  S extends string,
  W extends PropName,
  A extends string,
  const L extends Own,
  D extends (builder: never) => object | undefined,
>(
  contract: Part<S, W, A>,
  own: L & TakenAll<NoInfer<L>, S, W>,
  over: Over<A, S>,
  decorate: D,
): <B extends Parameters<D>[0]>(builder: B & Unsealed<B>) => Sealed<Decorated<D, B>> | undefined;
export function part<S extends string, W extends PropName, A extends string, const L extends Own>(
  contract: Part<S, W, A>,
  own: L & TakenAll<NoInfer<L>, S, W>,
  over?: Over<A, S>,
): <B>(builder: B & Unsealed<B>) => Sealed<B>;
export function part<
  B,
  S extends string,
  W extends PropName,
  A extends string,
  const L extends Own,
  D = B,
>(
  builder: B & Unsealed<B>,
  contract: Part<S, W, A>,
  own: L & TakenAll<NoInfer<L>, S, W>,
  over?: Over<A, S>,
  decorate?: (builder: B) => D & (object | undefined),
): SealedOr<D>;
export function part<B extends object>(
  first: B | Part<string, PropName, string>,
  second: Part<string, PropName, string> | Own,
  third?: Own | Opaque[number],
  fourth?: Opaque[number] | ((builder: B) => object | undefined),
  fifth?: (builder: B) => object | undefined,
) {
  if (View.isElementBuilder(first)) {
    // SAFETY: the form with the element first: after it come the contract, the looks, the
    // override and the part's function. A contract is an opaque type over the expressions
    // `Part.allow` and `Part.deny` write, as one string, and the looks are checked as text by
    // `draw`, whatever a cast put in either place.
    return draw(
      first,
      second as typeof second & string,
      third as typeof third & Opaque,
      fourth as typeof fourth & Opaque[number],
      fifth,
    );
  }

  // SAFETY: the form for a pipe: the same four arguments, with the element to come.
  return (builder: B) =>
    draw(
      builder,
      first as typeof first & string,
      second as typeof second & Opaque,
      third as typeof third & Opaque[number],
      fourth as typeof fourth & ((builder: B) => object | undefined),
    );
}

/**
 * A number for a dynamic property, written to the element's inline style with the property's
 * unit. It is an item of a component's own looks, never of a caller's override.
 *
 * @since 0.1.0
 */
export const set = <N extends string>(property: Dynamic<N>, value: number): Assignment<N> => {
  const [name = "", unit = ""] = property["~set"].split("|");

  if (!Number.isFinite(value)) fail("NotFinite", name);

  const text = `=${name}:${value}${unit}`;

  // SAFETY: an assignment is opaque. At runtime it is this text, which `Style.on` and
  // `Style.part` hold to the form of a dynamic property and a number.
  return text as typeof text & Assignment<N>;
};

/**
 * Looks on `<html>`: an entry for the document's head.
 *
 * @since 0.1.0
 */
export const root = (...looks: ReadonlyArray<Items<Free>>): HtmlHead.HtmlClass =>
  // SAFETY: see `Opaque`.
  HtmlHead.htmlClass(resolve(free, looks as ReadonlyArray<Given>));

/**
 * Looks on `<body>`: an entry for the document's head.
 *
 * @since 0.1.0
 */
export const body = (...looks: ReadonlyArray<Items<Free>>): HtmlHead.BodyClass =>
  // SAFETY: see `Opaque`.
  HtmlHead.bodyClass(resolve(free, looks as ReadonlyArray<Given>));
