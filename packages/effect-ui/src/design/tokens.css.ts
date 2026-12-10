// A style module: the tokens. Three kinds, one file:
//
//   knobs     custom properties an app themes with `Token.theme`: `palette`, `corners`, `scale`,
//             `type` (`Token.vars`), and the ones an element sets for itself and what it holds:
//             `tone`, `box`, `ground`
//   measures  what the device asks of every control (`Token.consts`): no theme sets them
//   formulas  everything else: values composed over the knobs with `Css`, as plain objects
//
// A formula is a value, so it resolves on the element whose look reads it, with the knobs that
// element inherits. A theme on any element, and a `color-scheme` on any element, reach every
// formula below it, in the top layer too: effect/ui/kit draws a popover where the view wrote it.
//
// A theme sets the tokens it names and leaves the others of its group, so a region that rounds
// its corners keeps the brand around it.
//
// A group's name is the page's, shared by every style module of a build: each name here starts
// with `effectUi`, so that an app's own `palette` is a group of its own and no clash.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { coarse, dense, forced, reduced } from "./conds.css.ts";

/**
 * The colors an app themes. Each is a `light-dark()` pair, so `color-scheme` picks the scheme.
 * Under forced colors each becomes the system color of its role, and every formula follows.
 */
export const palette = Token.vars("effectUiPalette", {
  // The page, and the text on it.
  bg: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [forced]: Css.system("Canvas") },
  fg: { rest: Css.lightDark("#171717", "#ededed"), [forced]: Css.system("CanvasText") },
  // The brand: the fill of an accent control, checked marks, the focus ring.
  accent: { rest: Css.lightDark("#0068d6", "#52a8ff"), [forced]: Css.system("Highlight") },
  onAccent: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [forced]: Css.system("HighlightText") },
  danger: { rest: Css.lightDark("#cb2a2f", "#ff6166"), [forced]: Css.system("CanvasText") },
  onDanger: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [forced]: Css.system("Canvas") },
  // The darkest drop of a raised surface.
  shadow: Css.lightDark(Css.rgb(0, 0, 0, 0.1), Css.rgb(0, 0, 0, 0.6)),
});

/**
 * The corner of a control, as a circle's radius. Items take 4px less, cards 4/3 of it and modal
 * surfaces 5/3. Where the browser draws `corner-shape`, every corner is a superellipse at 3/2 of
 * its radius, which turns into the straight edge more slowly. `0.75rem` is half the height of a
 * control drawn that way, and `9999px` a pill.
 */
export const corners = Token.vars("effectUiCorners", { radius: "0.375rem" });

/**
 * Multipliers: `density` for control heights, `motion` for durations. A size's height is written
 * at a density of 1 (28, 36 and 44px); the default draws them at 24, 32 and 38px.
 */
export const scale = Token.vars("effectUiScale", { density: 0.875, motion: 1 });

/**
 * The typefaces, and the two weights below 400 that quiet text takes. A variable font draws both.
 * A static one draws its nearest lighter face, which may be its Light: set both to `400` with it.
 */
export const type = Token.vars("effectUiType", {
  sans: Css.fontStack("system-ui", "-apple-system", "Segoe UI", "sans-serif"),
  mono: Css.fontStack("ui-monospace", "SF Mono", "Menlo", "monospace"),
  // A label, a field's value.
  text: 380,
  // A caption, a description.
  quiet: 360,
});

/**
 * The colors of a toned control: `base` fills it or draws its label, `on` is the label on that
 * fill. A control sets both on itself (`tones` in looks.css.ts), so a variant is written once
 * for every tone, and an app adds a tone with one theme.
 */
export const tone = Token.vars("effectUiTone", { base: palette.fg, on: palette.bg });

/**
 * The measures of one size of control, which `sizes` in looks.css.ts sets on a control or on
 * what holds several: its height before `scale.density`, its text, the line that text and an
 * icon beside it share, and its share of `corners.radius`. A control with no size takes the one
 * around it, so a field's label, control and caption agree, and `md` on a bare page.
 */
export const box = Token.vars("effectUiBox", {
  height: "2.25rem",
  font: "0.875rem",
  line: "1.125rem",
  corner: 1,
});

/** What the device asks of every control. No theme sets these. */
export const device = Token.consts("effectUiDevice", {
  // The least height of a control: none under a mouse, WCAG 2.5.5's 44px under a finger.
  target: { rest: "0px", [coarse]: "2.75rem" },
  // One device pixel where a CSS pixel holds two, and one CSS pixel where half of one would blur.
  hair: { rest: "1px", [dense]: "0.5px" },
  // How far a segment lies inside its well: 4px under a mouse, and none under a finger, where a
  // segment as tall as the well is the 44px target.
  segment: { rest: "0.25rem", [coarse]: "0px" },
  // The least share of the radius a control's corner takes. A finger's target makes every size
  // one height, so there every size takes the largest one's share and they have one corner.
  corner: { rest: 0, [coarse]: 1.25 },
});

const noShadow = Css.shadow({ color: "#0000" });

/**
 * The two layers of a control's `box-shadow`, which `focus.ring` in looks.css.ts draws: `ring`
 * shows its keyboard focus and `edge` is its outline at rest. Each is set alone, so a hover that
 * changes the edge leaves the ring. They are the element's own: a recipe sets them by variant
 * and reads them in the same element, and what the element holds does not inherit them.
 */
export const layers = Token.local("effectUiLayers", { edge: noShadow, ring: noShadow });

/**
 * The page's surface: the fill an element lies on, which a focus ring leaves between itself and
 * the control, and the page's ink. A surface that paints another fill is made of it with
 * `Surface.make` (`surfaces` in looks.css.ts), sets the fill on itself and paints its own ink,
 * and what it holds inherits both; the build checks text with no fill of its own over each. On
 * the page they are `palette.bg` and `palette.fg` as the element sees them, so a region that
 * themes the palette needs to set nothing.
 */
export const ground = Surface.ground("effectUiGround", { fill: palette.bg, ink: palette.fg });

// The share of a mix each helper below is given, checked to the range of a share when the module
// runs: the types read no computed number.
const share = (given: number) => Css.number(given, { min: 0, max: 100 });

// A grey is the text color mixed into the page color in OKLab, so a brand that tints `bg` or `fg`
// tints every grey. A dark page needs a larger share than a light one for the same step to show,
// so each takes two shares, and `color-scheme` picks.
const grey = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(palette.fg, share(light), palette.bg),
    Css.mix(palette.fg, share(dark), palette.bg),
  );

// The text color over whatever is behind: a fill that stands off a page, a card and a dialog by
// the same step, and an edge that shows over a scrim, where an opaque grey would glow.
const wash = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(palette.fg, share(light), "transparent"),
    Css.mix(palette.fg, share(dark), "transparent"),
  );

// The same from a control's tone, so an outlined or soft control takes its tone's tint.
const tint = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(tone.base, share(light), "transparent"),
    Css.mix(tone.base, share(dark), "transparent"),
  );

export const color = {
  bg: palette.bg,
  // The fill of whatever surface an element lies on: the page, a card, a popup, a sunken band.
  // For what is cut out of that surface, such as the gap inside a focus ring.
  surface: ground.fill,
  // A surface off the page: a card, a popup, a dialog. On a dark page it is a step lighter, since
  // a shadow shows little there.
  raised: Css.lightDark(palette.bg, Css.mix(palette.fg, 4.5, palette.bg)),
  // Wells, the footer of a card.
  bgSubtle: grey(2.5, 5),
  // Under the pointer, and the highlighted item of a list.
  bgHover: grey(5, 10),
  // The fill of a field. It marks the field at rest, at 1.05:1 or more against what is behind
  // it, where its edge is a hairline.
  field: wash(4, 8),
  // The fill of an outlined control: the page's on a light page, a step above it on a dark one.
  control: Css.lightDark(palette.bg, Css.mix(palette.fg, 7, "transparent")),
  // Hairlines: separators.
  border: grey(9, 15),
  // The hairline of a raised surface, as its shadow draws it: an arrow on a popup's edge takes it.
  edge: wash(14, 16),
  // The edge of a hovered or open control.
  borderStrong: grey(20, 30),
  // Secondary text, captions and placeholders: as quiet as 4.5:1 allows on bg, on raised, on
  // bgSubtle, on a field and on bgHover. Weight quiets them further.
  fgMuted: grey(62, 68),
  fg: palette.fg,
  ring: palette.accent,
  scrim: Css.lightDark(Css.rgb(0, 0, 0, 0.4), Css.rgb(0, 0, 0, 0.64)),
  // A toned fill under the pointer: away from its own label color, darker on a light page and
  // lighter on a dark one, so the label keeps 4.5:1. Toward the label, white on the accent's
  // hover was 3.99:1. Under forced colors, where a solid fill keeps its colors, it is the
  // tone's own system color: a mix with black there would draw over the user's.
  toneHover: {
    rest: Css.mix(tone.base, 86, Css.lightDark("#000000", "#ffffff")),
    [forced]: tone.base,
  },
  // A tone as the label of a soft, ghost or outline control: its base a step away from the
  // page, darker on a light one and lighter on a dark one, so it keeps 4.5:1 on the tone's own
  // tint over every surface.
  toneInk: Css.lightDark(Css.mix(tone.base, 90, "#000000"), Css.mix(tone.base, 90, "#ffffff")),
  // An outlined control's fill under the pointer.
  toneWash: Css.lightDark(Css.mix(tone.base, 5, palette.bg), Css.mix(tone.base, 13, "transparent")),
  // A tint of the tone over anything: soft controls, the hover of a ghost one.
  toneSoft: tint(8, 10),
  toneSoftHover: tint(14, 17),
};

// A smoothed corner takes this many times a circle's radius: it turns into the straight edge
// sooner and more slowly, so at the same radius it would look less round.
const smooth = 1.5;

// A popup's corner stops growing where its items would turn into pills, and a card's and a modal
// surface's where they would turn into ellipses, so a theme of round controls keeps its boxes.
const popup = Css.min(corners.radius, "1.25rem");

// Thirds are divided, not multiplied by the decimal JavaScript makes of 4 / 3: a minifier
// rounds that decimal, and WebKit then computes a corner of 15.00003px.
const card = Css.min(Css.over(Css.times(corners.radius, 4), 3), "1.75rem");

const modal = Css.min(Css.over(Css.times(corners.radius, 5), 3), "2rem");

// A control's share of the theme's radius: its size's, and the device's at least, so controls a
// finger's target has made one height have one corner.
const cornerShare = Css.max(box.corner, device.corner);

const control = Css.times(corners.radius, cornerShare);

const label = Css.times(corners.radius, box.corner);

// Each corner twice: as a circle's radius, and for a browser that draws `corner-shape`. A look
// writes both, with `cornerShape: radius.curve`, as `corner` in looks.css.ts does.
export const radius = {
  // Between a circle (1) and a squircle (2): the curve a drawing tool's corner smoothing gives,
  // which still closes a control of the largest radius into a pill.
  curve: Css.superellipse(1.5),
  // Follows the control's size, so every size is as round for its height.
  control,
  controlSmooth: Css.times(control, smooth),
  // A box that takes no pointer, such as a tooltip's label: its size's share whatever the device,
  // since it never grows to a finger's target.
  label,
  labelSmooth: Css.times(label, smooth),
  // A box 4px inside a control, such as a chip in a field: concentric with the control's corner.
  inset: Css.max("0px", Css.minus(control, "0.25rem")),
  insetSmooth: Css.max("0px", Css.times(Css.minus(control, "0.25rem"), smooth)),
  // A box 4px around a control, such as a bar of small buttons: concentric with the control's
  // corner, and square where the control is.
  outset: Css.min(Css.plus(control, "0.25rem"), Css.times(control, 2)),
  outsetSmooth: Css.min(
    Css.times(Css.plus(control, "0.25rem"), smooth),
    Css.times(Css.times(control, 2), smooth),
  ),
  // An item in a popup: concentric with the popup's corner across its 4px padding.
  item: Css.minus(popup, "0.25rem"),
  itemSmooth: Css.times(Css.minus(popup, "0.25rem"), smooth),
  // A checkbox's box, the line square: 3/8 of the theme's radius, so it squares off with the
  // controls, and no rounder than 3/10 of the line, so a round theme does not turn it into a radio.
  mark: Css.min(Css.times(corners.radius, 0.375), Css.times("1lh", 0.3)),
  markSmooth: Css.min(
    Css.times(Css.times(corners.radius, 0.375), smooth),
    Css.times(Css.times("1lh", 0.3), smooth),
  ),
  popup,
  popupSmooth: Css.times(popup, smooth),
  card,
  cardSmooth: Css.times(card, smooth),
  modal,
  modalSmooth: Css.times(modal, smooth),
} as const;

/** A radius that closes a box into a pill, and a square into a circle. */
export const pill = "9999px";

// A 4px grid, and `gap`: the one distance between two things that read as one, such as an icon
// and its label, a label and its control, a control and its caption.
export const space = {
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
} as const;

// A control's height as it is drawn: its size's, times the density, on whole pairs of pixels so
// that what is centred in it falls on a pixel.
const drawn = Css.round(Css.times(box.height, scale.density), "2px");

// A control's height: the drawn one, and the device's target at least.
const height = Css.max(drawn, device.target);

// The space beside an icon that is as far from the control's end as from its top and bottom,
// so the icon is concentric with the corner. `1lh` is the control's line, which is the icon's box.
const cap = Css.times(Css.minus(height, "1lh"), 0.5);

const labelCap = Css.times(Css.minus(drawn, "1lh"), 0.5);

// The measures every control derives from its size. They hold on an element whose `line-height`
// is `box.line`.
export const size = {
  height,
  // The inline padding of a control whose end holds an icon, and of a field: an icon button is
  // square with it. A label and a caption are indented by it, so they start where the icon does.
  cap,
  // The inline padding of an end that holds text: a label stands a gap further in than an icon.
  pad: Css.plus(cap, space.gap),
  // Where a field's text starts behind an icon in its cap.
  capText: Css.plus(Css.plus(cap, "1lh"), space.gap),
  // An item in a popup: a control less the popup's padding, so the highlighted item is as tall
  // as the trigger is inside its edge.
  item: Css.max(Css.minus(drawn, "0.25rem"), device.target),
  // The cap of a box that takes no pointer, such as a tooltip's label: as a control's, at its
  // size and density, but never grown to a finger's target.
  labelCap,
  // The same, a gap further in: where a label's text starts.
  labelPad: Css.plus(labelCap, space.gap),
  // The smallest pointer target: WCAG 2.5.8 under a mouse, 2.5.5 under a finger.
  target: Css.max("1.5rem", device.target),
  // A control's height with no target to meet, for what is drawn at a control's size and takes
  // no press, such as an avatar: it lines up with the controls in its row under a mouse.
  drawn,
} as const;

// The typefaces and the two quiet weights are `type`'s tokens, read as `type.sans` and
// `type.quiet`.
/** An icon's box: the line of the text beside it. */
export const glyph = "1lh";

export const font = {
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
  regular: 400,
  medium: 500,
  semibold: 600,
  // Titles track a little tighter than text, as large type reads loose.
  tight: "-0.015em",
} as const;

export const time = {
  // Follows the pointer: hover colors, press feedback, every exit.
  instant: Css.times("100ms", scale.motion),
  // Small parts: a popup, a chevron.
  fast: Css.times("150ms", scale.motion),
  // Large parts: a dialog.
  slow: Css.times("220ms", scale.motion),
  // An ease-out that moves on its first frame, so a panel answers the press at once.
  out: Css.cubicBezier(0.23, 1, 0.32, 1),
};

// The durations of what moves before `scale.motion`: 0s where the reader asks the page to move
// less, since no engine stops a transition there (WCAG 2.2 2.3.3).
const moving = Token.consts("effectUiMoves", {
  instant: { rest: "100ms", [reduced]: "0s" },
  fast: { rest: "150ms", [reduced]: "0s" },
  slow: { rest: "220ms", [reduced]: "0s" },
});

/**
 * The durations of a transition of a key that moves (`scale`, `translate`, a size): `time`'s,
 * and 0s under reduced motion. A fade keeps `time`'s: `Css.list(time.fast, moves.fast)` for
 * `opacity` and `scale`.
 */
export const moves = {
  instant: Css.times(moving.instant, scale.motion),
  fast: Css.times(moving.fast, scale.motion),
  slow: Css.times(moving.slow, scale.motion),
};

// An edge is drawn by shadows, not by a border, so it takes no room and a control's padding is
// its geometry: a hairline around the box, a drop under it and a glow inside its top. A dark page
// takes a softer drop and glow, since both read stronger there.
//
// A helper is generic in what its ink reads, so the shadow's type keeps the token groups the ink
// reads. The ink is a composed color: a constructor holds text it is given to how a key spells it,
// which the types read of a literal and not of a type parameter.
const line = <R extends string>(ink: Css.Value<"color", R>) =>
  Css.shadow({ spread: device.hair, color: ink });

const drop = Css.shadow({
  y: device.hair,
  blur: device.hair,
  color: Css.lightDark(Css.rgb(0, 0, 0, 0.15), Css.rgb(0, 0, 0, 0.08)),
});

const glow = Css.shadow({
  inset: true,
  y: device.hair,
  color: Css.lightDark(Css.rgb(255, 255, 255, 0.2), Css.rgb(255, 255, 255, 0.16)),
});

// A share of the palette's darkest drop, for the drops nearer the surface.
const far = (given: number) => Css.mix(palette.shadow, share(given), "transparent", "srgb");

// A focus ring: 2px of the fill behind the control, then 2px of the ring's color, so it follows
// the corner 4px out and stands clear of the control on any surface.
const ring = <R extends string>(ink: Css.Value<"color", R>) =>
  Css.shadows(
    Css.shadow({ spread: "2px", color: ground.fill }),
    Css.shadow({ spread: "4px", color: ink }),
  );

export const shadow = {
  none: noShadow,
  // A field, and a card's hairline with it.
  edge: Css.shadows(line(wash(16, 14)), drop, glow),
  // The same under the pointer, and while the control's popup shows: 3:1 against the field.
  edgeStrong: Css.shadows(line(wash(48, 40)), drop, glow),
  // A field whose value is wrong: a whole pixel, in the danger color.
  edgeInvalid: Css.shadows(Css.shadow({ spread: "1px", color: palette.danger }), drop, glow),
  // An outlined control, whose hairline takes its tone.
  edgeTone: Css.shadows(line(tint(18, 18)), drop, glow),
  edgeToneStrong: Css.shadows(line(tint(34, 34)), drop, glow),
  // A filled control: lit from above, with no hairline.
  lift: Css.shadows(drop, glow),
  // A card on the page.
  card: Css.shadows(
    line(wash(12, 12)),
    Css.shadow({
      y: "1px",
      blur: "2px",
      color: Css.lightDark(Css.rgb(0, 0, 0, 0.04), "transparent"),
    }),
    glow,
  ),
  // A popup beside its anchor: the hairline, a near drop and a far one.
  popup: Css.shadows(
    line(wash(14, 16)),
    glow,
    Css.shadow({ y: "1px", blur: "1px", color: far(25) }),
    Css.shadow({ y: "4px", blur: "8px", spread: "-4px", color: far(50) }),
    Css.shadow({ y: "16px", blur: "24px", spread: "-8px", color: far(75) }),
  ),
  // A modal surface over a scrim: the same, farther off the page.
  modal: Css.shadows(
    line(wash(14, 16)),
    glow,
    Css.shadow({ y: "1px", blur: "1px", color: far(25) }),
    Css.shadow({ y: "8px", blur: "16px", spread: "-4px", color: far(50) }),
    Css.shadow({ y: "24px", blur: "40px", spread: "-8px", color: palette.shadow }),
  ),
  ring: ring(palette.accent),
  ringInvalid: ring(palette.danger),
  // Inside the box, for an element with no room of its own outside it: `focus.inside` in
  // looks.css.ts.
  ringInside: Css.shadow({ inset: true, spread: "2px", color: palette.accent }),
};
