// expect: "@effect/ui-kit sets userSelect inline on this part. It keeps a held press from selecting the page's text. Style the button's look."
import { NumberField } from "@effect/ui-kit";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = NumberFieldStyle.styled(NumberField, { increment: s.selectable });
