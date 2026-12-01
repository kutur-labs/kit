// The tokens. Two kinds, one file:
//
//   knobs     custom properties an app themes: `palette`, `corners`, `scale`, `type`
//             (stylex.defineVars), and `tone`, the two colors a control sets on itself
//   formulas  everything else (stylex.defineConsts): values written over the knobs, which StyleX
//             inlines where a style uses them
//
// A formula is inlined, so it resolves on the element that uses it, with the knobs that element
// inherits. A `stylex.createTheme` on any element, and a `color-scheme` on any element, reach
// every formula below it, in the top layer too: @effect/ui-kit draws a popover where the view
// wrote it. A derived custom property declared at :root would keep the root's knobs.
//
// A theme re-declares its whole group on the element it is applied to, so the knobs are several
// small groups: a region that rounds its corners keeps the brand around it.

// First, so the compile guard runs before any style of this package is defined.
import "@kutur-kit/effect-ui-stylex/compiled";
import * as stylex from "@stylexjs/stylex";

/**
 * The colors an app themes. Each is a `light-dark()` pair, so `color-scheme` picks the scheme.
 * Under forced colors each becomes the system color of its role, and every formula follows.
 */
export const palette = stylex.defineVars({
  // The page, and the text on it.
  bg: { default: "light-dark(#ffffff, #0a0a0a)", "@media (forced-colors: active)": "Canvas" },
  fg: { default: "light-dark(#171717, #ededed)", "@media (forced-colors: active)": "CanvasText" },
  // The brand: the fill of an accent control, checked marks, the focus ring.
  accent: {
    default: "light-dark(#0068d6, #52a8ff)",
    "@media (forced-colors: active)": "Highlight",
  },
  onAccent: {
    default: "light-dark(#ffffff, #0a0a0a)",
    "@media (forced-colors: active)": "HighlightText",
  },
  danger: {
    default: "light-dark(#cb2a2f, #ff6166)",
    "@media (forced-colors: active)": "CanvasText",
  },
  onDanger: {
    default: "light-dark(#ffffff, #0a0a0a)",
    "@media (forced-colors: active)": "Canvas",
  },
  // The darkest drop of a raised surface.
  shadow: "light-dark(rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.6))",
});

/** The corner of a card. Items take 1/2 of it, controls 3/4, modal surfaces 3/2. */
export const corners = stylex.defineVars({ radius: "0.5rem" });

/** Multipliers: `density` for control heights and their inline padding, `motion` for durations. */
export const scale = stylex.defineVars({ density: "1", motion: "1" });

export const type = stylex.defineVars({
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, monospace',
});

/**
 * The colors of a toned control: `base` fills it or draws its label, `on` is the label on that
 * fill. A control sets both on itself (`tones` in looks.ts), so a variant is written once for
 * every tone, and an app adds a tone with two declarations.
 */
export const tone = stylex.defineVars({ base: palette.fg, on: palette.bg });

// A grey is the text color mixed into the page color in OKLab, so a brand that tints `bg` or `fg`
// tints every grey. A dark page needs a larger share than a light one for the same step to show,
// so each takes two shares, and `color-scheme` picks.
const grey = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab, ${palette.fg} ${light}%, ${palette.bg}), color-mix(in oklab, ${palette.fg} ${dark}%, ${palette.bg}))`;

// The same steps from a control's tone, so an outlined or soft control takes its tone's tint and
// a neutral one the greys above.
const tint = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab, ${tone.base} ${light}%, ${palette.bg}), color-mix(in oklab, ${tone.base} ${dark}%, ${palette.bg}))`;

export const color = stylex.defineConsts({
  bg: palette.bg,
  // Wells, the footer of a card.
  bgSubtle: grey(2.5, 5),
  // Under the pointer, and the highlighted item of a list.
  bgHover: grey(5, 10),
  // Hairlines: separators, the edge of cards.
  border: grey(9, 15),
  // The edge of a hovered or open control.
  borderStrong: grey(20, 30),
  // Secondary text and placeholders: 4.5:1 on bg and on bgHover, which
  // test/browser/contrast.test.ts measures.
  fgMuted: grey(62, 66),
  fg: palette.fg,
  ring: palette.accent,
  scrim: "light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.64))",
  // A toned fill under the pointer: toward its own label color.
  toneHover: `color-mix(in oklab, ${tone.base} 86%, ${tone.on})`,
  // The steps of an outlined control: its fill under the pointer, its edge and its edge there.
  toneWash: tint(5, 10),
  toneEdge: tint(12, 18),
  toneEdgeStrong: tint(24, 34),
  // A tint of the tone over anything: soft controls, the hover of a ghost one.
  toneSoft: `color-mix(in oklab, ${tone.base} 8%, transparent)`,
  toneSoftHover: `color-mix(in oklab, ${tone.base} 14%, transparent)`,
});

export const radius = stylex.defineConsts({
  item: `calc(${corners.radius} * 0.5)`,
  control: `calc(${corners.radius} * 0.75)`,
  card: corners.radius,
  surface: `calc(${corners.radius} * 1.5)`,
  full: "9999px",
});

// A 4px grid.
export const space = stylex.defineConsts({
  x1: "0.25rem",
  x2: "0.5rem",
  x3: "0.75rem",
  x4: "1rem",
  x5: "1.25rem",
  x6: "1.5rem",
  x8: "2rem",
  x10: "2.5rem",
  x12: "3rem",
});

// The block sizes and inline paddings of every control: buttons, triggers, fields, list items.
export const size = stylex.defineConsts({
  sm: `calc(1.75rem * ${scale.density})`,
  md: `calc(2rem * ${scale.density})`,
  lg: `calc(2.5rem * ${scale.density})`,
  padSm: `calc(0.5rem * ${scale.density})`,
  padMd: `calc(0.75rem * ${scale.density})`,
  padLg: `calc(1rem * ${scale.density})`,
  // The smallest pointer target: WCAG 2.5.8 under a mouse, 2.5.5 under a finger.
  target: "1.5rem",
  touch: "2.75rem",
  icon: "1rem",
});

export const font = stylex.defineConsts({
  sans: type.sans,
  mono: type.mono,
  xs: "0.75rem",
  sm: "0.8125rem",
  md: "0.875rem",
  lg: "1rem",
  xl: "1.125rem",
  // One line of each size, so a control centres its label.
  lineXs: "1rem",
  lineSm: "1.125rem",
  lineMd: "1.25rem",
  lineLg: "1.5rem",
  lineXl: "1.75rem",
  regular: "400",
  medium: "500",
  semibold: "600",
  // Titles track a little tighter than text, as large type reads loose.
  tight: "-0.015em",
});

export const time = stylex.defineConsts({
  // Follows the pointer: hover colors, press feedback, every exit.
  instant: `calc(100ms * ${scale.motion})`,
  // Small parts: a popup, a chevron.
  fast: `calc(150ms * ${scale.motion})`,
  // Large parts: a dialog.
  slow: `calc(220ms * ${scale.motion})`,
  // An ease-out that moves on its first frame, so a panel answers the press at once.
  out: "cubic-bezier(0.23, 1, 0.32, 1)",
});

// A raised surface's edge is a ring in its shadow: the text color at a share that reads as a
// hairline on the page and still shows over a scrim, where an opaque grey would glow. A dark page
// takes a larger share, since a drop shadow shows little there.
const ring = `0 0 0 1px light-dark(color-mix(in oklab, ${palette.fg} 10%, transparent), color-mix(in oklab, ${palette.fg} 16%, transparent))`;

// A share of the palette's darkest drop, for the drops nearer the surface.
const drop = (share: number) => `color-mix(in srgb, ${palette.shadow} ${share}%, transparent)`;

export const shadow = stylex.defineConsts({
  // Lifts an outlined control off the page; dark schemes draw none.
  control: "0 1px 2px light-dark(rgb(0 0 0 / 0.04), transparent)",
  // A popup beside its anchor: the ring, a near drop and a far one.
  popup: `${ring}, 0 1px 1px ${drop(25)}, 0 4px 8px -4px ${drop(50)}, 0 16px 24px -8px ${drop(75)}`,
  // A modal surface over a scrim: the same, farther off the page.
  modal: `${ring}, 0 1px 1px ${drop(25)}, 0 8px 16px -4px ${drop(50)}, 0 24px 40px -8px ${palette.shadow}`,
});
