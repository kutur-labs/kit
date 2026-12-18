// How an element shows its keyboard's focus (WCAG 2.2 2.4.7, 1.4.11), as the types hold it: an
// outline is written by a `Focus` constructor or `Forced.edge` alone (F1), a ring's color is one
// the build knows and is opaque (F2), and an element that delegates its ring names the container
// that draws it (F5). Each refused program is under a `@ts-expect-error`, beside the one that
// answers it, which must compile.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Focus from "../../src/Focus.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";

declare const h: Html.H<never>;

const focusColor = Token.vars("focusTypes", { ring: "#0068d6" });

const fill = Surface.own({
  label: "focusTypes1",
  fill: "transparent",
  ink: "#171717",
  placeholder: "#595959",
});

// --- F1: the outline is the constructors' ------------------------------------------------------
//
// Each program below was taken before and drew no focus, or drew one the check did not read: the
// verification rounds' false acceptances (SPEC "False acceptances", rows closed by F1). A look
// now writes no outline at all.

// @ts-expect-error -- a1 P25: outlineStyle none with no ring
Look.make({ outlineStyle: "none" });

// @ts-expect-error -- b1 rule 2: any ":focus" condition counted, a ring under print alone
Look.make({ outlineStyle: { rest: "none", [Cond.and(Cond.print, Cond.focusVisible)]: "solid" } });

// b2 rule 2: a focus shown only under forced colors
Look.make({
  // @ts-expect-error -- the outline is the constructors'
  outlineStyle: { rest: "none", [Cond.and(Cond.forcedColors, Cond.focusVisible)]: "solid" },
});

// @ts-expect-error -- b2: a transparent outline that is not the keyword
Look.make({ outlineColor: { rest: "#0000", [Cond.focusVisible]: Css.alpha("#0068d6", 0) } });

// b3: the style at rest and only the color changing under focus
Look.make({
  // @ts-expect-error -- the outline is the constructors'
  outlineStyle: "solid",
  // @ts-expect-error -- its color too
  outlineColor: { rest: "#ffffff", [Cond.focusVisible]: "#fffffe" },
});

// @ts-expect-error -- b3 minor: #ffffff outlineColor at rest, the browser's ring in white
Look.make({ outlineColor: "#ffffff" });

// @ts-expect-error -- b1 minor: an outline of no width
Look.make({ outlineWidth: 0 });

// @ts-expect-error -- b2: a focus branch of an offset alone, which draws nothing
Look.make({ outlineOffset: { rest: "0px", [Cond.focusVisible]: "4px" } });

// @ts-expect-error -- the shorthand is refused as it was
Look.make({ outline: "2px solid #0068d6" });

// @ts-expect-error -- in a pseudo-element's fields too
Look.make({ "::before": { content: Css.str(""), outlineStyle: "solid" } });

// The constructors write it, and a look merges them as any look.
const ring = Focus.ring({ color: focusColor.ring, width: "2px", gap: "2px" });

const inside = Focus.inside({ color: focusColor.ring, width: "2px" });

const within = Focus.within({
  color: focusColor.ring,
  width: "2px",
  gap: "2px",
  when: "focus-within",
});

const halo = Focus.ring({ color: "#0b0b0b", halo: "#ffffff", width: "2px", gap: "2px" });

Look.merge(ring, Look.make({ color: "#171717" }));

// The edge under forced colors is an option of a ring: two looks would set one key.
Focus.ring({
  color: focusColor.ring,
  width: "2px",
  gap: "2px",
  edge: Forced.edge({ color: "ButtonBorder", inside: true }),
});

Forced.edge({ color: "CanvasText", inside: false });

// @ts-expect-error -- the edge and the ring are one outline: Look.merge refuses the shared keys
Look.merge(Forced.edge({ color: "ButtonBorder", inside: true }), ring);

// A case replaces the ring with one inside the box: the two set the same keys.
Look.replace(ring, inside);

// @ts-expect-error -- an edge's color is a system color of the user's palette
Forced.edge({ color: "#000000", inside: true });

// Round c2: the run refused "01px", and every other key "1.0px".
// @ts-expect-error -- a width as JavaScript prints no number
Focus.ring({ color: "#0068d6", width: "1.0px", gap: "2px" });

// @ts-expect-error -- a ring's width is 1px or more
Focus.ring({ color: focusColor.ring, width: "0px", gap: "2px" });

// Round c1: the types took these and the run refused them; both hold one rule, 1px or more in
// decimals.
// @ts-expect-error -- half a pixel
Focus.ring({ color: focusColor.ring, width: "0.5px", gap: "2px" });

// @ts-expect-error -- and with no leading 0
Focus.ring({ color: focusColor.ring, width: ".5px", gap: "2px" });

// @ts-expect-error -- an exponent, which the run does not read
Focus.ring({ color: focusColor.ring, width: "1e1px", gap: "2px" });

// @ts-expect-error -- and in a gap
Focus.ring({ color: focusColor.ring, width: "2px", gap: "1e1px" });

Focus.ring({ color: focusColor.ring, width: "1.5px", gap: "0px" });

const clearSpace = Css.inSpace("srgb", [0, 0, 0], 0);

const clearRelative = Css.from("#000000", "oklab", { alpha: () => 0 });

// @ts-expect-error -- zero alpha hides the outline in any color space
Focus.ring({ color: clearSpace, width: "2px", gap: "2px" });

// @ts-expect-error -- changing the alpha of a relative color can hide the ring too
Focus.ring({ color: clearRelative, width: "2px", gap: "2px" });

Focus.ring({ color: Css.inSpace("srgb", [0, 0, 0]), width: "2px", gap: "2px" });

Focus.ring({ color: Css.from("#000000", "oklab", { alpha: () => 1 }), width: "2px", gap: "2px" });

// F2: a ring's color is one the build knows: a part's fact or a view's value is not.
const tinted = Part.facts({ vars: { tint: "color" } });

// @ts-expect-error -- a color a part writes
Focus.ring({ color: tinted.vars.tint, width: "2px", gap: "2px" });

// @ts-expect-error -- and inside the box
Focus.inside({ color: tinted.vars.tint, width: "2px" });

// @ts-expect-error -- a gap is 0px or more
Focus.ring({ color: focusColor.ring, width: "2px", gap: "-2px" });

// @ts-expect-error -- a width is in pixels, which the build reads exactly
Focus.inside({ color: focusColor.ring, width: "0.125rem" });

// @ts-expect-error -- when is a focus inside the container
Focus.within({ color: focusColor.ring, width: "2px", gap: "2px", when: "hover" });

// --- F2: a ring's color is known and opaque ----------------------------------------------------

// @ts-expect-error -- b3: a ring of currentColor
Focus.ring({ color: "currentColor", width: "2px", gap: "2px" });

// @ts-expect-error -- b3: a clear ring
Focus.ring({ color: "transparent", width: "2px", gap: "2px" });

// @ts-expect-error -- a hex color of an alpha below 1
Focus.ring({ color: "#0068d680", width: "2px", gap: "2px" });

// @ts-expect-error -- and of four digits
Focus.inside({ color: "#06d8", width: "2px" });

// @ts-expect-error -- a color made with an alpha below 1
Focus.ring({ color: Css.alpha("#0068d6", 0.5), width: "2px", gap: "2px" });

// @ts-expect-error -- a system color: forced colors draw their own ring
Focus.ring({ color: Css.system("Highlight"), width: "2px", gap: "2px" });

// @ts-expect-error -- a wide keyword is another element's
Focus.within({ color: "inherit", width: "2px", gap: "2px", when: "focus-visible" });

// @ts-expect-error -- a halo of a clear color
Focus.ring({ color: "#0b0b0b", halo: "transparent", width: "2px", gap: "2px" });

// @ts-expect-error -- a color is a color
Focus.ring({ color: "2px", width: "2px", gap: "2px" });

Focus.ring({ color: Css.lightDark("#0068d6", "#52a8ff"), width: "2px", gap: "0px" });

Focus.ring({ color: Css.alpha("#0068d6", 1), width: "2px", gap: "2px" });

Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" });

// --- F5: what a drawing's facets ask of `Style.on` ---------------------------------------------

const removed = Look.merge(fill, Focus.delegated);

const waived = Look.merge(
  fill,
  Focus.waived({ because: "the popup holds focus until its first control" }),
);

const frame = Recipe.make(Part.make("frame", Part.noFacts), { base: within });

// @ts-expect-error -- a1 P25: an input that removes its ring for its container's, named by none
Style.on(h, "input", removed);

Style.on(h, "input", removed, { focus: { within: frame } });

// @ts-expect-error -- the container named draws no ring of Focus.within
Style.on(h, "input", removed, { focus: { within: Look.make({ color: "#171717" }) } });

// @ts-expect-error -- nor does one of Focus.ring: it is the container's own focus
Style.on(h, "input", removed, { focus: { within: Look.merge(fill, ring) } });

// A statement says no indicator is owed, and the build's report lists it.
Style.on(h, "button", waived);

// A drawing that writes no outline keeps the browser's ring.
Style.on(h, "button", fill);

Style.on(h, "button", Look.merge(fill, ring));

Style.on(h, "a", Look.merge(Look.make({ color: "#171717" }), inside));

// An element that takes no focus may delegate it: nothing is removed from it.
Style.on(h, "div", removed);

// Round c1 F8: a tabindex written after Style.on makes it take a focus no one sees.
// @ts-expect-error -- a tabindex on an element that removes its ring
Style.on(h, "div", removed).attr("tabindex", "0");

// @ts-expect-error -- and contenteditable, in any case of its name
Style.on(h, "div", removed).attr("contentEditable", "true");

// @ts-expect-error -- and the DOM property
Style.on(h, "div", removed).prop("tabIndex", 0);

Style.on(h, "div", removed).attr("id", "panel");

Style.on(h, "div", fill).attr("tabindex", "0");

// A clip or a mask cuts the browser's ring of an element that takes focus (round c1 F1).
const clippedLink = Look.merge(
  Look.make({ color: "#171717" }),
  Look.make({ clipPath: Css.inset("0px") }),
);

// @ts-expect-error -- a clipped link that keeps the browser's ring
Style.on(h, "a", clippedLink);

Style.on(h, "div", Look.make({ clipPath: Css.inset("0px") }));

// Round c2 N9: a button of opacity 0 keeps the browser's ring, which Tab draws around nothing.
// @ts-expect-error -- a link of opacity 0 that keeps the browser's ring
Style.on(h, "a", Look.make({ color: "#171717", opacity: 0 }));

// @ts-expect-error -- scaled to nothing
Style.on(h, "a", Look.make({ color: "#171717", scale: { rest: 1, [Cond.forcedColors]: 0 } }));

// Owner's decision 1: what hides or moves an element that takes focus is Focus.shown's alone,
// which the build reads in each cell of focus, the browser's ring among them.
// @ts-expect-error -- a press that shrinks a link, written by a look
Style.on(h, "a", Look.make({ color: "#171717", scale: { rest: 1, [Cond.active]: 0.98 } }));

Style.on(
  h,
  "a",
  Look.merge(
    Look.make({ color: "#171717" }),
    Focus.shown({ opacity: 1, scale: { rest: 1, [Cond.active]: 0.98 } }),
  ),
);

// A clip, a turn and a motion path too.
// @ts-expect-error -- a turn of a button, written by a look
Style.on(h, "button", Look.merge(fill, Look.make({ rotate: "45deg" })));

// @ts-expect-error -- and a motion path
Style.on(h, "button", Look.merge(fill, Look.make({ offsetPath: Css.ray("45deg") })));

// Round keys1 F18: a value that hides and moves nothing is a look's.
Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Look.make({ opacity: 1, scale: 1, transform: "none", clipPath: "none", offsetPath: "none" }),
  ),
);

// Round keys2: the zero forms of a turn, a move, a zoom and a scale, and the initial values of a
// motion path's keys, hide and move nothing either.
Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Look.make({
      rotate: "0deg",
      translate: "0px",
      zoom: "100%",
      scale: "100%",
      offsetDistance: "0%",
      offsetRotate: "auto",
    }),
  ),
);

Style.on(h, "button", Look.merge(fill, Look.make({ translate: 0 })));

// @ts-expect-error -- a move of 1px is one
Style.on(h, "button", Look.merge(fill, Look.make({ translate: "1px" })));

// @ts-expect-error -- an opacity of 1 at rest is a look's, and of 0.5 when pressed is not
Style.on(h, "button", Look.merge(fill, Look.make({ opacity: { rest: 1, [Cond.active]: 0.5 } })));

Style.on(h, "button", Look.merge(fill, Focus.shown({ rotate: "45deg", offsetPath: "none" })));

// An element that takes no focus takes them from a look.
Style.on(h, "div", Look.make({ scale: 0.5, rotate: "45deg" }));

// @ts-expect-error -- Focus.shown takes what hides or moves, and a look the rest
Focus.shown({ color: "#171717" });

// Round keys1 P2, P2b, P2c: keyframes that fade a button to 0, move it off the page or shrink it
// to 4px, held by their fill, while it keeps the browser's ring (Tab focused each, and nothing
// was seen in Chromium, Firefox and WebKit).
const gone = Motion.keyframes({ to: { opacity: 0 } });

const away = Motion.keyframes({ to: { translate: Css.xy("-300vw", "0px") } }, { reduced: gone });

const shrink = Motion.keyframes({ to: { scale: 0.05 } }, { reduced: "none" });

Style.on(
  h,
  // @ts-expect-error -- keyframes that set opacity, run by a look
  "button",
  Look.merge(
    fill,
    Motion.animations(Motion.animate(gone, { duration: "200ms", fill: "forwards" })),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- keyframes that move it, and fade it under reduced motion
  "button",
  Look.merge(fill, Motion.animations(Motion.animate(away, { duration: "200ms" }))),
);

Style.on(
  h,
  // @ts-expect-error -- keyframes that scale it, in a list by condition
  "button",
  Look.merge(
    fill,
    Motion.animations({
      rest: [Motion.animate(shrink, { duration: "200ms" })],
      [Cond.open]: [Motion.animate("none", { duration: "0s" })],
    }),
  ),
);

// Round keys2 (a mutation of GuardedFrames went unseen): keyframes that move nothing, whose answer
// under reduced motion fades the button to 0, are refused too.
const calmGone = Motion.keyframes(
  { to: { color: "#171717" } },
  { reduced: Motion.keyframes({ to: { opacity: 0 } }) },
);

Style.on(
  h,
  // @ts-expect-error -- keyframes whose reduced answer alone sets opacity, run by a look
  "button",
  Look.merge(
    fill,
    Motion.animations(Motion.animate(calmGone, { duration: "200ms", fill: "forwards" })),
  ),
);

// Run by Focus.shown, the build reads the frames each holds the element in.
Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Focus.shown(
      Motion.animations(
        Motion.animate(away, { duration: "200ms" }),
        Motion.animate(gone, { duration: "200ms" }),
      ),
    ),
  ),
);

// Keyframes of colors alone, and keyframes on an element that takes no focus, are a look's.
Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Motion.animations(
      Motion.animate(Motion.keyframes({ to: { color: "#000000" } }), { duration: "200ms" }),
    ),
  ),
);

Style.on(h, "div", Motion.animations(Motion.animate(gone, { duration: "200ms" })));

// @ts-expect-error -- Focus.shown takes a look of animations alone
Focus.shown(Look.merge(fill, Motion.animations(Motion.animate(gone, { duration: "200ms" }))));

// Round c3 F2, F3, F4, F6, F9: a button that keeps the browser's ring, scaled to 0.001, moved
// off the page by an inset or a translate, or fixed below the window. Tab focused each, and no
// pixel of a ring was drawn in Chromium, Firefox and WebKit (scratchpad/verify-c3-sound
// focus-draw.out.txt).
// @ts-expect-error -- scaled below 0.5
Style.on(h, "button", Look.merge(fill, Look.make({ scale: 0.001 })));

// @ts-expect-error -- a zoom below 0.5
Style.on(h, "button", Look.merge(fill, Look.make({ zoom: 0.25 })));

Style.on(
  h,
  // @ts-expect-error -- placed off the page
  "button",
  Look.merge(
    fill,
    Look.make({ position: "absolute", insetInlineStart: "-9999px", on: Surface.unknown }),
  ),
);

// @ts-expect-error -- moved by a translate, which the build reads only for a Focus ring
Style.on(h, "button", Look.merge(fill, Look.make({ translate: "-9999px" })));

// @ts-expect-error -- moved by a transform
Style.on(h, "button", Look.merge(fill, Look.make({ transform: Css.transform({ scale: 0.001 }) })));

Style.on(
  h,
  // @ts-expect-error -- fixed below the window
  "button",
  Look.merge(fill, Look.make({ position: "fixed", insetBlockStart: "200vh", on: Surface.unknown })),
);

// @ts-expect-error -- a margin of 256px or more
Style.on(h, "button", Look.merge(fill, Look.make({ marginBlockStart: "20rem" })));

// A button in a corner, a press, a zoom of 0 (drawn as 1), and a move drawn by Focus.ring,
// which the build reads in each cell of focus.
Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Focus.shown({ scale: { rest: 1, [Cond.active]: 0.5 }, zoom: 0 }),
    Look.make({
      position: "absolute",
      insetBlockStart: "0.5rem",
      insetInlineEnd: "50%",
      marginInlineStart: 0,
      on: Surface.unknown,
    }),
  ),
);

Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Focus.ring({ color: "#0068d6", halo: "#ffffff", width: "2px", gap: "2px" }),
    Focus.shown({ translate: Css.xy("-50%", 0) }),
  ),
);

Style.on(
  h,
  "button",
  Look.merge(
    fill,
    Focus.waived({ because: "the shape is its own indicator" }),
    Focus.shown({ clipPath: Css.inset("0px") }),
  ),
);

// A part whose element is no control and takes focus says so in its facts.
const panel = Part.make("panel", Part.facts({ focusable: true }));

const plain = Part.make("plain", Part.facts({}));

// @ts-expect-error -- a focusable part's element whose look delegates the ring to no one
Style.on(h, "div", Recipe.make(panel, { base: removed }));

Style.on(h, "div", Recipe.make(plain, { base: removed }));

// @ts-expect-error -- focusable is true or left out
Part.facts({ focusable: false });

// b3 minor: a case the props may choose that delegates the ring is read, where another case
// draws one: the ring removed in one case alone is the element's in that case.
const cased = Recipe.make(panel, {
  base: Look.merge(fill, ring),
  variants: { quiet: Recipe.flag(Focus.delegated) },
});

// @ts-expect-error -- b3: the props may choose the case that removes the ring
Style.on(h, "div", cased, { props: { quiet: true } });

// @ts-expect-error -- and may leave it to the caller's props
Style.on(h, "div", cased, {});

Style.on(h, "div", cased, { props: { quiet: false } });

Style.on(h, "div", cased, { props: { quiet: true }, focus: { within: frame } });

// A case may change the facet: a segment draws its ring inside it, and that is a ring.
Style.on(
  h,
  "div",
  Recipe.make(panel, {
    base: Look.merge(fill, ring),
    variants: { segment: Recipe.flag(Look.replace(ring, inside)) },
  }),
  { props: { segment: true } },
);

// A halo ring is seen over any backdrop: it takes Surface.unknown.
Style.on(h, "button", Look.merge(fill, Look.make({ on: Surface.unknown }), halo));
