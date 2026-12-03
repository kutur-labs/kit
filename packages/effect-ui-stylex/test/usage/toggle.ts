// Toggle: a button that stays pressed. `pressed` is the app's state.

import type { Html } from "effect/ui/html";

import { Toggle } from "@kutur-kit/effect-ui-stylex/toggle";

export const Bold = <Msg>(h: Html.H<Msg>, pressed: boolean, toggled: (pressed: boolean) => Msg) =>
  Toggle(h, {
    variant: "ghost",
    props: { pressed },
    onToggle: (event) => toggled(event.pressed),
  }).children("Bold");
