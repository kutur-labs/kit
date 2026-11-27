// The theme's Popover and PopoverTrigger as an app uses them.
import type { Same } from "./same.ts";
import type { Popover as UiPopover, PopoverTrigger as UiPopoverTrigger } from "@effect/ui-kit";
import type { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { Popover, PopoverTrigger } from "@kutur-kit/effect-ui-stylex-theme/popover";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  wide: { maxInlineSize: "28rem" },
  lifted: { translate: "0 -1rem" },
  bold: { fontWeight: 700 },
});

// The themed function takes what `Popover` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Popover<"Opened" | "Closed">>,
  Parameters<typeof UiPopover<"Opened" | "Closed">>
> = true;

// What `PopoverTrigger` is assignable to, the themed one is too.
export const sameTrigger: typeof UiPopoverTrigger = PopoverTrigger;

// One layer for the popover and its detached trigger, with state functions on its parts.
const layer = {
  trigger: (state) => state.pressed && styles.bold,
  popup: (state) => [styles.wide, state.side === "top" && styles.lifted],
  arrow: (state) => state.uncentered && styles.lifted,
} satisfies PopoverStyle.Styles;

export const restyled = Popover.restyle(layer);

export const restyledTrigger: typeof UiPopoverTrigger = PopoverTrigger.restyle(layer);
