// expect: "@effect/ui-kit hides the thumb's <input> inline and stretches it over the thumb, so it takes no styles. Style thumb, and its focus with ':has(:focus-visible)'."
import { Slider } from "@effect/ui-kit";
import { SliderStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = SliderStyle.styled(Slider, { input: s.base });
