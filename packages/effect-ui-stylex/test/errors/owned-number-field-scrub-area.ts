// expect: "@effect/ui-kit sets touchAction inline on this part. It keeps a drag across the scrub area from scrolling the page and from selecting its text. Style the area's look and its cursor."
import { NumberField } from "@effect/ui-kit";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ scrolls: { touchAction: "pan-y" } });

export const x = NumberFieldStyle.styled(NumberField, { scrubArea: s.scrolls });
