// A page with two Drawers that `DrawerSheet` draws, one across the bottom and one down the end
// side, in a `DrawerProvider` that steps the page back. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Drawer,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerSheet,
  DrawerTitle,
} from "@kutur-kit/effect-ui-stylex/drawer";
import {
  DrawerProvider,
  DrawerProviderIndent,
  DrawerProviderIndentBackground,
} from "@kutur-kit/effect-ui-stylex/drawer-provider";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Edge = Schema.Literals(["down", "right"]);

type Edge = typeof Edge.Type;

const sheets = {
  down: { trigger: "Filters", title: "Filters", description: "Pick what the list shows." },
  right: { trigger: "Outline", title: "Outline", description: "The headings of this draft." },
} as const;

const s = stylex.create({
  page: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x2,
    minBlockSize: "20rem",
    paddingBlock: "4rem",
    paddingInline: space.x6,
  },
  text: { margin: 0 },
});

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
            h.main.attrs(stylex.attrs(s.page)).children(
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
                        h.p.attrs(stylex.attrs(s.text)).children("Open drafts only, newest first."),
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
