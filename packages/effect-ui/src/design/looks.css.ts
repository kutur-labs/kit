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
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Geometry from "@kutur-kit/strict-css/Geometry";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { segmentLayout } from "../segment-layout.ts";
import { coarse, focused, forced, hover, pressed, reduced, rtl, squircle } from "./conds.css.ts";
import * as Facts from "./facts.css.ts";
import { stray } from "./open-in-sight.css.ts";
import {
  box,
  color,
  corners,
  device,
  focusColor,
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
  textSize,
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

/**
 * The token groups of an element whose `boxShadow` holds its edge and its focus ring: a contract
 * of one denies a caller `boxShadow` and lists `layers`, which sets the two layers in its place.
 */
export const layered = [...themes, layers] as const;

// --- Cases shared by more than one recipe ------------------------------------------------------

export const tones = {
  neutral: Token.theme(tone, { base: palette.fg, on: palette.bg }),
  accent: Token.theme(tone, { base: palette.accent, on: palette.onAccent }),
  danger: Token.theme(tone, { base: palette.danger, on: palette.onDanger }),
};

export const sizes = {
  sm: Token.theme(box, { height: "1.75rem", font: textSize.sm, line: "1rem", corner: 0.75 }),
  md: Token.theme(box, { height: "2.25rem", font: textSize.md, line: "1.125rem", corner: 1 }),
  lg: Token.theme(box, {
    height: "2.75rem",
    font: textSize.control,
    line: "1.25rem",
    corner: 1.25,
  }),
};

// --- Corners, outlines and the focus ring ------------------------------------------------------

// A corner twice: as a circle's radius, and where the browser draws `corner-shape`.
const rounded = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.make({ borderRadius: { rest: round, [squircle]: smooth } });

const cornered = (round: Css.Value<"length">, smooth: Css.Value<"length">) =>
  Look.merge(rounded(round, smooth), Look.make({ cornerShape: radius.curve }));

// A control that takes no input, by opacity, and what its colors draw then. A control takes focus,
// so what fades it is `Focus.shown`'s, which the build reads in each cell of focus.
const dimmed = Look.merge(
  Focus.shown({ opacity: { rest: 0.5, [Cond.focusVisible]: 1 } }),
  Look.make({ pointerEvents: "none" }),
);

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
const forcedEdge = Forced.edge({ color: "CanvasText", inside: true });

// The ring every focusable element takes: 2px of its color, 2px outside the box, under
// `:focus-visible`, which follows the corner. Under forced colors it is CanvasText.
const ringOf = { color: focusColor.ring, width: "2px", gap: "2px" } as const;

// The ring of a focusable control with an edge: the edge, a button's, under forced colors at rest,
// where shadows are dropped, and the ring while focused.
const forcedRing = Focus.ring({
  ...ringOf,
  edge: Forced.edge({ color: "ButtonBorder", inside: true }),
});

export const edge = {
  /** For a surface or a mark that takes no focus. */
  forced: forcedEdge,
  /**
   * For a surface the keyboard focuses, such as a virtual list's viewport: the same edge at rest,
   * and the ring outside the box while focused.
   */
  focusable: Focus.ring({ ...ringOf, edge: forcedEdge }),
};

// On every focusable element: the ring, and the element's edge as its shadow, which a variant
// themes.
const ring = Look.merge(
  Focus.ring(ringOf),
  Token.theme(layers, { edge: shadow.none }),
  Look.make({ boxShadow: layers.edge }),
);

// The ring inside the element, where the next one would cover one outside: what it replaces of
// the ring.
const inset = Focus.inside({ color: focusColor.ring, width: "2px" });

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
    // A press shrinks the control a little, and focus draws it whole.
    Focus.shown({ scale: { [pressed]: { rest: 0.98, [focused]: "none" } } }),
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
      position: "relative",
    }),
    // The fill fades under reduced motion too; the press's scale does not move there.
    Motion.transitions({
      rest: [
        Motion.fade(Css.props("backgroundColor", "color"), "0s", time.out),
        Motion.move("scale", moves.instant, time.out),
      ],
      [hover]: [
        Motion.fade(Css.props("backgroundColor", "color"), time.instant, time.out),
        Motion.move("scale", moves.instant, time.out),
      ],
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
const label = color.toneInk;

// Each fill is a control's own surface: its label is its ink, which its icon inherits.
export const fills = {
  solid: Look.merge(
    Token.theme(layers, { edge: shadow.lift }),
    // Under forced colors a filled control is a selected one: HighlightText on Highlight.
    Surface.own({
      label: "solid",
      fill: { rest: tone.base, [hover]: color.toneHover },
      ink: tone.on,
      forced: Forced.pair("highlight"),
    }),
  ),
  outline: Look.merge(
    Token.theme(layers, { edge: { rest: shadow.edgeTone, [hover]: shadow.edgeToneStrong } }),
    forcedRing,
    Surface.own({
      label: "outline",
      fill: { rest: color.control, [hover]: color.toneWash },
      ink: label,
    }),
  ),
  soft: Surface.own({
    label: "soft",
    fill: { rest: color.toneSoft, [hover]: color.toneSoftHover },
    ink: label,
  }),
  ghost: Surface.own({
    label: "ghost",
    fill: { rest: "transparent", [hover]: color.toneSoft },
    ink: label,
  }),
};

/** A control held down by something else, by fill: a compound with `by: "variant"`. */
export const held = {
  solid: Surface.own({
    label: "heldSolid",
    fill: color.toneHover,
    ink: tone.on,
    forced: Forced.pair("highlight"),
  }),
  outline: Look.merge(
    Token.theme(layers, { edge: shadow.edgeToneStrong }),
    Surface.own({ label: "heldOutline", fill: color.toneWash, ink: label }),
  ),
  soft: Surface.own({ label: "heldSoft", fill: color.toneSoftHover, ink: label }),
  ghost: Surface.own({ label: "heldGhost", fill: color.toneSoft, ink: label }),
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
  fontSize: { rest: box.font, [coarse]: textSize.lg },
  fontWeight: type.text,
});

// Its fill marks a field at rest, over whatever is behind it: the field's own, which what sets
// its own color in the field names in `on`. A placeholder is as quiet as 4.5:1 allows on it:
// where no look colors one, the engine draws its own grey, which WebKit draws at 2.35:1 on white.
const fieldFill = Surface.own({
  label: "field",
  fill: color.field,
  ink: color.fg,
  placeholder: color.fgMuted,
});

// A button in a field's cap: no fill of its own, and a muted mark that darkens under the pointer.
const capFill = Surface.own({
  label: "capButton",
  fill: "transparent",
  ink: { rest: color.fgMuted, [hover]: color.fg },
});

// No fill of its own and the page's text: a segment's at rest, and an input's cap button while
// its popup shows.
const clearInk = Surface.own({ label: "clearInk", fill: "transparent", ink: color.fg });

export const field = {
  // A cap button's surface while its popup shows: the page's text, held as under the pointer.
  capButtonActive: clearInk,
  // The surface of a button in a field's end cap, as an input's clear button and a frame's
  // button draw it: one surface, imported where it is drawn.
  capButton: capFill,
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
  invalid: Look.merge(
    Token.theme(layers, { edge: shadow.edgeInvalid }),
    Token.theme(focusColor, { ring: palette.danger }),
  ),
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
 * Under forced colors the browser draws each in `Canvas`, the page's.
 */
export const surfaces = {
  field: fieldFill,
  raised: Surface.make(ground, {
    label: "raised",
    fill: color.raised,
    ink: color.fg,
  }),
  subtle: Surface.make(ground, {
    label: "subtle",
    fill: color.bgSubtle,
    ink: color.fgMuted,
  }),
  // A well under the pointer, or under files dragged over it.
  hovered: Surface.make(ground, {
    label: "hovered",
    fill: color.bgHover,
    ink: color.fg,
  }),
};

// A popup and a dialog lie over the page as a layer of their own, which their positioner places:
// their far shadow covers what is beside them as the page stacks it, which `on` states.
const raised = Look.merge(
  surfaces.raised,
  cornered(radius.popup, radius.popupSmooth),
  forcedEdge,
  Look.make({
    on: Surface.unknown,
    boxSizing: "border-box",
    borderStyle: "none",
    boxShadow: shadow.popup,
    fontFamily: type.sans,
    fontSize: textSize.md,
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

const pop = Motion.transitions(
  Motion.fade("opacity", time.fast, time.out),
  Motion.move("scale", moves.fast, time.out),
);

/**
 * For a popup a positioner holds: it grows from the point effect/ui/kit names. A look that reads
 * what a part writes is drawn by a recipe made for that part.
 */
export const origin = Look.make({
  transformOrigin: { rest: placed.transformOrigin, [stray]: "center" },
});

/**
 * For a popup that takes the focus: in the middle of the window while its trigger is out of it.
 * effect/ui/kit places a positioner beside the trigger wherever that is, and this takes the popup
 * out of it. The popup's own look adds `position: fixed`, its width and its inline margins, which
 * it also sets at rest.
 */
export const reachable = Look.make({
  insetBlock: { [stray]: 0 },
  insetInline: { [stray]: 0 },
  marginBlock: { [stray]: "auto" },
  blockSize: { [stray]: "fit-content" },
});

export const motion = {
  // An element that fades and grows in, and leaves faster than it came: a transition takes the
  // duration of the look it runs to. effect/ui/kit waits for it.
  pop,
  slow: Motion.transitions(
    Motion.fade("opacity", time.slow, time.out),
    Motion.move("scale", moves.slow, time.out),
  ),
  // Leaving or not yet in: three looks, since a recipe's flags own other parts of them.
  hidden: Look.make({ opacity: 0 }),
  shrunk: Look.make({ scale: { rest: 0.96, [reduced]: "none" } }),
  // A scale that does not change: the transition of it, beside the fade, moves nothing.
  unscaled: Look.make({ scale: "none" }),
  // The exit's time: the fade keeps it under reduced motion, and the scale snaps.
  brisk: Motion.transitions(
    Motion.fade("opacity", time.instant, time.out),
    Motion.move("scale", moves.instant, time.out),
  ),
  // A chevron that turns over.
  turn: Motion.transitions(Motion.move("rotate", moves.fast, time.out)),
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
  position: { [stray]: "fixed" },
  inlineSize: { [stray]: "fit-content" },
  maxBlockSize: { rest: placed.availableHeight, [stray]: Css.minus("100dvh", "2rem") },
  marginInline: { rest: outdent, [stray]: "auto" },
  paddingBlock: space.x1,
  paddingInline: space.x1,
  overflowBlock: "auto",
  overscrollBehavior: "contain",
});

// Under forced colors a highlighted item is HighlightText on Highlight: what lies in it names it in
// `on`, and inherits its text there.
const highlightedFill = Surface.own({
  label: "highlighted",
  fill: color.bgHover,
  ink: color.fg,
  forced: Forced.pair("highlight"),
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
  highlighted: highlightedFill,
  // A highlighted item that takes the keyboard's focus, as a menu's: its ring inside it is the
  // pair's text under forced colors, HighlightText on Highlight.
  highlightedFocused: Look.merge(
    highlightedFill,
    Focus.inside({ color: focusColor.ring, width: "2px", forced: "HighlightText" }),
  ),
  itemText: Look.make({ flexGrow: 1, minInlineSize: 0 }),
  mark: Look.make({
    on: [surfaces.raised, highlightedFill],
    display: "inline-flex",
    flexShrink: 0,
    // Under forced colors the item's own text: HighlightText on a highlighted one.
    color: Forced.as(color.fgMuted, "currentColor"),
  }),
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
    Surface.decor({ fill: Forced.as(color.border, "GrayText") }),
    Look.make({ flexShrink: 0, blockSize: "1px", marginBlock: space.x1, marginInline: outdent }),
  ),
};

// --- Text --------------------------------------------------------------------------------------

export const text = {
  title: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.xl,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineXl,
    textWrapStyle: "balance",
  }),
  muted: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: textSize.md,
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
    label: "mark",
    fill: { rest: color.field, [hover]: color.toneSoft },
    ink: tone.on,
    contrast: Contrast.nothing({ because: "unchecked, the box draws its edge alone" }),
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
  // While checked: filled with the tone, as a solid control is, and HighlightText on Highlight
  // under forced colors.
  on: Surface.own({
    label: "markOn",
    fill: { rest: tone.base, [hover]: color.toneHover },
    ink: tone.on,
    contrast: Contrast.mark,
    forced: Forced.pair("highlight"),
  }),
  // While checked and not invalid: lit from above, with no hairline.
  lifted: Token.theme(layers, { edge: shadow.lift }),
  // A mark that shows its value and takes no change.
  readOnly: Look.make({ cursor: "default" }),
};

// --- Segments ----------------------------------------------------------------------------------

const well = device.segment;

const geometry = Geometry.group({
  ...segmentLayout,
  gap: `${segmentLayout.gap}px`,
  radius: radius.control,
  inset: well,
});

const segmentCorner = geometry.innerRadius;

// Leave room for the inset focus ring when enlarged text consumes the padding.
const segmentPad = Css.max("4px", Css.minus(size.pad, well));

const segmentCornerSmooth = Css.innerRadius(radius.controlSmooth, well);

// A well's own fill: its segments, and a tab list's indicator, lie on it.
const wellFill = Surface.own({
  label: "well",
  fill: color.field,
  ink: color.fg,
});

export const segments = {
  /** The well's own fill, for `on` of what lies in it. */
  fill: wellFill,
  /** A segment's surface: no fill of its own, and the page's text, on the well. */
  clear: clearInk,
  /** A control's fill raised in the well, as a tab list's indicator and a combobox's chip. */
  raised: Surface.own({ label: "raisedControl", fill: color.control, ink: color.fg }),
  well: Look.merge(
    cornered(radius.control, radius.controlSmooth),
    Forced.edge({ color: "ButtonBorder", inside: true }),
    wellFill,
    Look.make({
      boxSizing: "border-box",
      display: "inline-flex",
      flexShrink: 1,
      maxInlineSize: "100%",
      minInlineSize: 0,
      gap: geometry.gap,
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
    Focus.shown({ scale: "none" }),
    Look.make({
      // Let large text grow without fractional lines overflowing the smallest well.
      lineHeight: Css.round("1.25em", "1px"),
      minInlineSize: Css.minus(size.height, Css.times(well, 2)),
      minBlockSize: Css.minus(size.height, Css.times(well, 2)),
      paddingInline: segmentPad,
      paddingBlock: Css.clamp(
        "0px",
        Css.max(Css.minus(size.cap, well), Css.minus("1em", box.font)),
        "2px",
      ),
    }),
  ),
  corner: cornered(segmentCorner, segmentCornerSmooth),
  off: Look.replace(
    fills.ghost,
    Surface.own({
      label: "segmentOff",
      fill: { rest: "transparent", [hover]: color.segmentHover },
      ink: { rest: color.fgMuted, [hover]: color.fg },
    }),
  ),
  // A pressed segment: the outline fill, with what forced colors ask of a selected item. Its
  // ring is inside it, in its own forced text, HighlightText on its Highlight: outside, on
  // Canvas, it is white on white under a light palette.
  on: Look.replace(
    fills.outline,
    Look.merge(
      Focus.inside({
        color: focusColor.ring,
        width: "2px",
        forced: "HighlightText",
        edge: Forced.edge({ color: "ButtonBorder", inside: true }),
      }),
      Surface.own({
        label: "segmentOn",
        fill: color.control,
        ink: tone.base,
        forced: Forced.pair("highlight"),
      }),
    ),
  ),
};

// What forced colors ask of a pressed control: the system's selection colors, as a highlighted
// item takes.
const selection = Surface.own({
  label: "selection",
  fill: color.toneSoftHover,
  ink: color.toneInk,
  forced: Forced.pair("highlight"),
});

/**
 * A toggle while pressed, by fill: a deeper tint than the pointer gives, which the pointer
 * keeps.
 */
export const toggled = {
  outline: Look.replace(
    fills.outline,
    Look.merge(Token.theme(layers, { edge: shadow.edgeToneStrong }), selection),
  ),
  ghost: Look.replace(fills.ghost, selection),
};

/** A segment's padding by where its icon is: a compound with `by: "icon"`. */
export const segmentCaps = {
  start: Look.make({
    paddingInlineStart: Css.minus(size.cap, well),
    paddingInlineEnd: segmentPad,
  }),
  end: Look.make({
    paddingInlineStart: segmentPad,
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
    fontSize: textSize.md,
    lineHeight: font.lineMd,
  }),
};

// --- Modals ------------------------------------------------------------------------------------

const cornerInset = Css.plus(space.x6, Css.times(Css.minus(font.lineXl, size.height), 0.5));

export const modal = {
  // A box taken out of the flow with no fill names what it lies on: the page and what is on it,
  // which what lies in it is read over (S1.3).
  viewport: Look.make({
    on: [ground],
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
  /**
   * Where a button stands in the popup's corner: a dialog's and a drawer's close button. A box
   * taken out of the flow names what it lies on: the popup's raised surface.
   */
  corner: Look.make({
    on: [surfaces.raised],
    position: "absolute",
    insetBlockStart: cornerInset,
    insetInlineEnd: cornerInset,
  }),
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
const fade = Motion.keyframes({ from: { opacity: 0 } });

const appear = Motion.keyframes({ from: { opacity: 0, scale: 0.96 } }, { reduced: fade });

export const popup = {
  // A tooltip's label and a date picker's popup play this as their popover shows; `gone` is
  // the exit.
  appears: Motion.animations(Motion.animate(appear, { duration: time.fast, easing: time.out })),
  // While such a popup is closed: the look it leaves to.
  gone: Look.merge(
    Look.make({ opacity: 0, scale: { rest: 0.96, [reduced]: "none" } }),
    Motion.transitions(
      Motion.fade("opacity", time.instant, time.out),
      Motion.move("scale", moves.instant, time.out),
    ),
  ),
  // On the positioner of such a popup, the popover the browser hides the moment the component
  // closes: it stays shown, and in the top layer, for `gone`'s time, so the exit plays.
  kept: Motion.transitions(Motion.discrete(Css.props("display", "overlay"), time.instant)),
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
    fontSize: textSize.md,
    fontWeight: font.semibold,
    lineHeight: font.lineMd,
  }),
  description: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: textSize.md,
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
    textWrapStyle: "pretty",
  }),
  // A change effect/ui/kit marks as instant, such as a popup opened from the keyboard or closed
  // with Escape, skips the fade.
  instant: Look.merge(Motion.animations.none, Motion.transitions.none),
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
 * On the positioner of a popup that only shows something, as a tooltip or a preview card. The one
 * state its parts object does not carry: effect/ui/kit learns from its mount that the trigger is
 * scrolled out of view and says so with this attribute alone. The popup would otherwise point at
 * nothing. What is hidden loses the focus for good, so one that holds it stays, and a popup that
 * takes it as it opens is never drawn with this.
 */
export const anchored = Look.make({
  visibility: {
    [Cond.and(Facts.positioner.states["anchor-hidden"], Cond.not(Cond.focusWithin))]: "hidden",
  },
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

const breathe = Motion.keyframes({ "50%": { opacity: 0.4 } });

// Under reduced motion the bar breathes in place of the sweep.
const sweep = Motion.keyframes(
  { from: { marginInlineStart: "-40%" }, to: { marginInlineStart: "100%" } },
  { reduced: breathe },
);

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
    Surface.decor({ fill: Forced.as(tone.base, "Highlight") }),
    Look.make({ flexShrink: 0, borderRadius: "inherit" }),
    // effect/ui/kit writes the indicator's `width` inline: the physical name.
    Motion.transitions(Motion.move("width", moves.slow, time.out)),
  ),
  // The indicator while it sweeps: a decor too, whose fade under reduced motion holds no text.
  sweeping: Look.merge(
    Surface.decor({ opacity: 1 }),
    Look.make({ inlineSize: { rest: "40%", [reduced]: "100%" } }),
    Motion.animations(
      Motion.animate(sweep, {
        duration: { rest: "1.6s", [reduced]: "2.4s" },
        iterations: "infinite",
        easing: "ease-in-out",
      }),
    ),
  ),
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
    Surface.decor({ fill: Forced.as(color.border, "GrayText") }),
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

const frameButton = Look.merge(
  Look.replace(
    Look.merge(ring, control.base, tones.neutral, fills.ghost),
    Look.merge(caps.only, capFill),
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
    Token.theme(layers, { edge: { rest: shadow.edge, [hover]: shadow.edgeStrong } }),
    // The ring while focus is anywhere inside, and under forced colors, which drop the fill and
    // the shadows, an edge inside the box at rest.
    Focus.within({
      ...ringOf,
      when: "focus-within",
      edge: Forced.edge({ color: "ButtonBorder", inside: true }),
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
      boxShadow: layers.edge,
      fontFamily: type.sans,
      fontSize: { rest: box.font, [coarse]: textSize.lg },
      fontWeight: type.text,
      lineHeight: box.line,
      cursor: "text",
    }),
  ),
  // The edge the frame has under the pointer, kept while its popup shows.
  held: Token.theme(layers, { edge: shadow.edgeStrong }),
  // A frame whose value is wrong: its edge and its ring take the danger color.
  invalid: Look.merge(
    Token.theme(layers, { edge: shadow.edgeInvalid }),
    Token.theme(focusColor, { ring: palette.danger }),
  ),
  // The input inside: it draws nothing of its own, so the frame is the field the eye sees. It
  // is as tall as the frame, so the browser centres its line. Its ring is the frame's:
  // `Style.on` names the frame with `focus: { within }`.
  input: Look.merge(
    Focus.delegated,
    Surface.own({
      label: "frameInput",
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
        Focus.shown({ scale: "none" }),
        Look.make({
          justifyContent: "space-between",
          paddingBlock: size.cap,
          textWrapMode: "wrap",
        }),
      ),
    ),
    Look.make({ inlineSize: "100%", textAlign: "start" }),
  ),
  // The chevron's box, which turns over while the panel shows.
  icon: Look.merge(list.mark, motion.turn),
  // While the panel closes: it leaves faster than it came. The height's transition is movement
  // and snaps under reduced motion; the fade stays.
  leaving: Look.merge(
    Look.make({ blockSize: 0, opacity: 0 }),
    Motion.transitions(
      Motion.move("height", moves.instant, time.out),
      Motion.fade("opacity", time.instant, time.out),
    ),
  ),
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
export const disclosurePanel = Look.merge(
  Look.make({
    overflowInline: "visible",
    overflowBlock: "clip",
    paddingInline: size.pad,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
    opacity: { [Facts.collapsiblePanel.states["starting-style"]]: 0 },
    "::before": { content: Css.str(""), display: "block", blockSize: space.x1 },
    "::after": { content: Css.str(""), display: "block", blockSize: space.x4 },
  }),
  // effect/ui/kit measures the physical height.
  Motion.transitions(
    Motion.move("height", moves.fast, time.out),
    Motion.fade("opacity", time.fast, time.out),
  ),
);
