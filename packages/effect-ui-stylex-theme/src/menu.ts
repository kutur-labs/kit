// @effect/ui-kit's Menu, MenuTrigger and ContextMenu, styled by the theme, with `restyle` and the
// marks a menu draws.
import { ContextMenu as UiContextMenu } from "@effect/ui-kit/ContextMenu";
import { Menu as UiMenu, MenuTrigger as UiMenuTrigger } from "@effect/ui-kit/Menu";
import { MenuStyle, sx, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { list, option } from "./internal/list.ts";
import { menuTriggerOpen } from "./internal/markers.stylex.ts";
import { chevron, close, next, tick, type Draws } from "./internal/marks.ts";
import { menuTrigger } from "./internal/menu-trigger.ts";
import { themed } from "./internal/themed.ts";
import { color, size, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A menu of actions may be wider than its trigger, never narrower than 12rem; a context menu
  // opens at a point, which has no width. A column, so that the `list` of a menu with a filter
  // scrolls under the input, which stays. Positioned, for the filter's clear button.
  popup: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    minInlineSize: "max(12rem, var(--anchor-width, 0px))",
  },
  // @effect/ui-kit says when a change skips its transition: opened or closed from the keyboard,
  // dismissed with Escape, or moved to another trigger.
  instant: { transitionDuration: "0s" },
  list: { minBlockSize: 0, overflowY: "auto", overscrollBehavior: "contain" },
  // An indicator that `keepMounted` keeps drawn keeps its room while its item is unchecked, so the
  // labels of a group of them stay aligned.
  unchecked: { visibility: "hidden" },
  // A radio item's mark: a dot in the text color, drawn as a border so forced colors keep it.
  radio: {
    alignItems: "center",
    justifyContent: "center",
    inlineSize: size.mark,
    blockSize: size.mark,
    "::before": {
      content: '""',
      borderWidth: 3,
      borderStyle: "solid",
      borderColor: "currentColor",
      borderRadius: 9999,
    },
  },
  // The filter of a menu, first in its popup, with room at its end for the clear button.
  input: { flexShrink: 0, marginBlockEnd: space.xs, paddingInlineEnd: size.control },
  // Over the end of the input, which keeps its own edge: a hover turns the X to the text color.
  clear: {
    position: "absolute",
    insetBlockStart: space.xs,
    insetInlineEnd: space.xs,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    inlineSize: size.control,
    blockSize: size.control,
    padding: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    color: {
      default: color.muted,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
    cursor: "pointer",
  },
  // The trigger's chevron sits closer to the end than the label to the start, as an icon's own
  // side bearing already pads it, and turns over while the menu is open for its trigger. Take
  // base.movement with it.
  chevron: {
    marginInlineEnd: `calc(-1 * ${space.xs})`,
    rotate: { default: null, [stylex.when.ancestor(":is(*)", menuTriggerOpen)]: "180deg" },
    transitionProperty: "rotate",
  },
});

const indicator = (state: MenuStyle.IndicatorState) => [
  list.mark,
  list.atEnd,
  !state.checked && styles.unchecked,
];

// An outlined button and a raised panel of actions whose highlighted item takes the subtle fill.
// A checked item ends in its mark. Inside a themed Menubar a trigger draws as an item of the bar,
// which menuTrigger holds. `submenuTrigger` takes no look: @effect/ui-kit keeps the item
// that opened a submenu highlighted while the submenu shows, so it keeps the fill. The popup lays
// its items out in a column and its separators across it, as a vertical menu has them.
const look = {
  trigger: (state) => [
    base.button,
    menuTrigger.item,
    base.hitArea,
    base.focusRing,
    state.popupOpen && [menuTriggerOpen, menuTrigger.open],
    state.disabled && base.disabledButton,
  ],
  // An area of the app's own, which the keyboard reaches.
  contextTrigger: base.focusRing,
  popup: (state) => [
    base.panel,
    base.transition,
    list.items,
    styles.popup,
    state.transitionStatus !== null && base.closed,
    state.instant !== null && styles.instant,
  ],
  list: styles.list,
  item: option,
  linkItem: option,
  checkboxItem: option,
  checkboxItemIndicator: indicator,
  radioItem: option,
  radioItemIndicator: (state) => [indicator(state), styles.radio],
  groupLabel: list.heading,
  separator: [list.separator, base.borderFill],
  input: [field.control, base.hoverEase, base.focusRing, field.ring, styles.input],
  clear: (state) => [styles.clear, state.disabled && base.disabledButton],
  empty: list.empty,
} satisfies MenuStyle.Styles;

// `Menu`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiMenu<Msg, RV, RF>>[0],
  options: Parameters<typeof UiMenu<Msg, RV, RF>>[1],
) => ReturnType<typeof UiMenu<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<MenuStyle.Styles>>(
  ...layers: MenuStyle.Layers<List, [typeof look]>
): Call => MenuStyle.styled(UiMenu, look, ...layers);

const restyleTrigger = <const List extends ReadonlyArray<MenuStyle.Styles>>(
  ...layers: MenuStyle.Layers<List, [typeof look]>
): Styled<typeof UiMenuTrigger> => MenuStyle.styledTrigger(UiMenuTrigger, look, ...layers);

const restyleContext = <const List extends ReadonlyArray<MenuStyle.Styles>>(
  ...layers: MenuStyle.Layers<List, [typeof look]>
): Styled<typeof UiContextMenu> => MenuStyle.styledContext(UiContextMenu, look, ...layers);

/**
 * @effect/ui-kit's `Menu`, styled by the theme: call it in a view as you would `Menu`, and keep
 * `Menu` from `@effect/ui-kit` for what names the component. An item shows its label, and a
 * checkbox or radio item ends in its indicator. The popup fades in and out, and @effect/ui-kit
 * closes the menu when its transition ends.
 */
export const Menu = themed(restyle, {
  /**
   * A chevron after a trigger's label, which turns over while the menu is open for that trigger:
   * `menu.trigger({ element: h.button }).children("Edit", Menu.chevron(h))`. For a `MenuTrigger`
   * too.
   */
  chevron: <Msg>(h: Draws<Msg>) =>
    h
      .el("span")
      .attrs({ class: sx(list.mark, styles.chevron, base.movement) })
      .children(chevron(h, false)),
  /**
   * A tick, for the indicator of a checked checkbox item, which stands at the item's end:
   * `menu.checkboxItemIndicator({ element: h.span, value })?.children(Menu.tick(h))`. A radio
   * item's indicator draws its own dot.
   */
  tick: <Msg>(h: Draws<Msg>) => tick(h, true),
  /**
   * An arrow at the end of an item that opens a submenu, pointing where the submenu opens:
   * `menu.item({ element: submenu.submenuTrigger(h.div), value }).children("Share", Menu.submenuArrow(h))`.
   */
  submenuArrow: <Msg>(h: Draws<Msg>) =>
    h
      .el("span")
      .attrs({ class: sx(list.mark, list.atEnd) })
      .children(next(h)),
  /** An X, for the button that empties a menu's filter: `menu.clear(h.button)?.children(Menu.cross(h))`. */
  cross: <Msg>(h: Draws<Msg>) => close(h),
});

/**
 * @effect/ui-kit's `MenuTrigger`, the button that opens a menu drawn somewhere else, with the look
 * of the themed menu's own trigger: call it as you would `MenuTrigger`. Its `restyle` takes the
 * styles objects `Menu.restyle` takes and reads their `trigger`.
 */
export const MenuTrigger = themed(restyleTrigger, {});

/**
 * @effect/ui-kit's `ContextMenu`, with the look of the themed menu: call it as you would
 * `ContextMenu`. Its `restyle` takes the styles objects `Menu.restyle` takes, and reads their
 * `contextTrigger` for the area that opens it.
 */
export const ContextMenu = themed(restyleContext, {});
