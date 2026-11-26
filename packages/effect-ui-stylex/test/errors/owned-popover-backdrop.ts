// expect: "@effect/ui-kit sets pointerEvents inline on this part. pointerEvents is set only while the popover is closed, closing or open by hover, so a class value would apply only in the other states. Style the backdrop's color and opacity."
import { Popover } from "@effect/ui-kit";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PopoverStyle.styled(Popover, { backdrop: s.clickable });
