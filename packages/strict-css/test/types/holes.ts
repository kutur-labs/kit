import type { button } from "../app/components/button.css.ts";

import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";
import { focused, forced, hover } from "../app/conds.css.ts";
import * as Facts from "../app/facts.ts";
import { fills, free, ringed } from "../app/looks.css.ts";
import { layers, palette, shadow, tone } from "../app/tokens.css.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

export const used = [
  focused,
  forced,
  hover,
  Facts,
  fills,
  free,
  ringed,
  layers,
  palette,
  shadow,
  tone,
  Cond,
  Look,
  Part,
  Recipe,
  Token,
  holds,
];

declare const flag: boolean;

declare const n: number;

declare const s: string;

// 1. Look.replace keeps the longhands of a group it replaces in part.
const stealth = Look.replace(
  Look.make({ insetBlock: 0, color: "#000" }),
  Look.make({ insetBlockStart: "1rem" }),
);

holds<
  Equal<
    Look.FieldsOf<typeof stealth>,
    { readonly color: "#000"; readonly insetBlockStart: "1rem"; readonly insetBlockEnd: 0 }
  >
>();

// @ts-expect-error -- the longhand kept is held to the contract
Part.override(Part.make("part", Part.noFacts, { deny: ["insetBlockEnd"] }), stealth);

// @ts-expect-error -- and to Look.merge
Look.merge(stealth, Look.make({ insetBlockEnd: "2rem" }));

// 2. A pseudo-element's animation and the mark are keys a contract holds.
const before = Part.make("before", Part.noFacts, { deny: ["boxShadow"], pseudos: ["::before"] });

export const drawn = Part.override(before, Look.make({ "::before": { display: "none" } }));

Part.override(
  before,
  // @ts-expect-error -- keyframes in a pseudo-element an override may draw
  Look.make({ "::before": { animationName: Motion.keyframes({ from: { opacity: 0 } }) } }),
);

// @ts-expect-error -- a mark in an override
Part.override(before, Look.make({ mark: Cond.mark("row") }));

// 3. A look widened to Look.Any.
const wide = (l: Look.Any): Look.Any => l;

const hidden = wide(Look.make({ insetInlineStart: "1rem" }));

// @ts-expect-error -- in Look.merge
Look.merge(hidden, Look.empty);

const arrow = Part.make("arrow", Facts.arrow.block, {});

// @ts-expect-error -- as a case
Recipe.make(arrow, { base: Look.empty, variants: { v: { a: hidden } } });

// @ts-expect-error -- as a case of an optional variant
Recipe.make(arrow, { base: Look.empty, variants: { v: Recipe.optional({ a: hidden }) } });

Recipe.make(arrow, {
  base: Look.empty,
  variants: { f: Recipe.flag() },
  // @ts-expect-error -- as a compound's look
  compound: { x: { when: { f: true }, look: hidden } },
});

// 4. Six levels are checked; a seventh is refused.
const w = [
  Cond.minWidth("30rem"),
  Cond.minWidth("48rem"),
  Cond.minWidth("64rem"),
  Cond.minWidth("80rem"),
] as const;

Look.make({
  // @ts-expect-error -- a contradiction at the fifth level
  gap: {
    rest: "0px",
    [w[0]]: { [w[1]]: { [w[2]]: { [forced]: { [Cond.not(forced)]: "1rem" } } } },
  },
});

Look.make({
  // @ts-expect-error -- an ambiguous pair at the sixth level
  gap: {
    rest: "0px",
    [w[0]]: {
      [w[1]]: { [w[2]]: { [w[3]]: { [Cond.rtl]: { [Cond.active]: "2rem", [focused]: "3rem" } } } },
    },
  },
});

export const six = Look.make({
  gap: {
    rest: "0px",
    [w[0]]: { [w[1]]: { [w[2]]: { [w[3]]: { [Cond.rtl]: { [Cond.active]: "2rem" } } } } },
  },
});

Look.make({
  // @ts-expect-error -- seven levels
  gap: {
    rest: "0px",
    [w[0]]: {
      [w[1]]: { [w[2]]: { [w[3]]: { [Cond.rtl]: { [Cond.active]: { [focused]: "3rem" } } } } },
    },
  },
});

// 5. A value is one literal.
const c1: "#000" | "#fff" = flag ? "#000" : "#fff";

// @ts-expect-error -- a union
Look.make({ color: c1 });

// @ts-expect-error -- a union in a branch
Look.make({ color: { rest: "transparent", [hover]: c1 } });

// @ts-expect-error -- a value or branches
Look.make({ color: { rest: "#000", [hover]: flag ? "#111" : { rest: "#222", [forced]: "#333" } } });

// @ts-expect-error -- number
Look.make({ opacity: n });

// @ts-expect-error -- a pattern
// SAFETY: the test is of a value whose type is a pattern, which a cast makes.
Look.make({ inlineSize: `${-10}px` as `${number}px` });

// @ts-expect-error -- a number JavaScript prints otherwise
Look.make({ inlineSize: "1.rem" });

// @ts-expect-error -- the same
Look.make({ blockSize: "1e3px" });

// @ts-expect-error -- a width below 0
Cond.minWidth("-50px");

// @ts-expect-error -- a width that is no literal
Cond.minWidth(`${n}px`);

// @ts-expect-error -- a width JavaScript prints otherwise
Cond.minWidth("48.rem");

interface Maybe {
  readonly boxShadow?: typeof shadow.edge;
}

const optional: Maybe = {};

// @ts-expect-error -- an optional key
Look.make(optional);

// @ts-expect-error -- a group's name widened
Token.vars(s, { x: "#000" });

// @ts-expect-error -- a group's tokens widened
Token.vars("g", { [s]: "#000" });

// @ts-expect-error -- a dynamic property's name widened
Token.dynamic(s, { unit: "%", initial: 0 });

// @ts-expect-error -- a part's states widened
Part.facts({ states: { [s]: true } });

const anyGroup: Token.Group.Any = palette;

// @ts-expect-error -- a group widened to Token.Group.Any would allow every group
Part.make("part", Part.noFacts, { allow: ["color"], tokens: [anyGroup] });

Recipe.make(free, {
  base: Look.empty,
  variants: { fill: fills },
  // SAFETY: the test is of a case whose type is two, which a cast makes.
  // @ts-expect-error -- a compound selects one case
  compound: { c: { when: { fill: "solid" as "solid" | "soft" }, look: Look.make({ opacity: 1 }) } },
});

// 6. A condition typed by hand is one Cond makes.
export const typed = Look.make({
  color: { rest: "#000", ":hover": { rest: "#111", "[data-open]": "#222" } },
});

// @ts-expect-error -- a pseudo-class that is none
Look.make({ color: { rest: "#000", ":hovre": "#111" } });

// @ts-expect-error -- raw media
Look.make({ color: { rest: "#000", "@media (max-width: 1px)": "#222" } });

// @ts-expect-error -- an aria value its name does not take
Look.make({ color: { rest: "#000", "[aria-busy=banana]": "#333" } });

// @ts-expect-error -- an attribute selector
Look.make({ color: { rest: "#000", "[class*=o]": "#444" } });

// @ts-expect-error -- a relation that is none
Look.make({ color: { rest: "#000", "~bogus(x)": "#555" } });

// @ts-expect-error -- a negation twice
Look.make({ color: { rest: "#000", "!!:hover": "#555" } });

// @ts-expect-error -- in a conjunction
Look.make({ color: { rest: "#000", ":hover&:hovre": "#555" } });

// @ts-expect-error -- in Cond.and
Cond.and(":hovre", Cond.hover);

// @ts-expect-error -- in Cond.not
Cond.not("@nonsense");

// 2.2 Recipe.Drawn: a prop given as undefined is a prop left out.
holds<
  Equal<
    Recipe.Drawn<typeof button, { variant: undefined; active: undefined }>,
    Recipe.Drawn<typeof button, {}>
  >
>();

// A prop given as one of several cases is one of several rows: `Recipe.Drawn` reads one case a
// prop, and said `{ active: boolean }` draws what `active: false` does.
type Refused<Prop extends string> = {
  readonly "strict-css": `"${Prop}" is one of several cases: Recipe.Drawn reads one case a prop`;
};

holds<Equal<Recipe.Drawn<typeof button, { active: boolean }>, Refused<"active">>>();

holds<Equal<Recipe.Drawn<typeof button, { active: true | undefined }>, Refused<"active">>>();

holds<Equal<Recipe.Drawn<typeof button, { variant: "solid" | "ghost" }>, Refused<"variant">>>();

holds<Equal<Recipe.Drawn<typeof button, { size: "sm" | undefined }>, Refused<"size">>>();

// What the props of a recipe are typed as is every case of every variant.
holds<
  Recipe.Drawn<typeof button, Recipe.Props<typeof button>> extends {
    readonly "strict-css": string;
  }
    ? true
    : false
>();
