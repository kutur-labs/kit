// A wrapper's style module: a button that is always red, and what its caller may still set.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { root } from "./button.css.ts";
import { tone } from "./tokens.css.ts";

/** The wrapper's own override of the button: a theme of the tone, which the contract lists. */
export const red = Part.override(root, Token.theme(tone, { base: "#cb2a2f", on: "#ffffff" }));

/** The button's contract, less the keys `red` sets: what the wrapper's `style` option takes. */
export const dangerRoot = Part.narrow(root, red);
