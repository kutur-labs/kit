// What a flash is, as the build counts one in keyframes (`owed.ts`) and the audit counts one in a
// page: one definition, so the two never disagree on what WCAG 2.2 2.3.1 calls a general flash.

import type { Rgba } from "./color.ts";

import { srgbLinear } from "./color.ts";

// WCAG 2.2's general flash: a change of relative luminance of 10% of the most, where the darker
// state is below 0.80. A shimmer of #ffffff and #f0f0f0 (0.871 to 1.000) is none.
const step = 0.1;

/** The luminance at or above which the darker end of a change makes no flash. */
export const bright = 0.8;

// The direction of a run after one more value: on, where it goes further; the other way, where
// it comes back by `step` or more; as it was otherwise.
const turnOf = (light: number, extreme: number, direction: number): number => {
  if ((direction > 0 && light > extreme) || (direction < 0 && light < extreme)) return direction;

  if (direction <= 0 && light - extreme >= step) return 1;

  if (direction >= 0 && extreme - light >= step) return -1;

  return direction;
};

/**
 * How many times a series turns in a cycle: a run of one direction is one change, and a turn of
 * less than 10% is none, nor one whose lower end is at `floor` or above. A slow ramp of greys
 * turns once a cycle; hues of one lightness never. `alternate` reads the series as it is; else
 * the jump back to its start ends it, as a cycle that repeats does.
 */
export const turnsOf = (
  lights: ReadonlyArray<number>,
  alternate: boolean,
  floor = Number.POSITIVE_INFINITY,
): number => {
  const series = alternate ? lights : [...lights, ...lights.slice(0, 1)];
  let count = 0;
  let direction = 0;
  let extreme = series[0] ?? 0;

  for (const light of series.slice(1)) {
    const turned = turnOf(light, extreme, direction);

    // A turn is counted where the lower of its two ends is below `floor`.
    if (turned !== direction && Math.min(light, extreme) < floor) count += 1;

    // The furthest point of the current run, which a turn is measured back from.
    if (turned !== 0 && (turned !== direction || (light - extreme) * turned > 0)) {
      extreme = light;
    }

    direction = turned;
  }

  return count;
};

/** A color of WCAG's red flash: red at least 80% of the sum of its channels. */
export const isRed = ([r, g, b]: Rgba): boolean => r + g + b > 0 && r / (r + g + b) >= 0.8;

/**
 * How red a color is as WCAG's red flash measures it, scaled so that the change of 20 that makes
 * a red transition is the 10% step a general flash counts: `(R - G - B) × 320` of its linear
 * channels, where the color is a saturated red, and 0 otherwise.
 */
export const redness = (color: Rgba): number =>
  isRed(color)
    ? ((srgbLinear(color[0]) - srgbLinear(color[1]) - srgbLinear(color[2])) * 320) / 200
    : 0;

/** More than three flashes, a flash being two opposing changes: 8 changes in one second. */
export const tooMany = 8;
