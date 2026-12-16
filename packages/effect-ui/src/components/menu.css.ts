// A style module: everything Menu's elements can be drawn with, a recipe each. A raised list of
// actions beside its trigger, whose items are a Select's: the same surface, item, highlight and
// marks.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { rtl } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import {
  anchored,
  disabled,
  field,
  focus,
  list,
  listBox,
  motion,
  origin,
  sizes,
  surface,
  surfaces,
  themes,
  tones,
} from "../design/looks.css.ts";
import { color, layers, moves, size, space, time, type } from "../design/tokens.css.ts";

const placed = Facts.menuPopup.vars;

export const parts = {
  // effect/ui/kit says inline whether it takes the pointer.
  backdrop: Part.make("@kutur-kit/effect-ui/Menu.backdrop", Facts.menuBackdrop, { tokens: themes }),
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // scrolls its items.
  popup: Part.make("@kutur-kit/effect-ui/Menu.popup", Facts.menuPopup, {
    deny: ["display", "overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  // A shortcut stands at its item's end, a gap past the label.
  shortcut: Part.make("@kutur-kit/effect-ui/Menu.shortcut", Part.noFacts, {
    deny: ["marginInlineStart", "marginInlineEnd", "paddingInlineStart", "paddingInlineEnd"],
    tokens: themes,
  }),
  // The filter's shadow holds its focus ring, and its end padding is the clear button's room.
  input: Part.make("@kutur-kit/effect-ui/Menu.input", Part.noFacts, {
    deny: [
      "boxShadow",
      "paddingInlineStart",
      "paddingInlineEnd",
      "marginBlockStart",
      "marginBlockEnd",
    ],
    tokens: [...themes, layers],
  }),
  // An item's shadow holds its focus ring.
  item: Part.make("@kutur-kit/effect-ui/Menu.item", Facts.menuItem, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  // The items under a filter scroll.
  list: Part.make("@kutur-kit/effect-ui/Menu.list", Part.noFacts, {
    deny: ["overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  positioner: Part.make("@kutur-kit/effect-ui/Menu.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
  chevron: Part.make("@kutur-kit/effect-ui/Menu.chevron", Part.noFacts, { tokens: themes }),
  indicator: Part.make("@kutur-kit/effect-ui/Menu.indicator", Part.noFacts, { tokens: themes }),
  next: Part.make("@kutur-kit/effect-ui/Menu.next", Part.noFacts, { tokens: themes }),
  group: Part.make("@kutur-kit/effect-ui/Menu.group", Part.noFacts, { tokens: themes }),
  groupLabel: Part.make("@kutur-kit/effect-ui/Menu.groupLabel", Part.noFacts, { tokens: themes }),
  separator: Part.make("@kutur-kit/effect-ui/Menu.separator", Part.noFacts, { tokens: themes }),
  empty: Part.make("@kutur-kit/effect-ui/Menu.empty", Part.noFacts, { tokens: themes }),
};

/**
 * A manual popover under the positioner over the whole page, for a menu that should dim or
 * block it.
 */
export const backdrop = Recipe.make(parts.backdrop, { base: surface.topLayer });

/** The layer effect/ui/kit places beside the trigger. Its place is not an override's to set. */
export const positioner = Recipe.make(parts.positioner, {
  base: Look.merge(surface.topLayer, anchored),
});

/**
 * The raised list of actions, its padding hanging out of both sides of the trigger. It is as
 * wide as its trigger or 12rem, whichever is wider: a context menu opens at a point, which has
 * no width. A change effect/ui/kit marks as instant skips the fade.
 */
export const popup = Recipe.make(parts.popup, {
  base: Look.replace(
    Look.merge(surface.raised, origin, motion.pop, listBox),
    Look.merge(
      Look.make({
        minInlineSize: Css.max("12rem", Css.plus(placed.anchorWidth, Css.times(space.x1, 2))),
      }),
      Motion.transitions({
        rest: [
          Motion.fade("opacity", time.fast, time.out),
          Motion.move("scale", moves.fast, time.out),
        ],
        [Facts.menuPopup.states.instant]: [
          Motion.fade("opacity", "0s", time.out),
          Motion.move("scale", "0s", time.out),
        ],
      }),
    ),
  ),
  variants: {
    /**
     * The size of the items: `md` when left out, whatever the trigger's, so a menu of a small
     * toolbar or a menubar lists its actions at the size of the page's.
     */
    size: Recipe.withDefault(sizes, "md"),
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.shrunk, motion.brisk)),
  },
});

/** The override that positions a popup for `MenuClear`: `MenuPopup(h, menu, { style })`. */
export const holdsClear = Part.override(parts.popup, Look.make({ position: "relative" }));

/** A chevron for the end of a trigger's label, which turns over while the menu is open. */
export const chevron = Recipe.make(parts.chevron, {
  base: Look.merge(list.mark, motion.turn),
  variants: { open: Recipe.flag(motion.turned) },
});

const itemBase = Look.merge(list.item, focus.inside);

const itemVariants = {
  /** A destructive action: the danger color, and its tint where highlighted. */
  danger: Recipe.flag(tones.danger),
  highlighted: Recipe.flag(list.highlightedFocused),
  disabled: disabled,
};

// `danger` and `highlighted` both say what the item's color is, so each pair of them is a rule.
// A highlighted destructive action keeps its tone on the tone's tint. Forced colors drop the
// tint, so there it takes the system's selection pair, as every highlighted item does: the text
// color and the fill are set together, or one would be read against the other's default.
const dangerRules = {
  dangerous: {
    when: { danger: true, highlighted: false },
    look: Look.make({ color: color.toneInk }),
  },
  dangerHighlighted: {
    when: { danger: true, highlighted: true },
    look: Surface.own({
      label: "dangerHighlighted",
      fill: color.toneSoft,
      ink: color.toneInk,
      forced: Forced.pair("highlight"),
    }),
  },
} as const;

/**
 * An action. effect/ui/kit moves the highlight with the pointer and the arrow keys, so the item
 * has no hover look. Its shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const item = Recipe.make(parts.item, {
  base: itemBase,
  variants: itemVariants,
  compound: dangerRules,
});

/** An item that is a link: the popup's text color, and no underline. */
export const linkItem = Recipe.make(parts.item, {
  base: Look.merge(itemBase, Look.make({ color: color.fg, textDecorationLine: "none" })),
  variants: itemVariants,
  compound: dangerRules,
});

// A mark at an item's end, past its label.
const endMark = Look.merge(list.mark, Look.make({ marginInlineStart: "auto" }));

/** The tick of a checkbox item, the dot of a radio item. */
export const indicator = Recipe.make(parts.indicator, {
  base: endMark,
});

/**
 * The chevron of an item that opens a submenu. It points where the submenu opens: to the end of
 * the line.
 */
export const next = Recipe.make(parts.next, {
  base: Look.merge(endMark, Look.make({ scale: { [rtl]: Css.factors(-1, 1) } })),
});

/**
 * A keyboard shortcut at an item's end, quiet by its color and weight, in figures that keep one
 * width.
 */
export const shortcut = Recipe.make(parts.shortcut, {
  base: Look.make({
    marginInlineStart: "auto",
    paddingInlineStart: space.x4,
    color: color.fgMuted,
    fontFamily: type.sans,
    fontWeight: type.quiet,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "0.04em",
  }),
});

/** The items of one setting, or under one heading. */
export const group = Recipe.make(parts.group, { base: list.group });

/** The heading of a group: where the items' labels start, quiet by weight and color. */
export const groupLabel = Recipe.make(parts.groupLabel, { base: list.label });

/** A hairline between items, across the popup. */
export const separator = Recipe.make(parts.separator, { base: list.separator });

/**
 * The filter, first in the popup: a field, with the clear button's room at its end. It keeps
 * its own height in the column.
 */
export const input = Recipe.make(parts.input, {
  base: Look.merge(
    Look.replace(
      field.box,
      Look.make({ paddingInlineEnd: size.capText, marginBlockEnd: space.x1 }),
    ),
    Look.make({ flexShrink: 0, inlineSize: "100%" }),
  ),
});

/**
 * The button that empties the filter, over the end cap of the input: a square of the field's
 * height.
 */
export const clear = Look.merge(
  focus.ring,
  field.capButton,
  Look.make({
    // It lies over the field's end cap.
    on: [surfaces.field],
    position: "absolute",
    insetBlockStart: space.x1,
    insetInlineEnd: space.x1,
    display: "grid",
    placeItems: "center",
    inlineSize: size.height,
    blockSize: size.height,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderStyle: "none",
    lineHeight: "inherit",
    cursor: "pointer",
  }),
);

/** A menu with a filter: the input stays, and the items under it scroll. */
export const items = Recipe.make(parts.list, {
  base: Look.make({
    display: "flex",
    flexDirection: "column",
    minBlockSize: 0,
    overflowBlock: "auto",
  }),
});

/** What shows where no item matches the filter. */
export const empty = Recipe.make(parts.empty, {
  base: Look.make({
    paddingBlock: space.x2,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontWeight: type.quiet,
  }),
});
