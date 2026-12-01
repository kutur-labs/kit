import type { Size } from "./looks.ts";
import type { Select } from "@effect/ui-kit/Select";
// Select: the elements of @effect/ui-kit's Select, drawn. Each takes the view's `h` and the parts
// `Select` hands its view, applies its own part and returns the builder.
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Hideable, Not, Placed, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { Check, Chevron } from "./icons.ts";
import { control, focus, list, motion, sizes, surface, text, tones, variants } from "./looks.ts";
import { color, font } from "./tokens.stylex.ts";

export { Select } from "@effect/ui-kit/Select";

/** What `Select`'s view gets: its parts, and its state as plain values. */
export type SelectParts = Component.Headless.Parts<typeof Select>;

const s = stylex.create({
  // The value starts at the trigger's start and the chevron sits at its end. A field's weight
  // and a field's fill, not a button's: the pointer strengthens its edge and leaves the fill.
  trigger: {
    justifyContent: "space-between",
    minInlineSize: "10rem",
    backgroundColor: color.bg,
    fontWeight: font.regular,
  },
  // The edge it has under the pointer, kept while the popup shows.
  triggerOpen: { borderColor: color.toneEdgeStrong },
  // A long label ends in an ellipsis rather than pushing the chevron out.
  value: { minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis" },
  placeholder: { color: color.fgMuted },
  // The chevron turns over while the popup shows.
  icon: { transitionProperty: "rotate" },
  iconOpen: { rotate: "180deg" },
  // The one state the parts object does not carry: @effect/ui-kit learns from its mount that the
  // trigger is scrolled out of view and says so with this attribute alone. The popup would
  // otherwise point at nothing.
  positioner: { visibility: { default: null, ":is([data-anchor-hidden])": "hidden" } },
  // A popup with no highlighted item takes focus itself, and shows none.
  popup: { outlineStyle: "none" },
});

/** The `<div>` that names the trigger. */
export const SelectLabel = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "label">,
  options: Styled = {},
) => select.label(h.div.attrs(stylex.attrs(text.label, options.style)));

/**
 * The button that shows the selected label before a chevron: an outlined control, which keeps
 * the edge it has under the pointer while the popup shows. Pass `element` to stack another part
 * under it, as `field.member(h.button)`.
 */
export const SelectTrigger = <Msg, R = never>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "trigger" | "value" | "icon" | "open" | "placeholder" | "disabled">,
  options: Styled &
    Readonly<{
      /** `md` when left out. */
      size?: Size | undefined;
      element?:
        | Html.Element<Msg, R, Html.EventsOf<"button">, HTMLButtonElement, "button">
        | undefined;
    }> = {},
) =>
  select
    .trigger(
      (options.element ?? h.button).attrs(
        stylex.attrs(
          control.base,
          focus.ring,
          sizes[options.size ?? "md"],
          tones.neutral,
          variants.outline,
          s.trigger,
          select.open && s.triggerOpen,
          select.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    .children(
      select.value(h.span.attrs(stylex.attrs(s.value, select.placeholder && s.placeholder))),
      select
        .icon(h.span.attrs(stylex.attrs(list.mark, motion.move, s.icon, select.open && s.iconOpen)))
        .children(Chevron(h)),
    );

/** The layer @effect/ui-kit places beside the trigger. Its place is not a style's to set. */
export const SelectPositioner = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "positioner">,
  options: Styled<Placed> = {},
) => select.positioner(h.div.attrs(stylex.attrs(surface.topLayer, s.positioner, options.style)));

/** What `SelectPopup` and `SelectContent` take. The popup scrolls, so `overflow` stays its own. */
export type SelectPopupOptions = Styled<Hideable & Not<"overflow" | "overflowX" | "overflowY">>;

/**
 * The raised list. It fades and grows from the trigger and leaves faster. Laid over the trigger
 * it only fades: @effect/ui-kit measures it on its first frame to put the selected item on the
 * trigger's value.
 */
export const SelectPopup = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "popup" | "transitionStatus" | "side">,
  options: SelectPopupOptions = {},
) =>
  select.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        motion.pop,
        list.box,
        s.popup,
        select.transitionStatus !== null && motion.away,
        select.side === "none" && motion.unscaled,
        options.style,
      ),
    ),
  );

/** The popup in its positioner: chain the items on it. */
export const SelectContent = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "positioner" | "popup" | "transitionStatus" | "side">,
  options: SelectPopupOptions = {},
) =>
  SelectPopup(h, select, options).forward((popup) => SelectPositioner(h, select).children(popup));

/** One option: its label, and a tick at its end while it is selected. */
export const SelectItem = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "item" | "itemText" | "itemIndicator" | "highlighted">,
  item: Readonly<{ value: string; label: string; disabled?: boolean | undefined }>,
  options: Styled = {},
) => {
  const highlighted = select.highlighted === item.value;

  return select
    .item({
      element: h.div.attrs(
        stylex.attrs(
          list.item,
          focus.ring,
          focus.inside,
          highlighted && list.highlighted,
          item.disabled === true && control.disabled,
          options.style,
        ),
      ),
      value: item.value,
    })
    .children(
      select.itemText(h.div.attrs(stylex.attrs(list.itemText))).children(item.label),
      select
        .itemIndicator({
          element: h.span.attrs(stylex.attrs(list.mark, highlighted && list.markHighlighted)),
          value: item.value,
        })
        ?.children(Check(h)),
    );
};

/** The `<div>` around the items under one heading. `group` is the name its `SelectGroupLabel` takes. */
export const SelectGroup = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "group">,
  group: string,
  options: Styled = {},
) => select.group({ element: h.div.attrs(stylex.attrs(list.group, options.style)), group });

/** The heading of a group of items. */
export const SelectGroupLabel = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "groupLabel">,
  group: string,
  options: Styled = {},
) => select.groupLabel({ element: h.div.attrs(stylex.attrs(list.label, options.style)), group });

/** A hairline between items. */
export const SelectSeparator = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "separator">,
  options: Styled = {},
) => select.separator(h.div.attrs(stylex.attrs(list.separator, options.style)));
