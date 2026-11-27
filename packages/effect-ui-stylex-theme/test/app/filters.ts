// A page with the theme's Drawer in its DrawerProvider, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Drawer, DrawerProvider } from "@kutur-kit/effect-ui-stylex-theme/drawer";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  // Clear of the swipe area, a strip a pointer target thick along one edge of the window, which
  // would otherwise cover the trigger.
  page: {
    boxSizing: "border-box",
    minBlockSize: "100dvh",
    padding: "3rem",
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  text: { margin: 0 },
  actions: { display: "flex", justifyContent: "flex-end", marginBlockStart: space.md },
});

const FiltersMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Filters = Html.component({
  name: "Filters",
  props: Schema.Struct({
    swipeDirection: Schema.Literals(["down", "up", "left", "right"]),
    // Draws the button that moves a drawer between snap points. This drawer has none, so the
    // button is disabled.
    resizable: Schema.Boolean,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: FiltersMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    DrawerProvider(h, {
      props: {},
      view: (provider) =>
        h.div(
          provider.indentBackground(h.div),
          provider.indent(h.div).children(
            Drawer(h, {
              props: { open: model.open, swipeDirection: h.props.swipeDirection },
              onEmit: {
                RequestedOpen: () => FiltersMessage.RequestedOpen(),
                RequestedClose: () => FiltersMessage.RequestedClose(),
                Settled: () => undefined,
                Snapped: () => undefined,
              },
              view: (drawer) =>
                h.div.class(sx(styles.page)).children(
                  drawer.trigger(h.button).children("Filters"),
                  // A strip along the drawer's edge of the screen, which a swipe opens it from.
                  drawer.swipeArea({ element: h.div }),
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
                              drawer.title(h.h2).children("Filters"),
                              drawer.description(h.p).children("Pick what the list shows."),
                              drawer.close(Drawer.closeButton(h)).attr("aria-label", "Close"),
                              h.props.resizable && drawer.snapTrigger(h.button).children("Resize"),
                              drawer
                                .content(h.div)
                                .children(h.p.class(sx(styles.text)).children("Open issues only.")),
                              h.div
                                .class(sx(styles.actions))
                                .children(drawer.close(h.button).children("Done")),
                            ),
                        ),
                    ),
                ),
            }),
          ),
        ),
    }),
});
