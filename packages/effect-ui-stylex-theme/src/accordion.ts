// @effect/ui-kit's Accordion and AccordionItem, styled by the theme, with `restyle` and `chevron`.
import {
  Accordion as UiAccordion,
  AccordionItem as UiAccordionItem,
} from "@effect/ui-kit/Accordion";
import { AccordionStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { panel, trigger } from "./internal/collapsible-look.ts";
import { chevron, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // Items side by side, each as wide as its share, with its panel under its trigger.
  horizontalRoot: { display: "flex", alignItems: "flex-start", gap: space.sm },
  // A hairline under each item, the last included, so the accordion ends as its items do.
  item: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
  },
  horizontalItem: { flexBasis: 0, flexGrow: 1, minInlineSize: 0 },
  // A heading's margins would part the items, and the line its own font size gives it would
  // stand taller than the trigger in it.
  header: { display: "flex", margin: 0 },
});

// Rows parted by hairlines, each a full-width quiet button over a flat panel that opens over its
// height.
const look = {
  root: (state) => state.orientation === "horizontal" && styles.horizontalRoot,
  item: (state) => [styles.item, state.orientation === "horizontal" && styles.horizontalItem],
  header: styles.header,
  trigger,
  panel: panel("accordion"),
} satisfies AccordionStyle.Styles;

// The call signatures of `Accordion` and `AccordionItem`, as @effect/ui-kit types a function that
// wraps a component. Named, so that this package's declarations follow the installed
// @effect/ui-kit and do not spell out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiAccordion<Msg, RV, RF>>[0],
  options: Parameters<typeof UiAccordion<Msg, RV, RF>>[1],
) => ReturnType<typeof UiAccordion<Msg, RV, RF>>;

type ItemCall = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiAccordionItem<Msg, RV, RF>>[0],
  options: Parameters<typeof UiAccordionItem<Msg, RV, RF>>[1],
) => ReturnType<typeof UiAccordionItem<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<AccordionStyle.Styles>>(
  ...layers: AccordionStyle.Layers<List, [typeof look]>
): Call => AccordionStyle.styled(UiAccordion, look, ...layers);

const restyleItem = <const List extends ReadonlyArray<AccordionStyle.Styles>>(
  ...layers: AccordionStyle.Layers<List, [typeof look]>
): ItemCall => AccordionStyle.styledItem(UiAccordionItem, look, ...layers);

/**
 * @effect/ui-kit's `Accordion`, styled by the theme: call it in a view as you would `Accordion`,
 * with the theme's `AccordionItem` inside, and keep `Accordion` from `@effect/ui-kit` for what
 * names the component.
 */
export const Accordion = themed(restyle, {});

/**
 * @effect/ui-kit's `AccordionItem`, styled by the theme: call it inside the accordion's view as
 * you would `AccordionItem`. A hairline parts the items, and each panel opens and closes over its
 * height and fades. Its `restyle` takes the styles objects `Accordion.restyle` takes and reads
 * their `item`, `header`, `trigger` and `panel`.
 */
export const AccordionItem = themed(restyleItem, {
  /**
   * A chevron for an item's trigger, after its label, which the trigger puts at its end: it turns
   * over while the item is open. Pass the item's parts, as
   * `item.trigger(h.button).children("Shipping", AccordionItem.chevron(h, item))`.
   */
  chevron: <Msg>(h: Draws<Msg>, item: Readonly<{ open: boolean }>) => chevron(h, item.open),
});
