// What the checks that close the second review's holes must still take, and the exact types they
// claim. The refusals themselves are in test/messages/errs.ts, each held to its sentence.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiMenu from "effect/ui/kit/Menu";
import type * as UiPopover from "effect/ui/kit/Popover";

import { pipe } from "effect/Function";
import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { positioner } from "../app/components/popover.css.ts";
import { focused, forced } from "../app/conds.css.ts";
import { free, positioned, ringed } from "../app/looks.css.ts";
import { tone } from "../app/tokens.css.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

declare const h: Html.H<never>;

declare const menu: Component.Headless.Parts<typeof UiMenu.Menu>;

declare const popover: Component.Headless.Parts<typeof UiPopover.Popover>;

const card = Look.merge(
  Surface.own({ label: "hardenedCard", fill: "transparent", ink: "#171717" }),
  Look.make({ display: "grid" }),
);

// --- Cond.and, nested where it is written ---------------------------------------------------------

const three = Cond.and(Cond.and(forced, focused), Cond.active);

const four = Cond.and(Cond.and(Cond.and(forced, focused), Cond.active), Cond.dark);

const sides = Cond.and(Cond.and(Cond.hover, Cond.hoverable), Cond.and(forced, focused));

const piped = pipe(Cond.active, Cond.and(Cond.and(forced, focused)), Cond.and(Cond.dark));

holds<Equal<typeof three, "@forced-colors&:focus-visible&:active">>();

holds<Equal<typeof four, "@forced-colors&:focus-visible&:active&@dark">>();

holds<Equal<typeof sides, ":hover&@hover&@forced-colors&:focus-visible">>();

holds<Equal<typeof piped, ":active&@forced-colors&:focus-visible&@dark">>();

// A key written with it is the key of the look's type.
const keyed = Look.make({
  opacity: { rest: 1, [Cond.and(Cond.and(forced, focused), Cond.active)]: 0.9 },
});

holds<
  Equal<
    Look.FieldsOf<typeof keyed>["opacity"],
    { readonly rest: 1; readonly "@forced-colors&:focus-visible&:active": 0.9 }
  >
>();

// --- A condition written once, each way -----------------------------------------------------------

export const joined = Look.make({
  opacity: { rest: 1, [forced]: 0.9, [Cond.and(forced, focused)]: 0.8 },
});

export const nested = Look.make({
  opacity: { rest: 1, [forced]: { rest: 0.9, [focused]: 0.8 } },
});

// One literal in two branches that are two conditions.
export const shared = Look.make({
  opacity: {
    rest: 1,
    [forced]: { [focused]: 0.9 },
    [Cond.not(forced)]: { [focused]: 0.8 },
  },
});

// --- A part of effect/ui/kit, given as it is -------------------------------------------------------

// `menu.empty` draws nothing while there are matches.
const empty = Style.on(h, "div", card, { part: menu.empty });

const clear = Style.on(h, "button", card, { part: menu.clear });

const placed = Style.on(h, "div", positioner, { part: popover.positioner });

const titled = Style.on(h, "h2", card, { part: popover.title });

const written = Style.on(h, "div", card, { part: (element) => menu.empty(element) });

const plain = Style.on(h, "div", card, {});

type Div<St extends string = never> = Style.SealedElement<
  never,
  Style.Drawn,
  Html.Events,
  HTMLDivElement,
  "div",
  St
>;

holds<Equal<typeof empty, Div | undefined>>();

holds<Equal<typeof written, Div | undefined>>();

holds<
  Equal<
    typeof clear,
    Style.SealedElement<never, Style.Drawn, Html.Events, HTMLButtonElement, "button"> | undefined
  >
>();

holds<Equal<typeof placed, Div<"anchor-hidden">>>();

holds<
  Equal<
    typeof titled,
    Style.SealedElement<never, Style.Drawn, Html.Events, HTMLHeadingElement, "h2">
  >
>();

holds<Equal<typeof plain, Div>>();

// A placement is given the element, never `undefined`: it is not called where the part draws none.
export const portalled = Style.on(h, "div", card, {
  part: menu.empty,
  wrap: (drawn) => {
    // Marked as the element to place: what `wrap` returns holds it, or is it.
    holds<
      Equal<
        typeof drawn,
        Style.SealedElement<
          never,
          Style.Drawn | Style.Placement,
          Html.Events,
          HTMLDivElement,
          "div"
        >
      >
    >();

    return h.div.children(drawn);
  },
});

// --- Part.Any takes every contract, and nothing reads a fact through it ----------------------------

export const contracts: ReadonlyArray<Part.Any> = [free, ringed, positioned];

export const takesAny = <P extends Part.Any>(part: P): P => part;

takesAny(positioned);

// --- A dynamic property, given by the recipe that lists it ------------------------------------------

const fill = Token.dynamic("hardenedFill", { unit: "%", initial: 0 });

const filling = Look.make({ inlineSize: fill });

const doubled = Look.make({ blockSize: Css.times(fill, 2) });

holds<Equal<Look.Facts<Look.FieldsOf<typeof filling>>, "~dynamic:hardenedFill">>();

holds<Equal<Look.Facts<Look.FieldsOf<typeof doubled>>, "~dynamic:hardenedFill">>();

const meter = Recipe.make(free, {
  base: filling,
  variants: { tall: Recipe.flag(doubled) },
  dynamic: { percent: fill },
});

holds<
  Equal<
    Recipe.Props<typeof meter>,
    { readonly tall?: boolean | undefined; readonly percent: number }
  >
>();

export const bar = Style.on(h, "div", meter, { props: { tall: undefined, percent: 40 } });

// --- What the stricter values still take -----------------------------------------------------------

export const colors = Look.merge(
  Surface.own({ label: "hardenedColors", fill: "#FFFA", ink: "#fff" }),
  Look.make({
    columnRuleColor: "#0a0b0c",
    caretColor: "#0a0b0c80",
    zIndex: -1,
    order: 2,
    opacity: 0.5,
    fontWeight: 1000,
    gridColumnStart: -1,
    gridRowStart: 1,
    flexGrow: 0,
    lineHeight: 1.5,
  }),
);

export const frames = Motion.keyframes(
  {
    from: { opacity: 0 },
    "12.5%": { opacity: 0.25 },
    "50%": { opacity: 0.5, paddingInlineStart: "1rem", paddingInlineEnd: 0 },
    to: { opacity: 1 },
  },
  { reduced: "none" },
);

export const percents = Motion.keyframes({ "0%": { opacity: 0 }, "100%": { opacity: 1 } });

// A mark is read by a state or a pseudo-class of the marked element.
const lane = Cond.mark("hardenedLane", Part.facts({ states: { open: true } }));

export const marks = [
  Cond.within(lane),
  Cond.within(lane, Cond.hover),
  Cond.beside(lane, Cond.not(Cond.hidden)),
  Cond.has(lane, "[data-open]"),
  Cond.minInlineSize(lane, "30rem"),
  Cond.minResolution("1.5dppx"),
  Cond.supports("cornerShape", "squircle"),
] as const;

// A token of the group in a theme of another of its tokens is no cycle.
export const themed = Token.theme(tone, { base: tone.on });

// A compound with `by` names a second variant in `when`.
export const table = Recipe.make(free, {
  base: Look.empty,
  variants: { fill: Recipe.literals(["a", "b"]), on: Recipe.flag() },
  compound: {
    held: {
      when: { on: true },
      by: "fill",
      looks: { a: Look.make({ opacity: 1 }), b: Look.empty },
    },
  },
});

// The head takes a recipe of no part, with every prop named and no other.
const page = Recipe.make(free, { base: card, variants: { wide: Recipe.flag() } });

export const head = [Style.bodyClass(page, { wide: true }), Style.bodyClass(card)] as const;

// --- A look made or put together inside another call has the type it has alone -------------------
// `Look.merge`, `Look.merge` and `Look.replace` return `NoInfer<Look<…>>`, so a call written
// as an argument is not inferred from the parameter it is given to. Its type is the one it has
// in a statement of its own.

const wide = Look.make({ display: "flex", color: "#000", paddingInline: "1rem" });

const narrow = Look.make({ color: { rest: "#111", [focused]: "#222" } });

const padded = Look.make({ paddingInlineStart: "2rem" });

const replaced = Look.replace(wide, narrow);

const mergedApart = Look.merge(replaced, Look.make({ opacity: 0.5 }));

const mergedInline = Look.merge(Look.replace(wide, narrow), Look.make({ opacity: 0.5 }));

holds<Equal<typeof mergedInline, typeof mergedApart>>();

holds<
  Equal<
    typeof mergedInline,
    Look.Look<{
      readonly display: "flex";
      readonly paddingInline: "1rem";
      readonly color: { readonly rest: "#111"; readonly ":focus-visible": "#222" };
      readonly opacity: 0.5;
    }>
  >
>();

// A group of which one longhand is replaced is kept as the other.
const split = Look.replace(wide, padded);

holds<
  Equal<
    typeof split,
    Look.Look<{
      readonly display: "flex";
      readonly color: "#000";
      readonly paddingInlineEnd: "1rem";
      readonly paddingInlineStart: "2rem";
    }>
  >
>();

const allInline = Look.merge(
  Look.replace(wide, Look.merge(narrow, padded)),
  Look.merge(Look.make({ opacity: 1 }), Look.make({ "::before": { content: Css.str("") } })),
  Look.make({ "::before": { position: "absolute" } }),
);

holds<
  Equal<
    typeof allInline,
    Look.Look<{
      readonly display: "flex";
      readonly paddingInlineEnd: "1rem";
      readonly color: { readonly rest: "#111"; readonly ":focus-visible": "#222" };
      readonly paddingInlineStart: "2rem";
      readonly opacity: 1;
      readonly "::before": {
        readonly content: Css.Str<"">;
        readonly position: "absolute";
      };
    }>
  >
>();

// A recipe made of looks put together in place reads them as it reads looks made apart.
const inPlace = Recipe.make(free, {
  base: Look.replace(wide, narrow),
  variants: { dim: Recipe.flag(Look.merge(Look.make({ opacity: 0.5 }), padded)) },
});

holds<
  Equal<
    Recipe.Drawn<typeof inPlace, { dim: true }>,
    {
      readonly display: "flex";
      readonly paddingInlineStart: "2rem";
      readonly paddingInlineEnd: "1rem";
      readonly color: { readonly rest: "#111"; readonly ":focus-visible": "#222" };
      readonly opacity: 0.5;
    }
  >
>();

// --- Token.local: the exact type of a group, as Token.vars gives it ------------------------------

const own = Token.local("own", { edge: "#101010", gap: "1px" });

export const localTypes = [
  // A local token reads what its default reads, and these read nothing else: no element around
  // sets the token itself, and its own recipe may, which it reads by name. It carries its
  // default, which a query of the token refuses, and a length what it is to page zoom.
  holds<
    Equal<
      typeof own.edge,
      Token.Var<
        "color",
        "own",
        "edge",
        "~token:own.edge",
        never,
        Token.Group.Identity<typeof own>
      > &
        Token.LocalDefault<"#101010">
    >
  >(),
  holds<
    Equal<
      typeof own.gap,
      Token.Var<
        "length",
        "own",
        "gap",
        "~token:own.gap" | "~zoom:scaled",
        never,
        Token.Group.Identity<typeof own>
      > &
        Token.LocalDefault<"1px">
    >
  >(),
  // A theme of it is a look of its tokens, and a contract lists it as it lists any group.
  holds<
    Equal<
      Look.FieldsOf<ReturnType<typeof Token.theme<typeof own, { readonly edge: "#202020" }>>>,
      {
        readonly "--own.edge": Token.Assigned<"own", "#202020", Token.Group.Identity<typeof own>>;
      }
    >
  >(),
  Part.make("part", Part.noFacts, { tokens: [own] }),
];

// --- Style.on: the element `h` makes for the tag, sealed -----------------------------------------

export const onTypes = [
  holds<
    Equal<
      ReturnType<typeof Style.on<typeof h, "div", typeof card>>,
      Style.SealedElement<never, Style.Drawn, Html.EventsOf<"div">, HTMLDivElement, "div">
    >
  >(),
  holds<
    Equal<
      ReturnType<typeof Style.on<typeof h, "input", typeof card>>,
      Style.SealedVoidElement<never, Style.Drawn, Html.EventsOf<"input">, HTMLInputElement, "input">
    >
  >(),
];

// Keys and values a designer writes: a weight by name, an alignment in a line, the selection
// and a list's marker.
export const ordinary = Look.make({
  fontWeight: "bold",
  verticalAlign: "middle",
  "::selection": Surface.own({ label: "hardenedSelection", fill: "#0068d6", ink: "#ffffff" }),
  "::marker": { color: "#0068d6" },
});

// A ratio is one number.
export const sixteenByNine = Look.make({ aspectRatio: Css.over(16, 9) });

// What a part returns is held to the lent element. `Button` of effect/ui/kit returns
// `ButtonElement<Msg, R>` with the requirements it infers from the element, `Lent` among them.
// An element of the same tag that holds the lent one has its child's requirements, read off the
// child's `~R`, which leaves `Lent` out: it is another type, and refused.
export const decorated = Style.on(h, "button", card, {
  part: (element) => UiButton.Button(h, { element }),
});

holds<
  Equal<
    typeof decorated,
    Style.SealedElement<never, Style.Drawn, Html.EventsOf<"button">, HTMLButtonElement, "button">
  >
>();

Style.on(h, "button", card, {
  // @ts-expect-error -- a part returns the element it is given, or undefined where it draws none
  part: (element) => h.button.attr("id", "outer").children(element),
});

// The same holder, given to the component: the component returns the holder's requirements.
Style.on(h, "button", card, {
  // @ts-expect-error -- a part returns the element it is given, or undefined where it draws none
  part: (element) => UiButton.Button(h, { element: h.button.children(element) }),
});

declare const either: boolean;

// One of two: the holder is refused beside the lent element.
Style.on(h, "button", card, {
  // @ts-expect-error -- a part returns the element it is given, or undefined where it draws none
  part: (element) => (either ? element : h.button.children(element)),
});

// Two deep, and around a child that is not the lent element.
Style.on(h, "button", card, {
  // @ts-expect-error -- a part returns the element it is given, or undefined where it draws none
  part: (element) => h.button.children(h.span.children(element)),
});
