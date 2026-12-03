// Switch: a setting that is on or off the moment it is pressed, with its label beside it.

import type { Html } from "effect/ui/html";

import { choice } from "@kutur-kit/effect-ui-stylex/looks";
import { Switch, SwitchRoot } from "@kutur-kit/effect-ui-stylex/switch";
import * as stylex from "@stylexjs/stylex";

export const Notifications = <Msg>(h: Html.H<Msg>, on: boolean, toggled: (on: boolean) => Msg) =>
  Switch(h, {
    props: { checked: on },
    onToggle: (event) => toggled(event.checked),
    view: (parts) =>
      h.div
        .attrs(stylex.attrs(choice.row))
        .children(
          SwitchRoot(h, parts).attr("id", "notify"),
          h.label.attrs({ for: "notify", ...stylex.attrs(choice.label) }).children("Notifications"),
        ),
  });
