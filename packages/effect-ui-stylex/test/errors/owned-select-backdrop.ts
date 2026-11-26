// expect: "@effect/ui-kit sets position inline on this part. It covers the page with them, and pointerEvents is set only while the select is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity."
import { Select } from "@effect/ui-kit";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = SelectStyle.styled(Select, { backdrop: s.pinned });
