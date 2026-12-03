// Drawer: a sheet at an edge of the screen, which follows a swipe back out. `DrawerSheet` draws
// the whole of it around its content, and `swipeDirection` names the edge.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Drawer,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerSheet,
  DrawerTitle,
} from "@kutur-kit/effect-ui-stylex/drawer";

export const Filters = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; applied: Msg }>,
) =>
  Drawer(h, {
    props: { open, swipeDirection: "down" },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
      Snapped: () => undefined,
    },
    view: (drawer) =>
      h.div.children(
        drawer.trigger(Button(h, { active: drawer.open })).children("Filters"),
        DrawerSheet(h, drawer)?.children(
          DrawerHeader(h, drawer).children(
            DrawerTitle(h, drawer).children("Filters"),
            DrawerDescription(h, drawer).children("Open drafts only, newest first."),
          ),
          DrawerFooter(h).children(
            drawer.close(Button(h)).children("Cancel"),
            Button(h, { variant: "solid", onPress: on.applied }).children("Apply"),
          ),
        ),
      ),
  });
