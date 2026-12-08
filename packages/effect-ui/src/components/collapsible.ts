// Collapsible: the elements of effect/ui/kit's Collapsible, drawn. Each takes the view's `h` and
// the parts `Collapsible` hands its view, applies its own part and returns the element, for the
// caller to chain its children on.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiCollapsible from "effect/ui/kit/Collapsible";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Chevron } from "../design/icons.ts";
import { icon, panel, root, trigger } from "./collapsible.css.ts";

export { Collapsible } from "effect/ui/kit/Collapsible";

/** What `Collapsible`'s view gets: its parts, and its state as plain values. */
export type CollapsibleParts = Component.Headless.Parts<typeof UiCollapsible.Collapsible>;

/**
 * The `<div>` around the trigger and the panel. Its `size` is both's: the trigger's height and
 * the panel's text. Left out, the size around it, and `md` on a page.
 */
export const CollapsibleRoot = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size },
    override: options.style,
    part: collapsible.root,
  });

/** The chevron in the trigger's end cap, which turns over while the panel shows. */
export const CollapsibleIcon = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "open">,
  options: Recipe.Options<typeof icon, "open"> = {},
) =>
  Style.on(h, "span", icon, {
    props: { open: collapsible.open },
    override: options.style,
  }).children(Chevron(h));

/**
 * The button that opens and closes the panel: a quiet row as wide as the root, its label at the
 * start and a chevron in its end cap that turns over while the panel shows. Chain the label on
 * it; the chevron comes after it. For another anatomy, give `collapsible.trigger` a `Button`.
 */
export const CollapsibleTrigger = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "trigger" | "open" | "disabled">,
  options: Recipe.Options<typeof trigger, "disabled"> = {},
) =>
  Style.on(h, "button", trigger, {
    props: { disabled: collapsible.disabled },
    override: options.style,
    part: collapsible.trigger,
    // After the caller's label: `wrap` is given the element with what its caller chained.
    wrap: (drawn) => drawn.children(CollapsibleIcon(h, collapsible)),
  });

/**
 * The panel: it opens over its height and fades in, and closes faster, and effect/ui/kit
 * removes it when that ends. `undefined` while the collapsible is closed, unless it is kept in the
 * page.
 */
export const CollapsiblePanel = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "panel" | "transitionStatus">,
  options: Recipe.Options<typeof panel, "leaving"> = {},
) =>
  Style.on(h, "div", panel, {
    props: { leaving: collapsible.transitionStatus === "ending" },
    override: options.style,
    part: collapsible.panel,
  });
