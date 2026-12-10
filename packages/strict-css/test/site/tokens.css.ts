// A style module: the fixture app's tokens. Nothing here is in a compiled module.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

export const ink = Token.vars("ink", {
  fg: "#102030",
  bg: "#f0f0f0",
  accent: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
});

/** The page: what text with no fill of its own lies on, for the build's check of contrast. */
export const ground = Surface.ground("ground", { fill: "#ffffff", ink: ink.fg });

/** A default that reads a token follows a subtree's theme. */
export const tone = Token.vars("tone", { base: ink.accent });

export const space = Token.vars("space", { gap: "8px" });

/** How far the bar has come: a number the view gives the meter's recipe. */
export const progress = Token.dynamic("progress", { unit: "%", initial: 0 });

export const wash = (share: number) =>
  Css.mix(tone.base, Css.number(share, { min: 0, max: 100 }), "transparent");
