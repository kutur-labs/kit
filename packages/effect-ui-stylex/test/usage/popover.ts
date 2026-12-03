// Popover: a raised panel beside its trigger. Give the trigger an id of its own, and pass
// `sideOffset: 6` for the gap an arrow fits in.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from "@kutur-kit/effect-ui-stylex/popover";

export const Share = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg }>,
) =>
  Popover(h, {
    props: { open, align: "start", sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
    },
    view: (popover) =>
      h.div.children(
        popover
          .trigger({ element: Button(h, { active: popover.open }).id("share") })
          .children("Share…"),
        PopoverContent(h, popover)?.children(
          PopoverArrow(h, popover),
          PopoverTitle(h, popover).children("Share the draft"),
          PopoverDescription(h, popover).children("Anyone with the link can read it."),
          popover.close(Button(h, { size: "sm" })).children("Done"),
        ),
      ),
  });
