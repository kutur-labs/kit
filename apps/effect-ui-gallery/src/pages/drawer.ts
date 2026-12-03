// The Drawer page: a sheet across the bottom with a grip, one down the end side with a corner
// button, and one from the top.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Drawer,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerSheet,
  DrawerTitle,
  type DrawerSwipeDirection,
} from "@kutur-kit/effect-ui-stylex/drawer";
import { list, text } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

const Edge = Schema.Literals(["down", "right", "up"]);

type Edge = typeof Edge.Type;

const s = stylex.create({
  // A sheet across a wide screen keeps its content to a reading width, centred.
  narrow: { justifySelf: "center", inlineSize: "100%", maxInlineSize: "32rem" },
  options: { display: "grid", gap: space.x2, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  outline: { display: "grid", gap: space.x1, margin: 0, padding: 0, listStyle: "none" },
});

const headings = ["Spring notes", "The first stanza", "Second stanza", "A turn", "The ending"];

const DrawerPageMessage = UiSchema.TaggedEnum({
  Opened: { edge: Edge },
  Closed: {},
  Picked: { amount: Schema.Int },
});

type Message = typeof DrawerPageMessage.Type;

const events = (edge: Edge) => ({
  RequestedOpen: (): Message => DrawerPageMessage.Opened({ edge }),
  RequestedClose: (): Message => DrawerPageMessage.Closed(),
  Settled: () => undefined,
  Snapped: () => undefined,
});

/** Drawer's page. */
export const DrawerPage = Html.component({
  name: "DrawerPage",
  model: Schema.Struct({ open: Schema.NullOr(Edge), amount: Schema.Int }),
  message: DrawerPageMessage,
}).make({
  init: () => ({ open: null, amount: 5 }),

  update: {
    Opened: ($, { edge }) => $.evolve({ open: edge }),
    Closed: ($) => $.evolve({ open: null }),
    Picked: ($, { amount }) => $.evolve({ open: null, amount }),
  },

  view: (h, model) => {
    const sheet = (edge: Edge, label: string, swipeDirection: DrawerSwipeDirection) =>
      Drawer(h, {
        key: edge,
        props: { open: model.open === edge, swipeDirection },
        onEmit: events(edge),
        view: (drawer) =>
          h.div.children(
            drawer.trigger(Button(h, { active: drawer.open })).children(label),
            DrawerSheet(h, drawer)?.children(
              edge === "right"
                ? [
                    DrawerHeader(h, drawer).children(
                      DrawerTitle(h, drawer).children("Outline"),
                      DrawerDescription(h, drawer).children("The headings of this draft."),
                    ),
                    h.ol
                      .attrs(stylex.attrs(s.outline))
                      .children(
                        headings.map((heading) =>
                          h.li.key(heading).attrs(stylex.attrs(list.item)).children(heading),
                        ),
                      ),
                  ]
                : [
                    h.div
                      .attrs(stylex.attrs(s.narrow))
                      .children(
                        DrawerHeader(h, drawer).children(
                          DrawerTitle(h, drawer).children("Tip the author"),
                          DrawerDescription(h, drawer).children(
                            "Every coffee goes to the writer of this draft.",
                          ),
                        ),
                      ),
                    h.div.attrs(stylex.attrs(s.narrow, s.options)).children(
                      [3, 5, 10].map((amount) =>
                        Button(h, {
                          size: "lg",
                          active: model.amount === amount,
                          onPress: DrawerPageMessage.Picked({ amount }),
                        })
                          .key(String(amount))
                          .children(`€${amount}`),
                      ),
                    ),
                    h.div
                      .attrs(stylex.attrs(s.narrow))
                      .children(
                        DrawerFooter(h).children(
                          drawer.close(Button(h)).children("Not now"),
                          drawer.close(Button(h, { variant: "solid" })).children("Send"),
                        ),
                      ),
                  ],
            ),
          ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/drawer",
        title: "Drawer",
        lead: "A modal sheet at an edge of the screen that slides in from it and follows a swipe back out. The swipe direction names the edge. DrawerSheet draws the whole of it around your content.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "From the bottom",
          caption:
            "The default sheet: as wide as the screen, square where it meets the edge, with a grip that tells a finger it can be swiped down.",
          code: "DrawerSheet(h, drawer)?.children(DrawerHeader(h, drawer).children(…), …)",
        },
        row(h).children(
          sheet("down", "Tip the author", "down"),
          h.output.attrs(stylex.attrs(text.muted)).children(`Last tip: €${model.amount}`),
        ),
      ),

      section(
        h,
        {
          id: "side",
          heading: "From the side",
          caption:
            'With swipeDirection "right" the drawer stands down the right side, 24rem at most, with a close button in its corner.',
          code: 'Drawer(h, { props: { open, swipeDirection: "right" }, onEmit, view })',
        },
        sheet("right", "Outline", "right"),
      ),

      section(
        h,
        {
          id: "top",
          heading: "From the top",
          caption: "The grip moves to the free edge.",
          code: 'Drawer(h, { props: { open, swipeDirection: "up" }, onEmit, view })',
        },
        sheet("up", "Tip from the top", "up"),
      ),
    );
  },
});
