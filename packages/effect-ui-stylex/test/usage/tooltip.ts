// Tooltip: a short label for a control, here one that holds an icon alone. A `TooltipProvider`
// around several lets the next one show at once.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Plus } from "@kutur-kit/effect-ui-stylex/icons";
import { Tooltip, TooltipContent, TooltipProvider } from "@kutur-kit/effect-ui-stylex/tooltip";

export const Add = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; added: Msg }>,
) =>
  TooltipProvider(h, {
    props: {},
    view: () =>
      Tooltip(h, {
        props: { open, sideOffset: 6 },
        onEmit: { RequestedOpen: () => on.opened, RequestedClose: () => on.closed },
        view: (tooltip) =>
          h.span.children(
            tooltip
              .trigger(Button(h, { variant: "ghost", icon: "only", onPress: on.added }))
              .attr("aria-label", "Add a page")
              .children(Plus(h)),
            TooltipContent(h, tooltip).children("Add a page"),
          ),
      }),
  });
