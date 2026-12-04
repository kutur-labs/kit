// A style module: Popover's looks and the contracts of its elements.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Facts from "./facts.ts";
import { corners, edge, palette, time } from "./tokens.css.ts";

export const parts = {
  backdrop: Part.allow(Facts.Popover.backdrop, ["backgroundColor", "opacity"]),
  // effect/ui/kit places it, and hides a closed one with a rule any `display` would beat.
  positioner: Part.deny(Facts.Popover.positioner, ["display"]),
  popup: Part.deny(Facts.Popover.popup, ["display"], ["--palette"]),
  arrowBlock: Part.allow(Facts.Popover.arrow.block, ["backgroundColor"]),
  arrowInline: Part.allow(Facts.Popover.arrow.inline, ["backgroundColor"]),
  title: Part.deny(Facts.Popover.title, []),
};

const starting = Cond.state("starting-style");

const ending = Cond.state("ending-style");

export const popup = {
  // effect/ui/kit places it: no look sets its position.
  positioner: Look.make({ zIndex: 50, inlineSize: "max-content", maxInlineSize: "20rem" }),
  panel: Look.make({
    paddingBlock: "0.75rem",
    paddingInline: "1rem",
    borderRadius: Css.times(corners.radius, 4 / 3),
    color: palette.fg,
    backgroundColor: palette.bg,
    boxShadow: Css.shadows(edge, Css.shadow({ y: "8px", blur: "24px", color: palette.shadow })),
    // The way in and out is in the look: effect/ui/kit marks the first and last frames.
    opacity: [1, starting(0), ending(0)],
    scale: [1, starting(0.96), ending(0.96)],
    transitionProperty: Css.props("opacity", "scale"),
    transitionDuration: [time.slow, ending(time.fast), Cond.state("instant")("0ms")],
  }),
  arrow: Look.make({
    inlineSize: "0.625rem",
    blockSize: "0.625rem",
    rotate: "45deg",
    backgroundColor: palette.bg,
  }),
  title: Look.make({ fontSize: "0.875rem", fontWeight: 600, marginBlock: 0 }),
  backdrop: Look.make({ position: "fixed", insetBlock: 0, insetInline: 0 }),
};

/** Where an arrow sits across its popup's edge, by the side the popup is on. */
export const arrows = {
  top: Look.make({ insetBlockEnd: "-0.3125rem" }),
  bottom: Look.make({ insetBlockStart: "-0.3125rem" }),
  left: Look.make({ insetInlineEnd: "-0.3125rem" }),
  right: Look.make({ insetInlineStart: "-0.3125rem" }),
  "inline-start": Look.make({ insetInlineEnd: "-0.3125rem" }),
  "inline-end": Look.make({ insetInlineStart: "-0.3125rem" }),
};

const placed = Facts.Popover.popup.vars;

/** Reads what effect/ui/kit writes on the positioner: it goes on a part that has those facts. */
export const origin = Look.make({
  transformOrigin: placed.transformOrigin,
  maxInlineSize: Css.times(placed.anchorWidth, 2),
});
