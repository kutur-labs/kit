// A Tooltip in a TooltipProvider, as an app writes them: compiles only while
// `TooltipStyle.styled` keeps `Tooltip`'s call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Button, Tooltip, TooltipProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { TooltipStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  tool: { paddingInline: 8 },
  active: { backgroundColor: "Highlight" },
  hidden: { visibility: "hidden" },
  popup: {
    position: "relative",
    paddingInline: 8,
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  instant: { transitionDuration: "0s" },
  arrow: { inlineSize: 8, blockSize: 4 },
});

// The arrow's inset across the popup's edge, by the side the popup is on.
const arrows = stylex.create({
  bottom: { bottom: "100%" },
  top: { top: "100%", rotate: "180deg" },
  left: { left: "100%", rotate: "90deg" },
  right: { right: "100%", rotate: "-90deg" },
  "inline-start": { insetInlineStart: "100%" },
  "inline-end": { insetInlineEnd: "100%" },
});

const Hint = TooltipStyle.styled(Tooltip, {
  trigger: (state) => [styles.tool, state.popupOpen && styles.active],
  positioner: (state) => state.anchorHidden && styles.hidden,
  popup: (state) => [styles.popup, state.instant !== null && styles.instant],
  arrow: (state) => [styles.arrow, arrows[state.side]],
});

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const ToolbarMessage = UiSchema.TaggedEnum({ RequestedOpenTip: {}, RequestedCloseTip: {} });

export const Toolbar = Html.component({
  name: "Toolbar",
  model: Schema.Struct({ tip: Schema.Boolean }),
  message: ToolbarMessage,
}).make({
  init: () => ({ tip: false }),
  update: {
    RequestedOpenTip: ($) => $.evolve({ tip: true }),
    RequestedCloseTip: ($) => $.evolve({ tip: false }),
  },
  view: (h, model) =>
    // The provider draws nothing, so it is @effect/ui-kit's own.
    TooltipProvider(h, {
      props: {},
      view: () =>
        Hint(h, {
          props: { open: model.tip, sideOffset: 8, describesTrigger: true },
          onEmit: {
            RequestedOpen: () => ToolbarMessage.RequestedOpenTip(),
            RequestedClose: () => ToolbarMessage.RequestedCloseTip(),
          },
          view: (tooltip) =>
            h.div(
              // A part's result still chains, and is another view function's element.
              tooltip.trigger(h.button).class("tool").attr("aria-label", "Bold").children("B"),
              Button(h, { element: tooltip.trigger(h.button) }).children("I"),
              tooltip.trigger(h.a.attr("href", "/help")).children("Help"),
              tooltip
                .positioner(h.div)
                .children(
                  tooltip.popup(h.div).children(tooltip.arrow(h.div), "Bold", tooltip.side),
                ),
            ),
        }),
    }),
});

// `Tooltip` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Tooltip, {
  model: Tooltip.init({ open: true }).model,
  props: { open: true },
});
