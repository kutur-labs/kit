/**
 * The type of an element after `Style.on`: the builder it was, with every way to write its
 * class or its style refused by a sentence, through every method that returns the builder.
 *
 * Types only: nothing here reaches a bundle. The runtime's seal is in `Style.ts`.
 */

import type { Wrong } from "./wrong.ts";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

// The sentences. Each is used as `Wrong<…>` where it is read: an alias of the object type would
// be printed by its name, and the error would not hold the sentence.
type Hint =
  "this element's class and style are its recipe's: pass an override made with Part.override to the component's style option, or a dynamic prop for a number";

type Hooked =
  "a sealed element takes no forward hook: place it in another element with the wrap option of Style.on";

type Stated =
  "this attribute is a state of the element's part: the part writes it and the recipe's looks read it";

type Again = "this element is drawn already: one element takes one recipe, in one Style.on";

// effect/ui folds ASCII case in an attribute's name, so `Style` and `CLASS` are the two sealed
// attributes too.
type SealedName<Name extends string, St extends string> = (Name extends `aria-${string}`
  ? keyof Html.AriaAttributes
  : Name) &
  (Lowercase<Name> extends "class" | "style"
    ? Wrong<Hint>
    : Lowercase<Name> extends `data-${St}`
      ? Wrong<Stated>
      : unknown);

type SealedValue<Name extends string> = Name extends keyof Html.AriaAttributes | "role"
  ? Html.Attributes[Name]
  : string | undefined;

type SealedAttributes<A, St extends string> = {
  readonly [Name in keyof A]: Lowercase<Name & string> extends "class" | "style"
    ? Wrong<Hint>
    : Lowercase<Name & string> extends `data-${St}`
      ? Wrong<Stated>
      : A[Name];
};

// The DOM properties that write the same two things.
type SealedProp<Name extends string> = Name &
  (Name extends "className" | "classList" | "style" ? Wrong<Hint> : unknown);

type SealedProps<A> = {
  readonly [Name in keyof A]: Name extends "className" | "classList" | "style"
    ? Wrong<Hint>
    : A[Name];
};

/** What marks a builder as sealed, for `Unsealed`. */
interface Marked {
  readonly "~strict-css/sealed": true;
}

/**
 * An element whose class and style are its recipe's. `class`, `style` and `forward` are still
 * methods, so the interface extends effect/ui's, and each takes an argument no value has: the
 * error at a call is the sentence. `St` is the names of the states its part writes, lowercase:
 * a `data-*` attribute of one is the part's to write too.
 *
 * @since 0.1.0
 * @category models
 */
export interface SealedElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
  in out St extends string = never,
>
  extends Html.Element<Msg, R, E, Node, Tag>, Marked {
  readonly "~With"?: SealedElement<Msg, R | this["~Add"], E, Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, R2> | View.ElementBuilder<Msg, R2, any, any>) &
      Wrong<Hooked>,
  ): View.WithRequirements<This, R2>;
  attr<Name extends string>(name: SealedName<Name, St>, value: SealedValue<Name>): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A, St>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: SealedProp<Name>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A>): this;
}

/**
 * `SealedElement`, for an element that takes no children.
 *
 * @since 0.1.0
 * @category models
 */
export interface SealedVoidElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
  in out St extends string = never,
>
  extends Html.VoidElement<Msg, R, E, Node, Tag>, Marked {
  readonly "~With"?: SealedVoidElement<Msg, R | this["~Add"], E, Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, R2> | View.ElementBuilder<Msg, R2, any, any>) &
      Wrong<Hooked>,
  ): View.WithRequirements<This, R2>;
  attr<Name extends string>(name: SealedName<Name, St>, value: SealedValue<Name>): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A, St>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: SealedProp<Name>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A>): this;
}

// effect/ui's own bound of an SVG builder's `attrs`, whose helper types it does not export.
type SvgValues<A> = {
  readonly [K in keyof A]: K extends keyof Html.AriaAttributes | "role"
    ? Html.Attributes[K]
    : string | undefined;
};

// `unknown` for a name the seal leaves to the element, and the sentence for one it holds.
type Held<Name extends string, St extends string> =
  Lowercase<Name> extends "class" | "style"
    ? Wrong<Hint>
    : Lowercase<Name> extends `data-${St}`
      ? Wrong<Stated>
      : unknown;

/**
 * `SealedElement`, for an SVG element: `h.svg`, `h.path`.
 *
 * @since 0.1.0
 * @category models
 */
export interface SealedSvgElement<
  Msg,
  R,
  Node,
  Tag extends Html.SvgTag,
  in out St extends string = never,
>
  extends Html.SvgElement<Msg, R, Node, Tag>, Marked {
  readonly "~With"?: SealedSvgElement<Msg, R | this["~Add"], Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, R2> | View.ElementBuilder<Msg, R2, any, any>) &
      Wrong<Hooked>,
  ): View.WithRequirements<This, R2>;
  attr<Name extends string>(
    name: (Name extends Html.SvgAttribute<Tag> ? Name : Html.SvgAttribute<Tag>) & Held<Name, St>,
    value: SealedValue<Name>,
  ): this;
  attrs<A extends SvgValues<A>>(
    attributes: A &
      SealedAttributes<A, St> &
      (string extends keyof A
        ? unknown
        : { readonly [K in Exclude<keyof A, Html.SvgAttribute<Tag>>]: never }),
  ): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: SealedProp<Name>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A>): this;
}

/**
 * A builder, sealed: an HTML or an SVG element of effect/ui, with the methods that write its
 * class or its style refused. Any other builder keeps its type and is marked, so a second
 * `Style.on` is refused; what it writes after is the runtime's to refuse.
 *
 * @since 0.1.0
 * @category models
 */
export type Sealed<B, St extends string = never> =
  B extends Html.Element<infer Msg, infer R, infer E, infer Node, infer Tag>
    ? SealedElement<Msg, R, E, Node, Tag, St>
    : B extends Html.VoidElement<infer Msg, infer R, infer E, infer Node, infer Tag>
      ? SealedVoidElement<Msg, R, E, Node, Tag, St>
      : B extends Html.SvgElement<infer Msg, infer R, infer Node, infer Tag>
        ? SealedSvgElement<Msg, R, Node, Tag, St>
        : B & Marked;

/**
 * `unknown` for a builder that is not drawn yet, and for a drawn one the sentence that says so.
 *
 * @since 0.1.0
 * @category models
 */
export type Unsealed<B> = B extends Marked ? Wrong<Again> : unknown;
