// @effect/ui-kit's Tooltip, styled by the theme, with `restyle`.
import { Tooltip as UiTooltip } from "@effect/ui-kit/Tooltip";
import { TooltipStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { arrow, popup } from "./internal/popup.ts";
import { themed } from "./internal/themed.ts";
import { fontSize, lineHeight, radius, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A control's radius: radius.panel suits a panel around rounded items, and would round one line
  // of text into a pill. Positioned, for the arrow.
  popup: {
    position: "relative",
    maxInlineSize: "min(16rem, 100vw - 2rem)",
    borderRadius: radius.control,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
  },
});

// A small raised popup beside whatever the app makes the trigger, which takes no look: a tooltip
// describes a button, a link or a field that has its own. @effect/ui-kit gives a tooltip no
// transition status, so the popup plays an animation as it shows, and fades out while the
// positioner, the popover around it, stays shown.
const look = {
  positioner: (state) => [popup.kept, state.anchorHidden && popup.anchorHidden],
  popup: (state) => [
    base.panel,
    base.transition,
    styles.popup,
    popup.appears,
    !state.open && popup.gone,
    state.instant !== null && popup.instant,
  ],
  arrow,
} satisfies TooltipStyle.Styles;

// `Tooltip`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiTooltip<Msg, RV, RF>>[0],
  options: Parameters<typeof UiTooltip<Msg, RV, RF>>[1],
) => ReturnType<typeof UiTooltip<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<TooltipStyle.Styles>>(
  ...layers: TooltipStyle.Layers<List, [typeof look]>
): Call => TooltipStyle.styled(UiTooltip, look, ...layers);

/**
 * @effect/ui-kit's `Tooltip`, styled by the theme: call it in a view as you would `Tooltip`, and
 * keep `Tooltip` and `TooltipProvider` from `@effect/ui-kit` for what names the component and for
 * the provider, which draws nothing. The trigger takes no look: apply the part to a themed
 * button, as `Button(h, { element: tooltip.trigger(h.button) })`. The popup fades in and out
 * beside it. Draw `tooltip.arrow(h.div)` inside the popup for a diamond that points at the
 * trigger, and pass a `sideOffset` of 8 or more to leave it room.
 */
export const Tooltip = themed(restyle, {});
