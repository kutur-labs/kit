// A page with the theme's Popover, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Popover } from "@kutur-kit/effect-ui-stylex-theme/popover";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  // Room on every side of the trigger, so the popup fits on the side a test asks for.
  page: {
    display: "grid",
    placeItems: "center",
    minBlockSize: "24rem",
    padding: space.lg,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  actions: { display: "flex", justifyContent: "flex-end", marginBlockStart: space.sm },
});

const ShareMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Share = Html.component({
  name: "Share",
  props: Schema.Struct({
    side: Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ShareMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    Popover(h, {
      props: { open: model.open, side: h.props.side, sideOffset: 10 },
      onEmit: {
        RequestedOpen: () => ShareMessage.RequestedOpen(),
        RequestedClose: () => ShareMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.main.class(sx(styles.page)).children(
          // An id of its own: @effect/ui-kit numbers a trigger without one, and counts on when
          // the dialog inside the popover renders by itself.
          popover
            .trigger({ element: h.button.id("share"), disabled: h.props.disabled })
            .children("Share"),
          popover
            .portal(h.dialog)
            ?.children(
              popover
                .positioner(h.div)
                .children(
                  popover
                    .popup(h.div)
                    .children(
                      popover.arrow(h.div),
                      popover.title(h.h2).children("Share this page"),
                      popover.description(h.p).children("Anyone with the link can read it."),
                      h.div
                        .class(sx(styles.actions))
                        .children(popover.close(h.button).children("Copy link")),
                    ),
                ),
            ),
        ),
    }),
});
