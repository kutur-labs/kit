// Lists a browser reads side by side, as the types hold them: what is taken. The refusals and
// their sentences are in test/messages/errs.ts.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tint = Motion.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

// A list knows how many it holds, and so do the properties of a transition.
const two = Css.list("1s", "2s");

const named = Css.props("color", "scale", "opacity");

holds<Equal<(typeof two)["~Count"], 2>>();

holds<Equal<(typeof named)["~Count"], 3>>();

// A look's animations are one list: each keyframes with how it runs, by condition as a whole.
export const animated = Motion.animations({
  rest: [
    Motion.animate(fade, { duration: "1s", easing: "ease-out" }),
    Motion.animate(tint, { duration: "2s", delay: "100ms", iterations: "infinite" }),
  ],
  [Cond.active]: [
    Motion.animate(fade, { duration: "1s" }),
    Motion.animate("none", { duration: "0s" }),
  ],
});

export const one = Motion.animations(Motion.animate(fade, { duration: "1s" }));

// One animation takes a value by condition of each option.
export const eased = Motion.animations(
  Motion.animate(fade, {
    duration: { rest: "100ms", "@reduced-motion": "0s" },
    easing: "ease-out",
  }),
);

// The key that leads a set may be another look's: the lists here agree with each other.
export const layered = Surface.decor({
  size: Css.list("cover", Css.xy("10px", "20px")),
  repeat: Css.list("no-repeat", "repeat-x"),
});

export const masked = Look.merge(
  Surface.mask({
    because: "a probe of lists of a mask",
    image: Css.list(Css.url("/a.svg"), Css.url("/b.svg")),
    size: Css.list("cover", "contain"),
  }),
  Look.make({ "::before": Surface.decor({ image: Css.url("/a.png"), size: "cover" }) }),
);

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
const faded = Part.make("faded", Part.facts({ writes: ["opacity"] }), {});

Recipe.make(faded, {
  // @ts-expect-error -- keyframes in a list animate a longhand the part writes inline
  base: Motion.animations(
    Motion.animate(fade, { duration: "1s" }),
    Motion.animate(tint, { duration: "1s" }),
  ),
});

Recipe.make(faded, {
  base: Motion.animations({ [Cond.active]: [Motion.animate(tint, { duration: "1s" })] }),
});
