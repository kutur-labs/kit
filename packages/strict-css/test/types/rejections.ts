import type * as Focus from "../../src/Focus.ts";
import type { tab } from "../app/components/tabs.css.ts";
import type { TabsShared } from "../app/components/tabs.ts";
import type { pressed } from "../app/conds.css.ts";
// Every rejection API.md says the types make, as a line that fails to compile, and every exact
// type it claims, as an equality. An unused `@ts-expect-error` is itself an error, so this file
// passing means each of them is refused.
//
//   pnpm exec tsrs --noEmit -p scratchpad/design/api2/final/tsconfig.json
import type * as Html from "effect/ui/html/Html";

import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Override from "../../src/Override.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { button } from "../app/components/button.css.ts";
import { Button } from "../app/components/button.ts";
import { panel as popoverPanel } from "../app/components/popover.css.ts";
import { root as switchRoot } from "../app/components/switch.css.ts";
import { root } from "../app/components/tabs.css.ts";
import { focused, forced, hover, rtl } from "../app/conds.css.ts";
import * as Facts from "../app/facts.ts";
import { control, fills, free, motion, popup, ringed, sizes, tones } from "../app/looks.css.ts";
import { type box, color, layers, palette, shadow, tone } from "../app/tokens.css.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const read = <A>(value: A): A => value;

// --- 1. Conditions ------------------------------------------------------------------------------

// A condition's type is its text.
holds<Equal<typeof hover, ":hover&@hover">>();

holds<Equal<typeof pressed, ":active&!@reduced-motion">>();

holds<Equal<Cond.Literals<typeof pressed>, ":active" | "!@reduced-motion">>();

// Negation twice is the condition.
const twice = Cond.not(Cond.not(Cond.reducedMotion));

holds<Equal<typeof twice, "@reduced-motion">>();

// @ts-expect-error -- 1.1 a conjunction that never holds: a literal and its negation
Cond.and(forced, Cond.not(forced));

// @ts-expect-error -- 1.2 the negation of a conjunction is no conjunction
Cond.not(hover);

// @ts-expect-error -- 1.3 an aria value its name does not take
Cond.aria("busy", "date");

// @ts-expect-error -- 1.4 a width with no unit
Cond.minWidth(48);

// @ts-expect-error -- 1.5 a value the property does not take
Cond.supports("cornerShape", "squirle");

// @ts-expect-error -- 1.6 a value that is no text has a name: two of one property are two conditions
Cond.supports("animationTimeline", Css.scroll());

// A state is a condition the part's facts give, by value.
const placed = Part.facts({ states: { "anchor-hidden": true, side: ["top", "bottom"] } });

holds<Equal<typeof placed.states.side.top, "[data-side=top]">>();

holds<Equal<(typeof placed.states)["anchor-hidden"], "[data-anchor-hidden]">>();

holds<Equal<Cond.Facts<typeof placed.states.side.top>, "side=top">>();

// @ts-expect-error -- 1.7 a state the part does not have: a property that does not exist
read(Facts.positioner.states["anchr-hidden"]);

// @ts-expect-error -- 1.8 two values of one state never hold together
Cond.and(placed.states.side.top, placed.states.side.bottom);

// SAFETY: the test is of a condition whose type was widened, which a cast does.
// @ts-expect-error -- 1.9 a condition widened to string
Cond.and(forced as string, focused);

// --- 2. A value by condition --------------------------------------------------------------------

// The type of a field is what was written.
const ring = Look.make({
  columnRuleStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
  columnRuleWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
});

holds<
  Equal<
    Look.FieldsOf<typeof ring>["columnRuleWidth"],
    {
      readonly rest: "2px";
      readonly "@forced-colors": { readonly rest: "1px"; readonly ":focus-visible": "2px" };
    }
  >
>();

// Two branches that can both hold and of which neither says more: refused, until the look says
// what is drawn under both. Today the order of an array decides.
// @ts-expect-error -- 2.1 an ambiguous pair
Look.make({ columnRuleWidth: { rest: "2px", [forced]: "1px", [focused]: "3px" } });

// The same with the branch for both: nested, or as a conjunction.
Look.make({
  columnRuleWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "3px" }, [focused]: "3px" },
});

Look.make({
  columnRuleWidth: {
    rest: "2px",
    [forced]: "1px",
    [focused]: "3px",
    [Cond.and(forced, focused)]: "3px",
  },
});

// Two tokens are two types, so two branches that give two tokens are known to differ.
// @ts-expect-error -- 2.2 an ambiguous pair of tokens
Look.make({ color: { rest: palette.bg, [hover]: palette.accent, [focused]: palette.fg } });

// One token under both is one value: nothing to decide.
Look.make({ color: { rest: palette.bg, [hover]: palette.fg, [focused]: palette.fg } });

// The one pair the types cannot tell apart: two composed values of one kind have one type. The
// build compares the values and refuses this property (`Refusal.Ambiguous`).
// @ts-expect-error -- 2.x (new) two composed values under two conditions that can both hold
Look.make({ color: { rest: palette.bg, [hover]: color.border, [focused]: color.fgMuted } });

// Two branches that exclude each other need no order: a literal and its negation, or two values
// of one state.
Look.make({ color: { [Cond.not(Cond.print)]: "#000", [Cond.print]: "#111" } });

Look.make({ rotate: { [placed.states.side.top]: "0deg", [placed.states.side.bottom]: "180deg" } });

// @ts-expect-error -- 2.3 a value the property does not take, in a branch
Look.make({ outlineStyle: { rest: "none", [focused]: "sold" } });

// @ts-expect-error -- 2.4 a branch keyed by a name that is no condition
Look.make({ outlineStyle: { rest: "none", focused: "solid" } });

// @ts-expect-error -- 2.5 a number below 0 for a key that reads none, in a branch
Look.make({ inlineSize: { rest: 0, [hover]: "-1rem" } });

// @ts-expect-error -- 2.6 `rest` alone is the value itself
Look.make({ inlineSize: { rest: 0 } });

// @ts-expect-error -- 2.7 a branch nested in its own negation
Look.make({ opacity: { [forced]: { [Cond.not(forced)]: 0 } } });

// @ts-expect-error -- 2.8 a condition twice on one way
Look.make({ opacity: { [forced]: { [forced]: 0 } } });

// @ts-expect-error -- 2.9 one condition as two branches
Look.make({ opacity: { [forced]: { [focused]: 0 }, [focused]: { [forced]: 1 } } });

// SAFETY: as above.
// @ts-expect-error -- 2.10 a key widened to string
Look.make({ opacity: { [forced as string]: 0 } });

// @ts-expect-error -- 2.11 `rest` is a value: a branch's own rest is written inside the branch
Look.make({ opacity: { rest: { [forced]: 0 }, [focused]: 1 } });

// @ts-expect-error -- 2.12 a positional cascade is no value
Look.make({ outlineStyle: ["none", "solid"] });

// 2.13 (changed) two widths of one unit are ordered: the wider says more.
Look.make({ gap: { rest: 0, [Cond.minWidth("48rem")]: "1rem", [Cond.minWidth("64rem")]: "2rem" } });

// @ts-expect-error -- 2.13 two widths of two units are not compared: one is nested in the other
Look.make({ gap: { rest: 0, [Cond.minWidth("768px")]: "1rem", [Cond.minWidth("64rem")]: "2rem" } });

// --- 3. Looks and tokens ------------------------------------------------------------------------

// @ts-expect-error -- 3.1 a key that is no property
Look.make({ colour: "#000" });

// @ts-expect-error -- 3.2 a shorthand the table moved
Look.make({ padding: "1rem" });

// @ts-expect-error -- 3.3 a number below 0 for a key that reads none
Look.make({ paddingInline: "-1rem" });

// @ts-expect-error -- 3.4 a key that is no property, in a pseudo-element
Look.make({ "::after": { colour: "#000" } });

// @ts-expect-error -- 3.5 a token assigned by hand
Look.make({ "--tone.base": "#000" });

// @ts-expect-error -- 3.6 a group and one of its longhands in one look
Look.make({ paddingInline: 0, paddingInlineStart: "1rem" });

// @ts-expect-error -- 3.7 a token the group does not have
Token.theme(tone, { bass: palette.fg });

// @ts-expect-error -- 3.8 a value of another kind than the token's
Token.theme(tone, { base: "1rem" });

// @ts-expect-error -- 3.9 a token's default under a condition of an element
Token.vars("x", { a: { rest: "#fff", [hover]: "#000" } });

// @ts-expect-error -- 3.10 a token's default with no value where no condition holds
Token.vars("x", { a: { [forced]: "#000" } });

// @ts-expect-error -- 3.11 a token's default of two kinds
Token.vars("x", { a: { rest: "1rem", [forced]: "#000" } });

// A token's type is its group and its name, and the groups reading it reads: its own, which an
// element around can set, and its default's, with each token by name.
holds<
  Equal<
    typeof tone.on,
    Token.Var<
      "color",
      "tone",
      "on",
      "~token:tone" | "~token:tone.on" | "~token:palette" | "~token:palette.bg",
      never,
      Token.Group.Identity<typeof tone>
    >
  >
>();

holds<
  Equal<
    typeof palette.fg,
    Token.Var<
      "color",
      "palette",
      "fg",
      "~token:palette" | "~token:palette.fg",
      never,
      Token.Group.Identity<typeof palette>
    >
  >
>();

// @ts-expect-error -- 3.12 a look has no member a view could read
read(control.base.fields);

// Two looks with no key in common are one look, and the type keeps every field.
const quiet = Look.merge(control.disabled, Look.make({ cursor: "default" }));

holds<
  Equal<
    Look.FieldsOf<typeof quiet>,
    {
      readonly opacity: Focus.Shown<0.5>;
      readonly pointerEvents: "none";
      readonly cursor: "default";
    }
  >
>();

// @ts-expect-error -- 3.13 two looks that set one key: position does not decide
Look.merge(control.disabled, Look.make({ opacity: 1 }));

// @ts-expect-error -- 3.14 the same among several
Look.merge(control.disabled, Look.make({ cursor: "default" }), Look.make({ cursor: "wait" }));

// @ts-expect-error -- 3.15 the same for a group and its longhand
Look.merge(Look.make({ paddingInline: 0 }), Look.make({ paddingInlineStart: "1rem" }));

// A key replaced is replaced by name, with every branch.
const loud = Look.replace(control.disabled, Look.make({ opacity: 1 }));

holds<Equal<Look.FieldsOf<typeof loud>, { readonly pointerEvents: "none"; readonly opacity: 1 }>>();

// A group replaces its longhands.
const padded = Look.replace(
  Look.make({ paddingInlineStart: "1rem", paddingInlineEnd: "1rem", color: "#000" }),
  Look.make({ paddingInline: 0 }),
);

holds<Equal<Look.FieldsOf<typeof padded>, { readonly color: "#000"; readonly paddingInline: 0 }>>();

// @ts-expect-error -- 3.16 an override of a key the look does not set: that is a merge
Look.replace(control.disabled, Look.make({ cursor: "default" }));

// --- 4. Contracts -------------------------------------------------------------------------------

// @ts-expect-error -- 4.1 a token group is a value, not its name
Part.make("part", Part.noFacts, { tokens: ["--pallete"] });

// @ts-expect-error -- 4.2 a property that is none
Part.make("part", Part.noFacts, { deny: ["boxShadw"] });

// @ts-expect-error -- 4.3 a contract cannot allow what the part writes inline
Part.make("part", Facts.backdrop, { allow: ["userSelect"] });

// @ts-expect-error -- 4.4 `deny` or `allow`, not both
Part.make("part", Part.noFacts, { deny: ["boxShadow"], allow: ["color"] });

// A contract made with `allow` has a grant of its own, which an error prints by its keys.
const painted = Part.make("painted", Part.noFacts, {
  allow: ["color", "paddingInline"],
  tokens: [tone],
});

holds<
  Equal<
    typeof painted,
    Part.Part<
      "painted",
      never,
      never,
      Part.Only<"color" | "paddingInlineStart" | "paddingInlineEnd" | "--tone", typeof tone>
    >
  >
>();

Part.override(painted, Look.make({ color: "#000", paddingInlineStart: 0 }));

// @ts-expect-error -- 4.4b a key an `allow` list does not name
Part.override(painted, Look.make({ opacity: 0 }));

// An override is held to its contract where it is written.
const themed = Part.override(ringed, Token.theme(tone, { base: palette.accent }));

// @ts-expect-error -- 4.5 an override that sets a key the contract denies
Part.override(ringed, Look.make({ boxShadow: shadow.ring }));

// @ts-expect-error -- 4.6 the same through a pseudo-element the contract does not list
Part.override(ringed, Look.make({ "::before": { boxShadow: shadow.ring } }));

// @ts-expect-error -- 4.7 an override that sets a token group the contract does not list
Part.override(ringed, Token.theme(layers, { edge: shadow.none }));

// @ts-expect-error -- 4.8 an override that reads a state the part does not have
Part.override(ringed, popup.positioner);

// @ts-expect-error -- 4.9 an override is made from a look, not from fields or a class
Part.override(ringed, "card");

// A contract per component: its key is in its type, and an override is made for the key. Two
// contracts of one grant and facts are apart where their keys are.
const chipPart = Part.make("app/Chip", Part.noFacts, { tokens: [tone] });

const badgePart = Part.make("app/Badge", Part.noFacts, { tokens: [tone] });

const chip = Recipe.make(chipPart, { base: Look.make({ display: "inline-flex" }) });

const badge = Recipe.make(badgePart, { base: Look.make({ display: "inline-flex" }) });

const roomy = Part.override(chipPart, Look.make({ paddingInline: "1rem" }));

holds<Equal<Part.Key<typeof chipPart>, "app/Chip">>();

holds<
  Equal<typeof roomy, Part.Override<"app/Chip", "paddingInlineStart" | "paddingInlineEnd", never>>
>();

export const chipStyled: Recipe.Override<typeof chip> = roomy;

// @ts-expect-error -- 4.10 an override made for one component is not another's, whatever it sets
export const badgeStyled: Recipe.Override<typeof badge> = roomy;

// @ts-expect-error -- 4.11 the same, as Style.on takes it
export const badgeDrawn = <Msg>(h: Html.H<Msg>) => Style.on(h, "span", badge, { override: roomy });

// Two contracts of one key are one component: an arrow drawn with two sets of facts takes one
// override, which each contract holds to its grant. The key is written once: `Part.also` makes
// the second contract of it.
const arrowOnBlock = Part.make("app/Popover.arrow", Facts.arrow.block, { deny: ["display"] });

const arrowAt = {
  block: arrowOnBlock,
  inline: Part.also(arrowOnBlock, Facts.arrow.inline, { deny: ["display"] }),
};

holds<Equal<Part.Key<typeof arrowAt.inline>, "app/Popover.arrow">>();

const tinted = Part.override(arrowAt.block, Look.make({ color: "#000" }));

export const tintedInline: Part.OverrideOf<typeof arrowAt.inline> = tinted;

// A narrowed contract keeps its key: its override passes to the recipe it narrows.
const chipNarrowed = Part.narrow(chipPart, roomy);

export const narrowedStyled: Recipe.Override<typeof chip> = Part.override(
  chipNarrowed,
  Look.make({ zIndex: 1 }),
);

holds<Equal<Part.Key<typeof chipNarrowed>, "app/Chip">>();

declare const someKey: string;

// @ts-expect-error -- 4.12 a contract's key is a literal: a string names no component
Part.make(someKey, Part.noFacts);

// @ts-expect-error -- 4.13 nor is it empty
Part.make("", Part.noFacts);

// @ts-expect-error -- 4.14 a wrapper's own override and its caller's are of one key
Override.compose(roomy, Part.override(badgePart, Look.make({ zIndex: 1 })));

// The same where the caller's override is made for a contract of the other key narrowed by the
// same keys: the key alone parts them.
const badgeNarrowed = Part.narrow(
  badgePart,
  Part.override(badgePart, Look.make({ paddingInline: "1rem" })),
);

// @ts-expect-error -- 4.14 a caller's override of another key narrowed by the same keys
Override.compose(roomy, Part.override(badgeNarrowed, Look.make({ zIndex: 1 })));

declare const wideKey: `app/${string}`;

declare const numberedKey: `app/Card${number}`;

declare const eitherKey: "app/C" | "app/D";

// @ts-expect-error -- 4.17 a key with a hole names many components (round contracts1)
Part.make(wideKey, Part.noFacts);

// @ts-expect-error -- 4.17 a hole of a number too
Part.make(numberedKey, Part.noFacts);

// @ts-expect-error -- 4.18 a union names several components
Part.make(eitherKey, Part.noFacts);

// A key typed `any`, as `JSON.parse` gives one, would take any component's override (round
// contracts2). It is refused as `never`: `any` passes to a parameter of any other type.
/* oxlint-disable typescript/no-unsafe-argument -- the key typed any is what this line refuses */
// @ts-expect-error -- 4.20 a key typed any names no component
Part.make(JSON.parse('"app/Parsed"'), Part.noFacts);
/* oxlint-enable typescript/no-unsafe-argument */

// A helper that makes a contract for its caller's key takes it as `Part.Keyed<K>`: the caller's
// literal is asked where the caller writes it (round contracts2: a generic key was refused with
// no sentence).
const cardOf = <const K extends string>(key: Part.Keyed<K>) =>
  Part.make(key, Part.noFacts, { allow: ["color"] });

export const helperCard = cardOf("app/HelperCard");

holds<Equal<Part.Key<typeof helperCard>, "app/HelperCard">>();

// @ts-expect-error -- 4.21 the helper's caller gives a union
cardOf(eitherKey);

// @ts-expect-error -- 4.21 or a string
cardOf(someKey);

/* oxlint-disable typescript/no-unsafe-argument -- the key typed any is what this line refuses */
// @ts-expect-error -- 4.21 or a key typed any
cardOf(JSON.parse('"app/Parsed"'));
/* oxlint-enable typescript/no-unsafe-argument */

// A key built of literals is one literal.
const area = "app";

holds<Equal<Part.Key<ReturnType<typeof keyedOfArea>>, "app/Field">>();

function keyedOfArea() {
  return Part.make(`${area}/Field`, Part.noFacts);
}

// @ts-expect-error -- 4.15 a contract narrowed by an override of another component
Part.narrow(badgePart, roomy);

// A wrapper's own override joins a caller's made for the contract it narrowed, and no other: the
// build reads the two together only there.
export const composed = Override.compose(
  roomy,
  Part.override(chipNarrowed, Look.make({ zIndex: 1 })),
);

export const composedAlone = Override.compose(roomy, undefined);

// A wrapper of a wrapper (round contracts1). The inner one narrows the chip by `roomy` and
// composes it with its caller's; the outer one narrows the inner one's contract by `raised`,
// made for that contract, and gives the inner one `raised` composed with its own caller's. The
// composed override is made for the contract `raised` was made for, so the inner one takes it.
const raised = Part.override(chipNarrowed, Look.make({ zIndex: 1 }));

const chipTwice = Part.narrow(chipNarrowed, raised);

const inner = (style: Part.OverrideOf<typeof chipNarrowed>): Recipe.Override<typeof chip> =>
  Override.compose(roomy, style);

const outer = (style: Part.OverrideOf<typeof chipTwice>): Recipe.Override<typeof chip> =>
  inner(Override.compose(raised, style));

export const drawnTwice = outer(Part.override(chipTwice, Look.make({ color: "#000" })));

holds<
  Equal<
    ReturnType<typeof composedRaised>,
    Part.Override<"app/Chip", "zIndex", never, "paddingInlineStart" | "paddingInlineEnd">
  >
>();

function composedRaised() {
  return Override.compose(raised, undefined);
}

// @ts-expect-error -- 4.19 the outer wrapper's caller gives an override made for the inner one's contract, which `raised` did not narrow
outer(Part.override(chipNarrowed, Look.make({ color: "#000" })));

// @ts-expect-error -- 4.16 the caller's override was not made for a contract Part.narrow made of an override of these keys
Override.compose(roomy, Part.override(chipPart, Look.make({ zIndex: 1 })));

// --- 5. Recipes ---------------------------------------------------------------------------------

// The props are derived, never written.
holds<
  Equal<
    Recipe.Props<typeof button>,
    {
      readonly variant?: "solid" | "outline" | "soft" | "ghost" | undefined;
      readonly tone?: "neutral" | "accent" | "danger" | undefined;
      readonly size?: "sm" | "md" | "lg" | undefined;
      readonly icon?: "start" | "end" | "both" | "only" | undefined;
      readonly active?: boolean | undefined;
      readonly disabled?: boolean | undefined;
    }
  >
>();

// What a component takes: the props less its own, and `style`.
holds<
  Equal<
    Recipe.Options<typeof switchRoot, "checked" | "disabled">,
    {
      readonly size?: "sm" | "md" | undefined;
      readonly tone?: "neutral" | "accent" | "danger" | undefined;
      readonly style?: Recipe.Override<typeof switchRoot>;
    }
  >
>();

// A variant with no default, not optional and no flag is required.
holds<Equal<Recipe.Props<typeof root>, { readonly orientation: "horizontal" | "vertical" }>>();

holds<Equal<NonNullable<TabsShared["variant"]>, "segment" | "line">>();

// @ts-expect-error -- 5.1 a variant that is not declared: there is no table to draw it from
const pill: TabsShared = { variant: "pill" };

// What a recipe draws for some props is a type: each key from the rule that names the most
// variants, as it was written. A token is its group and name.
type Solid = Recipe.Drawn<typeof button, { variant: "solid" }>;

type SolidHeld = Recipe.Drawn<typeof button, { variant: "solid"; active: true }>;

type Rest = Recipe.Drawn<typeof button, {}>;

// What the hover's mix of `tone.base` and `tone.on` reads: their groups, their defaults', and
// each token by name.
type Mixed =
  | "~token:tone"
  | "~token:tone.base"
  | "~token:tone.on"
  | "~token:palette"
  | "~token:palette.fg"
  | "~token:palette.bg";

holds<Equal<Css.ReadsOf<typeof color.toneHover>, Mixed>>();

holds<Equal<Solid["color"], typeof tone.on>>();

holds<
  Equal<
    Solid["backgroundColor"],
    {
      readonly rest: typeof tone.base;
      readonly ":hover&@hover": typeof color.toneHover;
    }
  >
>();

// Held: the compound names `active` and `variant`, so its fill replaces the variant's.
holds<Equal<SolidHeld["backgroundColor"], typeof color.toneHover>>();

// At rest the default variant is drawn: its ring, with an edge under forced colors, replaces the
// base's, and says how it shows the focus.
holds<Equal<Rest["outlineOffset"], Focus.Drawn>>();

holds<Equal<Rest["focus"], Focus.Facet<"ring">>>();

holds<Equal<Rest["display"], "inline-flex">>();

// A pseudo-element's fields are beside the element's.
holds<Equal<Rest["::before.position"], "absolute">>();

// A variant left out and optional draws nothing: no size, so no token of `box` is assigned.
holds<Equal<Extract<keyof Rest, `--box.${string}`>, never>>();

holds<
  Equal<
    Extract<keyof Recipe.Drawn<typeof button, { size: "sm" }>, `--box.${string}`>,
    "--box.height" | "--box.font" | "--box.line" | "--box.corner"
  >
>();

holds<
  Equal<
    Recipe.Drawn<typeof button, { size: "sm" }>["--box.height"],
    Token.Assigned<"box", "1.75rem", Token.Group.Identity<typeof box>>
  >
>();

// A tab: the compound that names three variants beats the one that names two.
type LineTab = Recipe.Drawn<typeof tab, { variant: "line"; orientation: "vertical"; active: true }>;

holds<Equal<LineTab["::after.blockSize"], "auto">>();

holds<Equal<LineTab["justifyContent"], "flex-start">>();

type SegmentTab = Recipe.Drawn<typeof tab, { orientation: "horizontal"; active: true }>;

holds<Equal<SegmentTab["focus"], Focus.Facet<"inside">>>();

holds<Equal<Extract<keyof SegmentTab, `::after.${string}`>, never>>();

Recipe.make(free, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- 5.2 two variants set one key: neither names more than the other
    away: Recipe.flag(Look.make({ opacity: 0, transitionDuration: "100ms" })),
    // @ts-expect-error -- 5.2 and the other is told the same
    instant: Recipe.flag(Look.make({ transitionDuration: "0s" })),
  },
});

Recipe.make(free, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- 5.3 the same for a group and one of its longhands
    icon: { start: Look.make({ paddingInlineStart: "1rem" }) },
    // @ts-expect-error -- 5.3 and the other is told the same
    dense: Recipe.flag(Look.make({ paddingInline: "0.5rem" })),
  },
});

// @ts-expect-error -- 5.4 a default that names no case
Recipe.withDefault(tones, "loud");

Recipe.make(free, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- 5.5 a variant with no case
    tone: {},
  },
});

const widened: Record<string, Look.Any> = tones;

Recipe.make(free, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- 5.6 cases widened to string: the prop would be `string`
    tone: widened,
  },
});

const names: Array<string> = ["a", "b"];

// @ts-expect-error -- 5.7 names that are no literals
Recipe.literals(names);

// One variant of several elements is declared once, and each element draws it with its own looks.
const shared = Recipe.withDefault(Recipe.literals(["segment", "line"]), "segment");

const drawnAs = Recipe.like(shared, { segment: Look.empty, line: Look.make({ gap: 0 }) });

holds<
  Equal<
    Recipe.Props<
      Recipe.Recipe<
        unknown,
        { base: {}; variants: { v: typeof drawnAs }; compound: {}; dynamic: {} }
      >
    >,
    { readonly v?: "segment" | "line" | undefined }
  >
>();

// @ts-expect-error -- 5.8 a case of the shared variant left out
Recipe.like(shared, { segment: Look.empty });

// @ts-expect-error -- 5.9 a case the shared variant does not have
Recipe.like(shared, { segment: Look.empty, line: Look.empty, pill: Look.empty });

Recipe.make(free, {
  base: Look.empty,
  variants: { tone: Recipe.withDefault(tones, "neutral"), active: Recipe.flag() },
  compound: {
    a: {
      when: {
        // @ts-expect-error -- 5.10 a compound that selects a case that is none
        tone: "loud",
      },
      look: Look.empty,
    },
    b: {
      when: {
        active: true,
        // @ts-expect-error -- 5.11 a compound that selects a variant that is none
        tine: "neutral",
      },
      look: Look.empty,
    },
    c: {
      when: { active: true },
      by: "tone",
      // @ts-expect-error -- 5.12 a table that leaves a case out
      looks: { neutral: Look.empty, accent: Look.empty },
    },
    d: {
      when: { active: true },
      by: "tone",
      looks: {
        neutral: Look.empty,
        accent: Look.empty,
        danger: Look.empty,
        // @ts-expect-error -- 5.13 a table with a case that is none
        loud: Look.empty,
      },
    },
    e: {
      // @ts-expect-error -- 5.14 a table by a flag
      by: "active",
      looks: {},
    },
    f: {
      // @ts-expect-error -- 5.15 a table by a variant that is none
      by: "tine",
      looks: {},
    },
    g: {
      // @ts-expect-error -- 5.16 a compound that names no variant
      when: {},
      look: Look.empty,
    },
  },
});

// No two rules tie. Each of these compiles today, in an order that decides.
Recipe.make(free, {
  base: Look.empty,
  variants: { on: Recipe.flag(Look.make({ color: "#fff" })) },
  compound: {
    // @ts-expect-error -- 5.17 a compound on a flag alone that sets a key the flag sets
    again: { when: { on: true }, look: Look.make({ color: "#000" }) },
  },
});

Recipe.make(free, {
  base: Look.empty,
  variants: { fill: fills, active: Recipe.flag() },
  compound: {
    // @ts-expect-error -- 5.18 a compound that sets a variant's key and does not name the variant
    held: { when: { active: true }, look: Surface.decor({ fill: "#000" }) },
  },
});

Recipe.make(free, {
  base: Look.empty,
  variants: { a: Recipe.flag(), b: Recipe.flag() },
  compound: {
    // @ts-expect-error -- 5.19 two compounds with one `when` that set one key
    one: { when: { a: true }, look: Look.make({ color: "#fff" }) },
    // @ts-expect-error -- 5.19 and the other is told the same
    two: { when: { a: true }, look: Look.make({ color: "#000" }) },
  },
});

Recipe.make(free, {
  base: Look.empty,
  variants: { a: Recipe.flag(), b: Recipe.flag() },
  compound: {
    // @ts-expect-error -- 5.20 two compounds that can both apply, and neither names more
    one: { when: { a: true }, look: Look.make({ color: "#fff" }) },
    // @ts-expect-error -- 5.20 and the other is told the same
    two: { when: { b: true }, look: Look.make({ color: "#000" }) },
  },
});

// The same two with the compound for both: it names more than either.
Recipe.make(free, {
  base: Look.empty,
  variants: { a: Recipe.flag(), b: Recipe.flag() },
  compound: {
    one: { when: { a: true, b: false }, look: Look.make({ color: "#fff" }) },
    two: { when: { a: false, b: true }, look: Look.make({ color: "#000" }) },
    both: { when: { a: true, b: true }, look: Look.make({ color: "#888" }) },
  },
});

const arrowBlock = Part.make("arrowBlock", Facts.arrow.block, { deny: ["display"] });

Recipe.make(arrowBlock, {
  // @ts-expect-error -- 5.21 a look that sets what effect/ui/kit writes inline on the part
  base: Look.make({ insetInlineStart: "1rem" }),
});

Recipe.make(arrowBlock, {
  base: Look.empty,
  variants: {
    side: {
      top: Look.empty,
      // @ts-expect-error -- 5.21 the same, in a case
      left: Look.make({ insetInlineEnd: "1rem" }),
    },
  },
});

Recipe.make(free, {
  // @ts-expect-error -- 5.22 a look that reads a state the part does not have
  base: popup.positioner,
});

Recipe.make(free, {
  base: Look.empty,
  variants: { away: Recipe.flag() },
  compound: {
    a: {
      when: { away: true },
      // @ts-expect-error -- 5.22 a look that reads a custom property the part does not write
      look: motion.origin,
    },
  },
});

const progress = Token.dynamic("progress", { unit: "%", initial: 0 });

const meter = Recipe.make(free, {
  base: Look.make({ inlineSize: progress }),
  variants: { tone: tones },
  dynamic: { percent: progress },
});

holds<
  Equal<
    Recipe.Props<typeof meter>,
    { readonly tone: "neutral" | "accent" | "danger"; readonly percent: number }
  >
>();

Recipe.make(free, {
  base: Look.empty,
  variants: { tone: tones },
  dynamic: {
    // @ts-expect-error -- 5.23 a dynamic prop under a variant's name
    tone: progress,
  },
});

// --- 6. On an element ---------------------------------------------------------------------------

const card = Look.make({ display: "grid" });

export const view = <Msg>(h: Html.H<Msg>, style: Recipe.Override<typeof button>) => {
  // A plain element, both forms.
  const plain = Style.on(h, "div", card);
  const first = Style.on(h, "div", card, {});

  // A recipe, a caller's override, a part of effect/ui/kit: no annotation on the lambda, in
  // either form.
  const drawn = Style.on(h, "button", button, {
    props: {
      variant: "solid",
      active: true,
      tone: undefined,
      size: undefined,
      icon: undefined,
      disabled: undefined,
    },
    override: style,
    part: (element) => UiButton.Button(h, { element }),
  });

  const drawnFirst = Style.on(h, "button", button, {
    props: {
      variant: "solid",
      active: undefined,
      tone: undefined,
      size: undefined,
      icon: undefined,
      disabled: undefined,
    },
    part: (element) => UiButton.Button(h, { element }),
  });

  // A dynamic value is a prop.
  const bar = Style.on(h, "div", meter, { props: { tone: "accent", percent: 40 } });

  // A caller's override: one made for a contract that allows as much, or nothing.
  const over = Button(h, { style: themed });
  const none = Button(h, { style: undefined });

  // Every prop is named in each call below, so each is refused for the reason it says.
  const others = {
    tone: undefined,
    size: undefined,
    icon: undefined,
    active: undefined,
    disabled: undefined,
  };

  // @ts-expect-error -- 6.1 a case that is none
  Style.on(h, "button", button, { props: { ...others, variant: "loud" } });

  // @ts-expect-error -- 6.2 a prop that is none
  Style.on(h, "button", button, { props: { ...others, variant: undefined, varient: "solid" } });

  const loose = { ...others, variant: "solid", bogus: 1 } as const;

  // @ts-expect-error -- 6.3 a prop that is none, in a variable: TypeScript's own check is off there
  Style.on(h, "button", button, { props: loose });

  // @ts-expect-error -- 6.4 a prop left out
  Style.on(h, "div", root, { props: {} });

  // @ts-expect-error -- 6.5 a recipe with props and no options
  Style.on(h, "div", root);

  // @ts-expect-error -- 6.5b a prop with a default, left out: it is named, `undefined` for the default
  Style.on(h, "button", button, { props: { variant: "solid" } });

  // @ts-expect-error -- 6.5c a tag `h` has no element for
  Style.on(h, "blink", card);

  // @ts-expect-error -- 6.5d a member of `h` that is no element
  Style.on(h, "el", card);

  // @ts-expect-error -- 6.5e an element in place of `h`: `Style.on` makes the element
  Style.on(h.div, "div", card);

  // @ts-expect-error -- 6.5f an element a caller wrote a class to is not given either
  Style.on(h.div.class("x"), "div", card);

  // @ts-expect-error -- 6.5g nor one a kit component decorated: the component is given as `part`
  Style.on(UiButton.Button(h), "button", card);

  // @ts-expect-error -- 6.5h the form with the element first is gone
  Style.on(h.div, card, {});

  // @ts-expect-error -- 6.6 a dynamic prop that is no number
  Style.on(h, "div", meter, { props: { tone: "accent", percent: "40%" } });

  // @ts-expect-error -- 6.7 a look is no override: it was held to no contract
  Button(h, { style: Look.make({ color: "#000" }) });

  // @ts-expect-error -- 6.8 an override made for a contract that allows more than this one
  Button(h, { style: Part.override(free, Look.make({ boxShadow: shadow.ring })) });

  // @ts-expect-error -- 6.9 an override is one value, not a list with holes
  Button(h, { style: [themed, false] });

  // @ts-expect-error -- 6.10 a look that reads a part's state, on an element no part owns
  Style.on(h, "div", popup.positioner);

  // @ts-expect-error -- 6.11 a class string is no look
  Style.on(h, "div", "card");

  // @ts-expect-error -- 6.12 a sealed element takes no class
  plain.class("x");

  // @ts-expect-error -- 6.13 a sealed element is drawn once: it is no `h`
  Style.on(plain, "div", card);

  // @ts-expect-error -- 6.14 `part` gets the element the recipe is drawn on
  Style.on(h, "div", button, { part: (element) => UiButton.Button(h, { element }) });

  // @ts-expect-error -- 6.15 the popover's panel takes `away` and `instant`, and no other prop
  Style.on(h, "div", popoverPanel, { props: { away: true, instant: undefined, open: true } });

  return [plain, first, drawn, drawnFirst, bar, over, none, pill, rtl, sizes];
};

export const head = [
  Style.bodyClass(card),
  Style.bodyClass(switchRoot, {
    checked: true,
    disabled: undefined,
    size: undefined,
    tone: undefined,
  }),
];

// @ts-expect-error -- 6.17 the head names every prop too
Style.bodyClass(switchRoot, {});

// @ts-expect-error -- 6.16 a recipe with a dynamic property, for the head: it has no inline style
Style.bodyClass(meter, { tone: "neutral", percent: 0 });
