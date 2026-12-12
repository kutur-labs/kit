// A style module of the project under test.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

// An element's own: the chip's color is no key its contract leaves a caller, so no theme of an
// element around it sets it either.
export const ink = Token.local("vitestInk", { fg: "#102030" });

export const card = Look.make({ color: ink.fg, display: "block" });

export const half = Look.make({ opacity: 0.5 });

export const fill = Part.make("fill", Part.noFacts, { allow: ["opacity"] });

export const chip = Recipe.make(fill, { base: card, variants: { quiet: Recipe.flag(half) } });

export const faint = Part.override(fill, Look.make({ opacity: 0.25 }));
