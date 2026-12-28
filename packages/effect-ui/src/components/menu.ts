// Menu: the elements of effect/ui/kit's Menu, drawn. A raised list of actions beside its
// trigger, whose items are a Select's: the same surface, item, highlight and marks. A
// `ContextMenu` hands its view the same parts, so the functions draw it too.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiMenu from "effect/ui/kit/Menu";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Check, Chevron, ChevronRight, Cross, Dot } from "../design/icons.ts";
import { OpenInSight, showsAfresh } from "../design/open-in-sight.ts";
import {
  backdrop,
  chevron,
  clear,
  empty,
  group,
  groupLabel,
  indicator,
  input,
  item,
  items,
  linkItem,
  next,
  popup,
  positioner,
  separator,
  shortcut,
} from "./menu.css.ts";

// The component itself is effect/ui/kit's, and so are the trigger of a menu drawn elsewhere and
// the context menu. A trigger is behaviour only: it takes a drawn `Button`, as
// `menu.trigger({ element: Button(h, { icon: "end", active: menu.open }) })`.
export { ContextMenu } from "effect/ui/kit/ContextMenu";

export { Menu, MenuTrigger } from "effect/ui/kit/Menu";

/** What `Menu`'s view gets: its parts, and its state as plain values. */
export type MenuParts = Component.Headless.Parts<typeof UiMenu.Menu>;

/**
 * A manual popover under the positioner over the whole page, for a menu that should dim or block
 * it. `MenuContent` draws none.
 */
export const MenuBackdrop = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "backdrop">,
  options: Recipe.Options<typeof backdrop> = {},
) => Style.on(h, "div", backdrop, { override: options.style, part: menu.backdrop });

/**
 * The layer effect/ui/kit places beside the trigger. Its place is not an override's to set. A key
 * on the trigger brings it into view as the menu opens, unless the parts leave out `openMethod`.
 */
export const MenuPositioner = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "positioner"> & Partial<Pick<MenuParts, "openMethod" | "transitionStatus">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, {
    override: options.style,
    part: (element) => {
      const placed = menu.positioner(element);

      return showsAfresh(menu) ? placed.attr("data-anchor-hidden", undefined) : placed;
    },
  }).children(
    OpenInSight(h, { props: { openMethod: menu.openMethod, opener: "trigger or area" } }),
  );

/**
 * What `MenuPopup` and `MenuContent` take: the `size` of the items and an override. The popup
 * scrolls, so `overflow` stays its own.
 */
export type MenuPopupOptions = Recipe.Options<typeof popup, "away">;

// What the kit's state is to the popup's recipe, for the popup alone and in its positioner.
const popupProps = (menu: Pick<MenuParts, "transitionStatus">, options: MenuPopupOptions) => ({
  size: options.size,
  away: menu.transitionStatus !== null,
});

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
  Style.on(h, "div", popup, {
    props: popupProps(menu, options),
    override: options.style,
    part: menu.popup,
  });

/**
 * The popup in its positioner: chain the items on it. It draws no backdrop: the positioner's own
 * layer takes a press outside a modal menu, and a backdrop over the page would also cover the
 * other triggers of a menubar, which the pointer moves between.
 */
export const MenuContent = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "positioner" | "popup" | "transitionStatus"> &
    Partial<Pick<MenuParts, "openMethod">>,
  options: MenuPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(menu, options),
    override: options.style,
    part: menu.popup,
    wrap: (drawn) => MenuPositioner(h, menu).children(drawn),
  });

/**
 * A chevron for the end of a trigger's label, which turns over while the menu is open: pass the
 * trigger's `Button` `icon: "end"`.
 */
export const MenuChevron = <Msg>(h: Html.H<Msg>, menu: Pick<MenuParts, "open">) =>
  Style.on(h, "span", chevron, { props: { open: menu.open } }).children(Chevron(h));

/** What an item of a menu is: its value, and whether it can be picked. */
export interface MenuItemValue {
  readonly value: string;
  readonly disabled?: boolean | undefined;
}

/** How an item is drawn. Its shadow holds its focus ring, so an override sets no `boxShadow`. */
export type MenuItemOptions = Recipe.Options<typeof item, "highlighted" | "disabled"> & {
  /** Leaves the menu open after a press. */
  readonly closeOnClick?: boolean | undefined;
};

// What an item's state is to its recipe.
const itemProps = (highlighted: boolean, value: MenuItemValue, options: MenuItemOptions) => ({
  danger: options.danger,
  highlighted,
  disabled: value.disabled === true,
});

/**
 * An action. Chain its label on it, an icon before it and a `MenuShortcut` after it: they keep
 * the gap of a control. `value.value` is one of the menu's `items`.
 */
export const MenuItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "item" | "highlighted">,
  value: MenuItemValue,
  options: MenuItemOptions = {},
) =>
  Style.on(h, "div", item, {
    props: itemProps(menu.highlighted === value.value, value, options),
    override: options.style,
    part: (element) =>
      menu.item({ element, value: value.value, closeOnClick: options.closeOnClick }),
  });

/** An item that is a link: it navigates to `href`. */
export const MenuLinkItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "linkItem" | "highlighted">,
  value: MenuItemValue & { readonly href: string },
  options: MenuItemOptions = {},
) =>
  Style.on(h, "a", linkItem, {
    props: itemProps(menu.highlighted === value.value, value, options),
    override: options.style,
    part: (element) =>
      menu.linkItem({ element, value: value.value, closeOnClick: options.closeOnClick }),
  }).attr("href", value.href);

/** The tick at the end of a checkbox item that is on. `undefined` while it is off. */
export const MenuCheckboxItemIndicator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "checkboxItemIndicator">,
  value: string,
) =>
  Style.on(h, "span", indicator, {
    part: (element) => menu.checkboxItemIndicator({ element, value }),
  })?.children(Check(h));

/**
 * An item that turns a setting on and off, with a tick at its end while it is on. Chain its
 * label on it; the tick comes after it. Whether it is on is the `checked` of its entry in the
 * menu's `items`. It leaves the menu open, unless `closeOnClick`.
 */
export const MenuCheckboxItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "checkboxItem" | "checkboxItemIndicator" | "highlighted">,
  value: MenuItemValue,
  options: MenuItemOptions = {},
) =>
  Style.on(h, "div", item, {
    props: itemProps(menu.highlighted === value.value, value, options),
    override: options.style,
    part: (element) =>
      menu.checkboxItem({ element, value: value.value, closeOnClick: options.closeOnClick }),
    // After the caller's label: `wrap` is given the element with what its caller chained.
    wrap: (drawn) => drawn.children(MenuCheckboxItemIndicator(h, menu, value.value)),
  });

/** The `<div>` around the radio items of one setting. */
export const MenuRadioGroup = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioGroup">,
  options: Recipe.Options<typeof group> = {},
) => Style.on(h, "div", group, { override: options.style, part: menu.radioGroup });

/** The dot at the end of the picked radio item. `undefined` on the others. */
export const MenuRadioItemIndicator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioItemIndicator">,
  value: string,
) =>
  Style.on(h, "span", indicator, {
    part: (element) => menu.radioItemIndicator({ element, value }),
  })?.children(Dot(h));

/**
 * One choice of a radio group, with a dot at its end while it is picked. Chain its label on it;
 * the dot comes after it. The picked one is the item whose entry in the menu's `items` has
 * `checked`.
 */
export const MenuRadioItem = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "radioItem" | "radioItemIndicator" | "highlighted">,
  value: MenuItemValue,
  options: MenuItemOptions = {},
) =>
  Style.on(h, "div", item, {
    props: itemProps(menu.highlighted === value.value, value, options),
    override: options.style,
    part: (element) =>
      menu.radioItem({ element, value: value.value, closeOnClick: options.closeOnClick }),
    wrap: (drawn) => drawn.children(MenuRadioItemIndicator(h, menu, value.value)),
  });

/** The chevron at the end of an item that opens a submenu. */
export const MenuSubmenuChevron = <Msg>(h: Html.H<Msg>) =>
  Style.on(h, "span", next).children(ChevronRight(h));

/**
 * The item that opens a submenu, with a chevron at its end: `submenu` is the parts of the inner
 * `Menu`, whose `parentItem` is `value.value`. Chain its label on it; the chevron comes after
 * it. It stays highlighted while the submenu shows.
 */
export const MenuSubmenuTrigger = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "item" | "highlighted">,
  submenu: Pick<MenuParts, "submenuTrigger" | "open">,
  value: MenuItemValue,
  options: Recipe.Options<typeof item, "highlighted" | "disabled"> = {},
) =>
  Style.on(h, "div", item, {
    props: itemProps(menu.highlighted === value.value || submenu.open, value, options),
    override: options.style,
    part: (element) => menu.item({ element: submenu.submenuTrigger(element), value: value.value }),
    wrap: (drawn) => drawn.children(MenuSubmenuChevron(h)),
  });

/** A keyboard shortcut at the end of an item, as `⌘D`. */
export const MenuShortcut = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof shortcut> = {}) =>
  Style.on(h, "kbd", shortcut, { override: options.style });

/** The `<div>` around the items under one heading. `name` is what its `MenuGroupLabel` takes. */
export const MenuGroup = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "group">,
  name: string,
  options: Recipe.Options<typeof group> = {},
) =>
  Style.on(h, "div", group, {
    override: options.style,
    part: (element) => menu.group({ element, group: name }),
  });

/** The heading of a group of items: where the items' labels start, quiet by weight and color. */
export const MenuGroupLabel = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "groupLabel">,
  name: string,
  options: Recipe.Options<typeof groupLabel> = {},
) =>
  Style.on(h, "div", groupLabel, {
    override: options.style,
    part: (element) => menu.groupLabel({ element, group: name }),
  });

/** A hairline between items, across the popup. */
export const MenuSeparator = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "separator">,
  options: Recipe.Options<typeof separator> = {},
) => Style.on(h, "div", separator, { override: options.style, part: menu.separator });

/** The filter of a menu with a `query`: a field first in the popup. Name it with `aria-label`. */
export const MenuInput = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "input">,
  options: Recipe.Options<typeof input> = {},
) => Style.on(h, "input", input, { override: options.style, part: menu.input });

/**
 * The button that empties the filter, over the input's end cap. effect/ui/kit draws it only
 * while there is a query: draw it after the input, in a popup positioned for it (`MenuPopup`
 * with `style: holdsClear`, from this component's style module).
 */
export const MenuClear = <Msg>(h: Html.H<Msg>, menu: Pick<MenuParts, "clear">) =>
  Style.on(h, "button", clear, { part: menu.clear })?.children(Cross(h));

/** The items under the filter, which scroll under it. */
export const MenuList = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "list">,
  options: Recipe.Options<typeof items> = {},
) => Style.on(h, "div", items, { override: options.style, part: menu.list });

/** What shows where no item matches the filter. `undefined` while some does. */
export const MenuEmpty = <Msg>(
  h: Html.H<Msg>,
  menu: Pick<MenuParts, "empty">,
  options: Recipe.Options<typeof empty> = {},
) => Style.on(h, "div", empty, { override: options.style, part: menu.empty });
