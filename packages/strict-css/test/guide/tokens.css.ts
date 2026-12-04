// A style module: the tokens a page reads. A token exists while styles are made, so other style
// modules import this file and views do not.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Token from "@kutur-kit/strict-css/Token";

/** The page's colors. Forced colors are answered here, once, for every look that reads one. */
export const palette = Token.vars("palette", {
  surface: [Css.lightDark("#ffffff", "#0a0a0a"), Cond.forcedColors(Css.system("Canvas"))],
  text: [Css.lightDark("#171717", "#ededed"), Cond.forcedColors(Css.system("CanvasText"))],
  accent: [Css.lightDark("#0068d6", "#52a8ff"), Cond.forcedColors(Css.system("Highlight"))],
});

/** 0 where the user asked for less motion, so every duration written with it is. */
export const motion = Token.vars("motion", { scale: [1, Cond.reducedMotion(0)] });

export const space = Token.vars("space", { card: "1rem" });

/** A hairline drawn as a shadow. A value, for other style modules to compose. */
export const edge = Css.shadow({ spread: "1px", color: Css.mix(palette.text, 14, "transparent") });

export const ring = Css.shadow({ spread: "2px", color: palette.accent });
