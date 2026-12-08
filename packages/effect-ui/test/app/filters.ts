// A page with two Drawers that `DrawerSheet` draws, one across the bottom and one down the end
// side, in a `DrawerProvider` that steps the page back. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Drawer,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerSheet,
  DrawerTitle,
} from "@kutur-kit/effect-ui/drawer";
import {
  DrawerProvider,
  DrawerProviderIndent,
  DrawerProviderIndentBackground,
} from "@kutur-kit/effect-ui/drawer-provider";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./filters.css.ts";

const Edge = Schema.Literals(["down", "right"]);

type Edge = typeof Edge.Type;

const sheets = {
  down: { trigger: "Filters", title: "Filters", description: "Pick what the list shows." },
  right: { trigger: "Outline", title: "Outline", description: "The headings of this draft." },
} as const;

const Message = UiSchema.TaggedEnum({
  Opened: { edge: Edge },
  Closed: { edge: Edge },
  Applied: { edge: Edge },
});

export const Filters = Html.component({
  name: "Filters",
  props: Schema.Struct({ open: Schema.NullOr(Edge) }),
  model: Schema.Struct({ open: Schema.NullOr(Edge), applied: Schema.Int }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, applied: 0 }),

  update: {
    Opened: ($, { edge }) => $.evolve({ open: edge }),
    Closed: ($, { edge }) => $.evolve({ open: $.model.open === edge ? null : $.model.open }),
    Applied: ($) => $.evolve({ open: null, applied: (applied) => applied + 1 }),
  },

  view: (h, model) =>
    DrawerProvider(h, {
      props: {},
      view: (provider) =>
        h.div.children(
          DrawerProviderIndentBackground(h, provider),
          DrawerProviderIndent(h, provider).children(
            Style.on(h, "main", s.page).children(
              (["down", "right"] as const).map((edge) =>
                Drawer(h, {
                  key: edge,
                  props: { open: model.open === edge, swipeDirection: edge },
                  onEmit: {
                    RequestedOpen: () => Message.Opened({ edge }),
                    RequestedClose: () => Message.Closed({ edge }),
                    Settled: () => undefined,
                    Snapped: () => undefined,
                  },
                  view: (drawer) =>
                    h.div.children(
                      drawer
                        .trigger(Button(h, { active: drawer.open }))
                        .children(sheets[edge].trigger),
                      DrawerSheet(h, drawer)?.children(
                        DrawerHeader(h, drawer).children(
                          DrawerTitle(h, drawer).children(sheets[edge].title),
                          DrawerDescription(h, drawer).children(sheets[edge].description),
                        ),
                        Style.on(h, "p", s.text).children("Open drafts only, newest first."),
                        DrawerFooter(h).children(
                          drawer.close(Button(h)).children("Cancel"),
                          Button(h, {
                            variant: "solid",
                            onPress: Message.Applied({ edge }),
                          }).children("Apply"),
                        ),
                      ),
                    ),
                }),
              ),
              h.output.children(`Applied ${model.applied}`),
            ),
          ),
        ),
    }),
});
