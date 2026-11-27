// The line Separator and Toolbar's separator draw, by the orientation @effect/ui-kit gives it.
import * as stylex from "@stylexjs/stylex";

import { base } from "./base.ts";

const styles = stylex.create({
  // Spans its container across its line, whatever a flex or grid container aligns its items to:
  // a block does already, and an item aligned to the start would have no length.
  line: { flexShrink: 0, alignSelf: "stretch", justifySelf: "stretch" },
  horizontal: { blockSize: 1 },
  vertical: { inlineSize: 1 },
});

/**
 * A hairline in color.border, which forced colors keep through base.borderFill. It sets no
 * margin: the gap around it is its container's.
 */
export const separator = (state: Readonly<{ orientation: "horizontal" | "vertical" }>) => [
  base.borderFill,
  styles.line,
  state.orientation === "vertical" ? styles.vertical : styles.horizontal,
];
