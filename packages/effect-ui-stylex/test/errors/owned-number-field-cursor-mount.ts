// expect: "@effect/ui-kit's mount sets transform inline on this part in the browser. It moves the cursor with the pointer for as long as the cursor shows, centred on it. Style its size and what it shows."
import { NumberField } from "@effect/ui-kit";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ shifted: { transform: "translateX(8px)" } });

export const x = NumberFieldStyle.styled(NumberField, { scrubAreaCursor: s.shifted });
