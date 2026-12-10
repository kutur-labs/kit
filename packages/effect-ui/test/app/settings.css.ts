import { forced, hover } from "@kutur-kit/effect-ui/conds";
import { color, space, tone } from "@kutur-kit/effect-ui/tokens";
// A style module: the looks of the page in settings.ts, its overrides of the drawn elements and
// a variant of the app's own.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { roomy, soft } from "./theme.css.ts";

import { button } from "@kutur-kit/effect-ui/button.css";
import { trigger } from "@kutur-kit/effect-ui/select.css";

export const form = Look.make({
  display: "grid",
  gap: space.x4,
  maxInlineSize: "28rem",
  paddingBlock: space.x6,
  paddingInline: space.x6,
});

export const field = Look.make({ display: "grid", gap: space.x1 });

export const row = Look.make({ display: "flex", flexWrap: "wrap", gap: space.x2 });

/**
 * A region with two themes: its controls, and the dialog drawn inside it, are rounder and
 * larger. The brand on `<html>` still reaches it.
 */
export const region = Look.merge(soft, roomy, row);

const buttonPart = Recipe.part(button);

// One-offs: each replaces properties of the element it is passed to.
export const wide = Part.override(Recipe.part(trigger), Look.make({ inlineSize: "100%" }));

/** A tone of the app's own: every variant draws with it, hover included. */
export const violet = Part.override(
  buttonPart,
  Token.theme(tone, {
    // Under forced colors the tone is the user's selection, as the palette's accent is.
    base: {
      rest: Css.lightDark(Css.oklch(0.5, 0.22, 300), Css.oklch(0.72, 0.17, 300)),
      [forced]: Css.system("Highlight"),
    },
    on: { rest: "#ffffff", [forced]: Css.system("HighlightText") },
  }),
);

/** A width of the page's own. */
export const measured = Part.override(buttonPart, Look.make({ inlineSize: "160px" }));

/** A variant of the app's own, over the ghost button. */
export const link = Part.override(
  buttonPart,
  Look.merge(
    Surface.own({ name: "appLink", fill: "transparent", ink: color.ring }),
    Look.make({ paddingInline: 0, textDecorationLine: { rest: "none", [hover]: "underline" } }),
  ),
);

/** What a caller of the app's link button may still set: the button's contract, less `link`. */
export const linkPart = Part.narrow(buttonPart, link);
