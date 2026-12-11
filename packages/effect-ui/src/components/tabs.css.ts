import * as Cond from "@kutur-kit/strict-css/Cond";
// A style module: everything Tabs's five elements can be drawn with, a recipe each.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import * as Struct from "effect/Struct";

import { forced, rtl } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import {
  caps,
  control,
  disabled,
  focus,
  free,
  ringed,
  segmentCaps,
  segments,
  sizes,
  themes,
  tones,
} from "../design/looks.css.ts";
import {
  color,
  focusColor,
  layers,
  moves,
  shadow,
  space,
  time,
  tone,
} from "../design/tokens.css.ts";

const below = space.x1;

const bar = "2px";

const fade = "1.5rem";

/**
 * On a Tabs indicator, so the active tab leaves its mark to the indicator once effect/ui/kit has
 * measured it and shows it.
 */
const indicatorMark = Cond.mark("tabsIndicator");

// A shown indicator beside the active tab takes its mark over. Forced colors hide it, and there
// the tab draws its own mark, which `Forced.as` and the tab's pair write in each branch.
const indicated = Cond.beside(indicatorMark, Cond.not(Cond.hidden));

const timelines = Cond.supports("animationTimeline", Css.scroll(), { as: "scroll" });

const { "starting-style": starting, "ending-style": ending } = Facts.tabs.panel.states;

const measured = Facts.tabs.indicator.vars;

const parts = {
  list: Part.make(Part.noFacts, {
    deny: [
      "boxShadow",
      "overflowInline",
      "overflowBlock",
      "borderBlockStartWidth",
      "borderBlockEndWidth",
      "borderInlineStartWidth",
      "borderInlineEndWidth",
    ],
    tokens: themes,
  }),
  // effect/ui/kit's measures place it: no caller sets where it is.
  indicator: Part.make(Facts.tabs.indicator, {
    deny: [
      "display",
      "position",
      "insetBlockStart",
      "insetBlockEnd",
      "insetInlineStart",
      "insetInlineEnd",
    ],
    tokens: themes,
  }),
  panel: Part.make(Facts.tabs.panel, { deny: ["boxShadow"], tokens: themes }),
};

// The variants the five elements share, each declared once. An element draws one with its own
// looks through `Recipe.like`, which holds it to these cases and keeps the default.
const variant = Recipe.withDefault(Recipe.literals(["segment", "line"]), "segment");

const orientation = Recipe.literals(["horizontal", "vertical"]);

// The ends of a button that hold an icon, by name: each look's compound draws its own caps.
const icon = Recipe.optional(Recipe.literals(Struct.keys(caps)));

const size = Recipe.optional(sizes);

// --- Root --------------------------------------------------------------------------------------

export const root = Recipe.make(free, {
  base: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")]),
    gap: space.x3,
    minInlineSize: 0,
  }),
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      vertical: Look.make({ display: "flex", alignItems: "flex-start", gap: space.x6 }),
    }),
  },
});

// --- List --------------------------------------------------------------------------------------

// The stops of the list's mask along its scroll: whole at an end it has reached, and fading at
// an end tabs lie past.
const fades = (to: "left" | "right") => {
  const between = Css.linearGradient(
    to,
    ["transparent", "1px"],
    ["#000", fade],
    ["#000", Css.minus("100%", fade)],
    ["transparent", Css.minus("100%", "1px")],
  );

  return Motion.keyframes(
    {
      "0%": {
        maskImage: Css.linearGradient(
          to,
          ["#000", Css.minus("100%", fade)],
          ["transparent", Css.minus("100%", "1px")],
        ),
      },
      "1%": { maskImage: between },
      "99%": { maskImage: between },
      "100%": { maskImage: Css.linearGradient(to, ["transparent", "1px"], ["#000", fade]) },
    },
    // Under reduced motion the list draws no fade, and scrolls as it is.
    { reduced: "none" },
  );
};

// The fade runs along the list's own scroll, where an engine reads a timeline of one.
const fading = (to: "left" | "right") =>
  Motion.animate(fades(to), {
    duration: "1ms",
    fill: "both",
    easing: "linear",
    timeline: Css.scroll("self", "inline"),
  });

export const list = Recipe.make(parts.list, {
  base: Look.merge(
    Motion.animations({ [timelines]: { rest: [fading("right")], [rtl]: [fading("left")] } }),
    Look.make({
      position: "relative",
      isolation: "isolate",
      display: "flex",
      flexShrink: 1,
      justifySelf: "start",
      minInlineSize: 0,
      maxInlineSize: "100%",
      overflowInline: "auto",
      scrollbarWidth: "none",
    }),
    Surface.mask({
      because: "the list fades the tabs scrolled past its edges, which scroll into view whole",
      clip: "no-clip",
      position: Css.xy("-1px", 0),
      repeat: "repeat-y",
      size: Css.xy(Css.plus("100%", "2px"), "100%"),
    }),
  ),
  variants: {
    variant: Recipe.like(variant, {
      // The well of a ToggleGroup, laid out as the list is.
      segment: Look.replace(segments.well, Look.make({ display: "flex", flexShrink: 1 })),
      line: Look.make({
        gap: space.x1,
        paddingBlockStart: 0,
        paddingBlockEnd: below,
        paddingInline: 0,
        borderColor: Forced.as(color.border, "GrayText"),
        borderStyle: "solid",
        borderBlockStartWidth: 0,
        borderBlockEndWidth: "1px",
        borderInlineStartWidth: 0,
        borderInlineEndWidth: 0,
      }),
    }),
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      vertical: Look.make({ flexDirection: "column", alignItems: "stretch" }),
    }),
    size,
  },
  compound: {
    // Beside the panels, the hairline at the list's end edge, and the room before it at the same
    // edge: both are logical, so both turn over on a right-to-left page.
    lineVertical: {
      when: { variant: "line", orientation: "vertical" },
      look: Look.make({
        paddingBlock: 0,
        paddingInlineStart: 0,
        paddingInlineEnd: below,
        borderBlockEndWidth: 0,
        borderInlineEndWidth: "1px",
      }),
    },
  },
});

// --- Tab ---------------------------------------------------------------------------------------

const underline = Css.times(Css.plus(below, "1px"), -1);

export const tab = Recipe.make(ringed, {
  base: Look.merge(focus.ring, control.base, tones.neutral),
  variants: {
    variant: Recipe.like(variant, {
      // A segment is drawn as a ToggleGroup's: its ring inside it, where the next one would
      // cover one outside. Its fill and color are the compounds' below, by whether it is
      // active, and set here too: the types ask them of a case and read no compound.
      segment: Look.merge(
        segments.item,
        focus.inset,
        Look.make({ flexGrow: 1 }),
        Surface.own({ name: "effectUiTabSegment", fill: "transparent", ink: color.fg }),
      ),
      // A line tab is a ghost button with its ring around it.
      line: segments.off,
    }),
    orientation,
    icon,
    size,
    active: Recipe.flag(),
    disabled: disabled,
  },
  compound: {
    segmentIcon: { when: { variant: "segment" }, by: "icon", looks: segmentCaps },
    segmentIdle: {
      when: { variant: "segment", active: false },
      look: segments.off,
    },
    segmentActive: {
      when: { variant: "segment", active: true },
      look: Look.replace(
        segments.on,
        Look.merge(
          Token.theme(layers, {
            edge: { rest: shadow.edgeToneStrong, [indicated]: shadow.none },
          }),
          Focus.inside({
            color: focusColor.ring,
            width: "2px",
            forced: "HighlightText",
            edge: Forced.edge({ color: "ButtonBorder", inside: true }),
          }),
          Surface.own({
            name: "effectUiTabSegmentOn",
            fill: { rest: color.control, [indicated]: "transparent" },
            ink: tone.base,
            forced: Forced.pair("highlight"),
          }),
        ),
      ),
    },
    lineIcon: { when: { variant: "line" }, by: "icon", looks: caps },
    lineVertical: {
      when: { variant: "line", orientation: "vertical" },
      look: Look.make({ justifyContent: "flex-start" }),
    },
    lineActive: {
      when: { variant: "line", active: true },
      look: Look.make({
        color: color.fg,
        "::after": {
          content: Css.str(""),
          position: "absolute",
          insetBlockStart: "auto",
          insetBlockEnd: underline,
          insetInline: 0,
          // A bar drawn by its edge: a pseudo-element paints no fill.
          blockSize: 0,
          borderStyle: "solid",
          borderBlockStartWidth: bar,
          borderBlockEndWidth: 0,
          borderInlineStartWidth: 0,
          borderInlineEndWidth: 0,
          borderColor: {
            rest: Forced.as(color.fg, "CanvasText"),
            [indicated]: Forced.as("transparent", "CanvasText"),
          },
        },
      }),
    },
    lineVerticalActive: {
      when: { variant: "line", orientation: "vertical", active: true },
      look: Look.make({
        "::after": {
          insetBlock: 0,
          insetInlineStart: "auto",
          insetInlineEnd: underline,
          inlineSize: 0,
          blockSize: "auto",
          borderBlockStartWidth: 0,
          borderInlineStartWidth: bar,
        },
      }),
    },
  },
});

// --- Indicator ---------------------------------------------------------------------------------

// effect/ui/kit measures `--active-tab-left` and `-top` from the list's physical edges. The left
// edge is the inline start, and on a right-to-left page the inline end: `left`, in logical names.
const fromLeft = Look.make({
  insetInlineStart: { rest: measured.activeTabLeft, [rtl]: "auto" },
  insetInlineEnd: { [rtl]: measured.activeTabLeft },
});

export const indicator = Recipe.make(parts.indicator, {
  base: Look.merge(
    tones.neutral,
    Look.make({
      mark: indicatorMark,
      position: "absolute",
      zIndex: -1,
      pointerEvents: "none",
      visibility: { [forced]: "hidden" },
    }),
    // effect/ui/kit moves it by the physical properties it measures.
    Motion.transitions(
      Motion.move(Css.props("left", "top", "width", "height"), moves.fast, time.out),
    ),
  ),
  variants: {
    variant: Recipe.like(variant, {
      segment: Look.merge(
        segments.corner,
        fromLeft,
        // It slides under the active tab, whose label lies on it.
        Surface.own({
          name: "effectUiTabIndicator",
          fill: color.control,
          ink: color.fg,
        }),
        Look.make({
          // It lies in the list's well.
          on: [segments.fill],
          insetBlockStart: measured.activeTabTop,
          inlineSize: measured.activeTabWidth,
          blockSize: measured.activeTabHeight,
          boxShadow: shadow.edgeToneStrong,
        }),
      ),
      line: Surface.decor({ fill: color.fg }),
    }),
    orientation,
  },
  compound: {
    line: {
      when: { variant: "line" },
      by: "orientation",
      looks: {
        horizontal: Look.merge(
          fromLeft,
          Look.make({
            insetBlockEnd: "-1px",
            inlineSize: measured.activeTabWidth,
            blockSize: bar,
          }),
        ),
        vertical: Look.make({
          insetBlockStart: measured.activeTabTop,
          insetInlineEnd: "-1px",
          inlineSize: bar,
          blockSize: measured.activeTabHeight,
        }),
      },
    },
  },
});

// --- Panel -------------------------------------------------------------------------------------

export const panel = Recipe.make(parts.panel, {
  base: Look.merge(
    focus.ring,
    // The panel fades in as it shows.
    Focus.shown({ opacity: { [starting]: 0 } }),
    Look.make({
      minInlineSize: 0,
      overflowWrap: "break-word",
      color: color.fg,
      display: { [ending]: "none" },
    }),
    Motion.transitions(Motion.fade("opacity", time.fast, time.out)),
  ),
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      vertical: Look.make({ flexGrow: 1 }),
    }),
  },
});
