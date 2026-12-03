// Toolbar: buttons, a separator and a link as one tab stop. The toolbar is told its items, and
// each drawn item names its own.

import type { Html } from "effect/ui/html";

import {
  Toolbar,
  ToolbarButton,
  ToolbarLink,
  ToolbarRoot,
  ToolbarSeparator,
} from "@kutur-kit/effect-ui-stylex/toolbar";

export const Formatting = <Msg>(h: Html.H<Msg>, on: Readonly<{ undone: Msg; redone: Msg }>) =>
  Toolbar(h, {
    props: { items: [{ value: "undo" }, { value: "redo" }, { value: "help" }] },
    view: (toolbar) =>
      ToolbarRoot(h, toolbar, { size: "sm" })
        .attr("aria-label", "Formatting")
        .children(
          ToolbarButton(h, toolbar, "undo", { onPress: on.undone }).children("Undo"),
          ToolbarButton(h, toolbar, "redo", { onPress: on.redone }).children("Redo"),
          ToolbarSeparator(h, toolbar),
          ToolbarLink(h, toolbar, "help").attr("href", "/help").children("Help"),
        ),
  });
