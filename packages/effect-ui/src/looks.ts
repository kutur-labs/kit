// The looks every component draws from, so that forty components read as one family: one control
// box, one edge, one focus ring, one corner, one raised surface, one way in and out, one list
// item, one field. A component's module adds only what is its own.
//
// The geometry is derived, not chosen per component. An icon's box is the line of the text beside
// it. A control's inline padding at an end that holds an icon is `size.cap`, half of what its
// height leaves around that line, so the icon is concentric with the corner. A label and a
// caption are indented by the same, so they start where the icon does. Edges are shadows, so
// they take no room.
//
// State is never a selector here. A component passes `state && look` to `stylex.attrs`, from the
// values @effect/ui-kit hands its view, and StyleX replaces a property with all its conditions:
// a state look's `backgroundColor` removes the resting look's hover with it. So the order of the
// arguments is the only precedence rule, and the conditions below are the browser's own: the
// pointer, the keyboard's focus and media.
import * as stylex from "@stylexjs/stylex";

import {
  box,
  color,
  device,
  font,
  layers,
  palette,
  radius,
  shadow,
  size,
  space,
  time,
  tone,
} from "./tokens.stylex.ts";

/** The tone of a control: sets the two colors its variant draws with, on the control itself. */
export const tones = stylex.create({
  neutral: { [tone.base]: palette.fg, [tone.on]: palette.bg },
  accent: { [tone.base]: palette.accent, [tone.on]: palette.onAccent },
  danger: { [tone.base]: palette.danger, [tone.on]: palette.onDanger },
});

export type Tone = keyof typeof tones;

/**
 * The three sizes every control comes in: 28, 36 and 44px tall, times the theme's density, which
 * draws them at 24, 32 and 38px unless a theme sets another. Each sets `box`, which a control
 * reads, on the control or on an element around several: a field's root, a toolbar. A finger gets
 * at least 44px whatever the size.
 */
export const sizes = stylex.create({
  sm: {
    [box.height]: "1.75rem",
    [box.font]: font.sm,
    [box.line]: "1rem",
    [box.corner]: "0.75",
  },
  md: {
    [box.height]: "2.25rem",
    [box.font]: font.md,
    [box.line]: "1.125rem",
    [box.corner]: "1",
  },
  lg: {
    [box.height]: "2.75rem",
    [box.font]: "0.9375rem",
    [box.line]: "1.25rem",
    [box.corner]: "1.25",
  },
});

export type Size = keyof typeof sizes;

/**
 * A corner of the radius scale, smoothed where the browser draws corner shapes. For an element of
 * your own: the looks below hold theirs. Never write a `borderRadius` beside one.
 */
export const corner = stylex.create({
  control: {
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
  },
  item: {
    borderRadius: { default: radius.item, "@supports (corner-shape: squircle)": radius.itemSmooth },
    cornerShape: radius.curve,
  },
  popup: {
    borderRadius: {
      default: radius.popup,
      "@supports (corner-shape: squircle)": radius.popupSmooth,
    },
    cornerShape: radius.curve,
  },
  card: {
    borderRadius: { default: radius.card, "@supports (corner-shape: squircle)": radius.cardSmooth },
    cornerShape: radius.curve,
  },
  modal: {
    borderRadius: {
      default: radius.modal,
      "@supports (corner-shape: squircle)": radius.modalSmooth,
    },
    cornerShape: radius.curve,
  },
});

/**
 * The edge forced colors draw where a shadow draws it elsewhere: an outline of one pixel inside
 * the box, so the box keeps its size. For a surface or a mark that takes no focus; a focusable
 * element's look turns the same outline into its ring. A whole pixel and not `device.hair`: a
 * forced palette is for an eye that needs the edge.
 */
const forcedEdge = {
  outlineColor: "CanvasText",
  outlineOffset: -1,
  outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
  outlineWidth: 1,
} as const;

export const edge = stylex.create({
  forced: forcedEdge,
  // In place of `forced`, after `focus.ring`, on a surface the keyboard focuses (a virtual list's
  // viewport, a menubar before it has found its triggers): the same outline, which turns into
  // the ring, outside the box, while focused. Under forced colors that outside ring holds even
  // after `focus.inside`: they paint every fill Canvas, so its gap shows the page's color.
  focusable: {
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "CanvasText", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
  },
});

export const focus = stylex.create({
  // On every focusable element, before the look that sets its edge. The ring is the first layer
  // of the element's shadow: 2px of the fill behind the element (`layers.surface`), then 2px of
  // the ring's color, so it follows the corner 4px out. `layers.ring` alone holds
  // ':focus-visible': StyleX 0.19 ranks it below ':hover', so a ring on a property a hover also
  // sets would not show. Forced colors drop shadows, so there the outline, which is transparent
  // elsewhere, is the ring.
  ring: {
    [layers.edge]: shadow.none,
    [layers.ring]: { default: shadow.none, ":focus-visible": shadow.ring },
    outlineColor: { default: "transparent", "@media (forced-colors: active)": "Highlight" },
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    boxShadow: `${layers.ring}, ${layers.edge}`,
  },
  // After `ring`, inside the box: for an element with no room of its own outside it. That is
  // one a scroller clips (an item of a list, a scroll area's viewport) and one that lies in
  // another control's box (a segment in its well, a button in a field's cap, a chip in a frame),
  // where a ring outside would lie over its neighbour or over the control's own edge.
  inside: {
    [layers.ring]: { default: shadow.none, ":focus-visible": shadow.ringInside },
    outlineOffset: -2,
  },
  // In place of `ring`, on an element whose focus is on a hidden input inside it, such as a
  // slider's thumb: the same ring, while that input has the keyboard's focus.
  within: {
    [layers.edge]: shadow.none,
    [layers.ring]: { default: shadow.none, ":has(:focus-visible)": shadow.ring },
    outlineColor: { default: "transparent", "@media (forced-colors: active)": "Highlight" },
    outlineOffset: 2,
    outlineStyle: { default: "none", ":has(:focus-visible)": "solid" },
    outlineWidth: 2,
    boxShadow: `${layers.ring}, ${layers.edge}`,
  },
});

export const control = stylex.create({
  // The box of every pressable control: a button, a trigger, a toggle, a tab. As tall as its
  // size and that wide at least, with a label's inset at both ends. Take `caps` after it for an
  // end that holds an icon.
  base: {
    boxSizing: "border-box",
    display: "inline-flex",
    flexShrink: 0,
    gap: space.gap,
    alignItems: "center",
    justifyContent: "center",
    minInlineSize: size.height,
    minBlockSize: size.height,
    margin: 0,
    paddingBlock: 0,
    paddingInline: size.pad,
    borderStyle: "none",
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
    fontFamily: font.sans,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
    textDecorationLine: "none",
    whiteSpace: "nowrap",
    cursor: "pointer",
    userSelect: "none",
    // A pointer press shrinks the control a little. Space on a focused control also matches
    // :active, so :focus-visible, which a pointer press does not set, leaves the keyboard out.
    scale: {
      default: null,
      ":active": {
        default: null,
        "@media (prefers-reduced-motion: no-preference)": {
          default: 0.98,
          ":focus-visible": "none",
        },
      },
    },
    // Colors ease in under the pointer and snap back: a resting control that transitioned its
    // colors would fade them on every scheme or theme switch too. The shadow never eases, so the
    // focus ring shows at once.
    transitionDuration: {
      default: `0s, 0s, ${time.instant}`,
      ":hover": { default: null, "@media (hover: hover)": time.instant },
    },
    transitionProperty: "background-color, color, scale",
    transitionTimingFunction: time.out,
    // Round corners take the pointer from the corners of a control's target where the control is
    // no larger than it: under a finger, and under a mouse in a round, dense theme. A box of the
    // target's size, inside the control, takes the pointer for it.
    position: "relative",
    "::before": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "50%",
      inlineSize: size.target,
      blockSize: size.target,
      translate: "-50% -50%",
    },
  },
  // Dimmed, and it takes no pointer: @effect/ui-kit keeps some disabled controls hoverable,
  // through aria-disabled, and without the pointer no hover style shows on them, an app's included.
  disabled: { opacity: 0.5, pointerEvents: "none" },
});

/**
 * After `control.base`, where an end of the control holds an icon: that end's padding is the
 * cap, so the icon is concentric with the corner, and an icon alone makes a square.
 */
export const caps = stylex.create({
  start: { paddingInline: `${size.cap} ${size.pad}` },
  end: { paddingInline: `${size.pad} ${size.cap}` },
  both: { paddingInline: size.cap },
  // One icon and no label. Name the control with `aria-label`.
  only: { paddingInline: size.cap },
});

/** Which ends of a control hold an icon. */
export type Caps = keyof typeof caps;

/**
 * How a control is drawn, from its tone. The same four for every pressable control. Touch
 * browsers keep :hover on the last element tapped, so a hover style sits under (hover: hover).
 */
export const variants = stylex.create({
  // Filled with the tone, and lit from above. Forced colors keep the fill: the palette is system
  // colors there.
  solid: {
    [layers.edge]: shadow.lift,
    backgroundColor: {
      default: tone.base,
      ":hover": { default: null, "@media (hover: hover)": color.toneHover },
    },
    color: tone.on,
    forcedColorAdjust: "none",
  },
  // A hairline in the tone, which the pointer strengthens. Forced colors drop it with every
  // shadow, so there an outline inside the box is the edge, and the ring while focused.
  outline: {
    [layers.edge]: {
      default: shadow.edgeTone,
      ":hover": { default: null, "@media (hover: hover)": shadow.edgeToneStrong },
    },
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "ButtonBorder", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: {
      default: color.control,
      ":hover": { default: null, "@media (hover: hover)": color.toneWash },
    },
    color: tone.base,
  },
  // A tint of the tone.
  soft: {
    backgroundColor: {
      default: color.toneSoft,
      ":hover": { default: null, "@media (hover: hover)": color.toneSoftHover },
    },
    color: tone.base,
  },
  // The label alone, tinted only under the pointer.
  ghost: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.toneSoft },
    },
    color: tone.base,
  },
});

export type Variant = keyof typeof variants;

/**
 * A variant's look under the pointer, kept: for the trigger of an open popup and a pressed
 * toggle. One per variant, after it in the call, so it replaces the property with its hover.
 */
export const held = stylex.create({
  solid: { backgroundColor: color.toneHover },
  outline: { [layers.edge]: shadow.edgeToneStrong, backgroundColor: color.toneWash },
  soft: { backgroundColor: color.toneSoftHover },
  ghost: { backgroundColor: color.toneSoft },
});

export const field = stylex.create({
  // A field's parts one under the other, a gap apart: its label, its control, its caption. Take
  // a size with it, and the three agree on it.
  root: { display: "grid", gap: space.gap, minInlineSize: 0 },
  // The box of a control that holds a value: an input, the trigger of a select or a combobox.
  // After `focus.ring`. Its fill marks it at rest and its edge is a hairline, which the pointer
  // strengthens. Forced colors drop both, so there an outline inside the box is the edge. Text
  // in it starts at the cap, where a label over it does.
  box: {
    [layers.edge]: {
      default: shadow.edge,
      ":hover": { default: null, "@media (hover: hover)": shadow.edgeStrong },
    },
    boxSizing: "border-box",
    minBlockSize: size.height,
    margin: 0,
    paddingBlock: 0,
    paddingInline: size.cap,
    borderStyle: "none",
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "ButtonBorder", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: color.field,
    color: color.fg,
    fontFamily: font.sans,
    // Safari on a phone zooms the page into a field whose text is under 16px.
    fontSize: { default: box.font, "@media (pointer: coarse)": `max(1rem, ${box.font})` },
    fontWeight: font.text,
    lineHeight: box.line,
  },
  // After `box`: the edge it has under the pointer, kept while its popup shows.
  held: { [layers.edge]: shadow.edgeStrong },
  // After `box`, for a field whose value is wrong: its edge and its focus ring take the danger
  // color. Forced colors have no such color, so there the error under the field says it.
  invalid: {
    [layers.edge]: shadow.edgeInvalid,
    [layers.ring]: { default: shadow.none, ":focus-visible": shadow.ringInvalid },
  },
  // What names a field, over it: indented to where an icon in the field's cap starts, at the
  // size of the field's text and as light. Its color sets it off the caption.
  label: {
    display: "block",
    paddingInline: size.cap,
    color: color.fg,
    fontSize: box.font,
    fontWeight: font.text,
    lineHeight: box.line,
  },
  // What explains a field, under it: the label's indent and size, lighter and as low in contrast
  // as 4.5:1 allows. Usually a <p>, whose margin the browser sets.
  caption: {
    margin: 0,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
    textWrap: "pretty",
  },
  // After `caption`: what is wrong with the field.
  error: { color: palette.danger },
});

// Each surface names its fill in `layers.surface` as it paints it, so the focus ring of what it
// holds leaves a gap of that fill and not of the page's. An app's own surface does the same:
// `{ [layers.surface]: color.bgSubtle, backgroundColor: color.bgSubtle }`.
export const surface = stylex.create({
  // A floating panel beside its anchor. It may open over any part of the page, so it sets its
  // own colors and type. The shadow's hairline is its edge; forced colors drop shadows, so there
  // an outline inside the box is.
  raised: {
    [layers.surface]: color.raised,
    boxSizing: "border-box",
    borderStyle: "none",
    borderRadius: {
      default: radius.popup,
      "@supports (corner-shape: squircle)": radius.popupSmooth,
    },
    cornerShape: radius.curve,
    ...forcedEdge,
    backgroundColor: color.raised,
    boxShadow: shadow.popup,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
  // After `raised`, for a panel over a scrim: rounder, and farther off the page.
  modal: {
    borderRadius: {
      default: radius.modal,
      "@supports (corner-shape: squircle)": radius.modalSmooth,
    },
    boxShadow: shadow.modal,
  },
  // A panel in the page's flow: a card. It sets no type, so it reads as the page does.
  card: {
    [layers.surface]: color.raised,
    boxSizing: "border-box",
    borderStyle: "none",
    borderRadius: { default: radius.card, "@supports (corner-shape: squircle)": radius.cardSmooth },
    cornerShape: radius.curve,
    ...forcedEdge,
    backgroundColor: color.raised,
    boxShadow: shadow.card,
  },
  // Covers the page behind a modal surface.
  scrim: { position: "fixed", inset: 0, backgroundColor: color.scrim },
  // An element @effect/ui-kit draws as a manual popover gets the user agent's [popover] box: a
  // border, padding, Canvas and scrolling. Back to a plain box; @effect/ui-kit places it inline.
  // It sets no `display`, so the user agent's rule keeps a closed one hidden.
  topLayer: {
    borderStyle: "none",
    padding: 0,
    overflow: "visible",
    backgroundColor: "transparent",
    color: "inherit",
  },
});

export const motion = stylex.create({
  // The open look's timing. With `transitionStatus !== null && motion.away` after it, an element
  // fades and grows in from the point @effect/ui-kit names and leaves faster than it came: a
  // transition takes the duration of the style it runs to. @effect/ui-kit waits for it.
  pop: {
    transformOrigin: "var(--transform-origin, center)",
    transitionDuration: time.fast,
    transitionProperty: "opacity, scale",
    transitionTimingFunction: time.out,
  },
  // After `pop`, for a large element: a dialog, a drawer.
  slow: { transitionDuration: time.slow },
  // An element's first frame and its exit. Under reduced motion it still fades, at its open
  // scale: none, not 1, or the browser would run a scale transition between the two.
  away: {
    opacity: 0,
    scale: { default: 0.96, "@media (prefers-reduced-motion: reduce)": "none" },
    transitionDuration: time.instant,
  },
  // After `away`, for an element a scale would pull off its place: a scrim, a measured popup.
  // It names opacity alone: @effect/ui-kit sets a measured popup's scale aside inline, and a
  // transition would start on each write.
  unscaled: { scale: "none", transitionProperty: "opacity" },
  // An element that moves between two states, such as a chevron: it snaps under reduced motion.
  move: {
    transitionDuration: { default: time.fast, "@media (prefers-reduced-motion: reduce)": "0s" },
    transitionTimingFunction: time.out,
  },
  // After `move`, on a chevron's box: it turns over while what it opens shows, with `turned`.
  turn: { transitionProperty: "rotate" },
  turned: { rotate: "180deg" },
});

export const list = stylex.create({
  // The inside of a popup that holds items: no taller than the room @effect/ui-kit measures, and
  // it scrolls what does not fit without moving the page. It hangs its 4px padding out of both
  // sides of its anchor, so an item is as wide as the anchor: its label lies under the anchor's
  // value and its mark under the anchor's.
  box: {
    display: "flex",
    flexDirection: "column",
    minInlineSize: `calc(var(--anchor-width) + 2 * ${space.x1})`,
    maxBlockSize: "var(--available-height)",
    marginInline: `calc(-1 * ${space.x1})`,
    paddingBlock: space.x1,
    paddingInline: space.x1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- the functions that draw a list exclude overflow from their `style`: @effect/ui-kit writes it inline while the list lies over its trigger
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  // An option, in the size around it: a control less the popup's padding, with the control's
  // caps. @effect/ui-kit moves the highlight with the pointer and the arrow keys, so the item has
  // no :hover style, and `highlighted` marks both.
  item: {
    display: "flex",
    flexShrink: 0,
    gap: space.gap,
    alignItems: "center",
    minBlockSize: size.item,
    paddingInline: size.cap,
    borderRadius: { default: radius.item, "@supports (corner-shape: squircle)": radius.itemSmooth },
    cornerShape: radius.curve,
    fontSize: box.font,
    fontWeight: font.text,
    lineHeight: box.line,
    cursor: "default",
    userSelect: "none",
  },
  // Forced colors drop fills, so there the highlighted item takes the system's selection colors,
  // as a native list's does.
  // Its ring is drawn inside it, where one in the accent, Highlight there too, would not show.
  highlighted: {
    outlineColor: { default: "transparent", "@media (forced-colors: active)": "HighlightText" },
    backgroundColor: { default: color.bgHover, "@media (forced-colors: active)": "Highlight" },
    color: { default: null, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  // An item's label: it takes the room a mark at the item's end leaves.
  itemText: { flexGrow: 1, minInlineSize: 0 },
  // The element around a mark at an item's end or in a trigger. It draws in the text's color
  // where its item is highlighted under forced colors.
  mark: { display: "inline-flex", flexShrink: 0, color: color.fgMuted },
  markHighlighted: { color: { default: null, "@media (forced-colors: active)": "HighlightText" } },
  // The items under one heading.
  group: { display: "flex", flexDirection: "column" },
  // The items of one row of a grid, side by side.
  row: { display: "flex", gap: space.x1 },
  // The heading: where the items' labels start, quiet by its weight and its color.
  label: {
    paddingBlock: space.x1,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
  },
  // Runs across the box's padding to the surface's edges.
  separator: {
    flexShrink: 0,
    blockSize: 1,
    marginBlock: space.x1,
    marginInline: `calc(-1 * ${space.x1})`,
    backgroundColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
  },
});

export const text = stylex.create({
  title: {
    margin: 0,
    fontSize: font.xl,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineXl,
    textWrap: "balance",
  },
  // Secondary text: quiet by its weight and its color, at the size of the text around it.
  muted: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
});

/**
 * A checkbox, a radio or a switch with its label. The mark is drawn in the line's box, as an icon
 * is, in the start cap of a row as tall as a control, and its label starts a gap after it. A column
 * of them stands as far apart as a list's items, a mark lies under the icon of a field above it,
 * and a group's heading in `field.label` starts where the marks do.
 */
export const choice = stylex.create({
  // The rows one under the other. Take `inline` after it for a row of them.
  group: { display: "flex", flexDirection: "column", minInlineSize: 0 },
  // After `group`: side by side, wrapping where they do not fit.
  inline: { flexDirection: "row", flexWrap: "wrap" },
  // A mark, the label beside it and a caption under the label. The mark sits on the label's
  // first line, which the row's padding centres in a control's height.
  row: {
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    alignItems: "start",
    columnGap: space.gap,
    minBlockSize: size.height,
    paddingBlock: size.cap,
    paddingInline: size.cap,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: box.font,
    fontWeight: font.text,
    lineHeight: box.line,
  },
  // The `<label>` that names the mark, beside it.
  label: { gridColumnStart: 2, minInlineSize: 0 },
  // What explains the choice, under its label: quiet by its weight and its color.
  caption: {
    gridColumnStart: 2,
    margin: 0,
    color: color.fgMuted,
    fontWeight: font.quiet,
    textWrap: "pretty",
  },
  // A checkbox's box, a radio's ring, a switch's track: the line square, after `focus.ring`.
  // Unchecked, a field's fill inside a hairline at 3:1, the edge WCAG 1.4.11 asks of a control
  // with no other mark; forced colors drop both, so there an outline inside the box is the edge.
  // It draws in the accent: a style that sets `tone` gives it another.
  mark: {
    [tone.base]: palette.accent,
    [tone.on]: palette.onAccent,
    [layers.edge]: shadow.edgeStrong,
    position: "relative",
    boxSizing: "border-box",
    display: "inline-grid",
    flexShrink: 0,
    placeItems: "center",
    inlineSize: size.icon,
    blockSize: size.icon,
    margin: 0,
    padding: 0,
    borderStyle: "none",
    borderRadius: { default: radius.mark, "@supports (corner-shape: squircle)": radius.markSmooth },
    cornerShape: radius.curve,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "ButtonBorder", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: {
      default: color.field,
      ":hover": { default: null, "@media (hover: hover)": color.toneSoft },
    },
    color: tone.on,
    fontSize: box.font,
    lineHeight: box.line,
    cursor: "pointer",
    // The mark is smaller than a pointer's target: a box of the target's size takes the pointer
    // for it, as a control's does.
    "::before": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "50%",
      inlineSize: size.target,
      blockSize: size.target,
      translate: "-50% -50%",
    },
  },
  // After `mark`: a radio's ring and a switch's track are round. A circle takes no corner shape.
  round: { borderRadius: radius.full, cornerShape: null },
  // After `mark`, while checked: filled with the tone and lit from above, as a solid control is.
  // Forced colors keep the fill, which is Highlight there.
  on: {
    [layers.edge]: shadow.lift,
    backgroundColor: {
      default: tone.base,
      ":hover": { default: null, "@media (hover: hover)": color.toneHover },
    },
    forcedColorAdjust: "none",
  },
  // A mark that shows its value and takes no change.
  readOnly: { cursor: "default" },
});

// How far a segment lies inside its well on every side, and its corner: the well's less that.
const inset = device.segment;

const segmentCorner = `max(0px, calc(${radius.control} - ${inset}))`;

const segmentCornerSmooth = `max(0px, calc(${radius.controlSmooth} - ${inset} * 1.5))`;

/**
 * A toggle's look while pressed, after its variant: a deeper tint than the pointer gives, which
 * the pointer keeps. Forced colors drop tints, so there it takes the system's selection colors,
 * as a highlighted item does.
 */
export const pressed = stylex.create({
  outline: {
    [layers.edge]: shadow.edgeToneStrong,
    backgroundColor: {
      default: color.toneSoftHover,
      "@media (forced-colors: active)": "Highlight",
    },
    color: { default: tone.base, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  ghost: {
    backgroundColor: {
      default: color.toneSoftHover,
      "@media (forced-colors: active)": "Highlight",
    },
    color: { default: tone.base, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  // A segment of a well, after `variants.outline`: raised out of the well as an outlined control
  // stands on the page, and it stays so under the pointer.
  segment: {
    // Its focus ring lies inside it, on Highlight under forced colors: there it is the text's.
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": {
        default: "ButtonBorder",
        ":focus-visible": "HighlightText",
      },
    },
    backgroundColor: { default: color.control, "@media (forced-colors: active)": "Highlight" },
    color: { default: tone.base, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
});

/** Which looks a toggle has a pressed look for. */
export type Pressable = keyof typeof pressed & Variant;

/**
 * Controls in a well, such as a toggle group's items: the well is a field's box, as tall as a
 * control, and each segment is a control `device.segment` smaller on every side, so its corner
 * is concentric with the well's and an icon in its cap lies where it would in a control of the
 * well's size. Under a finger the segments fill the well, so each is a 44px target.
 */
export const segments = stylex.create({
  well: {
    boxSizing: "border-box",
    display: "inline-flex",
    flexShrink: 0,
    gap: 0,
    minBlockSize: size.height,
    paddingBlock: inset,
    paddingInline: inset,
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
    outlineColor: "ButtonBorder",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
    backgroundColor: color.field,
    boxShadow: shadow.edge,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // After `well`: the segments one under the other.
  vertical: { flexDirection: "column" },
  // After `control.base`.
  item: {
    minInlineSize: `calc(${size.height} - 2 * ${inset})`,
    minBlockSize: `calc(${size.height} - 2 * ${inset})`,
    paddingInline: `calc(${size.pad} - ${inset})`,
    borderRadius: {
      default: segmentCorner,
      "@supports (corner-shape: squircle)": segmentCornerSmooth,
    },
  },
  // A segment's corner alone, for what is drawn over one: a mark that slides between segments.
  corner: {
    borderRadius: {
      default: segmentCorner,
      "@supports (corner-shape: squircle)": segmentCornerSmooth,
    },
    cornerShape: radius.curve,
  },
  // After `item`, where an end of the segment holds an icon, as `caps` for a control.
  start: { paddingInline: `calc(${size.cap} - ${inset}) calc(${size.pad} - ${inset})` },
  end: { paddingInline: `calc(${size.pad} - ${inset}) calc(${size.cap} - ${inset})` },
  both: { paddingInline: `calc(${size.cap} - ${inset})` },
  only: { paddingInline: `calc(${size.cap} - ${inset})` },
  // A segment that is not pressed: its label quiet until the pointer is over it.
  off: {
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
});

/**
 * For the page itself. `root` is for `<html>`, through `HtmlHead.htmlClass`: the scheme, the page's
 * colors and its typeface, which the top layer inherits. `body` is for `<body>`, through
 * `HtmlHead.bodyClass`, or for the element an app renders into: the size of its text.
 */
export const page = stylex.create({
  // No font size: one on <html> would change what a rem is, and every token with it.
  root: {
    colorScheme: "light dark",
    backgroundColor: color.bg,
    color: color.fg,
    fontFamily: font.sans,
    // Light text on a dark page reads heavy with subpixel smoothing.
    WebkitFontSmoothing: "antialiased",
    MozOsxFontSmoothing: "grayscale",
  },
  body: { margin: 0, fontSize: font.md, lineHeight: font.lineMd },
  // After `root`, or on any element: every `light-dark()` below follows, in the top layer too.
  system: { colorScheme: "light dark" },
  light: { colorScheme: "light" },
  dark: { colorScheme: "dark" },
});

// How far a modal's corner button stands from the popup's top and from its end: the popup's
// padding, and half of what the title's line has over the button's height, which is less than
// nothing for a button taller than that line.
const cornerInset = `calc(${space.x6} + (${font.lineXl} - ${size.height}) / 2)`;

/**
 * The parts of a panel over a scrim, which Dialog, AlertDialog and Drawer share. The popup takes
 * `surface.raised` and `surface.modal` before `modal.popup`.
 */
export const modal = stylex.create({
  // @effect/ui-kit resets the portal to a box with no height along the viewport's top, so the layers
  // inside it position themselves. Centres the popup, with room around it on a small screen.
  viewport: {
    position: "fixed",
    inset: 0,
    display: "grid",
    placeItems: "center",
    paddingBlock: space.x4,
    paddingInline: space.x4,
  },
  // Positioned, for a corner button. A popup taller than the viewport scrolls inside it, and
  // scrolling to its end leaves the page still.
  popup: {
    position: "relative",
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxBlockSize: "100%",
    paddingBlock: space.x6,
    paddingInline: space.x6,
    // oxlint-disable-next-line kit/effect-ui-look-level -- every popup that takes it excludes overflow from its `style`, so a popup taller than the viewport always scrolls
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  // The title over the description.
  header: { display: "grid", gap: space.x1 },
  // After `header`: clear of the corner button, which reaches half its height and half the
  // title's line into the header. The header's own size is the button's at least, so its height
  // stands for the button's.
  clear: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- a header's function excludes paddingInline from its `style`
    paddingInlineEnd: `calc((${size.height} + ${font.lineXl}) / 2 + ${space.x1})`,
  },
  // A close button in the popup's top corner at its end. Its middle lies on the middle of the
  // title's first line, and as far from the popup's end as from its top, so the cross is
  // concentric with the corner. A taller button, as a finger's target makes it, grows around
  // that point.
  corner: {
    position: "absolute",
    // oxlint-disable-next-line kit/effect-ui-look-level -- the functions that draw a corner button take no `style`
    insetBlockStart: cornerInset,
    // oxlint-disable-next-line kit/effect-ui-look-level -- the functions that draw a corner button take no `style`
    insetInlineEnd: cornerInset,
  },
  // The actions, the main one last; they wrap under each other where they do not fit.
  footer: { display: "flex", flexWrap: "wrap-reverse", justifyContent: "flex-end", gap: space.x2 },
});

/** The widths of a modal panel: 24, 32 or 44rem at most. */
export const modalWidths = stylex.create({
  sm: { maxInlineSize: "24rem" },
  md: { maxInlineSize: "32rem" },
  lg: { maxInlineSize: "44rem" },
});

export type ModalWidth = keyof typeof modalWidths;

// A side of an arrow's square. Turned, its tip stands 0.35rem off the popup's edge, inside a
// `sideOffset` of 6, the gap.
const arrowSize = "0.5rem";

const arrowInset = `calc(100% - ${arrowSize} / 2)`;

// The entry of a popup @effect/ui-kit shows with no transition status, a tooltip: from
// `motion.away`'s look to its own. An animation and not `@starting-style`, of which StyleX's
// runtime injection, under Vitest, keeps only the first rule a page loads.
const appear = stylex.keyframes({ from: { opacity: 0, scale: 0.96 } });

const fade = stylex.keyframes({ from: { opacity: 0 } });

/**
 * What the anchored popups share: Popover, PreviewCard, Tooltip and Menu draw their popup, its
 * arrow and its way in and out alike. The surface is `surface.raised`.
 */
export const popup = stylex.create({
  // The panel of a popup with content of its own, after `surface.raised`: as wide as its content
  // up to a cap, since @effect/ui-kit draws the positioner in a portal sized to nothing, where an
  // automatic width would wrap at every word. Positioned, for the arrow.
  panel: {
    position: "relative",
    display: "grid",
    gap: space.x3,
    inlineSize: "max-content",
    maxInlineSize: "min(20rem, 100vw - 2rem)",
    paddingBlock: space.x4,
    paddingInline: space.x4,
  },
  // A popup's name: the size of its text, set off by weight.
  title: {
    margin: 0,
    fontSize: font.md,
    fontWeight: font.semibold,
    lineHeight: font.lineMd,
  },
  // What explains the popup, under its title: quiet by weight and color.
  description: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  // On a positioner. The one state its parts object does not carry: @effect/ui-kit learns from
  // its mount that the trigger is scrolled out of view and says so with this attribute alone.
  // The popup would otherwise point at nothing.
  positioner: { visibility: { default: null, ":is([data-anchor-hidden])": "hidden" } },
  // After the popup's exit look: a change @effect/ui-kit marks as instant, such as a popup opened
  // from the keyboard or closed with Escape, skips the fade.
  instant: { animationDuration: "0s", transitionDuration: "0s" },
  // A square turned into a diamond, centred on the popup's edge, which @effect/ui-kit slides along
  // it to point at the trigger. Its top and left sides, which the turn points at the trigger,
  // carry the popup's hairline as a shadow; the half inside the popup covers the popup's own.
  // Forced colors drop that shadow and the fill, and the popup's outline is its edge there.
  arrow: {
    boxSizing: "border-box",
    inlineSize: arrowSize,
    blockSize: arrowSize,
    backgroundColor: "inherit",
    boxShadow: `calc(-1 * ${device.hair}) calc(-1 * ${device.hair}) 0 0 ${color.edge}`,
    visibility: { default: null, "@media (forced-colors: active)": "hidden" },
    pointerEvents: "none",
  },
  // A tooltip's popup plays this as its popover shows; `gone` is its exit. Under reduced motion
  // it fades at its open scale, as `motion.away` does.
  appears: {
    animationDuration: time.fast,
    animationName: { default: appear, "@media (prefers-reduced-motion: reduce)": fade },
    animationTimingFunction: time.out,
  },
  // After `appears` while the popup is closed: the look it leaves to.
  gone: {
    opacity: 0,
    scale: { default: 0.96, "@media (prefers-reduced-motion: reduce)": "none" },
    transitionDuration: time.instant,
    transitionProperty: "opacity, scale",
    transitionTimingFunction: time.out,
  },
  // On the positioner of such a popup, the popover the browser hides the moment the component
  // closes: it stays shown for `gone`'s time, so the exit plays.
  kept: {
    // oxlint-disable-next-line stylex/valid-styles -- the rule's list of properties lacks transition-behavior, which StyleX compiles
    transitionBehavior: "allow-discrete",
    transitionDuration: time.instant,
    transitionProperty: "display, overlay",
  },
});

/**
 * Where an arrow sits across its popup's edge, and its turn, by the side the popup is on.
 * @effect/ui-kit places the arrow along the edge inline; this sets the one side across it, so
 * the functions that draw an arrow take no `style` that sets an inset.
 */
export const arrows = stylex.create({
  // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
  bottom: { bottom: arrowInset, rotate: "45deg" },
  // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
  top: { top: arrowInset, rotate: "225deg" },
  // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
  left: { left: arrowInset, rotate: "135deg" },
  // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
  right: { right: arrowInset, rotate: "-45deg" },
  "inline-start": {
    // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
    insetInlineStart: arrowInset,
    rotate: { default: "135deg", ":dir(rtl)": "-45deg" },
  },
  "inline-end": {
    // oxlint-disable-next-line kit/effect-ui-look-level -- an arrow's function takes no inset in its `style`
    insetInlineEnd: arrowInset,
    rotate: { default: "-45deg", ":dir(rtl)": "135deg" },
  },
});

/** The side of its trigger a popup is on, as @effect/ui-kit names it. */
export type Side = keyof typeof arrows;

/**
 * What Collapsible and Accordion share: a row that opens and closes the panel under it, and the
 * panel, which opens over its height and fades.
 */
export const disclosure = stylex.create({
  // After `control.base`, `caps.end` and the ghost variant: a row as wide as its container, its
  // label at the start, wrapping where it is long, and a chevron in its end cap. Its block padding
  // is the cap, so one line makes the control's height and a second keeps that room. It does not
  // shrink under a press: across a whole row the edges would jump.
  trigger: {
    justifyContent: "space-between",
    inlineSize: "100%",
    paddingBlock: size.cap,
    whiteSpace: "normal",
    textAlign: "start",
    scale: null,
  },
  // The panel, under its trigger, its text where the trigger's label starts: a cap and a gap in,
  // on the trigger's line, and quiet by its weight and its color, as a caption is. @effect/ui-kit measures its content, writes the height as a custom
  // property, in pixels while it moves and `auto` otherwise, and waits for this transition before
  // it removes the panel. The height's is movement and snaps under reduced motion; the fade stays.
  // It clips its content along its height alone, so a long word that widened text spacing pushes
  // past its side still shows. It has no block padding, which would keep it from closing to
  // nothing: the room over and under its text is a box of its own at each end.
  //
  // With `hiddenUntilFound`, @effect/ui-kit keeps `data-starting-style` on a closed panel and
  // removes it in the browser when find-in-page reveals a match there, before the view renders
  // again: a closed look from the transition status it hands the view would leave the match with
  // no height until then. So the first frame's look reads the attribute, and the exit's comes
  // from the status.
  panel: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- the panels' functions exclude overflow from their `style`
    overflowX: "visible",
    // oxlint-disable-next-line kit/effect-ui-look-level -- the panels' functions exclude overflow from their `style`
    overflowY: "clip",
    paddingInline: size.pad,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
    opacity: { default: null, ":is([data-starting-style])": 0 },
    transitionDuration: {
      default: time.fast,
      "@media (prefers-reduced-motion: reduce)": `0s, ${time.fast}`,
    },
    transitionProperty: "height, opacity",
    transitionTimingFunction: time.out,
    "::before": { content: '""', display: "block", blockSize: space.x1 },
    "::after": { content: '""', display: "block", blockSize: space.x4 },
  },
  // After the panel's own height, while it closes: it leaves faster than it came.
  leaving: {
    height: 0,
    opacity: 0,
    transitionDuration: {
      default: time.instant,
      "@media (prefers-reduced-motion: reduce)": `0s, ${time.instant}`,
    },
  },
});

/**
 * A hairline between two parts of a page or of a row: Separator's, and a toolbar's. It sets no
 * margin: the room around it is its container's.
 */
export const rule = stylex.create({
  // Spans its container across its line, whatever a flex or grid container aligns its items to.
  // Forced colors replace the fill, so there it takes the system's color for a quiet line.
  line: {
    flexShrink: 0,
    alignSelf: "stretch",
    justifySelf: "stretch",
    margin: 0,
    borderStyle: "none",
    backgroundColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
  },
  horizontal: { blockSize: 1 },
  vertical: { inlineSize: 1 },
});

export type Orientation = "horizontal" | "vertical";

// A segment 40% of its track wide, from wholly before the track's start to wholly past its end.
// A margin and not a translate, so it runs the other way on a right-to-left page.
const sweep = stylex.keyframes({
  from: { marginInlineStart: "-40%" },
  to: { marginInlineStart: "100%" },
});

// Under reduced motion the segment fills the track and breathes: a segment standing still
// would read as a value.
const breathe = stylex.keyframes({ "50%": { opacity: 0.4 } });

/**
 * What Meter and Progress share: a label and a value on one line over a thin round track, which
 * the indicator fills in the tone. The root takes a tone and a size.
 */
export const bar = stylex.create({
  // The label at the start and the value at the end, over the track. Either may be left out:
  // the value keeps the end and the track a row of its own.
  root: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "baseline",
    columnGap: space.x3,
    rowGap: space.gap,
    inlineSize: "100%",
    minInlineSize: 0,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // At the weight of a field's label.
  label: { gridColumnStart: 1, minInlineSize: 0, fontWeight: font.text },
  // Quiet by its weight and color. Its digits keep one width, so the text does not shake as the
  // value moves.
  value: {
    gridColumnStart: 2,
    color: color.fgMuted,
    fontVariantNumeric: "tabular-nums",
    fontWeight: font.quiet,
    whiteSpace: "nowrap",
  },
  // A well as wide as the root. The indicator takes its height from it: @effect/ui-kit gives it
  // `height: inherit`. Its hairline is drawn inside, over the indicator, so the end of a full
  // bar keeps an edge; forced colors drop it, and draw the outline.
  track: {
    display: "flex",
    gridColumnStart: 1,
    gridColumnEnd: -1,
    blockSize: "0.375rem",
    overflow: "hidden",
    borderRadius: radius.full,
    ...forcedEdge,
    backgroundColor: color.bgHover,
  },
  // The fill, in the tone. @effect/ui-kit writes its width as the value's share of the range; it
  // eases there, and snaps under reduced motion. Forced colors keep the fill: the tone is a
  // system color there.
  indicator: {
    flexShrink: 0,
    borderRadius: "inherit",
    backgroundColor: tone.base,
    forcedColorAdjust: "none",
    transitionDuration: { default: time.slow, "@media (prefers-reduced-motion: reduce)": "0s" },
    transitionProperty: "width",
    transitionTimingFunction: time.out,
  },
  // After `indicator`, while the value is unknown: @effect/ui-kit writes no width then.
  sweeping: {
    inlineSize: { default: "40%", "@media (prefers-reduced-motion: reduce)": "100%" },
    animationDuration: { default: "1.6s", "@media (prefers-reduced-motion: reduce)": "2.4s" },
    animationIterationCount: "infinite",
    animationName: { default: sweep, "@media (prefers-reduced-motion: reduce)": breathe },
    animationTimingFunction: "ease-in-out",
  },
});

// A day under the pointer that can be picked: no picked one, and none the app rules out.
const pickable = ":hover:enabled:not([data-selected]):not([data-unavailable])";

/**
 * What Calendar, RangeCalendar and DatePicker's popup share: the month between two arrows over a
 * grid of days, seven controls of the size around it wide. A day's state is on its attributes:
 * @effect/ui-kit computes it per day and hands the view no value for it.
 */
export const calendar = stylex.create({
  // The months side by side and as wide as they are, under each other where the line has no room
  // for the next. The gap between two is wider than a day's, so each grid reads as its own month.
  root: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "start",
    gap: space.x6,
    inlineSize: "fit-content",
    maxInlineSize: "100%",
    color: color.fg,
    fontFamily: font.sans,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // A month: the arrows hold the corners of its first line and its name the middle, over the
  // grid, wherever the view draws them in it. The corners keep an arrow's room and the line an
  // arrow's height in a month without one, so every month's name and grid line up. As wide as
  // seven days, so it keeps its width from month to month.
  month: {
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: `${size.height} minmax(0, 1fr) ${size.height}`,
    gridTemplateRows: `${size.height} auto`,
    alignItems: "center",
    rowGap: space.x1,
    inlineSize: `calc(7 * ${size.height})`,
  },
  // Usually an <h2>, whose margin and size the browser sets. One line, so the arrows stay put as
  // the month's name changes length.
  heading: {
    gridColumnStart: "2",
    gridRowStart: "1",
    margin: 0,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
    textAlign: "center",
    whiteSpace: "nowrap",
  },
  previous: { gridColumnStart: "1", gridRowStart: "1" },
  next: { gridColumnStart: "3", gridRowStart: "1" },
  // The arrows' corner is a day's. @effect/ui-kit disables an arrow at a bound's month and
  // hands the view no value for it, so the arrow dims on the attribute.
  step: {
    borderRadius: { default: radius.item, "@supports (corner-shape: squircle)": radius.itemSmooth },
    opacity: { default: null, ":disabled": 0.5 },
    pointerEvents: { default: null, ":disabled": "none" },
  },
  // Turns an arrow over on a right-to-left page, where the previous month is on the right.
  arrow: { display: "block", rotate: { default: null, ":dir(rtl)": "180deg" } },
  // Seven columns of one width, whatever the days hold. Weeks stand 2px apart, so the bands of
  // a range on two weeks read as two.
  grid: {
    gridColumnStart: "1",
    gridColumnEnd: "-1",
    inlineSize: "100%",
    margin: 0,
    borderCollapse: "separate",
    borderSpacing: "0 2px",
    tableLayout: "fixed",
  },
  // A day's name, quiet by its weight and color at the size of the days.
  weekday: {
    paddingBlock: `0 ${space.x1}`,
    paddingInline: 0,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
    textAlign: "center",
  },
  cell: { padding: 0, textAlign: "center" },
  // After `focus.ring`: a control as tall as the size around it, filling its column, with an
  // item's corner, so it is concentric with a popup's across its padding. Today is set by its
  // weight and a dot under its number, so a fill means only the pointer or a pick. Forced colors
  // keep the fills: every color here is a system color there.
  day: {
    boxSizing: "border-box",
    position: "relative",
    display: "block",
    inlineSize: "100%",
    blockSize: size.height,
    margin: 0,
    padding: 0,
    borderStyle: "none",
    borderRadius: { default: radius.item, "@supports (corner-shape: squircle)": radius.itemSmooth },
    cornerShape: radius.curve,
    backgroundColor: {
      default: "transparent",
      ":is([data-selected])": tone.base,
      "@media (hover: hover)": { default: null, [pickable]: color.bgHover },
    },
    backgroundImage: {
      default: null,
      ":is([data-today])": `radial-gradient(circle at 50% calc(100% - ${size.cap} / 2), currentColor 0.09375rem, transparent 0.125rem)`,
    },
    color: {
      default: color.fg,
      ":is([data-selected])": tone.on,
      ":is([data-outside-month],[data-unavailable]):not([data-selected])": color.fgMuted,
    },
    fontFamily: font.sans,
    fontSize: box.font,
    fontVariantNumeric: "tabular-nums",
    fontWeight: { default: font.text, ":is([data-today])": font.semibold },
    lineHeight: box.line,
    textDecorationLine: { default: null, ":is([data-unavailable])": "line-through" },
    cursor: {
      default: "pointer",
      ":is([data-unavailable])": "not-allowed",
      ":disabled": "default",
    },
    forcedColorAdjust: "none",
    // Round corners take the pointer from the corners of the day, so a box of the target's size
    // inside it takes the pointer for it, as a control's does.
    "::before": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "50%",
      inlineSize: size.target,
      blockSize: size.target,
      translate: "-50% -50%",
    },
    // A disabled day: one before `min`, after `max` or in a disabled calendar.
    opacity: { default: null, ":disabled": 0.5 },
    // The ring stands out over the days beside it, which come later in the page.
    zIndex: { default: null, ":focus-visible": 1 },
    userSelect: "none",
    // The fill eases in under the pointer and snaps back, as a control's does.
    transitionDuration: {
      default: "0s",
      ":hover": { default: null, "@media (hover: hover)": time.instant },
    },
    transitionProperty: "background-color",
    transitionTimingFunction: time.out,
  },
  // After `day`, in a RangeCalendar: a band from the range's first day to its last, which are
  // filled in the tone. The range is the one being picked from its first press on, and the value
  // otherwise. While another is picked, the value's days keep a faint fill. Under forced colors
  // the ends take the selection's system colors and the band a faint tint of them, under CanvasText.
  rangeDay: {
    backgroundColor: {
      default: "transparent",
      ":is([data-in-range]):is([data-range-start],[data-range-end])": tone.base,
      ":is([data-in-range]):not([data-range-start]):not([data-range-end])": color.toneSoft,
      ":is([data-selected]):not([data-in-range])": color.bgSubtle,
      "@media (hover: hover)": {
        default: null,
        ":hover:enabled:not([data-in-range]):not([data-selected]):not([data-unavailable])":
          color.bgHover,
      },
    },
    color: {
      default: color.fg,
      ":is([data-in-range]):is([data-range-start],[data-range-end])": tone.on,
      ":is([data-outside-month],[data-unavailable]):not([data-in-range])": color.fgMuted,
    },
  },
  // After `rangeDay`: the band runs square through the range, and round only at its two ends.
  rangeEnds: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- RangeCalendarDay's `style` excludes borderRadius
    borderStartStartRadius: { default: null, ":is([data-in-range]):not([data-range-start])": 0 },
    // oxlint-disable-next-line kit/effect-ui-look-level -- RangeCalendarDay's `style` excludes borderRadius
    borderEndStartRadius: { default: null, ":is([data-in-range]):not([data-range-start])": 0 },
    // oxlint-disable-next-line kit/effect-ui-look-level -- RangeCalendarDay's `style` excludes borderRadius
    borderStartEndRadius: { default: null, ":is([data-in-range]):not([data-range-end])": 0 },
    // oxlint-disable-next-line kit/effect-ui-look-level -- RangeCalendarDay's `style` excludes borderRadius
    borderEndEndRadius: { default: null, ":is([data-in-range]):not([data-range-end])": 0 },
  },
});

/**
 * A field drawn around a borderless input and what goes with it, in one row: an icon, chips, a
 * clear button, a trigger. Combobox's and Autocomplete's input group. The box is `field.box`'s,
 * with the ring while focus is anywhere inside, and every button in it lays itself out, so a
 * button that comes and goes keeps its place hidden and the text's room never changes. A press
 * anywhere in it reaches the input, as @effect/ui-kit wires the group.
 */
export const frame = stylex.create({
  box: {
    [layers.edge]: {
      default: shadow.edge,
      ":hover": { default: null, "@media (hover: hover)": shadow.edgeStrong },
    },
    [layers.ring]: { default: shadow.none, ":focus-within": shadow.ring },
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    inlineSize: "100%",
    minInlineSize: 0,
    minBlockSize: size.height,
    margin: 0,
    paddingBlock: 0,
    // Text starts at the start cap. A button at the end fills the end cap itself.
    paddingInline: `${size.cap} 0`,
    borderStyle: "none",
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
    // Forced colors drop the fill and the shadows, so there an outline inside the box is the
    // edge, and the ring while focus is inside.
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "ButtonBorder", ":focus-within": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-within": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-within": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-within": 2 },
    },
    backgroundColor: color.field,
    boxShadow: `${layers.ring}, ${layers.edge}`,
    color: color.fg,
    fontFamily: font.sans,
    // Safari on a phone zooms the page into a field whose text is under 16px.
    fontSize: { default: box.font, "@media (pointer: coarse)": `max(1rem, ${box.font})` },
    fontWeight: font.text,
    lineHeight: box.line,
    cursor: "text",
  },
  // After `box`: the edge it has under the pointer, kept while its popup shows.
  held: { [layers.edge]: shadow.edgeStrong },
  // After `box`, for a field whose value is wrong: its edge and its ring take the danger color.
  invalid: {
    [layers.edge]: shadow.edgeInvalid,
    [layers.ring]: { default: shadow.none, ":focus-within": shadow.ringInvalid },
  },
  // The input inside: it draws nothing of its own, so the frame is the field the eye and the
  // audit see. It is as tall as the frame, so the browser centres its line.
  input: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minInlineSize: 0,
    blockSize: size.height,
    margin: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderStyle: "none",
    outlineStyle: "none",
    appearance: "none",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: "inherit",
    lineHeight: "inherit",
    textOverflow: "ellipsis",
    "::placeholder": { color: color.fgMuted, opacity: 1 },
  },
  // An icon before the input, in the start cap: the text starts a gap behind it.
  icon: {
    display: "inline-flex",
    flexShrink: 0,
    marginInline: `0 ${space.gap}`,
    color: color.fgMuted,
  },
  // After `control.base` and `caps.only`: a button in the end cap, which it fills, so its mark is
  // where an icon would be. It stays on the frame's last line, where the input is, and shows the
  // pointer by its color alone, as a fill would repaint the field's end.
  button: {
    alignSelf: "flex-end",
    backgroundColor: "transparent",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
  // After `button`, on a clear button. The one state its parts object does not carry:
  // @effect/ui-kit marks the button with this attribute while there is something to clear. Kept
  // in its place otherwise, so the text's room does not change, and out of sight and reach.
  clear: { visibility: { default: "hidden", ":is([data-visible])": "visible" } },
  // The box of a button's glyph, such as a chevron, which `motion.turn` turns.
  mark: { display: "inline-flex" },
});

/** Text a popup of items shows in place of them, or under them. */
export const listText = stylex.create({
  // What a list says when nothing matches, where the items would be: an item's inset and height,
  // quiet. @effect/ui-kit keeps the element, a live region, empty while the list has items, where
  // it takes no room: hidden, it would announce nothing.
  empty: {
    display: "flex",
    alignItems: "center",
    minBlockSize: { default: size.item, ":empty": 0 },
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
  },
  // A message under the items, such as a count, at a caption's look. @effect/ui-kit keeps the
  // live region while it is empty, where it takes no room.
  status: {
    paddingBlock: { default: space.x1, ":empty": 0 },
    paddingInline: size.cap,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: font.quiet,
    lineHeight: box.line,
  },
});
