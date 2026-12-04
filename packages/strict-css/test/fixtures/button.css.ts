// A style module: Button's looks and its contract. A state effect/ui/kit marks with a `data-*`
// attribute is a step of a cascade, so the component passes no `disabled && ...`.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Token from "../../src/Token.ts";
import * as Facts from "./facts.ts";
import {
  box,
  corners,
  edge,
  palette,
  progress,
  ring,
  scale,
  time,
  tone,
  wash,
} from "./tokens.css.ts";

const disabled = Cond.state("disabled");

const pressable = Cond.all(Cond.hover, Cond.not(disabled));

/**
 * The button's root: a caller may set every property but `boxShadow`, which holds the focus
 * ring, and may theme these groups.
 */
export const button = Part.deny(Facts.Button.root, ["boxShadow"], ["--tone", "--box", "--palette"]);

export const control = Look.make({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  userSelect: "none",
  cursor: ["pointer", disabled("not-allowed")],
  opacity: [1, disabled(0.5)],
  minBlockSize: Css.times(box.height, scale.density),
  paddingInline: box.inline,
  fontSize: box.font,
  borderRadius: corners.radius,
  outlineStyle: ["none", Cond.forcedColors("solid")],
  outlineWidth: "2px",
  transitionProperty: Css.props("backgroundColor", "boxShadow"),
  transitionDuration: time.fast,
});

export const sizes = {
  sm: Token.theme(box, { height: "1.75rem", font: "0.8125rem", inline: "0.5rem" }),
  md: Token.theme(box, {}),
  lg: Token.theme(box, { height: "2.75rem", font: "1rem", inline: "1rem" }),
};

export const tones = {
  neutral: Token.theme(tone, {}),
  accent: Token.theme(tone, { base: palette.accent, on: palette.onAccent }),
  danger: Token.theme(tone, { base: palette.danger, on: palette.bg }),
};

export const variants = {
  solid: Look.make({
    color: tone.on,
    backgroundColor: [tone.base, pressable(Css.mix(tone.base, 88, tone.on))],
    boxShadow: ["none", Cond.focusVisible(ring)],
  }),
  outline: Look.make({
    color: tone.base,
    backgroundColor: ["transparent", pressable(wash(8)), Cond.active(wash(14))],
    boxShadow: [edge, Cond.focusVisible(Css.shadows(edge, ring))],
  }),
  ghost: Look.make({
    color: tone.base,
    backgroundColor: ["transparent", pressable(wash(8)), Cond.state("popup-open")(wash(8))],
    boxShadow: ["none", Cond.focusVisible(ring)],
  }),
};

/** A variant's look under the pointer, kept: the trigger of an open popup. */
export const held = {
  solid: Look.make({ backgroundColor: Css.mix(tone.base, 88, tone.on) }),
  outline: Look.make({ backgroundColor: wash(8) }),
  ghost: Look.make({ backgroundColor: wash(8) }),
};

const pop = Look.keyframes({ from: { opacity: 0, scale: 0.96 } });

/** For an element of an app's own: keyframes, which no part's override takes. */
export const appear = Look.make({ animationName: pop, animationDuration: time.slow });

export const brand = Token.theme(palette, { accent: Css.lightDark("#7c3aed", "#a78bfa") });

/** An element of an app's own component: a caller may set its fill. */
export const meter = Part.allow(Part.plain, ["backgroundColor"]);

export const bar = Look.make({
  inlineSize: progress,
  blockSize: "0.25rem",
  backgroundColor: palette.accent,
});

// One look per step, with no cast: the type is each step's.
export const stack = Look.each([1, 2, 3, 4], (step) => ({
  display: "grid",
  rowGap: `${step / 4}rem`,
}));

// The module is run, so a loop is ordinary code too.
export const tints: Array<Look.Look<"opacity">> = [];

for (const share of [0.25, 0.5, 0.75]) tints.push(Look.make({ opacity: share }));
