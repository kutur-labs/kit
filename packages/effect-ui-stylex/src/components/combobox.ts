// Combobox: the elements of effect/ui/kit's Combobox, drawn. Each takes the view's `h` and the
// parts `Combobox` hands its view, applies its own part and returns the builder. The input group
// is the field: the input, the chips of a combobox with `multiple`, the clear button and the
// trigger lie in it in a row.

import type { Size } from "../design/looks.ts";
import type { Hideable, Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Combobox from "effect/ui/kit/Combobox";

import * as stylex from "@stylexjs/stylex";

import { Check, Chevron, Cross } from "../design/icons.ts";
import {
  control,
  field,
  focus,
  frame,
  list,
  listText,
  motion,
  sizes,
  surface,
} from "../design/looks.ts";
import { color, layers, radius, shadow, size, space } from "../design/tokens.stylex.ts";
import { buttonStyles } from "./button.ts";

export { Combobox } from "effect/ui/kit/Combobox";

/** What `Combobox`'s view gets: its parts, and its state as plain values. */
export type ComboboxParts = Component.Headless.Parts<typeof Combobox.Combobox>;

// A chip's height: the field's, less the frame's 4px padding around a line of chips.
const chip = `calc(${size.height} - 2 * ${space.x1})`;

const s = stylex.create({
  // With chips, the frame holds them 4px off its edge, so a chip is concentric with its corner.
  multiple: { paddingInline: `${space.x1} 0` },
  // The chips and the input after them, on as many lines as they need, 4px apart, and 8px under a
  // finger, where a cross's 44px target would reach into the line above.
  chips: {
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    alignItems: "center",
    gap: { default: space.x1, "@media (pointer: coarse)": space.x2 },
    minInlineSize: 0,
    paddingBlock: space.x1,
  },
  // Among chips, the input takes a line of its own once less than a few words' room is left. Its
  // text starts at the cap, where the label's does, while there are no chips before it.
  chipInput: {
    flexBasis: "4rem",
    blockSize: chip,
    paddingInline: `calc(${size.cap} - ${space.x1})`,
  },
  // One value: a raised pill as tall as the line, its label at the cap from the field's edge. The
  // arrow keys move focus to it, so it takes the focus ring, inside it.
  chip: {
    [layers.edge]: shadow.edge,
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    minInlineSize: 0,
    blockSize: chip,
    paddingInline: `calc(${size.cap} - ${space.x1}) 0`,
    borderRadius: {
      default: radius.inset,
      "@supports (corner-shape: squircle)": radius.insetSmooth,
    },
    cornerShape: radius.curve,
    // Forced colors drop the shadow, so there an outline inside the chip is its edge, and the
    // ring, inside it, while it has focus.
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "ButtonBorder", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: -2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": -2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: color.control,
    color: color.fg,
    whiteSpace: "nowrap",
    cursor: "default",
  },
  // A square as tall as the chip at its end, with a cross. It is out of the tab order: Backspace
  // on the chip removes it from the keyboard.
  chipRemove: {
    minInlineSize: chip,
    minBlockSize: chip,
    paddingInline: 0,
    borderRadius: {
      default: radius.inset,
      "@supports (corner-shape: squircle)": radius.insetSmooth,
    },
    backgroundColor: "transparent",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
});

/**
 * The `<div>` that names the input, the list and the popup, indented to where text starts. Call
 * it before `ComboboxInput`: effect/ui/kit names the input by a label drawn before it.
 */
export const ComboboxLabel = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "label">,
  options: Styled = {},
) => combobox.label(h.div.attrs(stylex.attrs(field.label, options.style)));

/**
 * The field: a `<div>` around the input and its buttons, which the popup is placed against. Chain
 * the input, or `ComboboxChips` around it, then `ComboboxClear` and `ComboboxTrigger`. It keeps
 * the edge it has under the pointer while the popup shows, and its ring while focus is inside it.
 */
export const ComboboxInputGroup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "inputGroup" | "open" | "disabled" | "multiple">,
  options: Styled<Not<"boxShadow" | "paddingInline">> &
    Readonly<{
      /** Left out, the size around the field, and `md` on a page. */
      size?: Size | undefined;
      /** The value is wrong: the edge and the ring take the danger color. */
      invalid?: boolean | undefined;
    }> = {},
) =>
  combobox.inputGroup(
    h.div.attrs(
      stylex.attrs(
        frame.box,
        options.size !== undefined && sizes[options.size],
        combobox.multiple && s.multiple,
        combobox.open && frame.held,
        options.invalid === true && frame.invalid,
        combobox.disabled && control.disabled,
        options.style,
      ),
    ),
  );

/**
 * The `<input>`, which draws nothing of its own: the group is the field. Pass a `Field`'s control
 * as `element`, as `field.control(h.input)`. It is keyed, so it stays the element it was, and
 * keeps its focus, as chips come and go before it.
 */
export const ComboboxInput = <Msg, R = never>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "input" | "multiple">,
  options: Styled &
    Readonly<{
      element?:
        | Html.VoidElement<Msg, R, Html.EventsOf<"input">, HTMLInputElement, "input">
        | undefined;
    }> = {},
) =>
  combobox.input(
    (options.element ?? h.input)
      .key("input")
      .attrs(stylex.attrs(frame.input, combobox.multiple && s.chipInput, options.style)),
  );

/**
 * A button with a cross that empties the input and the value, before the trigger. It is always
 * drawn, and hidden while there is nothing to clear, so the text's room does not change. Its
 * name is `label`, or "Clear".
 */
export const ComboboxClear = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "clear">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  combobox
    .clear({
      element: h.button.attrs({
        "aria-label": options.label,
        ...stylex.attrs(
          buttonStyles({ variant: "ghost", icon: "only" }),
          frame.button,
          frame.clear,
        ),
      }),
      keepMounted: true,
    })
    ?.children(Cross(h));

/**
 * The button in the end cap that shows or hides the whole list, with a chevron that turns over
 * while the popup shows. Its name is `label`, or "Open popup".
 */
export const ComboboxTrigger = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "trigger" | "icon" | "open">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  combobox
    .trigger(
      h.button.attrs({
        "aria-label": options.label,
        ...stylex.attrs(buttonStyles({ variant: "ghost", icon: "only" }), frame.button),
      }),
    )
    .children(
      combobox
        .icon(
          h.span.attrs(
            stylex.attrs(frame.mark, motion.move, motion.turn, combobox.open && motion.turned),
          ),
        )
        .children(Chevron(h)),
    );

/** The `<div>` around the chips and the input, with `multiple`. Chain the chips, then the input. */
export const ComboboxChips = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chips">,
  options: Styled = {},
) => combobox.chips(h.div.attrs(stylex.attrs(s.chips, options.style)));

/**
 * The cross at a chip's end that removes its value. `ComboboxChip` draws it; draw it yourself
 * for a chip of your own.
 */
export const ComboboxChipRemove = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chipRemove">,
  item: Readonly<{ value: string; label: string }>,
  options: Styled<Not<"boxShadow">> = {},
) =>
  combobox
    .chipRemove({
      element: h.button.attrs({
        "aria-label": `Remove ${item.label}`,
        ...stylex.attrs(
          buttonStyles({ variant: "ghost", icon: "only" }),
          s.chipRemove,
          options.style,
        ),
      }),
      value: item.value,
    })
    .children(Cross(h));

/** One selected value: its label, and a cross that removes it, named "Remove" and the label. */
export const ComboboxChip = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chip" | "chipRemove">,
  item: Readonly<{ value: string; label: string }>,
  options: Styled<Not<"boxShadow">> = {},
) =>
  combobox
    .chip({
      element: h.div.attrs(stylex.attrs(focus.ring, focus.inside, s.chip, options.style)),
      value: item.value,
    })
    .children(item.label, ComboboxChipRemove(h, combobox, item));

/** The layer effect/ui/kit places under the field. Its place is not a style's to set. */
export const ComboboxPositioner = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "positioner">,
  options: Styled<Placed> = {},
) => combobox.positioner(h.div.attrs(stylex.attrs(surface.topLayer, options.style)));

/** What `ComboboxPopup` and `ComboboxContent` take. The popup scrolls, so `overflow` stays its own. */
export type ComboboxPopupOptions = Styled<Hideable & Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /** The field's size, where the field was given one: an item is as tall as it inside. */
    size?: Size | undefined;
  }>;

/**
 * The raised panel, a popup's padding wider than the field on both sides, so an item's text lies
 * under the input's. It fades and grows from the field and leaves faster.
 */
export const ComboboxPopup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "popup" | "transitionStatus">,
  options: ComboboxPopupOptions = {},
) =>
  combobox.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        motion.pop,
        list.box,
        options.size !== undefined && sizes[options.size],
        combobox.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/** The popup in its positioner: chain `ComboboxEmpty`, `ComboboxList` and `ComboboxStatus` on it. */
export const ComboboxContent = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "positioner" | "popup" | "transitionStatus">,
  options: ComboboxPopupOptions = {},
) =>
  ComboboxPopup(h, combobox, options).forward((popup) =>
    ComboboxPositioner(h, combobox).children(popup),
  );

/** The `<div>` around the items. */
export const ComboboxList = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "list">,
  options: Styled = {},
) => combobox.list(h.div.attrs(stylex.attrs(list.group, options.style)));

/** What the popup says while no item matches. Chain the message: it shows only then. */
export const ComboboxEmpty = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "empty">,
  options: Styled = {},
) => combobox.empty(h.div.attrs(stylex.attrs(listText.empty, options.style)));

/** A live region under the items for a message, such as a count. */
export const ComboboxStatus = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "status">,
  options: Styled = {},
) => combobox.status(h.div.attrs(stylex.attrs(listText.status, options.style)));

/**
 * One option: its label, and a tick at its end while it is selected. Focus stays in the input,
 * so the highlighted item shows its fill alone.
 */
export const ComboboxItem = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "item" | "itemIndicator" | "highlighted">,
  item: Readonly<{ value: string; label: string; disabled?: boolean | undefined }>,
  options: Styled = {},
) => {
  const highlighted = combobox.highlighted === item.value;

  return combobox
    .item({
      element: h.div.attrs(
        stylex.attrs(
          list.item,
          highlighted && list.highlighted,
          item.disabled === true && control.disabled,
          options.style,
        ),
      ),
      value: item.value,
    })
    .children(
      h.span.attrs(stylex.attrs(list.itemText)).children(item.label),
      combobox
        .itemIndicator({
          element: h.span.attrs(stylex.attrs(list.mark, highlighted && list.markHighlighted)),
          value: item.value,
        })
        ?.children(Check(h)),
    );
};

/** The `<div>` around the items under one heading. `group` is the items' `group`. */
export const ComboboxGroup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "group">,
  group: string,
  options: Styled = {},
) => combobox.group({ element: h.div.attrs(stylex.attrs(list.group, options.style)), group });

/** The heading of a group of items. */
export const ComboboxGroupLabel = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "groupLabel">,
  group: string,
  options: Styled = {},
) => combobox.groupLabel({ element: h.div.attrs(stylex.attrs(list.label, options.style)), group });

/** A hairline between items. */
export const ComboboxSeparator = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "separator">,
  options: Styled = {},
) => combobox.separator(h.div.attrs(stylex.attrs(list.separator, options.style)));

/** A row of items side by side, with `grid`. */
export const ComboboxRow = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "row">,
  options: Styled = {},
) => combobox.row(h.div.attrs(stylex.attrs(list.row, options.style)));
