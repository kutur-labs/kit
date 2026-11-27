// @effect/ui-kit's Combobox, styled by the theme, with `restyle`, `chevron`, `cross` and `tick`.
import { Combobox as UiCombobox } from "@effect/ui-kit/Combobox";
import { ComboboxStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { comboboxLook, styles as shared } from "./internal/combobox-look.ts";
import { list } from "./internal/list.ts";
import { chevron, close, tick, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, radius, size, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The chips of a combobox with `multiple`, before the input and on as many lines as they need.
  chips: {
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.xs,
    minInlineSize: 0,
  },
  // One selected value: as tall as the input beside it, on the subtle fill within a hairline,
  // which forced colors draw. The arrow keys move focus to it, so it takes the focus ring.
  chip: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    gap: space.xs,
    minBlockSize: size.control,
    paddingInlineStart: space.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.control,
    backgroundColor: color.subtle,
    color: color.text,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    cursor: "default",
  },
  // A size.target square at the chip's end with an X, which a hover turns to the text color. Out
  // of the tab order: Backspace on the chip removes it from the keyboard. Under a finger the
  // target is as tall as the chip, so it lies over the chip's edge and does not stretch it. Its
  // corners stay square: round ones would take them from the pointer.
  chipRemove: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    inlineSize: size.target,
    blockSize: size.target,
    marginBlock: -1,
    padding: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    color: {
      default: color.muted,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
    cursor: "pointer",
  },
  // Muted, as a field's placeholder is.
  placeholder: { color: color.muted },
});

// The look Combobox shares with Autocomplete, and the parts that show what is selected: the chips
// of a combobox with `multiple`, the tick at the end of a selected item, and the trigger's value.
const look = {
  ...comboboxLook,
  chips: styles.chips,
  chip: (state) => [styles.chip, base.focusRing, state.disabled && base.disabled],
  chipRemove: (state) => [styles.chipRemove, state.disabled && base.disabledButton],
  value: (state) => [shared.value, state.placeholder && styles.placeholder],
  itemIndicator: [list.mark, list.atEnd],
} satisfies ComboboxStyle.Styles;

// `Combobox`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiCombobox<Msg, RV, RF>>[0],
  options: Parameters<typeof UiCombobox<Msg, RV, RF>>[1],
) => ReturnType<typeof UiCombobox<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ComboboxStyle.Styles>>(
  ...layers: ComboboxStyle.Layers<List, [typeof look]>
): Call => ComboboxStyle.styled(UiCombobox, look, ...layers);

/**
 * @effect/ui-kit's `Combobox`, styled by the theme: call it in a view as you would `Combobox`,
 * and keep `Combobox` from `@effect/ui-kit` for what names the component. Draw the input inside
 * `combobox.inputGroup(h.div)`, followed by the clear button, the trigger or both: they lie over
 * the input's end, which leaves room for them. The popup fades in and out, and @effect/ui-kit
 * closes the combobox when its transition ends.
 */
export const Combobox = themed(restyle, {
  /**
   * A chevron that points down, for `combobox.icon` inside the trigger, which turns it over while
   * the popup shows: `combobox.icon(h.span).children(Combobox.chevron(h))`.
   */
  chevron: <Msg>(h: Draws<Msg>) => chevron(h, false),
  /**
   * An X, for the clear button and for a chip's remove button:
   * `combobox.clear({ element: h.button })?.children(Combobox.cross(h))`.
   */
  cross: <Msg>(h: Draws<Msg>) => close(h),
  /**
   * A tick, for the indicator of a selected item, which stands at the item's end:
   * `combobox.itemIndicator({ element: h.span, value })?.children(Combobox.tick(h))`.
   */
  tick: <Msg>(h: Draws<Msg>) => tick(h, true),
});
