// A style module of the app: overrides of a Button, each made for its contract, and a variant of
// the app's own over it.

import { forced, hover } from "@kutur-kit/effect-ui/conds";
import { color, tone } from "@kutur-kit/effect-ui/tokens";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { button } from "@kutur-kit/effect-ui/button.css";

/** What a caller of `Button` may set: its recipe's contract. */
const contract = Recipe.part(button);

/** A one-off: it replaces a key of the element it is given to, in every state. */
export const wide = Part.override(contract, Look.make({ inlineSize: "100%" }));

/** A tone of the app's own: two tokens, and every variant draws with them, hover included. */
export const violet = Part.override(
  contract,
  Token.theme(tone, {
    // Under forced colors the tone is the user's selection, as the palette's accent is.
    base: { rest: Css.lightDark("#7c3aed", "#a78bfa"), [forced]: Css.system("Highlight") },
    on: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [forced]: Css.system("HighlightText") },
  }),
);

/** Over the ghost variant: the label alone, in the accent, underlined under the pointer. */
export const link = Part.override(
  contract,
  Look.merge(
    Surface.own({ name: "link", fill: "transparent", ink: color.ring }),
    Look.make({
      minInlineSize: 0,
      minBlockSize: 0,
      paddingInline: 0,
      textDecorationLine: { rest: "none", [hover]: "underline" },
    }),
  ),
);

/** What a caller of the app's link button may still set: the contract, less what `link` set. */
export const linkPart = Part.narrow(contract, link);
