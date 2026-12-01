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
 * The three sizes every control comes in: 28, 36 and 44px tall, times the theme's density. Each
 * sets `box`, which a control reads, on the control or on an element around several: a field's
 * root, a toolbar. A finger gets at least 44px whatever the size.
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

export const focus = stylex.create({
  // On every focusable element, before the look that sets its edge. The ring is the first layer
  // of the element's shadow, 2px off its box, and follows its corner. `layers.ring` alone holds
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
  // After `ring`, inside the box: for an element a scrolling popup would clip.
  inside: {
    [layers.ring]: { default: shadow.none, ":focus-visible": shadow.ringInside },
    outlineOffset: -2,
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

export const surface = stylex.create({
  // A floating panel beside its anchor. It may open over any part of the page, so it sets its
  // own colors and type. The shadow's hairline is its edge; forced colors drop shadows, so there
  // an outline inside the box is.
  raised: {
    boxSizing: "border-box",
    borderStyle: "none",
    borderRadius: {
      default: radius.popup,
      "@supports (corner-shape: squircle)": radius.popupSmooth,
    },
    cornerShape: radius.curve,
    outlineColor: "CanvasText",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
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
    boxSizing: "border-box",
    borderStyle: "none",
    borderRadius: { default: radius.card, "@supports (corner-shape: squircle)": radius.cardSmooth },
    cornerShape: radius.curve,
    outlineColor: "CanvasText",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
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
