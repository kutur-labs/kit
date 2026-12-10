// Lists a browser reads side by side, as the types hold them: what is taken. The refusals and
// their sentences are in test/messages/errs.ts.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tint = Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

// A list knows how many it holds, and so do the properties of a transition.
const two = Css.list("1s", "2s");

const named = Css.props("color", "scale", "opacity");

holds<Equal<(typeof two)["~Count"], 2>>();

holds<Equal<(typeof named)["~Count"], 3>>();

// Lists of one count, one value for every animation, and a set with no list at all.
export const animated = Look.make({
  animationName: { rest: Css.list(fade, tint), [Cond.active]: Css.list(fade, "none") },
  animationDuration: two,
  animationDelay: Css.list("0s", "-100ms"),
  animationTimingFunction: "ease-out",
  animationIterationCount: Css.list(1, "infinite"),
});

export const one = Look.make({ animationName: fade, animationDuration: "1s" });

// A list in one state and one value in another: the one value is every property's.
export const eased = Look.make({
  animationName: Css.list(fade, tint, fade),
  animationDuration: { rest: Css.list("0s", "0s", "100ms"), "@reduced-motion": "0s" },
  animationTimingFunction: "ease-out",
});

// The key that leads a set may be another look's: the lists here agree with each other.
export const layered = Surface.decor({
  size: Css.list("cover", Css.xy("10px", "20px")),
  repeat: Css.list("no-repeat", "repeat-x"),
});

export const masked = Look.make({
  maskImage: Css.list(Css.url("/a.svg"), Css.url("/b.svg")),
  maskSize: Css.list("cover", "contain"),
  "::before": Surface.decor({ image: Css.url("/a.png"), size: "cover" }),
});

// Lists that are no set: a filter's reference beside a function, fallbacks, a cursor's images.
export const grain = Surface.decor({
  filter: Css.list(Css.url("#grain"), Css.filter({ blur: "2px" })),
});

export const others = Look.make({
  positionTryFallbacks: Css.list("flip-block", "flip-inline"),
  cursor: Css.cursor([Css.url("/hand.svg"), [Css.url("/hand.png"), 4, 8]], "pointer"),
});

// A part that writes a longhand inline refuses a look whose keyframes animate it, in a list as
// alone.
const faded = Part.make(Part.facts({ writes: ["opacity"] }), {});

Recipe.make(faded, {
  // @ts-expect-error -- keyframes in a list animate a longhand the part writes inline
  base: Look.make({ animationName: Css.list(fade, tint) }),
});

Recipe.make(faded, {
  base: Look.make({ animationName: { [Cond.active]: Css.list(tint, tint) } }),
});
