import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Drawer } from "@kutur-kit/effect-ui-stylex-theme/drawer";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // The button over the line that says what the drawer set.
  demo: { display: "grid", justifyItems: "center", gap: space.md },
  text: { margin: 0 },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: space.sm,
    marginBlockStart: space.md,
  },
});

const Primary = Button.restyle(Button.primary);

const Edge = Schema.Literals(["down", "right"]);

type Edge = typeof Edge.Type;

const sheets = {
  down: {
    trigger: "Filters",
    title: "Filters",
    description: "Pick what the list shows.",
    content: "Open drafts only, newest first.",
  },
  right: {
    trigger: "Outline",
    title: "Outline",
    description: "The headings of this draft.",
    content: "Spring notes, Second stanza, The ending.",
  },
} satisfies Record<Edge, Readonly<Record<"trigger" | "title" | "description" | "content", string>>>;

const DrawerDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { edge: Edge },
  RequestedClose: { edge: Edge },
  PressedApply: { edge: Edge },
});

type DrawerDemoMessage = typeof DrawerDemoMessage.Type;

// A button and the sheet it opens at the edge a swipe in `edge`'s direction sends it back to.
const sheet = (h: Html.H<DrawerDemoMessage>, edge: Edge, open: boolean) =>
  Drawer(h, {
    key: edge,
    props: { open, swipeDirection: edge },
    onEmit: {
      RequestedOpen: () => DrawerDemoMessage.RequestedOpen({ edge }),
      RequestedClose: () => DrawerDemoMessage.RequestedClose({ edge }),
      Settled: () => undefined,
      Snapped: () => undefined,
    },
    view: (drawer) =>
      h.div.children(
        drawer.trigger(h.button).children(sheets[edge].trigger),
        drawer
          .portal(h.dialog)
          ?.children(
            drawer.backdrop(h.div),
            drawer
              .viewport(h.div)
              .children(
                drawer
                  .popup(h.div)
                  .children(
                    drawer.title(h.h2).children(sheets[edge].title),
                    drawer.description(h.p).children(sheets[edge].description),
                    drawer.close(Drawer.closeButton(h)).attr("aria-label", "Close"),
                    drawer
                      .content(h.div)
                      .children(h.p.class(sx(styles.text)).children(sheets[edge].content)),
                    h.div
                      .class(sx(styles.actions))
                      .children(
                        drawer.close(h.button).children("Cancel"),
                        Primary(h, { onPress: DrawerDemoMessage.PressedApply({ edge }) }).children(
                          "Apply",
                        ),
                      ),
                  ),
              ),
          ),
      ),
  });

const DrawerDemo = Html.component({
  name: "DrawerDemo",
  model: Schema.Struct({ down: Schema.Boolean, right: Schema.Boolean, applied: Schema.Int }),
  message: DrawerDemoMessage,
}).make({
  init: () => ({ down: false, right: false, applied: 0 }),
  update: {
    RequestedOpen: ($, { edge }) => $.evolve({ [edge]: true }),
    RequestedClose: ($, { edge }) => $.evolve({ [edge]: false }),
    PressedApply: ($, { edge }) => $.evolve({ [edge]: false, applied: (applied) => applied + 1 }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div
          .class(sx(styles.demo))
          .children(
            sheet(h, "down", model.down),
            h.output
              .attr("hidden", model.applied === 0 ? "" : undefined)
              .children(`Applied ${model.applied}`),
          ),
      ),
      example(
        h,
        {
          heading: "From the side",
          caption:
            "The swipe direction names the edge: this drawer stands down the right side, and a swipe to the right sends it back.",
          code: 'Drawer(h, { props: { open, swipeDirection: "right" }, onEmit, view })',
        },
        canvas(h, "side").children(sheet(h, "right", model.right)),
      ),
    ),
});

export const demo: Demo = {
  group: "Overlays",
  summary: "A sheet that slides in from an edge of the screen and follows a swipe back out.",
  page: (h) => DrawerDemo(h, {}),
};
