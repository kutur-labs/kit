// expect: "@effect/ui-kit sets position inline on this part. It pins the cursor to the viewport's corner, from where its mount moves it with the pointer. Style its size and what it shows."
import { NumberField } from "@effect/ui-kit";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = NumberFieldStyle.styled(NumberField, { scrubAreaCursor: s.pinned });
