// Styles the list looks share, so that Select, Combobox, Autocomplete and Menu draw their popups,
// items, group labels and separators alike.
import * as stylex from "@stylexjs/stylex";

import { color, fontSize, fontWeight, lineHeight, radius, size, space } from "../tokens.stylex.ts";
import { base } from "./base.ts";

export const list = stylex.create({
  // The popup that holds a list, with base.panel. At least as wide as the trigger or field it
  // opens from, whose width @effect/ui-kit's positioner writes as `--anchor-width`; base.panel
  // counts the padding and edge in that width, so the two line up. No taller than the room
  // @effect/ui-kit measures beside the anchor, and it scrolls what does not fit, without moving
  // the page at its ends. A popup with no highlighted item takes focus itself, and shows none.
  items: {
    minInlineSize: "var(--anchor-width)",
    maxBlockSize: "var(--available-height)",
    padding: space.xs,
    overflowY: "auto",
    overscrollBehavior: "contain",
    outlineStyle: "none",
  },
  // Take base.highlight with it: the fill fades out as the item stops being highlighted, and
  // list.activeItem shows it at once, from the keyboard too. In a Select and a Menu the
  // highlighted item has focus, so it draws the ring, inside its own box, where the popup does not
  // clip it: the fill alone is too faint to find. A pointer moves focus without matching
  // :focus-visible, so no ring follows it. Where focus stays in an input, as in a Combobox, the
  // fill is the only mark. It keeps its height in a popup that is a column, such as a Select's.
  // An item may be an <a>, as a Menu's link item, which would take the link's color and underline.
  item: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    gap: space.sm,
    minBlockSize: size.control,
    paddingInline: space.sm,
    borderRadius: radius.control,
    outlineColor: color.accent,
    outlineOffset: -2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    color: "inherit",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    textDecorationLine: "none",
    cursor: "pointer",
    userSelect: "none",
    transitionProperty: "background-color",
  },
  // The highlighted item. Forced colors drop the fill, so there it takes the system's selection
  // colors, as a native list's does: take base.systemColors with it. Its ring would vanish in a
  // fill of its own color, so there the ring takes the text's.
  activeItem: {
    backgroundColor: { default: color.subtle, "@media (forced-colors: active)": "Highlight" },
    outlineColor: { default: color.accent, "@media (forced-colors: active)": "HighlightText" },
    color: { default: "inherit", "@media (forced-colors: active)": "HighlightText" },
    transitionDuration: "0s",
  },
  // An item's label: it takes the room a mark at the item's end leaves.
  itemText: { flexGrow: 1, minInlineSize: 0 },
  // The element around a mark, such as a trigger's chevron or an item's tick: a box of its own, so
  // it can turn and the mark centres on the line.
  mark: { display: "inline-flex", flexShrink: 0 },
  // With list.mark, for a mark that follows an item's bare label: it stands at the item's end.
  atEnd: { marginInlineStart: "auto" },
  // More room above than below, so a heading reads with the items under it rather than those
  // above, which are another group's.
  heading: {
    flexShrink: 0,
    paddingBlockStart: space.sm,
    paddingBlockEnd: space.xs,
    paddingInline: space.sm,
    color: color.muted,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  // Runs across list.items' padding to the panel's edges. Takes its color from base.borderFill.
  // Like a heading, it keeps its height in a popup that is a column.
  separator: {
    flexShrink: 0,
    blockSize: 1,
    marginBlock: space.xs,
    marginInline: `calc(-1 * ${space.xs})`,
  },
  // What a list shows in place of its items, such as a Combobox's "no results". @effect/ui-kit
  // keeps that element in the page without children while there are items, as a live region, so
  // it takes room only once it holds the message.
  empty: {
    paddingBlock: { default: space.sm, ":empty": 0 },
    paddingInline: space.sm,
    color: color.muted,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
});

/** An item of a list, by the state every list's items share: Select's, Combobox's and Menu's. */
export const option = (state: Readonly<{ highlighted: boolean; disabled: boolean }>) => [
  list.item,
  base.highlight,
  state.highlighted && [list.activeItem, base.systemColors],
  state.disabled && base.disabled,
];
