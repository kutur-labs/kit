// Button: the main action of a view, one with an icon in its start cap, and an icon alone.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Cross, Plus } from "@kutur-kit/effect-ui-stylex/icons";

export const Actions = <Msg>(
  h: Html.H<Msg>,
  on: Readonly<{ saved: Msg; added: Msg; dismissed: Msg }>,
) =>
  h.div.children(
    Button(h, { variant: "solid", tone: "accent", onPress: on.saved }).children("Save changes"),
    Button(h, { icon: "start", onPress: on.added }).children(Plus(h), "New project"),
    Button(h, { variant: "ghost", icon: "only", onPress: on.dismissed })
      .attr("aria-label", "Dismiss")
      .children(Cross(h)),
  );
