// A style module: everything Combobox's elements can be drawn with, a recipe each. The input
// group is the field: the input, the chips of a combobox with `multiple`, the clear button and
// the trigger lie in it in a row.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { coarse, squircle } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import {
  cleared,
  disabled,
  field,
  focus,
  frame,
  layered,
  list,
  listBox,
  listText,
  motion,
  origin,
  segments,
  sizes,
  surface,
  surfaces,
  themes,
} from "../design/looks.css.ts";
import { focusColor, layers, radius, shadow, size, space } from "../design/tokens.css.ts";

export const parts = {
  // The frame's shadow holds its edge and its ring, and its inline padding is the caps'.
  inputGroup: Part.make("@kutur-kit/effect-ui/Combobox.inputGroup", Part.noFacts, {
    deny: ["boxShadow", "paddingInlineStart", "paddingInlineEnd"],
    tokens: [...themes, layers],
  }),
  clear: Part.make("@kutur-kit/effect-ui/Combobox.clear", Facts.clear, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // scrolls its items.
  popup: Part.make("@kutur-kit/effect-ui/Combobox.popup", Facts.popup, {
    deny: ["display", "overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  label: Part.make("@kutur-kit/effect-ui/Combobox.label", Part.noFacts, { tokens: themes }),
  input: Part.make("@kutur-kit/effect-ui/Combobox.input", Part.noFacts, { tokens: themes }),
  trigger: Part.make("@kutur-kit/effect-ui/Combobox.trigger", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  icon: Part.make("@kutur-kit/effect-ui/Combobox.icon", Part.noFacts, { tokens: themes }),
  chips: Part.make("@kutur-kit/effect-ui/Combobox.chips", Part.noFacts, { tokens: themes }),
  chip: Part.make("@kutur-kit/effect-ui/Combobox.chip", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  chipRemove: Part.make("@kutur-kit/effect-ui/Combobox.chipRemove", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  positioner: Part.make("@kutur-kit/effect-ui/Combobox.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
  listGroup: Part.make("@kutur-kit/effect-ui/Combobox.listGroup", Part.noFacts, { tokens: themes }),
  empty: Part.make("@kutur-kit/effect-ui/Combobox.empty", Part.noFacts, { tokens: themes }),
  status: Part.make("@kutur-kit/effect-ui/Combobox.status", Part.noFacts, { tokens: themes }),
  item: Part.make("@kutur-kit/effect-ui/Combobox.item", Part.noFacts, { tokens: themes }),
  itemText: Part.make("@kutur-kit/effect-ui/Combobox.itemText", Part.noFacts, { tokens: themes }),
  itemIndicator: Part.make("@kutur-kit/effect-ui/Combobox.itemIndicator", Part.noFacts, {
    tokens: themes,
  }),
  group: Part.make("@kutur-kit/effect-ui/Combobox.group", Part.noFacts, { tokens: themes }),
  groupLabel: Part.make("@kutur-kit/effect-ui/Combobox.groupLabel", Part.noFacts, {
    tokens: themes,
  }),
  separator: Part.make("@kutur-kit/effect-ui/Combobox.separator", Part.noFacts, { tokens: themes }),
  row: Part.make("@kutur-kit/effect-ui/Combobox.row", Part.noFacts, { tokens: themes }),
};

// A chip's height: the field's, less the frame's 4px padding around a line of chips.
const chipSize = Css.minus(size.height, Css.times(space.x1, 2));

// What a chip and its cross keep of a control's inline padding: the cap, less the frame's 4px.
const chipCap = Css.minus(size.cap, space.x1);

const insetCorner = Look.make({
  borderRadius: { rest: radius.inset, [squircle]: radius.insetSmooth },
});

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
    /** With chips, the frame holds them 4px off its edge, so a chip is concentric with its corner. */
    multiple: Recipe.flag(Look.make({ paddingInlineStart: space.x1, paddingInlineEnd: 0 })),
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
export const input = Recipe.make(parts.input, {
  base: frame.input,
  variants: {
    /**
     * Among chips, the input takes a line of its own once less than a few words' room is left.
     * Its text starts at the cap, where the label's does, while there are no chips before it.
     */
    chips: Recipe.flag(
      Look.make({ flexBasis: "4rem", blockSize: chipSize, paddingInline: chipCap }),
    ),
  },
});

/** A clear button, before the trigger: hidden in its place while there is nothing to clear. */
export const clear = Recipe.make(parts.clear, { base: Look.merge(frame.button, cleared) });

/** The button in the end cap that shows or hides the whole list. */
export const trigger = Recipe.make(parts.trigger, { base: frame.button });

/** The box of the trigger's chevron, which turns over while the popup shows. */
export const icon = Recipe.make(parts.icon, {
  base: Look.merge(frame.mark, motion.turn),
  variants: { open: Recipe.flag(motion.turned) },
});

/**
 * The chips and the input after them, on as many lines as they need, 4px apart, and 8px under
 * a finger, where a cross's 44px target would reach into the line above.
 */
export const chips = Recipe.make(parts.chips, {
  base: Look.make({
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    alignItems: "center",
    gap: { rest: space.x1, [coarse]: space.x2 },
    minInlineSize: 0,
    paddingBlock: space.x1,
  }),
});

/**
 * One value: a raised pill as tall as the line, its label at the cap from the field's edge. The
 * arrow keys move focus to it, so it takes the focus ring, inside it. Forced colors drop its
 * shadow, so there an outline inside the chip is its edge, and the ring while it has focus.
 */
// A chip's own fill: its remove button lies on it.
const chipFill = segments.raised;

export const chip = Recipe.make(parts.chip, {
  base: Look.merge(
    Look.replace(
      focus.inside,
      Look.merge(
        Token.theme(layers, { edge: shadow.edge }),
        Focus.inside({
          color: focusColor.ring,
          width: "2px",
          edge: Forced.edge({ color: "ButtonBorder", inside: true }),
        }),
      ),
    ),
    insetCorner,
    Look.merge(
      chipFill,
      Look.make({
        // It lies in the field.
        on: [surfaces.field],
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        minInlineSize: 0,
        blockSize: chipSize,
        paddingInlineStart: chipCap,
        paddingInlineEnd: 0,
        cornerShape: radius.curve,
        textWrapMode: "nowrap",
        cursor: "default",
      }),
    ),
  ),
});

/**
 * A square as tall as the chip at its end, with a cross. It is out of the tab order: Backspace
 * on the chip removes it from the keyboard.
 */
export const chipRemove = Recipe.make(parts.chipRemove, {
  base: Look.replace(
    frame.quiet,
    Look.merge(
      insetCorner,
      Look.make({
        on: [chipFill],
        minInlineSize: chipSize,
        minBlockSize: chipSize,
        paddingInline: 0,
      }),
    ),
  ),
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

/** One option. Focus stays in the input, so the highlighted item shows its fill alone. */
export const item = Recipe.make(parts.item, {
  base: list.item,
  variants: {
    highlighted: Recipe.flag(list.highlighted),
    disabled: disabled,
  },
});

export const itemText = Recipe.make(parts.itemText, { base: list.itemText });

export const itemIndicator = Recipe.make(parts.itemIndicator, {
  base: list.mark,
});

export const group = Recipe.make(parts.group, { base: list.group });

export const groupLabel = Recipe.make(parts.groupLabel, { base: list.label });

export const separator = Recipe.make(parts.separator, { base: list.separator });

/** The items of one row of a grid, side by side. */
export const row = Recipe.make(parts.row, { base: list.row });
