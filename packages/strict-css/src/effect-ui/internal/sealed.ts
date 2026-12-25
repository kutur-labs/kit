/**
 * The type of an element after `Style.on`: the builder it was, with every way to write its
 * class or its style refused by a sentence, through every method that returns the builder.
 *
 * Types only: nothing here reaches a bundle. The runtime's seal is in `../Style.ts`.
 */

import type { Wrong } from "../../internal/wrong.ts";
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

type Unread =
  "a sealed element's attributes are named by literals: a name the types cannot read could be its class, its style or a state of its part";

type Dataset =
  "a sealed element takes no dataset: a data-* attribute is written with attr, and a state of the part is the part's to write";

type Unfocusable =
  "this element removes its ring for its container's (Focus.delegated), and this attribute makes it take a focus of its own that no one sees: draw it with a Focus constructor, or leave its ring to the browser";

// The attributes and DOM properties that make an element take focus.
type Focusing = "tabindex" | "contenteditable";

// What the seal says of each name of a union, or never. effect/ui folds ASCII case in an
// attribute's name, so `Style` and `CLASS` are the two sealed attributes too. Distributive: of
// `flag ? "style" : "id"` one member is sealed, and the two together are no sealed name.
// A drawing that removes the ring for a container no `focus: { within }` names has the state
// `~unfocused` (`Drawing.Unfocused`): it takes no attribute that makes it take focus.
type Refused<Name extends string, St extends string> = Name extends unknown
  ? Lowercase<Name> extends "class" | "style"
    ? Hint
    : Lowercase<Name> extends `data-${St}`
      ? Stated
      : Lowercase<Name> extends Focusing
        ? "~unfocused" extends St
          ? Unfocusable
          : never
        : never
  : never;

// `unknown` for a name the seal leaves to the element, and the sentence for one it holds. A
// name that is `string`, or a pattern such as `data-${string}`, is an index signature as a
// record's key.
type Held<Name extends string, St extends string> =
  {} extends Record<Name, 1>
    ? Wrong<Unread>
    : [Refused<Name, St>] extends [never]
      ? unknown
      : Wrong<Refused<Name, St>>;

type SealedValue<Name extends string> = Name extends keyof Html.AriaAttributes | "role"
  ? Html.Attributes[Name]
  : string | undefined;

// A record typed with an index signature, as `Html.Attributes` is, names no attribute.
type SealedAttributes<A, St extends string> = {
  readonly [Name in keyof A]: Held<Name & string, St> extends Wrong<infer Said>
    ? Wrong<Said>
    : A[Name];
};

// The DOM properties that write the same things. `dataset` writes every `data-*` attribute.
type RefusedProp<Name extends string, St extends string> = Name extends
  | "className"
  | "classList"
  | "style"
  ? Hint
  : Name extends "dataset"
    ? Dataset
    : Lowercase<Name> extends Focusing
      ? "~unfocused" extends St
        ? Unfocusable
        : never
      : never;

type HeldProp<Name extends string, St extends string> =
  {} extends Record<Name, 1>
    ? Wrong<Unread>
    : [RefusedProp<Name, St>] extends [never]
      ? unknown
      : Wrong<RefusedProp<Name, St>>;

type SealedProps<A, St extends string> = {
  readonly [Name in keyof A]: HeldProp<Name & string, St> extends Wrong<infer Said>
    ? Wrong<Said>
    : A[Name];
};

/**
 * The hook that seals an element, as a sealed element's type holds it. No value a program makes
 * has the type, so a record with no hooks, or with a list of its own, is no part of a sealed
 * element: `copyInto(drawn, { hooks: undefined })` is a type error where `copyInto` is typed by
 * the element it writes. The run freezes the list.
 */
type Seal = View.Forward & { readonly "~strict-css/seal": true };

type Hooks = readonly [Seal, ...ReadonlyArray<View.Forward>];

/** What marks a builder as sealed. */
interface Marked {
  readonly "~strict-css/sealed": true;
}

/** The states of a sealed element's part, to read off any of the three interfaces below. */
export interface Stateful<in out St extends string> {
  readonly "~strict-css/states"?: (_: St) => St;
}

/**
 * What the element a part is given requires, and no other element does. `Button` of
 * effect/ui/kit returns no type of its argument's but `ButtonElement<Msg, R>`, with the
 * requirements it infers from the element. So what such a component returns requires `Lent`
 * where it is the element it was given, and `h.span` or an element drawn before does not.
 * `Sealed` takes it off again.
 *
 * A parent has its children's requirements, which effect/ui reads off a child's builder brand
 * (`Own` below). A sealed element's leaves `Lent` out, and so does its public `~R`, so an element that holds the lent one does not require it:
 * `h.button.children(lent)` is told from `Button(h, { element: lent })`, whose requirements are
 * inferred from the whole element. A part that is generic in its builder returns the sealed
 * type it was given, which is the lent one by `Borrowed`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Lent {
  readonly "~strict-css/lent": true;
}

/**
 * What a drawn element requires, and no element that holds it: a parent reads its children's
 * requirements off their builder brand, which leaves this out. A component of effect/ui/kit that is given an
 * element returns its own type with the requirements it infers from the whole element, this
 * one among them. So `Button(h, { element: drawn })` requires what no view provides, and the
 * view that holds it does not type-check: such a component is given as `part`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Drawn {
  readonly "~strict-css/drawn": "a drawn element is not given to a component of effect/ui/kit: the component is the part option of Style.on";
}

/**
 * A state no part has: what the element lent to a part has for its states, and no element that
 * holds it. A part of effect/ui/kit that is generic in its builder returns the type it was given,
 * and so does a function that chains the element's own methods.
 *
 * @since 0.1.0
 * @category models
 */
export type Borrowed = "~lent";

/**
 * What the `lend` option of `Style.on` names: the element a part is given, and no other. A drawn
 * element has its recipe's states, and one `h` makes is not sealed.
 *
 * @since 0.1.0
 * @category models
 */
export interface Lending extends Marked, Stateful<Borrowed> {}

/**
 * The element a part is given: sealed, as a drawn one is, and marked as lent.
 *
 * @since 0.1.0
 * @category models
 */
export type Lend<B> =
  B extends Html.Element<infer Msg, infer R, infer E, infer Node, infer Tag>
    ? SealedElement<Msg, R | Lent, E, Node, Tag, Borrowed>
    : B extends Html.VoidElement<infer Msg, infer R, infer E, infer Node, infer Tag>
      ? SealedVoidElement<Msg, R | Lent, E, Node, Tag, Borrowed>
      : B extends Html.SvgElement<infer Msg, infer R, infer Node, infer Tag>
        ? SealedSvgElement<Msg, R | Lent, Node, Tag, Borrowed>
        : B & Marked & Stateful<Borrowed> & { readonly "~R"?: (_: never) => Lent };

// The requirements effect/ui reads off a child for its parent: the element's, less the marks an
// element alone carries. See `Lent` and `Drawn`.
type Own<R> = Exclude<R, Lent | Drawn>;

// effect/ui reads them off a protected member of its builder classes. Only a class derived from
// the member's own may narrow it, so each sealed interface below extends such a class. Declared
// for the types alone: no such class exists when the program runs.
declare abstract class OwnedElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
> extends Html.Element<Msg, R, E, Node, Tag> {
  protected readonly "~effect/ui/View/BuilderR": Own<R>;
}

declare abstract class OwnedVoidElement<
  out Msg,
  out R,
  in out E,
  in out Node,
  out Tag extends string,
> extends Html.VoidElement<Msg, R, E, Node, Tag> {
  protected readonly "~effect/ui/View/BuilderR": Own<R>;
}

// effect/ui's SVG element is an interface, which a class cannot extend, so this class takes it
// as its own interface does. A function generic in the requirements of an `Html.SvgElement` so
// infers `Own<R>` from a drawn one and not `Drawn`; no component of effect/ui/kit takes one.
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging, eslint/no-unused-vars -- declared for the types alone, as effect/ui's `ElementBuilder` is: no instance is made that could lack a member. Merged declarations take the same type parameters
declare abstract class OwnedSvgElement<Msg, R, Node, Tag extends Html.SvgTag> {
  protected readonly "~effect/ui/View/BuilderR": Own<R>;
}

// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- see the class
interface OwnedSvgElement<Msg, R, Node, Tag extends Html.SvgTag> extends Html.SvgElement<
  Msg,
  R,
  Node,
  Tag
> {}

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
  extends OwnedElement<Msg, R, E, Node, Tag>, Marked, Stateful<St> {
  // The same requirements where a public type reads them.
  readonly "~R"?: (_: never) => Own<R>;
  readonly hooks: Hooks;
  readonly "~With"?: SealedElement<Msg, R | this["~Add"], E, Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, any> | View.BuilderRef<Msg, any>) &
      Wrong<Hooked>,
  ): View.WithRequirements<This, R2>;
  attr<Name extends string>(
    // Written in place: beside a union of names the compiler prints an alias by its name, and
    // the sentence is not in the error.
    name: (Name extends `aria-${string}` ? keyof Html.AriaAttributes : Name) & Held<Name, St>,
    value: SealedValue<Name>,
  ): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A, St>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: Name & HeldProp<Name, St>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A, St>): this;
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
  extends OwnedVoidElement<Msg, R, E, Node, Tag>, Marked, Stateful<St> {
  // The same requirements where a public type reads them.
  readonly "~R"?: (_: never) => Own<R>;
  readonly hooks: Hooks;
  readonly "~With"?: SealedVoidElement<Msg, R | this["~Add"], E, Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, any> | View.BuilderRef<Msg, any>) &
      Wrong<Hooked>,
  ): View.WithRequirements<This, R2>;
  attr<Name extends string>(
    // Written in place: beside a union of names the compiler prints an alias by its name, and
    // the sentence is not in the error.
    name: (Name extends `aria-${string}` ? keyof Html.AriaAttributes : Name) & Held<Name, St>,
    value: SealedValue<Name>,
  ): this;
  attrs<A extends Html.Attributes>(attributes: A & SealedAttributes<A, St>): this;
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the signature is effect/ui's `prop`, which takes any value: the seal narrows its name alone
  prop<Name extends string>(name: Name & HeldProp<Name, St>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A, St>): this;
}

// effect/ui's own bound of an SVG builder's `attrs`, whose helper types it does not export.
type SvgValues<A> = {
  readonly [K in keyof A]: K extends keyof Html.AriaAttributes | "role"
    ? Html.Attributes[K]
    : string | undefined;
};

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
  extends OwnedSvgElement<Msg, R, Node, Tag>, Marked, Stateful<St> {
  // The same requirements where a public type reads them.
  readonly "~R"?: (_: never) => Own<R>;
  readonly hooks: Hooks;
  readonly "~With"?: SealedSvgElement<Msg, R | this["~Add"], Node, Tag, St>;
  class(...tokens: ReadonlyArray<Html.ClassToken> & Wrong<Hint>): this;
  style(style: Html.Style & Wrong<Hint>): this;
  forward<This, R2 = never>(
    this: This,
    place: ((
      node: View.WithRequirements<This, never>,
      // oxlint-disable-next-line typescript/no-explicit-any -- effect/ui's own signature of `forward`
    ) => View.Element<Msg, any> | View.BuilderRef<Msg, any>) &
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
  prop<Name extends string>(name: Name & HeldProp<Name, St>, value: unknown): this;
  props<A extends Readonly<Record<string, unknown>>>(properties: A & SealedProps<A, St>): this;
}

/**
 * A builder, sealed: an HTML or an SVG element of effect/ui, with the methods that write its
 * class or its style refused. Any other builder keeps its type and is marked; what it writes
 * after is the runtime's to refuse.
 *
 * @since 0.1.0
 * @category models
 */
export type Sealed<B, St extends string = never, Add = never> = Sealing<B, St, Add>;

/**
 * What the element `wrap` is given requires, and so every element that holds it. A marker of its
 * own: an element drawn around it, whose part was lent an element too, has `Lent` taken off
 * again, and still says that it holds this one.
 *
 * @since 0.1.0
 * @category models
 */
export interface Placement {
  readonly "~strict-css/placement": true;
}

/**
 * The element `wrap` is given: the drawn one, which requires `Placement`.
 *
 * @since 0.1.0
 * @category models
 */
export type Placing<B, St extends string = never> = Sealing<B, St, Placement>;

type Sealing<B, St extends string, Add> =
  // An element that is sealed already, as the one a part was given: its parameters are read off
  // the same interface, where reading them off effect/ui's own compares every member of both.
  B extends SealedElement<infer Msg, infer R, infer E, infer Node, infer Tag, infer _St>
    ? SealedElement<Msg, Exclude<R, Lent> | Add | Drawn, E, Node, Tag, St>
    : B extends SealedVoidElement<infer Msg, infer R, infer E, infer Node, infer Tag, infer _St>
      ? SealedVoidElement<Msg, Exclude<R, Lent> | Add | Drawn, E, Node, Tag, St>
      : B extends SealedSvgElement<infer Msg, infer R, infer Node, infer Tag, infer _St>
        ? SealedSvgElement<Msg, Exclude<R, Lent> | Add | Drawn, Node, Tag, St>
        : B extends Html.Element<infer Msg, infer R, infer E, infer Node, infer Tag>
          ? SealedElement<Msg, Exclude<R, Lent> | Add | Drawn, E, Node, Tag, St>
          : B extends Html.VoidElement<infer Msg, infer R, infer E, infer Node, infer Tag>
            ? SealedVoidElement<Msg, Exclude<R, Lent> | Add | Drawn, E, Node, Tag, St>
            : B extends Html.SvgElement<infer Msg, infer R, infer Node, infer Tag>
              ? SealedSvgElement<Msg, Exclude<R, Lent> | Add | Drawn, Node, Tag, St>
              : [Add] extends [never]
                ? B & Marked
                : B & Marked & { readonly "~R"?: (_: never) => Add };
