import * as Contrast from "@kutur-kit/strict-css/Contrast";
// A style module: the gallery's shell. Its header, the pages' links, the page and the theme
// picker, beside the page where there is room and in a dialog where there is not.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import { coarse, hover, reduced, squircle } from "@kutur-kit/ui/conds";
import { corner, focus, list, segments, sizes, themes } from "@kutur-kit/ui/looks";
import {
  color,
  font,
  ground,
  moves,
  pill,
  radius,
  space,
  textSize,
  time,
  type,
} from "@kutur-kit/ui/tokens";

import { roomy, wide } from "./kit.css.ts";
import { headerSize, swatches } from "./theme.css.ts";

import { parts as buttonParts } from "@kutur-kit/ui/button.css";
import { parts as dialogParts } from "@kutur-kit/ui/dialog.css";

const outdent = (length: "0.5rem" | "1rem" | "1.5rem") => Css.times(length, -1);

const quiet = Look.make({
  color: color.fgMuted,
  fontSize: textSize.sm,
  fontWeight: type.quiet,
  lineHeight: font.lineSm,
});

/** The shell's looks: one export, which the view imports by name. */
export const looks = {
  // `<html>` paints the page's ground, which the root lies on.
  root: Look.make({ minBlockSize: "100dvh" }),
  // A region of the page's fill: the content that scrolls under it would show through a
  // translucent one, under its muted links at 3.78:1.
  header: Look.merge(
    Surface.make(ground, {
      label: "header",
      fill: color.bg,
      ink: color.fg,
    }),
    Contrast.decorative(
      Look.make({
        position: "sticky",
        insetBlockStart: 0,
        zIndex: 1,
        borderBlockEndWidth: "1px",
        borderBlockEndStyle: "solid",
        borderBlockEndColor: color.border,
      }),
      { because: "the header and its links identify the navigation without the separator" },
    ),
  ),
  bar: Look.make({
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x4,
    minBlockSize: headerSize,
    maxInlineSize: "88rem",
    marginInline: "auto",
    paddingInline: { rest: space.x4, [roomy]: space.x6 },
  }),
  wordmark: Look.merge(
    focus.ring,
    corner.control,
    Look.make({
      display: "inline-flex",
      gap: space.x2,
      alignItems: "center",
      minBlockSize: { rest: "2rem", [coarse]: "2.75rem" },
      color: color.fg,
      fontSize: textSize.md,
      fontWeight: font.semibold,
      letterSpacing: font.tight,
      lineHeight: font.lineMd,
      textDecorationLine: "none",
    }),
  ),
  // The mark: the page's text color with a notch in the page's own.
  mark: Look.merge(
    corner.item,
    Look.merge(
      Surface.decor({ fill: Forced.as(color.fg, "CanvasText") }),
      Look.make({
        display: "grid",
        placeItems: "center",
        inlineSize: "1.25rem",
        blockSize: "1.25rem",
      }),
    ),
  ),
  notch: Look.merge(
    Surface.decor({ fill: Forced.as(color.bg, "Canvas") }),
    Look.make({
      inlineSize: "0.375rem",
      blockSize: "0.375rem",
      borderRadius: pill,
    }),
  ),
  version: Look.make({
    color: color.fgMuted,
    fontFamily: type.mono,
    fontSize: textSize.xs,
    fontWeight: font.regular,
    letterSpacing: 0,
  }),
  end: Look.make({ display: "flex", alignItems: "center", gap: space.x1 }),
  // The panel replaces the Theme dialog where it fits.
  themeButton: Look.make({ display: { rest: "inline-flex", [wide]: "none" } }),
  // The pages' links beside the page, the page, and the picker beside it. Below 72rem the links
  // are a row over the page and the picker is the Theme dialog.
  layout: Look.make({
    boxSizing: "border-box",
    display: { rest: "block", [wide]: "grid" },
    gridTemplateColumns: { [wide]: Css.tracks(["11rem", Css.minmax(0, "1fr"), "15rem"]) },
    columnGap: space.x12,
    maxInlineSize: "88rem",
    marginInline: "auto",
    paddingInline: { rest: space.x4, [roomy]: space.x6 },
  }),
  // Beside the page it is a column that stays while the page scrolls. Over the page it is one
  // row that scrolls sideways, out to the screen's edges.
  // Sticky with no fill, each names what it lies on: the page (S1.3).
  nav: Look.make({
    on: [ground],
    position: { [wide]: "sticky" },
    insetBlockStart: headerSize,
    display: "flex",
    flexDirection: { rest: "row", [wide]: "column" },
    gap: { rest: space.x1, [wide]: space.x6 },
    alignSelf: "start",
    boxSizing: "border-box",
    maxBlockSize: { [wide]: Css.minus("100dvh", headerSize) },
    marginInlineStart: {
      rest: outdent(space.x4),
      [roomy]: outdent(space.x6),
      [wide]: Css.minus(outdent(space.x2), "4px"),
    },
    marginInlineEnd: { rest: outdent(space.x4), [roomy]: outdent(space.x6), [wide]: "-4px" },
    paddingBlock: { rest: space.x3, [wide]: "3rem" },
    paddingInline: { rest: space.x4, [roomy]: space.x6, [wide]: "4px" },
    scrollPaddingInlineStart: "4px",
    scrollPaddingInlineEnd: "4px",
    scrollPaddingBlockStart: "4px",
    scrollPaddingBlockEnd: "4px",
    overflowInline: { rest: "auto", [wide]: "visible" },
    overflowBlock: { rest: "visible", [wide]: "auto" },
    scrollbarWidth: "none",
  }),
  navGroup: Look.make({
    display: "flex",
    flexDirection: { rest: "row", [wide]: "column" },
    gap: { rest: space.x1, [wide]: "2px" },
  }),
  // A group's name shows where the links are a column.
  navLabel: Look.make({
    display: { rest: "none", [wide]: "block" },
    paddingBlock: space.x1,
    paddingInline: space.x2,
    color: color.fgMuted,
    fontSize: textSize.xs,
    fontWeight: type.quiet,
    lineHeight: font.lineXs,
  }),
  main: Look.make({
    boxSizing: "border-box",
    minInlineSize: 0,
    paddingBlockStart: { rest: "1.5rem", [wide]: "3rem" },
    paddingBlockEnd: { rest: "4rem", [wide]: "6rem" },
  }),
  // Beside the page, below the header, and still while the page scrolls.
  aside: Look.make({
    on: [ground],
    display: { rest: "none", [wide]: "block" },
    position: "sticky",
    insetBlockStart: headerSize,
    alignSelf: "start",
    boxSizing: "border-box",
    maxBlockSize: Css.minus("100dvh", headerSize),
    paddingBlock: "3rem",
    // The scroller clips both axes. Leave room for the picker buttons' outer rings.
    paddingInline: "4px",
    marginInline: "-4px",
    scrollPaddingBlockStart: "4px",
    scrollPaddingBlockEnd: "4px",
    overflowBlock: "auto",
  }),
  panel: Look.make({ display: "grid", gap: space.x5 }),
  panelTitle: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.md,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineMd,
  }),
  group: Look.make({ display: "grid", gap: space.gap }),
  label: quiet,
  // A track of small choices, the chosen one raised off it. It takes their size, so its corner
  // is theirs and 2px: the two are concentric across the track's padding.
  segments: Look.merge(
    sizes.sm,
    Look.make({
      boxSizing: "border-box",
      display: "grid",
      gridAutoColumns: Css.minmax(0, "1fr"),
      gridAutoFlow: "column",
      gap: "2px",
      paddingBlock: "2px",
      paddingInline: "2px",
      borderRadius: {
        rest: Css.min(Css.plus(radius.control, "2px"), Css.times(radius.control, 2)),
        [squircle]: Css.min(
          Css.plus(radius.controlSmooth, "2px"),
          Css.times(radius.controlSmooth, 2),
        ),
      },
      cornerShape: radius.curve,
    }),
    // Its segments draw on its fill, a well's, which the package's segments lie on.
    segments.fill,
  ),
  swatches: Look.make({ display: "flex", flexWrap: "wrap", gap: space.x1 }),
  note: Look.merge(quiet, Look.make({ marginBlock: 0, marginInline: 0, textWrapStyle: "pretty" })),
  mono: Look.make({ fontFamily: type.mono, fontSize: textSize.xs }),
};

/** An accent's own color, which forced colors would replace with the page's. */
export const dot = Recipe.make(Part.make("gallery/dot", Part.noFacts, { tokens: themes }), {
  base: Look.merge(
    Forced.keep({ because: "a swatch shows the theme's own accent" }),
    Look.make({ inlineSize: "0.875rem", blockSize: "0.875rem", borderRadius: pill }),
  ),
  variants: { accent: swatches },
});

const pressable = buttonParts.button;

const segment = Look.make({ minInlineSize: 0, paddingInline: space.x1 });

const start = Look.make({ justifyContent: "flex-start", paddingInline: space.x2 });

// Forced colors keep neither a fill nor a text color, so there what is chosen takes the
// system's selection colors.
const chosen = Surface.own({
  label: "segmentChosen",
  fill: color.control,
  ink: color.fg,
  forced: Forced.pair("highlight"),
});

// The page shown: the package's highlighted item, drawn as a list's.
const current = list.highlighted;

// Not chosen: muted and light, so the chosen one reads as the place. A ghost button's fill with
// its own text: an override is read over every row of the Button's recipe, and the muted text
// on a solid button's fill is 3.07:1.
const resting = Look.merge(
  Surface.own({
    label: "resting",
    fill: { rest: "transparent", [hover]: color.toneSoft },
    ink: { rest: color.fgMuted, [hover]: color.fg },
  }),
  Look.make({ fontWeight: type.text }),
);

/** The overrides of the shell's buttons, each made for the Button's contract. */
export const overrides = {
  // One choice of a row of them, on the track or raised off it.
  segmentIdle: Part.override(pressable, Look.merge(segment, resting)),
  segmentChosen: Part.override(pressable, Look.merge(segment, chosen)),
  // A link to another page, and the one to the page shown.
  link: Part.override(pressable, Look.merge(start, resting)),
  current: Part.override(pressable, Look.merge(start, current)),
};

// The Theme dialog rises from the screen's end edge, as wide as the screen.
const sheet = Look.merge(
  Look.make({
    gap: space.x5,
    maxInlineSize: "none",
    borderEndStartRadius: 0,
    borderEndEndRadius: 0,
    // `max(1.5rem, env(safe-area-inset-bottom))` in a stylesheet: strict-css has no `env()` yet.
    paddingBlockEnd: space.x6,
  }),
  // It slides where a dialog grows.
  Motion.transitions(
    Motion.move("translate", moves.slow, time.out),
    Motion.fade("opacity", time.slow, time.out),
  ),
);

/** The overrides of the Theme dialog's elements. */
export const themeDialog = {
  viewport: Part.override(
    dialogParts.viewport,
    Look.make({ alignItems: "end", justifyItems: "center", paddingBlock: 0, paddingInline: 0 }),
  ),
  sheet: Part.override(dialogParts.popup, sheet),
  // Its own first frame and exit: below the screen, and under reduced motion a fade in place.
  sheetAway: Part.override(
    dialogParts.popup,
    Look.merge(
      sheet,
      Look.make({
        translate: { rest: Css.xy(0, "100%"), [reduced]: "none" },
        scale: "none",
        opacity: { rest: 1, [reduced]: 0 },
      }),
    ),
  ),
};
