// A page with the theme's Tooltip on themed Buttons, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { TooltipProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { Tooltip } from "@kutur-kit/effect-ui-stylex-theme/tooltip";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    placeItems: "center",
    minBlockSize: "12rem",
    padding: space.lg,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
});

const FormattingMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Formatting = Html.component({
  name: "Formatting",
  props: Schema.Struct({
    side: Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: FormattingMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    // The provider draws nothing, so it is @effect/ui-kit's own.
    TooltipProvider(h, {
      props: {},
      view: () =>
        Tooltip(h, {
          props: { open: model.open, side: h.props.side, sideOffset: 10 },
          onEmit: {
            RequestedOpen: () => FormattingMessage.RequestedOpen(),
            RequestedClose: () => FormattingMessage.RequestedClose(),
          },
          view: (tooltip) =>
            h.main.class(sx(styles.page)).children(
              // The tooltip's trigger has no look of its own: the Button gives the button its.
              Button(h, { element: tooltip.trigger(h.button) }).children("Bold"),
              tooltip
                .positioner(h.div)
                .children(
                  tooltip.popup(h.div).children(tooltip.arrow(h.div), "Make the selection bold"),
                ),
            ),
        }),
    }),
});
