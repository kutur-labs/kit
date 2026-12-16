// Accordion: the elements of effect/ui/kit's Accordion and AccordionItem, drawn. Each takes the
// view's `h` and the parts its component hands its view, applies its own part and returns the
// element. An item's trigger and panel are a Collapsible's.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiAccordion from "effect/ui/kit/Accordion";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Chevron } from "../design/icons.ts";
import { header, icon, item, panel, root, trigger } from "./accordion.css.ts";

export { Accordion, AccordionItem } from "effect/ui/kit/Accordion";

/** What `Accordion`'s view gets: its root, and its state as plain values. */
export type AccordionParts = Component.Headless.Parts<typeof UiAccordion.Accordion>;

/** What `AccordionItem`'s view gets: its parts, and its state as plain values. */
export type AccordionItemParts = Component.Headless.Parts<typeof UiAccordion.AccordionItem>;

/**
 * The `<div>` around the items: a column, or a row with `orientation: "horizontal"`. Its `size`
 * is every item's: the trigger's height and the panel's text.
 */
export const AccordionRoot = <Msg>(
  h: Html.H<Msg>,
  accordion: Pick<AccordionParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size, orientation: accordion.orientation },
    override: options.style,
    part: accordion.root,
  });

/** One item's `<div>`, around its heading and its panel, with a hairline under it. */
export const AccordionItemRoot = <Msg>(
  h: Html.H<Msg>,
  accordionItem: Pick<AccordionItemParts, "root" | "orientation">,
  options: Recipe.Options<typeof item, "orientation"> = {},
) =>
  Style.on(h, "div", item, {
    props: { orientation: accordionItem.orientation },
    override: options.style,
    part: accordionItem.root,
  });

/** The heading levels an item's header takes. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The `<h3>` around the trigger. Its `level`, written as `aria-level`, is one under the heading
 * over the accordion, so the items take their place in the page's outline.
 */
export const AccordionItemHeader = <Msg>(
  h: Html.H<Msg>,
  accordionItem: Pick<AccordionItemParts, "header">,
  options: Recipe.Options<typeof header> & { readonly level?: HeadingLevel | undefined } = {},
) =>
  Style.on(h, "h3", header, { override: options.style, part: accordionItem.header }).attr(
    "aria-level",
    options.level === undefined ? undefined : String(options.level),
  );

/** The chevron in the trigger's end cap, which turns over while the item's panel shows. */
export const AccordionItemIcon = <Msg>(
  h: Html.H<Msg>,
  accordionItem: Pick<AccordionItemParts, "open">,
  options: Recipe.Options<typeof icon, "open"> = {},
) =>
  Style.on(h, "span", icon, {
    props: { open: accordionItem.open },
    override: options.style,
  }).children(Chevron(h));

/**
 * The button that opens and closes the item's panel: a quiet row as wide as the item, its label
 * at the start and a chevron in its end cap that turns over while the panel shows. Chain the
 * label on it; the chevron comes after it. Put it in `AccordionItemHeader`.
 */
export const AccordionItemTrigger = <Msg>(
  h: Html.H<Msg>,
  accordionItem: Pick<AccordionItemParts, "trigger" | "open" | "disabled">,
  options: Recipe.Options<typeof trigger, "disabled"> = {},
) =>
  Style.on(h, "button", trigger, {
    props: { disabled: accordionItem.disabled },
    override: options.style,
    part: accordionItem.trigger,
    // After the caller's label: `wrap` is given the element with what its caller chained.
    wrap: (drawn) => drawn.children(AccordionItemIcon(h, accordionItem)),
  });

/**
 * The item's panel, named by its trigger: it opens over its height and fades in, and closes
 * faster. `undefined` while the item is closed, unless it is kept in the page.
 */
export const AccordionItemPanel = <Msg>(
  h: Html.H<Msg>,
  accordionItem: Pick<AccordionItemParts, "panel" | "transitionStatus">,
  options: Recipe.Options<typeof panel, "leaving"> = {},
) =>
  Style.on(h, "div", panel, {
    props: { leaving: accordionItem.transitionStatus === "ending" },
    override: options.style,
    part: accordionItem.panel,
  });
