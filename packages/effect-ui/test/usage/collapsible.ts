// Collapsible: one row that opens and closes the panel under it. The panel is `undefined` once
// it has closed.

import type { Html } from "effect/ui/html";

import {
  Collapsible,
  CollapsibleIcon,
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from "@kutur-kit/effect-ui/collapsible";

export const Details = <Msg>(h: Html.H<Msg>, open: boolean, toggled: (open: boolean) => Msg) =>
  Collapsible(h, {
    props: { open },
    onEmit: { Toggled: (event) => toggled(event.open), Settled: () => undefined },
    view: (collapsible) =>
      CollapsibleRoot(h, collapsible).children(
        CollapsibleTrigger(h, collapsible).children(
          "Build details",
          CollapsibleIcon(h, collapsible),
        ),
        CollapsiblePanel(h, collapsible)?.children(
          h.p.children("Built in 41 seconds from the main branch."),
        ),
      ),
  });
