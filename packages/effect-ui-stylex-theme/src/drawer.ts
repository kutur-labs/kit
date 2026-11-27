// @effect/ui-kit's Drawer and DrawerProvider, styled by the theme, with `restyle` and
// `closeButton`.
import { Drawer as UiDrawer, DrawerProvider as UiDrawerProvider } from "@effect/ui-kit/Drawer";
import { DrawerStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { closeButton, look as dialog, styles as dialogStyles } from "./internal/dialog-look.ts";
import { themed } from "./internal/themed.ts";
import { color, motion, radius, size, space } from "./tokens.stylex.ts";

// A drawer crosses more of the screen than a dialog's popup grows by, so it takes twice
// motion.slow to enter and motion.slow to leave.
const entering = `calc(2 * ${motion.slow})`;

// @effect/ui-kit writes how fast a swipe was on the popup as `--drawer-swipe-strength`, from 0.1
// to 1, which shortens the popup's way back to where it rests. Its exit keeps motion.slow after
// any swipe: the backdrop, which has no such property, fades over the same time, and
// @effect/ui-kit removes both when the popup's transition ends.
const settling = `calc(var(--drawer-swipe-strength, 1) * ${entering})`;

// Where the drawer rests: at the snap point @effect/ui-kit gives it, moved by the swipe that
// holds it.
const restingY =
  "0 calc(var(--drawer-snap-point-offset, 0px) + var(--drawer-swipe-movement-y, 0px))";

const restingX = "var(--drawer-swipe-movement-x, 0px) 0";

// Under reduced motion a drawer fades in and out where it rests, and still follows a swipe.
const still = "@media (prefers-reduced-motion: reduce)";

// How far the page behind an open drawer shrinks, less as a swipe moves the drawer away.
const indented = "calc(1 - 0.04 * (1 - var(--drawer-swipe-progress, 0)))";

const styles = stylex.create({
  // The dialog's backdrop, which a swipe fades by how far it has moved the drawer.
  backdrop: {
    opacity: "calc(1 - var(--drawer-swipe-progress, 0))",
    transitionDuration: entering,
  },
  // Under the finger, the backdrop follows at once.
  swiping: { transitionDuration: "0s" },
  // The popup places itself in it, at the edge its swipe direction names.
  viewport: { display: "grid" },
  // A sheet at an edge of the screen, which slides in from that edge. A sheet taller than the
  // screen scrolls inside it. Positioned, for the corner button.
  popup: {
    position: "relative",
    display: "grid",
    alignContent: "start",
    gap: space.xs,
    padding: space.lg,
    overflowY: "auto",
    overscrollBehavior: "contain",
    transitionDuration: settling,
    transitionProperty: "translate, opacity",
    transitionTimingFunction: motion.easing,
  },
  // The exit's duration, for the popup and the backdrop alike.
  leaving: { transitionDuration: motion.slow },
  // A sheet across the bottom or the top: square where it meets the edge, and clear of what the
  // device draws over that edge. The radius is one value for the four corners, not a longhand per
  // corner, so a layer's `borderRadius` replaces it.
  down: {
    alignSelf: "end",
    maxBlockSize: "calc(100dvh - 2rem)",
    paddingBlockEnd: `calc(${space.lg} + env(safe-area-inset-bottom, 0px))`,
    borderRadius: `${radius.panel} ${radius.panel} 0 0`,
    translate: restingY,
  },
  up: {
    alignSelf: "start",
    maxBlockSize: "calc(100dvh - 2rem)",
    paddingBlockStart: `calc(${space.lg} + env(safe-area-inset-top, 0px))`,
    borderRadius: `0 0 ${radius.panel} ${radius.panel}`,
    translate: restingY,
  },
  // A drawer down the left or the right side. Physical sides, as the swipe's direction is.
  toLeft: {
    justifySelf: "left",
    inlineSize: "min(20rem, 100vw - 3rem)",
    borderRadius: `0 ${radius.panel} ${radius.panel} 0`,
    translate: restingX,
  },
  toRight: {
    justifySelf: "right",
    inlineSize: "min(20rem, 100vw - 3rem)",
    borderRadius: `${radius.panel} 0 0 ${radius.panel}`,
    translate: restingX,
  },
  // A swipe area: a strip along the edge the drawer comes from, over the page and as thick as a
  // pointer target. @effect/ui-kit lets presses through it while it takes no swipe.
  area: { position: "fixed" },
  // The page around an open drawer. Positioned, so it draws over the provider's background, and
  // filled, so that background shows only around it.
  indent: {
    position: "relative",
    backgroundColor: color.surface,
    transformOrigin: "top center",
    transitionDuration: { default: `calc(2 * ${motion.slow})`, [still]: "0s" },
    transitionProperty: "scale, border-radius",
    transitionTimingFunction: motion.easing,
  },
  // It steps back from the drawer, with a panel's corners. Not under reduced motion.
  indented: {
    borderRadius: { default: radius.panel, [still]: 0 },
    scale: { default: indented, [still]: "none" },
  },
  // Behind the page, the dim that shows around it once it has stepped back.
  indentBackground: {
    position: "fixed",
    inset: 0,
    backgroundColor: color.overlay,
    opacity: 0,
    pointerEvents: "none",
    transitionDuration: `calc(2 * ${motion.slow})`,
    transitionProperty: "opacity",
    transitionTimingFunction: motion.easing,
  },
  shown: { opacity: 1 },
});

// The popup's first frame and its exit, off the edge its swipe direction names. Under reduced
// motion it stays where it rests and fades.
const away = stylex.create({
  down: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "0 100%", [still]: restingY },
  },
  up: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "0 -100%", [still]: restingY },
  },
  left: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "-100% 0", [still]: restingX },
  },
  right: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "100% 0", [still]: restingX },
  },
});

// The popup at each edge.
const edges = { down: styles.down, up: styles.up, left: styles.toLeft, right: styles.toRight };

// A swipe area at the edge its swipe moves away from.
const areas = stylex.create({
  up: { insetInline: 0, bottom: 0, blockSize: size.target },
  down: { insetInline: 0, top: 0, blockSize: size.target },
  left: { insetBlock: 0, right: 0, inlineSize: size.target },
  right: { insetBlock: 0, left: 0, inlineSize: size.target },
});

// The Dialog look with the popup as a sheet at an edge of the screen: it slides in from that edge
// and follows a swipe, and the backdrop fades as the swipe moves it away. The backdrop keeps the
// popup's timing, as a dialog's does.
const look = {
  ...dialog,
  backdrop: (state) => [
    base.transition,
    dialogStyles.backdrop,
    styles.backdrop,
    state.transitionStatus !== null && [base.closed, dialogStyles.unscaled, styles.leaving],
    state.swiping && styles.swiping,
  ],
  viewport: styles.viewport,
  popup: (state) => [
    base.panel,
    styles.popup,
    edges[state.swipeDirection],
    state.transitionStatus !== null && away[state.swipeDirection],
    state.transitionStatus === "ending" && styles.leaving,
  ],
  snapTrigger: (state) => [base.button, base.focusRing, state.disabled && base.disabledButton],
  swipeArea: (state) => [styles.area, areas[state.swipeDirection]],
  indent: (state) => [styles.indent, state.active && styles.indented],
  indentBackground: (state) => [styles.indentBackground, state.active && styles.shown],
} satisfies DrawerStyle.Styles;

// `Drawer`'s and `DrawerProvider`'s call signatures, as @effect/ui-kit types a function that
// wraps a component. Named, so that this package's declarations follow the installed
// @effect/ui-kit and do not spell out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiDrawer<Msg, RV, RF>>[0],
  options: Parameters<typeof UiDrawer<Msg, RV, RF>>[1],
) => ReturnType<typeof UiDrawer<Msg, RV, RF>>;

type ProviderCall = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiDrawerProvider<Msg, RV, RF>>[0],
  options: Parameters<typeof UiDrawerProvider<Msg, RV, RF>>[1],
) => ReturnType<typeof UiDrawerProvider<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<DrawerStyle.Styles>>(
  ...layers: DrawerStyle.Layers<List, [typeof look]>
): Call => DrawerStyle.styled(UiDrawer, look, ...layers);

const restyleProvider = <const List extends ReadonlyArray<DrawerStyle.Styles>>(
  ...layers: DrawerStyle.Layers<List, [typeof look]>
): ProviderCall => DrawerStyle.styledProvider(UiDrawerProvider, look, ...layers);

/**
 * @effect/ui-kit's `Drawer`, styled by the theme: call it in a view as you would `Drawer`, and
 * keep `Drawer` from `@effect/ui-kit` for what names the component. The popup is a sheet at the
 * edge `swipeDirection` names, the bottom unless you pass one: it slides in from that edge,
 * follows a swipe, and the backdrop fades with it. The other parts look as a themed `Dialog`'s.
 */
export const Drawer = themed(restyle, {
  /**
   * A quiet button with an X, in the popup's top corner at its end, as `Dialog.closeButton`:
   * `drawer.close(Drawer.closeButton(h)).attr("aria-label", "Close")`. It sets the button's
   * class, so a `.class(...)` of yours on it replaces its look.
   */
  closeButton,
});

/**
 * @effect/ui-kit's `DrawerProvider`, styled by the theme: call it as you would `DrawerProvider`,
 * around the page. While a drawer below it is open, the `indent` part, the page, steps back from
 * it, over the dim of `indentBackground`. Its `restyle` takes the styles objects `Drawer.restyle`
 * takes and reads their `indent` and `indentBackground`.
 */
export const DrawerProvider = themed(restyleProvider, {});
