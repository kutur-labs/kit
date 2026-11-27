// The look Combobox and Autocomplete share: one engine of @effect/ui-kit draws the parts of both,
// so each module spreads this one into its own and adds the parts only it has.
import type { AutocompleteStyle } from "@kutur-kit/effect-ui-stylex";

import * as stylex from "@stylexjs/stylex";

import { color, fontSize, lineHeight, size, space } from "../tokens.stylex.ts";
import { base } from "./base.ts";
import { field } from "./field.ts";
import { list, option } from "./list.ts";
import { comboboxGroup, comboboxTrigger } from "./markers.stylex.ts";

export const styles = stylex.create({
  // The buttons lie over the input's end, so the input keeps its own edge and focus ring. They
  // stand on the group's last line, which holds the input also when chips wrap above it.
  inputGroup: { position: "relative", display: "inline-flex", alignItems: "flex-end" },
  // The Input's field, with room at its end for the buttons the group holds: one, or the clear
  // button and the trigger. The condition reads the group's own children, so it holds also where
  // @effect/ui-kit wraps the input in a `display: contents` span beside a hidden form input.
  // Among chips, the input takes a line of its own once less than its basis is left: twice the
  // two buttons and half a target, so that the input's middle, where a pointer aims, stays clear
  // of the buttons.
  input: {
    flexBasis: `calc(4 * ${size.control} + ${size.target})`,
    flexGrow: 1,
    minInlineSize: 0,
    paddingInlineEnd: {
      default: null,
      [stylex.when.ancestor(":has(> button:only-of-type)", comboboxGroup)]: size.control,
      [stylex.when.ancestor(":has(> button ~ button)", comboboxGroup)]: `calc(2 * ${size.control})`,
    },
  },
  // Out of the tab order, and it keeps focus in the input, so it takes no focus ring. A background
  // would cover the input's edge, so a hover turns the mark, drawn in color.muted, to the text
  // color.
  button: {
    position: "absolute",
    insetBlockEnd: 0,
    insetInlineEnd: 0,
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
    fontSize: fontSize.md,
    cursor: "pointer",
    [color.muted]: {
      default: null,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
  },
  // Before the trigger, where the group has one.
  clear: {
    insetInlineEnd: {
      default: 0,
      [stylex.when.anySibling(":is(button)", comboboxTrigger)]: size.control,
    },
  },
  // The chevron turns over while the popup shows. Take base.movement with it.
  icon: { transitionProperty: "rotate" },
  turned: { rotate: "180deg" },
  // A long label ends in an ellipsis rather than pushing the mark out.
  value: { minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  // A grid's row of items, side by side.
  row: { display: "flex", gap: space.xs },
  // A message of the app's under the list, such as a count. @effect/ui-kit keeps the element in
  // the page while it is empty, where it takes no room.
  status: {
    paddingBlock: { default: space.xs, ":empty": 0 },
    paddingInline: space.sm,
    color: color.muted,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.xs,
  },
});

type Disabled = Readonly<{ disabled: boolean }>;

const button = (state: Disabled) => [styles.button, state.disabled && base.disabledButton];

/**
 * The Input's field with the buttons over its end, and a raised list as wide as the field whose
 * highlighted item takes the subtle fill. Focus stays in the input, which shows the ring, so the
 * highlighted item shows its fill alone.
 */
export const comboboxLook = {
  inputGroup: [comboboxGroup, styles.inputGroup, field.wide],
  // field.control draws a read-only input as a well, from the `readonly` attribute.
  input: (state: Disabled) => [
    field.control,
    base.hoverEase,
    styles.input,
    base.focusRing,
    field.ring,
    state.disabled && base.disabled,
  ],
  trigger: (state: Disabled) => [comboboxTrigger, button(state)],
  icon: (state: Readonly<{ popupOpen: boolean }>) => [
    list.mark,
    styles.icon,
    base.movement,
    state.popupOpen && styles.turned,
  ],
  clear: (state: Disabled) => [button(state), styles.clear],
  label: field.label,
  popup: (state: Readonly<{ transitionStatus: "starting" | "ending" | null }>) => [
    base.panel,
    base.transition,
    list.items,
    state.transitionStatus !== null && base.closed,
  ],
  row: styles.row,
  item: option,
  groupLabel: list.heading,
  separator: [list.separator, base.borderFill],
  empty: list.empty,
  status: styles.status,
} satisfies AutocompleteStyle.Styles;
