import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
// A style module: values with no text form of their own, each made by its constructor of `Css`,
// three looks put together, and an override made in a pipe.
import { pipe } from "effect/Function";

/** As many columns as fit, each at least 12rem, and rows of one height. */
export const gallery = Look.make({
  display: "grid",
  gridTemplateColumns: Css.tracks([Css.minmax("12rem", "1fr")], "auto-fill"),
  gridAutoRows: "10rem",
  gridAutoFlow: "row dense",
  gap: "1rem",
});

export const tilePart = Part.make(Part.noFacts, { deny: ["filter"] });

export const tile = Recipe.make(tilePart, {
  base: Look.make({
    objectFit: "cover",
    objectPosition: "center",
    // An image draws no text, so its filter changes none the build reads.
    contrast: Contrast.nothing,
    // A filter's functions, in the order they are applied.
    filter: { rest: "none", [Cond.hover]: Css.filter({ brightness: 1.1, saturate: 1.2 }) },
  }),
  // An item that spans two tracks each way.
  variants: {
    wide: Recipe.flag(Look.make({ gridColumnEnd: Css.span(2), gridRowEnd: Css.span(2) })),
  },
});

/** A caption cut after two lines: the one layout every browser clamps lines in. */
const clamped = Look.make({
  display: "-webkit-box",
  boxOrient: "block-axis",
  lineClamp: 2,
  overflow: "hidden",
});

const lettered = Look.make({
  color: "#ffffff",
  // Layers, the first on top: each has its own color, a hex beside a composed one.
  textShadow: Css.textShadow(
    { y: "1px", color: "#000000" },
    { y: "1px", blur: "2px", color: Css.rgb(0, 0, 0, 0.4) },
  ),
});

/**
 * A scrim over a photo the build knows nothing of: it is checked over black and over white, the
 * worst any photo can be, and white text holds 5.74:1 on it over white.
 */
const shaded = Look.make({ on: Surface.unknown, backgroundColor: Css.rgb(0, 0, 0, 0.6) });

/** Three looks as one: no two of them set a key in common. */
export const caption = Look.merge(clamped, lettered, shaded);

/**
 * A gradient: the side or the angle it runs to, then two stops or more. It draws no text: the
 * build reads no image, and refuses one under text.
 */
export const fade = Look.make({
  backgroundImage: Css.linearGradient("bottom", "transparent", Css.rgb(0, 0, 0, 0.6)),
  contrast: Contrast.nothing,
});

/** A dialog's backdrop: what is behind it is blurred. */
export const dialog = Look.make({
  "::backdrop": {
    backgroundColor: Css.rgb(0, 0, 0, 0.4),
    backdropFilter: Css.filter({ blur: "8px" }),
  },
});

/** A caller's override, piped: the contract first, as in `Part.override(contract, look)`. */
export const raised = pipe(Look.make({ zIndex: 1 }), Part.override(tilePart));
