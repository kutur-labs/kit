// A style module of the app: overrides of a Button, each made for its contract, and a variant of
// the app's own over it.

import { hover } from "@kutur-kit/effect-ui/conds";
import { color, tone } from "@kutur-kit/effect-ui/tokens";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { parts } from "@kutur-kit/effect-ui/button.css";

/**
 * What a caller of `Button` may set: the button's contract. An override made for it is a
 * `Button`'s alone: another component's `style` refuses it.
 */
const contract = parts.button;

/** A one-off: it replaces a key of the element it is given to, in every state. */
export const wide = Part.override(contract, Look.make({ inlineSize: "100%" }));

/** A tone of the app's own: two tokens, and every variant draws with them, hover included. */
export const violet = Part.override(
  contract,
  Token.theme(tone, {
    base: Css.lightDark("#7c3aed", "#a78bfa"),
    on: Css.lightDark("#ffffff", "#0a0a0a"),
  }),
);

/** Over the ghost variant: the label alone, in the accent, underlined under the pointer. */
export const link = Part.override(
  contract,
  Look.merge(
    Surface.own({ label: "link", fill: "transparent", ink: color.ring }),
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
