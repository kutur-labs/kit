// A style module: everything Toolbar's elements can be drawn with. Its buttons and its links are
// drawn with Button's recipe and its inputs with Input's: for those it holds the overrides the
// toolbar sets and the contracts a caller's override is then made for.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { rule, sizes, themes } from "../design/looks.css.ts";
import { box, glyph, space } from "../design/tokens.css.ts";
import { parts as buttonParts } from "./button.css.ts";
import { parts as inputParts } from "./input.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Toolbar.root", Part.noFacts, { tokens: themes }),
  group: Part.make("@kutur-kit/effect-ui/Toolbar.group", Part.noFacts, { tokens: themes }),
  separator: Part.make("@kutur-kit/effect-ui/Toolbar.separator", Part.noFacts, { tokens: themes }),
};

const orientation = Recipe.literals(["horizontal", "vertical"]);

const column = Look.make({ flexDirection: "column", flexWrap: "nowrap", alignItems: "stretch" });

/**
 * A row of controls, 4px apart, that wraps rather than overflow a narrow page, or a column when
 * vertical. It holds their line, so a separator in it is as tall as their labels.
 */
export const root = Recipe.make(parts.root, {
  base: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x1,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  variants: {
    /** Sets the size of every control in the toolbar. */
    size: Recipe.optional(sizes),
    orientation: Recipe.like(orientation, { horizontal: Look.empty, vertical: column }),
  },
});

/** The items of one group, laid out as the toolbar's own. */
export const group = Recipe.make(parts.group, {
  base: Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x1 }),
  variants: {
    orientation: Recipe.like(orientation, { horizontal: Look.empty, vertical: column }),
  },
});

/**
 * What the toolbar sets on a button of a column and on a link: its label starts where the
 * others do.
 */
export const start = Part.override(buttonParts.button, Look.make({ justifyContent: "flex-start" }));

/** The contract of a toolbar's button and of its link: a Button's, less what `start` sets. */
export const buttonPart = Part.narrow(buttonParts.button, start);

/** What the toolbar sets on an input's box: as wide as the row leaves it, at least ten characters. */
export const grow = Part.override(
  inputParts.frame,
  Look.make({ flexGrow: 1, flexBasis: "10rem", minInlineSize: 0 }),
);

/** The contract of the box of a toolbar's input: an Input's, less what `grow` sets. */
export const inputPart = Part.narrow(inputParts.frame, grow);

/**
 * A hairline between two items. Between two controls of a row it is as tall as their labels, and
 * the gap off each; between two of a column it is as wide as the column.
 */
export const separator = Recipe.make(parts.separator, {
  base: rule.line,
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.merge(
        rule.vertical,
        Look.make({ alignSelf: "center", blockSize: glyph, marginInline: space.x1 }),
      ),
      vertical: Look.merge(rule.horizontal, Look.make({ marginBlock: space.x1 })),
    }),
  },
});
