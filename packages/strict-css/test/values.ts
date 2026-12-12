// Properties whose grammars are more than a keyword or one value, each set as a look sets it:
// by a constructor of `Css`, a list, a sequence or a keyword of several words. test/values.test.ts
// holds each to the declaration it writes, and test/browser/values.test.ts to what Chromium,
// Firefox and WebKit compute from that declaration. The looks are typed as an author's are, so
// this file compiling is the types taking each value.
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Surface from "../src/Surface.ts";
import { animated } from "./animated.ts";

/** One property, a look that sets it, and the declaration the stylesheet has for it. */
export interface Case {
  readonly property: string;
  readonly look: Look.Any;
  readonly declared: string;
}

const tip = Css.anchorName("tip");

const step = Css.ident("step");

export const cases: ReadonlyArray<Case> = [
  { property: "column-count", look: Look.make({ columnCount: 3 }), declared: "3" },
  {
    property: "writing-mode",
    look: Look.make({ writingMode: "vertical-rl" }),
    declared: "vertical-rl",
  },
  {
    property: "will-change",
    look: Look.make({ willChange: Css.props("opacity", "translate") }),
    declared: "opacity,translate",
  },
  {
    property: "transform",
    look: Look.make({
      transform: Css.transform({ perspective: "600px" }, { rotateY: "30deg" }, { skewX: "4deg" }),
    }),
    declared: "perspective(600px) rotateY(30deg) skewX(4deg)",
  },
  {
    property: "background-image",
    look: Surface.decor({
      image: Css.list(
        Css.conicGradient({ from: "90deg", at: "center" }, "#000000", ["#ffffff", "50%"]),
        Css.repeatingLinearGradient("45deg", "#000000", ["#ffffff", "8px"]),
      ),
    }),
    declared:
      "conic-gradient(from 90deg at center,#000,#fff 50%),repeating-linear-gradient(45deg,#000,#fff 8px)",
  },
  {
    property: "clip-path",
    look: Look.make({ clipPath: Css.polygon(["50%", 0], ["100%", "100%"], [0, "100%"]) }),
    declared: "polygon(50% 0,100% 100%,0 100%)",
  },
  {
    property: "color",
    look: Look.make({
      color: Css.from("#336699", "oklab", { l: (l) => Css.times(l, 0.5), alpha: () => 0.5 }),
    }),
    declared: "oklab(from #369 calc(l*.5) a b/.5)",
  },
  {
    property: "inline-size",
    look: Look.make({ inlineSize: Css.clamp("10rem", "50%", "30rem") }),
    declared: "clamp(10rem,50%,30rem)",
  },
  {
    property: "grid-template-areas",
    look: Look.make({ gridTemplateAreas: Css.areas(["head", "head"], ["side", "main"]) }),
    declared: '"head head" "side main"',
  },
  {
    property: "grid-template-columns",
    look: Look.make({
      gridTemplateColumns: Css.tracks([Css.lines("full"), "1fr", Css.lines("end")]),
    }),
    declared: "[full] 1fr [end]",
  },
  {
    property: "animation-timing-function",
    look: animated({ animationTimingFunction: Css.linear(0, [0.25, "75%"], 1) }),
    declared: "linear(0,.25 75%,1)",
  },
  {
    property: "transition-timing-function",
    look: Motion.transitions(Motion.fade("opacity", "1s", Css.steps(4, "jump-end"))),
    declared: "steps(4,jump-end)",
  },
  {
    property: "counter-reset",
    look: Look.make({
      counterReset: Css.list(Css.seq(step, 3), Css.ident("other")),
    }),
    declared: "step 3 other",
  },
  {
    property: "quotes",
    look: Look.make({ quotes: Css.quotes(["«", "»"], ["‹", "›"]) }),
    declared: '"«" "»" "‹" "›"',
  },
  {
    property: "object-position",
    look: Look.make({ objectPosition: Css.position(["right", "8px"], ["bottom", "8px"]) }),
    declared: "right 8px bottom 8px",
  },
  {
    property: "font-variation-settings",
    look: Look.make({
      fontVariationSettings: Css.list(Css.axis("wght", 625), Css.axis("slnt", -4)),
    }),
    declared: '"wght" 625,"slnt" -4',
  },
  {
    property: "contain-intrinsic-block-size",
    look: Look.make({ containIntrinsicBlockSize: Css.seq("auto", "300px") }),
    declared: "auto 300px",
  },
  {
    property: "scroll-snap-type",
    look: Look.make({ scrollSnapType: "inline mandatory" }),
    declared: "inline mandatory",
  },
  {
    property: "inset-block-start",
    look: Look.make({
      position: "absolute",
      insetBlockStart: Css.anchor("end", { of: tip, otherwise: "4px" }),
    }),
    declared: "anchor(--auf6lmd end,4px)",
  },
  {
    property: "aspect-ratio",
    look: Look.make({ aspectRatio: Css.ratio(16, 9) }),
    declared: "16/9",
  },
  {
    property: "rotate",
    look: Look.make({ rotate: Css.turned("x", "45deg") }),
    declared: "x 45deg",
  },
  {
    property: "text-decoration-line",
    look: Look.make({ textDecorationLine: "underline overline" }),
    declared: "underline overline",
  },
  {
    property: "offset-path",
    look: Look.make({ offsetPath: Css.ray("45deg", "closest-side") }),
    declared: "ray(45deg closest-side)",
  },
  {
    property: "animation-range-start",
    look: animated({ animationRangeStart: Css.range("entry", "25%") }),
    declared: "entry 25%",
  },
  {
    property: "shape-outside",
    look: Look.make({ float: "inline-start", shapeOutside: Css.circle("40%", "center") }),
    declared: "circle(40% at center)",
  },
  {
    property: "mask-image",
    look: Surface.mask({
      because: "a probe of what a mask draws",
      image: Css.radialGradientWith(
        { figure: "ellipse", extent: "farthest-corner", at: Css.position("center", "25%") },
        "#000000",
        "transparent",
      ),
    }),
    declared: "radial-gradient(ellipse farthest-corner at center 25%,#000,transparent)",
  },
];
