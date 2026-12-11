import * as Cond from "@kutur-kit/strict-css/Cond";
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
  base: Look.merge(
    // An image draws no text, so its filter changes none the build reads: a decor's. A filter's
    // functions, in the order they are applied.
    Surface.decor({
      filter: { rest: "none", [Cond.hover]: Css.filter({ brightness: 1.1, saturate: 1.2 }) },
    }),
    Look.make({ objectFit: "cover", objectPosition: "center" }),
  ),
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
  // Layers, the first on top: each has its own color, a hex beside a composed one.
  textShadow: Css.textShadow(
    { y: "1px", color: "#000000" },
    { y: "1px", blur: "2px", color: Css.rgb(0, 0, 0, 0.4) },
  ),
});

/**
 * A scrim over a photo the build knows nothing of: the caption's own fill, with its white text.
 * It is checked over the worst grey any photo can be, and white text holds 5.74:1 on it over
 * white.
 */
const shaded = Look.merge(
  Surface.own({ label: "scrim", fill: Css.rgb(0, 0, 0, 0.6), ink: "#ffffff" }),
  Look.make({ on: Surface.unknown }),
);

/** Three looks as one: no two of them set a key in common. */
export const caption = Look.merge(clamped, lettered, shaded);

/**
 * A gradient: the side or the angle it runs to, then two stops or more. It draws no text: the
 * build reads no image, and refuses one under text.
 */
export const fade = Surface.decor({
  image: Css.linearGradient("bottom", "transparent", Css.rgb(0, 0, 0, 0.6)),
});

/**
 * A row of chips that fades the chips scrolled past its edges, along its own scroll: the build
 * knows the mask, and what lies under a faded edge scrolls out of it whole.
 */
export const chips = Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  Look.make({ display: "flex", gap: "0.5rem", overflowInline: "auto" }),
);

/** A dialog's backdrop: what is behind it is blurred. */
export const dialog = Look.make({
  "::backdrop": Look.merge(
    Surface.decor({ fill: Css.rgb(0, 0, 0, 0.4) }),
    Look.make({ backdropFilter: Css.filter({ blur: "8px" }) }),
  ),
});

/** A caller's override, piped: the contract first, as in `Part.override(contract, look)`. */
export const raised = pipe(Look.make({ zIndex: 1 }), Part.override(tilePart));
