// What the types take and say exactly, for the programs a review of the package attacked: each
// refusal beside them is in test/messages/errs.ts, with its sentence.
import type * as Html from "effect/ui/html/Html";

import { pipe } from "effect/Function";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Style from "../../src/Style.ts";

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
export const icon = h.svg
  .pipe(Style.on(red))
  .attr("viewBox", "0 0 16 16")
  .attrs({ fill: "none", "aria-hidden": "true" })
  .children(h.path.pipe(Style.on(red)).attr("d", "M0 0"));

// @ts-expect-error -- an attribute the tag does not have is still refused
h.path.pipe(Style.on(red)).attr("href", "x");

// @ts-expect-error -- the seal is typed for SVG: one recipe an element
Style.on(h.svg.pipe(Style.on(red)), red, {});

// A contract made with `allow` takes a group as its longhands, and a pseudo-element.
const narrow = Part.make(Part.noFacts, {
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

export const drawnFrees = frees.map((look) => h.div.pipe(Style.on(look)));

// A share and a curve written in place are held to their ranges; a computed number is `number`,
// which the constructor holds when the style module runs.
declare const share: number;

export const mixes = [
  Css.mix("#000", 0, "#fff"),
  Css.mix("#000", 8, "#fff"),
  Css.mix("#000", 99.5, "#fff"),
  Css.mix("#000", 100, "#fff"),
  Css.mix("#000", share, "#fff"),
  Css.cubicBezier(0, 0, 1, 1),
  Css.cubicBezier(0.2, -2, 0.75, 3),
  Css.cubicBezier(share, 0, share, 1),
];

// A list shared by several contracts is declared `as const`: its members are then what it holds.
const sharedDeny = ["boxShadow", "display"] as const;

const shared = Part.make(Part.noFacts, { deny: sharedDeny });

// @ts-expect-error -- a key of the shared list is denied
Part.override(shared, Look.make({ display: "none" }));

export const allowed = Part.override(shared, Look.make({ opacity: 1 }));
