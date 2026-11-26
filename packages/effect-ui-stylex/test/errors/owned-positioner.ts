// expect: "@effect/ui-kit sets position inline on this part. It places this part next to the anchor and writes left and top once it has measured both. Set the side, align, sideOffset, alignOffset and positionMethod props, and style the popup."
import { Popover } from "@effect/ui-kit";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PopoverStyle.styled(Popover, { positioner: s.pinned });
