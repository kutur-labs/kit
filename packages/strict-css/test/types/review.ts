// What the types take and say exactly, for the programs a review of the package attacked: each
// refusal beside them is in test/messages/errs.ts, with its sentence.
import type * as Html from "effect/ui/html/Html";

import { pipe } from "effect/Function";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

declare const h: Html.H<never>;

const red = Look.make({ color: "#f00" });

// `Cond.and` is dual: the condition piped is the first of the conjunction.
const calm = pipe(Cond.hover, Cond.and(Cond.hoverable));

holds<Equal<typeof calm, ":hover&@hover">>();

holds<Equal<typeof calm, ReturnType<typeof direct>>>();

const direct = () => Cond.and(Cond.hover, Cond.hoverable);

// @ts-expect-error -- the piped form refuses a conjunction that never holds too
pipe(Cond.hover, Cond.and(Cond.not(Cond.hover)));

// A condition's type is its text, also through a generic function: the constants are annotated,
// so the literal is not widened to string where it is inferred.
const same = <T>(value: T): T => value;

holds<Equal<ReturnType<typeof kept>, ":hover">>();

const kept = () => same(Cond.hover);

// A sealed SVG element keeps the methods of effect/ui's SVG builder, and its attribute names.
export const icon = Style.on(h, "svg", red)
  .attr("viewBox", "0 0 16 16")
  .attrs({ fill: "none", "aria-hidden": "true" })
  .children(Style.on(h, "path", red).attr("d", "M0 0"));

// @ts-expect-error -- an attribute the tag does not have is still refused
Style.on(h, "path", red).attr("href", "x");

// @ts-expect-error -- the seal is typed for SVG: one recipe an element
Style.on(Style.on(h, "svg", red), red, {});

// A contract made with `allow` takes a group as its longhands, and a pseudo-element.
const narrow = Part.make("narrow", Part.noFacts, {
  allow: ["color", "paddingInline"],
  pseudos: ["::before"],
});

export const fits = Part.override(
  narrow,
  Look.make({ paddingInlineStart: "1px", "::before": { color: "#000" } }),
);

// @ts-expect-error -- a key outside the list
Part.override(narrow, Look.make({ opacity: 1 }));

// The guards narrow what a style module holds.
declare const something: unknown;

if (Look.isLook(something)) holds<Equal<typeof something, Look.Any>>();

if (Recipe.isRecipe(something)) holds<Equal<typeof something, Recipe.Any>>();

if (Part.isPart(something)) holds<Equal<typeof something, Part.Any>>();

// A look widened to `Look.Free` reads no fact, so a view may hold a list of them and draw each.
const frees: ReadonlyArray<Look.Free> = [red];

export const drawnFrees = frees.map((look) => Style.on(h, "div", look));

// A share and a curve written in place are held to their ranges. A computed number is checked
// by `Css.number`, whose ends the constructor holds to its range; one widened to `number` and
// not checked is refused.
declare const share: number;

const checkedShare = Css.number(share, { min: 0, max: 100 });

const checkedUnit = Css.number(share, { min: 0, max: 1 });

export const mixes = [
  Css.mix("#000", 0, "#fff"),
  Css.mix("#000", 8, "#fff"),
  Css.mix("#000", 99.5, "#fff"),
  Css.mix("#000", 100, "#fff"),
  Css.mix("#000", checkedShare, "#fff"),
  Css.mix("#000", checkedUnit, "#fff"),
  Css.cubicBezier(0, 0, 1, 1),
  Css.cubicBezier(0.2, -2, 0.75, 3),
  Css.cubicBezier(checkedUnit, 0, checkedUnit, 1),
];

// @ts-expect-error -- a computed share no check has read
Css.mix("#000", share, "#fff");

// @ts-expect-error -- a share checked to ends past the range of a share
Css.mix("#000", Css.number(share, { min: 0, max: 200 }), "#fff");

// @ts-expect-error -- a curve's x checked to ends past 0 to 1
Css.cubicBezier(checkedShare, 0, 1, 1);

// @ts-expect-error -- a count of steps is whole: a check that asks for no whole number proves none
Css.steps(Css.number(share, { min: 1 }));

export const counted = Css.steps(Css.number(share, { min: 1, whole: true }));

// A list shared by several contracts is declared `as const`: its members are then what it holds.
const sharedDeny = ["boxShadow", "display"] as const;

const shared = Part.make("shared", Part.noFacts, { deny: sharedDeny });

// @ts-expect-error -- a key of the shared list is denied
Part.override(shared, Look.make({ display: "none" }));

export const allowed = Part.override(shared, Look.make({ opacity: 1 }));

// --- The outside review, round 3 ---------------------------------------------------------------

const spun = Part.facts({ vars: { angle: "angle" } });

// A gradient's angle is read as its stops are: one that reads a fact of a part is a look of that
// part's alone. The angle's reads were dropped, and the look was drawn by any part.
const swept = Surface.decor({ image: Css.linearGradient(spun.vars.angle, "#ff0000", "#0000ff") });

const bare = Part.make("bare", Part.noFacts, {});

// @ts-expect-error -- the look reads a fact the part does not have
Part.override(bare, swept);

// @ts-expect-error -- the same, as a recipe's base
Recipe.make(bare, { base: swept });

export const sweptByItsPart = Recipe.make(Part.make("sweptByItsPart", spun, {}), { base: swept });

// A side and a written angle read nothing; the gradient carries its colors (`Css.TintRead`).
holds<Equal<typeof toRight, Css.Value<"image", Css.TintRead>>>();

const toRight = Css.linearGradient("right", "#ff0000", "#0000ff");

export const turned = Surface.decor({ image: Css.linearGradient("45deg", "#ff0000", "#0000ff") });

// @ts-expect-error -- @starting-style has no negation
Cond.not(Cond.starting);

export const unhovered = Cond.not(Cond.hover);

const colored = Part.make("colored", Part.noFacts, { allow: ["color"] });

// @ts-expect-error -- an override that sets no key narrows nothing
Part.narrow(colored, Part.override(colored, Look.empty));

export const narrowed = Part.narrow(colored, Part.override(colored, Look.make({ color: "#f00" })));

// Each length of a shadow is its own: a zero beside a length, and a length a token gives.
export const lifted = Css.shadow({ x: 0, y: "4px", blur: "8px", spread: 0, color: "#000000" });

holds<Equal<typeof lifted, Css.Value<"shadow", never>>>();

// @ts-expect-error -- a color is no length
Css.shadow({ x: "#000000", color: "#000000" });

// @ts-expect-error -- a shadow has a color
Css.shadow({ x: 0, y: "4px" });

// One function for any number of looks, two or more.
const three = Look.merge(red, Look.make({ display: "grid" }), Look.make({ opacity: 1 }));

holds<
  Equal<
    typeof three,
    Look.Look<{ readonly color: "#f00"; readonly display: "grid"; readonly opacity: 1 }>
  >
>();

// @ts-expect-error -- one look: Look.merge has no piped form
Look.merge(red);

// @ts-expect-error -- the third look sets a key the first sets
Look.merge(red, Look.make({ display: "grid" }), Look.make({ color: "#000" }));

// Round c2: a third term of a sum, which the run refuses too.
// @ts-expect-error -- a sum takes two terms
Css.plus("1rem", "4vw", "1px");

// Round c2: a number Css.number checked was refused by the types in every key, and taken by the
// run and the build, where it is a number. The types take it where its ends prove the key's range.
export const checkedInKeys = [
  Look.make({ opacity: Css.number(share, { min: 0, max: 1 }) }),
  Look.make({ flexGrow: Css.number(share, { min: 0 }) }),
  Look.make({ scale: { rest: 1, [Cond.hover]: Css.number(share, { min: 0.5, max: 2 }) } }),
];

// @ts-expect-error -- checked to ends below the key's least
Look.make({ flexGrow: Css.number(share, { min: -1 }) });

// @ts-expect-error -- a scale under the pointer that may shrink below 0.5
Look.make({ scale: { rest: 1, [Cond.hover]: Css.number(share, { min: 0, max: 2 }) } });
