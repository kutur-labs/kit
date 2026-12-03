// DrawerProvider: the page behind the drawers below it, drawn. While a drawer shows, the page
// steps back from it, with a modal surface's corners, over a dim; a swipe brings it forward as
// the drawer goes.

import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Drawer from "effect/ui/kit/Drawer";

import * as stylex from "@stylexjs/stylex";

import { color, radius, time } from "./tokens.stylex.ts";

// The component itself is effect/ui/kit's: put it around the page, and the drawers below it.
export { DrawerProvider } from "effect/ui/kit/Drawer";

/** What `DrawerProvider`'s view gets: its parts, and whether a drawer below it shows. */
export type DrawerProviderParts = Component.Headless.Parts<typeof Drawer.DrawerProvider>;

// A drawer's time in, which the page keeps as it steps back.
const entering = `calc(2 * ${time.slow})`;

const still = "@media (prefers-reduced-motion: reduce)";

// How far the page behind an open drawer shrinks, less as a swipe moves the drawer away.
const indented = "calc(1 - 0.04 * (1 - var(--drawer-swipe-progress, 0)))";

const s = stylex.create({
  // The page around an open drawer. Positioned and filled, so the provider's background shows
  // only around it once it has stepped back.
  indent: {
    position: "relative",
    backgroundColor: color.bg,
    transformOrigin: "top center",
    transitionDuration: { default: entering, [still]: "0s" },
    transitionProperty: "scale, border-radius",
    transitionTimingFunction: time.out,
  },
  // It steps back from the drawer, with a modal surface's corners. Not under reduced motion.
  indented: {
    borderRadius: { default: radius.modal, [still]: 0 },
    scale: { default: indented, [still]: "none" },
  },
  // Behind the page: the dim that shows around it once it has stepped back.
  indentBackground: {
    position: "fixed",
    inset: 0,
    backgroundColor: color.scrim,
    opacity: 0,
    pointerEvents: "none",
    transitionDuration: entering,
    transitionProperty: "opacity",
    transitionTimingFunction: time.out,
  },
  shown: { opacity: 1 },
});

/** The page around the drawers below a `DrawerProvider`, which steps back while one shows. */
export const DrawerProviderIndent = <Msg>(
  h: Html.H<Msg>,
  provider: Pick<DrawerProviderParts, "indent" | "active">,
  options: Styled<Not<"scale" | "borderRadius">> = {},
) =>
  provider.indent(
    h.div.attrs(stylex.attrs(s.indent, provider.active && s.indented, options.style)),
  );

/** The dim behind the page that shows around it once it has stepped back. */
export const DrawerProviderIndentBackground = <Msg>(
  h: Html.H<Msg>,
  provider: Pick<DrawerProviderParts, "indentBackground" | "active">,
) =>
  provider.indentBackground(
    h.div.attrs(stylex.attrs(s.indentBackground, provider.active && s.shown)),
  );
