// expect: "@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup."
import { Popover } from "@effect/ui-kit";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PopoverStyle.styled(Popover, { portal: s.base });
