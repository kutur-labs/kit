import { hover, reduced } from "@kutur-kit/effect-ui/conds";
import * as Facts from "@kutur-kit/effect-ui/facts";
import { corner, field, sizes, surface, themes } from "@kutur-kit/effect-ui/looks";
import {
  box,
  color,
  font,
  glyph,
  moves,
  space,
  textSize,
  time,
  tone,
} from "@kutur-kit/effect-ui/tokens";
// A style module: what the pages of the components lay their demos out with, and the overrides
// they show.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { roomy } from "../kit.css.ts";
import { region } from "../theme.css.ts";

import { parts as buttonParts } from "@kutur-kit/effect-ui/button.css";
import { backdrop, popup, viewport } from "@kutur-kit/effect-ui/dialog.css";
import { root as fieldRoot } from "@kutur-kit/effect-ui/field.css";
import { frame } from "@kutur-kit/effect-ui/input.css";
import { popup as selectPopup, trigger } from "@kutur-kit/effect-ui/select.css";
import { panel, root as tabsRoot } from "@kutur-kit/effect-ui/tabs.css";

/** A column of rows, as wide as a short form. */
export const column = Look.make({ display: "grid", inlineSize: "100%", maxInlineSize: "22rem" });

/** An element that sets the size of the controls it holds, or leaves it as it is around it. */
export const sized = Recipe.make(Part.make("gallery/sized", Part.noFacts, { tokens: themes }), {
  base: Look.empty,
  variants: { size: Recipe.optional(sizes) },
});

// --- Checkbox ----------------------------------------------------------------------------------

/** The drafts under the box that ticks them all: their boxes under its label. */
export const nested = Look.make({
  display: "grid",
  paddingInlineStart: Css.plus(glyph, space.gap),
  lineHeight: box.line,
});

// --- Button ------------------------------------------------------------------------------------

export const buttons = {
  rows: Look.make({ display: "grid", justifyItems: "center", gap: space.x4 }),
  // Tabular digits keep the buttons still as the count grows.
  count: Look.make({
    minInlineSize: "5rem",
    color: color.fgMuted,
    fontSize: textSize.md,
    fontVariantNumeric: "tabular-nums",
    lineHeight: font.lineMd,
  }),
  // A tone of the app's own: the two colors every variant draws with, hover included.
  violet: Part.override(
    buttonParts.button,
    Token.theme(tone, {
      base: Css.lightDark("#7c3aed", "#a78bfa"),
      on: Css.lightDark("#ffffff", "#0a0a0a"),
    }),
  ),
  // A variant of the app's own, over the ghost button: a link in the text's flow. It draws the
  // ghost button's text on no fill whatever the variant it is given with: a solid button's white
  // text would lie on the page.
  link: Part.override(
    buttonParts.button,
    Look.merge(
      Surface.own({ label: "textLink", fill: "transparent", ink: color.toneInk }),
      Look.make({
        paddingInline: 0,
        textDecorationLine: { rest: "underline", [hover]: "none" },
        textUnderlineOffset: "0.2em",
      }),
    ),
  ),
};

// --- Popover -----------------------------------------------------------------------------------

export const popovers = {
  // A link and its button on one line, the button as tall as the field.
  copy: Look.merge(
    sizes.sm,
    Look.make({
      display: "flex",
      gap: space.x2,
      inlineSize: Css.min("18rem", Css.minus("100vw", "5rem")),
    }),
  ),
  grow: Look.make({ flexGrow: 1, minInlineSize: 0 }),
  end: Look.make({ display: "flex", justifyContent: "flex-end", gap: space.x2 }),
};

// --- Input and Field ---------------------------------------------------------------------------

const narrow = Look.make({ inlineSize: "100%", maxInlineSize: "20rem" });

const one = Css.tracks([Css.minmax(0, "1fr")]);

export const inputs = {
  narrow: Part.override(Recipe.part(frame), narrow),
  column: Look.make({ display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "20rem" }),
  columns: Look.make({
    display: "grid",
    gridTemplateColumns: {
      rest: one,
      [Cond.minWidth("48rem")]: Css.tracks([Css.minmax(0, "1fr")], 3),
    },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
  }),
  // A field and the button beside it, which stays where it is as the clear button comes and
  // goes.
  toolbar: Look.make({
    display: "flex",
    gap: space.x2,
    alignItems: "center",
    inlineSize: "100%",
    maxInlineSize: "24rem",
  }),
};

export const fields = {
  narrow: Part.override(Recipe.part(fieldRoot), narrow),
  form: Look.make({ display: "grid", gap: space.x5, inlineSize: "100%", maxInlineSize: "20rem" }),
  end: Part.override(buttonParts.button, Look.make({ justifySelf: "end" })),
  pair: Look.make({
    display: "grid",
    gridTemplateColumns: { rest: one, [roomy]: Css.tracks([Css.minmax(0, "1fr")], 2) },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  }),
};

// --- Dialog ------------------------------------------------------------------------------------

const sheet = Look.merge(
  Look.make({ maxInlineSize: "none", borderEndStartRadius: 0, borderEndEndRadius: 0 }),
  // The sheet slides where the dialog grows.
  Motion.transitions(
    Motion.move("translate", moves.slow, time.out),
    Motion.fade("opacity", time.slow, time.out),
  ),
);

export const dialogs = {
  body: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: textSize.md,
    lineHeight: font.lineMd,
  }),
  list: Look.make({
    display: "grid",
    gap: space.x3,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInlineStart: space.x5,
    paddingInlineEnd: 0,
    color: color.fgMuted,
    fontSize: textSize.md,
    lineHeight: font.lineMd,
  }),
  // Another anatomy: a panel that rises from the screen's end edge over a blurred page.
  blur: Part.override(
    Recipe.part(backdrop),
    Look.make({ backdropFilter: Css.filter({ blur: "6px" }) }),
  ),
  bottom: Part.override(
    Recipe.part(viewport),
    Look.make({ alignItems: "end", justifyItems: "center", paddingBlock: 0, paddingInline: 0 }),
  ),
  sheet: Part.override(Recipe.part(popup), sheet),
  // Its own first frame and exit, over the package's. Under reduced motion it fades in place,
  // as the dialog does.
  sheetAway: Part.override(
    Recipe.part(popup),
    Look.merge(
      sheet,
      Look.make({
        translate: { rest: Css.xy(0, "100%"), [reduced]: "none" },
        scale: "none",
        opacity: { rest: 1, [reduced]: 0 },
      }),
    ),
  ),
};

// --- Tabs --------------------------------------------------------------------------------------

export const tabs = {
  root: Part.override(
    Recipe.part(tabsRoot),
    Look.make({ inlineSize: "100%", maxInlineSize: "30rem" }),
  ),
  // A panel's focus ring follows the card it holds.
  card: Part.override(Recipe.part(panel), corner.card),
  panel: Look.merge(
    surface.card,
    Look.make({
      display: "grid",
      gap: space.x1,
      paddingBlock: space.x4,
      paddingInline: space.x5,
    }),
  ),
  title: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.lg,
    fontWeight: font.semibold,
    lineHeight: font.lineLg,
  }),
  bar: Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 }),
  grow: Look.make({ flexGrow: 1, flexBasis: "10rem" }),
};

// --- Menu --------------------------------------------------------------------------------------

/** A file in a list, which a right click or a long press opens a menu on. */
export const file = Recipe.make(Part.make("file", Facts.contextArea, { tokens: themes }), {
  base: Look.merge(
    Look.replace(field.box, Look.make({ paddingBlock: space.x8, color: color.fgMuted })),
    Look.make({
      display: "grid",
      placeItems: "center",
      inlineSize: "16rem",
      cursor: "context-menu",
    }),
  ),
});

// --- Select ------------------------------------------------------------------------------------

const fieldsRow = Look.make({
  display: "flex",
  flexWrap: "wrap",
  // Triggers of three heights stand on one line, each label right over its own.
  alignItems: "end",
  justifyContent: "center",
  gap: space.x4,
  inlineSize: "100%",
});

export const selects = {
  fields: fieldsRow,
  // Three themes on one element: everything inside follows.
  themed: Look.merge(region, fieldsRow),
  wide: Part.override(Recipe.part(trigger), Look.make({ inlineSize: "100%" })),
  // A list no taller than 18rem, or than the room effect/ui/kit measures.
  tall: Part.override(
    Recipe.part(selectPopup),
    Look.make({ maxBlockSize: Css.min("18rem", Facts.popup.vars.availableHeight) }),
  ),
};

/**
 * The package's own stack of a label, a control and a caption, as wide as the demo wants it,
 * at a size or at the one around it.
 */
export const selectField = Recipe.make(
  Part.make("gallery/selectField", Part.noFacts, { tokens: themes }),
  {
    base: Look.merge(field.root, Look.make({ inlineSize: "100%", maxInlineSize: "14rem" })),
    variants: { size: Recipe.optional(sizes) },
  },
);
