// A page with the fixture Button, a Popover and a progress bar: what the render and browser
// tests draw.
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import * as UiPopover from "effect/ui/kit/Popover";

import * as Style from "../../src/Style.ts";
import { bar, brand, meter, stack, tones } from "./button.css.ts";
import { Button } from "./button.ts";
import { PopoverArrow, PopoverContent, PopoverTitle } from "./popover.ts";
import { progress } from "./tokens.css.ts";

const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {} });

export const Share = Html.component({
  name: "Share",
  props: Schema.Struct({
    /** Whether the popover shows as the page starts. */
    open: Schema.Boolean,
    /** How far the bar has come, in percent. */
    percent: Schema.Finite,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
  },

  view: (h, model) =>
    UiPopover.Popover(h, {
      props: { open: model.open, align: "start", sideOffset: 6 },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.main.pipe(Style.on(stack[2])).children(
          popover
            .trigger({
              element: Button(h, { variant: "ghost", active: popover.open }).id("share"),
            })
            .children("Share…"),
          Button(h, { variant: "solid", tone: "accent", props: { disabled: true } }).children(
            "Publish",
          ),
          h.section
            .pipe(Style.on(brand))
            .children(Button(h, { variant: "solid", style: tones.accent }).children("Branded")),
          h.div
            .pipe(Style.part(meter, [bar, Style.set(progress, h.props.percent)]))
            .attr("data-bar", ""),
          PopoverContent(h, popover)?.children(
            PopoverArrow(h, popover),
            PopoverTitle(h, popover).children("Share the draft"),
          ),
        ),
    }),
});
