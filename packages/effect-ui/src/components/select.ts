import type { Through } from "../internal/through.ts";
// Select: the elements of effect/ui/kit's Select, drawn. Each takes the view's `h` and the parts
// `Select` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiSelect from "effect/ui/kit/Select";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Check, Chevron } from "../design/icons.ts";
import { OpenInSight, showsAfresh } from "../design/open-in-sight.ts";
import {
  group,
  groupLabel,
  icon,
  item,
  itemIndicator,
  itemText,
  label,
  popup,
  positioner,
  separator,
  trigger,
  value,
} from "./select.css.ts";

export { Select } from "effect/ui/kit/Select";

/** What `Select`'s view gets: its parts, and its state as plain values. */
export type SelectParts = Component.Headless.Parts<typeof UiSelect.Select>;

/**
 * The `<div>` that names the trigger, indented to where the trigger's value starts. It takes
 * the size around it: put the trigger's on what holds both.
 */
export const SelectLabel = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "div", label, { override: options.style, part: select.label });

/**
 * The button that shows the selected label before a chevron: a field, which keeps the edge it
 * has under the pointer while the popup shows. `part` is another part the button goes through
 * first, as a field's `member`.
 */
export const SelectTrigger = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "trigger" | "value" | "icon" | "open" | "placeholder" | "disabled">,
  options: Recipe.Options<typeof trigger, "open" | "disabled"> & {
    readonly part?: Through<Msg, "button"> | undefined;
  } = {},
) =>
  Style.on(h, "button", trigger, {
    props: {
      size: options.size,
      open: select.open,
      invalid: options.invalid,
      disabled: select.disabled,
    },
    override: options.style,
    part: (element) => select.trigger(options.part === undefined ? element : options.part(element)),
  }).children(
    Style.on(h, "span", value, { props: { placeholder: select.placeholder }, part: select.value }),
    Style.on(h, "span", icon, { props: { open: select.open }, part: select.icon }).children(
      Chevron(h),
    ),
  );

/**
 * The layer effect/ui/kit places beside the trigger. Its place is not an override's to set. A key
 * on the trigger brings it into view as the list opens, unless the parts leave out `openMethod`.
 */
export const SelectPositioner = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "positioner"> &
    Partial<Pick<SelectParts, "openMethod" | "transitionStatus">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, {
    override: options.style,
    part: (element) => {
      const placed = select.positioner(element);

      return showsAfresh(select) ? placed.attr("data-anchor-hidden", undefined) : placed;
    },
  }).children(OpenInSight(h, { props: { openMethod: select.openMethod, opener: "trigger" } }));

/**
 * What `SelectPopup` and `SelectContent` take: the trigger's `size`, where the trigger was given
 * one, and an override. The popup scrolls, so `overflow` stays its own.
 */
export type SelectPopupOptions = Recipe.Options<typeof popup, "away" | "unscaled">;

// What the kit's state is to the popup's recipe, for the popup alone and in its positioner.
const popupProps = (
  select: Pick<SelectParts, "transitionStatus" | "side">,
  options: SelectPopupOptions,
) => ({
  size: options.size,
  away: select.transitionStatus !== null,
  unscaled: select.side === "none",
});

/**
 * The raised list, a popup's padding wider than the trigger on both sides, so each item is the
 * trigger's width. It fades and grows from the trigger and leaves faster. Laid over the trigger
 * it only fades: effect/ui/kit measures it on its first frame to put the selected item on the
 * trigger's value.
 */
export const SelectPopup = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "popup" | "transitionStatus" | "side">,
  options: SelectPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(select, options),
    override: options.style,
    part: select.popup,
  });

/** The popup in its positioner: chain the items on it. */
export const SelectContent = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "positioner" | "popup" | "transitionStatus" | "side"> &
    Partial<Pick<SelectParts, "openMethod">>,
  options: SelectPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(select, options),
    override: options.style,
    part: select.popup,
    wrap: (drawn) => SelectPositioner(h, select).children(drawn),
  });

/**
 * One option: its label, and a tick at its end while it is selected. Its shadow holds its focus
 * ring, so `boxShadow` is not an override's to set.
 */
export const SelectItem = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "item" | "itemText" | "itemIndicator" | "highlighted">,
  option: {
    readonly value: string;
    readonly label: string;
    readonly disabled?: boolean | undefined;
  },
  options: Recipe.Options<typeof item, "highlighted" | "disabled"> = {},
) => {
  const highlighted = select.highlighted === option.value;

  return Style.on(h, "div", item, {
    props: { highlighted, disabled: option.disabled },
    override: options.style,
    part: (element) => select.item({ element, value: option.value }),
  }).children(
    Style.on(h, "div", itemText, { part: select.itemText }).children(option.label),
    Style.on(h, "span", itemIndicator, {
      part: (element) => select.itemIndicator({ element, value: option.value }),
    })?.children(Check(h)),
  );
};

/** The `<div>` around the items under one heading. `name` is what its `SelectGroupLabel` takes. */
export const SelectGroup = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "group">,
  name: string,
  options: Recipe.Options<typeof group> = {},
) =>
  Style.on(h, "div", group, {
    override: options.style,
    part: (element) => select.group({ element, group: name }),
  });

/** The heading of a group of items. */
export const SelectGroupLabel = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "groupLabel">,
  name: string,
  options: Recipe.Options<typeof groupLabel> = {},
) =>
  Style.on(h, "div", groupLabel, {
    override: options.style,
    part: (element) => select.groupLabel({ element, group: name }),
  });

/** A hairline between items. */
export const SelectSeparator = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "separator">,
  options: Recipe.Options<typeof separator> = {},
) => Style.on(h, "div", separator, { override: options.style, part: select.separator });
