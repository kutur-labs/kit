// A style module: everything Accordion's elements can be drawn with, a recipe each. An item's
// trigger and its chevron are a Collapsible's, and its panel a Collapsible's at the height
// effect/ui/kit names for an accordion.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { forced } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { disclosure, disclosurePanel, free, sizes, themes } from "../design/looks.css.ts";
import { color, space } from "../design/tokens.css.ts";

export { icon, trigger } from "./collapsible.css.ts";

const starting = Facts.accordionPanel.states["starting-style"];

const parts = {
  // Its hairline says where an item ends: the widths that draw it are the recipe's.
  item: Part.make(Part.noFacts, {
    deny: ["borderBlockStartWidth", "borderBlockEndWidth"],
    tokens: themes,
  }),
  // It clips and sizes itself while it moves.
  panel: Part.make(Facts.accordionPanel, {
    deny: ["overflowInline", "overflowBlock", "blockSize"],
    tokens: themes,
  }),
};

const orientation = Recipe.literals(["vertical", "horizontal"]);

/** The items one under the other, or side by side, each as wide as its share. */
export const root = Recipe.make(free, {
  base: Look.make({ display: "grid", minInlineSize: 0 }),
  variants: {
    /** Every item's: the trigger's height and the panel's text. Left out, the size around it. */
    size: Recipe.optional(sizes),
    orientation: Recipe.like(orientation, {
      vertical: Look.empty,
      horizontal: Look.make({ display: "flex", alignItems: "flex-start", gap: space.x4 }),
    }),
  },
});

/**
 * One item, with a hairline under each but the last, which the accordion's container ends. The
 * trigger's fill and ring keep 4px off it. Side by side, an item's own panel parts it from the
 * next: no hairline.
 */
export const item = Recipe.make(parts.item, {
  base: Look.make({
    minInlineSize: 0,
    paddingBlock: space.x1,
    borderColor: { rest: color.border, [forced]: Css.system("GrayText") },
    borderStyle: "solid",
    borderBlockStartWidth: 0,
    borderBlockEndWidth: { rest: "1px", [Cond.last]: 0 },
    borderInlineStartWidth: 0,
    borderInlineEndWidth: 0,
  }),
  variants: {
    orientation: Recipe.like(orientation, {
      vertical: Look.empty,
      horizontal: Look.make({ flexBasis: 0, flexGrow: 1, borderBlockEndWidth: 0 }),
    }),
  },
});

/**
 * The heading around the trigger. A heading's margins would part the items, and its own font
 * size would stand a line taller than the trigger in it.
 */
export const header = Recipe.make(free, {
  base: Look.make({
    display: "flex",
    marginBlock: 0,
    marginInline: 0,
    fontSize: "inherit",
    lineHeight: "inherit",
  }),
});

export const panel = Recipe.make(parts.panel, {
  base: Look.merge(
    disclosurePanel,
    Look.make({
      blockSize: { rest: Facts.accordionPanel.vars.accordionPanelHeight, [starting]: 0 },
    }),
  ),
  variants: { leaving: Recipe.flag(disclosure.leaving) },
});
