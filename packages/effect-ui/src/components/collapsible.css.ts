// A style module: everything Collapsible's elements can be drawn with, a recipe each, and what
// Accordion shares with it: a disclosure's trigger, its chevron and its panel.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import {
  disabled,
  disclosure,
  disclosurePanel,
  layered,
  motion,
  sizes,
  themes,
} from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Collapsible.root", Part.noFacts, { tokens: themes }),
  trigger: Part.make("@kutur-kit/effect-ui/Collapsible.trigger", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  icon: Part.make("@kutur-kit/effect-ui/Collapsible.icon", Part.noFacts, { tokens: themes }),
};

/**
 * The contract of a disclosure's panel: it clips and sizes itself while it moves, so its
 * `overflow` and its `blockSize` are not an override's to set.
 */
export const panelPart = Part.make(
  "@kutur-kit/effect-ui/Collapsible.panel",
  Facts.collapsiblePanel,
  {
    deny: ["overflowInline", "overflowBlock", "blockSize"],
    tokens: themes,
  },
);

/** The trigger over the panel, each as wide as the root. */
export const root = Recipe.make(parts.root, {
  base: Look.make({ display: "grid", minInlineSize: 0 }),
  variants: {
    /** The trigger's height and the panel's text. Left out, the size around it. */
    size: Recipe.optional(sizes),
  },
});

/**
 * The button that opens and closes the panel. It takes the size around it, which its root sets,
 * so its panel's text agrees with it. Its shadow holds its focus ring.
 */
export const trigger = Recipe.make(parts.trigger, {
  base: disclosure.trigger,
  variants: { disabled: disabled },
});

/** The chevron in the trigger's end cap. */
export const icon = Recipe.make(parts.icon, {
  base: disclosure.icon,
  variants: { open: Recipe.flag(motion.turned) },
});

export const panel = Recipe.make(panelPart, {
  base: Look.merge(
    disclosurePanel,
    Look.make({
      blockSize: {
        rest: Facts.collapsiblePanel.vars.collapsiblePanelHeight,
        [Facts.collapsiblePanel.states["starting-style"]]: 0,
      },
    }),
  ),
  variants: { leaving: Recipe.flag(disclosure.leaving) },
});
