// A page with a Popover as `PopoverContent` draws it: an arrow, a title, a description and two
// buttons, one of which closes it. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from "@kutur-kit/effect-ui-stylex/popover";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "14rem",
    paddingInline: space.x6,
  },
  actions: { display: "flex", justifyContent: "flex-end", gap: space.x2 },
});

const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {}, Copied: {} });

export const Share = Html.component({
  name: "Share",
  props: Schema.Struct({
    /** Whether the popover shows as the page starts. */
    open: Schema.Boolean,
    side: Schema.optional(Schema.Literals(["top", "bottom", "inline-start", "inline-end"])),
  }),
  model: Schema.Struct({ open: Schema.Boolean, copied: Schema.Int }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, copied: 0 }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Copied: ($) => $.evolve({ open: false, copied: (copied) => copied + 1 }),
  },

  view: (h, model) =>
    Popover(h, {
      props: { open: model.open, side: h.props.side, align: "start", sideOffset: 6 },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          popover
            // An id of its own: effect/ui/kit numbers a trigger without one, and an open
            // popover then loses track of it, so a second press would not close it.
            .trigger({ element: Button(h, { active: popover.open }).id("share") })
            .children("Share…"),
          h.output.children(`Copied ${model.copied}`),
          PopoverContent(h, popover)?.children(
            PopoverArrow(h, popover),
            PopoverTitle(h, popover).children("Share the draft"),
            PopoverDescription(h, popover).children(
              "Anyone with the link can read it, and no one can change it.",
            ),
            h.div
              .attrs(stylex.attrs(s.actions))
              .children(
                popover.close(Button(h, { size: "sm" })).children("Done"),
                Button(h, { size: "sm", variant: "solid", onPress: Message.Copied() }).children(
                  "Copy link",
                ),
              ),
          ),
        ),
    }),
});
