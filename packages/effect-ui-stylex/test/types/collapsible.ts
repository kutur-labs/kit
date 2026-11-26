// The README's Collapsible, as an app writes it: compiles only while `CollapsibleStyle.styled`
// keeps `Collapsible`'s call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Collapsible } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CollapsibleStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  trigger: { fontWeight: 400 },
  open: { fontWeight: 700 },
  dimmed: { opacity: 0.5 },
  panel: {
    height: "var(--collapsible-panel-height)",
    overflow: "hidden",
    transitionProperty: "height",
    transitionDuration: "150ms",
  },
  closed: { height: 0 },
});

const Section = CollapsibleStyle.styled(Collapsible, {
  root: (state) => state.disabled && styles.dimmed,
  trigger: (state) => [styles.trigger, state.panelOpen && styles.open],
  panel: (state) => [styles.panel, state.transitionStatus !== null && styles.closed],
});

const ShippingMessage = UiSchema.TaggedEnum({
  ToggledDetails: { open: Schema.Boolean },
  SettledDetails: {},
});

export const Shipping = Html.component({
  name: "Shipping",
  model: Schema.Struct({ details: Schema.Boolean }),
  message: ShippingMessage,
}).make({
  init: () => ({ details: true }),
  update: {
    ToggledDetails: ($, { open }) => $.evolve({ details: open }),
    SettledDetails: ($) => $.model,
  },
  view: (h, model) =>
    Section(h, {
      props: { open: model.details },
      onEmit: {
        Toggled: ({ open }) => ShippingMessage.ToggledDetails({ open }),
        Settled: () => ShippingMessage.SettledDetails(),
      },
      view: (collapsible) =>
        collapsible.root(h.div).children(
          // The result still chains.
          collapsible.trigger(h.button).class("row").children("Shipping details"),
          // The panel stays optional, and the plain values of the parts object stay.
          collapsible.panel(h.div)?.children(collapsible.open ? "3 to 5 days." : "Closed"),
        ),
    }),
});
