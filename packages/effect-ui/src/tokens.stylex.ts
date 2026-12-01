// The tokens. Two kinds, one file:
//
//   knobs     custom properties an app themes: `palette`, `corners`, `scale`, `type`
//             (stylex.defineVars), and the ones an element sets on itself: `tone`, `box`, `layers`
//   formulas  everything else (stylex.defineConsts): values written over the knobs, which StyleX
//             inlines where a style uses them
//
// A formula is inlined, so it resolves on the element that uses it, with the knobs that element
// inherits. A `stylex.createTheme` on any element, and a `color-scheme` on any element, reach
// every formula below it, in the top layer too: @effect/ui-kit draws a popover where the view
// wrote it. A derived custom property declared at :root would keep the root's knobs, so a knob
// an element inherits holds a plain value, and one that names another knob, as `tone` does, is
// set by each element that reads it.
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

/**
 * The corner of a control, as a circle's radius. Items take 4px less, cards 4/3 of it and modal
 * surfaces 5/3. Where the browser draws `corner-shape`, every corner is a superellipse at 3/2 of
 * its radius, which turns into the straight edge more slowly. `0.75rem` is half the height of a
 * control drawn that way, and `9999px` a pill.
 */
export const corners = stylex.defineVars({ radius: "0.375rem" });

/**
 * Multipliers: `density` for control heights, `motion` for durations. A size's height is written
 * at a density of 1 (28, 36 and 44px); the default draws them at 24, 32 and 38px.
 */
export const scale = stylex.defineVars({ density: "0.875", motion: "1" });

/**
 * The typefaces, and the two weights below 400 that quiet text takes. A variable font draws both.
 * A static one draws its nearest lighter face, which may be its Light: set both to `400` with it.
 */
export const type = stylex.defineVars({
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, monospace',
  // A label, a field's value.
  text: "380",
  // A caption, a description.
  quiet: "360",
});

/**
 * The colors of a toned control: `base` fills it or draws its label, `on` is the label on that
 * fill. A control sets both on itself (`tones` in looks.ts), so a variant is written once for
 * every tone, and an app adds a tone with two declarations.
 */
export const tone = stylex.defineVars({ base: palette.fg, on: palette.bg });

/**
 * The measures of one size of control, which `sizes` in looks.ts sets on a control or on what
 * holds several: its height before `scale.density`, its text, the line that text and an icon
 * beside it share, and its share of `corners.radius`. A control with no size takes the one
 * around it, so a field's label, control and caption agree, and `md` on a bare page.
 */
export const box = stylex.defineVars({
  height: "2.25rem",
  font: "0.875rem",
  line: "1.125rem",
  corner: "1",
});

/** What the device asks of every control. No theme sets these. */
export const device = stylex.defineVars({
  // The least height of a control: none under a mouse, WCAG 2.5.5's 44px under a finger.
  target: { default: "0px", "@media (pointer: coarse)": "2.75rem" },
  // One device pixel where a CSS pixel holds two, and one CSS pixel where half of one would blur.
  hair: { default: "1px", "@media (min-resolution: 1.5dppx)": "0.5px" },
  // How far a segment lies inside its well: 4px under a mouse, and none under a finger, where a
  // segment as tall as the well is the 44px target.
  segment: { default: "0.25rem", "@media (pointer: coarse)": "0px" },
  // The least share of the radius a control's corner takes. A finger's target makes every size
  // one height, so there every size takes the largest one's share and they have one corner.
  corner: { default: "0", "@media (pointer: coarse)": "1.25" },
});

/**
 * The two layers of a control's `box-shadow`, which `focus.ring` in looks.ts draws: `ring` shows
 * its keyboard focus and `edge` is its outline at rest. Each is set alone, so a hover that
 * changes the edge leaves the ring. An element that reads them sets both.
 *
 * `surface` is the fill of the surface an element lies on, which a focus ring leaves between
 * itself and the control. A surface that paints a fill other than the page's sets it on itself
 * (`surface` in looks.ts does), and what it holds inherits it. It has no value on the page, where
 * the ring falls back to `palette.bg` as the focused element sees it, so a region that themes
 * the palette needs to set nothing.
 */
export const layers = stylex.defineVars({
  edge: "0 0 #0000",
  ring: "0 0 #0000",
  surface: "initial",
});

// A grey is the text color mixed into the page color in OKLab, so a brand that tints `bg` or `fg`
// tints every grey. A dark page needs a larger share than a light one for the same step to show,
// so each takes two shares, and `color-scheme` picks.
const grey = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab, ${palette.fg} ${light}%, ${palette.bg}), color-mix(in oklab, ${palette.fg} ${dark}%, ${palette.bg}))`;

// The text color over whatever is behind: a fill that stands off a page, a card and a dialog by
// the same step, and an edge that shows over a scrim, where an opaque grey would glow.
const wash = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab, ${palette.fg} ${light}%, transparent), color-mix(in oklab, ${palette.fg} ${dark}%, transparent))`;

// The same from a control's tone, so an outlined or soft control takes its tone's tint.
const tint = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab, ${tone.base} ${light}%, transparent), color-mix(in oklab, ${tone.base} ${dark}%, transparent))`;

// The fill behind an element: the surface's it lies on, and the page's where no surface sets one.
// `layers.surface` is `var(--name)`, and a fallback goes inside those brackets.
const behind = `var(${layers.surface.slice(4, -1)}, ${palette.bg})`;

export const color = stylex.defineConsts({
  bg: palette.bg,
  // The fill of whatever surface an element lies on: the page, a card, a popup, a sunken band.
  // For what is cut out of that surface, such as the gap inside a focus ring.
  surface: behind,
  // A surface off the page: a card, a popup, a dialog. On a dark page it is a step lighter, since
  // a shadow shows little there.
  raised: `light-dark(${palette.bg}, color-mix(in oklab, ${palette.fg} 4.5%, ${palette.bg}))`,
  // Wells, the footer of a card.
  bgSubtle: grey(2.5, 5),
  // Under the pointer, and the highlighted item of a list.
  bgHover: grey(5, 10),
  // The fill of a field. It marks the field at rest, at 1.05:1 or more against what is behind
  // it, where its edge is a hairline.
  field: wash(4, 8),
  // The fill of an outlined control: the page's on a light page, a step above it on a dark one.
  control: `light-dark(${palette.bg}, color-mix(in oklab, ${palette.fg} 7%, transparent))`,
  // Hairlines: separators.
  border: grey(9, 15),
  // The hairline of a raised surface, as its shadow draws it: an arrow on a popup's edge takes it.
  edge: wash(14, 16),
  // The edge of a hovered or open control.
  borderStrong: grey(20, 30),
  // Secondary text, captions and placeholders: as quiet as 4.5:1 allows on bg, on raised, on
  // bgSubtle, on a field and on bgHover, which test/browser/contrast.test.ts measures. Weight
  // quiets them further.
  fgMuted: grey(62, 66),
  fg: palette.fg,
  ring: palette.accent,
  scrim: "light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.64))",
  // A toned fill under the pointer: toward its own label color.
  toneHover: `color-mix(in oklab, ${tone.base} 86%, ${tone.on})`,
  // An outlined control's fill under the pointer.
  toneWash: `light-dark(color-mix(in oklab, ${tone.base} 5%, ${palette.bg}), color-mix(in oklab, ${tone.base} 13%, transparent))`,
  // A tint of the tone over anything: soft controls, the hover of a ghost one.
  toneSoft: tint(8, 10),
  toneSoftHover: tint(14, 17),
});

// A smoothed corner takes this many times a circle's radius: it turns into the straight edge
// sooner and more slowly, so at the same radius it would look less round.
const smooth = 1.5;

// A popup's corner stops growing where its items would turn into pills, and a card's and a modal
// surface's where they would turn into ellipses, so a theme of round controls keeps its boxes.
const popup = `min(${corners.radius}, 1.25rem)`;

const card = `min(calc(${corners.radius} * 4 / 3), 1.75rem)`;

const modal = `min(calc(${corners.radius} * 5 / 3), 2rem)`;

// A control's share of the theme's radius: its size's, and the device's at least, so controls a
// finger's target has made one height have one corner.
const cornerShare = `max(${box.corner}, ${device.corner})`;

// Each corner twice: as a circle's radius, and for `@supports (corner-shape: squircle)`. A look
// writes both, with `cornerShape: radius.curve`, as `corner` in looks.ts does.
export const radius = stylex.defineConsts({
  // Between a circle (1) and a squircle (2): the curve a drawing tool's corner smoothing gives,
  // which still closes a control of the largest radius into a pill.
  curve: "superellipse(1.5)",
  // Follows the control's size, so every size is as round for its height.
  control: `calc(${corners.radius} * ${cornerShare})`,
  controlSmooth: `calc(${corners.radius} * ${cornerShare} * ${smooth})`,
  // A box that takes no pointer, such as a tooltip's label: its size's share whatever the device,
  // since it never grows to a finger's target.
  label: `calc(${corners.radius} * ${box.corner})`,
  labelSmooth: `calc(${corners.radius} * ${box.corner} * ${smooth})`,
  // A box 4px inside a control, such as a chip in a field: concentric with the control's corner.
  inset: `max(0px, calc(${corners.radius} * ${cornerShare} - 0.25rem))`,
  insetSmooth: `max(0px, calc((${corners.radius} * ${cornerShare} - 0.25rem) * ${smooth}))`,
  // A box 4px around a control, such as a bar of small buttons: concentric with the control's
  // corner, and square where the control is.
  outset: `min(calc(${corners.radius} * ${cornerShare} + 0.25rem), calc(${corners.radius} * ${cornerShare} * 2))`,
  outsetSmooth: `min(calc((${corners.radius} * ${cornerShare} + 0.25rem) * ${smooth}), calc(${corners.radius} * ${cornerShare} * 2 * ${smooth}))`,
  // An item in a popup: concentric with the popup's corner across its 4px padding.
  item: `calc(${popup} - 0.25rem)`,
  itemSmooth: `calc((${popup} - 0.25rem) * ${smooth})`,
  // A checkbox's box, the line square: 3/8 of the theme's radius, so it squares off with the
  // controls, and no rounder than 3/10 of the line, so a round theme does not turn it into a radio.
  mark: `min(calc(${corners.radius} * 0.375), calc(1lh * 0.3))`,
  markSmooth: `min(calc(${corners.radius} * 0.375 * ${smooth}), calc(1lh * 0.3 * ${smooth}))`,
  popup,
  popupSmooth: `calc(${popup} * ${smooth})`,
  card,
  cardSmooth: `calc(${card} * ${smooth})`,
  modal,
  modalSmooth: `calc(${modal} * ${smooth})`,
  full: "9999px",
});

// A 4px grid, and `gap`: the one distance between two things that read as one, such as an icon
// and its label, a label and its control, a control and its caption.
export const space = stylex.defineConsts({
  gap: "0.375rem",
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

// A control's height as it is drawn: its size's, times the density, on whole pairs of pixels so
// that what is centred in it falls on a pixel.
const drawn = `round(nearest, calc(${box.height} * ${scale.density}), 2px)`;

// A control's height: the drawn one, and the device's target at least.
const height = `max(${drawn}, ${device.target})`;

// The space beside an icon that is as far from the control's end as from its top and bottom,
// so the icon is concentric with the corner. `1lh` is the control's line, which is the icon's box.
const cap = `calc((${height} - 1lh) / 2)`;

// The measures every control derives from its size. They hold on an element whose `line-height`
// is `box.line`.
export const size = stylex.defineConsts({
  height,
  // The inline padding of a control whose end holds an icon, and of a field: an icon button is
  // square with it. A label and a caption are indented by it, so they start where the icon does.
  cap,
  // The inline padding of an end that holds text: a label stands a gap further in than an icon.
  pad: `calc((${height} - 1lh) / 2 + ${space.gap})`,
  // Where a field's text starts behind an icon in its cap.
  capText: `calc((${height} - 1lh) / 2 + 1lh + ${space.gap})`,
  // An item in a popup: a control less the popup's padding, so the highlighted item is as tall
  // as the trigger is inside its edge.
  item: `max(calc(${drawn} - 0.25rem), ${device.target})`,
  // The cap of a box that takes no pointer, such as a tooltip's label: as a control's, at its
  // size and density, but never grown to a finger's target.
  labelCap: `calc((${drawn} - 1lh) / 2)`,
  // The same, a gap further in: where a label's text starts.
  labelPad: `calc((${drawn} - 1lh) / 2 + ${space.gap})`,
  // The smallest pointer target: WCAG 2.5.8 under a mouse, 2.5.5 under a finger.
  target: `max(1.5rem, ${device.target})`,
  // An icon's box: the line of the text beside it.
  icon: "1lh",
  // A control's height with no target to meet, for what is drawn at a control's size and takes
  // no press, such as an avatar: it lines up with the controls in its row under a mouse.
  drawn,
});

export const font = stylex.defineConsts({
  sans: type.sans,
  mono: type.mono,
  xs: "0.75rem",
  sm: "0.8125rem",
  md: "0.875rem",
  lg: "1rem",
  xl: "1.125rem",
  // One line of each size of running text. A control's line is its size's, `box.line`.
  lineXs: "1rem",
  lineSm: "1.125rem",
  lineMd: "1.25rem",
  lineLg: "1.5rem",
  lineXl: "1.75rem",
  // Secondary text is quiet by its weight and its color, at the size of the text it sits by.
  quiet: type.quiet,
  text: type.text,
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

// An edge is drawn by shadows, not by a border, so it takes no room and a control's padding is
// its geometry: a hairline around the box, a drop under it and a glow inside its top. A dark page
// takes a softer drop and glow, since both read stronger there.
const line = (ink: string) => `0 0 0 ${device.hair} ${ink}`;

const drop = `0 ${device.hair} ${device.hair} light-dark(rgb(0 0 0 / 0.15), rgb(0 0 0 / 0.08))`;

const glow = `inset 0 ${device.hair} 0 light-dark(rgb(255 255 255 / 0.2), rgb(255 255 255 / 0.16))`;

// A share of the palette's darkest drop, for the drops nearer the surface.
const far = (share: number) => `color-mix(in srgb, ${palette.shadow} ${share}%, transparent)`;

// A focus ring: 2px of the fill behind the control, then 2px of the ring's color, so it follows
// the corner 4px out and stands clear of the control on any surface.
const ring = (ink: string) => `0 0 0 2px ${behind}, 0 0 0 4px ${ink}`;

export const shadow = stylex.defineConsts({
  none: "0 0 #0000",
  // A field, and a card's hairline with it.
  edge: `${line(wash(16, 14))}, ${drop}, ${glow}`,
  // The same under the pointer, and while the control's popup shows: 3:1 against the field.
  edgeStrong: `${line(wash(48, 40))}, ${drop}, ${glow}`,
  // A field whose value is wrong: a whole pixel, in the danger color.
  edgeInvalid: `0 0 0 1px ${palette.danger}, ${drop}, ${glow}`,
  // An outlined control, whose hairline takes its tone.
  edgeTone: `${line(tint(18, 18))}, ${drop}, ${glow}`,
  edgeToneStrong: `${line(tint(34, 34))}, ${drop}, ${glow}`,
  // A filled control: lit from above, with no hairline.
  lift: `${drop}, ${glow}`,
  // A card on the page.
  card: `${line(wash(12, 12))}, 0 1px 2px light-dark(rgb(0 0 0 / 0.04), transparent), ${glow}`,
  // A popup beside its anchor: the hairline, a near drop and a far one.
  popup: `${line(wash(14, 16))}, ${glow}, 0 1px 1px ${far(25)}, 0 4px 8px -4px ${far(50)}, 0 16px 24px -8px ${far(75)}`,
  // A modal surface over a scrim: the same, farther off the page.
  modal: `${line(wash(14, 16))}, ${glow}, 0 1px 1px ${far(25)}, 0 8px 16px -4px ${far(50)}, 0 24px 40px -8px ${palette.shadow}`,
  ring: ring(palette.accent),
  ringInvalid: ring(palette.danger),
  // Inside the box, for an element with no room of its own outside it: `focus.inside` in looks.ts.
  ringInside: `inset 0 0 0 2px ${palette.accent}`,
});

/**
 * On a Tabs indicator, so the active tab leaves its mark to the indicator once @effect/ui-kit has
 * measured it and shows it: the server's HTML, and a list drawn without one, mark the tab itself.
 */
export const tabsIndicator = stylex.defineMarker();
