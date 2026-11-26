// expect: "@effect/ui-kit sets position inline on this part. It places this part against the trigger and writes left, top and bottom once it has measured both. Set the side, align, sideOffset, alignOffset and alignItemWithTrigger props, and style the popup."
import { Select } from "@effect/ui-kit";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = SelectStyle.styled(Select, { positioner: s.pinned });
