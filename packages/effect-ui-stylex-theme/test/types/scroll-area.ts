// The theme's ScrollArea as an app uses it.
import type { Same } from "./same.ts";
import type { ScrollArea as UiScrollArea } from "@effect/ui-kit";

import { ScrollArea } from "@kutur-kit/effect-ui-stylex-theme/scroll-area";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  bounded: { blockSize: "12rem" },
  shown: { opacity: 1 },
  square: { borderRadius: 0 },
});

// The themed function takes what `ScrollArea` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof ScrollArea<"Pressed">>,
  Parameters<typeof UiScrollArea<"Pressed">>
> = true;

// A layer with each part's own state, over the theme's.
export const restyled = ScrollArea.restyle({
  root: styles.bounded,
  scrollbar: (state) => state.hasOverflowY && styles.shown,
  thumb: (state) => state.orientation === "horizontal" && styles.square,
});
