// What a refusal says. Each statement below is refused, and the comment above it is a sentence
// its error must hold: `node messages/check.mjs` compiles this file and compares. A statement
// that is not refused, or is refused in other words, fails the check.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Style from "../../src/Style.ts";
import * as Token from "../../src/Token.ts";
import { button } from "../app/components/button.css.ts";
import { Button } from "../app/components/button.ts";
import { panel } from "../app/components/popover.css.ts";
import { root } from "../app/components/tabs.css.ts";
import { focused, forced, hover } from "../app/conds.css.ts";
import * as Facts from "../app/facts.ts";
import { fills, free, ringed } from "../app/looks.css.ts";
import { color, palette, shadow, tone } from "../app/tokens.css.ts";

declare const h: Html.H<never>;

declare const text: string;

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

const drawn = h.div.pipe(Style.on(card));

const others = {
  tone: undefined,
  size: undefined,
  icon: undefined,
  active: undefined,
  disabled: undefined,
};

const stated = Recipe.make(
  Part.make(Part.facts({ states: { selected: true, side: ["top", "bottom"] } }), {}),
  { base: Look.empty },
);

const painted = Recipe.make(Part.make(Part.noFacts, { allow: ["color"] }), { base: Look.empty });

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

// expect: this conjunction never holds: it is at least one width and under a narrower one
Cond.and(Cond.minWidth("64rem"), Cond.not(Cond.minWidth("40rem")));

// expect: the marked element has no state "open"
Cond.within(Cond.mark("row"), "[data-open]");

// --- A value by condition -----------------------------------------------------------------------

// expect: "color": ":focus-visible" and ":hover&@hover" can both hold and neither says more: nest one in the other
Look.make({ color: { rest: "#000", [focused]: "#111", [hover]: "#222" } });

// expect: can both hold and their values are composed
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

// expect: strict-css: write paddingBlock and paddingInline
Look.make({ display: "grid", padding: "2px", opacity: 1 });

// expect: "colour" is not a property of a pseudo-element's look
Look.make({ display: "grid", "::before": { colour: "#000" }, opacity: 1 });

// expect: ":hover" is a condition: a value by condition is written in its property, color: { rest, [condition]: value }
Look.make({ display: "grid", [Cond.hover]: { color: "#000" } });

// expect: "transitionProperty" does not take "color": Css.props makes a value it takes
Look.make({ display: "grid", transitionProperty: "color" });

// expect: "translate" does not take "0": a number is written as a number (0)
Look.make({ display: "grid", translate: { rest: "0", [Cond.hover]: "1rem" } });

// expect: "outlineStyle" takes one value, or its values by condition: { rest, [condition]: value }. A list is neither
Look.make({ outlineStyle: ["none", "solid"] });

// expect: this key and another of this look set one longhand
Look.make({ paddingInline: 0, paddingInlineStart: 0 });

// expect: both looks set these keys: Look.replace says which one is drawn
Look.merge(card, Look.make({ display: "flex" }));

// expect: the look replaced does not set these keys: add them with Look.merge
Look.replace(card, Look.make({ color: "#000" }));

// expect: this look was widened to Look.Any
// SAFETY: the statement is of a look whose type was widened, which a cast does.
Look.mergeAll(card as Look.Any, Look.empty);

// --- Tokens -------------------------------------------------------------------------------------

// expect: "bg": a default takes conditions of the page
Token.vars("t", { bg: { rest: "#fff", [hover]: "#000" } });

// expect: "bg": a default has a value where no condition holds: add rest
Token.vars("t", { bg: { [forced]: "#000" } });

// expect: a group's name is a literal
Token.vars(text, { bg: "#fff" });

// expect: 'nope' does not exist
Token.theme(tone, { nope: "#000" });

// --- Parts and overrides ------------------------------------------------------------------------

// expect: this contract refuses these keys", "boxShadow"
Part.override(ringed, Look.make({ boxShadow: shadow.ring }));

// expect: this part does not have these facts", "open"
Part.override(ringed, Look.make({ opacity: { rest: 1, "[data-open]": 0 } }));

// expect: this group was widened to Token.Group.Any
// SAFETY: as above, of a group.
Part.make(Part.noFacts, { tokens: [palette as Token.Group.Any] });

// expect: this override was not made for this contract: it sets these keys", "boxShadow"
Part.narrow(ringed, Part.override(free, Look.make({ boxShadow: shadow.ring })));

// expect: 'Fitting<Grant<"animationName" | "boxShadow",
Button(h, { style: Part.override(free, Look.make({ boxShadow: shadow.ring })) });

// expect: both overrides set these keys: narrow the contract with Part.narrow", "zIndex"
Style.compose(
  Part.override(ringed, Look.make({ zIndex: 1 })),
  Part.override(ringed, Look.make({ zIndex: 2 })),
);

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

// expect: effect/ui/kit writes these inline on this part
Recipe.make(Part.make(Facts.arrow.block, {}), { base: Look.make({ insetInlineStart: 0 }) });

// expect: the cases of a variant are literals
// SAFETY: as above, of a variant's cases.
Recipe.make(ringed, { base: Look.empty, variants: { v: {} as Record<string, Look.Look<{}>> } });

// --- On an element ------------------------------------------------------------------------------

// expect: Type '"loud"' is not assignable to type '"ghost" | "outline" | "soft" | "solid" | undefined'
h.button.pipe(Style.on(button, { props: { ...others, variant: "loud" } }));

// expect: "bogus" is not a prop of this recipe
h.button.pipe(Style.on(button, { props: { ...others, variant: undefined, bogus: 1 } as const }));

// expect: these props of the recipe are not given: name each, `undefined` for its default", "active" | "disabled" | "icon" | "size" | "tone"
h.button.pipe(Style.on(button, { props: { variant: "solid" } }));

// expect: this recipe has props: name each in { props }
h.div.pipe(Style.on(root));

// expect: a part is typed by its element: give it with the element, in Style.on(element, recipe, { part })
h.div.pipe(Style.on(card, { part: (element: typeof h.div) => element }));

// expect: a placement is typed by its element: give it with the element, in Style.on(element, recipe, { wrap })
h.div.pipe(Style.on(card, { wrap: (element: typeof h.div) => h.section.children(element) }));

// expect: is not assignable to type 'Fitting<Only<"color">, never>'
Style.on(h.div, painted, { override: Part.override(free, Look.make({ opacity: 1 })) });

// expect: this element is drawn already: one element takes one recipe, in one Style.on
drawn.pipe(Style.on(card));

// expect: this element is drawn already: one element takes one recipe, in one Style.on
Style.on(drawn, card, {});

// expect: this element's class and style are its recipe's
drawn.class("x");

// expect: this element's class and style are its recipe's
drawn.attr("style", "color: red");

// expect: this element's class and style are its recipe's
drawn.prop("className", "x");

// expect: a sealed element takes no forward hook
drawn.forward((node) => node);

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
h.div.pipe(Style.on(stated)).attr("data-selected", "");

// expect: this attribute is a state of the element's part: the part writes it and the recipe's looks read it
h.div.pipe(Style.on(stated)).attrs({ "data-side": "top" });

// expect: Type '{}' is missing the following properties from type 'Drawable'
Style.on({}, card, {});

// expect: "progress" is a dynamic prop: <html> and <body> take none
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
h.div.pipe(Style.on(flag ? card : stated));

// expect: what is drawn is one recipe or one look, and this is one of several
Style.on(h.div, flag ? painted : stated, {});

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
Part.make(Part.noFacts, { allow: widened });

// expect: deny is a list written in place, or one declared "as const": this one is an array
Part.make(Part.noFacts, { deny: emptied });

// expect: "colr" is no longhand: a contract denies longhands
Part.make(Part.noFacts, { deny: ["boxShadow", "colr"] });

// expect: "padding" is no key a caller of this part may set
Part.make(Part.noFacts, { allow: ["color", "padding"] });

// expect: a contract has deny or allow, not both
Part.make(Part.noFacts, { allow: ["color"], deny: ["opacity"] });

// expect: the state "open" is optional: a part has a state or does not
Part.facts({ states: someStates });

// expect: the values of the state "side" are literals: these were widened to string
Part.facts({ states: { side: sides } });

// --- What Style.on is given ---------------------------------------------------------------------

// expect: a contract is not drawn: draw the recipe made with it
h.div.pipe(Style.on(free));

// expect: an override is drawn over a recipe: Style.on(recipe, { props, override })
h.div.pipe(Style.on(Part.override(free, card)));

// expect: this look reads a state or a custom property of a part
h.div.pipe(Style.on(Look.make({ opacity: { rest: 1, "[data-open]": 0.5 } })));

// expect: Style.on draws a recipe or a look made in a style module
h.div.pipe(Style.on("a0 b1"));

// expect: this element's class and style are its recipe's
h.svg.pipe(Style.on(card)).class("x");

// expect: this element's class and style are its recipe's
h.path.pipe(Style.on(card)).attr("class", "x");

// expect: this element's class and style are its recipe's
h.path.pipe(Style.on(card)).attrs({ style: "color: red" });

// expect: a sealed element takes no forward hook
h.svg.pipe(Style.on(card)).forward((node) => node);

// expect: "transitionDuration" does not take "150": a number is written as a number (150), and a length, a time or an angle with its unit ("150px", "150ms")
Look.make({ transitionDuration: "150" });

// expect: the share is a number from 0 to 100
Css.mix("#000", 120, "#fff");

// expect: the share is a number from 0 to 100
Css.mix("#000", -1, "#fff");

// expect: an x coordinate of a curve is a number from 0 to 1
Css.cubicBezier(2, 0, 0.5, 1);

// expect: an x coordinate of a curve is a number from 0 to 1
Css.cubicBezier(0.2, 0, 1.5, 1);

export { panel };
