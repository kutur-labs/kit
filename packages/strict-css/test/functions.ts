// A look for each function of CSS Values 5 and of its neighbours a constructor of `Css` writes,
// the declaration it is written as by hand, and the engines that read it there.
// test/functions.test.ts holds each look to its declaration, and test/browser/functions.test.ts
// holds each engine to what it computes of the look against the declaration written inline. The
// looks are typed as an author's are, so this file compiling is the types taking each value.
import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as FontFace from "../src/FontFace.ts";
import * as FontPalette from "../src/FontPalette.ts";
import * as Look from "../src/Look.ts";
import * as Token from "../src/Token.ts";

/** The engines as `server.browser` names them. */
export type Engine = "chromium" | "firefox" | "webkit";

/**
 * One function, a look that sets it on one property, the declaration written by hand, and the
 * engines that read it there. `--@` in the declaration stands for the name of the case's token,
 * which the stylesheet's writer chooses.
 */
export interface FunctionCase {
  readonly name: string;
  readonly property: string;
  readonly look: Look.Any;
  readonly declared: string;
  readonly engines: ReadonlyArray<Engine>;
}

const all: ReadonlyArray<Engine> = ["chromium", "firefox", "webkit"];

const blink: ReadonlyArray<Engine> = ["chromium", "webkit"];

/** The tokens the cases read: each case reads one at most. */
export const probe = Token.vars("functionsProbe", { width: "7px", tone: Css.ident("loud") });

const palette = FontPalette.make(
  FontFace.family(FontFace.make({ sources: [FontFace.local("Functions Probe")] })),
  { base: 1 },
);

export const functionCases: ReadonlyArray<FunctionCase> = [
  {
    name: "alpha()",
    property: "color",
    look: Look.make({ color: Css.alpha("#102030", 0.5) }),
    declared: "alpha(from #102030/.5)",
    engines: all,
  },
  {
    name: "alpha() of its own alpha",
    property: "background-color",
    look: Look.make({ backgroundColor: Css.alpha("#10203080", (own) => Css.times(own, 0.5)) }),
    declared: "alpha(from #10203080/calc(alpha*.5))",
    engines: all,
  },
  {
    name: "contrast-color()",
    property: "color",
    look: Look.make({ color: Css.contrastColor("#102030") }),
    declared: "contrast-color(#102030)",
    engines: all,
  },
  {
    name: "image()",
    property: "background-image",
    look: Look.make({ backgroundImage: Css.image("#102030") }),
    declared: "image(#102030)",
    engines: all,
  },
  {
    name: "progress()",
    property: "opacity",
    look: Look.make({ opacity: Css.progress("5px", "0px", "20px") }),
    declared: "progress(5px,0px,20px)",
    engines: all,
  },
  {
    name: "sibling-index()",
    property: "inline-size",
    look: Look.make({ inlineSize: Css.times("7px", Css.siblingIndex) }),
    declared: "calc(7px*sibling-index())",
    engines: all,
  },
  {
    name: "sibling-count()",
    property: "order",
    look: Look.make({ order: Css.siblingCount }),
    declared: "sibling-count()",
    engines: all,
  },
  {
    name: "counters()",
    property: "content",
    look: Look.make({
      counterReset: Css.ident("step"),
      content: Css.counter(Css.ident("step"), { between: "." }),
    }),
    declared: 'counters(step,".")',
    engines: all,
  },
  {
    name: "type() of attr()",
    property: "padding-inline-start",
    look: Look.make({ paddingInlineStart: Css.attrAs("data-size", "length", "7px") }),
    declared: "attr(data-size type(<length-percentage>),7px)",
    engines: all,
  },
  {
    name: "type() of attr(), a color",
    property: "color",
    look: Look.make({ color: Css.attrAs("data-tint", "color", "#102030") }),
    declared: "attr(data-tint type(<color>),#102030)",
    engines: all,
  },
  {
    name: "type() of image-set()",
    property: "background-image",
    look: Look.make({
      backgroundImage: Css.imageSet([Css.url("/a.png"), "1x", "image/png"]),
    }),
    declared: 'image-set(url("/a.png") 1x type("image/png"))',
    engines: all,
  },
  {
    name: "shape()",
    property: "clip-path",
    look: Look.make({
      clipPath: Css.trace(
        [0, 0],
        [
          { line: { to: ["70px", 0] } },
          { vline: { by: "7px" } },
          {
            curve: {
              to: ["10px", "20px"],
              with: [
                ["30px", "4px"],
                ["5px", "6px"],
              ],
            },
          },
          { smooth: { by: ["1px", "1px"], with: ["2px", "2px"] } },
          {
            arc: {
              to: [0, "50%"],
              of: ["5px", "7px"],
              sweep: "cw",
              size: "large",
              rotate: "10deg",
            },
          },
          "close",
        ],
        "evenodd",
      ),
    }),
    declared:
      "shape(evenodd from 0 0,line to 70px 0,vline by 7px,curve to 10px 20px with 30px 4px / 5px 6px,smooth by 1px 1px with 2px 2px,arc to 0 50% of 5px 7px cw large rotate 10deg,close)",
    engines: all,
  },
  {
    name: "shape() as a path to move along",
    property: "offset-path",
    look: Look.make({
      offsetPath: Css.trace(
        ["10%", 0],
        [{ move: { by: ["1px", "2px"] } }, { hline: { to: "100%" } }],
      ),
    }),
    declared: "shape(from 10% 0,move by 1px 2px,hline to 100%)",
    engines: all,
  },
  {
    name: "random()",
    property: "inline-size",
    look: Look.make({ inlineSize: Css.random("7px", "8px", "2px") }),
    declared: "random(7px,8px,2px)",
    engines: blink,
  },
  {
    name: "random-item()",
    property: "inline-size",
    look: Look.make({ inlineSize: Css.randomItem("7px", "7px") }),
    declared: "random-item(auto,7px,7px)",
    engines: ["webkit"],
  },
  {
    name: "calc-mix()",
    property: "inline-size",
    look: Look.make({ inlineSize: Css.calcMix("7px", 50, "9px") }),
    declared: "calc-mix(7px 50%,9px)",
    engines: ["webkit"],
  },
  {
    name: "calc-size() of auto",
    property: "inline-size",
    look: Look.make({ inlineSize: Css.calcSize("auto", (size) => Css.minus(size, "7px")) }),
    declared: "calc-size(auto,size - 7px)",
    engines: blink,
  },
  {
    name: "calc-size() of an intrinsic size",
    property: "max-inline-size",
    look: Look.make({ maxInlineSize: Css.calcSize("fit-content", (size) => Css.times(size, 2)) }),
    declared: "calc-size(fit-content,size*2)",
    engines: blink,
  },
  {
    name: "if()",
    property: "padding-inline-start",
    look: Look.make({
      paddingInlineStart: Css.when(
        [
          [Cond.dark, "1px"],
          [Cond.and(Cond.minWidth("1px"), Cond.not(Cond.reducedMotion)), "7px"],
        ],
        "3px",
      ),
    }),
    declared:
      "if(media(prefers-color-scheme:dark):1px;media(width>=1px) and (not media(prefers-reduced-motion:reduce)):7px;else:3px)",
    engines: blink,
  },
  {
    name: "supports() of if()",
    property: "padding-inline-start",
    look: Look.make({
      paddingInlineStart: Css.when([[Cond.supports("display", "grid"), "7px"]], "3px"),
    }),
    declared: "if(supports(display:grid):7px;else:3px)",
    engines: blink,
  },
  {
    name: "style() of if()",
    property: "padding-inline-start",
    look: Look.make({
      paddingInlineStart: Css.when([[Cond.ownToken(probe.tone, Css.ident("loud")), "7px"]], "3px"),
    }),
    declared: "if(style(--@:loud):7px;else:3px)",
    engines: blink,
  },
  {
    name: "inherit()",
    property: "padding-inline-start",
    look: Look.make({ paddingInlineStart: Css.inherit(probe.width, "9px") }),
    declared: "inherit(--@,9px)",
    engines: ["webkit"],
  },
  {
    name: "palette-mix()",
    property: "font-palette",
    look: Look.make({ fontPalette: Css.paletteMix("light", 30, palette, "srgb") }),
    declared: "palette-mix(in srgb,light 30%,--@)",
    engines: blink,
  },
  {
    name: "cross-origin() and referrer-policy()",
    property: "background-image",
    look: Look.make({
      backgroundImage: Css.urlWith("/a.png", {
        crossOrigin: "anonymous",
        referrerPolicy: "no-referrer",
      }),
    }),
    declared: 'url("/a.png" cross-origin(anonymous) referrer-policy(no-referrer))',
    engines: blink,
  },
  {
    name: "integrity()",
    property: "mask-image",
    look: Look.make({ maskImage: Css.urlWith("/a.png", { integrity: "sha384-AbC+/09=" }) }),
    declared: 'url("/a.png" integrity("sha384-AbC+/09="))',
    engines: ["chromium"],
  },
  {
    name: "paint()",
    property: "background-image",
    look: Look.make({ backgroundImage: Css.paint("checker") }),
    declared: "paint(checker)",
    engines: ["chromium"],
  },
  {
    name: "filter()",
    property: "background-image",
    look: Look.make({
      backgroundImage: Css.filterImage(
        Css.linearGradient("bottom", "#000000", "#ffffff"),
        Css.filter({ blur: "2px" }),
      ),
    }),
    declared: "filter(linear-gradient(to bottom,#000,#fff),blur(2px))",
    engines: ["webkit"],
  },
  {
    name: "dynamic-range-limit-mix()",
    property: "dynamic-range-limit",
    look: Look.make({
      dynamicRangeLimit: Css.dynamicRangeLimitMix("standard", 33.3, "constrained"),
    }),
    declared: "dynamic-range-limit-mix(standard 33.3%,constrained 66.7%)",
    engines: ["chromium"],
  },
];
