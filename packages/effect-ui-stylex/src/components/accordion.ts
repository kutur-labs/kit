// Accordion: the elements of effect/ui/kit's Accordion and AccordionItem, drawn. Each takes the
// view's `h` and the parts its component hands its view, applies its own part and returns the
// builder. An item's trigger and panel are a Collapsible's.

import type { Size } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type { DisclosurePanelOptions, DisclosureTriggerOptions } from "./collapsible.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Accordion from "effect/ui/kit/Accordion";

import * as stylex from "@stylexjs/stylex";

import { Chevron } from "../design/icons.ts";
import {
  caps,
  control,
  disclosure,
  focus,
  list,
  motion,
  sizes,
  tones,
  variants,
} from "../design/looks.ts";
import { color, space } from "../design/tokens.stylex.ts";

export { Accordion, AccordionItem } from "effect/ui/kit/Accordion";

/** What `Accordion`'s view gets: its root, and its state as plain values. */
export type AccordionParts = Component.Headless.Parts<typeof Accordion.Accordion>;

/** What `AccordionItem`'s view gets: its parts, and its state as plain values. */
export type AccordionItemParts = Component.Headless.Parts<typeof Accordion.AccordionItem>;

const s = stylex.create({
  // The items one under the other, or side by side, each as wide as its share, with its panel
  // under its trigger.
  root: { display: "grid", minInlineSize: 0 },
  horizontalRoot: { display: "flex", alignItems: "flex-start", gap: space.x4 },
  // A hairline under each item but the last, which the accordion's container ends. The trigger's
  // fill and ring keep 4px off it.
  item: {
    minInlineSize: 0,
    paddingBlock: space.x1,
    borderColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
    borderStyle: "solid",
    borderWidth: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- AccordionItemRoot's `style` excludes borderWidth
    borderBlockEndWidth: { default: 1, ":last-child": 0 },
  },
  // Side by side, an item's own panel parts it from the next: no hairline.
  horizontalItem: {
    flexBasis: 0,
    flexGrow: 1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- AccordionItemRoot's `style` excludes borderWidth
    borderBlockEndWidth: 0,
  },
  // A heading's margins would part the items, and its own font size would stand a line taller
  // than the trigger in it.
  header: { display: "flex", margin: 0, fontSize: "inherit", lineHeight: "inherit" },
  panel: {
    height: { default: "var(--accordion-panel-height)", ":is([data-starting-style])": 0 },
  },
});

/**
 * The `<div>` around the items: a column, or a row with `orientation: "horizontal"`. Its `size`
 * is every item's: the trigger's height and the panel's text.
 */
export const AccordionRoot = <Msg>(
  h: Html.H<Msg>,
  accordion: Pick<AccordionParts, "root" | "orientation">,
  options: Styled & Readonly<{ size?: Size | undefined }> = {},
) =>
  accordion.root(
    h.div.attrs(
      stylex.attrs(
        options.size !== undefined && sizes[options.size],
        s.root,
        accordion.orientation === "horizontal" && s.horizontalRoot,
        options.style,
      ),
    ),
  );

/** One item's `<div>`, around its heading and its panel, with a hairline under it. */
export const AccordionItemRoot = <Msg>(
  h: Html.H<Msg>,
  item: Pick<AccordionItemParts, "root" | "orientation">,
  options: Styled<Not<"borderWidth" | "borderBlockWidth">> = {},
) =>
  item.root(
    h.div.attrs(
      stylex.attrs(s.item, item.orientation === "horizontal" && s.horizontalItem, options.style),
    ),
  );

/** The heading levels an item's header takes. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The `<h3>` around the trigger. Its `level`, written as `aria-level`, is one under the heading
 * over the accordion, so the items take their place in the page's outline.
 */
export const AccordionItemHeader = <Msg>(
  h: Html.H<Msg>,
  item: Pick<AccordionItemParts, "header">,
  options: Styled & Readonly<{ level?: HeadingLevel | undefined }> = {},
) =>
  item.header(
    h.h3.attrs({
      "aria-level": options.level === undefined ? undefined : String(options.level),
      ...stylex.attrs(s.header, options.style),
    }),
  );

/**
 * The button that opens and closes the item's panel: a quiet row as wide as the item, its label
 * at the start and a chevron in its end cap that turns over while the panel shows. Chain the
 * label on it, and put it in `AccordionItemHeader`.
 */
export const AccordionItemTrigger = <Msg>(
  h: Html.H<Msg>,
  item: Pick<AccordionItemParts, "trigger" | "open" | "disabled">,
  options: DisclosureTriggerOptions = {},
) =>
  item
    .trigger(
      h.button.attrs(
        stylex.attrs(
          focus.ring,
          control.base,
          caps.end,
          tones.neutral,
          variants.ghost,
          disclosure.trigger,
          item.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    // After the caller's label, which `forward` sees on the finished builder.
    .forward((trigger) =>
      trigger.children(
        h.span
          .attrs(stylex.attrs(list.mark, motion.move, motion.turn, item.open && motion.turned))
          .children(Chevron(h)),
      ),
    );

/**
 * The item's panel, named by its trigger: it opens over its height and fades in, and closes
 * faster. `undefined` while the item is closed, unless it is kept in the page.
 */
export const AccordionItemPanel = <Msg>(
  h: Html.H<Msg>,
  item: Pick<AccordionItemParts, "panel" | "transitionStatus">,
  options: DisclosurePanelOptions = {},
) =>
  item.panel(
    h.div.attrs(
      stylex.attrs(
        disclosure.panel,
        s.panel,
        item.transitionStatus === "ending" && disclosure.leaving,
        options.style,
      ),
    ),
  );
