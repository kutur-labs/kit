// A style module: the tokens of ../../../parity/app/tokens.css.ts. What differs is the head: a
// default by condition is its branches. The formulas below it are the parity app's, unchanged.
import * as Css from "../../src/Css.ts";
import * as Motion from "../../src/Motion.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import { coarse, dense } from "./conds.css.ts";

/** The colors an app themes. Under forced colors the browser draws the user's in their place. */
export const palette = Token.vars("palette", {
  bg: Css.lightDark("#ffffff", "#0a0a0a"),
  fg: Css.lightDark("#171717", "#ededed"),
  accent: Css.lightDark("#0068d6", "#52a8ff"),
  onAccent: Css.lightDark("#ffffff", "#0a0a0a"),
  danger: Css.lightDark("#cb2a2f", "#ff6166"),
  onDanger: Css.lightDark("#ffffff", "#0a0a0a"),
  shadow: Css.lightDark(Css.rgb(0, 0, 0, 0.1), Css.rgb(0, 0, 0, 0.6)),
});

export const corners = Token.vars("corners", { radius: "0.375rem" });

/**
 * The page's own measures. No theme sets a group made by `Token.consts`, so a recipe reads these
 * in a key its contract refuses a caller, and no contract lists them.
 */
export const scale = Token.consts("scale", { density: 0.875, motion: 1 });

export const type = Token.consts("type", {
  sans: Css.fontStack("system-ui", "-apple-system", "Segoe UI", "sans-serif"),
  mono: Css.fontStack("ui-monospace", "SF Mono", "Menlo", "monospace"),
  text: 380,
  quiet: 360,
});

/** A toned control's colors. A default that reads a token follows a subtree's theme. */
export const tone = Token.vars("tone", { base: palette.fg, on: palette.bg });

/** The sizes text is drawn at. */
export const textSize = TypeScale.make({
  xs: "0.75rem",
  sm: "0.8125rem",
  md: "0.875rem",
  control: "0.9375rem",
  lg: "1rem",
  xl: "1.125rem",
});

export const box = Token.vars("box", {
  height: "2.25rem",
  font: textSize.md,
  line: "1.125rem",
  corner: 1,
});

/** What the device asks of every control. */
export const device = Token.consts("device", {
  target: { rest: "0px", [coarse]: "2.75rem" },
  hair: { rest: "1px", [dense]: "0.5px" },
  segment: { rest: "0.25rem", [coarse]: "0px" },
  corner: { rest: 0, [coarse]: 1.25 },
});

const noShadow = Css.shadow({ color: "#0000" });

/**
 * The layers of an element's box shadow. They are the element's own: a recipe sets them by
 * variant and reads them in the same element, and a theme of a card does not reach its button.
 */
export const layers = Token.local("layers", { edge: noShadow });

/** The focus ring's color: a field whose value is wrong themes it with the danger color. */
export const focusColor = Token.vars("focus", { ring: palette.accent });

/** The fill an element sits on, until a surface inside sets its own: a focus ring's gap reads it. */
export const ground = Token.vars("ground", { fill: palette.bg });

// A share of a mix the helpers below are given, checked to the range of a share.
const share = (given: number) => Css.number(given, { min: 0, max: 100 });

const grey = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(palette.fg, share(light), palette.bg),
    Css.mix(palette.fg, share(dark), palette.bg),
  );

const wash = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(palette.fg, share(light), "transparent"),
    Css.mix(palette.fg, share(dark), "transparent"),
  );

const tint = (light: number, dark: number) =>
  Css.lightDark(
    Css.mix(tone.base, share(light), "transparent"),
    Css.mix(tone.base, share(dark), "transparent"),
  );

export const color = {
  bg: palette.bg,
  surface: ground.fill,
  raised: Css.lightDark(palette.bg, Css.mix(palette.fg, 4.5, palette.bg)),
  bgSubtle: grey(2.5, 5),
  bgHover: grey(5, 10),
  field: wash(4, 8),
  control: Css.lightDark(palette.bg, Css.mix(palette.fg, 7, "transparent")),
  border: grey(9, 15),
  edge: wash(14, 16),
  borderStrong: grey(20, 30),
  fgMuted: grey(62, 66),
  fg: palette.fg,
  ring: palette.accent,
  scrim: Css.lightDark(Css.rgb(0, 0, 0, 0.4), Css.rgb(0, 0, 0, 0.64)),
  toneHover: Css.mix(tone.base, 86, tone.on),
  toneWash: Css.lightDark(Css.mix(tone.base, 5, palette.bg), Css.mix(tone.base, 13, "transparent")),
  toneSoft: tint(8, 10),
  toneSoftHover: tint(14, 17),
};

const smooth = 1.5;

const popup = Css.min(corners.radius, "1.25rem");

// Thirds are divided, not multiplied by the decimal JavaScript makes of 4 / 3: a minifier
// rounds that decimal, and WebKit then computes a corner of 15.00003px.
const card = Css.min(Css.over(Css.times(corners.radius, 4), 3), "1.75rem");

const modal = Css.min(Css.over(Css.times(corners.radius, 5), 3), "2rem");

const cornerShare = Css.max(box.corner, device.corner);

const control = Css.times(corners.radius, cornerShare);

const controlSmooth = Css.times(control, smooth);

export const radius = {
  curve: Css.superellipse(1.5),
  control,
  controlSmooth,
  item: Css.minus(popup, "0.25rem"),
  itemSmooth: Css.times(Css.minus(popup, "0.25rem"), smooth),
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
  full: "9999px",
} as const;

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

// A control's height as it is drawn: on whole pairs of pixels.
const drawn = Css.round(Css.times(box.height, scale.density), "2px");

const height = Css.max(drawn, device.target);

const cap = Css.times(Css.minus(height, "1lh"), 0.5);

export const size = {
  height,
  cap,
  pad: Css.plus(cap, space.gap),
  item: Css.max(Css.minus(drawn, "0.25rem"), device.target),
  target: Css.max("1.5rem", device.target),
  icon: "1lh",
  drawn,
} as const;

export const font = {
  sans: type.sans,
  mono: type.mono,
  xs: textSize.xs,
  sm: textSize.sm,
  md: textSize.md,
  lg: textSize.lg,
  xl: textSize.xl,
  lineXs: "1rem",
  lineSm: "1.125rem",
  lineMd: "1.25rem",
  lineLg: "1.5rem",
  lineXl: "1.75rem",
  quiet: type.quiet,
  text: type.text,
  regular: 400,
  medium: 500,
  semibold: 600,
  tight: "-0.015em",
} as const;

export const time = {
  instant: Css.times("100ms", scale.motion),
  fast: Css.times("150ms", scale.motion),
  slow: Css.times("220ms", scale.motion),
  out: Css.cubicBezier(0.23, 1, 0.32, 1),
};

/** The durations of what moves: `time`'s, and 0s under reduced motion. */
export const moves = {
  instant: Motion.calmed(time.instant),
  fast: Motion.calmed(time.fast),
};

// A helper takes `Css.Value<kind>`, which reads no fact of a part: `Css.In["color"]` would make
// every look that calls it one that reads some fact.
const line = (ink: Css.Value<"color">) => Css.shadow({ spread: device.hair, color: ink });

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

const far = (given: number) => Css.mix(palette.shadow, share(given), "transparent", "srgb");

export const shadow = {
  none: noShadow,
  edge: Css.shadows(line(wash(16, 14)), drop, glow),
  edgeStrong: Css.shadows(line(wash(48, 40)), drop, glow),
  edgeInvalid: Css.shadows(Css.shadow({ spread: "1px", color: palette.danger }), drop, glow),
  edgeTone: Css.shadows(line(tint(18, 18)), drop, glow),
  edgeToneStrong: Css.shadows(line(tint(34, 34)), drop, glow),
  lift: Css.shadows(drop, glow),
  popup: Css.shadows(
    line(wash(14, 16)),
    glow,
    Css.shadow({ y: "1px", blur: "1px", color: far(25) }),
    Css.shadow({ y: "4px", blur: "8px", spread: "-4px", color: far(50) }),
    Css.shadow({ y: "16px", blur: "24px", spread: "-8px", color: far(75) }),
  ),
  modal: Css.shadows(
    line(wash(14, 16)),
    glow,
    Css.shadow({ y: "1px", blur: "1px", color: far(25) }),
    Css.shadow({ y: "8px", blur: "16px", spread: "-4px", color: far(50) }),
    Css.shadow({ y: "24px", blur: "40px", spread: "-8px", color: palette.shadow }),
  ),
};
