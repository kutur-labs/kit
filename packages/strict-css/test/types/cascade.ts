// A refusal is said once, where the program is wrong: what is made of a refused value compiles,
// so the author reads one error and not a second about what the first one made (round a11y
// examples: keyframes of a refused frame value were refused again where an animation ran them).
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";

const fade = Motion.keyframes({ from: { opacity: 0 } });

// @ts-expect-error -- a translate of two lengths is Css.xy(x, y)
const slide = Motion.keyframes({ from: { translate: "100% 0" } }, { reduced: fade });

export const sliding = Look.merge(
  Look.make({ color: "#171717" }),
  Motion.animations(Motion.animate(slide, { duration: "200ms" })),
);

// @ts-expect-error -- an opacity is a number
const dimmed = Motion.keyframes({ to: { opacity: "half" } });

export const dimming = Motion.animations(Motion.animate(dimmed, { duration: "200ms" }));

// The same program, written as the build takes it.
const moved = Motion.keyframes({ from: { translate: Css.xy("100%", 0) } }, { reduced: fade });

export const moving = Motion.animations(Motion.animate(moved, { duration: "200ms" }));
