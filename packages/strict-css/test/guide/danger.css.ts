// A wrapper's style module: a button that is always red, and what its caller may still set.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { root } from "./button.css.ts";
import { tone } from "./tokens.css.ts";

/**
 * The wrapper's own override of the button: a theme of the tone, which the contract lists. The
 * tone's defaults answer forced colors, so the theme does too: the text's colors, as the palette's
 * danger takes them.
 */
export const red = Part.override(
  root,
  Token.theme(tone, {
    base: { rest: "#cb2a2f", [Cond.forcedColors]: Css.system("CanvasText") },
    on: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
  }),
);

/** The button's contract, less the keys `red` sets: what the wrapper's `style` option takes. */
export const dangerRoot = Part.narrow(root, red);
