import { choice, corner, sizes, surface, themes } from "@kutur-kit/effect-ui/looks";
import { box, color, font, glyph, size, space, textSize } from "@kutur-kit/effect-ui/tokens";
import * as Cond from "@kutur-kit/strict-css/Cond";
// A style module: what the pages of the form components lay their demos out with, and the
// overrides they show.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { roomy } from "../kit.css.ts";

import { actions, root as formRoot } from "@kutur-kit/effect-ui/form.css";

const one = Css.tracks([Css.minmax(0, "1fr")]);

// --- Fieldset ----------------------------------------------------------------------------------

export const fieldsets = {
  narrow: Look.make({ inlineSize: "100%", maxInlineSize: "22rem" }),
  pair: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [roomy]: Css.tracks([Css.minmax(0, "1fr")], 2) },
    gap: space.x4,
  }),
};

// --- CheckboxGroup and RadioGroup --------------------------------------------------------------

export const choices = {
  column: Look.make({
    display: "grid",
    gap: space.gap,
    inlineSize: "100%",
    maxInlineSize: "22rem",
  }),
  // The topics under the box that ticks them all: their boxes under its label.
  nested: Look.merge(
    choice.group,
    Look.make({ paddingInlineStart: Css.plus(glyph, space.gap), lineHeight: box.line }),
  ),
  // Groups side by side, each as tall as its own radios, and under each other on a narrow page.
  groups: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: space.x8,
    inlineSize: "100%",
    maxInlineSize: "40rem",
  }),
  group: Look.make({ display: "grid", gap: space.gap, flexGrow: 1, flexBasis: "12rem" }),
};

// --- Form --------------------------------------------------------------------------------------

export const forms = {
  narrow: Look.make({ display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "22rem" }),
  // One line: the field takes the room the button leaves, and the button stands on its line.
  inline: Part.override(
    Recipe.part(formRoot),
    Look.make({
      gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr"), "auto"]),
      alignItems: "end",
      gap: space.x2,
      inlineSize: "100%",
      maxInlineSize: "28rem",
    }),
  ),
  // The actions at the form's end, the main one last.
  end: Part.override(Recipe.part(actions), Look.make({ justifyContent: "flex-end" })),
};

// --- FileDrop ----------------------------------------------------------------------------------

export const drops = {
  // The icon on a raised square as tall as a control, so the zone reads at a glance.
  badge: Look.merge(
    Look.replace(surface.card, corner.control),
    Look.make({
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      inlineSize: size.height,
      blockSize: size.height,
    }),
  ),
  column: Look.make({ display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "28rem" }),
  // What the zone says: a title in the text color over a quieter line.
  title: Look.make({ color: color.fg, fontWeight: font.medium }),
  lines: Look.make({ display: "grid", gap: space.x1 }),
  files: Look.merge(
    surface.card,
    Look.make({
      display: "grid",
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: space.x1,
      paddingInline: space.x1,
      listStyleType: "none",
    }),
  ),
  file: Look.make({
    display: "flex",
    alignItems: "center",
    gap: space.gap,
    paddingBlock: space.x2,
    paddingInline: space.x3,
    fontSize: textSize.md,
    lineHeight: font.lineMd,
  }),
};

// --- OTPField ----------------------------------------------------------------------------------

const three = Css.tracks([Css.minmax(0, "1fr")], 3);

export const otps = {
  // Between the two groups of three: a short rule in the muted color, which reads as a dash.
  dash: Look.merge(
    Surface.decor({ fill: color.fgMuted }),
    Look.make({
      flexShrink: 0,
      inlineSize: space.x2,
      blockSize: "1px",
    }),
  ),
  group: Look.make({ display: "flex", gap: space.gap }),
  states: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [Cond.minWidth("56rem")]: three },
    gap: space.x6,
    alignItems: "start",
    inlineSize: "100%",
  }),
};

// --- NumberField -------------------------------------------------------------------------------

export const numbers = {
  narrow: Look.make({ inlineSize: "100%", maxInlineSize: "12rem" }),
  columns: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [Cond.minWidth("48rem")]: three },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  }),
  states: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [Cond.minWidth("48rem")]: three },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
  }),
};

// --- Combobox and Autocomplete -----------------------------------------------------------------

const comboFieldLook = Look.make({
  display: "grid",
  gap: space.gap,
  inlineSize: "100%",
  maxInlineSize: "20rem",
});

export const combos = {
  field: comboFieldLook,
  wide: Look.make({ inlineSize: "100%", maxInlineSize: "24rem" }),
  columns: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [Cond.minWidth("48rem")]: three },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
  }),
  pair: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [roomy]: Css.tracks([Css.minmax(0, "1fr")], 2) },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  }),
};

/** A label, a combobox and a caption, at a size or at the one around them. */
export const comboField = Recipe.make(
  Part.make("gallery/comboField", Part.noFacts, { tokens: themes }),
  {
    base: comboFieldLook,
    variants: { size: Recipe.optional(sizes) },
  },
);
