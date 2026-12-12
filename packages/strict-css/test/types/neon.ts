// What the types refuse of the programs the neon review found taken (scratchpad/review/neon), each
// under a `@ts-expect-error` beside the program that answers it, which must compile. The
// sentences are held in test/messages/errs.ts.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Surface from "../../src/Surface.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";

declare const h: Html.H<never>;

const ground = Surface.ground("neonTypes", { fill: "#ffffff", ink: "#171717" });

const own = Surface.own({ label: "neonTypesOwn", fill: "#ffffff", ink: "#171717" });

// --- C4: a decor holds no text ------------------------------------------------------------------

// @ts-expect-error -- #dddddd text on a decor of #eeeeee drew 1.17:1
Look.merge(Surface.decor({ fill: "#eeeeee" }), Look.make({ color: "#dddddd" }));

Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  // @ts-expect-error -- a placeholder is text too
  Look.make({ "::placeholder": { color: "#595959" } }),
);

Look.merge(Surface.decor({ fill: "#eeeeee" }), Look.make({ display: "block" }));

// Round gemini1 D1 and D3: the same pair drawn by ::first-line and by ::before.
Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  // @ts-expect-error -- a pseudo-element's text color is text on the decor
  Look.make({ "::first-line": Look.make({ color: "#dddddd" }) }),
);

Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  // @ts-expect-error -- generated text in the color around the decor
  Look.make({ "::before": { content: Css.content([Css.str("Sale")], { alt: "Sale" }) } }),
);

Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  // @ts-expect-error -- a pseudo-element's fill on a decor's row, whose colors the build reads none of
  Look.make({
    "::after": Look.merge(
      Surface.own({ label: "neonTypesBadge", fill: "#0058c4", ink: "#ffffff" }),
      Look.make({ content: Css.content([Css.str("New")], { alt: "New" }) }),
    ),
  }),
);

Look.merge(
  Surface.decor({ fill: "#eeeeee" }),
  Look.make({ "::after": { content: Css.str(""), display: "block" } }),
);

Look.merge(
  Surface.own({ label: "neonTypesClear", fill: "transparent", ink: "#171717" }),
  Look.make({ display: "block" }),
);

// --- C9: a text color the check reads, and a mask stated ---------------------------------------

// @ts-expect-error -- initial drew black text on a dark region at 1.11:1
Look.make({ color: "initial" });

// @ts-expect-error -- revert draws the engine's color for the element
Surface.own({ label: "neonTypesRevert", fill: "transparent", ink: "revert" });

Look.make({ color: "inherit" });

// Round gemini1: an ink of the color around a fill the surface paints is no color the build reads
// over it (SC113); over a fill that paints nothing it is the color where the surface lies.
// @ts-expect-error -- inherit over a fill of white
Surface.own({ label: "neonTypesInherit", fill: "#ffffff", ink: "inherit" });

Surface.own({ label: "neonTypesInput", fill: "transparent", ink: "inherit" });

Look.make({ WebkitTextFillColor: "unset" });

// @ts-expect-error -- a gradient mask of alpha 0.1 drew #111111 text at 1.24:1
Look.make({ maskImage: Css.linearGradient("bottom", "#000000", "transparent") });

Surface.mask({
  because: "it fades the items scrolled past the list's edges, which scroll into view whole",
  image: Css.linearGradient("bottom", "#000000", "transparent"),
});

Surface.mask({
  // @ts-expect-error -- a statement says why
  because: "",
  image: Css.linearGradient("bottom", "#000000", "transparent"),
});

// @ts-expect-error -- no field of a mask
Surface.mask({ because: "a probe of a field", fill: "#000000" });

// @ts-expect-error -- round gemini1: a mask of no field, which the run refused and the types took
Surface.mask({ because: "a probe of a mask that cuts nothing" });

// A frame changes no mask: a mask that changes is Surface.scrollFade's (test/types/scroll-fade.ts).
Motion.keyframes(
  {
    // @ts-expect-error -- a mask that changes at a moment the build does not know
    from: { maskImage: Css.linearGradient("bottom", "#000000", "transparent") },
    // @ts-expect-error -- and at its other stop
    to: { maskImage: Css.linearGradient("bottom", "#000000", "#000000") },
  },
  { reduced: "none" },
);

// --- M3: a visited link's color takes the alpha of the one that is not visited ----------------

// @ts-expect-error -- rgb(0 0 0 / 0.58) beside #005fcc drew 2.66:1 in Firefox
Look.make({ color: { rest: Css.rgb(0, 0, 0, 0.58), [Cond.visited]: "#005fcc" } });

Look.make({ color: { rest: "#171717", [Cond.visited]: "#551a8b" } });

Look.make({ color: { rest: Css.rgb(0, 0, 0, 0.58), [Cond.hover]: "#005fcc" } });

// --- C8: display: contents on an element that takes focus --------------------------------------

Style.on(
  h,
  // @ts-expect-error -- a button of no box took focus and showed no ring in three engines
  "button",
  Look.merge(Surface.clear, Look.make({ display: "contents", color: "#171717" })),
);

Style.on(h, "div", Look.make({ display: "contents" }));

Style.on(h, "button", Look.merge(Surface.clear, Look.make({ display: "block", color: "#171717" })));

// --- M9: Contrast.inactive at rest, a region of a ground, a call's argument --------------------

const faint = Look.make({ color: "#eeeeee", contrast: Contrast.inactive });

// @ts-expect-error -- at rest it exempts an element that is never disabled
Style.on(h, "div", faint);

// @ts-expect-error -- a recipe's base is drawn at rest
Recipe.make(Part.make("part", Part.noFacts), { base: faint });

Recipe.make(Part.make("part", Part.noFacts), {
  base: Look.make({ color: "#171717" }),
  variants: { off: Recipe.flag(faint) },
});

Style.on(
  h,
  "div",
  Look.make({
    color: { rest: "#171717", [Cond.disabled]: "#eeeeee" },
    contrast: { [Cond.disabled]: Contrast.inactive },
  }),
);

// @ts-expect-error -- a region is made of a ground
Surface.make(own, { label: "neonTypesRegion", fill: "#ffffff", ink: "#171717" });

Surface.make(ground, { label: "neonTypesRegion2", fill: "#ffffff", ink: "#171717" });

const sized = CustomFunction.make({ size: "length" }, "length", (given) => given.size);

// @ts-expect-error -- a color for a length
CustomFunction.call(sized, { size: "#ffffff" });

// @ts-expect-error -- a parameter of no default left out
CustomFunction.call(sized, {});

CustomFunction.call(sized, { size: "2px" });

// --- C11: a part of a view transition plays once ------------------------------------------------

const flash = Motion.keyframes({ from: { opacity: 0 }, "50%": { opacity: 1 }, to: { opacity: 0 } });

ViewTransition.make("neonTypesTwenty", {
  // @ts-expect-error -- 0 to 1 to 0 in 100ms, 20 times, was emitted
  new: { animationName: flash, animationDuration: "100ms", animationIterationCount: 20 },
});

ViewTransition.make("neonTypesOnce", {
  new: { animationName: flash, animationDuration: "100ms", animationIterationCount: 1 },
});

// --- M2: an edge under forced colors is seen in every palette ----------------------------------

// @ts-expect-error -- Firefox draws Highlight at 2.94:1 on Canvas
Forced.edge({ color: "Highlight", inside: false });

Forced.edge({ color: "ButtonBorder", inside: true });

// --- C10, C11: what an animation runs is one constructor's, every stop known --------------------

// @ts-expect-error -- a filter of contrast 0.01 in a frame drew text at 1.23:1
Motion.keyframes({ from: { filter: Css.filter({ contrast: 0.01 }) }, to: { opacity: 1 } });

// @ts-expect-error -- a count the build cannot evaluate was counted as one run
Motion.animate(flash, { duration: "100ms", iterations: Css.plus(20, 20) });

Motion.animate(flash, { duration: "1s", iterations: 2 });

// --- C2: a region's element draws its text in the region's pair ---------------------------------

const region = Surface.make(ground, { label: "neonTypesBand", fill: "#ffffff", ink: "#171717" });

// @ts-expect-error -- a white fill of text on a region of white drew 1.00:1
Look.merge(region, Look.make({ WebkitTextFillColor: "#ffffff" }));

// @ts-expect-error -- an opacity of 0.1 on a region drew its text at 1.26:1
Look.merge(region, Look.make({ opacity: 0.1 }));

Look.merge(region, Look.make({ opacity: 1, display: "block" }));

// @ts-expect-error -- faded where it is not disabled
Look.merge(region, Look.make({ opacity: { rest: 1, [Cond.checked]: 0.5 } }));

Look.merge(
  region,
  // @ts-expect-error -- a reveal that hides it at 0.3 shows its text faded
  Reveal.onHover(Look.make({ opacity: 0.3 }), { focus: Cond.focusWithin, touch: "shown" }),
);

// Round gemini1 R1 to R5: each draws the region's pair or nothing, and was refused.
Look.merge(
  region,
  Reveal.onHover(Look.make({ opacity: 0 }), { focus: Cond.focusWithin, touch: "shown" }),
);

Look.merge(
  region,
  Look.make({ filter: Css.filter({ dropShadow: { y: "2px", blur: "4px", color: "#00000033" } }) }),
);

Look.merge(
  region,
  Look.make({ backdropFilter: Css.filter({ blur: "8px" }), mixBlendMode: "normal" }),
);

Look.merge(region, Look.make({ opacity: { rest: 1, [Cond.disabled]: 0.5 } }));

Look.merge(
  region,
  Look.make({
    opacity: { rest: 1, [Cond.checked]: 0.5 },
    contrast: { rest: Contrast.text, [Cond.checked]: Contrast.inactive },
  }),
);

// --- A decor and text in two looks of a recipe ---------------------------------------------------

// The types read the base under each case, and two variants' cases together, as Look.merge reads
// two looks: the build alone refused these before.

const decorPart = Part.make("decorPart", Part.noFacts);

const sale = Css.content([Css.str("Sale")], { alt: "Sale" });

Recipe.make(decorPart, {
  base: Surface.decor({ fill: "#eeeeee" }),
  variants: {
    // @ts-expect-error -- generated text over the base's decor
    tone: { badge: Look.make({ "::after": { content: sale } }), plain: Look.empty },
  },
});

Recipe.make(decorPart, {
  base: Look.make({ color: "#dddddd" }),
  variants: {
    // @ts-expect-error -- a decor under the base's text
    tone: { shade: Surface.decor({ fill: "#eeeeee" }), plain: Look.empty },
  },
});

Recipe.make(decorPart, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- a decor in one variant and text in another meet in one combination
    tone: { shade: Surface.decor({ fill: "#eeeeee" }), plain: Look.empty },
    // @ts-expect-error -- and the other variant is told too
    marked: Recipe.flag(Look.make({ "::first-line": Look.make({ color: "#dddddd" }) })),
  },
});

// Round leftovers1: the cases of an optional variant, and of one with a default, are read too.
Recipe.make(decorPart, {
  base: Surface.decor({ fill: "#eeeeee" }),
  variants: {
    // @ts-expect-error -- generated text over the base's decor, in an optional variant
    tone: Recipe.optional({ badge: Look.make({ "::after": { content: sale } }) }),
  },
});

Recipe.make(decorPart, {
  base: Surface.decor({ fill: "#eeeeee" }),
  variants: {
    // @ts-expect-error -- text over the base's decor, in a variant with a default
    tone: Recipe.withDefault(
      { badge: Look.make({ color: "#111111" }), plain: Look.empty },
      "plain",
    ),
  },
});

// A decor and text in two cases of one variant never meet.
Recipe.make(decorPart, {
  base: Look.empty,
  variants: {
    kind: { separator: Surface.decor({ fill: "#eeeeee" }), label: Look.make({ color: "#111111" }) },
  },
});

// A case that draws no glyph over a decor.
Recipe.make(decorPart, {
  base: Surface.decor({ fill: "#eeeeee" }),
  variants: {
    size: {
      sm: Look.make({ "::after": { content: Css.str(""), display: "block" } }),
      lg: Look.make({ blockSize: "2rem" }),
    },
  },
});
