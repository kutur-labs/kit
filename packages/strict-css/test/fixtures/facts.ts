// What effect/ui/kit 4.2.0 does to the parts the two fixture components draw, as the components
// package will hold them: it pins effect and checks its tables against rendered parts.
import * as Part from "../../src/Part.ts";

const insets = ["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"] as const;

const margins = [
  "marginBlockStart",
  "marginBlockEnd",
  "marginInlineStart",
  "marginInlineEnd",
] as const;

const side = ["top", "right", "bottom", "left"] as const;

const shown = { open: true, closed: true, "starting-style": true, "ending-style": true } as const;

// Written on the positioner, inherited by what it holds.
const placed = {
  transformOrigin: "position",
  anchorWidth: "length",
  availableHeight: "length",
} as const;

export const Button = { root: Part.facts({ states: { disabled: true, "popup-open": true } }) };

export const Popover = {
  backdrop: Part.facts({ states: shown, writes: ["userSelect", "pointerEvents"] }),
  positioner: Part.facts({
    states: {
      side,
      align: ["start", "center", "end"],
      open: true,
      closed: true,
      "anchor-hidden": true,
      instant: true,
    },
    writes: ["position", ...insets, ...margins],
    vars: placed,
  }),
  popup: Part.facts({
    states: { ...shown, side, align: ["start", "center", "end"], instant: true },
    vars: placed,
  }),
  // One element, two sets of facts: `left` while the popup is above or below its trigger, `top`
  // while it is beside it.
  arrow: {
    block: Part.facts({
      states: { side, uncentered: true },
      writes: ["position", "insetInlineStart", "insetInlineEnd"],
    }),
    inline: Part.facts({
      states: { side, uncentered: true },
      writes: ["position", "insetBlockStart", "insetBlockEnd"],
    }),
  },
  title: Part.facts({}),
};
