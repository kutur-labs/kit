// What effect/ui/kit 4.2.0 does to the parts the slice draws: the `data-*` states a look here
// reads, the properties it writes in a part's inline style, and the custom properties it writes
// there. Style modules import this; no view does. A components package would hold the whole
// table and check it against rendered parts.
import * as Part from "../../src/Part.ts";

const insets = ["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"] as const;

const margins = [
  "marginBlockStart",
  "marginBlockEnd",
  "marginInlineStart",
  "marginInlineEnd",
] as const;

// Written on a positioner, inherited by what it holds.
const placed = {
  transformOrigin: "position",
  anchorWidth: "length",
  availableHeight: "length",
} as const;

/** A positioner of Popover's or Select's: effect/ui/kit places it. */
export const positioner = Part.facts({
  states: { "anchor-hidden": true },
  writes: ["position", ...insets, ...margins],
  vars: placed,
});

/** A popup inside a positioner. */
export const popup = Part.facts({ vars: placed });

// One element, two sets of facts: effect/ui/kit writes `left` while the popup is above or below
// its trigger, and `top` while it is beside it.
export const arrow = {
  block: Part.facts({ writes: ["position", "insetInlineStart", "insetInlineEnd"] }),
  inline: Part.facts({ writes: ["position", "insetBlockStart", "insetBlockEnd"] }),
};

/** A backdrop of Popover's or Dialog's. */
export const backdrop = Part.facts({ writes: ["userSelect", "pointerEvents"] });

export const tabs = {
  panel: Part.facts({ states: { "starting-style": true, "ending-style": true } }),
  // Measured in pixels from the list's padding box, and written on the indicator.
  indicator: Part.facts({
    vars: {
      activeTabTop: "length",
      activeTabLeft: "length",
      activeTabWidth: "length",
      activeTabHeight: "length",
    },
  }),
};

export const progress = {
  // While the value is known effect/ui/kit writes the indicator's `width` inline.
  known: Part.facts({ writes: ["inlineSize"] }),
  unknown: Part.noFacts,
};
