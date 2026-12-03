// Collapsible: the elements of effect/ui/kit's Collapsible, drawn. Each takes the view's `h` and
// the parts `Collapsible` hands its view, applies its own part and returns the builder, for the
// caller to chain its children on.

import type { Size } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Collapsible from "effect/ui/kit/Collapsible";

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

export { Collapsible } from "effect/ui/kit/Collapsible";

/** What `Collapsible`'s view gets: its parts, and its state as plain values. */
export type CollapsibleParts = Component.Headless.Parts<typeof Collapsible.Collapsible>;

const s = stylex.create({
  // The trigger over the panel, each as wide as the root.
  root: { display: "grid", minInlineSize: 0 },
  // effect/ui/kit's own custom property for the panel's measured height. The first frame's
  // height reads the attribute, as `disclosure.panel` says why.
  panel: {
    height: { default: "var(--collapsible-panel-height)", ":is([data-starting-style])": 0 },
  },
});

/**
 * The `<div>` around the trigger and the panel. Its `size` is both's: the trigger's height and
 * the panel's text. Left out, the size around it, and `md` on a page.
 */
export const CollapsibleRoot = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "root">,
  options: Styled & Readonly<{ size?: Size | undefined }> = {},
) =>
  collapsible.root(
    h.div.attrs(
      stylex.attrs(options.size !== undefined && sizes[options.size], s.root, options.style),
    ),
  );

/**
 * What a disclosure's trigger takes: styles of the caller's over its look. It takes the size
 * around it, which its root sets, so its panel's text agrees with it.
 */
export type DisclosureTriggerOptions = Styled<Not<"boxShadow">>;

/**
 * The button that opens and closes the panel: a quiet row as wide as the root, its label at the
 * start and a chevron in its end cap that turns over while the panel shows. Chain the label on
 * it; the chevron comes after it. For another anatomy, give `collapsible.trigger` a `Button`.
 */
export const CollapsibleTrigger = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "trigger" | "open" | "disabled">,
  options: DisclosureTriggerOptions = {},
) =>
  collapsible
    .trigger(
      h.button.attrs(
        stylex.attrs(
          focus.ring,
          control.base,
          caps.end,
          tones.neutral,
          variants.ghost,
          disclosure.trigger,
          collapsible.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    // After the caller's label, which `forward` sees on the finished builder.
    .forward((trigger) =>
      trigger.children(
        h.span
          .attrs(
            stylex.attrs(list.mark, motion.move, motion.turn, collapsible.open && motion.turned),
          )
          .children(Chevron(h)),
      ),
    );

/** What a disclosure's panel takes. It clips and sizes itself while it moves. */
export type DisclosurePanelOptions = Styled<
  Not<"overflow" | "overflowX" | "overflowY" | "height" | "blockSize">
>;

/**
 * The panel: it opens over its height and fades in, and closes faster, and effect/ui/kit
 * removes it when that ends. `undefined` while the collapsible is closed, unless it is kept in the
 * page.
 */
export const CollapsiblePanel = <Msg>(
  h: Html.H<Msg>,
  collapsible: Pick<CollapsibleParts, "panel" | "transitionStatus">,
  options: DisclosurePanelOptions = {},
) =>
  collapsible.panel(
    h.div.attrs(
      stylex.attrs(
        disclosure.panel,
        s.panel,
        collapsible.transitionStatus === "ending" && disclosure.leaving,
        options.style,
      ),
    ),
  );
