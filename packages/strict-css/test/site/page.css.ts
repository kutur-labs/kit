// A style module: every kind of thing a compiled module holds, each drawn by view.ts.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import * as TypeScale from "@kutur-kit/strict-css/TypeScale";

import { ink, progress, space, tone, wash } from "./tokens.css.ts";

const facts = Part.facts({ states: { on: true } });

/**
 * An element of the page's own that says when it is on, and lets a caller set its color. Its
 * fill reads `tone` and, where no tone is set, `ink`: a key the contract refuses a caller reads
 * a group a theme inherits only where the contract lists the group.
 */
export const toggle = Part.make("toggle", facts, { allow: ["color"], tokens: [tone, ink] });

export const card = Look.merge(
  Surface.own({ label: "page1", fill: ink.bg, ink: ink.fg }),
  Look.make({
    display: "block",
    paddingInline: "32px",
    paddingBlock: space.gap,
    borderRadius: "6px",
  }),
);

const type = TypeScale.make({ small: "14px", large: "15px" });

/** It reads a fact of the toggle, so a recipe of the toggle draws it and no view does. */
export const stepped = Look.make({
  color: { rest: "#000001", [facts.states.on]: "#000003" },
  fontSize: { rest: type.small, [Cond.minWidth("1px")]: type.large },
});

export const switcher = Recipe.make(toggle, {
  base: Look.merge(
    Look.make({ fontSize: { rest: type.small, [Cond.minWidth("1px")]: type.large } }),
    Surface.own({
      label: "siteSwitcher",
      fill: wash(20),
      ink: { rest: "#000001", [facts.states.on]: "#000003" },
    }),
  ),
  variants: {
    size: Recipe.withDefault(
      {
        sm: Look.make({ paddingInlineStart: "4px" }),
        lg: Look.make({ paddingInlineStart: "16px" }),
      },
      "sm",
    ),
    quiet: Recipe.flag(Look.make({ opacity: 0.5, contrast: Contrast.inactive })),
  },
  compound: {
    // It names two variants, so it is drawn over what each one sets.
    quietLarge: { when: { size: "lg", quiet: true }, look: Look.make({ opacity: 0.75 }) },
  },
});

/** A caller's override of the toggle: its color, and the tone it reads. */
export const brand = Part.override(
  toggle,
  Look.merge(Look.make({ color: "#5b21b6" }), Token.theme(tone, { base: "#7c3aed" })),
);

export const meter = Recipe.make(Part.make("meter", Part.noFacts, { allow: ["backgroundColor"] }), {
  base: Look.merge(
    Surface.decor({ fill: tone.base }),
    Look.make({ inlineSize: progress, blockSize: "4px" }),
  ),
  dynamic: { value: progress },
});

export const quoted = Look.make({
  "::before": { content: Css.content([Css.str("a }")], { alt: "" }), color: ink.accent },
});

const held = Motion.keyframes({ from: { opacity: 0.5 }, to: { opacity: 0.5 } });

// A box held at half its opacity by its keyframes: a decor, whose text the build does not read.
export const dimmed = Look.merge(
  Surface.decor({ opacity: 1 }),
  Motion.animations(Motion.animate(held, { duration: "100s" })),
);

const row = Cond.mark("row");

export const rowLook = Look.make({ mark: row, display: "grid", rowGap: "8px" });

// Faded text that still reads 4.5:1 over the page, in either ground's ink.
export const cell = Surface.decor({ opacity: { rest: 0.9, [Cond.within(row, Cond.hover)]: 1 } });

/** A look no view draws and no export holds has no rule in a build's stylesheet. */
Look.make({ color: "#abcdef" });

/** A condition is its text, and plain data stays as it is. */
export const wide = Cond.minWidth("1px");

export const columns = 3;

/** A build-time value: other style modules import it, and no compiled module has it. */
export const quiet = wash(8);
