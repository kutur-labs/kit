// A style module: everything Autocomplete's elements can be drawn with, a recipe each, as
// Combobox's are. The text is free and the list only suggests ways to finish it, so nothing is
// selected: no chips and no ticks.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import {
  control,
  field,
  cleared,
  frame,
  free,
  list,
  listBox,
  listText,
  motion,
  origin,
  positioned,
  ringed,
  sizes,
  surface,
  themes,
} from "../design/looks.css.ts";
import { layers } from "../design/tokens.css.ts";

const parts = {
  // The frame's shadow holds its edge and its ring, and its inline padding is the caps'.
  inputGroup: Part.make(Part.noFacts, {
    deny: ["boxShadow", "paddingInlineStart", "paddingInlineEnd"],
    tokens: [...themes, layers],
  }),
  clear: Part.make(Facts.clear, { deny: ["boxShadow"], tokens: [...themes, layers] }),
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // scrolls its items.
  popup: Part.make(Facts.popup, {
    deny: ["display", "overflowInline", "overflowBlock"],
    tokens: themes,
  }),
};

/** What names the input, the list and the popup, indented to where text starts. */
export const label = Recipe.make(free, { base: field.label });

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
    disabled: Recipe.flag(control.disabled),
  },
  compound: {
    // An open field keeps the edge it has under the pointer, unless its own says it is invalid.
    held: { when: { open: true, invalid: false }, look: frame.held },
  },
});

/** The `<input>`, which draws nothing of its own: the group is the field. */
export const input = Recipe.make(free, { base: frame.input });

/** A clear button, before the trigger: hidden in its place while there is nothing to clear. */
export const clear = Recipe.make(parts.clear, { base: Look.merge(frame.button, cleared) });

/** The button in the end cap that shows or hides the whole list. */
export const trigger = Recipe.make(ringed, { base: frame.button });

/** The box of the trigger's chevron, which turns over while the popup shows. */
export const icon = Recipe.make(free, {
  base: Look.merge(frame.mark, motion.move, motion.turn),
  variants: { open: Recipe.flag(motion.turned) },
});

/** The layer effect/ui/kit places under the field. Its place is not an override's to set. */
export const positioner = Recipe.make(positioned, { base: surface.topLayer });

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

export const listGroup = Recipe.make(free, { base: list.group });

/** What the popup says while no item matches. */
export const empty = Recipe.make(free, { base: listText.empty });

/** A message under the items, such as a count. */
export const status = Recipe.make(free, { base: listText.status });

/** One suggestion. Focus stays in the input, so the highlighted item shows its fill alone. */
export const item = Recipe.make(free, {
  base: list.item,
  variants: {
    highlighted: Recipe.flag(list.highlighted),
    disabled: Recipe.flag(control.disabled),
  },
});

export const itemText = Recipe.make(free, { base: list.itemText });

export const group = Recipe.make(free, { base: list.group });

export const groupLabel = Recipe.make(free, { base: list.label });

export const separator = Recipe.make(free, { base: list.separator });

/** The items of one row of a grid, side by side. */
export const row = Recipe.make(free, { base: list.row });
