// expect: "@effect/ui-kit sets position inline on this part. A scroll arrow lies over an edge of the list. Set its insets, and make the popup its containing block."
import { Select } from "@effect/ui-kit";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = SelectStyle.styled(Select, { scrollUpArrow: s.pinned });
