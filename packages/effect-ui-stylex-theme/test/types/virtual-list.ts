// The theme's VirtualList as an app uses it.
import type { Same } from "./same.ts";
import type { VirtualList as UiVirtualList } from "@effect/ui-kit";

import { color } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { VirtualList } from "@kutur-kit/effect-ui-stylex-theme/virtual-list";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  short: { blockSize: "10rem" },
  striped: { backgroundColor: color.subtle },
});

// The themed function takes what `VirtualList` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof VirtualList<"Scrolled">>,
  Parameters<typeof UiVirtualList<"Scrolled">>
> = true;

// The theme's layer for rows, and one of the app's with an item's state over it.
export const restyled = VirtualList.restyle(VirtualList.rows, {
  viewport: styles.short,
  item: (state) => state.index % 2 === 1 && styles.striped,
});
