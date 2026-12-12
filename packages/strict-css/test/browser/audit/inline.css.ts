// A style module: the looks the Inline rule is tested on.
import * as Cond from "../../../src/Cond.ts";
import * as Look from "../../../src/Look.ts";

/** What a part a renderer places is drawn with. */
export const placed = Look.make({
  insetInlineStart: "8px",
  maxBlockSize: "10rem",
  color: "#ff0000",
});

/**
 * A key set under a pointer's press alone: a place is not branched by the hover, which only
 * `Reveal.onHover` hides by.
 */
export const hovered = Look.make({ insetBlockStart: { [Cond.active]: "4px" } });
