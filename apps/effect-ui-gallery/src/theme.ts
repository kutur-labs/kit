// The gallery's theme: what its picker chooses. src/theme.css.ts draws each choice as a variant
// of the recipe of `<html>`.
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
