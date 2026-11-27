// The theme's PreviewCard and PreviewCardTrigger as an app uses them.
import type { Same } from "./same.ts";
import type {
  PreviewCard as UiPreviewCard,
  PreviewCardTrigger as UiPreviewCardTrigger,
} from "@effect/ui-kit";
import type { PreviewCardStyle } from "@kutur-kit/effect-ui-stylex";

import { PreviewCard, PreviewCardTrigger } from "@kutur-kit/effect-ui-stylex-theme/preview-card";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  wide: { maxInlineSize: "28rem" },
  still: { transitionDuration: "0s" },
  dotted: { textDecorationStyle: "dotted" },
});

// The themed function takes what `PreviewCard` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof PreviewCard<"Opened" | "Closed">>,
  Parameters<typeof UiPreviewCard<"Opened" | "Closed">>
> = true;

// What `PreviewCardTrigger` is assignable to, the themed one is too.
export const sameTrigger: typeof UiPreviewCardTrigger = PreviewCardTrigger;

// One layer for the card and its detached trigger, with state functions on its parts.
const layer = {
  trigger: (state) => state.popupOpen && styles.dotted,
  popup: (state) => [styles.wide, state.instant === "focus" && styles.still],
} satisfies PreviewCardStyle.Styles;

export const restyled = PreviewCard.restyle(layer);

export const restyledTrigger: typeof UiPreviewCardTrigger = PreviewCardTrigger.restyle(layer);
