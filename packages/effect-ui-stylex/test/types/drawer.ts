// A Drawer in a DrawerProvider, as an app writes them: compiles only while `DrawerStyle.styled`
// keeps `Drawer`'s call shape and each part's own, and `DrawerStyle.styledProvider` keeps
// `DrawerProvider`'s.
import { UiSchema } from "@effect/ui";
import { Drawer, DrawerProvider, DrawerSnapPoint } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { DrawerStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    transformOrigin: "top",
    scale: "calc(1 - 0.05 * (1 - var(--drawer-swipe-progress)))",
  },
  rest: { scale: "1" },
  backdrop: {
    backgroundColor: "rgb(0 0 0 / 0.4)",
    opacity: "calc(1 - var(--drawer-swipe-progress))",
  },
  viewport: { display: "grid", alignItems: "end" },
  sheet: {
    translate: "0 calc(var(--drawer-snap-point-offset) + var(--drawer-swipe-movement-y))",
    transitionProperty: "translate",
    transitionDuration: "calc(var(--drawer-swipe-strength) * 400ms)",
  },
  away: { translate: "0 100%" },
  square: { borderRadius: 0 },
  edge: { position: "fixed", insetInline: 0, bottom: 0, blockSize: 24 },
  dimmed: { opacity: 0.5 },
});

const look = {
  backdrop: styles.backdrop,
  viewport: styles.viewport,
  popup: (state) => [
    styles.sheet,
    state.transitionStatus !== null && styles.away,
    state.expanded && styles.square,
  ],
  swipeArea: styles.edge,
  snapTrigger: (state) => state.disabled && styles.dimmed,
  indent: (state) => [styles.page, !state.active && styles.rest],
} satisfies DrawerStyle.Styles;

const Sheet = DrawerStyle.styled(Drawer, look);

// The provider takes the same styles object and reads its `indent` and `indentBackground`.
const Shell = DrawerStyle.styledProvider(DrawerProvider, look);

// Several cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const PageMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Snapped: { snapPoint: DrawerSnapPoint },
});

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ open: Schema.Boolean, snapPoint: DrawerSnapPoint }),
  message: PageMessage,
}).make({
  init: () => ({ open: false, snapPoint: 0.5 }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Snapped: ($, { snapPoint }) => $.evolve({ snapPoint }),
  },
  view: (h, model) =>
    Shell(h, {
      props: {},
      view: (drawerProvider) =>
        h.div(
          drawerProvider.indentBackground(h.div),
          // A part's result still chains.
          drawerProvider
            .indent(h.div)
            .class("page")
            .children(
              Sheet(h, {
                props: { open: model.open, snapPoints: [0.5, 1], snapPoint: model.snapPoint },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedOpen(),
                  RequestedClose: () => PageMessage.RequestedClose(),
                  Settled: () => undefined,
                  Snapped: ({ snapPoint }) => PageMessage.Snapped({ snapPoint }),
                },
                view: (drawer) =>
                  h.div(
                    drawer.trigger(h.button).children("Filters"),
                    // The swipe area's options pass through.
                    drawer.swipeArea({ element: h.div, swipeDirection: "up", disabled: false }),
                    // The optional parts stay optional, and the parts this package passes through
                    // stay.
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
                                drawer.snapTrigger(h.button).attr("aria-label", "Resize"),
                                drawer.snapStatus(h.div).children("Half height"),
                                drawer.title(h.h2).children("Filters"),
                                drawer.description(h.p).children("Pick the filters to apply."),
                                drawer.content(h.div).children("…"),
                                drawer.close(drawer.initialFocus(h.button)).children("Done"),
                                drawer.swipeDirection,
                              ),
                          ),
                      ),
                  ),
              }),
            ),
        ),
    }),
});

// `Drawer` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Drawer, {
  model: Drawer.init({ open: true }).model,
  props: { open: true },
});
