// @effect/ui-kit's Select, styled by the theme, with `restyle`, `chevron` and `tick`.
import { Select as UiSelect } from "@effect/ui-kit/Select";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { list, option } from "./internal/list.ts";
import { chevron, tick, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, lineHeight, radius } from "./tokens.stylex.ts";

// A scroll arrow is one large line tall under any pointer. It is no target: resting on it scrolls,
// and @effect/ui-kit shows none for a select opened by touch.
const scrollArrowSize = lineHeight.lg;

const styles = stylex.create({
  // The value starts at the trigger's start and the chevron sits at its end.
  trigger: { justifyContent: "space-between" },
  // A long label ends in an ellipsis rather than pushing the chevron out.
  value: { minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  // Muted, as a field's placeholder is.
  placeholder: { color: color.muted },
  // The chevron turns over while the popup shows. Take base.movement with it.
  icon: { transitionProperty: "rotate" },
  turned: { rotate: "180deg" },
  // The containing block of the scroll arrows. A column, so that a list inside takes the room
  // the popup has and scrolls in its place. Whichever of the two scrolls keeps an item that the
  // browser scrolls into view, such as on focus, clear of the arrows.
  popup: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    scrollPaddingBlock: scrollArrowSize,
  },
  // Laid over the trigger, the popup fades and does not scale. @effect/ui-kit measures it on its
  // first frame to put the selected item on the trigger's value, and sets the scale aside inline
  // for that, which a transition that has started does not follow: the popup would be off the
  // value by what was left of the scale.
  unscaled: { scale: "none" },
  list: {
    minBlockSize: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollPaddingBlock: scrollArrowSize,
  },
  // A strip over the list's edge that scrolls it while the pointer rests there. In the surface
  // color, so the items scroll away under it, with the popup's corners on its outer edge.
  // @effect/ui-kit takes it away once the list has reached that end.
  scrollArrow: {
    insetInline: 0,
    zIndex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    blockSize: scrollArrowSize,
    backgroundColor: color.surface,
    cursor: "default",
  },
  // The up arrow is the down arrow turned over, its chevron and its corners with it.
  up: { insetBlockStart: 0, rotate: "180deg" },
  down: { insetBlockEnd: 0 },
  scrollArrowCorners: { borderEndStartRadius: radius.panel, borderEndEndRadius: radius.panel },
  // An arrow that `keepMounted` keeps drawn while the list cannot scroll its way.
  hidden: { visibility: "hidden" },
});

const scrollArrow = (state: SelectStyle.ScrollArrowState) => [
  styles.scrollArrow,
  styles.scrollArrowCorners,
  state.direction === "up" ? styles.up : styles.down,
  !state.visible && styles.hidden,
];

// A button with a field's edge that shows the selected label before a chevron, and a raised list
// whose highlighted item takes the subtle fill and whose selected items end in a tick.
const look = {
  label: field.label,
  trigger: (state) => [
    base.button,
    field.button,
    field.wide,
    field.trigger,
    styles.trigger,
    base.focusRing,
    field.ring,
    state.disabled && base.disabledButton,
  ],
  value: (state) => [styles.value, state.placeholder && styles.placeholder],
  icon: (state) => [list.mark, styles.icon, base.movement, state.popupOpen && styles.turned],
  popup: (state) => [
    base.panel,
    base.transition,
    list.items,
    styles.popup,
    state.transitionStatus !== null && base.closed,
    state.side === "none" && styles.unscaled,
  ],
  list: styles.list,
  item: option,
  itemText: list.itemText,
  itemIndicator: list.mark,
  groupLabel: list.heading,
  separator: [list.separator, base.borderFill],
  scrollUpArrow: scrollArrow,
  scrollDownArrow: scrollArrow,
} satisfies SelectStyle.Styles;

// `Select`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiSelect<Msg, RV, RF>>[0],
  options: Parameters<typeof UiSelect<Msg, RV, RF>>[1],
) => ReturnType<typeof UiSelect<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<SelectStyle.Styles>>(
  ...layers: SelectStyle.Layers<List, [typeof look]>
): Call => SelectStyle.styled(UiSelect, look, ...layers);

/**
 * @effect/ui-kit's `Select`, styled by the theme: call it in a view as you would `Select`, and
 * keep `Select` from `@effect/ui-kit` for what names the component. Draw `select.value(h.span)`
 * and `select.icon(h.span)` inside the trigger, and `select.itemText(h.div)` before
 * `select.itemIndicator(...)` inside each item. The popup fades in and out, and @effect/ui-kit
 * closes the select when its transition ends.
 */
export const Select = themed(restyle, {
  /**
   * A chevron that points down, for `select.icon`, which turns it over while the popup shows:
   * `select.icon(h.span).children(Select.chevron(h))`. Also for the two scroll arrows, of which
   * the upper one turns it.
   */
  chevron: <Msg>(h: Draws<Msg>) => chevron(h, false),
  /**
   * A tick, for the indicator of a selected item:
   * `select.itemIndicator({ element: h.span, value })?.children(Select.tick(h))`.
   */
  tick: <Msg>(h: Draws<Msg>) => tick(h, true),
});
