// The gallery's theme: what its picker chooses, as `stylex.createTheme` classes for `<html>`.
// Each theme sets one group of @kutur-kit/effect-ui-stylex's knobs, so the four choices combine.
import { page } from "@kutur-kit/effect-ui-stylex/looks";
import { palette, scale, corners, type } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

export const Scheme = Schema.Literals(["system", "light", "dark"]);

export type Scheme = typeof Scheme.Type;

export const Accent = Schema.Literals(["blue", "mono", "violet", "green", "amber", "rose"]);

export type Accent = typeof Accent.Type;

export const Corner = Schema.Literals(["none", "small", "medium", "large", "full"]);

export type Corner = typeof Corner.Type;

export const Density = Schema.Literals(["compact", "regular", "roomy"]);

export type Density = typeof Density.Type;

/** What the picker holds. The server knows none of it, so every page starts at `initial`. */
export const Theme = Schema.Struct({
  scheme: Scheme,
  accent: Accent,
  corner: Corner,
  density: Density,
});

export type Theme = typeof Theme.Type;

export const initial: Theme = {
  scheme: "system",
  accent: "blue",
  corner: "small",
  density: "compact",
};

// Each accent is the color of a fill under its `on` color and of a label on the page, so every
// pair keeps 4.5:1 both ways, in both schemes.
const mono = "light-dark(#171717, #ededed)";

const violet = "light-dark(#7c3aed, #a78bfa)";

const green = "light-dark(#15803d, #4ade80)";

const amber = "light-dark(#b45309, #fbbf24)";

const rose = "light-dark(#be123c, #fb7185)";

const onColor = "light-dark(#ffffff, #0a0a0a)";

// A theme's value replaces the token's under every condition, forced colors included, so each
// restates the system colors the palette takes there.
const monoTheme = stylex.createTheme(palette, {
  accent: { default: mono, "@media (forced-colors: active)": "Highlight" },
  onAccent: { default: onColor, "@media (forced-colors: active)": "HighlightText" },
});

const violetTheme = stylex.createTheme(palette, {
  accent: { default: violet, "@media (forced-colors: active)": "Highlight" },
  onAccent: { default: onColor, "@media (forced-colors: active)": "HighlightText" },
});

const greenTheme = stylex.createTheme(palette, {
  accent: { default: green, "@media (forced-colors: active)": "Highlight" },
  onAccent: { default: onColor, "@media (forced-colors: active)": "HighlightText" },
});

const amberTheme = stylex.createTheme(palette, {
  accent: { default: amber, "@media (forced-colors: active)": "Highlight" },
  onAccent: { default: onColor, "@media (forced-colors: active)": "HighlightText" },
});

const roseTheme = stylex.createTheme(palette, {
  accent: { default: rose, "@media (forced-colors: active)": "Highlight" },
  onAccent: { default: onColor, "@media (forced-colors: active)": "HighlightText" },
});

const square = stylex.createTheme(corners, { radius: "0rem" });

const medium = stylex.createTheme(corners, { radius: "0.75rem" });

const large = stylex.createTheme(corners, { radius: "1rem" });

// Every control a pill. A popup, a card and a modal surface stop at their own limits.
const pill = stylex.createTheme(corners, { radius: "9999px" });

const regular = stylex.createTheme(scale, { density: "1" });

const roomy = stylex.createTheme(scale, { density: "1.125" });

// The gallery's own typefaces, which src/styles.css loads.
const typefaces = stylex.createTheme(type, {
  sans: '"Geist Variable", system-ui, sans-serif',
  mono: '"Geist Mono Variable", ui-monospace, monospace',
});

// The package's defaults need no theme.
const accents = {
  blue: null,
  mono: monoTheme,
  violet: violetTheme,
  green: greenTheme,
  amber: amberTheme,
  rose: roseTheme,
} satisfies Record<Accent, typeof monoTheme | null>;

const radii = {
  none: square,
  small: null,
  medium,
  large,
  full: pill,
} satisfies Record<Corner, typeof pill | null>;

const densities = { compact: null, regular, roomy } satisfies Record<Density, typeof roomy | null>;

/**
 * The class of `<html>`, for `HtmlHead.htmlClass`: the page's colors and type, the scheme and the
 * picked themes. The server renders it, so the first paint has it, and the top layer inherits it.
 */
export const htmlClass = ({ scheme, accent, corner, density }: Theme): string =>
  stylex.attrs(
    page.root,
    page[scheme],
    typefaces,
    accents[accent],
    radii[corner],
    densities[density],
  ).class ?? "";

/** The class of `<body>`, for `HtmlHead.bodyClass`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";

/** The fill of each accent's swatch in the picker, whatever accent the page has. */
export const swatches = stylex.create({
  blue: { backgroundColor: "light-dark(#0068d6, #52a8ff)" },
  mono: { backgroundColor: mono },
  violet: { backgroundColor: violet },
  green: { backgroundColor: green },
  amber: { backgroundColor: amber },
  rose: { backgroundColor: rose },
});

/** Themes for one region of a page: rounder corners, larger controls, another brand. */
export const region = { round: large, roomy, violet: violetTheme };
