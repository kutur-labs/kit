// expect: "@effect/ui-kit sets width inline on this part. It draws the value's share of the range as this part's width, with the track's height. Style its color and set the height on track; for another shape, draw an element of your own from the percentage the parts object has."
import { Meter } from "@effect/ui-kit";
import { MeterStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ half: { width: "50%" } });

export const x = MeterStyle.styled(Meter, { indicator: s.half });
