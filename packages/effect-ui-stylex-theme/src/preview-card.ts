// @effect/ui-kit's PreviewCard and PreviewCardTrigger, styled by the theme, with `restyle`.
import {
  PreviewCard as UiPreviewCard,
  PreviewCardTrigger as UiPreviewCardTrigger,
} from "@effect/ui-kit/PreviewCard";
import { PreviewCardStyle, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { arrow, popup } from "./internal/popup.ts";
import { themed } from "./internal/themed.ts";
import { color, radius } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A link in running text: it keeps the text's color and font, and its underline, in
  // color.control at rest, tells it from the text around it. The radius rounds the focus ring.
  link: {
    borderRadius: radius.control,
    color: "inherit",
    textDecorationColor: {
      default: color.control,
      ":hover": { default: null, "@media (hover: hover)": "currentColor" },
    },
    textDecorationLine: "underline",
    textUnderlineOffset: "0.2em",
    transitionProperty: "text-decoration-color",
  },
  // The link whose card shows keeps its hover look, the pointer being on the card by then.
  previewed: { textDecorationColor: "currentColor" },
});

// An underlined link and a raised card that grows from it, with a diamond for an arrow. The
// backdrop takes no look: a card dims nothing and takes no press.
const look = {
  trigger: (state) => [
    styles.link,
    base.hoverEase,
    base.focusRing,
    state.popupOpen && styles.previewed,
  ],
  positioner: (state) => state.anchorHidden && popup.anchorHidden,
  popup: (state) => [
    base.panel,
    base.transition,
    popup.panel,
    state.transitionStatus !== null && base.closed,
    state.instant !== null && popup.instant,
  ],
  arrow,
} satisfies PreviewCardStyle.Styles;

// `PreviewCard`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiPreviewCard<Msg, RV, RF>>[0],
  options: Parameters<typeof UiPreviewCard<Msg, RV, RF>>[1],
) => ReturnType<typeof UiPreviewCard<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<PreviewCardStyle.Styles>>(
  ...layers: PreviewCardStyle.Layers<List, [typeof look]>
): Call => PreviewCardStyle.styled(UiPreviewCard, look, ...layers);

const restyleTrigger = <const List extends ReadonlyArray<PreviewCardStyle.Styles>>(
  ...layers: PreviewCardStyle.Layers<List, [typeof look]>
): Styled<typeof UiPreviewCardTrigger> =>
  PreviewCardStyle.styledTrigger(UiPreviewCardTrigger, look, ...layers);

/**
 * @effect/ui-kit's `PreviewCard`, styled by the theme: call it in a view as you would
 * `PreviewCard`, and keep `PreviewCard` from `@effect/ui-kit` for what names the component. The
 * trigger is an underlined link in the color of the text around it, and the card fades in and
 * out, growing from the link. Draw `previewCard.arrow(h.div)` inside the popup for a diamond that
 * points at the link, and pass a `sideOffset` of 8 or more to leave it room.
 */
export const PreviewCard = themed(restyle, {});

/**
 * @effect/ui-kit's `PreviewCardTrigger`, the link that opens a card drawn somewhere else, with
 * the look of the themed card's own trigger: call it as you would `PreviewCardTrigger`. Its
 * `restyle` takes the styles objects `PreviewCard.restyle` takes and reads their `trigger`.
 */
export const PreviewCardTrigger = themed(restyleTrigger, {});
