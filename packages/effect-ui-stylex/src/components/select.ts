// Select: the elements of effect/ui/kit's Select, drawn. Each takes the view's `h` and the parts
// `Select` hands its view, applies its own part and returns the builder.

import type { Size } from "../design/looks.ts";
import type { Hideable, Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Select from "effect/ui/kit/Select";

import * as stylex from "@stylexjs/stylex";

import { Check, Chevron } from "../design/icons.ts";
import { control, field, focus, list, motion, sizes, surface } from "../design/looks.ts";
import { color } from "../design/tokens.stylex.ts";

export { Select } from "effect/ui/kit/Select";

/** What `Select`'s view gets: its parts, and its state as plain values. */
export type SelectParts = Component.Headless.Parts<typeof Select.Select>;

const s = stylex.create({
  // A field that is pressed, not typed in: the value starts at its start cap and the chevron sits
  // in its end cap. It does not shrink under a press, as a button does.
  trigger: {
    justifyContent: "space-between",
    minInlineSize: "10rem",
    scale: null,
    textAlign: "start",
  },
  // A long label ends in an ellipsis rather than pushing the chevron out.
  value: { flexGrow: 1, minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis" },
  placeholder: { color: color.fgMuted },
  // The one state the parts object does not carry: effect/ui/kit learns from its mount that the
  // trigger is scrolled out of view and says so with this attribute alone. The popup would
  // otherwise point at nothing.
  positioner: { visibility: { default: null, ":is([data-anchor-hidden])": "hidden" } },
});

/**
 * The `<div>` that names the trigger, indented to where the trigger's value starts. It takes
 * the size around it: put the trigger's on what holds both, as `stylex.attrs(sizes.lg)`.
 */
export const SelectLabel = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "label">,
  options: Styled = {},
) => select.label(h.div.attrs(stylex.attrs(field.label, options.style)));

/**
 * The button that shows the selected label before a chevron: a field, which keeps the edge it
 * has under the pointer while the popup shows. Pass `element` to stack another part under it, as
 * `field.member(h.button)`.
 */
export const SelectTrigger = <Msg, R = never>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "trigger" | "value" | "icon" | "open" | "placeholder" | "disabled">,
  options: Styled<Not<"boxShadow">> &
    Readonly<{
      /** Left out, the size around the trigger, and `md` on a page. */
      size?: Size | undefined;
      /** The field's value is wrong: `field.invalid`, where a `Field` holds the trigger. */
      invalid?: boolean | undefined;
      element?:
        | Html.Element<Msg, R, Html.EventsOf<"button">, HTMLButtonElement, "button">
        | undefined;
    }> = {},
) =>
  select
    .trigger(
      (options.element ?? h.button).attrs(
        stylex.attrs(
          focus.ring,
          control.base,
          options.size !== undefined && sizes[options.size],
          field.box,
          s.trigger,
          select.open && field.held,
          options.invalid === true && field.invalid,
          select.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    .children(
      select.value(h.span.attrs(stylex.attrs(s.value, select.placeholder && s.placeholder))),
      select
        .icon(
          h.span.attrs(
            stylex.attrs(list.mark, motion.move, motion.turn, select.open && motion.turned),
          ),
        )
        .children(Chevron(h)),
    );

/** The layer effect/ui/kit places beside the trigger. Its place is not a style's to set. */
export const SelectPositioner = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "positioner">,
  options: Styled<Placed> = {},
) => select.positioner(h.div.attrs(stylex.attrs(surface.topLayer, s.positioner, options.style)));

/** What `SelectPopup` and `SelectContent` take. The popup scrolls, so `overflow` stays its own. */
export type SelectPopupOptions = Styled<Hideable & Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /** The trigger's size, where the trigger was given one: an item is as tall as it inside. */
    size?: Size | undefined;
  }>;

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
  select.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        motion.pop,
        list.box,
        options.size !== undefined && sizes[options.size],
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

/**
 * One option: its label, and a tick at its end while it is selected. Its shadow holds its focus
 * ring, so `boxShadow` is not a style's to set.
 */
export const SelectItem = <Msg>(
  h: Html.H<Msg>,
  select: Pick<SelectParts, "item" | "itemText" | "itemIndicator" | "highlighted">,
  item: Readonly<{ value: string; label: string; disabled?: boolean | undefined }>,
  options: Styled<Not<"boxShadow">> = {},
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
