import { corner, surface, themes } from "@kutur-kit/effect-ui/looks";
import { color, font, pill, space, textSize, type } from "@kutur-kit/effect-ui/tokens";
// A style module: what the pages of Accordion, Avatar, Collapsible, Meter, Progress, ScrollArea,
// Separator, Slider, Toggle, ToggleGroup, Toolbar and VirtualList lay their demos out with, and the
// overrides they show.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { root as accordionRoot } from "@kutur-kit/effect-ui/accordion.css";
import { panelPart } from "@kutur-kit/effect-ui/collapsible.css";
import { content, root as scrollRoot } from "@kutur-kit/effect-ui/scroll-area.css";
import { root as sliderRoot } from "@kutur-kit/effect-ui/slider.css";
import { toggle } from "@kutur-kit/effect-ui/toggle.css";
import { inputPart, root as toolbarRoot } from "@kutur-kit/effect-ui/toolbar.css";
import { viewport } from "@kutur-kit/effect-ui/virtual-list.css";

// A paragraph of a panel: its margins are the panel's.
const text = Look.make({ marginBlock: 0, marginInline: 0, textWrapStyle: "pretty" });

const heading = Look.make({
  marginBlock: 0,
  marginInline: 0,
  fontSize: textSize.md,
  fontWeight: font.semibold,
  lineHeight: font.lineMd,
});

const note = Look.make({
  marginBlock: 0,
  marginInline: 0,
  color: color.fgMuted,
  fontSize: textSize.md,
  fontWeight: type.quiet,
  lineHeight: font.lineMd,
});

const centred = Look.make({ display: "grid", justifyItems: "center", gap: space.x4 });

// --- Accordion ---------------------------------------------------------------------------------

export const accordions = {
  root: Part.override(
    Recipe.part(accordionRoot),
    Look.make({ inlineSize: "100%", maxInlineSize: "30rem" }),
  ),
  text,
  // The card's padding is the accordion's room: its items' fills keep 4px off the card's edge.
  card: Look.merge(
    surface.card,
    Look.make({
      inlineSize: "100%",
      maxInlineSize: "30rem",
      paddingBlock: space.x2,
      paddingInline: space.x2,
    }),
  ),
};

// --- Collapsible -------------------------------------------------------------------------------

const branch = Look.merge(
  corner.item,
  Look.merge(
    Surface.own({ label: "restCode", fill: color.bgSubtle, ink: color.fg }),
    Look.make({
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: space.x2,
      paddingInline: space.x3,
      fontFamily: type.mono,
      fontSize: textSize.sm,
      lineHeight: font.lineSm,
    }),
  ),
);

export const collapsibles = {
  column: Look.make({
    display: "grid",
    gap: space.x1,
    inlineSize: "100%",
    maxInlineSize: "30rem",
  }),
  text,
  // Another anatomy: a heading with an icon button at its end over a list that opens under it.
  card: Look.merge(
    surface.card,
    Look.make({
      display: "grid",
      gap: space.x2,
      inlineSize: "100%",
      maxInlineSize: "22rem",
      paddingBlock: space.x3,
      paddingInline: space.x3,
    }),
  ),
  head: Look.make({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x2,
    paddingInlineStart: space.x2,
    paddingInlineEnd: 0,
  }),
  heading,
  branch,
  branches: Look.make({ display: "grid", gap: space.x2 }),
  // The panel's own text indent is a row's: this one lines its branches up with the first.
  flush: Part.override(panelPart, Look.make({ paddingInline: 0 })),
};

// --- Avatar ------------------------------------------------------------------------------------

export const avatars = {
  list: Look.make({
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxInlineSize: "20rem",
    marginBlock: 0,
    marginInline: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
  person: Look.make({ display: "flex", alignItems: "center", gap: space.x3 }),
  who: Look.make({ display: "grid", minInlineSize: 0 }),
  name: Look.make({ fontSize: textSize.md, fontWeight: font.medium, lineHeight: font.lineMd }),
  role: Look.make({
    color: color.fgMuted,
    fontSize: textSize.md,
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
  }),
  sizes: Look.make({ display: "grid", gap: space.x3, justifyItems: "start" }),
};

// --- Separator ---------------------------------------------------------------------------------

export const separators = {
  // The separator sets no margin: the gap around it is this column's.
  card: Look.merge(
    surface.card,
    Look.make({
      display: "grid",
      gap: space.x4,
      inlineSize: "100%",
      maxInlineSize: "22rem",
      paddingBlock: space.x5,
      paddingInline: space.x5,
    }),
  ),
  head: Look.make({ display: "grid", gap: space.x1 }),
  title: heading,
  // A vertical separator is as tall as the row it stands in.
  row: Look.make({
    display: "flex",
    alignItems: "center",
    gap: space.x3,
    color: color.fgMuted,
    fontSize: textSize.md,
    fontWeight: type.text,
    lineHeight: font.lineMd,
  }),
  // Each stat takes an equal share of the row, so the lines between them sit evenly.
  stat: Look.make({ display: "grid", gap: space.x1, flexBasis: 0, flexGrow: 1 }),
  value: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.xl,
    fontWeight: font.semibold,
    lineHeight: font.lineXl,
  }),
  stats: Look.make({ display: "flex", alignItems: "stretch", gap: space.x4, inlineSize: "100%" }),
  actions: Look.make({ display: "flex", justifyContent: "flex-end", gap: space.x2 }),
};

// --- Toggle ------------------------------------------------------------------------------------

/** A sentence the toggles of the page set in bold and in italic. */
export const sample = Recipe.make(Part.make("gallery/sample", Part.noFacts, { tokens: themes }), {
  base: Look.make({
    marginBlock: 0,
    marginInline: 0,
    maxInlineSize: "24rem",
    color: color.fg,
    fontSize: textSize.lg,
    fontWeight: font.regular,
    lineHeight: font.lineLg,
    textAlign: "center",
  }),
  variants: {
    bold: Recipe.flag(Look.make({ fontWeight: font.semibold })),
    italic: Recipe.flag(Look.make({ fontStyle: "italic" })),
  },
});

export const toggles = {
  column: centred,
  // A restyle of the app's own: round all the way.
  pill: Part.override(Recipe.part(toggle), Look.make({ borderRadius: pill, cornerShape: "round" })),
};

// --- ToggleGroup -------------------------------------------------------------------------------

export const toggleGroups = { column: centred, sample: note, rows: centred };

// --- Toolbar -----------------------------------------------------------------------------------

/** A line of the editor, in the weight and the alignment its toolbar sets. */
export const line = Recipe.make(Part.make("gallery/line", Part.noFacts, { tokens: themes }), {
  base: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.lg,
    lineHeight: font.lineLg,
    textWrapStyle: "pretty",
  }),
  variants: {
    bold: Recipe.flag(Look.make({ fontWeight: font.semibold })),
    align: Recipe.withDefault(
      {
        left: Look.make({ textAlign: "start" }),
        centre: Look.make({ textAlign: "center" }),
        right: Look.make({ textAlign: "end" }),
      },
      "left",
    ),
  },
});

export const toolbars = {
  editor: Look.make({ display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "40rem" }),
  // The toolbar floats on the page as a card does, its controls 4px inside it.
  bar: Part.override(
    Recipe.part(toolbarRoot),
    Look.merge(surface.card, Look.make({ paddingBlock: space.x1, paddingInline: space.x1 })),
  ),
  note,
  column: Look.make({ display: "grid", justifyItems: "start", gap: space.x3 }),
  find: Part.override(inputPart, Look.make({ maxInlineSize: "12rem" })),
  // A toggle the toolbar disables dims as the toolbar's own buttons do.
  dimmed: Part.override(
    Recipe.part(toggle),
    Look.make({ opacity: 0.5, pointerEvents: "none", contrast: Contrast.inactive }),
  ),
};

// --- ScrollArea --------------------------------------------------------------------------------

// The root's size and edge are the app's; the viewport fills it and follows its corner.
const panel = Look.make({ inlineSize: "100%", maxInlineSize: "24rem", blockSize: "14rem" });

export const scrollAreas = {
  panel: Part.override(Recipe.part(scrollRoot), Look.merge(surface.card, panel)),
  notes: Part.override(
    Recipe.part(content),
    Look.make({ display: "grid", gap: space.x3, paddingBlock: space.x4, paddingInline: space.x4 }),
  ),
  heading,
  note: Look.make({ display: "grid", gap: space.x1 }),
  version: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontFamily: type.mono,
    fontSize: textSize.xs,
    lineHeight: font.lineXs,
  }),
  // A `<pre>`: its lines do not wrap, so the content is wider than the viewport.
  log: Look.make({
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: space.x4,
    paddingInline: space.x4,
    fontFamily: type.mono,
    fontSize: textSize.xs,
    lineHeight: font.lineMd,
  }),
  strip: Part.override(
    Recipe.part(scrollRoot),
    Look.make({ inlineSize: "100%", maxInlineSize: "24rem" }),
  ),
  // The tags in one row, with room around them for their focus rings and under them for the
  // scrollbar, which the viewport would clip.
  tags: Part.override(
    Recipe.part(content),
    Look.make({
      display: "flex",
      gap: space.x2,
      paddingBlockStart: space.x1,
      paddingBlockEnd: space.x3,
      paddingInline: space.x1,
    }),
  ),
};

// --- Meter and Progress ------------------------------------------------------------------------

export const bars = {
  column: Look.make({ display: "grid", gap: space.x5, inlineSize: "100%", maxInlineSize: "22rem" }),
};

// --- Slider ------------------------------------------------------------------------------------

export const sliders = {
  column: Look.make({ display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "22rem" }),
  // A vertical slider is as tall as what holds it: here its own root.
  tall: Part.override(Recipe.part(sliderRoot), Look.make({ blockSize: "12rem" })),
};

// --- VirtualList -------------------------------------------------------------------------------

export const virtualLists = {
  demo: Look.make({ display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "26rem" }),
  // The app's own height, over the card's 20rem.
  viewport: Part.override(Recipe.part(viewport), Look.make({ blockSize: "15rem" })),
  detail: Look.make({
    marginInlineStart: space.x2,
    marginInlineEnd: 0,
    color: color.fgMuted,
    fontWeight: type.quiet,
  }),
  status: Look.make({
    marginBlock: 0,
    marginInline: 0,
    color: color.fgMuted,
    fontSize: textSize.md,
    fontVariantNumeric: "tabular-nums",
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
  }),
  buttons: Look.make({ display: "flex", flexWrap: "wrap", gap: space.x2 }),
};
