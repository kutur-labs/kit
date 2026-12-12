// What a refusal says. Each statement below is refused, and the comment above it is a sentence
// its error must hold: `node messages/check.mjs` compiles this file and compares. A statement
// that is not refused, or is refused in other words, fails the check.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiMenu from "effect/ui/kit/Menu";

import { flow, pipe } from "effect";
import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as CounterStyle from "../../src/CounterStyle.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Drawing from "../../src/Drawing.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Focus from "../../src/Focus.ts";
import * as FontFace from "../../src/FontFace.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Override from "../../src/Override.ts";
import * as Page from "../../src/Page.ts";
import * as Part from "../../src/Part.ts";
import * as PositionTry from "../../src/PositionTry.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
import { strictCss } from "../../src/Vite.ts";
import { button } from "../app/components/button.css.ts";
import { Button } from "../app/components/button.ts";
import { panel } from "../app/components/popover.css.ts";
import { root } from "../app/components/tabs.css.ts";
import { focused, forced, hover } from "../app/conds.css.ts";
import * as Facts from "../app/facts.ts";
import { fills, free, ringed } from "../app/looks.css.ts";
import { color, palette, shadow, tone } from "../app/tokens.css.ts";
import * as Text from "../guide/text.ts";

declare const h: Html.H<never>;

// Keyframes a statement below runs, and a type scale whose sizes it draws text at.
const errsRun = Motion.keyframes({ from: { opacity: 0 } });

const errsType = TypeScale.make({ body: "1rem", display: "3rem" });

declare const text: string;

declare const widenedShare: number;

declare const either: "#000" | "#fff";

declare const flag: boolean;

declare const widened: ReadonlyArray<"color" | "opacity">;

declare const emptied: Array<"boxShadow">;

declare const sides: Array<string>;

// What `{ x, ...(flag ? { y } : {}) }` is typed as: a member that may not be there.
declare const someCases: { readonly x: typeof card; readonly y?: typeof card };

declare const someStates: { readonly open?: true };

declare const anyPx: `${number}px`;

const card = Look.make({ display: "grid" });

const visitedMark = Cond.mark("errsVisited");

const insetLayer = { color: Css.rgb(0, 0, 0, 0.5), inset: true } as const;

const drawn = Style.on(h, "div", card);

const others = {
  tone: undefined,
  size: undefined,
  icon: undefined,
  active: undefined,
  disabled: undefined,
};

const stated = Recipe.make(
  Part.make("part", Part.facts({ states: { selected: true, side: ["top", "bottom"] } }), {}),
  { base: Look.empty },
);

const painted = Recipe.make(Part.make("painted", Part.noFacts, { allow: ["color"] }), {
  base: Look.empty,
});

declare const pattern: `a${string}`;

declare const patternTokens: { readonly [K in `t${string}`]: "#000" };

declare const patternStates: { readonly [K in `s${string}`]: true };

declare const patternCases: { readonly [K in `c${string}`]: typeof card };

declare const wideVariants: Readonly<Record<string, { readonly a: typeof card }>>;

declare const wideCompound: Readonly<
  Record<string, { readonly when: { readonly on: true }; readonly look: typeof card }>
>;

declare const wideDynamic: Readonly<Record<string, typeof fill>>;

declare const anyLook: Look.Any;

declare const someAttributes: Html.Attributes;

declare const someLooks: Array<typeof card>;

declare const restLooks: [typeof card, ...Array<typeof drawnCard>];

const drawnCard = Look.make({ opacity: 1 });

// A tone whose default does not answer forced colors: a theme of it is refused for its form
// alone.
const plainTone = Token.vars("errsPlainTone", { base: "#000000" });

const fixedSpace = Token.consts("errsFixedSpace", { sm: "1px" });

const themedSpace = Token.vars("errsThemedSpace", { sm: "1px" });

declare const anyPart: Part.Any;

declare const menu: Component.Headless.Parts<typeof UiMenu.Menu>;

const fill = Token.dynamic("fill", { unit: "%", initial: 0 });

const filling = Look.make({ inlineSize: fill });

const headProps = {
  variant: "solid",
  tone: undefined,
  size: undefined,
  icon: undefined,
  active: undefined,
  disabled: undefined,
} as const;

const looseHead = { ...headProps, bogus: 1 } as const;

// --- Conditions ---------------------------------------------------------------------------------

// expect: this conjunction never holds: it has ":hover" and its negation
Cond.and(Cond.hover, Cond.not(Cond.hover));

// expect: Cond.not takes one literal
Cond.not(hover);

// expect: ":hovre" is no condition of Cond
Cond.and(":hovre", Cond.hoverable);

// expect: a width is a plain decimal with its unit
Cond.minWidth("1.rem");

// expect: a width is above 0
Cond.minWidth("0px");

// expect: this conjunction never holds: it is at least one size and under a smaller one
Cond.and(Cond.minWidth("64rem"), Cond.not(Cond.minWidth("40rem")));

// expect: the marked element has no state "open"
Cond.within(Cond.mark("row"), "[data-open]");

// --- A value by condition -----------------------------------------------------------------------

// expect: "color": ":focus-visible" and ":hover&@hover" can both hold and neither says more: say what is drawn where both hold, by nesting one in the other: { ":focus-visible": { rest: a, ":hover&@hover": b }, ":hover&@hover": c }
Look.make({ color: { rest: "#000", [focused]: "#111", [hover]: "#222" } });

// expect: can both hold and their values are composed
Look.make({
  color: {
    rest: palette.bg,
    [hover]: Css.mix(palette.bg, 50, palette.fg),
    [forced]: Css.mix(palette.bg, 20, palette.fg),
  },
});

// Two composed values that read other tokens have types of their own.
// expect: can both hold and neither says more
Look.make({ color: { rest: palette.bg, [hover]: color.toneHover, [forced]: color.toneWash } });

// expect: "@min-width:48rem&@min-width:40rem" and "@min-width:48rem" are one condition
Look.make({
  gap: { rest: 0, [Cond.minWidth("48rem")]: { rest: "1rem", [Cond.minWidth("40rem")]: "2rem" } },
});

// expect: "inlineSize" takes no value below 0
Look.make({ inlineSize: { rest: 0, [hover]: "-1rem" } });

// expect: "inlineSize": "1.rem" is not a number as JavaScript prints it
Look.make({ inlineSize: "1.rem" });

// expect: "color" has a value that is one of several: a value is one literal
Look.make({ color: either });

// expect: "inlineSize" has a value widened to string or number
Look.make({ inlineSize: anyPx });

// expect: "color": ":hovre" is no condition of Cond
Look.make({ color: { rest: "#000", ":hovre": "#111" } });

// expect: "color" has one value: write it without branches
Look.make({ color: { rest: "#000" } });

// expect: "color": branches nest six levels at most
Look.make({
  color: {
    [Cond.rtl]: {
      [Cond.dark]: {
        [Cond.coarse]: { [forced]: { [focused]: { [Cond.checked]: { [Cond.first]: "#000" } } } },
      },
    },
  },
});

// --- Looks --------------------------------------------------------------------------------------

// expect: "colour" is not a property a look sets
Look.make({ colour: "#000" });

// expect: "display" does not take "inline-flexx"
Look.make({ display: "inline-flexx", color: "#000", opacity: 1 });

// expect: "inlineSize" takes no value of the kind "color"
Look.make({ display: "grid", inlineSize: palette.fg, opacity: 1 });

// The sentence alone, as every other: `Wrong` names the package beside it.
// expect: Wrong<"write paddingBlock and paddingInline">
Look.make({ display: "grid", padding: "2px", opacity: 1 });

// expect: "colour" is not a property of a pseudo-element's look
Look.make({ display: "grid", "::before": { colour: "#000" }, opacity: 1 });

// expect: ":hover" is a condition: a value by condition is written in its property, color: { rest, [condition]: value }
Look.make({ display: "grid", [Cond.hover]: { color: "#000" } });

// expect: "willChange" does not take "color": Css.props makes a value it takes
Look.make({ display: "grid", willChange: "color" });

// expect: "translate" does not take "0": a number is written as a number (0)
Look.make({ display: "grid", translate: { rest: "0", [Cond.hover]: "1rem" } });

// expect: "columnRuleStyle" takes one value, or its values by condition: { rest, [condition]: value }. A list is neither
Look.make({ columnRuleStyle: ["none", "solid"] });

// expect: this key and another of this look set one longhand
Look.make({ paddingInline: 0, paddingInlineStart: 0 });

// expect: both looks set these keys: Look.replace says which one is drawn
Look.merge(card, Look.make({ display: "flex" }));

// expect: the look replaced does not set these keys: add them with Look.merge
Look.replace(card, Look.make({ color: "#000" }));

// expect: this look was widened to Look.Any
// SAFETY: the statement is of a look whose type was widened, which a cast does.
Look.merge(card as Look.Any, Look.empty);

// --- Tokens -------------------------------------------------------------------------------------

// expect: "bg": a default takes conditions of the page
Token.vars("t", { bg: { rest: "#fff", [hover]: "#000" } });

// expect: "bg": a default has a value where no condition holds: add rest
Token.vars("t", { bg: { [forced]: "#000" } });

// expect: a group's name is a literal
Token.vars(text, { bg: "#fff" });

// expect: "bg": a local token's default is one value, read where the token is: give its branches to a token it reads
Token.local("l", { bg: { rest: "#fff", [forced]: "#000" } });

// expect: a group's name is a literal
Token.local(text, { bg: "#fff" });

// expect: "bg": "#12" is no hex color
Token.local("l", { bg: "#12" });

// expect: 'nope' does not exist
Token.theme(tone, { nope: "#000" });

// --- Parts and overrides ------------------------------------------------------------------------

// expect: this contract refuses these keys", "boxShadow"
Part.override(ringed, Look.make({ boxShadow: shadow.ring }));

// expect: this part does not have these facts", "open"
Part.override(ringed, Look.make({ opacity: { rest: 1, "[data-open]": 0 } }));

// expect: this group was widened to Token.Group.Any
// SAFETY: as above, of a group.
Part.make("part", Part.noFacts, { tokens: [palette as Token.Group.Any] });

// A contract of the key of `ringed` that allows every key: an override made for it is one of
// the same component, which `ringed` takes where its grant allows as much.
const roomy = Part.make("ringed", Part.noFacts);

// expect: this override was not made for this contract: it sets these keys", "boxShadow"
Part.narrow(ringed, Part.override(roomy, Look.make({ boxShadow: "none" })));

// expect: Type '"free"' is not assignable to type '"ringed"'
Part.narrow(ringed, Part.override(free, Look.make({ zIndex: 1 })));

// expect: 'Fitting<"ringed", Grant<"animationName" | "boxShadow",
Button(h, { style: Part.override(roomy, Look.make({ boxShadow: "none" })) });

// expect: Type '"free"' is not assignable to type '"ringed"'
Button(h, { style: Part.override(free, Look.make({ zIndex: 1 })) });

// expect: the caller's override was not made for a contract Part.narrow made of an override of these keys
Override.compose(
  Part.override(ringed, Look.make({ zIndex: 1 })),
  Part.override(ringed, Look.make({ zIndex: 2 })),
);

declare const keyOfString: string;

declare const keyWithHole: `app/${string}`;

declare const keyOfTwo: "app/C" | "app/D";

// expect: a contract's key is a string literal, written in place
Part.make(keyOfString, Part.noFacts);

// expect: a contract's key is not empty
Part.make("", Part.noFacts);

// expect: this one has a hole of string or number, so it names many components
Part.make(keyWithHole, Part.noFacts);

// expect: this one is a union, which names several components
Part.make(keyOfTwo, Part.noFacts);

// A helper that hands its caller's key on: the caller's key is asked with the same sentences.
const contractOf = <const K extends string>(key: Part.Keyed<K>) => Part.make(key, Part.noFacts);

// expect: this one is a union, which names several components
contractOf(keyOfTwo);

// expect: a contract's key is a string literal, written in place
contractOf(keyOfString);

// --- Recipes ------------------------------------------------------------------------------------

// expect: "a" and "b" set one key and neither names more
Recipe.make(ringed, {
  base: Look.empty,
  variants: { a: { x: Look.make({ color: "#000" }) }, b: { y: Look.make({ color: "#111" }) } },
});

// expect: "pill" is not a case of "variant"
Recipe.make(ringed, {
  base: Look.empty,
  variants: { variant: fills, on: Recipe.flag() },
  compound: { c: { when: { variant: "pill", on: true }, look: card } },
});

// expect: a compound names a variant: `when` selects at least one
Recipe.make(ringed, {
  base: Look.empty,
  variants: { on: Recipe.flag() },
  compound: { c: { when: {}, look: card } },
});

// expect: "c" sets a key the variant "on" sets, and does not name it and one more
Recipe.make(ringed, {
  base: Look.empty,
  variants: { on: Recipe.flag(card), off: Recipe.flag() },
  compound: { c: { when: { off: true }, look: Look.make({ display: "flex" }) } },
});

// expect: the part writes these inline
Recipe.make(Part.make("part", Facts.arrow.block, {}), { base: Look.make({ insetInlineStart: 0 }) });

// expect: the cases of a variant are literals
// SAFETY: as above, of a variant's cases.
Recipe.make(ringed, { base: Look.empty, variants: { v: {} as Record<string, Look.Look<{}>> } });

// --- On an element ------------------------------------------------------------------------------

// expect: Type '"loud"' is not assignable to type '"ghost" | "outline" | "soft" | "solid" | undefined'
Style.on(h, "button", button, { props: { ...others, variant: "loud" } });

// expect: "bogus" is not a prop of this recipe
Style.on(h, "button", button, { props: { ...others, variant: undefined, bogus: 1 } as const });

// expect: these props of the recipe are not given: name each, `undefined` for its default", "active" | "disabled" | "icon" | "size" | "tone"
Style.on(h, "button", button, { props: { variant: "solid" } });

// expect: this recipe has a prop with no default: name each prop in { props }
Style.on(h, "div", root);

// expect: Property 'props' is missing in type '{ override: undefined; }' but required
Style.on(h, "div", root, { override: undefined });

// expect: Type '"free"' is not assignable to type '"painted"'
Style.on(h, "div", painted, { override: Part.override(free, Look.make({ opacity: 1 })) });

// expect: is not assignable to type 'Fitting<"painted", Only<"color", never>, never>'
Style.on(h, "div", painted, {
  override: Part.override(Part.make("painted", Part.noFacts), Look.make({ opacity: 1 })),
});

// expect: Style.on takes the view's h and a tag, and makes the element itself
Style.on(drawn, "div", card);

// expect: Style.on takes the view's h and a tag, and makes the element itself
Style.on(h.div.class("x"), "div", card);

// expect: h has no element "blink"
Style.on(h, "blink", card);

// expect: h has no element "el"
Style.on(h, "el", card);

// expect: this element's class and style are its recipe's
drawn.class("x");

// expect: this element's class and style are its recipe's
drawn.attr("style", "color: red");

// expect: this element's class and style are its recipe's
drawn.prop("className", "x");

// expect: a sealed element takes no forward hook
drawn.forward((node) => node);

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
Style.on(h, "div", stated).attr("data-selected", "");

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
Style.on(h, "div", stated).attrs({ "data-side": "top" });

// expect: h has no element "div"
Style.on({}, "div", card);

// expect: "progress" is a dynamic prop: its number is an inline declaration, and what is drawn here has no inline style
Style.bodyClass(
  Recipe.make(free, {
    base: Look.empty,
    dynamic: { progress: Token.dynamic("progress", { unit: "%", initial: 0 }) },
  }),
  { progress: 1 },
);

// --- One of several -----------------------------------------------------------------------------

// expect: these fields are one of several records: a look is one record
Look.make({ display: "grid", ...(flag ? { color: "#000" } : { color: "#111", opacity: 1 }) });

// expect: these fields are one of several records: a look is one record
Look.make(flag ? { color: "#000" } : { opacity: 1 });

// expect: what is drawn is one recipe or one look, and this is one of several
Style.on(h, "div", flag ? card : stated);

// expect: what is drawn is one recipe or one look, and this is one of several
Style.on(h, "div", flag ? painted : stated, {});

// expect: the case "y" is optional: a variant has a case or does not
Recipe.make(free, { base: Look.empty, variants: { a: someCases } });

// expect: this variant is one of several: its cases are one record
Recipe.make(free, { base: Look.empty, variants: { a: flag ? { x: card } : { y: card } } });

// expect: the default is one case: this one is one of several
Recipe.withDefault({ x: card, y: Look.empty }, flag ? "x" : "y");

// expect: a case is a look: Look.make({ … }), or Look.empty for a case that draws nothing
Recipe.optional({ sm: { paddingBlock: "1px" } });

// expect: a case is a look: Look.make({ … }), or Look.empty for a case that draws nothing
Recipe.make(free, { base: Look.empty, variants: { size: { sm: { paddingBlock: "1px" } } } });

// expect: these values are one of several records: a theme is one record
Token.theme(tone, flag ? { base: "#000" } : { on: "#111" });

// expect: allow is a list written in place, or one declared "as const": this one is an array
Part.make("part", Part.noFacts, { allow: widened });

// expect: deny is a list written in place, or one declared "as const": this one is an array
Part.make("part", Part.noFacts, { deny: emptied });

// expect: "colr" is no longhand: a contract denies longhands
Part.make("part", Part.noFacts, { deny: ["boxShadow", "colr"] });

// expect: "padding" is no key a caller of this part may set
Part.make("part", Part.noFacts, { allow: ["color", "padding"] });

// expect: a contract has deny or allow, not both
Part.make("part", Part.noFacts, { allow: ["color"], deny: ["opacity"] });

// expect: the state "open" is optional: a part has a state or does not
Part.facts({ states: someStates });

// expect: the values of the state "side" are literals: these were widened to string
Part.facts({ states: { side: sides } });

// --- What Style.on is given ---------------------------------------------------------------------

// expect: a contract is not drawn: draw the recipe made with it
Style.on(h, "div", free);

// expect: an override is drawn over a recipe: it is the override option, beside the recipe's props
Style.on(h, "div", Part.override(free, card));

// expect: this look reads a state or a custom property of a part
Style.on(h, "div", Look.make({ opacity: { rest: 1, "[data-open]": 0.5 } }));

// expect: what is drawn is a recipe or a look made in a style module
Style.on(h, "div", "a0 b1");

// expect: this element's class and style are its recipe's
Style.on(h, "svg", card).class("x");

// expect: this element's class and style are its recipe's
Style.on(h, "path", card).attr("class", "x");

// expect: this element's class and style are its recipe's
Style.on(h, "path", card).attrs({ style: "color: red" });

// expect: a sealed element takes no forward hook
Style.on(h, "svg", card).forward((node) => node);

// expect: the option duration does not take "150": a number is written as a number (150), and a length, a time or an angle with its unit ("150px", "150ms")
Motion.animate(errsRun, { duration: "150" });

// expect: the share is a number from 0 to 100
Css.mix("#000", 120, "#fff");

// expect: the share is a number from 0 to 100
Css.mix("#000", -1, "#fff");

// expect: an x coordinate of a curve is a number from 0 to 1
Css.cubicBezier(2, 0, 0.5, 1);

// expect: an x coordinate of a curve is a number from 0 to 1
Css.cubicBezier(0.2, 0, 1.5, 1);

// --- One condition twice, empty branches --------------------------------------------------------

// expect: "color": "@forced-colors&:focus-visible" is written twice, once under one key and once nested: write one branch
Look.make({
  color: { rest: "#000", [Cond.and(forced, focused)]: "#111", [forced]: { [focused]: "#222" } },
});

// expect: "color": ":hover&@hover" is written twice, once under one key and once nested
Look.make({ color: { rest: "#000", [hover]: "#111", [Cond.hover]: { [Cond.hoverable]: "#222" } } });

// expect: "color": "@forced-colors&:focus-visible" is written twice
Look.make({
  color: {
    rest: "#000",
    [Cond.and(forced, focused)]: Css.system("Highlight"),
    [forced]: { [focused]: Css.system("Canvas") },
  },
});

// expect: "a": "@forced-colors&@dark" is written twice
Token.vars("twice", {
  a: { rest: "#fff", [Cond.and(forced, Cond.dark)]: "#111", [forced]: { [Cond.dark]: "#222" } },
});

// expect: "base": "@forced-colors&:focus-visible" is written twice
Token.theme(plainTone, {
  base: { rest: "#fff", [Cond.and(forced, focused)]: "#111", [forced]: { [focused]: "#222" } },
});

// expect: "color": the branch ":hover&@hover" is empty: give it a value
Look.make({ color: { rest: "#000", [hover]: {} } });

// expect: "color": the branch "!@forced-colors" is empty: give it a value
Look.make({ color: { [forced]: { [Cond.not(forced)]: {} } } });

// expect: "color": the branch ":hover&@hover" is empty: give it a value
Look.make({ "::before": { color: { rest: "#000", [hover]: {} } } });

// expect: "a": the branch "@forced-colors" is empty: give it a value
Token.vars("hollow", { a: { rest: "#fff", [forced]: {} } });

// expect: "base": the branch "@forced-colors" is empty: give it a value
Token.theme(plainTone, { base: { rest: "#fff", [forced]: {} } });

// expect: "color" has no value: give it one, or leave the key out
Look.make({ color: {} });

// expect: "color": the branch ":hover&@hover" has one value: write it without the braces
Look.make({ color: { rest: "#000", [hover]: { rest: "#111" } } });

// expect: "color": the branch ":focus-visible" has one value: write it without the braces
Look.make({
  color: {
    [forced]: { rest: Css.system("CanvasText"), [focused]: { rest: Css.system("Highlight") } },
  },
});

// expect: "a": the branch "@forced-colors" has one value: write it without the braces
Token.vars("lone", { a: { rest: "#fff", [forced]: { rest: "#000" } } });

// --- Values a browser drops ---------------------------------------------------------------------

// expect: "color": "#12" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa
Look.make({ color: "#12" });

// expect: "color": "#nothex" is no hex color
Look.make({ color: { rest: "#000", [hover]: "#nothex" } });

// expect: "a": "#12345" is no hex color
Token.vars("hexed", { a: "#12345" });

// expect: "zIndex" takes a whole number
Look.make({ zIndex: 1.5 });

// expect: "opacity" takes no number above 1
Look.make({ opacity: 2 });

// expect: "fontWeight" takes no number below 1
Look.make({ fontWeight: 0 });

// expect: "fontWeight" takes no number above 1000
Look.make({ fontWeight: 1001 });

// expect: "gridColumnStart" takes any whole number but 0
Look.make({ gridColumnStart: 0 });

// expect: "opacity" takes no number above 1
Motion.keyframes({ to: { opacity: 2 } });

// expect: "color": "#nothex" is no hex color
Motion.keyframes({ to: { color: "#nothex" } });

// expect: this key and another of this frame set one longhand: write the longhands
Motion.keyframes({ from: { paddingInline: 0, paddingInlineStart: "1rem" } }, { reduced: "none" });

// expect: "150%" is no stop: from, to, or 0% to 100%
Motion.keyframes({ "150%": { opacity: 1 } });

// expect: "-10%" is no stop: from, to, or 0% to 100%
Motion.keyframes({ "-10%": { opacity: 0 } });

// expect: "5.0%" is no stop: from, to, or 0% to 100%
Motion.keyframes({ "5.0%": { opacity: 0 } });

// --- Conditions held to their constructors ------------------------------------------------------

// expect: a value given as text is a keyword: a value Css makes is named with { as }
Cond.supports("color", "#fff&!@forced-colors");

// expect: a value given as text is a keyword: a value Css makes is named with { as }
Cond.supports("color", "#nothex");

// expect: a mark is read by a state or a pseudo-class of the marked element: join a condition of the page with Cond.and
Cond.within(Cond.mark("lane"), Cond.forcedColors);

// expect: a scope with no limit is Cond.within(root)
Cond.scope(visitedMark);

// expect: a mark is read by a state or a pseudo-class of the marked element
Cond.within(Cond.mark("lane"), Cond.minWidth("48rem"));

// expect: a mark is read by a state or a pseudo-class of the marked element
Cond.beside(Cond.mark("lane"), Cond.within(Cond.mark("road")));

// expect: ":hover" is named twice
Cond.and(Cond.hover, Cond.hover);

// expect: ":hover" is named twice
Cond.and(Cond.and(Cond.hover, Cond.dark), Cond.hover);

// expect: "@min-resolution:-1dppx": a density is a plain decimal, written one way: "2dppx", "1.5dppx"
Cond.minResolution("-1dppx");

// expect: "@min-resolution:0dppx": a density is above 0
Cond.minResolution("0dppx");

// expect: "color": "@min-width:-5rem": a width is a plain decimal with its unit
Look.make({ color: { rest: "#000", "@min-width:-5rem": "#111" } });

// expect: "color": "@min-width:1e3rem": a width is a plain decimal with its unit
Look.make({ color: { rest: "#000", "@min-width:1e3rem": "#111" } });

// expect: "color": "@min-width:48.0rem": a width is a plain decimal with its unit
Look.make({ color: { rest: "#000", "@min-width:48rem": "#111", "@min-width:48.0rem": "#222" } });

// expect: "color": "~min-inline-size(nope):1banana": a width is in rem or px
Look.make({ color: { rest: "#000", "~min-inline-size(nope):1banana": "#111" } });

// expect: "color": "!@min-resolution:01dppx": a density is a plain decimal
Look.make({ color: { rest: "#000", "!@min-resolution:01dppx": "#111" } });

// --- Names that are no one literal --------------------------------------------------------------

// expect: a group's name is letters and digits, a lowercase letter first: "a.b" is not
Token.vars("a.b", { c: "#111" });

// expect: a group's name is letters and digits, a lowercase letter first: "" is not
Token.local("", { c: "#111" });

// expect: a group's name is letters and digits, a lowercase letter first: "1st" is not
Token.consts("1st", { c: "#111" });

// expect: a token's name is letters and digits, a lowercase letter first: "x;color:red" is not
Token.vars("spelt", { "x;color:red": "#111" });

// expect: a dynamic property's name is letters and digits, a lowercase letter first: "a;b" is not
Token.dynamic("a;b", { unit: "px", initial: 0 });

// expect: a mark's name is letters and digits, a lowercase letter first: "a b" is not
Cond.mark("a b");

// expect: a state is named as its data-* attribute is, in lowercase words joined by a hyphen: "Open" is not
Part.facts({ states: { Open: true } });

// expect: a state is named as its data-* attribute is, in lowercase words joined by a hyphen: "a--b" is not
Part.facts({ states: { "a--b": true } });

// expect: a state's value is letters, digits, hyphens and underscores: "a]b" is not
Part.facts({ states: { side: ["top", "a]b"] } });

// expect: a part's variable is letters and digits, a lowercase letter first: "anchor-width" is not
Part.facts({ vars: { "anchor-width": "length" } });

// expect: a group's name is a literal: this one was widened to string
Token.vars(pattern, { x: "#000" });

// expect: a group's tokens are literals: these were widened to string
Token.vars("patterned", patternTokens);

// expect: a dynamic property's name is a literal: this one was widened to string
Token.dynamic(pattern, { unit: "%", initial: 0 });

// expect: a part's states are literals: these were widened to string
Part.facts({ states: patternStates });

// expect: the values of the state "side" are literals: these were widened to string
Part.facts({ states: { side: [pattern] } });

// expect: the cases of a variant are literals: these were widened to string
Recipe.make(free, { base: Look.empty, variants: { v: patternCases } });

// expect: "base" reads itself: a token's value in a subtree does not read the token
Token.theme(tone, { base: tone.base });

// expect: "base" reads "on", which reads "base": a token's value in a subtree does not read the token
Token.theme(tone, { base: tone.on, on: tone.base });

// Two groups of one label: the types know a theme's key by its group's label, so a merge of a
// theme of each is refused, and not sent to Look.replace, which the build refuses (round tokens1).
const otherTone = Token.vars("tone", { base: "#4c1d95", on: "#ffffff" });

// expect: these keys theme two token groups that share a label: the types key a theme by its group's label and the build by the group, so give one of the two groups another label
Look.merge(Token.theme(tone, { base: "#111111" }), Token.theme(otherTone, { base: "#222222" }));

// The build reads the two keys as two, which the look replaced does not set (round tokens2: the
// types took the replacement, and the build refused it).
// expect: these keys theme two token groups that share a label: the types key a theme by its group's label and the build by the group, so give one of the two groups another label
Look.replace(Token.theme(tone, { base: "#111111" }), Token.theme(otherTone, { base: "#222222" }));

// Two groups of one label whose defaults differ only in a value Css made: one identity to the
// types, which cannot say whether a merge of a theme of each is of one group or of two.
const twinOne = Token.vars("errsTwin", { mixed: Css.mix("#000000", 40, "#ffffff") });

const twinTwo = Token.vars("errsTwin", { mixed: Css.mix("#000000", 60, "#ffffff") });

// expect: both looks theme these keys: of one token group, Look.replace says which theme is drawn; of two groups of one label whose defaults the types cannot tell apart (a value Css made, as Css.mix, holds no arguments in its type), give one of the two another label
Look.merge(Token.theme(twinOne, { mixed: "#111111" }), Token.theme(twinTwo, { mixed: "#222222" }));

// expect: "mixed" reads itself: a token's value in a subtree does not read the token. The types read a token of another group of this label as this group's where the defaults differ only in a value Css made (Css.mix holds no arguments in its type): if the token read is another group's, give that group another label
Token.theme(twinOne, { mixed: twinTwo.mixed });

// A contract that lists `tone`, and a theme or a read of another group of that label (round
// tokens2: the types passed both by the label).
const listsTone = Part.make("listsTone", Part.noFacts, { deny: ["color"], tokens: [tone] });

// expect: this contract lists a token group of the label these keys theme, and the look themes another group of that label: theme the group the contract lists, or give the other one another label
Part.override(listsTone, Token.theme(otherTone, { base: "#222222" }));

// expect: a key this contract refuses a caller reads a token of another group of a label the contract lists, which an element around can set: read the group the contract lists, or give the other group another label and list it
Recipe.make(listsTone, { base: Look.make({ color: otherTone.base }) });

// --- Recipes, widened and dynamic ---------------------------------------------------------------

// expect: the variants of a recipe are literals: these were widened to string
Recipe.make(free, { base: Look.empty, variants: wideVariants });

// expect: the compounds of a recipe are literals: these were widened to string
Recipe.make(free, { base: Look.empty, variants: { on: Recipe.flag() }, compound: wideCompound });

// expect: the dynamic props of a recipe are literals: these were widened to string
Recipe.make(free, { base: Look.empty, dynamic: wideDynamic });

// expect: "toString" is a member of every object: name the variant otherwise
Recipe.make(free, { base: Look.empty, variants: { toString: Recipe.flag() } });

// expect: a compound names more than one variant: give `when`, or write these looks as the variant's cases
Recipe.make(free, {
  base: Look.empty,
  variants: { fill: Recipe.literals(["a", "b"]) },
  compound: { solo: { by: "fill", looks: { a: Look.make({ opacity: 1 }), b: Look.empty } } },
});

// expect: these dynamic properties are read and not listed under `dynamic`
Recipe.make(free, { base: filling });

// expect: these dynamic properties are read and not listed under `dynamic`
Recipe.make(free, { base: Look.empty, variants: { on: Recipe.flag(filling) } });

// expect: "a" and "b" give one dynamic property
Recipe.make(free, { base: filling, dynamic: { a: fill, b: fill } });

// expect: an override reads no dynamic property: its number is the recipe's to give
Part.override(free, filling);

// expect: this look reads a dynamic property: a recipe that lists it under `dynamic` draws it, and its view gives the number
Style.on(h, "div", filling);

// --- A look or a contract widened ---------------------------------------------------------------

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Look.merge(anyLook, card);

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Look.merge(card, anyLook);

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Look.replace(card, anyLook);

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Recipe.flag(anyLook);

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Recipe.make(free, { base: anyLook });

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
Part.override(free, anyLook);

// One look: a forgotten second look is an error at the call, and there is no piped form.
// expect: Look.merge takes two or more looks: one look is that look, and Look.merge has no piped form
Look.merge(card);

// expect: Look.merge takes two or more looks: one look is that look, and Look.merge has no piped form
pipe(card, Look.merge(Look.make({ opacity: 1 })));

// The look itself is inferred, and not its fields: of `flag ? a : b` the fields of one look were
// inferred, and the other was "not assignable" with no sentence.
// expect: this look is one of several: a look is one record
Look.merge(flag ? card : Look.make({ color: "#000" }), Look.make({ opacity: 1 }));

// expect: this look is one of several: a look is one record
Look.merge(Look.make({ opacity: 1 }), flag ? card : Look.make({ color: "#000" }));

// expect: this look is one of several: a look is one record
Look.replace(flag ? card : Look.make({ display: "flex" }), Look.make({ display: "block" }));

// expect: this look is one of several: a look is one record
Look.replace(card, flag ? card : Look.make({ display: "flex" }));

// expect: this look is one of several: a look is one record
Recipe.flag(flag ? card : Look.make({ color: "#000" }));

// expect: this look is one of several: a look is one record
Recipe.make(free, { base: flag ? card : Look.make({ color: "#000" }) });

// expect: this look is one of several: a look is one record
Part.override(free, flag ? card : Look.make({ color: "#000" }));

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.make(free, {
  base: Look.empty,
  variants: { one: { on: flag ? card : Look.make({ color: "#000" }) } },
});

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.optional({ on: flag ? card : Look.make({ color: "#000" }) });

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.withDefault({ on: flag ? card : Look.make({ color: "#000" }), off: Look.empty }, "on");

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.like(Recipe.literals(["on", "off"]), {
  on: flag ? card : Look.make({ color: "#000" }),
  off: Look.empty,
});

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.make(free, {
  base: Look.empty,
  variants: { a: Recipe.flag(), b: Recipe.flag() },
  compound: {
    ab: { when: { a: true, b: true }, look: flag ? card : Look.make({ color: "#000" }) },
  },
});

// expect: this look is one of several: a case is one look. A choice a view makes is a case of its own
Recipe.make(free, {
  base: Look.empty,
  variants: { a: Recipe.flag(), t: { x: card, y: card } },
  compound: {
    at: {
      when: { a: true },
      by: "t",
      looks: { x: flag ? card : Look.make({ color: "#000" }), y: Look.empty },
    },
  },
});

// expect: a case is not named "undefined": that is the row of a prop left out
Recipe.optional({ undefined: card, on: Look.empty });

// expect: a case is not named "undefined": that is the row of a prop left out
Recipe.make(free, { base: Look.empty, variants: { one: { undefined: card, on: Look.empty } } });

// expect: "md" is not a case of this variant
Recipe.withDefault({ sm: card, lg: Look.empty }, "md");

// expect: the default is one case, a literal: this one was widened to string
Recipe.withDefault({ sm: card, lg: Look.empty }, text);

// expect: Look.merge takes its looks written out: of a list of unknown length the types read no field
Look.merge(...someLooks);

// expect: Look.merge takes its looks written out: of a list of unknown length the types read no field
Look.merge(...restLooks);

// expect: a theme sets a token: this one sets none
Token.theme(tone, {});

// expect: a group made by Token.consts takes no theme
Token.theme(fixedSpace, { sm: "2px" });

// expect: a group made by Token.consts takes no theme, so no contract lists it
Part.make("part", Part.noFacts, { tokens: [fixedSpace] });

// expect: "::before" has no field: give it one, or leave it out
Look.make({ "::before": {} });

// expect: keyframes have a stop: from, to, or 0% to 100%
Motion.keyframes({});

// expect: a stop sets a property: this one sets none
Motion.keyframes({ from: {} });

// expect: "from" and "0%" are one stop: write one
Motion.keyframes({ from: { opacity: 0 }, "0%": { opacity: 1 } });

// expect: "to" and "100%" are one stop: write one
Motion.keyframes({ to: { opacity: 0 }, "100%": { opacity: 1 } });

// expect: this contract was widened to Part.Any: its facts are not known, so nothing can be held to it
Recipe.make(anyPart, { base: Look.empty });

// expect: this contract was widened to Part.Any: its facts are not known, so nothing can be held to it
Part.override(anyPart, card);

// --- What a part returns, and the head ----------------------------------------------------------

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: () => "not an element" });

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: () => null });

// expect: Object is possibly 'undefined'
Style.on(h, "div", card, { part: menu.empty }).children("No matches");

// expect: "bogus" is not a prop of this recipe
Style.bodyClass(button, { ...headProps, bogus: 1 });

const errsPage = Surface.ground("errsPage", { fill: "#ffffff", ink: "#171717" });

// expect: a font size on <html> changes what rem means for the reader: set it on <body>
Style.htmlClass(Look.merge(Surface.page(errsPage), Look.make({ fontSize: "62.5%" })));

// expect: an app paints one ground: make it with Surface.ground and draw <html> with Surface.page
Style.htmlClass(Look.make({ scrollbarGutter: "stable" }));

// expect: <html> draws the page's ground, not another surface: draw a region inside the page, and hold the page's scheme with Surface.page(ground, { scheme })
Style.htmlClass(
  Surface.make(Surface.ground("errsGround", { fill: "#ffffff", ink: "#171717" }), {
    label: "errsNight",
    fill: "#000000",
    ink: "#ededed",
    scheme: "dark",
  }),
);

// expect: "bogus" is not a prop of this recipe
Style.bodyClass(button, looseHead);

// expect: this recipe is for a part, with its states and inline styles: what is drawn here is no part
Style.bodyClass(stated);

// --- Looks made and put together inside another call ---------------------------------------------
// A constructor's check is asked once its fields are inferred, and a combinator's result is not
// inferred from the parameter it is given to (test/cost.test.ts holds what that saves). What is
// refused is refused all the same, on the argument that is wrong.

// expect: "position" does not take "flx"
Look.merge(card, Look.make({ position: "flx" }));

// expect: "color": "#12" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa
Look.merge(card, Look.make({ color: { rest: "#000", [hover]: "#12" } }));

// expect: both looks set these keys: Look.replace says which one is drawn
Look.merge(card, Look.merge(Look.make({ color: "#000" }), Look.make({ color: "#fff" })));

// expect: both looks set these keys: Look.replace says which one is drawn
Look.merge(card, Look.replace(card, Look.make({ display: "flex" })));

// expect: another of these looks sets these keys too: Look.replace says which one is drawn
Look.merge(card, Look.make({ opacity: 1 }), Look.replace(card, Look.make({ display: "flex" })));

// expect: the look replaced does not set these keys: add them with Look.merge
Look.replace(card, Look.merge(Look.make({ display: "flex" }), Look.make({ color: "#000" })));

// expect: the look replaced does not set these keys: add them with Look.merge
Look.replace(card, Look.merge(Look.make({ display: "flex" }), Look.make({ color: "#000" })));

// expect: the part writes these inline
Recipe.make(Part.make("part", Part.facts({ writes: ["display"] }), {}), {
  base: Look.replace(card, Look.make({ display: "flex" })),
});

// expect: this contract refuses these keys
Part.override(ringed, Look.merge(card, Look.make({ boxShadow: shadow.none })));

// --- A number with a unit, as JavaScript prints it ------------------------------------------------

// expect: "inlineSize": "+1rem" is not a number as JavaScript prints it
Look.make({ inlineSize: "+1rem" });

// expect: "inlineSize": ".5rem" is not a number as JavaScript prints it
Look.make({ inlineSize: ".5rem" });

// expect: "inlineSize": " 1px" is not a number as JavaScript prints it
Look.make({ inlineSize: " 1px" });

// expect: the option duration: "0x10ms" is not a number as JavaScript prints it: write 0.5s, 120ms
Motion.animate(errsRun, { duration: "0x10ms" });

// expect: "inlineSize" does not take "Infinitypx"
Look.make({ inlineSize: "Infinitypx" });

export { panel };

// --- What a part does to the element it is given ----------------------------------------------

// expect: this element's class and style are its recipe's
Style.on(h, "div", card, { part: (element) => element.style({ boxShadow: "none" }) });

// expect: this element's class and style are its recipe's
Style.on(h, "div", card, { part: (element) => element.class("mine") });

// expect: a sealed element takes no forward hook
Style.on(h, "div", card, {
  part: (element) => element.forward((node) => node.attr("style", "box-shadow:none")),
});

// --- Filters, a text's shadow, a span of tracks, and a visited link ----------------------------

// expect: "filter" does not take "blur(4px)": Css.filter, Css.url and Css.list make the values it takes
Look.make({ filter: "blur(4px)" });

// expect: a filter, blend or mask changes the colors of text after they are checked: draw it on a Surface.decor. A look's filter is Css.filter({ dropShadow })
Look.make({ filter: Css.filter({ brightness: 0.5 }) });

// expect: a backdrop filter of a look takes blur and dropShadow alone: the others change the colors text is read over
Look.make({ backdropFilter: Css.filter({ saturate: 1.8 }) });

// expect: an opacity is a number literal: the check reads a token, a calculation or a part's fact of it nowhere exactly. A Surface.decor takes any
Look.make({ opacity: Css.minus(1, 0.5) });

// expect: "backgroundColor" is written by a Surface: Surface.make for a region others lie on, Surface.own for a control's fill and label, Surface.decor for a fill that holds no text
Look.make({ backgroundColor: "#ffffff" });

// expect: "colorScheme" is written by Surface.page or Surface.make with scheme, so the build reads the region in the scheme it draws
Look.make({ colorScheme: "dark" });

// expect: text clipped to a background has no single color to check: Surface.textFill paints it in one
Surface.decor({ fill: "#0068d6", clip: "text" });

// expect: a surface's fill has a value at rest: where no branch holds, the engine draws its own
Surface.own({ label: "errsHovered", fill: { [hover]: "#0068d6" }, ink: "#ffffff" });

// expect: "backdropFilter" takes no value of the kind "shadow": Css.filter, Css.url and Css.list make the values it takes
Look.make({ backdropFilter: Css.shadow({ color: "#000" }) });

// expect: "textShadow" takes no value of the kind "shadow": Css.textShadow makes a value it takes
Look.make({ textShadow: Css.shadow({ color: "#000" }) });

// expect: "boxShadow" takes no value of the kind "textShadow"
Look.make({ boxShadow: Css.textShadow({ color: "#000" }) });

// expect: "gridColumnEnd" does not take "span 2"
Look.make({ gridColumnEnd: "span 2" });

// expect: "gridRowEnd" takes any whole number but 0
Look.make({ gridRowEnd: 0 });

// expect: "lineClamp" takes no number below 1
Look.make({ lineClamp: 0 });

// expect: "lineClamp" takes a whole number
Look.make({ lineClamp: 2.5 });

// expect: "opacity": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Look.make({ opacity: { rest: 1, [Cond.visited]: 0.5 } });

// expect: "textDecorationLine": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Look.make({
  textDecorationLine: { rest: "underline", [hover]: { rest: "none", [Cond.visited]: "none" } },
});

// A visited link that is marked, read from an element inside it or around it, is one too.
// expect: "opacity": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Look.make({ opacity: { rest: 1, [Cond.within(visitedMark, Cond.visited)]: 0.5 } });

// expect: "display": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Look.make({ display: { rest: "block", [Cond.has(visitedMark, Cond.visited)]: "none" } });

// A custom property is none of them either.
// expect: "base": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Token.theme(plainTone, { base: { rest: "#000", [Cond.visited]: "#111" } });

// --- A key the contract refuses, and the token groups it reads ---------------------------------

const openGroup = Token.vars("errsOpen", { ink: "#000001", size: "1px" });

const throughGroup = Token.local("errsThrough", { ink: openGroup.ink });

const followsGroup = Token.vars("errsFollows", { ink: openGroup.ink });

const pageGroup = Token.consts("errsPage", { ink: openGroup.ink });

const ownGroup = Token.local("errsOwn", { ink: "#000002" });

const shut = Part.make("shut", Part.noFacts, { deny: ["boxShadow", "color"] });

const shutFollows = Part.make("shutFollows", Part.noFacts, {
  deny: ["color"],
  tokens: [followsGroup],
});

const allowsOpacity = Part.make("allowsOpacity", Part.noFacts, { allow: ["opacity"] });

const listedGroup = Token.vars("errsListed", { ink: "#000006" });

const alsoListedGroup = Token.vars("errsAlsoListed", { ink: "#000007" });

const shutListed = Part.make("shutListed", Part.noFacts, {
  deny: ["color"],
  tokens: [listedGroup, alsoListedGroup],
});

// expect: a key this contract refuses a caller reads these token groups, which an element around can set: list each in the contract's tokens, or make it with Token.local or Token.consts
Recipe.make(shut, { base: Look.make({ color: openGroup.ink }) });

// A composed value reads what its parts read.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, {
  base: Look.make({ boxShadow: Css.shadow({ spread: "1px", color: openGroup.ink }) }),
});

// A value by condition reads what each branch reads.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, { base: Look.make({ color: { rest: "#000", [hover]: openGroup.ink } }) });

// Through a local token's default, which is written where the token is read.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, { base: Look.make({ color: throughGroup.ink }) });

// Through the default of a group the contract lists.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shutFollows, { base: Look.make({ color: followsGroup.ink }) });

// Through the default of a group no theme sets.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, { base: Look.make({ color: pageGroup.ink }) });

// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, {
  base: Look.empty,
  variants: { lit: Recipe.flag(Look.make({ color: openGroup.ink })) },
});

// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, {
  base: Look.empty,
  variants: { tone: { plain: Look.empty, loud: Look.make({ color: openGroup.ink }) } },
});

// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, {
  base: Look.empty,
  variants: { a: Recipe.flag(), b: Recipe.flag() },
  compound: { ab: { when: { a: true, b: true }, look: Look.make({ color: openGroup.ink }) } },
});

// Under an allow list every key but the allowed is refused.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(allowsOpacity, { base: Look.make({ rowGap: openGroup.size }) });

// A pseudo-element the contract does not list is refused whole.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, { base: Look.make({ "::before": { opacity: 1, rowGap: openGroup.size } }) });

// A token the recipe sets is a key too, and no caller's where its group is not listed.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, { base: Token.theme(ownGroup, { ink: openGroup.ink }) });

// Keyframes animate what no contract leaves a caller, and are held to what their declarations
// read.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shut, {
  base: Motion.animations(
    Motion.animate(Motion.keyframes({ from: { opacity: 0 }, to: { color: openGroup.ink } }), {
      duration: "1s",
    }),
  ),
});

// A token the look themes reads what it is themed to: the group is listed, and the value it is
// set to here reads one that is not.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shutListed, {
  base: Look.merge(
    Token.theme(listedGroup, { ink: openGroup.ink }),
    Look.make({ color: listedGroup.ink }),
  ),
});

// And through a token the look themes to another listed one it themes in turn.
// expect: a key this contract refuses a caller reads these token groups, which an element around can set
Recipe.make(shutListed, {
  base: Look.merge(
    Token.theme(listedGroup, { ink: alsoListedGroup.ink }),
    Token.theme(alsoListedGroup, { ink: openGroup.ink }),
    Look.make({ color: listedGroup.ink }),
  ),
});

// --- The piped forms refuse what the data-first forms do ---------------------------------------

// expect: the look replaced does not set these keys: add them with Look.merge
pipe(card, Look.replace(Look.make({ color: "#000" })));

// expect: this look is one of several: a look is one record
pipe(flag ? card : Look.make({ color: "#000" }), Look.replace(Look.make({ color: "#111" })));

// expect: this look was widened to Look.Any: its fields are not known, so nothing can be said of it
pipe(anyLook, Look.replace(card));

// expect: this contract refuses these keys
pipe(Look.make({ boxShadow: "none" }), Part.override(ringed));

// expect: this part does not have these facts
pipe(Look.make({ opacity: { rest: 1, "[data-closed]": 0 } }), Part.override(free));

// expect: this look is one of several: a look is one record
pipe(flag ? card : Look.make({ color: "#000" }), Part.override(free));

// expect: this contract was widened to Part.Any: its facts are not known, so nothing can be held to it
pipe(card, Part.override(anyPart));

// A value that is no look has that one sentence: of its keys nothing is said.
// expect: this is no look: Look.make({ … }) makes one, and Look.empty is the look that sets nothing
// never: reduced to 'never'
pipe("a0", Look.replace(card));

// expect: this is no look: Look.make({ … }) makes one, and Look.empty is the look that sets nothing
// never: is not assignable to type 'Like'
pipe("a0", Part.override(free));

// Under `flow` the function is made before its look is known: one piped combinator is held to
// its look where the function is called.
// expect: the look replaced does not set these keys: add them with Look.merge
flow(Look.replace(Look.make({ color: "#000" })))(card);

// expect: this contract refuses these keys
flow(Part.override(ringed))(Look.make({ boxShadow: "none" }));

// --- Sentences a first attempt at a dialog, a table and a gallery met in other words -------------

// A recipe with no base: the base is named, also where it sets nothing.
// expect: a recipe names its base, the look every combination has: Look.empty for a base that sets nothing
// never: this is no look
Recipe.make(free, { variants: { on: Recipe.flag(card) } });

// A calculation written as text, in a constructor that takes values.
// expect: Css.min does not take "calc(100vw + 2rem)": a calculation is not written as text. Css.plus, Css.minus, Css.times and Css.over make one
Css.min("32rem", "calc(100vw + 2rem)");

// The one error, and nothing of the facts of a part: the look reads none.
// expect: Css.min does not take "calc(100vw + 2rem)": a calculation is not written as text. Css.plus, Css.minus, Css.times and Css.over make one
// never: this part does not have these facts
Recipe.make(free, {
  base: Look.make({ maxInlineSize: Css.min("32rem", "calc(100vw + 2rem)") }),
});

// expect: Css.max does not take "2s": it takes values of one kind, and its first is of the kind length
Css.max("1rem", "2s");

// expect: Css.plus does not take "wide": it takes a length, a number, a time or an angle, each written with its unit
Css.plus("wide", "1px");

// expect: Css.minus does not take "1px": it takes values of one kind, and its first is of the kind number
Css.minus(3, "1px");

// expect: write borderBlockEndWidth, borderBlockEndStyle, borderBlockEndColor
Look.make({ borderBlockEnd: "1px solid" });

// expect: write lineClamp
Look.make({ WebkitLineClamp: 2 });

// A text's shadow has no spread: the field is refused, in a record written in place and in one
// of a variable, and a layer's color is its own.
// expect: "spread" is no part of a text's shadow: it has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow)
Css.textShadow({ spread: "1px", color: "#000000" });

// expect: "inset" is no part of a text's shadow: it has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow)
Css.textShadow({ y: "1px", color: "#000000" }, insetLayer);

// --- The element a part and a wrap return ------------------------------------------------------

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: () => h.div });

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: () => h.span.children("another") });

// An element drawn before is sealed too, and is not the one lent.
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: () => drawn });

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => (flag ? element : h.div) });

// A function typed to take any element returns the type of none that was lent.
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element: typeof h.div) => element.attr("id", "a") });

// An element that holds the lent one is not it: of another tag,
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => h.section.children(element) });

// of the lent one's own tag,
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => h.div.children(element) });

// with an attribute of its own,
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => h.div.attr("id", "outer").children(element) });

// or given to a component of effect/ui/kit, which returns the holder's requirements.
// expect: a part returns the element it is given, or undefined where it draws none
Style.on(
  h,
  "button",
  Look.merge(card, Surface.own({ label: "errsPart", fill: "transparent", ink: "#171717" })),
  {
    part: (element) => UiButton.Button(h, { element: h.button.children(element) }),
  },
);

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => drawn.children(element) });

// expect: a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", card, { part: (element) => h.section.children(h.div.children(element)) });

// expect: wrap returns an element that holds the one it is given: h.section.children(drawn)
Style.on(h, "div", card, { wrap: () => h.section });

// expect: wrap returns an element that holds the one it is given: h.section.children(drawn)
Style.on(h, "div", card, { wrap: () => drawn });

// --- What wrap is given, and an element lent to a part: sealed as any drawn one -----------------

// expect: this element's class and style are its recipe's
Style.on(h, "div", stated, {
  wrap: (placing) => h.section.children(placing.attr("style", "box-shadow:none")),
});

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
Style.on(h, "div", stated, {
  wrap: (placing) => h.section.children(placing.attr("data-selected", "")),
});

// expect: a sealed element takes no forward hook
Style.on(h, "div", stated, {
  wrap: (placing) => h.section.children(placing.forward((node) => node)),
});

// expect: this element's class and style are its recipe's
Style.on(h, "div", card, {
  part: (element) =>
    element.children(
      Style.on(h, "div", stated, { lend: element }).attr("style", "box-shadow:none"),
    ),
});

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
Style.on(h, "div", card, {
  part: (element) =>
    element.children(Style.on(h, "div", stated, { lend: element }).attr("data-selected", "")),
});

// expect: is not assignable to type 'Lending'
Style.on(h, "div", stated, { lend: true });

// expect: is not assignable to type 'Lending'
Style.on(h, "div", stated, { lend: drawn });

// --- A component of effect/ui/kit given a drawn element ----------------------------------------

// expect: Type 'Drawn' is not assignable to type 'never'
export const pressed: Html.Element<never, never, Html.Events, HTMLButtonElement, "button"> =
  UiButton.Button(h, { element: Style.on(h, "button", card) });

// expect: Type 'Drawn' is not assignable to type 'never'
export const classed: Html.Element<never, never, Html.Events, HTMLButtonElement, "button"> =
  UiButton.Button(h, { element: Style.on(h, "button", card) }).class("mine");

// --- A sealed element's attributes, named by what the types read -------------------------------

// expect: this element's class and style are its recipe's
drawn.attr(flag ? "style" : "id", "x");

// expect: this element's class and style are its recipe's
drawn.prop(flag ? "className" : "id", "x");

// expect: a sealed element's attributes are named by literals
drawn.attr(text, "x");

// expect: a sealed element's attributes are named by literals
drawn.attrs(someAttributes);

// expect: a sealed element takes no dataset
drawn.prop("dataset", { selected: "" });

// expect: this attribute is a state of the element's part
Style.on(h, "div", stated).attr(flag ? "data-selected" : "data-x", "");

// --- Conditions that imply and exclude each other ------------------------------------------------

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.odd, Cond.even);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.focusVisible, Cond.not(Cond.focus));

// expect: "color": ":focus" and ":hover" can both hold and neither says more: say what is drawn where both hold, by nesting one in the other: { ":focus": { rest: a, ":hover": b }, ":hover": c }
Look.make({ color: { rest: "#000", [Cond.focus]: "#111", [Cond.hover]: "#222" } });

// --- CSS written as a stylesheet has it: each names what to write --------------------------------

// expect: "color" does not take "red": a color is written as hex ("#0068d6"), or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark
Look.make({ color: "red" });

// expect: "color" does not take "rgb(0 0 0 / 50%)": a color is written as hex ("#0068d6"), or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark
Look.make({ color: "rgb(0 0 0 / 50%)" });

// expect: "inlineSize" does not take 100: a length is written with its unit ("100px")
Look.make({ inlineSize: 100 });

// expect: "inlineSize" does not take "calc(100% / 3)": a computed value is made by Css.plus, Css.minus, Css.times and Css.over
Look.make({ inlineSize: "calc(100% / 3)" });

// expect: "inlineSize" does not take "clamp(1rem, 2vw, 3rem)": values are compared by Css.min and Css.max
Look.make({ inlineSize: "clamp(1rem, 2vw, 3rem)" });

// expect: "color" does not take "var(--mine)": a custom property is a token, made by Token.vars and read by its name
Look.make({ color: "var(--mine)" });

// expect: Motion.animate runs keyframes Motion.keyframes made, or "none"
Motion.animate("spin", { duration: "1s" });

// expect: the option fill does not take "auto": it takes "none", "forwards", "backwards" or "both"
Motion.animate(errsRun, { duration: "1s", fill: "auto" });

// expect: the option delay: ".5s" is not a number as JavaScript prints it: write 0.5s, 120ms
Motion.animate(errsRun, { duration: "1s", delay: ".5s" });

// expect: a Contrast statement is no look: it is a look's field contrast, Look.make({ contrast: Contrast.nothing({ because }) })
Look.merge(
  Look.make({ display: "block" }),
  Contrast.nothing({ because: "an icon with a label beside it" }),
);

// expect: Motion.animations takes animations Motion.animate made
Motion.animations(Look.make({ opacity: 0 }));

// expect: Motion.animations takes an animation or more, Motion.animate(keyframes, { duration }): Motion.animations.none runs none
Motion.animations();

// expect: Focus.shown takes opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys alone: write "insetInlineStart" in a look
Focus.shown({ insetInlineStart: "inherit" });

// expect: "borderRadius" does not take "0.5rem 0.5rem 0 0": a key takes one value. Where CSS takes several, write the longhands
Look.make({ borderRadius: "0.5rem 0.5rem 0 0" });

// expect: Wrong<"write listStyleType">
Look.make({ listStyle: "none" });

// expect: "background-color" is no key of a look: a property is named as a look names it, in camelCase (backgroundColor, inlineSize)
Css.props("opacity", "background-color");

// expect: "::scrollbars" is no pseudo-element a look draws: scripts/engines.json has those the engines read, and README.md names each
Look.make({ "::scrollbars": { color: "#000" } });

// expect: "::-webkit-scrollbar": write ::scrollbar: the stylesheet writes the engines' name of it
Look.make({ "::-webkit-scrollbar": { color: "#000" } });

// expect: "::scroll-button(left)": a physical side: write ::scroll-button(inline-start)
Look.make({ "::scroll-button(left)": { color: "#000" } });

// expect: "::highlight(1hit)": "1hit" is no name: a name is letters, digits
Look.make({ "::highlight(1hit)": { color: "#000" } });

// expect: "::view-transition-old(*)": every transition at once: write a class of ViewTransition.makeClass, or a transition
Look.make({ "::view-transition-old(*)": { zIndex: 1 } });

// expect: this conjunction never holds: it is in two languages, and an element is in one
Cond.and(Cond.lang("en"), Cond.lang("fr"));

// expect: ":state(none)": "none" is a keyword of CSS, and no name
Look.make({ opacity: { rest: 1, ":state(none)": 0 } });

// expect: a view transition is the page's, and no state of the marked element: join it with Cond.and
Cond.within(Cond.mark("errsRow"), Cond.activeViewTransition);

// --- Sentences that were cut off, or were none ---------------------------------------------------

// expect: "base" is a token of the kind "color": it takes a value of that kind, and this is none. A color is written as hex ("#0068d6"), or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark
Token.theme(tone, { base: "red" });

// expect: "sm" is a token of the kind "length": it takes a value of that kind, and this is none
Token.theme(themedSpace, { sm: "#000000" });

// expect: a look is not spread into the fields of another: Look.merge(a, b) puts two looks together, and Look.replace(a, b) replaces keys of one
Look.make({ color: "#000", ...card });

// The sentence, with the recipe printed as its name and its contract: it was the recipe's whole
// definition first, and the sentence after it.
// expect: but required in type 'Wrong<"this recipe has a prop with no default: name each prop in { props }, `undefined` for a default">'
Style.on(h, "div", root);

// One signature draws with options and with none, in the core and in a binding that gives both
// on: a recipe with a prop that has no default takes a second argument.
// expect: Expected 2 arguments, but got 1
Drawing.make(root);

// expect: Expected 3 arguments, but got 2
Text.draw("div", root);

// expect: Expected 2 arguments, but got 1
Drawing.declarations(root);

// expect: these props of the recipe are not given: name each, `undefined` for its default", "active" | "disabled" | "icon" | "size" | "tone"
Text.draw("button", button, { props: { variant: "solid" } });

// expect: "colour" is not a prop of this recipe
Drawing.declarations(button, { props: { ...others, variant: undefined, colour: 1 } as const });

// expect: "aspectRatio" does not take "16 / 9": Css.ratio and Css.seq make the values it takes
Look.make({ aspectRatio: "16 / 9" });

// --- The outside review, round 3 ---------------------------------------------------------------

const reviewTone = Token.vars("messagesReviewTone", { accent: "#0068d6" });

// expect: "@dark" and "@forced-colors" can both hold and neither says more: say what is drawn where both hold, by nesting one in the other: { "@dark": { rest: a, "@forced-colors": b }, "@forced-colors": c }. A color by scheme needs no "@dark" branch: Css.lightDark(light, dark) is one value
Token.theme(reviewTone, {
  accent: { rest: "#2563eb", [Cond.dark]: "#60a5fa", [Cond.forcedColors]: Css.system("Highlight") },
});

// expect: @starting-style has no negation: it is the value a transition starts from
Cond.not(Cond.starting);

const reviewColored = Part.make("reviewColored", Part.noFacts, { allow: ["color"] });

// expect: this override sets no key, so it narrows nothing: the wrapped part is the contract
Part.narrow(reviewColored, Part.override(reviewColored, Look.empty));

const reviewSpun = Part.facts({ vars: { angle: "angle" } });

// expect: this part does not have these facts
Part.override(
  Part.make("part", Part.noFacts, {}),
  Look.make({ backgroundImage: Css.linearGradient(reviewSpun.vars.angle, "#ff0000", "#0000ff") }),
);

// --- Every longhand, lists and sequences --------------------------------------------------------

// expect: the option direction takes a list of its own values, and one of these is none
Motion.animate(errsRun, { duration: "1s", direction: Css.list("normal", "sideways") });

// expect: "columnCount" takes no list of values
Look.make({ columnCount: Css.list(2, 3) });

// expect: "containIntrinsicBlockSize" does not take these values one after another: a sequence is the key's own, each value in its place
Look.make({ containIntrinsicBlockSize: Css.seq("300px", "auto") });

// expect: "borderBlockStartWidth" takes a length that is no percentage
Look.make({ borderBlockStartWidth: "50%" });

// expect: "writingMode" does not take "sideways"
Look.make({ writingMode: "sideways" });

// expect: "columnCount" does not take "3": a number is written as a number (3), and a length, a time or an angle with its unit ("3px", "3ms")
Look.make({ columnCount: "3" });

// expect: Wrong<"write borderBlockEndWidth">
Look.make({ borderBottomWidth: "1px" });

// expect: Wrong<"write columnRuleWidth, columnRuleStyle, columnRuleColor">
Look.make({ columnRule: "1px" });

// expect: Wrong<"write overflowWrap">
Look.make({ wordWrap: "anywhere" });

// expect: "maskImage" takes no value of the kind "color"
Surface.mask({ because: "a probe of a mask's kind", image: Css.rgb(0, 0, 0) });

// expect: a step and an offset are whole numbers
Cond.nth(1.5, 0);

// expect: "@supports:bogus:grid": "bogus" is no key of a look
Look.make({ color: { rest: "#000000", "@supports:bogus:grid": "#111111" } });

// --- What a browser drops, closed in the types ---------------------------------------------------

// expect: "borderSpacing" takes a length that is no percentage
Look.make({ borderSpacing: "5%" });

// expect: "containIntrinsicBlockSize" takes a length that is no percentage
Look.make({ containIntrinsicBlockSize: "5%" });

// expect: "maskSize" takes no value below 0
Surface.mask({ because: "a probe of a mask's size", size: "-5px" });

// expect: the option duration takes no value below 0
Motion.animate(errsRun, { duration: "-1s" });

// expect: "fontStretch" takes no value below 0
Look.make({ fontStretch: "-5%" });

// expect: "strokeWidth" does not take "thin"
Look.make({ strokeWidth: "thin" });

// expect: "textAlign" does not take "justify-all"
Look.make({ textAlign: "justify-all" });

// expect: "d" takes no value of the kind "string": Css.path makes a value it takes
Look.make({ d: Css.str("M0 0 L10 10 Z") });

// expect: "textAlign" takes no value of the kind "string"
Look.make({ textAlign: Css.str(".") });

// expect: no browser engine reads it: scripts/engines.json has what Chromium, Firefox and WebKit were asked
Look.make({ blockStepSize: "10px" });

// expect: Wrong<"write fontStretch">
Look.make({ fontWidth: "condensed" });

// expect: Wrong<"write textBoxEdge, textBoxTrim">
Look.make({ textBox: "trim-both" });

// expect: Wrong<"write backgroundPosition">
Look.make({ backgroundPositionX: "1px" });

// expect: "span" is a keyword of a grid's lines, and no name of one
Css.lines("span");

// expect: "auto" is a keyword of CSS, and no name
Css.lines("edge", "auto");

// expect: Expected at least 3 arguments, but got 2
Css.symbols("numeric", "*");

// expect: "inlineSize" reads no side of an anchor: Css.anchor is read by the insets
Look.make({ inlineSize: Css.anchor("end") });

// expect: Css.anchor: "bottom" is physical. Write "start" for the side the inset is on and "end" for the other, which follows the flow, as an inset does
Look.make({ insetInlineStart: Css.anchor("bottom") });

// expect: Css.anchorSize: "width" is physical. Write "inline" or "block", which follows the flow, as an inset does
Look.make({ inlineSize: Css.anchorSize("width") });

// expect: a text size is a size of a type scale
Look.make({ fontSize: Css.anchorSize("inline") });

// expect: no browser applies "inlineSize" to ::marker
Look.make({ "::marker": { inlineSize: "1px" } });

// expect: no browser applies "fontWeight" to ::selection
Look.make({ "::selection": { fontWeight: 700 } });

// expect: no browser applies "flexShrink" to ::selection
Look.make({ "::selection": { flexShrink: 2 } });

// expect: no browser applies "lineClamp" to ::marker
Look.make({ "::marker": { lineClamp: 2 } });

// expect: no browser applies "inlineSize" to ::cue
Look.make({ "::cue": { inlineSize: "1px" } });

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.valid, Cond.invalid);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.valid, Cond.userInvalid);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.enabled, Cond.disabled);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.inRange, Cond.outOfRange);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.coarse, Cond.fine);

// expect: this conjunction never holds: it has two literals of which one never holds where the other does
Cond.and(Cond.moreContrast, Cond.lessContrast);

// expect: a value of a list is one of several: a value is one literal
Css.list("1px", text === "a" ? "2px" : "3px");

// expect: a value of a sequence is one of several: a value is one literal
Css.seq("auto", text === "a" ? "2px" : "3px");

// expect: both looks set these keys: Look.replace says which one is drawn
Look.merge(...([Look.make({ color: "#102030" }), Look.make({ color: "#405060" })] as const));

// --- A number, held in the types to what the run holds it to ------------------------------------

// expect: "inlineSize": "1.vmin" is not a number as JavaScript prints it: write 1rem, 0.5rem
Look.make({ inlineSize: "1.vmin" });

// expect: "inlineSize": "1e3pt" is not a number as JavaScript prints it
Look.make({ inlineSize: "1e3pt" });

// expect: "inlineSize": "+1cqw" is not a number as JavaScript prints it
Look.make({ inlineSize: "+1cqw" });

// expect: "inlineSize": "0x10mm" is not a number as JavaScript prints it
Look.make({ inlineSize: "0x10mm" });

// expect: "inlineSize": ".5svw" is not a number as JavaScript prints it
Look.make({ inlineSize: ".5svw" });

// expect: "inlineSize": "1 Q" is not a number as JavaScript prints it
Look.make({ inlineSize: "1 Q" });

// expect: "rotate": "1.rad" is not a number as JavaScript prints it
Look.make({ rotate: "1.rad" });

// expect: this channel is a number from 0 to 100
Css.hsl(400, 200, 50);

// expect: this channel is a number from 0 to 100
Css.hsl(400, 50, -5);

// expect: this channel is 0 or more
Css.lch(50, -5, 20);

// expect: a count of steps is a whole number, 1 or more
Css.steps(0);

// expect: jump-none takes 2 steps or more
Css.steps(1, "jump-none");

// expect: a ratio's height is 0 or more
Css.ratio(0, -1);

// expect: a slant is an angle in degrees from -90deg to 90deg
Css.oblique("120deg");

// expect: a slant is an angle in degrees from -90deg to 90deg
Css.oblique("-90.5deg");

// expect: a name is written out: a text widened to string is read by no check
Css.ident(text);

// expect: a name is written out: a text widened to string is read by no check
Css.dashed(text);

// expect: an address is written out: a text widened to string is read by no check
Css.url(text);

// expect: the data of a path is written out: a text widened to string is read by no check
Css.path(text);

// expect: this is no data of a path: it starts with a move, M or m, and each command has its numbers in full, apart by spaces or one comma
Css.path("M0 0 L1 1 2");

// expect: a number of a path is below 1e308, in at most 308 digits before its point and with an exponent of at most 308: Firefox reads a number as a double and drops a path with a larger one
Css.path("M0 0 L1e+309 0");

// expect: a number of a path is below 1e308, in at most 308 digits before its point and with an exponent of at most 308: Firefox reads a number as a double and drops a path with a larger one
Css.path(
  "M0 0 L111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111 0",
);

// expect: the name of an attribute is written out: a text widened to string is read by no check
Css.attr(text);

// expect: a tag is written out: a text widened to string is read by no check
Css.feature(text, 1);

// expect: a tag is four characters of ASCII
Css.feature("lig", 1);

// expect: Source has 4 element(s) but target allows only 3
Css.inSpace("srgb", [1, 0.5, 0, 1]);

// expect: Argument of type '"srgb longer hue"' is not assignable to parameter of type
Css.mix("#ff0000", 30, "#0000ff", "srgb longer hue");

// expect: "--angle" is no key of a look
Css.props("--angle");

// expect: Argument of type '"redd"' is not assignable to parameter of type
Css.named("redd");

// --- Lists a browser reads side by side ---------------------------------------------------------

const listFade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

// A look's animations are one list (Motion.animations): no look names keyframes another times.
// expect: "animationDuration" is written by Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill })), so the build knows every stop it plays and when it starts
Look.make({ animationDuration: Css.list("1s", "2s", "3s") });

// expect: a value by condition is one animation's: a list of animations holds values
Motion.animations(
  Motion.animate(listFade, { duration: "1s" }),
  Motion.animate(listFade, { duration: { rest: "0s", [hover]: "0s" } }),
);

// expect: "maskSize": a browser reads the lists beside "maskImage" side by side, and these are not of one length
Surface.mask({
  because: "a probe of a mask's lists",
  image: Css.url("/m.svg"),
  size: Css.list("cover", "contain"),
});

// expect: "backgroundRepeat": a browser reads the lists beside "backgroundImage" side by side, and these are not of one length
Surface.decor({
  image: Css.list(Css.url("/a.png"), Css.url("/b.png")),
  repeat: Css.list("repeat", "space", "round"),
});

// expect: the option duration takes a list of its own values, and one of these is none
Motion.animate(listFade, { duration: Css.list(listFade, "1s") });

// expect: is not assignable to type 'CursorImage'
Css.cursor([[Css.url("/a.png"), 4]], "pointer");

// expect: Argument of type '[]' is not assignable to parameter of type 'readonly [CursorImage, ...CursorImage[]]'
Css.cursor([], "pointer");

// --- Rules a value names ------------------------------------------------------------------------

// expect: a fallback of a position does not set "color": it sets the insets, the margins, the sizes, alignSelf, justifySelf, positionAnchor and positionArea
PositionTry.make({ color: "#000000" });

// expect: "insetBlockStart" does not take "1": a number is written as a number (1), and a length, a time or an angle with its unit ("1px", "1ms")
PositionTry.make({ insetBlockStart: "1" });

// expect: "marginBlockStart" has a value by condition: a rule that is no element's holds values, never branches
PositionTry.make({ marginBlockStart: { rest: "0px", [hover]: "1px" } });

// expect: this key and another of this rule set one longhand: write the longhands", "insetBlockStart"
PositionTry.make({ insetBlock: "0px", insetBlockStart: "1px" });

// expect: a rule sets a property: this one sets none
PositionTry.make({});

// expect: "positionTryFallbacks" takes no value of the kind "dashed": PositionTry.make and Css.list make the values it takes
Look.make({ positionTryFallbacks: Css.dashed("below") });

// expect: a name is written out: a text widened to string is read by no check
ViewTransition.make(text);

// expect: "match-element" is a keyword of CSS, and no name
ViewTransition.make("match-element", {});

// expect: a name is one character or more
ViewTransition.exposed("", { group: { animationDuration: "1s" } });

// expect: a class draws a part: give it group, imagePair, old or new
ViewTransition.makeClass("messagesClass", {});

// expect: "viewTransitionClass" takes no value of the kind "ident": ViewTransition.makeClass and Css.list make the values it takes
Look.make({ viewTransitionClass: Css.ident("card") });

// expect: "positionAnchor" takes no value of the kind "dashed": Css.anchorName makes a value it takes
Look.make({ positionAnchor: Css.dashed("tip") });

// expect: "opacity" does not take "half"
ViewTransition.make("messagesHero", {
  old: { opacity: "half" },
});

// expect: "colour" is not a property a look sets
ViewTransition.make("messagesHero", {
  new: { colour: "#000000" },
});

// expect: "viewTransitionName" takes no value of the kind "ident": ViewTransition.make makes a value it takes
Look.make({ viewTransitionName: Css.ident("card") });

// expect: "page" takes no value of the kind "ident": Page.make makes a value it takes
Look.make({ page: Css.ident("report") });

// expect: 'blockStart' does not exist in type
Page.make({ margins: { blockStart: "1mm" } });

// expect: "size" takes no percentage: no engine reads one
Page.make({ size: ["50%", "50%"] });

// expect: "size" takes no value below 0
Page.make({ size: "-1mm" });

// expect: a page sets a size, an orientation, a margin or a margin box: this one sets nothing
Page.make({});

// expect: "marks" is no option of a page
Page.make({ size: "a4", marks: "crop" });

// expect: 'first' does not exist in type
Page.make({ first: { first: { size: "a4" } } });

// expect: Type '"a7"' is not assignable to type
Page.make({ size: "a7" });

// expect: "colour" is not a property a look sets
Page.make({ boxes: { "top-center": { colour: "#000000" } } });

// expect: a font's name is written out: this one was widened to string
FontFace.local(text);

// expect: Type '"ttf"' is not assignable to type
FontFace.source(Css.url("/a.ttf"), { format: "ttf" });

// expect: the weight 1001 is outside 1 to 1000: a weight is from 1 to 1000
FontFace.make({ sources: [FontFace.local("Inter")], weight: 1001 });

// expect: the slant 91 is outside -90 to 90: a slant is from -90deg to 90deg
FontFace.make({ sources: [FontFace.local("Inter")], style: ["0deg", "91deg"] });

// expect: the percentage "-10%" is below 0: it is 0% or more
FontFace.make({ sources: [FontFace.local("Inter")], stretch: "-10%" });

// expect: "1e3%" is no percentage as JavaScript prints its number
FontFace.make({ sources: [FontFace.local("Inter")], sizeAdjust: "1e3%" });

// expect: "U+110000" is past U+10FFFF, the last character
FontFace.make({ sources: [FontFace.local("Inter")], unicodeRange: ["U+110000"] });

// expect: "U+00FF-0000" falls: a range is its lower end first
FontFace.make({ sources: [FontFace.local("Inter")], unicodeRange: ["U+00FF-0000"] });

// expect: "U+??????" ends past U+10FFFF, the last character
FontFace.make({ sources: [FontFace.local("Inter")], unicodeRange: ["U+??????"] });

// expect: "U+4?-5F" is no range
FontFace.make({ sources: [FontFace.local("Inter")], unicodeRange: ["U+4?-5F"] });

// expect: "display" is one of several values
FontFace.make({ sources: [FontFace.local("Inter")], display: text === "" ? "swap" : "block" });

// expect: "fontWeight" is no option of a face
FontFace.make({ sources: [FontFace.local("Inter")], fontWeight: 400 });

// expect: two faces say the same of the family
FontFace.family(
  FontFace.make({ sources: [FontFace.local("A")], weight: 400 }),
  FontFace.make({ sources: [FontFace.local("B")], weight: 400 }),
);

// expect: Type 'string' is not assignable to type 'Source'
FontFace.make({ sources: ["/a.woff2"] });

// expect: "listStyleType" takes no value of the kind "fontFamily"
Look.make({
  listStyleType: FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] })),
});

// expect: Source has 1 element(s) but target requires 2
CounterStyle.make({ system: "numeric", symbols: ["0"] });

// expect: "additiveSymbols" is no option of this system
CounterStyle.make({ system: "cyclic", symbols: ["*"], additiveSymbols: [[1, "I"]] });

// expect: the weight 5 follows 1: the weights fall, the heaviest symbol first
CounterStyle.make({
  system: "additive",
  additiveSymbols: [
    [1, "I"],
    [5, "V"],
  ],
});

// expect: the weight 5 follows 5: the weights fall, the heaviest symbol first
CounterStyle.make({
  system: "additive",
  additiveSymbols: [
    [5, "V"],
    [5, "v"],
  ],
});

// expect: a weight: 1.5 is no whole number, a whole number 0 or more
CounterStyle.make({ system: "additive", additiveSymbols: [[1.5, "I"]] });

// expect: the first number: 1.5 is no whole number
CounterStyle.make({ system: "fixed", first: 1.5, symbols: ["a"] });

// expect: the range 10 to 1 falls: a range is its lower end first
CounterStyle.make({ system: "cyclic", symbols: ["a"], range: [[10, 1]] });

// expect: a pad's length: -1 is below 0, a whole number 0 or more
CounterStyle.make({ system: "cyclic", symbols: ["a"], pad: [-1, "0"] });

// expect: Type 'Value<"url", never>' is not assignable to type 'string'
CounterStyle.make({ system: "cyclic", symbols: [Css.url("/a.png")] });

// expect: "#00000" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa
Cond.token(Cond.mark("errsCard"), Token.vars("errsTone", { ink: "#000000" }).ink, "#00000");

declare const share: number;

// expect: "flexGrow" has a number Css.number checked to ends that do not prove the key's range: check it to them
Look.make({ flexGrow: Css.number(share, { min: -1 }) });

// expect: "opacity" has a value widened to string or number: a value is one literal, and a number the page gives is a dynamic property: Token.dynamic
Look.make({ opacity: share });

// expect: Look.replace takes one look to replace keys with: write Look.replace(Look.replace(a, b), c)
Look.replace(
  Motion.animations(Motion.animate(listFade, { duration: "1s" })),
  Motion.animations(Motion.animate(listFade, { duration: "2s" })),
  Motion.animations(Motion.animate(listFade, { duration: "3s" })),
);

// expect: a name in a query is written as it is: a digit, or a dash and a digit, would start it as a number
Cond.token(
  Cond.mark("errsMode"),
  Token.vars("errsModes", { mode: Css.ident("plain") }).mode,
  Css.ident("1x"),
);

// expect: a mark's name is at most 256 characters
Cond.mark(
  "maaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
);

// expect: "inlineSize" has a value of more than 256 characters: the types read no more
Look.make({
  inlineSize:
    "100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000px",
});

// expect: a name is at most 256 characters
Cond.state(
  "saaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
);

// expect: write clipPath: clip is deprecated, and clipPath with Css.inset or Css.rect cuts the same rectangle
Look.make({ clip: "auto" });

// expect: a value Css makes is named with { as }: Cond.supports(key, value, { as: name })
Cond.supports(
  "blockSize",
  Css.calcSize("auto", (size) => size),
);

// expect: the option delay is a time literal, 0s or 120ms, so the build knows the frame the run starts at: no token, calculation or value by condition
Motion.animate(errsRun, { duration: "1s", delay: Css.times("2s", 3) });

// expect: the levels of a heading are from 1 to 6, each once and in order: Cond.headingLevel(1, 3)
Cond.headingLevel(7);

// expect: Css.alpha: "#12345" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa
Css.alpha("#12345", 0.5);

// expect: Css.random: "1e3px" is not a number as JavaScript prints it: write 1rem, 0.5rem
Css.random("1e3px", "1px");

// expect: Css.plus does not take 0 here: a bare 0 in a calculation is a number, and its first value is not. Write "0px" for a length of 0
Css.calcSize("auto", (size) => Css.plus(size, 0));

// expect: Css.clamp does not take 0 here: a bare 0 in a calculation is a number, and its first value is not. Write "0px" for a length of 0
Css.clamp("0px", "1px", 0);

// expect: "scrollSnapType" does not take "x mandatory": it is a physical keyword. Write "inline mandatory", which means the same in a horizontal writing mode from left to right and follows the flow in every other
Look.make({ scrollSnapType: "x mandatory" });

// expect: "textAlign" does not take "left": it is a physical keyword. Write "start"
Look.make({ textAlign: "left" });

// expect: "positionArea" does not take "top": it is a physical keyword. Write "block-start"
Look.make({ positionArea: "top" });

// expect: a number is written out, or checked by Css.number: a number widened to number is read by no check
// never: & Computed
Css.mix(palette.accent, widenedShare, "transparent");

// expect: "textAlign" does not take "justify-all": a specification gives the keyword, and no browser engine reads it
Look.make({ textAlign: "justify-all" });

// expect: Css.conicGradient takes its options first and the stops after them: {} where it has none
Look.make({ backgroundImage: Css.conicGradient(["#000000", "10%"], ["#ffffff", "20%"]) });

// expect: Css.radialGradientWith: "bogus" is no option of it
Css.radialGradientWith({ figure: "circle", bogus: 1 }, "#000000", "#ffffff");

// expect: "color": a color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone
Look.make({ color: { rest: "#000000", [Cond.dark]: "#ffffff" } });

// expect: "ink": a color by color scheme is Css.lightDark(light, dark)
Token.vars("errsSchemed", { ink: { rest: "#000000", [Cond.not(Cond.dark)]: "#ffffff" } });

// expect: a color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it
Look.make({ color: Css.when([[Cond.dark, "#ffffff"]], "#000000") });

// --- What a reader is owed ------------------------------------------------------------------------

const accessSlide = Motion.keyframes(
  { from: { translate: "0px" }, to: { translate: "8px" } },
  { reduced: "none" },
);

const accessRow = Cond.mark("errsAccessRow");

const accessMuted = Token.vars("errsAccessMuted", { ink: "#666666" });

// expect: "content": generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none
Look.make({ "::before": { content: Css.str("★ New") } });

// expect: generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none
Css.content([Css.str("★ New")]);

// expect: frames that move are given what plays in their place under reduced motion: Motion.keyframes(frames, { reduced }), still keyframes or "none"
// never: Expected 2 arguments
Motion.keyframes({ from: { translate: "0px" }, to: { translate: "8px" } });

// expect: animations are not branched by Cond.reducedMotion: the answer is the keyframes', Motion.keyframes(frames, { reduced })
Motion.animations({
  rest: [Motion.animate(accessSlide, { duration: "1s" })],
  [Cond.reducedMotion]: [Motion.animate("none", { duration: "0s" })],
});

// expect: "animationName" is written by Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill })), so the build knows every stop it plays and when it starts
Look.make({ animationName: accessSlide });

// expect: smooth scrolling is written by Motion.smoothScroll, which stops it under reduced motion
Look.make({ scrollBehavior: "smooth" });

// expect: "transitionDuration" is written by Motion.transitions, with Motion.fade for keys that move nothing and Motion.move for keys that move, with a duration of 0s under reduced motion, and a delay in their options: { delay }
Look.make({ transitionDuration: "200ms" });

// expect: a transition of a key that moves needs a duration of 0s under reduced motion: Motion.move(props, Motion.calmed(t))
Motion.move("translate", "300ms");

// expect: a fade takes keys that move nothing (opacity, colors, visibility, display, overlay): write Motion.move for the others
Motion.fade("scale", "150ms");

// expect: "caretColor": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser
Look.make({ caretColor: { rest: "#ffffff", [forced]: accessMuted.ink } });

// expect: text under forced colors is a surface's Forced.pair: on a key of text, Forced.as takes currentColor alone
Look.make({ color: Forced.as("#171717", "CanvasText") });

// expect: "forcedColorAdjust" is written by Forced.keep({ because }): the build then checks this row's own colors under forced colors, over any backdrop
Look.make({ forcedColorAdjust: "none" });

// expect: "outlineColor" is written by Focus.ring, Focus.inside or Focus.within (a focus indicator), Forced.edge (an edge under forced colors) or Focus.waived (no indicator, with a reason)
Look.make({ outlineColor: "#0068d6" });

// expect: a focus ring's color must be opaque: Chromium draws no ring in a clear one
Focus.ring({ color: "#0068d680", width: "2px", gap: "2px" });

// expect: a decoration thicker than 0.15em or 2px can cover the glyphs it runs through, in a color the contrast check does not read: a look's textDecorationThickness is auto, from-font, or a length of at most 0.15em or 2px
Look.make({ textDecorationThickness: "1.5em" });

// expect: "textDecorationThickness": "0.150em" is not a number as JavaScript prints it: write 1rem, 0.5rem
Look.make({ textDecorationThickness: "0.150em" });

// expect: a decor branched by the pointer is drawn in every branch: an opaque fill, an image that is not none, an opacity of 0.5 or more and a filter of no opacity or blur. One shown by the pointer alone is written by Reveal.onHover(look, { focus, touch })
Surface.decor({ opacity: { rest: 0, [Cond.hover]: 1 } });

// expect: "opacity" is branched by the pointer, and can hide what the element draws: hiding by the pointer is written by Reveal.onHover(look, { focus, touch }). Under the pointer a look changes colors, paint, borders, corners, shadows, glyphs, decoration, the cursor, stacking, a turn, and a scale or a move in bounds
Look.make({
  opacity: { rest: 0, [Cond.and(Cond.within(accessRow, Cond.hover), Cond.hoverable)]: 1 },
});

// expect: an element hidden by visibility or display takes no pointer and no focus: reveal it on a mark's, Cond.within(mark, Cond.focusWithin)
Reveal.onHover(Look.make({ visibility: "hidden" }), { focus: Cond.focusWithin, touch: "shown" });

// expect: "content": an image, a resource, the text of an attribute, a counter and a quotation mark are written through Css.content(parts), with { alt } for what a screen reader reads in place of an image, a resource or an attribute's text
Look.make({ "::before": { content: Css.attr("data-label") } });

// expect: generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none
Css.content([Css.attr("data-label")]);

// expect: a size of a type scale doubles when the page is zoomed to 500%: a length of the viewport or a container is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min, and no term works against zoom
TypeScale.make({ big: Css.times("4vw", 1) });

// expect: a text size is a size of a type scale, TypeScale.make(sizes), a token whose default is one, or inherit: the scale checks each size once against what zoom owes a reader (WCAG 2.2 1.4.4)
Look.make({ fontSize: "1rem" });

// expect: a text size branched by a width, a height or a density of the window, or a size of a container, draws its branches within 2.5 times of each other
Look.make({ fontSize: { rest: errsType.body, [Cond.minWidth("64rem")]: errsType.display } });

// expect: keyframes change no text size: the check reads the sizes an element is drawn in. Change it by a condition, with a size of a type scale in each branch
Motion.keyframes({ to: { fontSize: errsType.body } }, { reduced: "none" });

// expect: "body" is a size of a type scale in its default: a theme of it is a size of a type scale too, TypeScale.make(sizes)
Token.theme(Token.vars("errsTypeSized", { body: errsType.body }), { body: "1rem" });

// expect: "scale" can hide or move this element, which takes focus, and its ring: write it with Focus.shown({ ... }), which the build reads in each cell of focus
Style.on(h, "a", Look.make({ color: "#171717", scale: { rest: 1, [Cond.active]: 0.98 } }));

// expect: Focus.shown takes opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys alone: write "color" in a look
Focus.shown({ color: "#171717" });

// expect: Focus.shown takes a look of Motion.animations(...), or fields of opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys
Focus.shown(Look.make({ opacity: 0 }));

// expect: Focus.shown takes a look of animations: wrap the run in Motion.animations(Motion.animate(keyframes, { duration }))
Focus.shown(Motion.animate(errsRun, { duration: "1s" }));

// expect: Focus.shown takes a look of animations: wrap the runs in Motion.animations(...runs)
Focus.shown([Motion.animate(errsRun, { duration: "1s" })]);

// expect: composition is no option of an animation: a frame added to or accumulated with the element's own value draws a value neither states
Motion.animate(errsRun, { duration: "1s", composition: "add" });

// expect: a text size branched by a width, a height or a density of the window, or a size of a container, is of no em, %, or inherit
Look.make({ fontSize: { rest: "inherit", [Cond.minWidth("64rem")]: errsType.body } });

// expect: a turn out of the plane, Css.turned, branched by a width, a height or a density of the window, or a size of a container
Look.make({ rotate: { rest: Css.turned("y", "84deg"), [Cond.minWidth("64rem")]: "none" } });

// expect: a zoom or a scale branched by a width, a height or a density of the window, or a size of a container, keeps its factors within 2.5 times of each other
Look.make({ zoom: { rest: 1, [Cond.minWidth("64rem")]: 0.3 } });

// expect: or give it a value that hides and moves nothing: an opacity, a scale or a zoom of 1, a turn or a move of 0, or "none"
Style.on(h, "a", Look.make({ color: "#171717", translate: "1px" }));

// expect: keyframes that set "opacity" can hide or move this element, which takes focus, and its ring: run them with Focus.shown(Motion.animations(...)), which the build reads in each cell of focus
Style.on(
  h,
  "a",
  Look.merge(
    Look.make({ color: "#171717" }),
    Motion.animations(Motion.animate(errsRun, { duration: "1s", fill: "forwards" })),
  ),
);

// expect: "size" scales with page zoom in its default, and this theme gives it a length of the viewport or a container, or a term against zoom: a text size that reads the token may not double when the page is zoomed. Bound it by Css.fluid(min, preferred, max)
Token.theme(Token.vars("errsAccessType", { size: "1rem" }), { size: "4vw" });

// expect: "ink": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser
Token.vars("errsAccessDefault", { ink: { rest: "#000000", [forced]: "#123456" } });

// expect: a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser
Look.make({ color: Css.when([[forced, "#000000"]], "#ffffff") });

// expect: "boxShadow": a color by color scheme is Css.lightDark(light, dark) inside it, which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone
Look.make({ boxShadow: { rest: "none", [Cond.dark]: Css.shadow({ y: "1px", color: "#ffffff" }) } });

// expect: "textShadow": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser
Look.make({
  textShadow: { rest: "none", [forced]: Css.textShadow({ y: "1px", color: "#111111" }) },
});

// expect: "animationName" is not branched by Cond.reducedMotion: the answer is the value's, Motion.keyframes(frames, { reduced })
ViewTransition.make("errsAccessHero", {
  old: { animationName: { rest: accessSlide, [Cond.reducedMotion]: "none" } },
});

// expect: this element removes its ring for its container's: name it with focus: { within } and draw that container with Focus.within
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ label: "errsClear", fill: "transparent", ink: "#171717" }),
    Focus.delegated,
  ),
);

// expect: focus: { within } names the drawing that shows this element's focus around it: draw it with Focus.within
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ label: "errsClear", fill: "transparent", ink: "#171717" }),
    Focus.delegated,
  ),
  { focus: { within: Look.make({ color: "#171717" }) } },
);

// expect: the engine fills and colors a mark (Mark, MarkText): draw it with a Surface (Surface.own, or Surface.clear and a color)
Style.on(h, "mark", Look.make({ color: "#ededed" }));

// expect: the engine colors a link (LinkText): set color, with a value at rest that is no keyword of the element around it
Style.on(h, "a", Look.make({ textDecorationLine: "underline" }));

// expect: a color beside Surface.clear
Style.on(h, "button", Surface.clear);

// A recipe whose case the props may choose delegates the ring to no one.
// expect: this element removes its ring for its container's: name it with focus: { within } and draw that container with Focus.within
Style.on(
  h,
  "button",
  Recipe.make(Part.make("part", Part.noFacts), {
    base: Surface.own({ label: "errsWhite", fill: "#ffffff", ink: "#171717" }),
    variants: {
      look: {
        delegated: Focus.delegated,
        quiet: Look.empty,
      },
    },
  }),
  { props: { look: "delegated" } },
);

// expect: an input needs the surface's placeholder
Style.on(h, "input", Surface.own({ label: "errsWhite", fill: "#ffffff", ink: "#171717" }));

// Each color left to the engine is named in one sentence (scratchpad/verify-b2-author tc-1).
// expect: the engine fills and colors an input (Field, FieldText): draw it with a Surface (Surface.own, or Surface.clear and a color); and an input needs the surface's placeholder
// never: Wrong<...>
Style.on(h, "input", Look.make({ paddingInline: "1rem" }));

// expect: a size of a type scale is a length of px, rem, pt, em or % written as a literal
TypeScale.make({ big: "4vw" });

const accessAnswering = Token.vars("errsAccessAnswering", {
  accent: Forced.as("#0068d6", "Highlight"),
});

// expect: "accent" answers forced colors in its default, and this theme gives it "#ff00aa" with no answer: an element under this theme with forced-color-adjust: none draws it in place of the user's colors. Write Forced.as(value, name), as its default is
Token.theme(accessAnswering, { accent: "#ff00aa" });

const propless = Recipe.make(Part.make("propless", Part.noFacts), {
  base: Look.make({ display: "grid" }),
});

// A recipe with no variants takes no props (scratchpad/verify-b2-author tc-1).
// expect: this recipe has no props: leave props out
Style.on(h, "div", propless, { props: {}, part: (element) => element });

// Round c3: a third term of a sum was refused as "never".
// expect: Css.plus takes two terms: Css.plus(a, Css.plus(b, c)) adds three
Css.plus("1rem", "4vw", "1px");

// Round c3: the sentence said 1.5rem was taken, and not that the spelling was the reason.
// expect: "1.50rem" is not a number as JavaScript prints it: write 1.5rem, 24px
TypeScale.make({ heading: "1.50rem" });

// --- Round neon: what the review found taken ----------------------------------------------------

// expect: Surface.decor states that its element holds no text, and these keys color text: draw a fill that holds text with Surface.own({ fill, ink })
Look.merge(Surface.decor({ fill: "#eeeeee" }), Look.make({ color: "#dddddd" }));

// expect: a text color of initial or revert draws the engine's own color, which the check does not read: write a color, or inherit or unset for the color around it
Look.make({ color: "initial" });

// expect: "color": a browser draws a visited link's color with the alpha of its color where it is not visited, a mix the check does not read: make the color outside Cond.visited opaque
Look.make({ color: { rest: Css.rgb(0, 0, 0, 0.58), [Cond.visited]: "#005fcc" } });

// expect: "maskImage" is written by Surface.scrollFade({ axis, size }), which fades a scroller's edges by its scroll, or by Surface.mask({ because, ... })
Look.make({ maskImage: Css.linearGradient("bottom", "#000000", "transparent") });

// expect: "animationTimeline": a part of a view transition runs in time, as the document changes once: one along a scroll or a view never ends
ViewTransition.make("errsScrolledPart", {
  group: {
    animationName: Motion.keyframes({ from: { opacity: 0 } }),
    animationDuration: "1s",
    animationTimeline: Css.scroll(),
  },
});

// expect: "animationDelay": a part of a view transition starts at a moment the build knows, and soon
ViewTransition.make("errsEarlyPart", { group: { animationDuration: "1s", animationDelay: "-1s" } });

// expect: in a case of "tone" over the base, ::after colors or draws text, and Surface.decor states that its element holds no text
Recipe.make(Part.make("part", Part.noFacts), {
  base: Surface.decor({ fill: "#eeeeee" }),
  variants: {
    tone: {
      badge: Look.make({ "::after": { content: Css.content([Css.str("Sale")], { alt: "Sale" }) } }),
      plain: Look.empty,
    },
  },
});

// expect: "maskImage" in a frame: a mask that changes is Surface.scrollFade({ axis, size }), which fades a scroller's edges by its scroll
Motion.keyframes(
  { from: { maskImage: Css.linearGradient("bottom", "#000000", "transparent") } },
  { reduced: "none" },
);

// expect: display: contents draws no box for this element, which takes focus: no ring is drawn around it
Style.on(
  h,
  "button",
  Look.merge(Surface.clear, Look.make({ display: "contents", color: "#171717" })),
);

// expect: Contrast.inactive at rest exempts an element that is never disabled: put it under Cond.disabled, or in the case of a variant that disables it
Style.on(h, "div", Look.make({ color: "#eeeeee", contrast: Contrast.inactive }));

// expect: Surface.make takes a ground made by Surface.ground, whose fill the region themes
Surface.make(Surface.own({ label: "errsNeonOwn", fill: "#ffffff", ink: "#171717" }), {
  label: "errsNeonRegion",
  fill: "#ffffff",
  ink: "#171717",
});

const errsSized = CustomFunction.make({ size: "length" }, "length", (given) => given.size);

// expect: "size" is a parameter of the kind length: give it a value of that kind
CustomFunction.call(errsSized, { size: "#ffffff" });

// expect: a call gives each parameter of no default: size has none
CustomFunction.call(errsSized, {});

const errsFlash = Motion.keyframes({
  from: { opacity: 0 },
  "50%": { opacity: 1 },
  to: { opacity: 0 },
});

// expect: "animationIterationCount": a part of a view transition plays once
ViewTransition.make("errsNeonTwenty", {
  new: { animationName: errsFlash, animationDuration: "100ms", animationIterationCount: 20 },
});

// --- Round gemini1: what the verification of the neon fixes found ------------------------------

// expect: Surface.make takes a ground made by Surface.ground, whose fill the region themes
Surface.make(Surface.decor({ fill: "#eeeeee" }), {
  label: "errsGeminiDecor",
  fill: "#ffffff",
  ink: "#171717",
});

// expect: Surface.make takes a ground made by Surface.ground, whose fill the region themes
Surface.make(Look.make({ display: "block" }), {
  label: "errsGeminiLook",
  fill: "#ffffff",
  ink: "#171717",
});

// expect: an edge lies on an author's fill, which forced colors draw as Canvas, Field or ButtonFace: it takes a system color 3:1 from each in every palette
Forced.edge({ color: "Highlight", inside: false });

// expect: an argument has no value: give size a value of its parameter's kind, or leave out a parameter of a default
CustomFunction.call(errsSized, { size: undefined });

// expect: a surface's ink is read over the fill it paints, so it is a color of its own: write a color
Surface.own({ label: "errsGeminiInherit", fill: "#ffffff", ink: "inherit" });

// expect: Contrast.large takes a step of a type scale, TypeScale.make(sizes), of 24px or more (18.667px bold): a text size is a step of one, never a literal
Contrast.large({ fontSize: "1.5rem" });

// expect: Surface.decor states that its element holds no text, and these keys color text
Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  Look.make({ "::first-line": Look.make({ color: "#dddddd" }) }),
);

// expect: a region's element draws its text in the region's pair, and these keys draw it in other colors
Look.merge(
  Surface.make(Surface.ground("errsGeminiGround", { fill: "#ffffff", ink: "#171717" }), {
    label: "errsGeminiRegion",
    fill: "#ffffff",
    ink: "#171717",
  }),
  Look.make({ opacity: { rest: 1, [Cond.checked]: 0.5 } }),
);

// expect: Surface.mask takes at least one field of a mask beside because
Surface.mask({ because: "a probe of a mask that cuts nothing" });

// expect: the marked part marks "disabled" itself as facts.states.disabled (data-disabled), which also holds of a focusable disabled element (aria-disabled), where :disabled never does: read that of the mark
Look.make({
  cursor: {
    rest: "pointer",
    [Cond.within(
      Cond.mark("errsMarkedRow", Part.facts({ states: { disabled: true } })),
      Cond.disabled,
    )]: "not-allowed",
  },
});

// expect: this part marks "disabled" itself, which a condition of Cond of the same name does not read: give the part's facts to Cond.mark
Recipe.make(Part.make("part", Part.facts({ states: { disabled: true } })), {
  base: Look.make({ mark: Cond.mark("errsPlainRow") }),
});

// expect: this part marks "disabled" itself as facts.states.disabled (data-disabled), which also holds of a focusable disabled element (aria-disabled), where :disabled never does: read that
Recipe.make(Part.make("part", Part.facts({ states: { disabled: true } })), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }),
});

// expect: this part marks "disabled" itself as facts.states.disabled (data-disabled)
Recipe.make(Part.make("part", Part.facts({ states: { disabled: true } })), {
  base: Look.empty,
  variants: {
    tone: { plain: Look.make({ cursor: { rest: "default", [Cond.enabled]: "pointer" } }) },
  },
});

// expect: this part marks "disabled" itself as facts.states.disabled (data-disabled)
Recipe.make(Part.make("part", Part.facts({ states: { disabled: true } })), {
  base: Look.empty,
  variants: {
    held: Recipe.flag(
      Look.make({ cursor: { rest: "pointer", [Cond.not(Cond.disabled)]: "default" } }),
    ),
  },
});

// expect: this part marks "disabled" itself as facts.states.disabled (data-disabled)
Part.override(
  Part.make("part", Part.facts({ states: { disabled: true } })),
  Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }),
);

// expect: this part marks "disabled" itself as facts.states.disabled (data-disabled)
Recipe.make(Part.make("part", Part.facts({ states: { disabled: true } })), {
  base: Look.make({ "::before": { cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } } }),
});

// expect: this part marks "read-only" itself as facts.states["read-only"] (data-read-only), which holds where the part makes the value read only (aria-readonly), where :read-only holds of every element that cannot be edited, a div among them: read that
Recipe.make(Part.make("part", Part.facts({ states: { "read-only": true } })), {
  base: Look.make({ cursor: { rest: "text", [Cond.readOnly]: "default" } }),
});

// expect: this part marks "open" itself as facts.states.open (data-open), which also holds of a disclosure the part opens, where :open holds of details, dialog and select only: read that
Recipe.make(Part.make("part", Part.facts({ states: { open: ["true", "false"] } })), {
  base: Look.make({ rotate: { rest: "0deg", [Cond.open]: "90deg" } }),
});

// expect: this part marks "checked" itself as facts.states.checked (data-checked), which also holds of an element that is no input (aria-checked), where :checked never does: read that. A condition of Cond is what CSS knows of any element; a state is what this part writes
Recipe.make(Part.make("part", Part.facts({ states: { checked: true } })), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.and(Cond.hover, Cond.checked)]: "default" } }),
});

// expect: both schemes are written in the order color-scheme writes them: ["light", "dark"], as the command's --schemes light,dark
strictCss({ schemes: ["dark", "light"] });

// expect: schemes names each scheme once
strictCss({ schemes: ["light", "light"] });

// expect: schemes names at least one scheme
strictCss({ schemes: [] });

// Round clash1: a list widened to its items' type, or undefined, repeats no scheme.
const errsWidened: ReadonlyArray<"light" | "dark"> = ["light", "dark"];

// expect: schemes is a list whose items the types do not see: write it in place or as const, ["light", "dark"]
// never: names each scheme once
strictCss({ schemes: errsWidened });

// expect: leave schemes out for both
strictCss({ schemes: undefined });

// expect: "width" in a frame: write inlineSize
Motion.keyframes({ from: { width: "10px" } }, { reduced: "none" });

// expect: "rotate": ".5turn" is not a number as JavaScript prints it: write 90deg, 0.5turn
Look.make({ rotate: ".5turn" });

// expect: Css.hsl: ".5turn" is not a number as JavaScript prints it: write 90deg, 0.5turn
Css.hsl(".5turn", 50, 50);

// expect: Css.hsl: "1.deg" is not a number as JavaScript prints it
Css.hsl("1.deg", 50, 50);

// expect: Css.oklch: "+1deg" is not a number as JavaScript prints it
Css.oklch(0.5, 0.1, "+1deg");

// expect: Css.lch: "1.0deg" is not a number as JavaScript prints it
Css.lch(50, 30, "1.0deg");

// expect: Css.hwb: "01deg" is not a number as JavaScript prints it
Css.hwb("01deg", 10, 10);

// expect: this part marks "readonly" itself as facts.states.readonly (data-readonly), which holds where the part makes the value read only (aria-readonly)
Recipe.make(Part.make("part", Part.facts({ states: { readonly: true } })), {
  base: Look.make({ cursor: { rest: "text", [Cond.readOnly]: "default" } }),
});

// expect: this part marks "open" itself as facts.states.open (data-open)
Recipe.make(Part.make("part", Part.facts({ states: { open: true } })), {
  base: Motion.animations({
    rest: [],
    [Cond.open]: [Motion.animate(errsRun, { duration: "200ms" })],
  }),
});

// expect: this part marks "open" itself as facts.states.open (data-open)
Recipe.make(Part.make("part", Part.facts({ states: { open: true } })), {
  base: Motion.animations(
    Motion.animate(errsRun, { duration: { rest: "200ms", [Cond.open]: "100ms" } }),
  ),
});

// expect: this part marks "closed" itself as facts.states.closed (data-closed)
Recipe.make(Part.make("part", Part.facts({ states: { closed: true } })), {
  base: Motion.transitions({
    rest: [Motion.fade("opacity", "200ms")],
    [Cond.open]: [Motion.fade("opacity", "100ms")],
  }),
});

// expect: the mark this look draws promises these facts, which this part does not write: make the mark with this part's facts
Recipe.make(Part.make("part", Part.facts({ states: { selected: true } })), {
  base: Look.make({
    mark: Cond.mark("errsOption", Part.facts({ states: { selected: true, highlighted: true } })),
  }),
});

// expect: a mask of this element cuts its own focus ring, outside the box and inside it, where WebKit clips the mask to the border box: draw the ring on a container around it with Focus.within, and this element with Focus.delegated
Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  Focus.ring({ color: "#1d4ed8", width: "3px", gap: "2px" }),
);

// expect: Surface.scrollFade's size is a length literal of at most 4rem, 4em or 64px, as JavaScript prints it, 1.5rem or 24px: a longer fade covers text the reader cannot scroll out of it
Surface.scrollFade({ axis: "inline", size: "50%" });

// expect: "animationDuration": a part of a view transition ends soon: the page is held on its snapshots, and takes no input, until it ends. Write a time literal from 0s to 1s
ViewTransition.make("errsDayPart", { group: { animationDuration: "86400s" } });

// expect: "animationDelay": a part of a view transition starts at a moment the build knows, and soon: the page takes no input until the transition ends. Write a time literal from 0s to 1s as JavaScript prints it
ViewTransition.make("errsDayDelay", { group: { animationDelay: "86400s" } });

// expect: "animationDelay": a part of a view transition starts at a moment the build knows, and soon
ViewTransition.make("errsLoosePart", { group: { animationDelay: ".25s" } });
