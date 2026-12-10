// A style module: the tokens a page reads. A token exists while styles are made, so other style
// modules import this file and views do not.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

/** The page's colors. Forced colors are answered here, once, for every look that reads one. */
export const palette = Token.vars("palette", {
  surface: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [Cond.forcedColors]: Css.system("Canvas") },
  text: {
    rest: Css.lightDark("#171717", "#ededed"),
    [Cond.forcedColors]: Css.system("CanvasText"),
  },
  accent: {
    rest: Css.lightDark("#0068d6", "#52a8ff"),
    [Cond.forcedColors]: Css.system("Highlight"),
  },
});

/**
 * The page's surface: text with no fill of its own lies on it, and the build checks that text
 * against its fill, in both schemes.
 */
export const ground = Surface.ground("ground", { fill: palette.surface, ink: palette.text });

/** What a button is filled with and written in: a theme sets both for a tone. */
export const tone = Token.vars("tone", { base: palette.text, on: palette.surface });

/**
 * The space around a button's label, wider from 48rem. It is the page's own: no theme sets a
 * group made by `Token.consts`, so any recipe reads it and no contract lists it.
 */
export const space = Token.consts("space", {
  pad: { rest: "0.75rem", [Cond.minWidth("48rem")]: "1rem" },
});
