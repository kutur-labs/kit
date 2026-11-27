// @effect/ui-kit's Popover and PopoverTrigger, styled by the theme, with `restyle`.
import { Popover as UiPopover, PopoverTrigger as UiPopoverTrigger } from "@effect/ui-kit/Popover";
import { PopoverStyle, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { arrow, popup } from "./internal/popup.ts";
import { themed } from "./internal/themed.ts";
import { fontSize, fontWeight, lineHeight } from "./tokens.stylex.ts";

const styles = stylex.create({
  // Usually an <h2>, whose margin the browser sets. As large as the popup's text, so it reads as
  // the popup's name and not as a page heading.
  title: {
    margin: 0,
    fontSize: fontSize.md,
    fontWeight: fontWeight.strong,
    lineHeight: lineHeight.md,
  },
});

// A trigger and a raised popup that grows from it, with a diamond for an arrow. The trigger and
// each close button take the look of the theme's Button. The backdrop takes no look: a popover
// dims nothing.
const look = {
  trigger: (state) => [base.button, base.focusRing, state.disabled && base.disabledButton],
  positioner: (state) => state.anchorHidden && popup.anchorHidden,
  popup: (state) => [
    base.panel,
    base.transition,
    popup.panel,
    state.transitionStatus !== null && base.closed,
    state.instant !== null && popup.instant,
  ],
  arrow,
  title: styles.title,
  description: field.description,
  close: [base.button, base.focusRing],
} satisfies PopoverStyle.Styles;

// `Popover`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiPopover<Msg, RV, RF>>[0],
  options: Parameters<typeof UiPopover<Msg, RV, RF>>[1],
) => ReturnType<typeof UiPopover<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<PopoverStyle.Styles>>(
  ...layers: PopoverStyle.Layers<List, [typeof look]>
): Call => PopoverStyle.styled(UiPopover, look, ...layers);

const restyleTrigger = <const List extends ReadonlyArray<PopoverStyle.Styles>>(
  ...layers: PopoverStyle.Layers<List, [typeof look]>
): Styled<typeof UiPopoverTrigger> => PopoverStyle.styledTrigger(UiPopoverTrigger, look, ...layers);

/**
 * @effect/ui-kit's `Popover`, styled by the theme: call it in a view as you would `Popover`, and
 * keep `Popover` from `@effect/ui-kit` for what names the component. The popup fades in and out,
 * growing from its trigger. Draw `popover.arrow(h.div)` inside the popup for a diamond that
 * points at the trigger, and pass a `sideOffset` of 8 or more to leave it room.
 */
export const Popover = themed(restyle, {});

/**
 * @effect/ui-kit's `PopoverTrigger`, the button that opens a popover drawn somewhere else, with
 * the look of the themed popover's own trigger: call it as you would `PopoverTrigger`. Its
 * `restyle` takes the styles objects `Popover.restyle` takes and reads their `trigger`.
 */
export const PopoverTrigger = themed(restyleTrigger, {});
