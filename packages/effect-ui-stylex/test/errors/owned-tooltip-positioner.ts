// expect: "@effect/ui-kit sets pointerEvents inline on this part. It is set only with the disableHoverablePopup prop, so a class value would apply only without it. Set the prop, and style the popup."
import { Tooltip } from "@effect/ui-kit";
import { TooltipStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = TooltipStyle.styled(Tooltip, { positioner: s.clickable });
