import * as Cond from "@kutur-kit/strict-css/Cond";
// A style module: everything VirtualList's elements can be drawn with, a recipe each: a card that
// scrolls, and rows of one line parted by hairlines.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import * as Facts from "../design/facts.css.ts";
import { corner, edge, focus, surfaces, themes } from "../design/looks.css.ts";
import { box, color, layers, shadow, size, type } from "../design/tokens.css.ts";

// effect/ui/kit writes these inline in some layouts only, so they are refused to a caller and
// not listed as facts: the list's padding stands in for the rows it does not render, and a row
// is placed and, with `measure: false`, sized.
export const parts = {
  // Its shadow holds its focus ring.
  viewport: Part.make("@kutur-kit/effect-ui/VirtualList.viewport", Facts.virtualList.viewport, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  list: Part.make("@kutur-kit/effect-ui/VirtualList.list", Facts.virtualList.list, {
    deny: ["paddingBlockStart", "paddingBlockEnd"],
    tokens: themes,
  }),
  item: Part.make("@kutur-kit/effect-ui/VirtualList.item", Facts.virtualList.item, {
    deny: [
      "boxSizing",
      "blockSize",
      "marginBlockStart",
      "marginBlockEnd",
      "position",
      "insetInlineStart",
      "insetInlineEnd",
      "insetBlockStart",
      "translate",
      "borderBlockStartWidth",
      "borderBlockEndWidth",
    ],
    tokens: themes,
  }),
  table: Part.make("@kutur-kit/effect-ui/VirtualList.table", Part.noFacts, { tokens: themes }),
};

/**
 * A card that scrolls, 20rem tall unless an override sets a `blockSize`: effect/ui/kit renders
 * the items near what its viewport shows, and a viewport that does not scroll would grow to the
 * whole list. The keyboard focuses it to scroll, and its edge is the card's, under the ring.
 * Scrolling to its end leaves the page still.
 */
export const viewport = Recipe.make(parts.viewport, {
  base: Look.merge(
    Look.replace(
      focus.ring,
      Look.merge(edge.focusable, Token.theme(layers, { edge: shadow.card })),
    ),
    corner.card,
    surfaces.raised,
    Look.make({
      boxSizing: "border-box",
      blockSize: "20rem",
      overflow: "auto",
      overscrollBehavior: "contain",
      borderStyle: "none",
      fontSize: box.font,
      lineHeight: box.line,
    }),
  ),
});

/** The `<table>` of a list drawn as a table's body. */
export const table = Recipe.make(parts.table, {
  base: Look.make({ inlineSize: "100%", borderCollapse: "collapse" }),
});

/**
 * Around the rows. A list's marks and margins would show inside the card. It names the card's
 * fill for the focus rings of what its rows hold: the viewport's own ring lies on what is behind
 * the card.
 */
export const list = Recipe.make(parts.list, {
  base: Look.merge(
    surfaces.raised,
    Look.make({ marginBlock: 0, marginInline: 0, paddingInline: 0, listStyleType: "none" }),
  ),
});

/**
 * One line, centred in the row's height without making the row a flex container, which a `<tr>`
 * cannot be, where a list's item starts its text. With `measure: false` effect/ui/kit sizes the
 * row inline, its border box, so an `itemSize` counts the hairline. Counts and ids keep one width
 * from row to row.
 */
export const item = Recipe.make(parts.item, {
  base: Contrast.decorative(
    Look.make({
      alignContent: "center",
      overflow: "hidden",
      paddingInline: size.pad,
      borderColor: Forced.as(color.border, "GrayText"),
      borderStyle: "solid",
      borderBlockStartWidth: 0,
      borderBlockEndWidth: { rest: "1px", [Cond.last]: 0 },
      borderInlineStartWidth: 0,
      borderInlineEndWidth: 0,
      fontVariantNumeric: "tabular-nums",
      fontWeight: type.text,
      textOverflow: "ellipsis",
      textWrapMode: "nowrap",
    }),
    { because: "the hairline separates rows that have their own text" },
  ),
});
