import * as Cond from "../../../src/Cond.ts";
// A style module: everything Tabs's five elements can be drawn with, a recipe each.
import * as Css from "../../../src/Css.ts";
import * as Focus from "../../../src/Focus.ts";
import * as Forced from "../../../src/Forced.ts";
import * as Look from "../../../src/Look.ts";
import * as Motion from "../../../src/Motion.ts";
import * as Part from "../../../src/Part.ts";
import * as Recipe from "../../../src/Recipe.ts";
import * as Surface from "../../../src/Surface.ts";
import * as Token from "../../../src/Token.ts";
import { forced, hover, rtl } from "../conds.css.ts";
import * as Facts from "../facts.ts";
import {
  caps,
  control,
  fills,
  focus,
  free,
  ringed,
  segmentCaps,
  segments,
  sizes,
  themes,
  tones,
} from "../looks.css.ts";
import { color, focusColor, layers, moves, shadow, space, time, tone } from "../tokens.css.ts";

const below = space.x1;

const bar = "2px";

const fade = "1.5rem";

/**
 * On a Tabs indicator, so the active tab leaves its mark to the indicator once effect/ui/kit has
 * measured it and shows it.
 */
const indicatorMark = Cond.mark("tabsIndicator");

// A shown indicator beside the active tab takes its mark over, where forced colors do not hide
// it. It says `not(forced)`, so it and `forced` never both hold: a property may name both.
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

const icon = Recipe.optional(Recipe.literals(["start", "end", "both", "only"]));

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
    Motion.animations({ [timelines]: { rest: [fading("right")], [rtl]: [fading("left")] } }),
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
    // Beside the panels, the hairline at the list's end edge. `padding-inline` under
    // `:dir(rtl)` with its values turned over is the physical right side in both directions.
    lineVertical: {
      when: { variant: "line", orientation: "vertical" },
      look: Look.make({
        paddingBlock: 0,
        paddingInlineStart: { rest: 0, [rtl]: below },
        paddingInlineEnd: { rest: below, [rtl]: 0 },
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
        focus.inside,
        Look.merge(
          Surface.own({ label: "tabs1", fill: "transparent", ink: color.fg }),
          Look.make({ flexGrow: 1 }),
        ),
      ),
      // A line tab is a ghost button with its ring around it.
      line: Look.replace(
        fills.ghost,
        Look.make({ color: { rest: color.fgMuted, [hover]: color.fg } }),
      ),
    }),
    orientation,
    icon,
    size,
    active: Recipe.flag(),
    disabled: Recipe.flag(control.disabled),
  },
  compound: {
    segmentIcon: { when: { variant: "segment" }, by: "icon", looks: segmentCaps },
    segmentIdle: {
      when: { variant: "segment", active: false },
      look: Look.replace(fills.ghost, segments.off),
    },
    segmentActive: {
      when: { variant: "segment", active: true },
      look: Look.replace(
        segments.on,
        Look.merge(
          Token.theme(layers, {
            edge: { rest: shadow.edgeToneStrong, [indicated]: shadow.none },
          }),
          // The outline fill's ring is outside; a segment's stays inside.
          Focus.inside({
            color: focusColor.ring,
            width: "2px",
            forced: "HighlightText",
            edge: Forced.edge({ color: "ButtonBorder", inside: true }),
          }),
          Surface.own({
            label: "tabSegmentOn",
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
        "::after": Look.merge(
          Surface.decor({
            fill: {
              rest: Forced.as(color.fg, "CanvasText"),
              [indicated]: Forced.as("transparent", "CanvasText"),
            },
          }),
          Look.make({
            content: Css.str(""),
            position: "absolute",
            insetBlockStart: "auto",
            insetBlockEnd: underline,
            insetInline: 0,
            blockSize: bar,
          }),
        ),
      }),
    },
    lineVerticalActive: {
      when: { variant: "line", orientation: "vertical", active: true },
      look: Look.make({
        "::after": {
          insetBlock: 0,
          insetInlineStart: { rest: "auto", [rtl]: underline },
          insetInlineEnd: { rest: underline, [rtl]: "auto" },
          inlineSize: bar,
          blockSize: "auto",
        },
      }),
    },
  },
});

// --- Indicator ---------------------------------------------------------------------------------

// effect/ui/kit measures `--active-tab-left` and `-top` from the list's physical edges: the
// logical insets here hold on a left-to-right page alone.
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
        Look.merge(
          Surface.decor({ fill: color.control }),
          Look.make({
            insetBlockStart: measured.activeTabTop,
            insetInlineStart: measured.activeTabLeft,
            inlineSize: measured.activeTabWidth,
            blockSize: measured.activeTabHeight,
            boxShadow: shadow.edgeToneStrong,
          }),
        ),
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
        horizontal: Look.make({
          insetBlockEnd: "-1px",
          insetInlineStart: measured.activeTabLeft,
          inlineSize: measured.activeTabWidth,
          blockSize: bar,
        }),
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
    Look.make({
      minInlineSize: 0,
      overflowWrap: "break-word",
      color: color.fg,
      opacity: { [starting]: 0 },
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
