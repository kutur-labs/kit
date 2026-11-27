// The theme's Accordion and AccordionItem as an app uses them.
import type { Same } from "./same.ts";
import type { Accordion as UiAccordion, AccordionItem as UiAccordionItem } from "@effect/ui-kit";
import type { AccordionStyle } from "@kutur-kit/effect-ui-stylex";

import { Accordion, AccordionItem } from "@kutur-kit/effect-ui-stylex-theme/accordion";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  framed: { borderBlockStartWidth: 1 },
  strong: { fontWeight: 600 },
  bare: { borderBlockEndWidth: 0 },
});

// The themed functions take what `Accordion` and `AccordionItem` take, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Accordion<"Toggled">>,
  Parameters<typeof UiAccordion<"Toggled">>
> = true;

export const sameItemArguments: Same<
  Parameters<typeof AccordionItem<"Toggled">>,
  Parameters<typeof UiAccordionItem<"Toggled">>
> = true;

// One layer for the accordion and its items, with each part's own state.
const layer = {
  root: (state) => state.orientation === "vertical" && styles.framed,
  item: (state) => state.index === 0 && styles.bare,
  trigger: (state) => state.panelOpen && styles.strong,
} satisfies AccordionStyle.Styles;

export const restyled = Accordion.restyle(layer);

export const restyledItem = AccordionItem.restyle(layer);
