// @effect/ui-kit's Tabs, styled by the theme, with `restyle`.
import { Tabs as UiTabs } from "@effect/ui-kit/Tabs";
import { TabsStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { tabsIndicator } from "./internal/markers.stylex.ts";
import { themed } from "./internal/themed.ts";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  motion,
  radius,
  size,
  space,
} from "./tokens.stylex.ts";

const styles = stylex.create({
  // A vertical list stands beside its panels.
  verticalRoot: { display: "flex", gap: space.lg },
  list: {
    display: "flex",
    gap: space.lg,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
  },
  verticalList: {
    flexDirection: "column",
    gap: 0,
    borderBlockEndWidth: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: "solid",
    borderInlineEndColor: color.border,
  },
  // The bottom edge overlaps the list's, so the active tab's line replaces it. A tab has no inline
  // padding, so its line spans its label and the first label lines up with the panel's text; it is
  // at least size.target wide, so a short label keeps its target under a finger. Every tab keeps a
  // transparent line and one weight, so selecting one moves nothing. The focus ring follows the
  // corners away from the line, which stay square under it. Positioned for base.hitArea, which
  // gives back the corners that radius takes from the pointer. A tab may be an <a>, which centres
  // nothing and underlines its label unless told.
  tab: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minInlineSize: size.target,
    minBlockSize: size.control,
    marginBlockEnd: -1,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 2,
    borderStyle: "solid",
    borderColor: "transparent",
    borderStartStartRadius: radius.control,
    borderStartEndRadius: radius.control,
    backgroundColor: "transparent",
    color: {
      default: color.muted,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
    fontFamily: "inherit",
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.md,
    textDecorationLine: "none",
    cursor: "pointer",
    transitionProperty: "color",
  },
  verticalTab: {
    justifyContent: "flex-start",
    marginBlockEnd: 0,
    marginInlineEnd: -1,
    borderBlockEndWidth: 0,
    borderInlineEndWidth: 2,
    borderStartEndRadius: 0,
    borderEndStartRadius: radius.control,
    paddingInlineEnd: space.md,
  },
  // The active tab draws its own line, so the tabs are marked in server HTML and in a view that
  // draws no indicator. @effect/ui-kit keeps the indicator `hidden` until it has measured the
  // active tab in the browser. From then on the indicator is the line, and slides, so the tab
  // gives its own up. Forced colors replace the two text colors with one, which leaves the line
  // as the tab's only mark of its state, so there the tab keeps it under the indicator.
  activeTab: {
    borderColor: {
      default: color.accent,
      "@media (forced-colors: none)": {
        default: null,
        [stylex.when.anySibling(":not([hidden])", tabsIndicator)]: "transparent",
      },
    },
    color: color.text,
  },
  // Fades in over the room the panel before it left.
  panel: {
    paddingBlock: space.md,
    color: color.text,
    transitionDuration: motion.fast,
    transitionProperty: "opacity",
    transitionTimingFunction: motion.easing,
  },
  verticalPanel: { flexGrow: 1, minInlineSize: 0, paddingBlock: 0 },
  entering: { opacity: 0 },
  // @effect/ui-kit keeps the panel that stopped being active for a frame or more, until its
  // transitions end. It has none, and without this the two panels would show one under the other
  // for that frame.
  leaving: { display: "none" },
  // A line over the list's own edge, where the active tab's line is, placed by the custom
  // properties @effect/ui-kit measures against the list's padding box, which that edge lies just
  // outside. It slides between tabs, and snaps under reduced motion through base.movement. It lies
  // over the tabs' lower edge, so it lets the pointer through to them.
  indicator: {
    position: "absolute",
    pointerEvents: "none",
    backgroundColor: color.accent,
    transitionProperty: "left, top, width, height",
  },
  // Each orientation sets the insets of its own. A vertical one that reset the horizontal one's
  // `left` would also reset its own end edge, which is the left one in a right-to-left list.
  horizontalIndicator: {
    insetBlockEnd: -1,
    left: "var(--active-tab-left)",
    inlineSize: "var(--active-tab-width)",
    blockSize: 2,
  },
  verticalIndicator: {
    insetInlineEnd: -1,
    top: "var(--active-tab-top)",
    inlineSize: 2,
    blockSize: "var(--active-tab-height)",
  },
});

// Muted tabs on a line, the active one underlined with the accent.
const look = {
  root: (state) => state.orientation === "vertical" && styles.verticalRoot,
  list: (state) => [styles.list, state.orientation === "vertical" && styles.verticalList],
  tab: (state) => [
    styles.tab,
    base.hoverEase,
    base.focusRing,
    base.hitArea,
    state.orientation === "vertical" && styles.verticalTab,
    state.active && styles.activeTab,
    state.disabled && base.disabledButton,
  ],
  panel: (state) => [
    styles.panel,
    base.focusRing,
    state.orientation === "vertical" && styles.verticalPanel,
    state.transitionStatus === "starting" && styles.entering,
    state.transitionStatus === "ending" && styles.leaving,
  ],
  indicator: (state) => [
    tabsIndicator,
    styles.indicator,
    base.movement,
    state.orientation === "vertical" ? styles.verticalIndicator : styles.horizontalIndicator,
  ],
} satisfies TabsStyle.Styles;

// `Tabs`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiTabs<Msg, RV, RF>>[0],
  options: Parameters<typeof UiTabs<Msg, RV, RF>>[1],
) => ReturnType<typeof UiTabs<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<TabsStyle.Styles>>(
  ...layers: TabsStyle.Layers<List, [typeof look]>
): Call => TabsStyle.styled(UiTabs, look, ...layers);

/**
 * @effect/ui-kit's `Tabs`, styled by the theme: call it in a view as you would `Tabs`, and keep
 * `Tabs` from `@effect/ui-kit` for what names the component. The active tab is underlined. Draw
 * `tabs.indicator(h.span)` inside the list for a line that slides from tab to tab instead. A
 * vertical list stands beside its panels.
 */
export const Tabs = themed(restyle, {});
