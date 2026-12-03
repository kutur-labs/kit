// Tabs: the elements of effect/ui/kit's Tabs, drawn. Each takes the view's `h` and the parts
// `Tabs` hands its view, applies its own part and returns the builder. Two looks, which the list,
// its tabs and its indicator take alike: `segment`, a ToggleGroup's well with the active tab raised
// in it, as tall as a button, and `line`, quiet labels over a hairline, the active one underlined.

import type { Caps, Size } from "../design/looks.ts";
import type { Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Tabs from "effect/ui/kit/Tabs";

import * as stylex from "@stylexjs/stylex";

import {
  caps,
  control,
  focus,
  pressed,
  segments,
  sizes,
  tones,
  variants,
} from "../design/looks.ts";
import { color, layers, shadow, space, tabsIndicator, time } from "../design/tokens.stylex.ts";

export { Tabs } from "effect/ui/kit/Tabs";

/** What `Tabs`' view gets: its parts, and its state as plain values. */
export type TabsParts = Component.Headless.Parts<typeof Tabs.Tabs>;

/** How a list of tabs is drawn: `segment` (default) or `line`. */
export type TabsVariant = "segment" | "line";

// The line under the line look's tabs: the room between a tab and the hairline, and the bar the
// active tab draws over the hairline.
const below = space.x1;

const bar = "2px";

// How far from an end of a scrolled list its tabs fade out.
const fade = "1.5rem";

// The stops of the list's mask along its scroll: whole at an end it has reached, and fading at an
// end tabs lie past. The mask is a pixel wider than the list at both ends, and repeats over and
// under it, so the list's own hairline, a shadow outside its box, stays.
const atStart = `#000 calc(100% - ${fade}), transparent calc(100% - 1px)`;

const between = `transparent 1px, #000 ${fade}, #000 calc(100% - ${fade}), transparent calc(100% - 1px)`;

const atEnd = `transparent 1px, #000 ${fade}`;

// The mask by how far the list has scrolled. A mask is not interpolated, so each step holds
// until the next: the first and the last for the two ends alone.
const fadesLtr = stylex.keyframes({
  "0%": { maskImage: `linear-gradient(to right, ${atStart})` },
  "1%": { maskImage: `linear-gradient(to right, ${between})` },
  "99%": { maskImage: `linear-gradient(to right, ${between})` },
  "100%": { maskImage: `linear-gradient(to right, ${atEnd})` },
});

const fadesRtl = stylex.keyframes({
  "0%": { maskImage: `linear-gradient(to left, ${atStart})` },
  "1%": { maskImage: `linear-gradient(to left, ${between})` },
  "99%": { maskImage: `linear-gradient(to left, ${between})` },
  "100%": { maskImage: `linear-gradient(to left, ${atEnd})` },
});

const s = stylex.create({
  // One column as wide as the root, which a wide list scrolls inside rather than widen.
  root: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: space.x3,
    minInlineSize: 0,
  },
  // A vertical list stands beside its panels.
  verticalRoot: { display: "flex", alignItems: "flex-start", gap: space.x6 },
  // The containing block of the indicator, which effect/ui/kit measures from the list's padding
  // box. A stacking context, so the indicator lies over the list's fill and under the tabs. It
  // may shrink below its tabs' width, in a narrow row, and scrolls them then.
  list: {
    position: "relative",
    isolation: "isolate",
    display: "flex",
    flexShrink: 1,
    justifySelf: "start",
    minInlineSize: 0,
    maxInlineSize: "100%",
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsList's `style` excludes overflow
    overflowX: "auto",
    scrollbarWidth: "none",
    // Where the tabs do not fit, the list cuts them at its end, which in a well is a round one:
    // they fade out before it instead, at each end more of them lie past. The scroll position
    // drives it, where the browser has scroll timelines, and a list that fits has none, so it
    // has no mask. Elsewhere the list cuts its tabs, and under reduced motion too: the mask
    // changes as the list scrolls, which the package's `audit` counts as movement.
    animationDuration: "1ms",
    animationFillMode: "both",
    animationName: {
      default: null,
      "@media (prefers-reduced-motion: no-preference)": {
        default: null,
        "@supports (animation-timeline: scroll())": { default: fadesLtr, ":dir(rtl)": fadesRtl },
      },
    },
    animationTimingFunction: "linear",
    animationTimeline: "scroll(self inline)",
    maskClip: "no-clip",
    maskPosition: "-1px 0",
    maskRepeat: "repeat-y",
    maskSize: "calc(100% + 2px) 100%",
  },
  vertical: { flexDirection: "column", alignItems: "stretch" },
  // A hairline under the tabs, a little room off them, which the active tab's bar lies over.
  lineList: {
    gap: space.x1,
    paddingBlock: `0 ${below}`,
    paddingInline: 0,
    borderColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
    borderStyle: "solid",
    borderWidth: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsList's `style` excludes borderWidth
    borderBlockEndWidth: 1,
  },
  // Beside the panels, the hairline at the list's end edge.
  lineVertical: {
    paddingBlock: 0,
    paddingInline: { default: `0 ${below}`, ":dir(rtl)": `${below} 0` },
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsList's `style` excludes borderWidth
    borderBlockEndWidth: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsList's `style` excludes borderWidth
    borderInlineEndWidth: 1,
  },
  // A segment of the well shares it evenly with the others.
  segmentTab: { flexGrow: 1 },
  // After `pressed.segment`: raised out of the well as a pressed segment is, until the indicator,
  // which slides, shows and takes the raised look over. Forced colors keep the system's selection
  // colors on the tab itself, and hide the indicator.
  segmentActive: {
    [layers.edge]: {
      default: shadow.edgeToneStrong,
      "@media (forced-colors: none)": {
        default: null,
        [stylex.when.anySibling(":not([hidden])", tabsIndicator)]: shadow.none,
      },
    },
    backgroundColor: {
      default: color.control,
      "@media (forced-colors: none)": {
        default: null,
        [stylex.when.anySibling(":not([hidden])", tabsIndicator)]: "transparent",
      },
      "@media (forced-colors: active)": "Highlight",
    },
  },
  // Quiet until the pointer or the selection names it. A tab keeps one weight in every state,
  // so selecting one moves nothing.
  lineTab: {
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
  lineVerticalTab: { justifyContent: "flex-start" },
  // The bar over the hairline, until the indicator takes over. Forced colors keep it: the two
  // text colors become one there, and the bar is the tab's only mark.
  lineActive: {
    color: color.fg,
    "::after": {
      content: '""',
      position: "absolute",
      insetBlock: `auto calc(-1 * (${below} + 1px))`,
      insetInline: 0,
      blockSize: bar,
      backgroundColor: {
        default: color.fg,
        "@media (forced-colors: none)": {
          default: null,
          [stylex.when.anySibling(":not([hidden])", tabsIndicator)]: "transparent",
        },
        "@media (forced-colors: active)": "CanvasText",
      },
    },
  },
  lineVerticalActive: {
    "::after": {
      insetBlock: 0,
      insetInline: {
        default: `auto calc(-1 * (${below} + 1px))`,
        ":dir(rtl)": `calc(-1 * (${below} + 1px)) auto`,
      },
      inlineSize: bar,
      blockSize: "auto",
    },
  },
  // effect/ui/kit places it with custom properties it measures in pixels against the list's
  // padding box, and keeps it hidden until it has. It slides from tab to tab, and snaps under
  // reduced motion. It lies over the tabs' edges, so it lets the pointer through. Forced colors
  // mark the active tab itself.
  indicator: {
    position: "absolute",
    zIndex: -1,
    pointerEvents: "none",
    transitionDuration: { default: time.fast, "@media (prefers-reduced-motion: reduce)": "0s" },
    transitionProperty: "left, top, width, height",
    transitionTimingFunction: time.out,
    visibility: { default: null, "@media (forced-colors: active)": "hidden" },
  },
  segmentIndicator: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    top: "var(--active-tab-top)",
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    left: "var(--active-tab-left)",
    inlineSize: "var(--active-tab-width)",
    blockSize: "var(--active-tab-height)",
    backgroundColor: color.control,
    boxShadow: shadow.edgeToneStrong,
  },
  lineIndicator: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    bottom: -1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    left: "var(--active-tab-left)",
    inlineSize: "var(--active-tab-width)",
    blockSize: bar,
    backgroundColor: color.fg,
  },
  lineVerticalIndicator: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    top: "var(--active-tab-top)",
    // oxlint-disable-next-line kit/effect-ui-look-level -- TabsIndicator's `style` excludes every inset, which effect/ui/kit's measures set
    insetInlineEnd: -1,
    inlineSize: bar,
    blockSize: "var(--active-tab-height)",
    backgroundColor: color.fg,
  },
  // Fades in over the room the panel before it left. effect/ui/kit hands the view no transition
  // status for a panel, so its first frame and its exit read the attributes it writes. It keeps
  // the panel that stopped being active until its transitions end; that one has none, and leaves
  // at once rather than show over the new one. It may shrink below its longest word, beside a
  // vertical list in a narrow row: the word breaks there rather than reach past the panel and the
  // page's edge.
  panel: {
    minInlineSize: 0,
    overflowWrap: "break-word",
    color: color.fg,
    opacity: { default: null, ":is([data-starting-style])": 0 },
    display: { default: null, ":is([data-ending-style])": "none" },
    transitionDuration: time.fast,
    transitionProperty: "opacity",
    transitionTimingFunction: time.out,
  },
  verticalPanel: { flexGrow: 1 },
});

/** The `<div>` around the list and the panels: the list over them, or beside them when vertical. */
export const TabsRoot = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "root" | "orientation">,
  options: Styled = {},
) =>
  tabs.root(
    h.div.attrs(
      stylex.attrs(s.root, tabs.orientation === "vertical" && s.verticalRoot, options.style),
    ),
  );

/** What the list, its tabs and its indicator take: the look, which the three must agree on. */
export type TabsLook = Readonly<{
  /** `segment` (default) or `line`. */
  variant?: TabsVariant | undefined;
}>;

/**
 * The `<div>` that holds the tabs: a well as tall as a button, or a row over a hairline. It is as
 * wide as its tabs, and scrolls them where they do not fit. Name it with `aria-label` when the
 * page has more than one.
 */
export const TabsList = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "list" | "orientation">,
  options: Styled<
    Not<"boxShadow" | "overflow" | "overflowX" | "overflowY" | "borderWidth" | "borderBlockWidth">
  > &
    TabsLook &
    Readonly<{ size?: Size | undefined }> = {},
) => {
  const vertical = tabs.orientation === "vertical";

  return tabs.list(
    h.div.attrs(
      stylex.attrs(
        options.size !== undefined && sizes[options.size],
        options.variant === "line"
          ? [s.list, vertical && s.vertical, s.lineList, vertical && s.lineVertical]
          : [segments.well, s.list, vertical && [segments.vertical, s.vertical]],
        options.style,
      ),
    ),
  );
};

/** One tab: its value, and whether it is disabled, as in the `tabs` prop. */
export type TabItem = Readonly<{ value: string; disabled?: boolean | undefined }>;

/**
 * A tab, as a `<button>` keyed by its value: chain its label on it. A disabled tab takes focus, so
 * a screen reader finds it, and never activates. `icon` names an end that holds an icon, as on a
 * `Button`; `only` wants an `aria-label`.
 */
export const TabsTab = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "tab" | "value" | "orientation">,
  tab: TabItem,
  options: Styled<Not<"boxShadow">> &
    TabsLook &
    Readonly<{ size?: Size | undefined; icon?: Caps | undefined }> = {},
) => {
  const active = tabs.value === tab.value;
  const vertical = tabs.orientation === "vertical";

  // A segment is drawn as a ToggleGroup's: its ring inside it, where the next one would cover
  // one outside. A line tab is a ghost button with its ring around it.
  const look =
    options.variant === "line"
      ? [
          options.icon !== undefined && caps[options.icon],
          variants.ghost,
          s.lineTab,
          vertical && s.lineVerticalTab,
          active && [s.lineActive, vertical && s.lineVerticalActive],
        ]
      : [
          segments.item,
          s.segmentTab,
          options.icon !== undefined && segments[options.icon],
          active
            ? [variants.outline, pressed.segment, s.segmentActive]
            : [variants.ghost, segments.off],
          focus.inside,
        ];

  return tabs.tab({
    element: h.button
      .key(tab.value)
      .attrs(
        stylex.attrs(
          focus.ring,
          control.base,
          options.size !== undefined && sizes[options.size],
          tones.neutral,
          look,
          tab.disabled === true && control.disabled,
          options.style,
        ),
      ),
    value: tab.value,
  });
};

/**
 * The mark that slides to the active tab: the raised tab of the well, or the bar over the
 * hairline. Draw it inside the list, with the list's look. `undefined` while no tab is active.
 */
export const TabsIndicator = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "indicator" | "orientation">,
  options: Styled<Placed> & TabsLook = {},
) => {
  const line = options.variant === "line";
  const vertical = tabs.orientation === "vertical";

  return tabs.indicator(
    h.span.attrs(
      stylex.attrs(
        tabsIndicator,
        tones.neutral,
        s.indicator,
        line
          ? vertical
            ? s.lineVerticalIndicator
            : s.lineIndicator
          : [segments.corner, s.segmentIndicator],
        options.style,
      ),
    ),
  );
};

/**
 * The panel of the tab with `value`, which the keyboard reaches after the list. `undefined`
 * while its tab is not active, unless it is kept in the page.
 */
export const TabsPanel = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "panel" | "orientation">,
  value: string,
  options: Styled<Not<"boxShadow">> = {},
) =>
  tabs.panel({
    element: h.div
      .key(value)
      .attrs(
        stylex.attrs(
          focus.ring,
          s.panel,
          tabs.orientation === "vertical" && s.verticalPanel,
          options.style,
        ),
      ),
    value,
  });
