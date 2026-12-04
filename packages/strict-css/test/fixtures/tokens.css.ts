// A style module: the tokens the fixture components read.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Token from "../../src/Token.ts";

/** The colors an app themes. Forced colors are answered here, once, for every look. */
export const palette = Token.vars("palette", {
  bg: [Css.lightDark("#ffffff", "#0a0a0a"), Cond.forcedColors(Css.system("Canvas"))],
  fg: [Css.lightDark("#171717", "#ededed"), Cond.forcedColors(Css.system("CanvasText"))],
  accent: [Css.lightDark("#0068d6", "#52a8ff"), Cond.forcedColors(Css.system("Highlight"))],
  onAccent: [Css.lightDark("#ffffff", "#0a0a0a"), Cond.forcedColors(Css.system("HighlightText"))],
  danger: Css.lightDark("#cb2a2f", "#ff6166"),
  shadow: Css.lightDark(Css.rgb(0, 0, 0, 0.1), Css.rgb(0, 0, 0, 0.6)),
});

export const corners = Token.vars("corners", { radius: "0.375rem" });

export const scale = Token.vars("scale", {
  density: 0.875,
  // 0 under reduced motion, so every duration written with it is, a caller's override included.
  motion: [1, Cond.reducedMotion(0)],
});

/** The colors of a toned control: a default that reads a token follows a subtree's theme. */
export const tone = Token.vars("tone", { base: palette.fg, on: palette.bg });

/** The measures of one size of control. */
export const box = Token.vars("box", { height: "2.25rem", font: "0.875rem", inline: "0.75rem" });

/** How far a progress bar has come: a number a view sets. */
export const progress = Token.dynamic("progress", "%", 0);

export const time = {
  fast: Css.times("120ms", scale.motion),
  slow: Css.times("200ms", scale.motion),
};

export const wash = (share: number) => Css.mix(tone.base, share, "transparent");

export const edge = Css.shadow({ spread: "1px", color: Css.mix(palette.fg, 14, "transparent") });

export const ring = Css.shadow({ spread: "2px", color: palette.accent });
