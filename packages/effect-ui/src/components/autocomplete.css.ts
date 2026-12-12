// A style module: everything Autocomplete's elements can be drawn with, a recipe each, as
// Combobox's are. The text is free and the list only suggests ways to finish it, so nothing is
// selected: no chips and no ticks.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import {
  cleared,
  disabled,
  field,
  frame,
  layered,
  list,
  listBox,
  listText,
  motion,
  origin,
  sizes,
  surface,
  themes,
} from "../design/looks.css.ts";
import { layers } from "../design/tokens.css.ts";

export const parts = {
  // The frame's shadow holds its edge and its ring, and its inline padding is the caps'.
  inputGroup: Part.make("@kutur-kit/effect-ui/Autocomplete.inputGroup", Part.noFacts, {
    deny: ["boxShadow", "paddingInlineStart", "paddingInlineEnd"],
    tokens: [...themes, layers],
  }),
  clear: Part.make("@kutur-kit/effect-ui/Autocomplete.clear", Facts.clear, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // scrolls its items.
  popup: Part.make("@kutur-kit/effect-ui/Autocomplete.popup", Facts.popup, {
    deny: ["display", "overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  label: Part.make("@kutur-kit/effect-ui/Autocomplete.label", Part.noFacts, { tokens: themes }),
  input: Part.make("@kutur-kit/effect-ui/Autocomplete.input", Part.noFacts, { tokens: themes }),
  trigger: Part.make("@kutur-kit/effect-ui/Autocomplete.trigger", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  icon: Part.make("@kutur-kit/effect-ui/Autocomplete.icon", Part.noFacts, { tokens: themes }),
  positioner: Part.make("@kutur-kit/effect-ui/Autocomplete.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
  listGroup: Part.make("@kutur-kit/effect-ui/Autocomplete.listGroup", Part.noFacts, {
    tokens: themes,
  }),
  empty: Part.make("@kutur-kit/effect-ui/Autocomplete.empty", Part.noFacts, { tokens: themes }),
  status: Part.make("@kutur-kit/effect-ui/Autocomplete.status", Part.noFacts, { tokens: themes }),
  item: Part.make("@kutur-kit/effect-ui/Autocomplete.item", Part.noFacts, { tokens: themes }),
  itemText: Part.make("@kutur-kit/effect-ui/Autocomplete.itemText", Part.noFacts, {
    tokens: themes,
  }),
  group: Part.make("@kutur-kit/effect-ui/Autocomplete.group", Part.noFacts, { tokens: themes }),
  groupLabel: Part.make("@kutur-kit/effect-ui/Autocomplete.groupLabel", Part.noFacts, {
    tokens: themes,
  }),
  separator: Part.make("@kutur-kit/effect-ui/Autocomplete.separator", Part.noFacts, {
    tokens: themes,
  }),
  row: Part.make("@kutur-kit/effect-ui/Autocomplete.row", Part.noFacts, { tokens: themes }),
};

/** What names the input, the list and the popup, indented to where text starts. */
export const label = Recipe.make(parts.label, { base: field.label });

/**
 * The field: a frame around the input and its buttons, which the popup is placed against. It
 * keeps the edge it has under the pointer while the popup shows, and its ring while focus is
 * inside it.
 */
export const inputGroup = Recipe.make(parts.inputGroup, {
  base: frame.box,
  variants: {
    /** Left out, the size around the field, and `md` on a page. */
    size: Recipe.optional(sizes),
    open: Recipe.flag(),
    /** The value is wrong: the edge and the ring take the danger color. */
    invalid: Recipe.flag(frame.invalid),
    disabled: disabled,
  },
  compound: {
    // An open field keeps the edge it has under the pointer, unless its own says it is invalid.
    held: { when: { open: true, invalid: false }, look: frame.held },
  },
});

/** The `<input>`, which draws nothing of its own: the group is the field. */
export const input = Recipe.make(parts.input, { base: frame.input });

/** A clear button, before the trigger: hidden in its place while there is nothing to clear. */
export const clear = Recipe.make(parts.clear, { base: Look.merge(frame.button, cleared) });

/** The button in the end cap that shows or hides the whole list. */
export const trigger = Recipe.make(parts.trigger, { base: frame.button });

/** The box of the trigger's chevron, which turns over while the popup shows. */
export const icon = Recipe.make(parts.icon, {
  base: Look.merge(frame.mark, motion.turn),
  variants: { open: Recipe.flag(motion.turned) },
});

/** The layer effect/ui/kit places under the field. Its place is not an override's to set. */
export const positioner = Recipe.make(parts.positioner, { base: surface.topLayer });

/**
 * The raised panel, a popup's padding wider than the field on both sides, so an item's text
 * lies under the input's. It fades and grows from the field and leaves faster.
 */
export const popup = Recipe.make(parts.popup, {
  base: Look.merge(surface.raised, origin, motion.pop, listBox),
  variants: {
    /** The field's size, where the field was given one: an item is as tall as it inside. */
    size: Recipe.optional(sizes),
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.shrunk, motion.brisk)),
  },
});

export const listGroup = Recipe.make(parts.listGroup, { base: list.group });

/** What the popup says while no item matches. */
export const empty = Recipe.make(parts.empty, { base: listText.empty });

/** A message under the items, such as a count. */
export const status = Recipe.make(parts.status, { base: listText.status });

/** One suggestion. Focus stays in the input, so the highlighted item shows its fill alone. */
export const item = Recipe.make(parts.item, {
  base: list.item,
  variants: {
    highlighted: Recipe.flag(list.highlighted),
    disabled: disabled,
  },
});

export const itemText = Recipe.make(parts.itemText, { base: list.itemText });

export const group = Recipe.make(parts.group, { base: list.group });

export const groupLabel = Recipe.make(parts.groupLabel, { base: list.label });

export const separator = Recipe.make(parts.separator, { base: list.separator });

/** The items of one row of a grid, side by side. */
export const row = Recipe.make(parts.row, { base: list.row });
