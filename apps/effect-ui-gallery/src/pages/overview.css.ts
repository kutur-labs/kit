import { focused, forced, hover, squircle } from "@kutur-kit/effect-ui/conds";
import { corner, field, focus, surface, surfaces } from "@kutur-kit/effect-ui/looks";
import {
  color,
  font,
  ground,
  layers,
  radius,
  shadow,
  space,
  type,
} from "@kutur-kit/effect-ui/tokens";
// A style module: the looks of the overview, the gallery's first page: its index of the
// components, and the cards that lay some of them out as an app's settings page would.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { roomy } from "../kit.css.ts";
import { region } from "../theme.css.ts";

// A paragraph under a heading: quiet by its weight and its color.
const text = Look.make({
  marginBlock: 0,
  marginInline: 0,
  color: color.fgMuted,
  fontSize: font.md,
  fontWeight: type.quiet,
  lineHeight: font.lineMd,
  textWrapStyle: "pretty",
});

const hint = Look.make({
  marginBlock: 0,
  marginInline: 0,
  color: color.fgMuted,
  fontSize: font.sm,
  fontWeight: type.quiet,
  lineHeight: font.lineSm,
});

const row = Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 });

// A card's inline padding: less on a narrow screen.
const inset = { rest: space.x4, [roomy]: space.x6 } as const;

/** The looks of the overview's own markup: one export, which the view imports by name. */
export const looks = {
  hero: Look.make({ display: "grid", gap: space.x5 }),
  // The index: each family under its name and one sentence, its components side by side.
  index: Look.make({ display: "grid", gap: space.x10 }),
  family: Look.make({ display: "grid", gap: space.x4 }),
  familyHeader: Look.make({ display: "grid", gap: space.x1 }),
  entries: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(Css.min("100%", "14rem"), "1fr")], "auto-fill"),
    gap: space.x3,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
  // A component's link: a card as tall as its row, with a card's edge, which the pointer tints.
  // Forced colors drop the edge, so there an outline inside the box is it.
  entry: Look.merge(
    Look.replace(
      focus.ring,
      Look.merge(
        Token.theme(layers, { edge: shadow.card }),
        Look.make({
          outlineColor: {
            rest: "transparent",
            [forced]: { rest: Css.system("LinkText"), [focused]: Css.system("Highlight") },
          },
          outlineOffset: { rest: "2px", [forced]: { rest: "-1px", [focused]: "2px" } },
          outlineStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
          outlineWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
        }),
      ),
    ),
    corner.card,
    Look.merge(
      Surface.make(ground, {
        name: "entry",
        fill: {
          rest: color.raised,
          [hover]: { rest: color.bgHover, [forced]: Css.system("Canvas") },
          [forced]: Css.system("Canvas"),
        },
        ink: color.fg,
      }),
      Look.make({
        boxSizing: "border-box",
        display: "grid",
        gap: space.x1,
        alignContent: "start",
        blockSize: "100%",
        paddingBlock: space.x4,
        paddingInline: space.x4,
        textDecorationLine: "none",
        transitionDuration: { rest: "0s", [hover]: "100ms" },
        transitionProperty: Css.props("backgroundColor"),
      }),
    ),
  ),
  entryTitle: Look.make({
    fontSize: font.md,
    fontWeight: font.medium,
    lineHeight: font.lineMd,
  }),
  // Quiet by its weight and its color, at the size of the name over it.
  entrySummary: Look.make({
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
    textWrapStyle: "pretty",
  }),
  blocks: Look.make({ display: "grid", gap: space.x6 }),
  // A card: the package's raised surface in the page's flow.
  card: Look.merge(
    surface.card,
    Look.make({ display: "grid", gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")]) }),
  ),
  cardHeader: Look.make({
    display: "grid",
    gap: space.x1,
    paddingBlockStart: space.x5,
    paddingBlockEnd: 0,
    paddingInline: inset,
  }),
  cardTitle: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: font.lg,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineLg,
  }),
  cardText: text,
  cardBody: Look.make({
    display: "grid",
    gap: space.x5,
    paddingBlock: space.x5,
    paddingInline: inset,
  }),
  // The band under a card, a well inset by 4px whose corner is the card's less that: what the
  // card does on its start side, its action on its end side. It is a surface, so its action's
  // focus ring stands clear of it by its fill and the action is read over it.
  cardFooter: Look.merge(
    surfaces.hovered,
    Look.make({
      display: "flex",
      flexWrap: "wrap",
      gap: space.x3,
      alignItems: "center",
      justifyContent: "space-between",
      marginBlockStart: 0,
      marginBlockEnd: space.x1,
      marginInline: space.x1,
      paddingBlock: space.x2,
      paddingInlineStart: { rest: space.x3, [roomy]: space.x5 },
      paddingInlineEnd: space.x2,
      borderRadius: {
        rest: Css.minus(radius.card, space.x1),
        [squircle]: Css.minus(radius.cardSmooth, space.x1),
      },
      cornerShape: radius.curve,
    }),
  ),
  // A row per tone: its name, then the four variants.
  matrix: Look.make({ display: "grid", gap: space.x4 }),
  tone: Look.make({
    display: "grid",
    gridTemplateColumns: {
      rest: Css.tracks([Css.minmax(0, "1fr")]),
      [roomy]: Css.tracks(["5rem", Css.minmax(0, "1fr")]),
    },
    gap: space.x2,
    alignItems: "center",
  }),
  toneName: Look.make({
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: type.quiet,
    lineHeight: font.lineMd,
  }),
  variantRow: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x2,
  }),
  fields: Look.make({
    display: "grid",
    gridTemplateColumns: {
      rest: Css.tracks([Css.minmax(0, "1fr")]),
      [roomy]: Css.tracks([Css.minmax(0, "1fr")], 2),
    },
    gap: space.x5,
  }),
  // The package's own stack of a label, a control and a caption, and the caption.
  field: field.root,
  caption: field.caption,
  hint,
  row,
  // Three themes on one element: everything inside follows.
  themed: Look.merge(region, row),
  // The search field, and the action beside it.
  toolbar: Look.make({ display: "flex", alignItems: "center", gap: space.x2 }),
  list: Look.make({
    display: "grid",
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
  // A row of a list: who, and what they may do. A hairline parts it from the row before it.
  member: Look.make({
    display: "flex",
    gap: space.x3,
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: space.x2,
    borderBlockStartWidth: { rest: "1px", [Cond.first]: 0 },
    borderBlockStartStyle: "solid",
    borderBlockStartColor: { rest: color.border, [forced]: Css.system("GrayText") },
  }),
  name: Look.make({ fontSize: font.md, fontWeight: type.text, lineHeight: font.lineMd }),
  empty: Look.merge(hint, Look.make({ paddingBlock: space.x4, textAlign: "center" })),
  hairline: Look.merge(
    Surface.decor({ fill: { rest: color.border, [forced]: Css.system("GrayText") } }),
    Look.make({
      blockSize: "1px",
    }),
  ),
};
