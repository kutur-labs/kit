// The looks the statement and nesting cases draw, each stating one thing the build takes on the
// author's word. The plugin compiles this module and serves its statements to the audit.
import * as Cond from "../../../../src/Cond.ts";
import * as Contrast from "../../../../src/Contrast.ts";
import * as Focus from "../../../../src/Focus.ts";
import * as Forced from "../../../../src/Forced.ts";
import * as Look from "../../../../src/Look.ts";
import * as Part from "../../../../src/Part.ts";
import * as Recipe from "../../../../src/Recipe.ts";
import * as Surface from "../../../../src/Surface.ts";
import * as Token from "../../../../src/Token.ts";
import * as TypeScale from "../../../../src/TypeScale.ts";

// Each look sets a cursor of its own, so no two draw the same classes: two looks of the same
// classes may state different things, and the audit holds an element to what both state.

export const palette = Token.vars("auditPalette", {
  bg: "#ffffff",
  fg: "#171717",
  well: "#f5f5f5",
  night: "#111111",
  day: "#ffffff",
});

export const ground = Surface.ground("auditGround", { fill: palette.bg, ink: palette.fg });

/** The ground, painted: the box the cases are drawn in. */
export const page = Surface.page(ground);

/** A region of the page: what names no `on` is read over it too. */
export const well = Surface.make(ground, {
  label: "auditWell",
  fill: palette.well,
  ink: palette.fg,
});

/** A box a caller may theme the ground of, as a region does. */
const holder = Part.make("holder", Part.noFacts, { tokens: [ground] });

/** A caller's override that paints the well on such a box. */
export const wellOverride = Part.override(holder, well);

/** A control's dark fill: text that sets its own color is read there where its `on` names it. */
export const night = Surface.own({ label: "auditNight", fill: palette.night, ink: palette.day });

/** Text drawn on the night fill, which names it. */
export const onNight = Look.make({ on: [night], color: palette.day });

// A label a caller restyles, and a caller's override that sets the day's color and names the
// night fill (round contracts1: the audit read the label by its recipe alone, which sets no color,
// and checked no override's `on`).
const labelPart = Part.make("audit/Label", Part.noFacts);

/** A label of no color of its own. */
export const label = Recipe.make(labelPart, { base: Look.make({ cursor: "copy" }) });

/** The day's color on the label, which states it lies on the night fill. */
export const labelOnNight = Part.override(
  labelPart,
  Look.make({ on: [night], color: palette.day }),
);

/** Text that sets its own color and names nothing: read over the ground and the well alone. */
export const inked = Look.make({ color: palette.fg, cursor: "default" });

/** Text whose glyphs -webkit-text-fill-color paints, over its color. */
export const filled = Look.make({
  color: palette.fg,
  WebkitTextFillColor: palette.fg,
  cursor: "cell",
});

/** Dark text that states it lies on the well alone. */
export const onWell = Look.make({ on: [well], color: palette.fg, cursor: "text" });

/** A track: a fill that holds no text. */
export const track = Surface.decor({ fill: "#d4d4d4" });

/** A box whose colors draw nothing a reader reads. */
export const box = Look.make({
  color: palette.fg,
  cursor: "pointer",
  contrast: Contrast.nothing({ because: "the box draws its edge alone" }),
});

/** A check: its colors draw a mark. */
export const check = Look.make({ color: palette.fg, cursor: "help", contrast: Contrast.mark });

/** Inactive where it is disabled, text otherwise. */
export const disabledDim = Look.make({
  color: palette.fg,
  cursor: "wait",
  contrast: { rest: Contrast.text, [Cond.disabled]: Contrast.inactive },
});

/** Inactive under a condition of the page that holds in every test: a window 1px wide or more. */
export const wideDim = Look.make({
  color: palette.fg,
  cursor: "progress",
  contrast: { rest: Contrast.text, [Cond.minWidth("1px")]: Contrast.inactive },
});

/** Inactive under a condition of the page that holds in none. */
export const hugeDim = Look.make({
  color: palette.fg,
  cursor: "crosshair",
  contrast: { rest: Contrast.text, [Cond.minWidth("100000px")]: Contrast.inactive },
});

/** A heading held to large text's 3:1. */
export const heading = Look.merge(
  Look.make({ color: palette.fg, cursor: "move" }),
  Contrast.large({ fontSize: TypeScale.make({ heading: "24px" }).heading }),
);

// The page's own fill and ink, as a surface of their own: a popup's and a swatch's.
const paper = Surface.own({ label: "auditPaper", fill: palette.bg, ink: palette.fg });

/** A popup over the page as a layer, whose backdrop is unknown. */
export const popup = Look.merge(paper, Look.make({ on: Surface.unknown }));

/** A popup that holds focus only until it moves on. */
export const waived = Look.merge(
  Look.make({ color: palette.fg, cursor: "grab" }),
  Focus.waived({ because: "the popup holds focus only until it moves to its first item" }),
);

/** A swatch that keeps its own colors under forced colors. */
export const swatch = Look.merge(
  paper,
  Forced.keep({ because: "a swatch shows the theme's own colors" }),
);
