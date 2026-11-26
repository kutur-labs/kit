// The README's ScrollArea, as an app writes it: compiles only while `ScrollAreaStyle.styled`
// keeps `ScrollArea`'s call shape and each part's own, the scrollbar's two builders included.
import { ScrollArea } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  root: { height: 240 },
  viewport: { height: "100%" },
  fadeTop: {
    maskImage: "linear-gradient(transparent, black min(40px, var(--scroll-area-overflow-y-start)))",
  },
  bar: { padding: 2, opacity: 0, transitionProperty: "opacity" },
  tall: { width: 12 },
  wide: { height: 12 },
  shown: { opacity: 1 },
  thumb: { backgroundColor: "gray", borderRadius: 4 },
  // The thumb's thickness is the app's; its length is @effect/ui-kit's.
  thin: { width: "100%" },
  flat: { height: "100%" },
  corner: { backgroundColor: "gainsboro" },
});

const Scroller = ScrollAreaStyle.styled(ScrollArea, {
  root: styles.root,
  viewport: (state) => [styles.viewport, state.overflowYStart && styles.fadeTop],
  scrollbar: (state) => [
    styles.bar,
    state.orientation === "vertical" ? styles.tall : styles.wide,
    (state.hovering || state.scrolling) && styles.shown,
  ],
  thumb: (state) => [styles.thumb, state.orientation === "vertical" ? styles.thin : styles.flat],
  corner: styles.corner,
});

export const Panel = Html.component({
  name: "Panel",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Scroller(h, {
      view: (scrollArea) =>
        scrollArea.root(h.div).children(
          scrollArea.viewport(h.div).children(scrollArea.content(h.div).children(h.p("Long text"))),
          // The orientation and keepMounted stay optional, the scrollbar and the corner stay
          // optional, a result still chains, and the plain values of the parts object stay.
          scrollArea.scrollbar({ element: h.div, thumb: h.div, keepMounted: true })?.class("bar"),
          scrollArea.scrollbar({ element: h.div, thumb: h.div, orientation: "horizontal" }),
          scrollArea.corner(h.div)?.children(scrollArea.cornerHidden ? "" : "Corner"),
        ),
    }),
});
