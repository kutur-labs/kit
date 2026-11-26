// expect: "@effect/ui-kit's mount sets paddingBottom, paddingLeft, paddingRight and paddingTop inline on this part in the browser, and padding overlaps what it sets. It writes the gap the sideOffset prop asks for on the one side that faces the anchor. Set sideOffset, and put padding on the popup."
import { Popover } from "@effect/ui-kit";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PopoverStyle.styled(Popover, { positioner: s.base });
