// expect: "@effect/ui-kit sets position inline on this part. It also sets left on the top and bottom sides and top on the others, to point at the anchor. Set the inset across the popup's edge by the side in state, such as bottom on the bottom side."
import { Popover } from "@effect/ui-kit";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PopoverStyle.styled(Popover, { arrow: s.pinned });
