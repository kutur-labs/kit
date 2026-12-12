// A style module: everything a button can be drawn with, as one recipe.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { palette, space, tone } from "./tokens.css.ts";

// Conditions are values. A conjunction is one too.
const hover = Cond.and(Cond.hover, Cond.hoverable);

/**
 * What effect/ui/kit's Button does to its element: it marks a disabled one with
 * `data-disabled`. A caller may set every property but `boxShadow`, and may theme `tone` and
 * `palette`: with an override, or with a theme of an element around the button. The shadow
 * reads both, so a contract that listed neither would be refused.
 */
const facts = Part.facts({ states: { disabled: true } });

export const root = Part.make("app/Button", facts, {
  deny: ["boxShadow"],
  tokens: [tone, palette],
});

const control = Look.merge(
  // The ring outside the box under the keyboard's focus, held to 3:1 on every surface, and an
  // edge inside the box under forced colors, which drop the fill.
  Focus.ring({
    color: palette.accent,
    width: "2px",
    gap: "2px",
    edge: Forced.edge({ color: "ButtonBorder", inside: true }),
  }),
  // A button takes focus: what fades it is Focus.shown's, which the build reads in each cell of
  // focus. A disabled one fades, and takes no input.
  Focus.shown({ opacity: { rest: 1, [facts.states.disabled]: 0.5 } }),
  Look.make({
    display: "inline-flex",
    alignItems: "center",
    paddingInline: space.pad,
    paddingBlock: "0.5rem",
    // A finger needs 44px each way (WCAG 2.5.5): the audit's touch variation holds it.
    minBlockSize: { rest: "auto", [Cond.coarse]: "2.75rem" },
    minInlineSize: { rest: "auto", [Cond.coarse]: "2.75rem" },
    borderRadius: "0.375rem",
    // A disabled button takes no input: WCAG 2.2 asks no ratio of its label. The build checks
    // every other state against its fill, and the fill against the page.
    contrast: { rest: Contrast.text, [facts.states.disabled]: Contrast.inactive },
  }),
);

const solid = Surface.own({
  label: "solid",
  // Under the pointer, darker: toward the label it would be 3.89:1, which the build refuses.
  fill: { rest: tone.base, [hover]: Css.mix(tone.base, 85, "#000000") },
  ink: tone.on,
});

const ghost = Surface.own({
  label: "ghost",
  fill: { rest: "transparent", [hover]: Css.mix(tone.base, 6, "transparent") },
  ink: tone.base,
});

export const button = Recipe.make(root, {
  base: control,
  variants: {
    variant: Recipe.withDefault({ solid, ghost }, "solid"),
    tone: Recipe.optional({
      accent: Token.theme(tone, { base: palette.accent, on: palette.surface }),
    }),
    wide: Recipe.flag(Look.make({ inlineSize: "100%", justifyContent: "center" })),
  },
  compound: {
    // A wide ghost button has an edge. The rule names two variants, so it wins over each one's.
    wideGhost: {
      when: { variant: "ghost", wide: true },
      look: Look.make({ boxShadow: Css.shadow({ inset: true, spread: "1px", color: tone.base }) }),
    },
  },
});
