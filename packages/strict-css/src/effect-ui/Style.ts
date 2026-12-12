/**
 * The binding for effect/ui: a recipe or a look onto an element. The one module of the package
 * an effect/ui view imports to draw.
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
 * What is drawn is `Drawing.make`'s: the class, the inline declarations of the dynamic props,
 * and the two expressions of the part's contract. This module writes the first two to the
 * element and holds the element to all four. What a drawn element is built with is its
 * recipe's, and anything else is a `StyleError` where effect/ui builds the element, in a page
 * and in a server's render:
 *
 * - its class is the classes the recipe and the override come to, and no other;
 * - its inline style declares the recipe's dynamic properties and what the contract of its part
 *   says the part writes, and no other property;
 * - a state of its part is as the function given as `part` wrote it, where it was applied or in
 *   a hook it set, and no later write changed it.
 *
 * The class and the inline style are written by the element's own `forward` hook, on the node
 * effect/ui draws: no builder holds them. The hook checks what effect/ui is about to draw,
 * whatever wrote it: a method, a function generic in its builder, another hook, or a part of
 * effect/ui/kit applied after, whose layer holds tokens of its own. What reaches a builder by
 * reflection or through its fields is outside what the package refuses (README, Limitations).
 *
 * The reasons of a `StyleError` this module throws:
 *
 * - `NotBare`: what `h` holds under the tag has a `forward` hook, which a record made by hand
 *   can give: a part of effect/ui/kit is given as `part`. Or `part` returned anything but the
 *   element it was given: what is no element, another element, or the given one with a class
 *   or a style written to it. Or `lend` names no element of a part that is running.
 * - `Resealed`: the element was built with a class written to it; with an inline style that
 *   declares more than what its part's contract says the part writes; or with a state of the
 *   part written, changed or taken off after `part` returned. However it was written: by a
 *   method, a function generic in its builder, a `forward` hook or in a layer. It says the class
 *   and the inline style that were written. Also an element built by anything but its own hook:
 *   one its part did not return, or one built inside its part, before it is drawn.
 * - `Unplaced`: `wrap` returned an element that does not hold the drawn one, as it was built
 *   while `wrap` ran.
 *
 * effect/ui keeps a view that threw out of the page and lists the error in a server render's
 * `failures`: the render itself does not fail. `@kutur-kit/strict-css/effect-ui/Render` fails
 * it.
 *
 * @since 0.1.0
 */

import type * as Drawing from "../Drawing.ts";
import type { Wrong } from "../internal/wrong.ts";
import type {
  Borrowed,
  Lend,
  Lending,
  Lent,
  Placement,
  Placing,
  Sealed,
} from "./internal/sealed.ts";

import * as HtmlHead from "effect/ui/html/HtmlHead";
import * as View from "effect/ui/View";

import { make, matches } from "../Drawing.ts";
import { none } from "../internal/none.ts";
import { fail } from "../StyleError.ts";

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

type Given = Readonly<Record<string, string | number | boolean | undefined>>;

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
interface Typed extends Omit<Loose, "props" | "part" | "wrap" | "lend"> {
  // A recipe with no props is given a sentence in their place, which no value is.
  readonly props?: unknown;
  readonly part?: ((element: never) => Returned) | undefined;
  readonly wrap?: ((drawn: never) => Builder) | undefined;
  readonly lend?: Lending | undefined;
}

type Builder = View.ElementBuilder<unknown, unknown, unknown, unknown>;

type Built = View.Element<unknown, unknown>;

type Attrs = Builder["elementAttrs"];

type Fields = Attrs | Builder["elementProps"];

// `dataset` is the DOM property that writes every `data-*` attribute, a part's states among them.
const sealed = /^(class(name|list)?|style|dataset)$/i;

// Whether `fields` holds a name at all, or with `kept` a sealed name with another value than
// `kept` has: a class, a style, or a state attribute of the part, which is the part's to write.
// `but` is a name left out: the inline style, where a part wrote it.
// `undefined` for no: a second `return` is nine bytes of every page.
const written = (
  fields: Fields,
  kept?: Fields,
  states?: RegExp,
  but?: string | false,
): true | undefined => {
  for (const name in fields) {
    // The values first: the expressions are read for a name whose value differs, and most
    // elements are built with none.
    if (
      !kept ||
      (fields[name] !== kept[name] && name !== but && (sealed.test(name) || matches(states, name)))
    ) {
      return true;
    }
  }

  return undefined;
};

// A copy of a builder with its hooks, and with the record of its attributes where that is given.
const copied = (
  builder: Builder,
  fields: {
    readonly hooks: ReadonlyArray<CallableFunction> | undefined;
    readonly elementAttrs?: Attrs;
  },
): Builder =>
  // SAFETY: `View.withFields` types the fields a chain writes, and the hooks are no such field.
  View.withFields(builder, fields as never);

// The element a running `part` was given: what `lend` names. One at a time, as a part is a
// call: a part that draws an element with a part of its own puts this back when that returns.
let lending: Builder | undefined;

// --- What a view writes -------------------------------------------------------------------------

/**
 * The options of `Style.on`.
 *
 * - `props`: the recipe's props, every one named: a prop left to its default is written
 *   `undefined`. A variant added to a recipe is then an error in each view that gives it props.
 *   A recipe whose every variant may be left out is also drawn with no props, and its defaults.
 * - `override`: the caller's override, made with `Part.override` for the recipe's contract. A
 *   component passes its `style` option here.
 * - `part`: what a part or a component of effect/ui/kit does to the element. It is given the
 *   element `h` makes, before the seal, and returns that element: another one is `NotBare` in
 *   every build, and a type error wherever its type tells it from the one given.
 * - `wrap`: places the drawn element in another (a portal, a positioner), or gives it children
 *   after its caller's (a trigger's chevron). It is given the element sealed, with what its
 *   caller chained, and what it writes to the element's class, style or states is refused. It
 *   returns an element that holds the drawn one among its children, at any depth, or the drawn
 *   one: another is a type error and an `Unplaced`. What it puts beside the element is
 *   required by the element `Style.on` returns: a service of a child, a command of a component.
 * - `lend`: the element a part is given, named inside that part: what is drawn is an element
 *   the part takes beside its own, as a scrollbar takes its thumb. The part that takes it writes
 *   its states over the element's. An element no part took is sealed as any other.
 *
 * @since 0.1.0
 * @category models
 */
export type Options<R, B, Pt, P = Drawing.Props<R>, Wr = Outer, Fc = never> = Drawing.Options<
  R,
  P
> & {
  readonly lend?: Lending | undefined;
  /**
   * The drawing that shows this element's focus around it, where its own look removes the
   * browser's ring: a field's frame, whose outline is drawn by `Cond.focusWithin`. Nothing
   * reads it where the element is drawn; the types hold it to a drawing that shows a focus.
   */
  readonly focus?: { readonly within: Fc & Drawing.ShowsFocus<Fc> } | undefined;
  readonly part?: (Pt & Returns<Pt, B>) | undefined;
  // Where the part draws nothing there is nothing to place, and `wrap` is not called.
  readonly wrap?:
    | ((
        drawn: Placing<NonNullable<Made<NoInfer<Pt>, NoInfer<B>>>, Drawing.States<R>>,
      ) => Wr & Places<Wr>)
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

// What `wrap` returns: effect/ui's own bound for a builder of any message and requirement.
// oxlint-disable-next-line typescript/no-explicit-any -- the four parameters are invariant or contravariant in turn, so no other bound takes every builder
type Outer = View.ElementBuilder<any, any, any, any>;

// What can be drawn on: a builder of effect/ui, by the two fields the runtime reads first.
type Drawable = Pick<Builder, "tag" | "elementAttrs">;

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

type Drawn<Pt, B, R, Wr = never, Fc = never, P = Drawing.Props<R>> =
  Made<Pt, B> extends infer D
    ? D extends Unheld
      ? never
      : D extends undefined
        ? undefined
        : Sealed<D, Drawing.States<R> | Drawing.Unfocused<R, Fc, P>, Brought<Wr>>
    : never;

// What the element `wrap` returns requires beside the drawn one: a service of a child `wrap`
// puts next to it, a command of a component it places the element in. The drawn element is
// built into what `wrap` returns, so its view requires the same. `Placement` is the drawn
// element's own, and no view provides it.
type Brought<Wr> = [Wr] extends [never]
  ? never
  : 0 extends 1 & Wr
    ? never
    : [Wr] extends [{ readonly "~R"?: (_: never) => infer Rq }]
      ? Exclude<Rq, Placement>
      : never;

// What a tag is inferred against: the names of `h`, which an editor offers, or any other text.
// `Held` answers a name that is no element of `h` with a sentence. The names are not held to
// the elements here: asking each member of `h` whether it is one, for every `h`, was a fifth of
// what an app's views cost to check.
type Tag<H> = (keyof H & string) | (string & {});

// The tags of what is drawn: the one given, and the one the element `h` makes for it says it is,
// so that a record of elements keyed by other names is held as `h` is.
type Tags<H, T> = T | TagOf<At<H, T>>;

// What a drawing of a tag owes a reader: the colors the engine draws where no look does, and
// then a focus shown where the look removes the ring. One sentence at a time: two sentences
// intersected are cut to `Wrong<...>` where the compiler prints them.
type Owed<T, R, Fc, P = Drawing.Props<R>> =
  Drawing.Filled<T, R> extends Wrong<infer Said> ? Wrong<Said> : Drawing.Ringed<T, R, Fc, P>;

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
  const P extends Drawing.Props<R> = Drawing.Props<R>,
  // No bound: what failed one would be inferred as the bound, whose requirements are `any`.
  Wr = never,
  Fc = never,
>(
  h: H & Vocabulary<H>,
  tag: T & Held<H, T> & Owed<Tags<H, T>, NoInfer<R>, NoInfer<Fc>, NoInfer<P>>,
  recipe: Drawing.Drawable<R>,
  options: Options<R, NoInfer<Given_<At<H, T>>>, Pt, P, Wr, Fc>,
): Drawn<Pt, Given_<At<H, T>>, R, Wr, Fc, P>;
export function on<H, const T extends Tag<H>, R>(
  h: H & Vocabulary<H>,
  tag: T & Held<H, T> & Owed<Tags<H, T>, NoInfer<R>, never, {}>,
  recipe: Drawing.Defaulted<R>,
): Drawn<NoPart<At<H, T>>, At<H, T>, R>;
export function on(
  h: Readonly<Record<string, Builder | undefined>>,
  tag: string,
  given: Drawing.Target,
  options: Typed = none,
) {
  // First, as it refuses what is no look or recipe, a prop that is no case and an override the
  // contract does not take: nothing below reads an element for a drawing that is none.
  // SAFETY: the signatures above hold what is drawn to one look or one recipe, and the props
  // and the override to that recipe's, which the implementation's own does not say.
  const [drawn, style, states, writes] = make(given as never, options as never);
  // SAFETY: the signatures above hold `part` and `wrap` to the element `h` makes for the tag,
  // which no one type of `Loose` says.
  const { part, wrap, lend } = options as Loose;
  // No class at all for a recipe that draws nothing: an empty attribute is still an attribute.
  const classes = drawn || undefined;
  // SAFETY: the signatures above hold the tag to an element of `h`.
  const made = h[tag] as Builder;
  const notBare = () => fail("NotBare", { tag });

  // An element with a hook of its own, which a record made by hand can hold under the tag: the
  // seal's hooks would take its place. A class, a style or a state written to the element
  // before is refused where it is built. An element is lent by the part that is running, and
  // by no other code.
  if (made.hooks || (lend && lend !== lending)) return notBare();

  // What was written to the element in place of its recipe's.
  const resealed = (held: Partial<Attrs>) =>
    fail("Resealed", { tag, class: held["class"], style: held["style"] });

  // The node `finish` made last: none since `wrap` was called, until the element is built.
  let issued: Built | undefined;

  // Whether a node is the drawn element or holds it: a hook of a part puts a field's control
  // in an element beside its hidden input, and `wrap` places the element in another. A part
  // of effect/ui/kit also copies the node it built with attributes of its own, and the copy is
  // read as the node was written: the recipe's class and no other, the dynamic properties and
  // then what the contract says the part writes, and no class or style under another spelling
  // or as a DOM property.
  const holds = (node: View.Node<unknown, unknown>): boolean | undefined => {
    // SAFETY: a node that is no element has no attributes, and is read as one that has none.
    const { attrs, props: properties = none, children } = node as Partial<Built>;
    const inline = attrs?.["style"];
    const rest = (inline ?? style).replace(style, "");

    return (
      node === issued ||
      (attrs &&
        attrs["class"] === classes &&
        !written(attrs, { class: classes, style: inline }) &&
        !written(properties, none) &&
        (!rest || matches(writes, rest))) ||
      children?.some(holds)
    );
  };

  // The hooks the part set, after `finish`: none for an element whose part set no hook.
  let kept: Builder["hooks"];
  // What the element held where it was sealed: the states its part wrote.
  let own: Fields = none;
  // What `finish` holds the element's record to: that, or what `enter` read of it before the
  // part's hooks ran.
  let seen = own;
  let owned = made.owned;
  // Whether `enter` is building the element: `finish` builds nothing outside it.
  let open: boolean | undefined;

  // Whether a part took the element while the part it was lent by ran: effect/ui gives an
  // element a new list of layers where a part is applied. That part wrote its states over the
  // element's, and what it wrote is held as what the hooks of a part write.
  const taken = (node: Builder) => lend && lend === lending && node.owned !== owned;

  // Whether a class or a style was written, under any spelling, or a state was written, taken
  // off or changed since the element was sealed. Read both ways, so a state taken off is met
  // as one that was changed.
  const changed = (now: Fields) => written(now, own, states) || written(own, now, states);

  // The one place the recipe's class and inline style are written: on the node effect/ui
  // draws, where it is built. No builder holds them.
  const finish = (node: Builder): Built => {
    // The node is written to below: it was made by this call, and no other code holds it yet.
    const built: Built & { attrs: Attrs } = open ? View.build(node, []) : resealed(none);

    open = false;

    // After the hooks of a part the record is one made of what `enter` read, which holds the
    // tokens of the element's layers: effect/ui would read those a second time.
    const attrs = (built.attrs = { ...(kept ? node.elementAttrs : built.attrs) });
    const inline = attrs["style"];

    if (
      written(built.props, none) ||
      // What a part's hooks or a part that took the element wrote is the part's: its states,
      // and the inline declarations its contract lists.
      (kept || taken(node) ? written(attrs, seen, undefined, "style") : changed(attrs)) ||
      // A recipe carries the expression the part's declarations must match.
      (inline && !matches(writes, inline))
    ) {
      resealed(attrs);
    }

    // The dynamic properties, then what the part wrote.
    if (style) attrs["style"] = inline ? `${style};${inline}` : style;

    // The class first: every drawn element's tag is then followed by the same text, which a
    // page's compression reads. It is 2,171 bytes of the gallery's 44 pages, gzipped.
    if (classes) built.attrs = { class: classes, ...attrs };

    return (issued = built);
  };

  // The element's one hook, as its caller holds it. It gets what the caller's chain made of
  // the element: every write since `Style.on` returned, by a method, a helper, to the record
  // itself or in a layer. With hooks of a part it first builds the element without them and
  // reads that once: a class or a style written, or a state that is not as the part left it,
  // is refused. Then it builds the element with the part's hooks and the record it read: what
  // the hooks write is the part's, and `finish` runs after them.
  const enter = (node: Builder): Built => {
    open = true;

    if (!kept) return finish(node);

    const now = View.build(copied(node, { hooks: undefined }), []).attrs;

    if (!taken(node) && changed(now)) resealed(now);

    seen = now;

    // The part's hooks are the ones kept here, whatever list the builder came with.
    const built = View.build(copied(node, { hooks: kept, elementAttrs: now }), []);

    // A hook that built another element in the element's place, or returned a copy of it with
    // another class, gave no node that fits.
    return holds(built) ? built : resealed(built.attrs);
  };

  // The drawn element: `from` with `enter` as its hook, and after it the hook that places
  // what `wrap` returns. effect/ui copies a builder with the list it holds, so each copy a
  // caller chains holds this one.
  const sealing = (from: Builder) =>
    copied(from, {
      hooks: wrap
        ? [
            enter,
            (node: Builder) => {
              issued = undefined;

              // What `wrap` returns is built here, and the drawn element with it: an element
              // that does not hold it, or holds one drawn before, built no drawn element here.
              const outer = View.toNode(wrap(node));

              return issued ? outer : fail("Unplaced", { tag });
            },
          ]
        : [enter],
    });

  if (!part) return sealing(made);

  // The element is lent to a part with `finish` as its first hook. effect/ui copies a builder
  // for every write and keeps the hooks it holds first, in a part of the kit too. So what a
  // part returns is the element it was lent where its first hook is this call's: no other
  // element has it, and one that holds the lent element among its children has hooks of its
  // own.
  const lent = copied(made, { hooks: [finish] });
  const outer = lending;

  lending = lent;

  let returned: Builder | undefined;

  try {
    returned = part(lent);
  } finally {
    // Also where the part threw: a view that caught the error has no part running.
    lending = outer;
  }

  // An element its part did not draw is built by no one: `finish` builds only inside `enter`.
  if (!returned) return undefined;

  // What is no builder has no hooks. The class and the style are the recipe's: a part of
  // effect/ui/kit writes neither to the builder. Its class is a layer's and its inline style
  // is written where the element is built, and `finish` reads both there.
  const hooks = returned.hooks;

  seen = own = returned.elementAttrs;

  // The states the part wrote are held as its own from here: one the element came with, from a
  // record for `h`, was written by no part.
  if (hooks?.[0] !== finish || written(own, none) || written(made.elementAttrs, none, states)) {
    return notBare();
  }

  if (hooks.length > 1) kept = hooks;

  owned = returned.owned;

  return sealing(returned);
}

// What the two below are given, as their bodies read it.
// `<html>`'s drawing sets the size of `rem`, which it holds (`Drawing.RootSized`), and draws the
// ground, no surface (`Drawing.Grounded`).
type Head<Entry, Root extends boolean = false> = <
  R,
  const P extends Drawing.Complete<R> = Drawing.Complete<R>,
>(
  recipe: R &
    Drawing.One<R> &
    Drawing.Static<R> &
    (Root extends true ? Drawing.RootSized<R> & Drawing.Grounded<R> : unknown),
  // Held to the recipe's props as `on` holds them: also where they come in a variable.
  ...props: [keyof Drawing.Props<R>] extends [never]
    ? []
    : {} extends Drawing.Props<R>
      ? [props?: Drawing.Held<R, P>]
      : [props: Drawing.Held<R, P>]
) => Entry;

// The head has no inline style to hold a dynamic prop's number: `Head`'s types refuse a recipe
// that has one.
const head =
  <Entry>(entry: (classes: string) => Entry) =>
  (recipe: never, props?: Given): Entry =>
    // SAFETY: `Head` holds the props to the recipe's.
    entry(make(recipe, { props } as never)[0]);

/**
 * A recipe or a look for `<html>`: an entry for the document's head.
 *
 * @since 0.1.0
 * @category head
 */
export const htmlClass: Head<HtmlHead.HtmlClass, true> =
  // SAFETY: a look and a recipe are opaque. Each is the list `Drawing.make` reads, or is refused.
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
