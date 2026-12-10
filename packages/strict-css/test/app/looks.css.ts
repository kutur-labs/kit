// A style module: the shared looks Button, Tabs, Popover and Switch draw with, from
// ../../../parity/app/looks.css.ts.
//
// What differs from today's:
// - a value by condition is its branches, keyed by the conditions of ./conds.css.ts;
// - looks are put together with `Look.merge` (no shared key) and `Look.replace` (keys replaced):
//   there is no list and no spread, so nothing is decided by position;
// - a contract names token groups by value;
// - there is no `type Tone = keyof typeof tones`: a recipe gives the type of its props.
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { focused, forced, hover, pressed, reduced, rtl, squircle } from "./conds.css.ts";
import * as Facts from "./facts.ts";
import {
  box,
  color,
  corners,
  device,
  font,
  ground,
  layers,
  palette,
  radius,
  shadow,
  size,
  space,
  time,
  tone,
} from "./tokens.css.ts";

const placed = Facts.popup.vars;

// --- Contracts ---------------------------------------------------------------------------------

/**
 * The token groups a theme sets: a caller's override on an element, and a theme of an element
 * around it. A contract lists them, so a key it refuses a caller may still read them.
 */
export const themes = [palette, corners, tone, box, ground] as const;

/** An element nothing writes on: a caller may set every property. */
export const free = Part.make(Part.noFacts, { tokens: themes });

/** An element whose `boxShadow` holds its edge and its focus ring. */
export const ringed = Part.make(Part.noFacts, { deny: ["boxShadow"], tokens: themes });

/** An element effect/ui/kit places, and hides with a rule any `display` would beat. */
export const positioned = Part.make(Facts.positioner, { deny: ["display"], tokens: themes });

// --- Cases shared by more than one recipe ------------------------------------------------------

export const tones = {
  neutral: Token.theme(tone, { base: palette.fg, on: palette.bg }),
  accent: Token.theme(tone, { base: palette.accent, on: palette.onAccent }),
  danger: Token.theme(tone, { base: palette.danger, on: palette.onDanger }),
};

export const sizes = {
  sm: Token.theme(box, { height: "1.75rem", font: font.sm, line: "1rem", corner: 0.75 }),
  md: Token.theme(box, { height: "2.25rem", font: font.md, line: "1.125rem", corner: 1 }),
  lg: Token.theme(box, { height: "2.75rem", font: "0.9375rem", line: "1.25rem", corner: 1.25 }),
};

// A corner twice: as a circle's radius, and where the browser draws `corner-shape`.
const rounded = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.make({ borderRadius: { rest: round, [squircle]: smooth } });

export const corner = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.merge(rounded(round, smooth), Look.make({ cornerShape: radius.curve }));

const forcedEdge = Look.make({
  outlineColor: Css.system("CanvasText"),
  outlineOffset: "-1px",
  outlineStyle: { rest: "none", [forced]: "solid" },
  outlineWidth: "1px",
});

// The outline of a focusable control with an edge: none at rest, the edge under forced colors
// and the ring while focused there.
const forcedRing = Look.make({
  outlineColor: {
    rest: "transparent",
    [forced]: { rest: Css.system("ButtonBorder"), [focused]: Css.system("Highlight") },
  },
  outlineOffset: { rest: "2px", [forced]: { rest: "-1px", [focused]: "2px" } },
  outlineStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
  outlineWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
});

export const focus = {
  ring: Look.merge(
    Token.theme(layers, {
      edge: shadow.none,
      ring: { rest: shadow.none, [focused]: shadow.ring },
    }),
    Look.make({
      outlineColor: { rest: "transparent", [forced]: Css.system("Highlight") },
      outlineOffset: "2px",
      outlineStyle: { rest: "none", [focused]: "solid" },
      outlineWidth: "2px",
      boxShadow: Css.shadows(layers.ring, layers.edge),
    }),
  ),
  // The ring inside the element, where the next one would cover one outside. It replaces keys
  // of `ring`: `Look.replace(focus.ring, focus.inside)`.
  inside: Look.merge(
    Token.theme(layers, { ring: { rest: shadow.none, [focused]: shadow.ringInside } }),
    Look.make({ outlineOffset: "-2px" }),
  ),
};

export const control = {
  base: Look.merge(
    corner(radius.control, radius.controlSmooth),
    Look.make({
      boxSizing: "border-box",
      display: "inline-flex",
      flexShrink: 0,
      gap: space.gap,
      alignItems: "center",
      justifyContent: "center",
      minInlineSize: size.height,
      minBlockSize: size.height,
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      paddingInline: size.pad,
      borderStyle: "none",
      fontFamily: font.sans,
      fontSize: box.font,
      fontWeight: font.medium,
      lineHeight: box.line,
      textDecorationLine: "none",
      textWrapMode: "nowrap",
      cursor: "pointer",
      userSelect: "none",
      scale: { [pressed]: { rest: 0.98, [focused]: "none" } },
      transitionDuration: { rest: Css.list("0s", "0s", time.instant), [hover]: time.instant },
      transitionProperty: Css.props("backgroundColor", "color", "scale"),
      transitionTimingFunction: time.out,
      position: "relative",
      // A box of the target's size, centred in the element.
      "::before": {
        content: Css.str(""),
        position: "absolute",
        insetBlockStart: "50%",
        insetInlineStart: "50%",
        inlineSize: size.target,
        blockSize: size.target,
        translate: Css.xy("-50%", "-50%"),
      },
    }),
  ),
  disabled: Look.make({ opacity: 0.5, pointerEvents: "none" }),
};

export const caps = {
  start: Look.make({ paddingInlineStart: size.cap, paddingInlineEnd: size.pad }),
  end: Look.make({ paddingInlineStart: size.pad, paddingInlineEnd: size.cap }),
  both: Look.make({ paddingInline: size.cap }),
  only: Look.make({ paddingInline: size.cap }),
};

export const fills = {
  solid: Look.merge(
    Token.theme(layers, { edge: shadow.lift }),
    Look.merge(
      Surface.own({
        name: "looks1",
        fill: { rest: tone.base, [hover]: color.toneHover },
        ink: tone.on,
      }),
      Look.make({ forcedColorAdjust: "none" }),
    ),
  ),
  outline: Look.merge(
    Token.theme(layers, { edge: { rest: shadow.edgeTone, [hover]: shadow.edgeToneStrong } }),
    forcedRing,
    Surface.own({
      name: "looks2",
      fill: { rest: color.control, [hover]: color.toneWash },
      ink: tone.base,
    }),
  ),
  soft: Surface.own({
    name: "looks3",
    fill: { rest: color.toneSoft, [hover]: color.toneSoftHover },
    ink: tone.base,
  }),
  ghost: Surface.own({
    name: "looks4",
    fill: { rest: "transparent", [hover]: color.toneSoft },
    ink: tone.base,
  }),
};

/** A control held down by something else, by fill: a compound with `by: "variant"`. */
export const held = {
  solid: Surface.own({ name: "heldSolid", fill: color.toneHover, ink: tone.on }),
  outline: Look.merge(
    Token.theme(layers, { edge: shadow.edgeToneStrong }),
    Surface.own({ name: "heldOutline", fill: color.toneWash, ink: tone.base }),
  ),
  soft: Surface.own({ name: "heldSoft", fill: color.toneSoftHover, ink: tone.base }),
  ghost: Surface.own({ name: "heldGhost", fill: color.toneSoft, ink: tone.base }),
};

export const surface = {
  raised: Look.merge(
    Token.theme(ground, { fill: { rest: color.raised, [forced]: Css.system("Canvas") } }),
    corner(radius.popup, radius.popupSmooth),
    forcedEdge,
    Look.merge(
      Surface.own({ name: "looks5", fill: color.raised, ink: color.fg }),
      Look.make({
        boxSizing: "border-box",
        borderStyle: "none",
        boxShadow: shadow.popup,
        fontFamily: font.sans,
        fontSize: font.md,
        lineHeight: font.lineMd,
      }),
    ),
  ),
};

export const motion = {
  origin: Look.make({ transformOrigin: placed.transformOrigin }),
  pop: Look.make({
    transitionDuration: time.fast,
    transitionProperty: Css.props("opacity", "scale"),
    transitionTimingFunction: time.out,
  }),
  // Leaving or not yet in.
  away: Look.make({ opacity: 0, scale: { rest: 0.96, [reduced]: "none" } }),
};

const inset = device.segment;

const segmentCorner = Css.max("0px", Css.minus(radius.control, inset));

const segmentCornerSmooth = Css.max("0px", Css.minus(radius.controlSmooth, Css.times(inset, 1.5)));

export const segments = {
  well: Look.merge(
    corner(radius.control, radius.controlSmooth),
    Look.replace(forcedEdge, Look.make({ outlineColor: Css.system("ButtonBorder") })),
    Look.merge(
      Surface.decor({ fill: color.field }),
      Look.make({
        boxSizing: "border-box",
        display: "inline-flex",
        flexShrink: 0,
        gap: 0,
        minBlockSize: size.height,
        paddingBlock: inset,
        paddingInline: inset,
        boxShadow: shadow.edge,
        fontSize: box.font,
        lineHeight: box.line,
      }),
    ),
  ),
  item: Look.merge(
    rounded(segmentCorner, segmentCornerSmooth),
    Look.make({
      minInlineSize: Css.minus(size.height, Css.times(inset, 2)),
      minBlockSize: Css.minus(size.height, Css.times(inset, 2)),
      paddingInline: Css.minus(size.pad, inset),
    }),
  ),
  corner: corner(segmentCorner, segmentCornerSmooth),
  off: Look.make({ color: { rest: color.fgMuted, [hover]: color.fg } }),
  // A pressed segment: the outline fill, with what forced colors ask of a selected item.
  on: Look.merge(
    Look.replace(
      fills.outline,
      Look.merge(
        Surface.own({
          name: "looks6",
          fill: { rest: color.control, [forced]: Css.system("Highlight") },
          ink: { rest: tone.base, [forced]: Css.system("HighlightText") },
        }),
        Look.make({
          outlineColor: {
            rest: "transparent",
            [forced]: { rest: Css.system("ButtonBorder"), [focused]: Css.system("HighlightText") },
          },
        }),
      ),
    ),
    Look.make({ forcedColorAdjust: "none" }),
  ),
};

/** A segment's padding by where its icon is: a compound with `by: "icon"`. */
export const segmentCaps = {
  start: Look.make({
    paddingInlineStart: Css.minus(size.cap, inset),
    paddingInlineEnd: Css.minus(size.pad, inset),
  }),
  end: Look.make({
    paddingInlineStart: Css.minus(size.pad, inset),
    paddingInlineEnd: Css.minus(size.cap, inset),
  }),
  both: Look.make({ paddingInline: Css.minus(size.cap, inset) }),
  only: Look.make({ paddingInline: Css.minus(size.cap, inset) }),
};

const arrowSize = "0.5rem";

const arrowInset = Css.minus("100%", Css.times(arrowSize, 0.5));

export const popup = {
  panel: Look.make({
    position: "relative",
    display: "grid",
    gap: space.x3,
    inlineSize: "max-content",
    maxInlineSize: Css.min("20rem", Css.minus("100vw", "2rem")),
    paddingBlock: space.x4,
    paddingInline: space.x4,
  }),
  title: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: font.md,
    fontWeight: font.semibold,
    lineHeight: font.lineMd,
  }),
  description: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textWrapStyle: "pretty",
  }),
  positioner: Look.make({
    visibility: { [Facts.positioner.states["anchor-hidden"]]: "hidden" },
  }),
  arrow: Look.merge(
    Surface.decor({ fill: "inherit" }),
    Look.make({
      boxSizing: "border-box",
      inlineSize: arrowSize,
      blockSize: arrowSize,
      boxShadow: Css.shadow({
        x: Css.times(device.hair, -1),
        y: Css.times(device.hair, -1),
        color: color.edge,
      }),
      visibility: { [forced]: "hidden" },
      pointerEvents: "none",
    }),
  ),
};

// effect/ui/kit names physical sides. `left` and `right` are written for both directions: the
// start in a left-to-right page and the end in a right-to-left one. The sides are two tables,
// one a contract: effect/ui/kit writes other insets above and below than beside.
export const arrows = {
  block: {
    bottom: Look.make({ insetBlockEnd: arrowInset, rotate: "45deg" }),
    top: Look.make({ insetBlockStart: arrowInset, rotate: "225deg" }),
  },
  inline: {
    left: Look.make({
      insetInlineStart: { rest: arrowInset, [rtl]: "auto" },
      insetInlineEnd: { [rtl]: arrowInset },
      rotate: "135deg",
    }),
    right: Look.make({
      insetInlineEnd: { rest: arrowInset, [rtl]: "auto" },
      insetInlineStart: { [rtl]: arrowInset },
      rotate: "-45deg",
    }),
    "inline-start": Look.make({
      insetInlineStart: arrowInset,
      rotate: { rest: "135deg", [rtl]: "-45deg" },
    }),
    "inline-end": Look.make({
      insetInlineEnd: arrowInset,
      rotate: { rest: "-45deg", [rtl]: "135deg" },
    }),
  },
};
