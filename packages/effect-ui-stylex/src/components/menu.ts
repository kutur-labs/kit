// Menu: the elements of effect/ui/kit's Menu, drawn. A raised list of actions beside its
// trigger, whose items are a Select's: the same surface, item, highlight and marks. A
// `ContextMenu` hands its view the same parts, so the functions draw it too.

import type { Size } from "../design/looks.ts";
import type { Hideable, Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Menu from "effect/ui/kit/Menu";

import * as stylex from "@stylexjs/stylex";

import { Check, Chevron, ChevronRight, Cross, Dot } from "../design/icons.ts";
import {
  control,
  field,
  sizes,
  focus,
  list,
  motion,
  popup,
  surface,
  tones,
} from "../design/looks.ts";
import { color, font, size, space, time, tone } from "../design/tokens.stylex.ts";

// The component itself is effect/ui/kit's, and so are the trigger of a menu drawn elsewhere and
// the context menu. A trigger is behaviour only: it takes a drawn `Button`, as
// `menu.trigger({ element: Button(h, { icon: "end", active: menu.open }) })`.
export { ContextMenu } from "effect/ui/kit/ContextMenu";

export { Menu, MenuTrigger } from "effect/ui/kit/Menu";

/** What `Menu`'s view gets: its parts, and its state as plain values. */
export type MenuParts = Component.Headless.Parts<typeof Menu.Menu>;

const s = stylex.create({
  // A menu of actions is as wide as its trigger or 12rem, whichever is wider: a context menu
  // opens at a point, which has no width. A change effect/ui/kit marks as instant, such as a
  // menu opened from the keyboard or moved to a sibling in a menubar, skips the fade; the
  // attribute is the one state the parts object does not carry.
  popup: {
    minInlineSize: `max(12rem, calc(var(--anchor-width, 0px) + 2 * ${space.x1}))`,
    transitionDuration: { default: time.fast, ":is([data-instant])": "0s" },
  },
  // A menu with a filter: the input stays, and the items under it scroll.
  // oxlint-disable-next-line kit/effect-ui-look-level -- MenuList's `style` excludes overflow
  list: { display: "flex", flexDirection: "column", minBlockSize: 0, overflowY: "auto" },
  // A destructive action takes the danger color, and its tint where it is highlighted.
  danger: { color: tone.base },
  dangerHighlighted: { backgroundColor: color.toneSoft },
  // A mark at an item's end, past its label.
  // oxlint-disable-next-line kit/effect-ui-look-level -- a mark's function takes no `style`
  end: { marginInlineStart: "auto" },
  // A link item keeps the popup's text color, and no underline.
  link: { color: "inherit", textDecorationLine: "none" },
  // A keyboard shortcut at an item's end, quiet by its color and weight, in figures that keep
  // one width.
  shortcut: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuShortcut's `style` excludes marginInline
    marginInlineStart: "auto",
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuShortcut's `style` excludes paddingInline
    paddingInlineStart: space.x4,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: font.quiet,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "0.04em",
  },
  // The submenu's chevron points where the submenu opens: to the end of the line.
  next: { scale: { default: null, ":dir(rtl)": "-1 1" } },
  // The filter, first in the popup: a field, with the clear button's room at its end. It keeps
  // its own height in the column.
  input: {
    flexShrink: 0,
    inlineSize: "100%",
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuInput's `style` excludes marginBlock
    marginBlockEnd: space.x1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuInput's `style` excludes paddingInline
    paddingInlineEnd: size.capText,
  },
  // Over the end cap of the input, as Input's clear button: a square of the field's height.
  // It stays drawn while hidden, so the input never changes.
  clear: {
    position: "absolute",
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuClear takes no `style`
    insetBlockStart: space.x1,
    // oxlint-disable-next-line kit/effect-ui-look-level -- MenuClear takes no `style`
    insetInlineEnd: space.x1,
    display: "grid",
    placeItems: "center",
    inlineSize: size.height,
    blockSize: size.height,
    margin: 0,
    padding: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
    lineHeight: "inherit",
    cursor: "pointer",
  },
  // The popup is positioned for the clear button.
  holdsClear: { position: "relative" },
  // What shows where no item matches the filter.
  empty: {
    paddingBlock: space.x2,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontWeight: font.quiet,
  },
});

/**
 * A manual popover under the positioner over the whole page, for a menu that should dim or block
 * it. `MenuContent` draws none.
 */
export const MenuBackdrop = <Msg>(h: Html.H<Msg>, menu: Pick<MenuParts, "backdrop">) =>
  menu.backdrop(h.div.attrs(stylex.attrs(surface.topLayer)));

/** The layer effect/ui/kit places beside the trigger. Its place is not a style's to set. */
export const MenuPositioner = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "positioner">,
  options: Styled<Placed> = {},
) => menu.positioner(h.div.attrs(stylex.attrs(surface.topLayer, popup.positioner, options.style)));

/** What `MenuPopup` and `MenuContent` take. The popup scrolls, so `overflow` stays its own. */
export type MenuPopupOptions = Styled<Hideable & Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /**
     * The size of the items: `md` when left out, whatever the trigger's, so a menu of a small
     * toolbar or a menubar lists its actions at the size of the page's.
     */
    size?: Size | undefined;
  }>;

/**
 * The raised list of actions, its padding hanging out of both sides of the trigger, and at least
 * 12rem wide. It fades and grows from the trigger and leaves faster, and effect/ui/kit closes
 * the menu when its transition ends.
 */
export const MenuPopup = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "popup" | "transitionStatus">,
  options: MenuPopupOptions = {},
) =>
  menu.popup(
    h.div.attrs(
      stylex.attrs(
        sizes[options.size ?? "md"],
        surface.raised,
        motion.pop,
        list.box,
        s.popup,
        menu.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/**
 * The popup in its positioner: chain the items on it. It draws no backdrop: the positioner's own
 * layer takes a press outside a modal menu, and a backdrop over the page would also cover the
 * other triggers of a menubar, which the pointer moves between.
 */
export const MenuContent = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "positioner" | "popup" | "transitionStatus">,
  options: MenuPopupOptions = {},
) => MenuPopup(h, menu, options).forward((panel) => MenuPositioner(h, menu).children(panel));

/**
 * A chevron for the end of a trigger's label, which turns over while the menu is open: pass the
 * trigger's `Button` `icon: "end"`.
 */
export const MenuChevron = <Msg>(h: Html.H<Msg>, menu: Pick<MenuParts, "open">) =>
  h.span
    .attrs(stylex.attrs(list.mark, motion.move, motion.turn, menu.open && motion.turned))
    .children(Chevron(h));

/** What an item of a menu is: its value, and whether it can be picked. */
export type MenuItemValue = Readonly<{ value: string; disabled?: boolean | undefined }>;

/** How an item is drawn. Its shadow holds its focus ring, so a style sets no `boxShadow`. */
export type MenuItemOptions = Styled<Not<"boxShadow">> &
  Readonly<{
    /** A destructive action: the danger color, and its tint where highlighted. */
    danger?: boolean | undefined;
    /** Leaves the menu open after a press. */
    closeOnClick?: boolean | undefined;
  }>;

const itemStyles = (highlighted: boolean, disabled: boolean, options: MenuItemOptions) =>
  [
    list.item,
    focus.ring,
    focus.inside,
    options.danger === true && [tones.danger, s.danger],
    highlighted && list.highlighted,
    highlighted && options.danger === true && s.dangerHighlighted,
    disabled && control.disabled,
    options.style,
  ] as const;

/**
 * An action. Chain its label on it, an icon before it and a `MenuShortcut` after it: they keep
 * the gap of a control. `item.value` is one of the menu's `items`.
 */
export const MenuItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "item" | "highlighted">,
  item: MenuItemValue,
  options: MenuItemOptions = {},
) =>
  menu.item({
    element: h.div.attrs(
      stylex.attrs(itemStyles(menu.highlighted === item.value, item.disabled === true, options)),
    ),
    value: item.value,
    closeOnClick: options.closeOnClick,
  });

/** An item that is a link: it navigates to `href`. */
export const MenuLinkItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "linkItem" | "highlighted">,
  item: MenuItemValue & Readonly<{ href: string }>,
  options: MenuItemOptions = {},
) =>
  menu.linkItem({
    element: h.a.attrs({
      href: item.href,
      ...stylex.attrs(
        s.link,
        itemStyles(menu.highlighted === item.value, item.disabled === true, options),
      ),
    }),
    value: item.value,
    closeOnClick: options.closeOnClick,
  });

/**
 * An item that turns a setting on and off, with a tick at its end while it is on. Chain its
 * label on it. Whether it is on is the `checked` of its entry in the menu's `items`. It leaves the
 * menu open, unless `closeOnClick`.
 */
export const MenuCheckboxItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "checkboxItem" | "checkboxItemIndicator" | "highlighted">,
  item: MenuItemValue,
  options: MenuItemOptions = {},
) => {
  const highlighted = menu.highlighted === item.value;

  return menu
    .checkboxItem({
      element: h.div.attrs(stylex.attrs(itemStyles(highlighted, item.disabled === true, options))),
      value: item.value,
      closeOnClick: options.closeOnClick,
    })
    .forward((element) =>
      element.children(MenuCheckboxItemIndicator(h, menu, item.value, highlighted)),
    );
};

/** The tick at the end of a checkbox item that is on. `undefined` while it is off. */
export const MenuCheckboxItemIndicator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "checkboxItemIndicator">,
  value: string,
  highlighted = false,
) =>
  menu
    .checkboxItemIndicator({
      element: h.span.attrs(stylex.attrs(list.mark, s.end, highlighted && list.markHighlighted)),
      value,
    })
    ?.children(Check(h));

/** The `<div>` around the radio items of one setting. */
export const MenuRadioGroup = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioGroup">,
  options: Styled = {},
) => menu.radioGroup(h.div.attrs(stylex.attrs(list.group, options.style)));

/**
 * One choice of a radio group, with a dot at its end while it is picked. Chain its label on it.
 * The picked one is the item whose entry in the menu's `items` has `checked`.
 */
export const MenuRadioItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioItem" | "radioItemIndicator" | "highlighted">,
  item: MenuItemValue,
  options: MenuItemOptions = {},
) => {
  const highlighted = menu.highlighted === item.value;

  return menu
    .radioItem({
      element: h.div.attrs(stylex.attrs(itemStyles(highlighted, item.disabled === true, options))),
      value: item.value,
      closeOnClick: options.closeOnClick,
    })
    .forward((element) =>
      element.children(MenuRadioItemIndicator(h, menu, item.value, highlighted)),
    );
};

/** The dot at the end of the picked radio item. `undefined` on the others. */
export const MenuRadioItemIndicator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioItemIndicator">,
  value: string,
  highlighted = false,
) =>
  menu
    .radioItemIndicator({
      element: h.span.attrs(stylex.attrs(list.mark, s.end, highlighted && list.markHighlighted)),
      value,
    })
    ?.children(Dot(h));

/**
 * The item that opens a submenu, with a chevron at its end: `submenu` is the parts of the inner
 * `Menu`, whose `parentItem` is `item.value`. It stays highlighted while the submenu shows.
 */
export const MenuSubmenuTrigger = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "item" | "highlighted">,
  submenu: Pick<MenuParts, "submenuTrigger" | "open">,
  item: MenuItemValue,
  options: MenuItemOptions = {},
) => {
  const highlighted = menu.highlighted === item.value || submenu.open;

  return menu
    .item({
      element: submenu.submenuTrigger(
        h.div.attrs(stylex.attrs(itemStyles(highlighted, item.disabled === true, options))),
      ),
      value: item.value,
    })
    .forward((element) =>
      element.children(
        h.span
          .attrs(stylex.attrs(list.mark, s.end, s.next, highlighted && list.markHighlighted))
          .children(ChevronRight(h)),
      ),
    );
};

/** A keyboard shortcut at the end of an item, as `⌘D`. */
export const MenuShortcut = <Msg>(
  h: Html.H<Msg>,
  options: Styled<Not<"marginInline" | "paddingInline">> = {},
) => h.kbd.attrs(stylex.attrs(s.shortcut, options.style));

/** The `<div>` around the items under one heading. `group` is the name its `MenuGroupLabel` takes. */
export const MenuGroup = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "group">,
  group: string,
  options: Styled = {},
) => menu.group({ element: h.div.attrs(stylex.attrs(list.group, options.style)), group });

/** The heading of a group of items: where the items' labels start, quiet by weight and color. */
export const MenuGroupLabel = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "groupLabel">,
  group: string,
  options: Styled = {},
) => menu.groupLabel({ element: h.div.attrs(stylex.attrs(list.label, options.style)), group });

/** A hairline between items, across the popup. */
export const MenuSeparator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "separator">,
  options: Styled = {},
) => menu.separator(h.div.attrs(stylex.attrs(list.separator, options.style)));

/** The filter of a menu with a `query`: a field first in the popup. Name it with `aria-label`. */
export const MenuInput = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "input">,
  options: Styled<Not<"boxShadow" | "paddingInline" | "marginBlock">> = {},
) => menu.input(h.input.attrs(stylex.attrs(focus.ring, field.box, s.input, options.style)));

/**
 * The button that empties the filter, over the input's end cap. effect/ui/kit draws it only
 * while there is a query: draw it after the input, in a popup positioned for it (`MenuPopup`
 * with `style: menuHoldsClear`).
 */
export const MenuClear = <Msg>(h: Html.H<Msg>, menu: Pick<MenuParts, "clear">) =>
  menu.clear(h.button.attrs(stylex.attrs(focus.ring, s.clear)))?.children(Cross(h));

/** The style that positions a popup for `MenuClear`. */
export const menuHoldsClear = s.holdsClear;

/** The items under the filter, which scroll under it. */
export const MenuList = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "list">,
  options: Styled<Not<"overflow" | "overflowX" | "overflowY">> = {},
) => menu.list(h.div.attrs(stylex.attrs(s.list, options.style)));

/** What shows where no item matches the filter. `undefined` while some does. */
export const MenuEmpty = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "empty">,
  options: Styled = {},
) => menu.empty(h.div.attrs(stylex.attrs(s.empty, options.style)));
