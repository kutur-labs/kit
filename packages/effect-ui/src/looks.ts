// The looks every component draws from, so that forty components read as one family: one control
// box, one focus ring, one raised surface, one way in and out, one list item, one type scale.
// A component's module adds only what is its own.
//
// State is never a selector here. A component passes `state && look` to `stylex.attrs`, from the
// values @effect/ui-kit hands its view, and StyleX replaces a property with all its conditions:
// a state look's `backgroundColor` removes the resting look's hover with it. So the order of the
// arguments is the only precedence rule, and the conditions below are the browser's own: the
// pointer, the keyboard's focus and media.
import * as stylex from "@stylexjs/stylex";

import { color, font, palette, radius, shadow, size, space, time, tone } from "./tokens.stylex.ts";

/** The tone of a control: sets the two colors its variant draws with, on the control itself. */
export const tones = stylex.create({
  neutral: { [tone.base]: palette.fg, [tone.on]: palette.bg },
  accent: { [tone.base]: palette.accent, [tone.on]: palette.onAccent },
  danger: { [tone.base]: palette.danger, [tone.on]: palette.onDanger },
});

export type Tone = keyof typeof tones;

export const focus = stylex.create({
  // On every focusable element. Outline properties only: StyleX 0.19 ranks ':focus-visible' below
  // ':hover', so a ring drawn with a property a hover also sets would not show.
  ring: {
    outlineColor: color.ring,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
  },
  // Inside the box, for an element a scrolling popup would clip.
  inside: { outlineOffset: -2 },
});

export const control = stylex.create({
  // The box of every pressable control: a button, a trigger, a toggle, a tab.
  base: {
    boxSizing: "border-box",
    display: "inline-flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    margin: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontWeight: font.medium,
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
    // colors would fade them on every scheme or theme switch too.
    transitionDuration: {
      default: `0s, 0s, 0s, ${time.instant}`,
      ":hover": { default: null, "@media (hover: hover)": time.instant },
    },
    transitionProperty: "background-color, border-color, color, scale",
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
      inlineSize: { default: size.target, "@media (pointer: coarse)": size.touch },
      blockSize: { default: size.target, "@media (pointer: coarse)": size.touch },
      translate: "-50% -50%",
    },
  },
  // A control that holds one icon: square. Name it with `aria-label`.
  icon: { paddingInline: 0, aspectRatio: "1" },
  // Dimmed, and it takes no pointer: @effect/ui-kit keeps some disabled controls hoverable,
  // through aria-disabled, and without the pointer no hover style shows on them, an app's included.
  disabled: { opacity: 0.5, pointerEvents: "none" },
});

/** The three sizes every control comes in. A finger gets at least 44px whatever the size. */
export const sizes = stylex.create({
  sm: {
    gap: space.x1,
    minBlockSize: {
      default: size.sm,
      "@media (pointer: coarse)": `max(${size.sm}, ${size.touch})`,
    },
    minInlineSize: {
      default: size.sm,
      "@media (pointer: coarse)": `max(${size.sm}, ${size.touch})`,
    },
    paddingBlock: 0,
    paddingInline: size.padSm,
    fontSize: font.sm,
    lineHeight: font.lineSm,
  },
  md: {
    gap: space.x2,
    minBlockSize: {
      default: size.md,
      "@media (pointer: coarse)": `max(${size.md}, ${size.touch})`,
    },
    minInlineSize: {
      default: size.md,
      "@media (pointer: coarse)": `max(${size.md}, ${size.touch})`,
    },
    paddingBlock: 0,
    paddingInline: size.padMd,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
  lg: {
    gap: space.x2,
    minBlockSize: {
      default: size.lg,
      "@media (pointer: coarse)": `max(${size.lg}, ${size.touch})`,
    },
    minInlineSize: {
      default: size.lg,
      "@media (pointer: coarse)": `max(${size.lg}, ${size.touch})`,
    },
    paddingBlock: 0,
    paddingInline: size.padLg,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
});

export type Size = keyof typeof sizes;

/**
 * How a control is drawn, from its tone. The same four for every pressable control. Touch
 * browsers keep :hover on the last element tapped, so a hover style sits under (hover: hover).
 */
export const variants = stylex.create({
  // Filled with the tone. Forced colors keep the fill: the palette is system colors there.
  solid: {
    backgroundColor: {
      default: tone.base,
      ":hover": { default: null, "@media (hover: hover)": color.toneHover },
    },
    color: tone.on,
    forcedColorAdjust: "none",
  },
  // A hairline in the tone on the page color, which the pointer strengthens.
  outline: {
    borderColor: {
      default: color.toneEdge,
      ":hover": { default: null, "@media (hover: hover)": color.toneEdgeStrong },
      "@media (forced-colors: active)": "ButtonBorder",
    },
    backgroundColor: {
      default: color.bg,
      ":hover": { default: null, "@media (hover: hover)": color.toneWash },
    },
    boxShadow: shadow.control,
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
  outline: { borderColor: color.toneEdgeStrong, backgroundColor: color.toneWash },
  soft: { backgroundColor: color.toneSoftHover },
  ghost: { backgroundColor: color.toneSoft },
});

export const surface = stylex.create({
  // A floating panel beside its anchor. It may open over any part of the page, so it sets its
  // own colors and type. The shadow's ring is its edge; forced colors drop shadows, so there it
  // draws a border in the system's color.
  raised: {
    boxSizing: "border-box",
    borderWidth: { default: 0, "@media (forced-colors: active)": 1 },
    borderStyle: "solid",
    borderRadius: radius.card,
    outlineStyle: "none",
    backgroundColor: color.bg,
    boxShadow: shadow.popup,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
  // After `raised`, for a panel over a scrim: rounder, and farther off the page.
  modal: { borderRadius: radius.surface, boxShadow: shadow.modal },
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
  // The inside of a popup that holds items: as wide as its anchor at least, no taller than the
  // room @effect/ui-kit measures, and it scrolls what does not fit without moving the page. Its
  // padding is the difference between the surface's corner and an item's, so the two are
  // concentric at the default radius.
  box: {
    display: "flex",
    flexDirection: "column",
    minInlineSize: "var(--anchor-width)",
    maxBlockSize: "var(--available-height)",
    paddingBlock: space.x1,
    paddingInline: space.x1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- the functions that draw a list exclude overflow from their `style`: @effect/ui-kit writes it inline while the list lies over its trigger
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  // An option. @effect/ui-kit moves the highlight with the pointer and the arrow keys, so the
  // item has no :hover style, and `highlighted` marks both.
  item: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    gap: space.x2,
    minBlockSize: {
      default: size.md,
      "@media (pointer: coarse)": `max(${size.md}, ${size.touch})`,
    },
    paddingInline: space.x2,
    borderRadius: radius.item,
    outlineStyle: "none",
    fontSize: font.md,
    lineHeight: font.lineMd,
    cursor: "default",
    userSelect: "none",
  },
  // Forced colors drop fills, so there the highlighted item takes the system's selection colors,
  // as a native list's does.
  // Its ring is drawn inside it, where one in the accent, Highlight there too, would not show.
  highlighted: {
    outlineColor: { default: color.ring, "@media (forced-colors: active)": "HighlightText" },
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
  label: {
    paddingBlock: space.x1,
    paddingInline: space.x2,
    color: color.fgMuted,
    fontSize: font.xs,
    fontWeight: font.medium,
    lineHeight: font.lineXs,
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
  muted: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  label: { fontSize: font.sm, fontWeight: font.medium, lineHeight: font.lineSm },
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
