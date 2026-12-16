/**
 * A recipe or a look, drawn for some props: the class, the inline declarations, and what the
 * part's contract lets the part write on the element. What a renderer's binding is made of.
 *
 * ```ts
 * const [classes, style, states, writes] = Drawing.make(button, { props, override })
 * ```
 *
 * `make` is a pure function of what a style module exports and what a view gives: it reads no
 * element and knows no renderer. A binding writes `classes` and `style` to the element it
 * makes, and holds what else is written there to `states` and `writes`.
 * `@kutur-kit/strict-css/effect-ui/Style` is one binding.
 *
 * A recipe is `[base, allowed, defaults, tables, dynamic, states, writes]`: the classes every
 * combination has, the expression a caller's whole override must match, the case of each variant
 * left out, a table for each set of variants that decide a key together, the dynamic properties,
 * the expression that names the state attributes its part writes, and the expression the part's
 * share of the inline style must match. A table is the variants it reads and, under their cases,
 * the classes. A look is `[base]`. Drawing is one own-property read a variant: nothing is merged,
 * split or remembered.
 *
 * `Recipe.make` and `Look.make` give exactly these values, so a view draws the same with the
 * style modules run as they are (Node, Vitest) and with them compiled to literals by a build.
 * It refuses the same in every build. Each is marked where it is made or declared (`compiled`),
 * and nothing else is drawn: a list of the same shape written by a program is `Uncompiled`.
 *
 * It is a module of its own and no function of `Recipe`: `Recipe` is what a style module
 * imports, with the property table and the registry behind it, and a build leaves none of that
 * in a view's bundle. This module, `Override` and `StyleError` are all of the package a
 * compiled bundle holds, before its binding.
 *
 * @since 0.1.0
 */

import type * as Contrast from "./Contrast.ts";
import type { Frames } from "./Css.ts";
import type * as Focus from "./Focus.ts";
import type { CompareNumber, Plain } from "./internal/decimal.ts";
import type { Wide } from "./internal/properties.ts";
import type { IsUnion, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type * as Part from "./Part.ts";
import type * as Recipe from "./Recipe.ts";
import type * as Surface from "./Surface.ts";

import { mark, marked, type Marked } from "./internal/drawable.ts";
import { none } from "./internal/none.ts";
import { fail } from "./StyleError.ts";

// --- What a compiled module holds ---------------------------------------------------------------

type Given = Readonly<Record<string, string | number | boolean | undefined>>;

// A table's rows: the classes, under one name for each of its variants' cases.
interface Nested {
  readonly [name: string]: Rows;
}

type Rows = string | Nested;

type Table = readonly [variants: ReadonlyArray<string>, rows: Rows];

// A look or a recipe is marked, or `make` refuses it: see `internal/drawable.ts`.
type Compiled = Marked &
  readonly [
    base: string,
    // A build writes an expression.
    allowed?: RegExp,
    defaults?: Given,
    tables?: ReadonlyArray<Table>,
    dynamic?: Readonly<Record<string, readonly [property: string, unit: string]>>,
    states?: RegExp,
    writes?: RegExp,
  ];

// What `make` is given, as its body reads it: its types hold a view to more.
interface Loose {
  readonly props?: Given | undefined;
  readonly override?: string | undefined;
}

// --- What a view gives --------------------------------------------------------------------------

/**
 * What is drawn: a recipe, or a look that reads no fact.
 *
 * @since 0.1.0
 * @category models
 */
export type Target = Recipe.Any | Look.Free;

/**
 * The props a recipe is drawn with. A look has none.
 *
 * @since 0.1.0
 * @category models
 */
export type Props<R> = R extends Recipe.Any ? Recipe.Props<R> : {};

type OverrideFor<R> = R extends Recipe.Any ? Recipe.Override<R> : undefined;

// The props given, held to the recipe's: a prop the recipe does not have is a sentence, also
// where the props come in a variable and TypeScript's own excess check is off.
type Exact<P, R> = {
  readonly [K in keyof P]: K extends keyof Props<R>
    ? Props<R>[K]
    : Wrong<`"${K & string}" is not a prop of this recipe`>;
};

// The props that are written: one given as `undefined` is written, one left out is not.
type Written<P> = { readonly [K in keyof P]-?: {} extends Pick<P, K> ? never : K }[keyof P];

type Named<P, R> = [Exclude<keyof Props<R>, Written<P>>] extends [never]
  ? unknown
  : WrongKeys<
      "these props of the recipe are not given: name each, `undefined` for its default",
      Exclude<keyof Props<R>, Written<P>> & string
    >;

/**
 * Every prop of a recipe, named: one left to its default is written `undefined`. What a view
 * that builds its props apart from the call that draws them annotates them with.
 *
 * @since 0.1.0
 * @category models
 */
export type Complete<R> = { readonly [K in keyof Props<R>]-?: Props<R>[K] };

/**
 * The props given for the recipe `R`, as a signature holds them: each a prop of the recipe, and
 * every prop of the recipe named. `P` is the type of what was given, inferred as `const`.
 *
 * @since 0.1.0
 * @category models
 */
export type Held<R, P> = P & Exact<P, R> & Named<P, R>;

/**
 * What a recipe is drawn with.
 *
 * - `props`: the recipe's props, every one named: a prop left to its default is written
 *   `undefined`. A variant added to a recipe is then an error in each view that gives it props.
 *   A recipe whose every variant may be left out is also drawn with no props, and its defaults.
 * - `override`: the caller's override, made with `Part.override` for the recipe's contract. A
 *   component passes its `style` option here.
 *
 * @since 0.1.0
 * @category models
 */
export type Options<R, P = Props<R>> = ([keyof Props<R>] extends [never]
  ? { readonly props?: Wrong<"this recipe has no props: leave props out"> | undefined }
  : {} extends Props<R>
    ? { readonly props?: Held<R, P> | undefined }
    : { readonly props: Held<R, P> }) & {
  readonly override?: OverrideFor<R>;
};

/**
 * `unknown` where `R` is one recipe or one look, and a sentence where it is not. Of
 * `flag ? a : b` the props of neither are checked, and what is neither is named: `R` has no
 * bound, since a value that failed one would be reported as "not assignable to Target" and
 * nothing more.
 *
 * @since 0.1.0
 * @category models
 */
export type One<R> =
  IsUnion<R> extends true
    ? Wrong<"what is drawn is one recipe or one look, and this is one of several: make the choice a variant of one recipe">
    : [R] extends [Recipe.Any]
      ? unknown
      : [R] extends [Look.Any]
        ? [R] extends [Look.Free]
          ? Look.InactiveAtRest<Look.FieldsOf<R>>
          : [R] extends [Look.Bounded<string, `~dynamic:${string}`>]
            ? Wrong<"this look reads a dynamic property: a recipe that lists it under `dynamic` draws it, and its view gives the number">
            : Wrong<"this look reads a state or a custom property of a part, or was widened to Look.Any: a recipe made for that part draws it">
        : [R] extends [Part.Part<infer _K, infer _S, infer _W, infer _G>]
          ? Wrong<"a contract is not drawn: draw the recipe made with it">
          : [R] extends [Part.Override<string, string, string>]
            ? Wrong<"an override is drawn over a recipe: it is the override option, beside the recipe's props">
            : Wrong<"what is drawn is a recipe or a look made in a style module">;

/**
 * What is drawn with options, as a parameter: `R`, or the sentence alone. Beside a union of two
 * recipes the compiler prints the recipes and cuts the sentence off.
 *
 * @since 0.1.0
 * @category models
 */
export type Drawable<R> = One<R> extends Wrong<infer Said> ? Wrong<Said> : R;

/**
 * What is drawn with no options, as a parameter: a look, a recipe with no prop, or one whose
 * every variant may be left out. The sentence alone where the recipe is refused: beside the
 * recipe the compiler prints its whole definition first, and the sentence after some hundreds
 * of characters.
 *
 * @since 0.1.0
 * @category models
 */
export type Defaulted<R> =
  One<R> extends Wrong<infer Said>
    ? Wrong<Said>
    : {} extends Props<R>
      ? R
      : Wrong<"this recipe has a prop with no default: name each prop in { props }, `undefined` for a default">;

// Whether a field's value holds in every cell: a value, or branches with one at rest.
type Whole<V> = undefined extends Look.AtRest<V> ? false : true;

// Whether a look's fields draw what `W` names in every cell: a Surface (its brand is one field,
// at rest), `<html>`'s ground, a Surface that is not `Surface.clear` or is with a color, a color
// of its text that is no wide keyword, or the color of its placeholder.
type Sets<F, W> = W extends "surface"
  ? "surface" extends keyof F
    ? true
    : false
  : W extends "page"
    ? F extends { readonly surface: Surface.Brand<"page", string> }
      ? true
      : false
    : W extends "painted"
      ? F extends { readonly surface: Surface.Brand<infer K, string> }
        ? K extends "clear"
          ? Inked<F>
          : true
        : false
      : W extends "own ink"
        ? "color" extends keyof F
          ? Whole<F["color"]> extends true
            ? [Extract<Look.Leaves<F["color"]>, Wide>] extends [never]
              ? true
              : false
            : false
          : Unread<F>
        : // A look that draws no text a reader reads draws no placeholder either: a checkbox's,
          // a decor's.
          Unread<F> extends true
          ? true
          : F extends { readonly "::placeholder": infer P }
            ? Inked<P>
            : false;

// A look that says its text is read by no one, or is a control that takes no input, which WCAG
// 2.2 asks no ratio of: the build reads none of its colors, and the engine's draw nothing wrong.
type Unread<F> = "contrast" extends keyof F
  ? F["contrast"] extends Contrast.Contrast<"nothing" | "inactive">
    ? true
    : false
  : false;

type Inked<F> = "color" extends keyof F
  ? Whole<F["color"]>
  : "WebkitTextFillColor" extends keyof F
    ? Whole<F["WebkitTextFillColor"]>
    : false;

// A variant of looks every case of which sets what `W` names. One a caller may leave out draws
// none of its cases then, and a flag none where it is off.
type EveryCase<V, W> = true extends {
  readonly [K in keyof V]: AllSet<
    V[K] extends Recipe.Default<infer C, string> ? C : V[K] extends Recipe.Cases ? V[K] : never,
    W
  >;
}[keyof V]
  ? true
  : false;

type AllSet<C, W> = [C] extends [never]
  ? false
  : [{ readonly [N in keyof C]: Sets<Look.FieldsOf<C[N]>, W> }[keyof C]] extends [true]
    ? true
    : false;

// What a drawing sets: a look by its fields, a recipe by its base or every case of a variant.
type Drawn<R, W> =
  R extends Recipe.Recipe<infer _P, infer D>
    ? Sets<D["base"], W> extends true
      ? true
      : EveryCase<D["variants"], W>
    : Sets<Look.FieldsOf<R>, W>;

// The tags whose element the engine fills and colors where no look does, with the system colors
// it draws them in.
interface EngineColors {
  readonly button: "a button (ButtonFace, ButtonText)";
  readonly input: "an input (Field, FieldText)";
  readonly select: "a select (Field, FieldText)";
  readonly textarea: "a textarea (Field, FieldText)";
  readonly option: "an option (Canvas, CanvasText)";
  readonly mark: "a mark (Mark, MarkText)";
  readonly dialog: "a dialog (Canvas, CanvasText)";
}

type EngineFilled = keyof EngineColors;

// The engine's colors of the tags drawn, in a sentence.
type EngineNamed<T> = EngineColors[Extract<T, EngineFilled>];

// What a drawing of a tag leaves to the engine and must draw, as the parts of one sentence.
type Owes<T, R> = [
  ...([Extract<T, EngineFilled>] extends [never]
    ? []
    : Drawn<R, "surface"> extends true
      ? Drawn<R, "painted"> extends true
        ? []
        : ["a color beside Surface.clear"]
      : [
          `the engine fills and colors ${EngineNamed<T>}: draw it with a Surface (Surface.own, or Surface.clear and a color)`,
        ]),
  ...([Extract<T, "a">] extends [never]
    ? []
    : Drawn<R, "own ink"> extends true
      ? []
      : [
          "the engine colors a link (LinkText): set color, with a value at rest that is no keyword of the element around it",
        ]),
  ...([Extract<T, "input" | "textarea">] extends [never]
    ? []
    : Drawn<R, "placeholder"> extends true
      ? []
      : ["an input needs the surface's placeholder"]),
];

type Listed<L> = L extends readonly [infer A extends string]
  ? A
  : L extends readonly [infer A extends string, ...infer B]
    ? `${A}; and ${Listed<B>}`
    : "";

/**
 * `unknown` for what draws an element the engine colors where no look does, and draws each color
 * the engine would: a look, a recipe's base, or every case of one of its variants. The engine
 * fills and colors `button`, `input`, `select`, `textarea`, `option`, `mark` and `dialog`, which
 * a Surface draws at rest (`Surface.clear` with a color for one recolored from around it), colors
 * a link, which takes a color that is no wide keyword, and draws an input's placeholder in its
 * own grey, which the surface's `placeholder` replaces. These are system colors the build does
 * not read: a ghost `<button>` on a #0050a8 surface draws its ButtonText at 2.71:1, a `<dialog>`
 * with white text on its Canvas at 1:1.
 *
 * @since 0.1.0
 * @category models
 */
export type Filled<T, R> =
  Owes<T, R> extends readonly [] ? unknown : Wrong<`${Listed<Owes<T, R>>}`>;

// The tags whose element takes focus by itself. An `<a>` with no `href` takes none, and is held
// to show a focus it never has: one focus branch.
type Native = "a" | "button" | "input" | "select" | "textarea" | "summary" | "iframe";

// Every look a recipe's variants and compounds draw.
type CaseLooks<V> = {
  readonly [K in keyof V]: V[K] extends Recipe.Flag<infer F>
    ? F
    : V[K] extends Recipe.Default<infer C, string>
      ? Look.FieldsOf<C[keyof C]>
      : V[K] extends Recipe.Optional<infer C>
        ? Look.FieldsOf<C[keyof C]>
        : Look.FieldsOf<V[K][keyof V[K]]>;
}[keyof V];

type CompoundLooks<C> = {
  readonly [K in keyof C]:
    | (C[K] extends { readonly look: infer L } ? Look.FieldsOf<L> : never)
    | (C[K] extends { readonly looks: infer Ls } ? Look.FieldsOf<Ls[keyof Ls]> : never);
}[keyof C];

// How a look's fields show the focus: the facet its `Focus` constructor states, or none, which
// keeps the browser's ring.
type FacetIn<F> = F extends { readonly focus: Focus.Facet<infer N> } ? N : never;

// Whether what is drawn removes the element's ring for its container's (`Focus.delegated`) in
// some row the props may choose: a look by its fields, a recipe by its base, a case of a variant
// the props may choose, or a compound.
type Delegates<R, P> =
  R extends Recipe.Recipe<infer _P, infer D>
    ? "delegated" extends FacetIn<D["base"]>
      ? true
      : true extends ChosenDelegates<D, P>
        ? true
        : false
    : "delegated" extends FacetIn<Look.FieldsOf<R>>
      ? true
      : false;

// The cases the props may choose of a variant: those they name, and where they may leave it
// out, the default case, `false` of a flag and none (`never`) of an optional variant.
type Chosen<A, P, K> =
  | (K extends keyof P ? Exclude<P[K], undefined> : never)
  | (K extends keyof P ? (undefined extends P[K] ? LeftOut<A> : never) : LeftOut<A>);

// What a variant left out draws: a flag off, a default case, or no case at all.
type LeftOut<A> =
  A extends Recipe.Flag<unknown> ? false : A extends Recipe.Default<unknown, infer N> ? N : "~none";

// Whether a case of a variant the props may choose delegates the ring.
type SomeDelegated<A, C> = true extends (
  C extends "~none"
    ? never
    : A extends Recipe.Flag<infer F>
      ? C extends true
        ? "delegated" extends FacetIn<F>
          ? true
          : never
        : never
      : C extends keyof Recipe.CasesOf<A>
        ? "delegated" extends FacetIn<Look.FieldsOf<Recipe.CasesOf<A>[C]>>
          ? true
          : never
        : never
)
  ? true
  : false;

// Whether the props may choose a row that delegates the ring: a case of a variant, or a compound.
type ChosenDelegates<D extends Recipe.Definition, P> =
  | {
      readonly [K in keyof D["variants"]]: SomeDelegated<
        D["variants"][K],
        Chosen<D["variants"][K], P, K>
      >;
    }[keyof D["variants"]]
  | ("delegated" extends FacetIn<CompoundLooks<D["compound"]>> ? true : false);

// Whether an element of a tag drawn with a recipe takes focus: by its tag, or by its part.
type TakesFocus<T, R> = [Extract<T, Native>] extends [never]
  ? R extends Recipe.Recipe<infer P, infer _D>
    ? Part.Focusable<P>
    : false
  : true;

/**
 * `unknown` for what shows the focus of an element that takes it. A sentence where the element
 * takes focus (by its tag, or by its part's `focusable`), a row the props may choose removes its
 * ring for its container's (`Focus.delegated`), and no `focus: { within }` names the container
 * (WCAG 2.2 2.4.7). An element that writes no outline keeps the browser's ring, and one that
 * states `Focus.waived` owes none.
 *
 * @since 0.1.0
 * @category models
 */
export type Ringed<T, R, F, P = Props<R>> = [F | R] extends [never]
  ? unknown
  : [TakesFocus<T, R>] extends [true]
    ? true extends Boxless<AllFields<R>>
      ? Wrong<"display: contents draws no box for this element, which takes focus: no ring is drawn around it, by the browser or a Focus constructor. Give it a box, or put display: contents on an element that takes no focus">
      : [Unshown<AllFields<R>>] extends [never]
        ? [UnshownFrames<AllFields<R>>] extends [never]
          ? [F] extends [never]
            ? [Delegates<R, P>] extends [true]
              ? Wrong<"this element removes its ring for its container's: name it with focus: { within } and draw that container with Focus.within">
              : BrowserClipped<R>
            : BrowserClipped<R>
          : Wrong<`keyframes that set "${UnshownFrames<AllFields<R>> & string}" can hide or move this element, which takes focus, and its ring: run them with Focus.shown(Motion.animations(...)), which the build reads in each cell of focus`>
        : Wrong<`"${Unshown<AllFields<R>> & string}" can hide or move this element, which takes focus, and its ring: write it with Focus.shown({ ... }), which the build reads in each cell of focus, or give it a value that hides and moves nothing: an opacity, a scale or a zoom of 1, a turn or a move of 0, or "none"`>
    : unknown;

// Whether a look of a drawing draws no box in some branch: `display: contents` (round neon C8: a
// button of Surface.clear and display: contents took focus and showed no ring in Chromium, Firefox
// and WebKit).
type Boxless<F> = F extends { readonly display: infer D }
  ? "contents" extends Look.Leaves<D>
    ? true
    : false
  : false;

// The values of a key that hide and move nothing: an opacity, a scale or a zoom of 1 or 100%, a
// turn of 0, a move of 0, none, and the initial values of the keys of a motion path, which draw
// nothing without a path (round keys2: "0deg", "0px" and "100%" were refused on a button).
type Unmoved<K> = K extends "opacity"
  ? 1
  : K extends "scale"
    ? 1 | "1" | "100%" | "none"
    : K extends "zoom"
      ? 1 | "1" | "100%" | "normal"
      : K extends "rotate"
        ? "none" | 0 | "0" | "0deg" | "0turn" | "0rad" | "0grad"
        : K extends "translate"
          ? "none" | 0 | "0" | "0px"
          : K extends "transform" | "clipPath" | "offsetPath"
            ? "none"
            : K extends "offsetDistance"
              ? 0 | "0" | "0px" | "0%"
              : K extends "offsetRotate" | "offsetAnchor"
                ? "auto"
                : K extends "offsetPosition"
                  ? "normal" | "auto"
                  : never;

// The keys that hide or move an element that takes focus, written in some look of its drawing by
// no `Focus.shown`, in a value that hides or moves it.
type Unshown<F> = F extends unknown
  ? {
      readonly [K in Extract<keyof F, Focus.Guarded>]: F[K] extends Focus.Shown<unknown>
        ? never
        : [Exclude<Look.Leaves<F[K]>, Unmoved<K>>] extends [never]
          ? never
          : K;
    }[Extract<keyof F, Focus.Guarded>]
  : never;

// The keys that hide or move of keyframes, and of what plays in their place under reduced motion.
type GuardedFrames<A> =
  A extends Frames<infer P, string>
    ? | Extract<P, Focus.Guarded>
      | (A extends { readonly "~Reduced": infer D } ? GuardedFrames<D> : never)
    : never;

// The keys that hide or move of keyframes some look of a drawing runs by no `Focus.shown`
// (round keys1 P2: a button faded to 0, moved off the page or shrunk to 4px by keyframes it
// held, which kept the browser's ring, in three engines).
type UnshownFrames<F> = F extends { readonly animationName: infer A }
  ? A extends Focus.Shown<unknown>
    ? never
    : GuardedFrames<A>
  : never;

// A clip or a mask on an element that keeps the browser's ring: Firefox draws the ring inside the
// clip, so a clip of the box cuts it (round c1 F1). A drawing with a `Focus` facet is read by the
// build (F6).
type BrowserClipped<R> = [FacetIn<AllFields<R>>] extends [never]
  ? true extends Clips<AllFields<R>>
    ? Wrong<"a mask of this element cuts the browser's focus ring: put the mask on a child, or state Focus.waived({ because })">
    : true extends Displaces<AllFields<R>>
      ? Wrong<"this element keeps the browser's focus ring and is moved by an inset or a margin that is negative, of the viewport, 256px or more, or a value the types do not read: the ring may be drawn off the window. Draw the ring with Focus.ring, which the build reads in each cell of focus, or state Focus.waived({ because })">
      : unknown
  : unknown;

type Below<N extends string, Least extends string> =
  Plain<N> extends true ? (CompareNumber<N, Least> extends -1 ? true : false) : true;

// The keys that place a box, read for an element that keeps the browser's ring.
type Placing =
  | "insetInline"
  | "insetBlock"
  | "insetInlineStart"
  | "insetInlineEnd"
  | "insetBlockStart"
  | "insetBlockEnd"
  | "marginInline"
  | "marginBlock"
  | "marginInlineStart"
  | "marginInlineEnd"
  | "marginBlockStart"
  | "marginBlockEnd";

// A move of an element that keeps the browser's ring that may draw it off the window: a transform
// or a translate, and an inset or a margin that is negative, of the viewport, 256px or more, or
// a value the types do not read (round c3 F2, F6, F9: Tab focused the button, and no pixel of a
// ring was drawn in Chromium, Firefox and WebKit). 256px is the height of a window 1024px high
// zoomed to 400% (WCAG 2.2 1.4.10).
type Displaces<F> = F extends unknown
  ? {
      readonly [K in Extract<keyof F, Placing>]: Look.Leaves<F[K]> extends infer W
        ? W extends unknown
          ? Placed<W>
          : never
        : never;
    }[Extract<keyof F, Placing>]
  : never;

type Placed<W> = W extends 0 | "0" | "auto"
  ? false
  : W extends `-${string}`
    ? true
    : W extends `${infer N}px`
      ? Below<N, "256"> extends true
        ? false
        : true
      : W extends `${infer N}rem`
        ? Below<N, "16"> extends true
          ? false
          : true
        : W extends `${infer N}em`
          ? Below<N, "16"> extends true
            ? false
            : true
          : W extends `${infer N}%`
            ? Below<N, "100"> extends true
              ? false
              : true
            : W extends string
              ? // `${...}` of no number above, or an inset's keyword: read as placing nowhere known.
                true
              : W extends number
                ? Below<`${W}`, "0"> extends true
                  ? true
                  : false
                : true;

type Clips<F> = F extends unknown
  ? [Extract<keyof F, `mask${string}`>] extends [never]
    ? false
    : true
  : never;

/**
 * `"~unfocused"` where a row the props may choose removes the element's ring for its container's
 * (`Focus.delegated`) and no `focus: { within }` names the container, and `never` otherwise. A
 * sealed element of such a drawing takes no `tabindex` or `contenteditable`: either makes it take
 * a focus no one sees (WCAG 2.2 2.4.7).
 *
 * @since 0.1.0
 * @category models
 */
export type Unfocused<R, F, P = Props<R>> = [R] extends [never]
  ? never
  : [F] extends [never]
    ? // Read first whether any look of the drawing delegates, which few do.
      "delegated" extends FacetIn<AllFields<R>>
      ? [Delegates<R, P>] extends [true]
        ? "~unfocused"
        : never
      : never
    : never;

type FontSized<F> = F extends unknown ? ("fontSize" extends keyof F ? true : false) : never;

/**
 * `unknown` for what may be drawn on `<html>`, and a sentence where it sets a font size at all:
 * `rem` is the size of `<html>`, which the build's checks read as the reader's own. A root of
 * 10px drew a heading of 1.5rem at 15px, which the check took as large text
 * (scratchpad/verify-b3-contrast S3). The page's size goes on `<body>`.
 *
 * @since 0.1.0
 * @category models
 */
export type RootSized<R> =
  true extends FontSized<AllFields<R>>
    ? Wrong<"a font size on <html> changes what rem means for the reader: set it on <body>">
    : unknown;

// The kinds of surface a drawing's looks draw.
type KindsOf<F> = F extends unknown
  ? F extends { readonly surface: Surface.Brand<infer K, string> }
    ? K
    : never
  : never;

/**
 * `unknown` for what may be drawn on `<html>`: it paints the app's one ground, `Surface.page`, in
 * a look, or in a recipe's base or every case of a variant, and no look or case of it is another
 * surface. `<html>` draws the ground: what lies on the ground is read over its fill in the app's
 * schemes, where another surface there draws its own fill and scheme (a light label on a dark
 * root, 1.66:1, scratchpad/verify-s2-schemes html-night).
 *
 * @since 0.1.0
 * @category models
 */
export type Grounded<R> = [Exclude<KindsOf<AllFields<R>>, "page">] extends [never]
  ? Drawn<R, "page"> extends true
    ? unknown
    : Wrong<"an app paints one ground: make it with Surface.ground and draw <html> with Surface.page">
  : Wrong<"<html> draws the page's ground, not another surface: draw a region inside the page, and hold the page's scheme with Surface.page(ground, { scheme })">;

// A drawing's fields, with each look of a recipe.
type AllFields<R> =
  R extends Recipe.Recipe<infer _P, infer D>
    ? D["base"] | CaseLooks<D["variants"]> | CompoundLooks<D["compound"]>
    : Look.FieldsOf<R>;

/**
 * `unknown` for a drawing that shows the focus of what lies in it: one made with `Focus.within`,
 * in a look, a recipe's base, or a case of it.
 *
 * @since 0.1.0
 * @category models
 */
export type ShowsFocus<F> =
  "within" extends FacetIn<AllFields<F>>
    ? unknown
    : Wrong<"focus: { within } names the drawing that shows this element's focus around it: draw it with Focus.within">;

/**
 * `unknown` for a recipe that needs no element of its own: no dynamic prop, whose number is an
 * inline declaration, and no part, whose states and inline writes are an element's. What a
 * binding draws where it has a class attribute and no more, as on the root of a document.
 *
 * @since 0.1.0
 * @category models
 */
export type Static<R> =
  R extends Recipe.Recipe<infer P, infer D>
    ? [keyof D["dynamic"]] extends [never]
      ? [Part.Owned<P>] extends [never]
        ? unknown
        : Wrong<"this recipe is for a part, with its states and inline styles: what is drawn here is no part">
      : Wrong<`"${keyof D["dynamic"] & string}" is a dynamic prop: its number is an inline declaration, and what is drawn here has no inline style`>
    : unknown;

/**
 * The names of the states a recipe's part writes, as its element's `data-*` attributes spell
 * them, less `data-`: a fact is a state, a state's value, or a custom property. What `states`
 * of the recipe's drawing matches, in the types.
 *
 * @since 0.1.0
 * @category models
 */
export type States<R> =
  R extends Recipe.Recipe<Part.Part<infer _K, infer S, infer _W, infer _G>, infer _D>
    ? S extends `--${string}` | `~${string}`
      ? never
      : Lowercase<S extends `${infer N}=${string}` ? N : S>
    : never;

/**
 * What a recipe's part writes in its element's inline style, as the part's facts name it: each
 * longhand under the key a look sets it by, and each custom property by its own name. `never`
 * for a look and for a recipe whose part writes none.
 *
 * ```ts
 * interface PartStyle<R> {
 *   readonly [K in Drawing.Writes<R>]?: string
 * }
 * ```
 *
 * It is the names and not their spelling: the facts' `sometimes`, the physical name of a
 * flow-relative longhand (`left` for `insetInlineStart`) and a shorthand that sets one are text
 * `writes` of the drawing matches, and no type.
 *
 * @since 0.1.0
 * @category models
 */
export type Writes<R> =
  R extends Recipe.Recipe<Part.Part<infer _K, infer S, infer W, infer _G>, infer _D>
    ? W | (S extends `--${infer Name}` ? `--${Kebab<Name>}` : never)
    : never;

// A variable of a part's facts as its custom property is spelled: `thumbLength` is
// `--thumb-length`.
type Kebab<Name extends string> = Name extends `${infer Head}${infer Rest}`
  ? `${Head extends Lowercase<Head> ? Head : `-${Lowercase<Head>}`}${Kebab<Rest>}`
  : Name;

/**
 * The inline declarations of a recipe's dynamic props as a record: each custom property with
 * its number and unit, as `{ "--a": "40%" }`. What `declarations` gives.
 *
 * @since 0.1.0
 * @category models
 */
export interface Inline {
  readonly [property: `--${string}`]: string;
}

/**
 * What `make` gives: all of a recipe and its props that reaches an element. A list, as a recipe
 * is one, read by position where it is made:
 *
 * ```ts
 * const [classes, style, states, writes] = Drawing.make(button, { props, override })
 * ```
 *
 * A record of the four would be its keys where it is made and again where it is read, about 70
 * bytes of every page.
 *
 * - `classes`: the text of the class attribute: the classes the recipe and the override come
 *   to. Empty for a recipe that draws nothing with these props, where an element takes no class
 *   attribute at all. It begins with a space where the recipe has no base, which a class
 *   attribute takes.
 * - `style`: the inline declarations of the recipe's dynamic props, as `--a:40%;--b:2px`, in
 *   the order the recipe lists them. Empty for a recipe with none.
 * - `states`: matches the name of an attribute that is a state of the recipe's part, as
 *   `data-selected`, in any case. The part writes these, and no one else. `undefined` for a
 *   look and for a recipe whose part has no state.
 * - `writes`: matches an inline style made only of the declarations the part's contract says
 *   the part writes. A binding gives it what the element's inline style holds beside `style`.
 *   `undefined` for a look and for a recipe whose part writes none: the element then takes no
 *   other inline declaration.
 *
 * The text `writes` matches is declarations as a style attribute holds them, each
 * `name:value` and ended by `;` or by the end of the text: `left:4px;--anchor-width:120px`.
 * A name is in lower case with its colon after it and nothing between them; space may come
 * before a name and after the last declaration, and a value holds no `;`. The names are, for
 * each longhand of the facts' `writes`, its own (`inset-inline-start`), the physical one of a
 * flow-relative longhand (`left`, `right`, `width`), each shorthand that sets it (`inset`) and
 * `-webkit-user-select` for `user-select`; each name of the facts' `sometimes` as written; and
 * each custom property of the part. A renderer whose inline style is a record joins it to this
 * text before it asks.
 *
 * @since 0.1.0
 * @category models
 */
export type Drawing = readonly [
  classes: string,
  style: string,
  states: RegExp | undefined,
  writes: RegExp | undefined,
];

/**
 * What a compiled style module declares each look and recipe with: it marks the value as one
 * `make` draws. `make` refuses anything else as `Uncompiled`, so a list a program wrote is no
 * recipe, though TypeScript reads an `Array<typeof card>` as an array of a wider type that holds
 * one.
 *
 * A build writes the calls. Its parameter is `never`: a program has no value to give it.
 *
 * ```ts
 * import { compiled as f } from "@kutur-kit/strict-css/Drawing";
 * export const card = f(["Oa1 Ob2"]);
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const compiled: (value: never) => never = mark;

/**
 * Whether an expression of a drawing matches a text. An expression that is `undefined` matches
 * nothing.
 *
 * ```ts
 * if (name !== "class" && !Drawing.matches(states, name)) element.setAttribute(name, value)
 * ```
 *
 * @since 0.1.0
 * @category guards
 */
export const matches = (expression: RegExp | undefined, text: string): boolean | undefined =>
  expression?.test(text);

/**
 * The options of a drawing as the parameters after what is drawn: one that may be left out
 * where the recipe has no prop that must be given, and one that may not where it has. `More`
 * is what a binding's own function takes beside them. A function with these parameters gives
 * them on to `make` as they are:
 *
 * ```ts
 * const draw = <R, const P extends Drawing.Props<R> = Drawing.Props<R>>(
 *   target: Drawing.Drawable<R>,
 *   ...options: Drawing.Arguments<R, P, { readonly children?: string }>
 * ) => Drawing.make<R, P>(target, ...options)
 * ```
 *
 * @since 0.1.0
 * @category models
 */
export type Arguments<R, P = Props<R>, More = unknown> =
  {} extends Props<R> ? [options?: Options<R, P> & More] : [options: Options<R, P> & More];

/**
 * The signature of `make` and of `declarations`: a recipe or a look with its options, or alone
 * where it has no prop that must be given. One signature and no overload, so a function with
 * the same parameters gives them on as they are.
 *
 * @since 0.1.0
 * @category models
 */
export interface Draw<Drawn> {
  <R, const P extends Props<R> = Props<R>>(target: Drawable<R>, ...options: Arguments<R, P>): Drawn;
}

/**
 * The signature of `make`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Make extends Draw<Drawing> {}

/**
 * The inline declarations of a recipe's dynamic props as a record, for a renderer whose inline
 * style is one: what `make` gives as text under `style`, by property. Empty for a look and for
 * a recipe with no dynamic prop. A function of its own: a bundle that draws text holds none of
 * it.
 *
 * ```ts
 * const [classes, , states, writes] = Drawing.make(meter, { props })
 * const style = Drawing.declarations(meter, { props }) // { "--y1a": "40%" }
 * ```
 *
 * It throws `Uncompiled` for what is no look or recipe and `NotFinite` for a dynamic prop that
 * is no finite number, as `make` does.
 *
 * @since 0.1.0
 * @category constructors
 */
export const declarations: Draw<Inline> =
  // SAFETY: as `make`: the signature holds what is drawn to a look or a recipe and the props
  // to the recipe's.
  ((given: Compiled, { props = none }: Loose = none): Inline => {
    if (!given?.[marked]) fail("Uncompiled", { given });

    const dynamic = given[4];
    const inline: Record<`--${string}`, string> = {};

    for (const prop in dynamic) {
      const value = props[prop];

      if (!Number.isFinite(value)) fail("NotFinite", { prop });

      // SAFETY: `prop` is a key of `dynamic`, read off it by the loop, and a compiled property
      // is a custom one.
      const [property, unit] = dynamic[prop] as readonly [`--${string}`, string];

      inline[property] = `${value}${unit}`;
    }

    return inline;
  }) as never;

/**
 * Draws a recipe or a look: the classes of its props, the inline declarations of its dynamic
 * props, and the two expressions of its part's contract.
 *
 * It throws a `StyleError` for what the types refuse: what is no look or recipe
 * (`Uncompiled`), a prop that is no case of its variant (`UnknownCase`), a dynamic prop that is
 * no finite number (`NotFinite`), and an override its contract refuses or that sets one key
 * twice, as `Override.compose` joins two whose types were widened (`Denied`).
 *
 * @since 0.1.0
 * @category constructors
 */
export const make: Make =
  // SAFETY: a look and a recipe are opaque. Each is the list read here, or is refused, and the
  // signatures hold the props and the override to the recipe's.
  ((given: Compiled, { props = none, override }: Loose = none): Drawing => {
    // First, as it refuses what is no look or recipe: nothing below reads one that is none.
    if (!given?.[marked]) fail("Uncompiled", { given });

    const [base, allowed, defaults = none, tables = [], dynamic, states, writes] = given;
    let classes = base;
    let style = "";

    // The classes are the recipe's base and a row of each table. A row holds the space before
    // its classes, so a row that draws nothing adds nothing.
    //
    // The row of a table is read by the case of each of its variants. A variant left out is its
    // default, and one with none is the row "undefined": only an optional variant has it. The
    // rows under a case have no prototype, as `Recipe.make` and a build write them, so a prop
    // that names a member of `Object.prototype` is no case, and a read is the whole lookup.
    for (const [variants, rows] of tables) {
      let at: Rows | undefined = rows;

      for (const name of variants) {
        // SAFETY: a case is read by its text, which a property read makes of a boolean and of
        // `undefined`; under the last variant `at` is the row, and no variant is left to read
        // it by.
        at = (at as Nested | undefined)?.[(props[name] ?? defaults[name]) as string];
      }

      // After the last variant a row is the classes, or nothing where a prop is no case.
      // SAFETY: what is left after every variant of the table was read is a row's text.
      classes += (at as string | undefined) ?? fail("UnknownCase", { variants, props });
    }

    for (const prop in dynamic) {
      const value = props[prop];

      if (!Number.isFinite(value)) fail("NotFinite", { prop });

      // The property and its unit, with the number between them: `--a:40%`.
      // SAFETY: `prop` is a key of `dynamic`, read off it by the loop.
      const [property, unit] = dynamic[prop] as readonly [string, string];

      style += (style && ";") + property + ":" + value + unit;
    }

    if (override) {
      // A look has no contract: nothing passes. Nor does an override that sets one key twice,
      // as `Override.compose` joins two whose types were widened: a class names its key in the
      // letters between its `O` and its first digit (`Oop3auy38`, `Ob0`, `OcoB4d1hh3` under
      // `::before`), and an override has one class a key.
      if (!matches(allowed, override) || / (O[A-Za-z]+)\d.* \1\d/.test(` ${override}`)) {
        fail("Denied", { override });
      }

      classes += ` ${override}`;
    }

    return [classes, style, states, writes];
  }) as never;
