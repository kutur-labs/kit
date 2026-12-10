// A style module: the looks every component draws from, so that the components read as one
// family: one control box, one edge, one focus ring, one corner, one raised surface, one way in
// and out, one list item, one field. A component's style module adds only what is its own. It
// also holds the contracts of plain elements and the cases recipes share.
//
// The geometry is derived, not chosen per component. An icon's box is the line of the text beside
// it. A control's inline padding at an end that holds an icon is `size.cap`, half of what its
// height leaves around that line, so the icon is concentric with the corner. A label and a
// caption are indented by the same, so they start where the icon does. Edges are shadows, so
// they take no room.
//
// State is a variant of a recipe: a view gives the values effect/ui/kit hands it as props. The
// conditions here are the browser's own (the pointer, the keyboard's focus and media) and the
// few `data-*` states of a part that no view is told.
//
// Looks are put together with `Look.merge` (no shared key) and `Look.replace` (keys replaced),
// so nothing is decided by position. A physical inset (`top`, `left`) is the logical one of a
// horizontal page, with `left` and `right` written for both directions.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { coarse, focused, forced, hover, pressed, reduced, rtl, squircle } from "./conds.css.ts";
import * as Facts from "./facts.css.ts";
import {
  box,
  color,
  corners,
  device,
  font,
  glyph,
  ground,
  layers,
  moves,
  palette,
  pill,
  radius,
  scale,
  shadow,
  size,
  space,
  time,
  tone,
  type,
} from "./tokens.css.ts";

const placed = Facts.popup.vars;

// --- Contracts ---------------------------------------------------------------------------------

/**
 * The token groups a theme sets: a caller's override on an element, and a theme of an element
 * around it. A contract lists them, so a key it refuses a caller may still read them.
 */
export const themes = [palette, corners, scale, type, tone, box, ground] as const;

/** An element nothing writes on: a caller may set every property. */
export const free = Part.make(Part.noFacts, { tokens: themes });

/**
 * An element whose `boxShadow` holds its edge and its focus ring. A caller sets the two layers
 * with a theme of `layers`, and not the shadow.
 */
export const ringed = Part.make(Part.noFacts, { deny: ["boxShadow"], tokens: [...themes, layers] });

/** An element effect/ui/kit places, and hides with a rule any `display` would beat. */
export const positioned = Part.make(Facts.positioner, { deny: ["display"], tokens: themes });

/** A popup in a positioner: it reads what the positioner writes, and a caller may set every property. */
export const floating = Part.make(Facts.popup, { tokens: themes });

/**
 * An arrow: one element, two sets of facts. Each contract denies the insets the other's facts
 * write, so the two allow a caller the same keys and one `style` option serves both.
 */
export const arrowed = {
  block: Part.make(Facts.arrow.block, {
    deny: ["display", "insetBlockStart", "insetBlockEnd"],
    tokens: themes,
  }),
  inline: Part.make(Facts.arrow.inline, {
    deny: ["display", "insetInlineStart", "insetInlineEnd"],
    tokens: themes,
  }),
};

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

// --- Corners, outlines and the focus ring ------------------------------------------------------

// A corner twice: as a circle's radius, and where the browser draws `corner-shape`.
const rounded = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.make({ borderRadius: { rest: round, [squircle]: smooth } });

const cornered = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.merge(rounded(round, smooth), Look.make({ cornerShape: radius.curve }));

// A control that takes no input, by opacity, and what its colors draw then.
const dimmed = Look.make({ opacity: 0.5, pointerEvents: "none" });

const inactive = Look.make({ contrast: Contrast.inactive });

/**
 * A corner of the radius scale, smoothed where the browser draws corner shapes. For an element of
 * your own: the looks below hold theirs.
 */
export const corner = {
  control: cornered(radius.control, radius.controlSmooth),
  item: cornered(radius.item, radius.itemSmooth),
  popup: cornered(radius.popup, radius.popupSmooth),
  card: cornered(radius.card, radius.cardSmooth),
  modal: cornered(radius.modal, radius.modalSmooth),
};

// The edge forced colors draw where a shadow draws it elsewhere: an outline of one pixel inside
// the box, so the box keeps its size. A whole pixel and not `device.hair`: a forced palette is
// for an eye that needs the edge.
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

export const edge = {
  /** For a surface or a mark that takes no focus. */
  forced: forcedEdge,
  /**
   * For a surface the keyboard focuses, such as a virtual list's viewport: the same outline,
   * which turns into the ring, outside the box, while focused.
   */
  focusable: Look.replace(
    forcedRing,
    Look.make({
      outlineColor: {
        rest: "transparent",
        [forced]: { rest: Css.system("CanvasText"), [focused]: Css.system("Highlight") },
      },
    }),
  ),
};

// On every focusable element. The ring is the first layer of the element's shadow: 2px of the
// fill behind the element (`ground.fill`), then 2px of the ring's color, so it follows the
// corner 4px out. Forced colors drop shadows, so there the outline, which is transparent
// elsewhere, is the ring.
const ring = Look.merge(
  Token.theme(layers, { edge: shadow.none, ring: { rest: shadow.none, [focused]: shadow.ring } }),
  Look.make({
    outlineColor: { rest: "transparent", [forced]: Css.system("Highlight") },
    outlineOffset: "2px",
    outlineStyle: { rest: "none", [focused]: "solid" },
    outlineWidth: "2px",
    boxShadow: Css.shadows(layers.ring, layers.edge),
  }),
);

// The ring inside the element, where the next one would cover one outside: what it replaces of
// the ring.
const inset = Look.merge(
  Token.theme(layers, { ring: { rest: shadow.none, [focused]: shadow.ringInside } }),
  Look.make({ outlineOffset: "-2px" }),
);

export const focus = {
  ring,
  /** What `inside` replaces of the ring, for a look that holds the ring already. */
  inset,
  /**
   * The ring inside the box: for an element with no room of its own outside it. That is one a
   * scroller clips (an item of a list) and one that lies in another control's box (a segment in
   * its well, a button in a field's cap).
   */
  inside: Look.replace(ring, inset),
};

// --- Controls ----------------------------------------------------------------------------------

// A box of the target's size, centred in the element. The translate is physical, so the edge it
// moves from is the left one on a right-to-left page too: `left: 50%`, in logical names.
const target = Look.make({
  "::before": {
    content: Css.str(""),
    position: "absolute",
    insetBlockStart: "50%",
    insetInlineStart: { rest: "50%", [rtl]: "auto" },
    insetInlineEnd: { [rtl]: "50%" },
    inlineSize: size.target,
    blockSize: size.target,
    translate: Css.xy("-50%", "-50%"),
  },
});

export const control = {
  // For an element that is positioned: a day of a calendar draws it too.
  target,
  base: Look.merge(
    cornered(radius.control, radius.controlSmooth),
    target,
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
      fontFamily: type.sans,
      fontSize: box.font,
      fontWeight: font.medium,
      lineHeight: box.line,
      textDecorationLine: "none",
      textWrapMode: "nowrap",
      cursor: "pointer",
      userSelect: "none",
      scale: { [pressed]: { rest: 0.98, [focused]: "none" } },
      // The fill fades under reduced motion too; the press's scale does not move there.
      transitionDuration: {
        rest: Css.list("0s", "0s", moves.instant),
        [hover]: Css.list(time.instant, time.instant, moves.instant),
      },
      transitionProperty: Css.props("backgroundColor", "color", "scale"),
      transitionTimingFunction: time.out,
      position: "relative",
    }),
  ),
};

/**
 * A control that takes no input, as a recipe's flag: WCAG 2.2 asks no ratio of its text. It is no
 * look drawn alone, where `Contrast.inactive` would exempt an element that is never disabled.
 */
export const disabled = Recipe.flag(Look.merge(dimmed, inactive));

export const caps = {
  start: Look.make({ paddingInlineStart: size.cap, paddingInlineEnd: size.pad }),
  end: Look.make({ paddingInlineStart: size.pad, paddingInlineEnd: size.cap }),
  both: Look.make({ paddingInline: size.cap }),
  only: Look.make({ paddingInline: size.cap }),
};

// A tone's ink is its base a step darker on a light page, so it reads on the tone's own tint.
// Under forced colors the base is the system's selection color, which draws a fill and no text:
// on a button's own face a label is ButtonText.
const label = { rest: color.toneInk, [forced]: Css.system("ButtonText") };

// Each fill is a control's own surface: its label is its ink, which its icon inherits.
export const fills = {
  solid: Look.merge(
    Token.theme(layers, { edge: shadow.lift }),
    Surface.own({
      name: "solid",
      fill: { rest: tone.base, [hover]: color.toneHover },
      ink: tone.on,
    }),
    Look.make({ forcedColorAdjust: "none" }),
  ),
  outline: Look.merge(
    Token.theme(layers, { edge: { rest: shadow.edgeTone, [hover]: shadow.edgeToneStrong } }),
    forcedRing,
    Surface.own({
      name: "outline",
      fill: { rest: color.control, [hover]: color.toneWash },
      ink: label,
    }),
  ),
  soft: Surface.own({
    name: "soft",
    fill: { rest: color.toneSoft, [hover]: color.toneSoftHover },
    ink: label,
  }),
  ghost: Surface.own({
    name: "ghost",
    fill: { rest: "transparent", [hover]: color.toneSoft },
    ink: label,
  }),
};

/** A control held down by something else, by fill: a compound with `by: "variant"`. */
export const held = {
  // Forced colors keep a solid fill's own colors: there `toneHover` is the tone's system color.
  solid: Surface.own({ name: "heldSolid", fill: color.toneHover, ink: tone.on }),
  outline: Look.merge(
    Token.theme(layers, { edge: shadow.edgeToneStrong }),
    Surface.own({ name: "heldOutline", fill: color.toneWash, ink: label }),
  ),
  soft: Surface.own({ name: "heldSoft", fill: color.toneSoftHover, ink: label }),
  ghost: Surface.own({ name: "heldGhost", fill: color.toneSoft, ink: label }),
};

// --- Fields ------------------------------------------------------------------------------------

// What a field's edge replaces of the ring: a hairline, which the pointer strengthens, and under
// forced colors, which drop it, an outline inside the box.
const fieldEdge = Look.merge(
  Token.theme(layers, { edge: { rest: shadow.edge, [hover]: shadow.edgeStrong } }),
  forcedRing,
);

// What a field's text replaces of a control's: it starts at the cap, where a label over it
// does, at the text's weight, and at a size Safari on a phone does not zoom the page into.
const fieldText = Look.make({
  paddingInline: size.cap,
  fontSize: { rest: box.font, [coarse]: Css.max("1rem", box.font) },
  fontWeight: type.text,
});

// Its fill marks a field at rest, over whatever is behind it: the field's own, which what sets
// its own color in the field names in `on`. A placeholder is as quiet as 4.5:1 allows on it:
// where no look colors one, the engine draws its own grey, which WebKit draws at 2.35:1 on white.
const fieldFill = Surface.own({
  name: "field",
  fill: { rest: color.field, [forced]: Css.system("Canvas") },
  ink: color.fg,
  placeholder: color.fgMuted,
});

export const field = {
  // A field's parts one under the other, a gap apart: its label, its control, its caption. Take
  // a size with it, and the three agree on it.
  root: Look.make({ display: "grid", gap: space.gap, minInlineSize: 0 }),
  // The box of a control that holds a value, with its focus ring: an input.
  box: Look.merge(
    Look.replace(ring, fieldEdge),
    cornered(radius.control, radius.controlSmooth),
    fieldText,
    fieldFill,
    Look.make({
      boxSizing: "border-box",
      minBlockSize: size.height,
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      borderStyle: "none",
      fontFamily: type.sans,
      lineHeight: box.line,
    }),
  ),
  // A pressable control drawn as a field: the trigger of a select.
  control: Look.merge(
    Look.replace(Look.merge(ring, control.base), Look.merge(fieldEdge, fieldText)),
    fieldFill,
  ),
  // The edge a field has under the pointer, kept while its popup shows.
  held: Token.theme(layers, { edge: shadow.edgeStrong }),
  // A field whose value is wrong: its edge and its focus ring take the danger color. Forced
  // colors have no such color, so there the error under the field says it.
  invalid: Token.theme(layers, {
    edge: shadow.edgeInvalid,
    ring: { rest: shadow.none, [focused]: shadow.ringInvalid },
  }),
  // What names a field, over it: indented to where an icon in the field's cap starts, at the
  // size of the field's text and as light. Its color sets it off the caption.
  label: Look.make({
    display: "block",
    paddingInline: size.cap,
    color: color.fg,
    fontSize: box.font,
    fontWeight: type.text,
    lineHeight: box.line,
  }),
  // What explains a field, under it: the label's indent and size, lighter and as low in contrast
  // as 4.5:1 allows. Usually a <p>, whose margin the browser sets.
  caption: Look.make({
    marginBlock: 0,
    marginInline: 0,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
    textWrapStyle: "pretty",
  }),
  // What is wrong with the field, as its caption in the danger color.
  error: Look.make({
    marginBlock: 0,
    marginInline: 0,
    paddingInline: size.cap,
    color: palette.danger,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
    textWrapStyle: "pretty",
  }),
};

// --- Surfaces ----------------------------------------------------------------------------------

/**
 * The surfaces off the page, for `on` of what lies on them: `raised` is a card's, a popup's and a
 * dialog's fill, `subtle` a well's and `hovered` a well's under the pointer, regions what lies on
 * the page may lie on. `field` is a field's own fill, which what lies in a field names.
 * Each answers forced colors with `Canvas`, the page's.
 */
export const surfaces = {
  field: fieldFill,
  raised: Surface.make(ground, {
    name: "raised",
    fill: { rest: color.raised, [forced]: Css.system("Canvas") },
    ink: color.fg,
  }),
  subtle: Surface.make(ground, {
    name: "subtle",
    fill: { rest: color.bgSubtle, [forced]: Css.system("Canvas") },
    ink: { rest: color.fgMuted, [forced]: Css.system("CanvasText") },
  }),
  // A well under the pointer, or under files dragged over it.
  hovered: Surface.make(ground, {
    name: "hovered",
    fill: { rest: color.bgHover, [forced]: Css.system("Canvas") },
    ink: { rest: color.fg, [forced]: Css.system("CanvasText") },
  }),
};

const raised = Look.merge(
  surfaces.raised,
  cornered(radius.popup, radius.popupSmooth),
  forcedEdge,
  Look.make({
    boxSizing: "border-box",
    borderStyle: "none",
    boxShadow: shadow.popup,
    fontFamily: type.sans,
    fontSize: font.md,
    lineHeight: font.lineMd,
  }),
);

export const surface = {
  raised,
  // A raised surface with a modal's corner and shadow.
  modal: Look.replace(
    raised,
    Look.merge(rounded(radius.modal, radius.modalSmooth), Look.make({ boxShadow: shadow.modal })),
  ),
  // A panel in the page's flow: a card. It sets no type, so it reads as the page does.
  card: Look.merge(
    surfaces.raised,
    cornered(radius.card, radius.cardSmooth),
    forcedEdge,
    Look.make({ boxSizing: "border-box", borderStyle: "none", boxShadow: shadow.card }),
  ),
  // Covers the page behind a modal surface. What lies behind a modal surface is not read.
  scrim: Look.merge(
    Surface.decor({ fill: color.scrim }),
    Look.make({ position: "fixed", insetBlock: 0, insetInline: 0 }),
  ),
  // A dialog or a popover the engine would fill: it lies on what is under it.
  topLayer: Look.merge(
    Surface.clear,
    Look.make({
      borderStyle: "none",
      paddingBlock: 0,
      paddingInline: 0,
      overflow: "visible",
      color: "inherit",
    }),
  ),
};

// --- Motion ------------------------------------------------------------------------------------

const pop = Look.make({
  transitionDuration: Css.list(time.fast, moves.fast),
  transitionProperty: Css.props("opacity", "scale"),
  transitionTimingFunction: time.out,
});

/**
 * For a popup a positioner holds: it grows from the point effect/ui/kit names. A look that reads
 * what a part writes is drawn by a recipe made for that part.
 */
export const origin = Look.make({ transformOrigin: placed.transformOrigin });

export const motion = {
  // An element that fades and grows in, and leaves faster than it came: a transition takes the
  // duration of the look it runs to. effect/ui/kit waits for it.
  pop,
  slow: Look.replace(pop, Look.make({ transitionDuration: Css.list(time.slow, moves.slow) })),
  // Leaving or not yet in: three looks, since a recipe's flags own other parts of them.
  hidden: Look.make({ opacity: 0 }),
  shrunk: Look.make({ scale: { rest: 0.96, [reduced]: "none" } }),
  // A scale that does not change: the transition of it, beside the fade, moves nothing.
  unscaled: Look.make({ scale: "none" }),
  // The exit's time: the fade keeps it under reduced motion, and the scale snaps.
  brisk: Look.make({
    transitionDuration: Css.list(time.instant, moves.instant),
    transitionProperty: Css.props("opacity", "scale"),
  }),
  move: Look.make({
    transitionDuration: { rest: time.fast, [reduced]: "0s" },
    transitionTimingFunction: time.out,
  }),
  turn: Look.make({ transitionProperty: Css.props("rotate") }),
  turned: Look.make({ rotate: "180deg" }),
};

// --- Lists -------------------------------------------------------------------------------------

const outdent = Css.times(space.x1, -1);

/**
 * The inside of a popup that holds items: no taller than the room effect/ui/kit measures, and
 * it scrolls what does not fit without moving the page. It hangs its 4px padding out of both
 * sides of its anchor, so an item is as wide as the anchor: its label lies under the anchor's
 * value and its mark under the anchor's.
 */
export const listBox = Look.make({
  display: "flex",
  flexDirection: "column",
  minInlineSize: Css.plus(placed.anchorWidth, Css.times(space.x1, 2)),
  maxBlockSize: placed.availableHeight,
  marginInline: outdent,
  paddingBlock: space.x1,
  paddingInline: space.x1,
  overflowBlock: "auto",
  overscrollBehavior: "contain",
});

const highlightedFill = Surface.own({
  name: "highlighted",
  fill: { rest: color.bgHover, [forced]: Css.system("Highlight") },
  ink: { rest: color.fg, [forced]: Css.system("HighlightText") },
});

export const list = {
  item: Look.merge(
    cornered(radius.item, radius.itemSmooth),
    Look.make({
      display: "flex",
      flexShrink: 0,
      gap: space.gap,
      alignItems: "center",
      minBlockSize: size.item,
      paddingInline: size.cap,
      fontSize: box.font,
      fontWeight: type.text,
      lineHeight: box.line,
      cursor: "default",
      userSelect: "none",
    }),
  ),
  // An item's own fill: what sets its own color in it, as its mark, names it in `on`.
  highlighted: Look.merge(
    highlightedFill,
    Look.make({
      outlineColor: { rest: "transparent", [forced]: Css.system("HighlightText") },
      forcedColorAdjust: "none",
    }),
  ),
  itemText: Look.make({ flexGrow: 1, minInlineSize: 0 }),
  mark: Look.make({
    on: [surfaces.raised, highlightedFill],
    display: "inline-flex",
    flexShrink: 0,
    color: color.fgMuted,
  }),
  markHighlighted: Look.make({ color: { [forced]: Css.system("HighlightText") } }),
  group: Look.make({ display: "flex", flexDirection: "column" }),
  // The items of one row of a grid, side by side.
  row: Look.make({ display: "flex", gap: space.x1 }),
  label: Look.make({
    paddingBlock: space.x1,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
  }),
  separator: Look.merge(
    Surface.decor({ fill: { rest: color.border, [forced]: Css.system("GrayText") } }),
    Look.make({ flexShrink: 0, blockSize: "1px", marginBlock: space.x1, marginInline: outdent }),
  ),
};

// --- Text --------------------------------------------------------------------------------------

export const text = {
  title: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: font.xl,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineXl,
    textWrapStyle: "balance",
  }),
  muted: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
    textWrapStyle: "pretty",
  }),
};

// --- A mark and its label ----------------------------------------------------------------------

// A mark without its corner: a checkbox takes the mark's, and a radio's ring and a switch's
// track are round.
const markBody = Look.merge(
  Look.replace(ring, Look.merge(Token.theme(layers, { edge: shadow.edgeStrong }), forcedRing)),
  Token.theme(tone, { base: palette.accent, on: palette.onAccent }),
  target,
  // Unchecked, the mark is hidden: the box draws nothing to read but its edge.
  Surface.own({
    name: "mark",
    fill: { rest: color.field, [hover]: color.toneSoft },
    ink: tone.on,
    contrast: Contrast.nothing,
  }),
  Look.make({
    position: "relative",
    boxSizing: "border-box",
    display: "inline-grid",
    flexShrink: 0,
    placeItems: "center",
    inlineSize: glyph,
    blockSize: glyph,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderStyle: "none",
    fontSize: box.font,
    lineHeight: box.line,
    cursor: "pointer",
  }),
);

const choiceGroup = Look.make({ display: "flex", flexDirection: "column", minInlineSize: 0 });

/**
 * A checkbox, a radio or a switch with its label. The mark is drawn in the line's box, as an icon
 * is, in the start cap of a row as tall as a control, and its label starts a gap after it. A column
 * of them stands as far apart as a list's items, a mark lies under the icon of a field above it,
 * and a group's heading in `field.label` starts where the marks do.
 */
export const choice = {
  // The rows one under the other.
  group: choiceGroup,
  // The rows side by side, wrapping where they do not fit.
  inline: Look.merge(
    Look.replace(choiceGroup, Look.make({ flexDirection: "row" })),
    Look.make({ flexWrap: "wrap" }),
  ),
  // A mark, the label beside it and a caption under the label. The mark sits on the label's
  // first line, which the row's padding centres in a control's height.
  row: Look.make({
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: Css.tracks(["auto", Css.minmax(0, "1fr")]),
    alignItems: "start",
    columnGap: space.gap,
    minBlockSize: size.height,
    paddingBlock: size.cap,
    paddingInline: size.cap,
    color: color.fg,
    fontFamily: type.sans,
    fontSize: box.font,
    fontWeight: type.text,
    lineHeight: box.line,
  }),
  // The `<label>` that names the mark, beside it.
  label: Look.make({ gridColumnStart: 2, minInlineSize: 0 }),
  // What explains the choice, under its label: quiet by its weight and its color.
  caption: Look.make({
    gridColumnStart: 2,
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontWeight: type.quiet,
    textWrapStyle: "pretty",
  }),
  // A checkbox's box: the line square, with its focus ring. Unchecked, a field's fill inside a
  // hairline at 3:1, the edge WCAG 1.4.11 asks of a control with no other mark; forced colors
  // drop both, so there an outline inside the box is the edge. It draws in the accent: a theme
  // of `tone` gives it another.
  mark: Look.merge(markBody, cornered(radius.mark, radius.markSmooth)),
  // A radio's ring and a switch's track: the mark, round. A circle takes no corner shape.
  round: Look.merge(markBody, Look.make({ borderRadius: pill })),
  // While checked: filled with the tone, as a solid control is. Forced colors keep the fill,
  // which is Highlight there.
  on: Look.merge(
    Surface.own({
      name: "markOn",
      fill: { rest: tone.base, [hover]: color.toneHover },
      ink: tone.on,
      contrast: Contrast.mark,
    }),
    Look.make({ forcedColorAdjust: "none" }),
  ),
  // While checked and not invalid: lit from above, with no hairline.
  lifted: Token.theme(layers, { edge: shadow.lift }),
  // A mark that shows its value and takes no change.
  readOnly: Look.make({ cursor: "default" }),
};

// --- Segments ----------------------------------------------------------------------------------

const well = device.segment;

const segmentCorner = Css.max("0px", Css.minus(radius.control, well));

const segmentCornerSmooth = Css.max("0px", Css.minus(radius.controlSmooth, Css.times(well, 1.5)));

// A well's own fill: its segments, and a tab list's indicator, lie on it.
const wellFill = Surface.own({
  name: "well",
  fill: { rest: color.field, [forced]: Css.system("Canvas") },
  ink: color.fg,
});

export const segments = {
  /** The well's own fill, for `on` of what lies in it. */
  fill: wellFill,
  well: Look.merge(
    cornered(radius.control, radius.controlSmooth),
    Look.replace(forcedEdge, Look.make({ outlineColor: Css.system("ButtonBorder") })),
    wellFill,
    Look.make({
      boxSizing: "border-box",
      display: "inline-flex",
      flexShrink: 0,
      gap: 0,
      minBlockSize: size.height,
      paddingBlock: well,
      paddingInline: well,
      boxShadow: shadow.edge,
      fontSize: box.font,
      lineHeight: box.line,
    }),
  ),
  // The segments one under the other.
  vertical: Look.make({ flexDirection: "column" }),
  item: Look.merge(
    rounded(segmentCorner, segmentCornerSmooth),
    Look.make({
      minInlineSize: Css.minus(size.height, Css.times(well, 2)),
      minBlockSize: Css.minus(size.height, Css.times(well, 2)),
      paddingInline: Css.minus(size.pad, well),
    }),
  ),
  corner: cornered(segmentCorner, segmentCornerSmooth),
  off: Look.replace(
    fills.ghost,
    Surface.own({
      name: "segmentOff",
      fill: { rest: "transparent", [hover]: color.toneSoft },
      ink: { rest: color.fgMuted, [hover]: color.fg },
    }),
  ),
  // A pressed segment: the outline fill, with what forced colors ask of a selected item. Its
  // ring is inside it, in HighlightText on its Highlight: outside, on Canvas, it is white on
  // white under a light palette.
  on: Look.merge(
    Look.replace(
      fills.outline,
      Look.merge(
        Look.make({
          outlineColor: {
            rest: "transparent",
            [forced]: { rest: Css.system("ButtonBorder"), [focused]: Css.system("HighlightText") },
          },
          outlineOffset: "-2px",
        }),
        Surface.own({
          name: "segmentOn",
          fill: { rest: color.control, [forced]: Css.system("Highlight") },
          ink: { rest: tone.base, [forced]: Css.system("HighlightText") },
        }),
      ),
    ),
    Look.make({ forcedColorAdjust: "none" }),
  ),
};

// What forced colors ask of a pressed control: the system's selection colors, as a highlighted
// item takes.
const selection = Surface.own({
  name: "selection",
  fill: { rest: color.toneSoftHover, [forced]: Css.system("Highlight") },
  ink: { rest: color.toneInk, [forced]: Css.system("HighlightText") },
});

/**
 * A toggle while pressed, by fill: a deeper tint than the pointer gives, which the pointer
 * keeps.
 */
export const toggled = {
  outline: Look.merge(
    Look.replace(
      fills.outline,
      Look.merge(Token.theme(layers, { edge: shadow.edgeToneStrong }), selection),
    ),
    Look.make({ forcedColorAdjust: "none" }),
  ),
  ghost: Look.merge(Look.replace(fills.ghost, selection), Look.make({ forcedColorAdjust: "none" })),
};

/** A segment's padding by where its icon is: a compound with `by: "icon"`. */
export const segmentCaps = {
  start: Look.make({
    paddingInlineStart: Css.minus(size.cap, well),
    paddingInlineEnd: Css.minus(size.pad, well),
  }),
  end: Look.make({
    paddingInlineStart: Css.minus(size.pad, well),
    paddingInlineEnd: Css.minus(size.cap, well),
  }),
  both: Look.make({ paddingInline: Css.minus(size.cap, well) }),
  only: Look.make({ paddingInline: Css.minus(size.cap, well) }),
};

// --- The page ----------------------------------------------------------------------------------

// No font size: one on <html> would change what a rem is, and every token with it. No scheme:
// the build states the schemes the app draws on the root (the option `schemes` of the plugin),
// and an app's own choice of one is a case of `Surface.page(ground, { scheme })` on `<html>`.
const pageRoot = Look.merge(
  Surface.page(ground),
  Look.make({
    fontFamily: type.sans,
    // Light text on a dark page reads heavy with subpixel smoothing.
    fontSmoothing: "antialiased",
  }),
);

/**
 * For the page itself. `root` is for `<html>`, through `Style.htmlClass`, alone or as the base
 * of an app's recipe that chooses a scheme: the page's colors and its typeface, which the top
 * layer inherits. `body` is for `<body>`, through `Style.bodyClass`, or for the element an app
 * renders into: the size of its text.
 */
export const page = {
  root: pageRoot,
  body: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: font.md,
    lineHeight: font.lineMd,
  }),
};

// --- Modals ------------------------------------------------------------------------------------

const cornerInset = Css.plus(space.x6, Css.times(Css.minus(font.lineXl, size.height), 0.5));

export const modal = {
  viewport: Look.make({
    position: "fixed",
    insetBlock: 0,
    insetInline: 0,
    display: "grid",
    placeItems: "center",
    paddingBlock: space.x4,
    paddingInline: space.x4,
  }),
  popup: Look.make({
    position: "relative",
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxBlockSize: "100%",
    paddingBlock: space.x6,
    paddingInline: space.x6,
    overflowBlock: "auto",
    overscrollBehavior: "contain",
  }),
  // The title over the description.
  header: Look.make({ display: "grid", gap: space.x1 }),
  // A header's end, kept clear of the corner button.
  clear: Look.make({
    paddingInlineEnd: Css.plus(Css.times(Css.plus(size.height, font.lineXl), 0.5), space.x1),
  }),
  /** A caller's override for a ringed control: the popup's corner. */
  corner: Part.override(
    ringed,
    Look.make({ position: "absolute", insetBlockStart: cornerInset, insetInlineEnd: cornerInset }),
  ),
  footer: Look.make({
    display: "flex",
    flexWrap: "wrap-reverse",
    justifyContent: "flex-end",
    gap: space.x2,
  }),
};

export const modalWidths = {
  sm: Look.make({ maxInlineSize: "24rem" }),
  md: Look.make({ maxInlineSize: "32rem" }),
  lg: Look.make({ maxInlineSize: "44rem" }),
};

// --- Popups ------------------------------------------------------------------------------------

const arrowSize = "0.5rem";

const arrowInset = Css.minus("100%", Css.times(arrowSize, 0.5));

// The entry of a popup effect/ui/kit shows with no transition status: from `gone`'s look to its
// own. Under reduced motion it fades at its open scale.
const appear = Look.keyframes({ from: { opacity: 0, scale: 0.96 } });

const fade = Look.keyframes({ from: { opacity: 0 } });

export const popup = {
  // A tooltip's label and a date picker's popup play this as their popover shows; `gone` is
  // the exit.
  appears: Look.make({
    animationDuration: time.fast,
    animationName: { rest: appear, [reduced]: fade },
    animationTimingFunction: time.out,
  }),
  // While such a popup is closed: the look it leaves to.
  gone: Look.make({
    opacity: 0,
    scale: { rest: 0.96, [reduced]: "none" },
    transitionDuration: Css.list(time.instant, moves.instant),
    transitionProperty: Css.props("opacity", "scale"),
    transitionTimingFunction: time.out,
  }),
  // On the positioner of such a popup, the popover the browser hides the moment the component
  // closes: it stays shown, and in the top layer, for `gone`'s time, so the exit plays.
  kept: Look.make({
    transitionBehavior: "allow-discrete",
    transitionDuration: time.instant,
    transitionProperty: Css.props("display", "overlay"),
  }),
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
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
    textWrapStyle: "pretty",
  }),
  // A change effect/ui/kit marks as instant, such as a popup opened from the keyboard or closed
  // with Escape, skips the fade.
  instant: Look.make({ animationDuration: "0s", transitionDuration: "0s" }),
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

/**
 * On a positioner. The one state its parts object does not carry: effect/ui/kit learns from its
 * mount that the trigger is scrolled out of view and says so with this attribute alone. The
 * popup would otherwise point at nothing.
 */
export const anchored = Look.make({
  visibility: { [Facts.positioner.states["anchor-hidden"]]: "hidden" },
});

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

// --- Bars --------------------------------------------------------------------------------------

const sweep = Look.keyframes({
  from: { marginInlineStart: "-40%" },
  to: { marginInlineStart: "100%" },
});

const breathe = Look.keyframes({ "50%": { opacity: 0.4 } });

export const bar = {
  root: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr"), "auto"]),
    alignItems: "baseline",
    columnGap: space.x3,
    rowGap: space.gap,
    inlineSize: "100%",
    minInlineSize: 0,
    color: color.fg,
    fontFamily: type.sans,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  label: Look.make({ gridColumnStart: 1, minInlineSize: 0, fontWeight: type.text }),
  value: Look.make({
    gridColumnStart: 2,
    color: color.fgMuted,
    fontVariantNumeric: "tabular-nums",
    fontWeight: type.quiet,
    textWrapMode: "nowrap",
  }),
  track: Look.merge(
    forcedEdge,
    Surface.decor({ fill: color.bgHover }),
    Look.make({
      display: "flex",
      gridColumnStart: 1,
      gridColumnEnd: -1,
      blockSize: "0.375rem",
      overflow: "hidden",
      borderRadius: pill,
    }),
  ),
  indicator: Look.merge(
    Surface.decor({ fill: tone.base }),
    Look.make({
      flexShrink: 0,
      borderRadius: "inherit",
      forcedColorAdjust: "none",
      transitionDuration: { rest: time.slow, [reduced]: "0s" },
      // effect/ui/kit writes the indicator's `width` inline: the physical name.
      transitionProperty: Css.props("width"),
      transitionTimingFunction: time.out,
    }),
  ),
  sweeping: Look.make({
    inlineSize: { rest: "40%", [reduced]: "100%" },
    animationDuration: { rest: "1.6s", [reduced]: "2.4s" },
    animationIterationCount: "infinite",
    animationName: { rest: sweep, [reduced]: breathe },
    animationTimingFunction: "ease-in-out",
  }),
};

// --- Rules -------------------------------------------------------------------------------------

/**
 * A hairline between two parts of a page or of a row: Separator's, and a toolbar's. It sets no
 * margin: the room around it is its container's.
 */
export const rule = {
  // Spans its container across its line, whatever a flex or grid container aligns its items to.
  // Forced colors replace the fill, so there it takes the system's color for a quiet line.
  line: Look.merge(
    Surface.decor({ fill: { rest: color.border, [forced]: Css.system("GrayText") } }),
    Look.make({
      flexShrink: 0,
      alignSelf: "stretch",
      justifySelf: "stretch",
      marginBlock: 0,
      marginInline: 0,
      borderStyle: "none",
    }),
  ),
  horizontal: Look.make({ blockSize: "1px" }),
  vertical: Look.make({ inlineSize: "1px" }),
};

// --- Frames ------------------------------------------------------------------------------------

const inside = Cond.focusWithin;

const frameButton = Look.merge(
  Look.replace(
    Look.merge(ring, control.base, tones.neutral, fills.ghost),
    Look.merge(
      caps.only,
      Surface.own({
        name: "frameButton",
        fill: "transparent",
        ink: { rest: color.fgMuted, [hover]: color.fg },
      }),
    ),
  ),
  // It lies in the field's end cap.
  Look.make({ on: [fieldFill] }),
);

/**
 * A field drawn around a borderless input and what goes with it, in one row: an icon, chips, a
 * clear button, a trigger. The box is a field's, with the ring while focus is anywhere inside.
 */
export const frame = {
  box: Look.merge(
    Token.theme(layers, {
      edge: { rest: shadow.edge, [hover]: shadow.edgeStrong },
      ring: { rest: shadow.none, [inside]: shadow.ring },
    }),
    cornered(radius.control, radius.controlSmooth),
    fieldFill,
    Look.make({
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      inlineSize: "100%",
      minInlineSize: 0,
      minBlockSize: size.height,
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      // Text starts at the start cap. A button at the end fills the end cap itself.
      paddingInlineStart: size.cap,
      paddingInlineEnd: 0,
      borderStyle: "none",
      // Forced colors drop the fill and the shadows, so there an outline inside the box is the
      // edge, and the ring while focus is inside.
      outlineColor: {
        rest: "transparent",
        [forced]: { rest: Css.system("ButtonBorder"), [inside]: Css.system("Highlight") },
      },
      outlineOffset: { rest: "2px", [forced]: { rest: "-1px", [inside]: "2px" } },
      outlineStyle: { rest: "none", [inside]: "solid", [forced]: "solid" },
      outlineWidth: { rest: "2px", [forced]: { rest: "1px", [inside]: "2px" } },
      boxShadow: Css.shadows(layers.ring, layers.edge),
      fontFamily: type.sans,
      fontSize: { rest: box.font, [coarse]: Css.max("1rem", box.font) },
      fontWeight: type.text,
      lineHeight: box.line,
      cursor: "text",
    }),
  ),
  // The edge the frame has under the pointer, kept while its popup shows.
  held: Token.theme(layers, { edge: shadow.edgeStrong }),
  // A frame whose value is wrong: its edge and its ring take the danger color.
  invalid: Token.theme(layers, {
    edge: shadow.edgeInvalid,
    ring: { rest: shadow.none, [inside]: shadow.ringInvalid },
  }),
  // The input inside: it draws nothing of its own, so the frame is the field the eye sees. It
  // is as tall as the frame, so the browser centres its line.
  input: Look.merge(
    Surface.own({
      name: "frameInput",
      fill: "transparent",
      ink: "inherit",
      placeholder: color.fgMuted,
    }),
    Look.make({
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      minInlineSize: 0,
      blockSize: size.height,
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      paddingInline: 0,
      borderStyle: "none",
      outlineStyle: "none",
      appearance: "none",
      fontFamily: "inherit",
      fontSize: "inherit",
      fontWeight: "inherit",
      lineHeight: "inherit",
      textOverflow: "ellipsis",
    }),
  ),
  // An icon before the input, in the start cap: the text starts a gap behind it.
  icon: Look.make({
    on: [fieldFill],
    display: "inline-flex",
    flexShrink: 0,
    marginInlineStart: 0,
    marginInlineEnd: space.gap,
    color: color.fgMuted,
  }),
  // The box of a button's glyph, such as a chevron, which `motion.turn` turns.
  mark: Look.make({ display: "inline-flex" }),
  // A ghost button with one icon that shows the pointer by its color alone, as a fill would
  // repaint the field it lies in.
  quiet: frameButton,
  // `quiet` in a frame's end cap, which it fills, so its mark is where an icon would be. It
  // stays on the frame's last line, where the input is.
  button: Look.merge(frameButton, Look.make({ alignSelf: "flex-end" })),
};

/**
 * A clear button's place, kept while there is nothing to clear, so the text's room does not
 * change: out of sight and reach until effect/ui/kit marks it.
 */
export const cleared = Look.make({
  visibility: { rest: "hidden", [Facts.clear.states.visible]: "visible" },
});

// --- Text in a list ----------------------------------------------------------------------------

/** Text a popup of items shows in place of them, or under them. */
export const listText = {
  // What a list says when nothing matches, where the items would be: an item's inset and height,
  // quiet. effect/ui/kit keeps the element, a live region, empty while the list has items, where
  // it takes no room: hidden, it would announce nothing.
  empty: Look.make({
    display: "flex",
    alignItems: "center",
    minBlockSize: { rest: size.item, [Cond.empty]: 0 },
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
  }),
  // A message under the items, such as a count, at a caption's look.
  status: Look.make({
    paddingBlock: { rest: space.x1, [Cond.empty]: 0 },
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
  }),
};

// --- Disclosures -------------------------------------------------------------------------------

/** What Collapsible and Accordion share of a disclosure. */
export const disclosure = {
  // A row as wide as its container: a ghost button with its label at the start, wrapping where
  // it is long, and a chevron in its end cap. Its block padding is the cap, so one line makes
  // the control's height and a second keeps that room. It does not shrink under a press: across
  // a whole row the edges would jump.
  trigger: Look.merge(
    Look.replace(
      Look.merge(ring, control.base, tones.neutral, fills.ghost),
      Look.merge(
        caps.end,
        Look.make({
          justifyContent: "space-between",
          paddingBlock: size.cap,
          textWrapMode: "wrap",
          scale: "none",
        }),
      ),
    ),
    Look.make({ inlineSize: "100%", textAlign: "start" }),
  ),
  // The chevron's box, which turns over while the panel shows.
  icon: Look.merge(list.mark, motion.move, motion.turn),
  // While the panel closes: it leaves faster than it came. The height's transition is movement
  // and snaps under reduced motion; the fade stays.
  leaving: Look.make({
    blockSize: 0,
    opacity: 0,
    transitionDuration: { rest: time.instant, [reduced]: Css.list("0s", time.instant) },
  }),
};

/**
 * A disclosure's panel but for its height, under its trigger, its text where the trigger's label
 * starts: quiet by its weight and its color, as a caption is. effect/ui/kit waits for its
 * transition before it removes the panel.
 *
 * It clips its content along its height alone, so a long word that widened text spacing pushes
 * past its side still shows. It has no block padding, which would keep it from closing to
 * nothing: the room over and under its text is a box of its own at each end.
 *
 * With `hiddenUntilFound`, effect/ui/kit keeps `data-starting-style` on a closed panel and
 * removes it in the browser when find-in-page reveals a match there, before the view renders
 * again. So the first frame's look reads the attribute, and the exit's is a variant.
 */
export const disclosurePanel = Look.make({
  overflowInline: "visible",
  overflowBlock: "clip",
  paddingInline: size.pad,
  color: color.fgMuted,
  fontSize: box.font,
  fontWeight: type.quiet,
  lineHeight: box.line,
  opacity: { [Facts.collapsiblePanel.states["starting-style"]]: 0 },
  transitionDuration: { rest: time.fast, [reduced]: Css.list("0s", time.fast) },
  // effect/ui/kit measures the physical height.
  transitionProperty: Css.props("height", "opacity"),
  transitionTimingFunction: time.out,
  "::before": { content: Css.str(""), display: "block", blockSize: space.x1 },
  "::after": { content: Css.str(""), display: "block", blockSize: space.x4 },
});
