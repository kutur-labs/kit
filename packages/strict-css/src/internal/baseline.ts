// The baseline of a build: how many of the engines that were asked must read a key or a keyword
// for a look to take it. 0, the default, takes what any engine reads. The plugin's option
// `engines` and the command's `--engines` set it before a style module runs; it is held in the
// realm, since the modules run in a module runner and the compiler in Node.

import { shared } from "./realm.ts";

interface Baseline {
  least: number;
  readonly has: () => boolean;
}

const baseline = shared<Baseline>("baseline/1", () => ({ least: 0, has: () => false }));

/** How many engines were asked: scripts/engines.json has three. */
export const asked = 3;

/** Holds every look made from now on to what `least` engines read. 0 holds none. */
export const holdTo = (least: number): void => {
  baseline.least = least;
};

// `Chromium and WebKit` is two engines, and none named is every one.
const countOf = (engines: string | undefined): number =>
  engines === undefined ? asked : engines.split(/, | and /).length;

/**
 * What is said of a key or a keyword fewer engines read than the build asks for, or `undefined`
 * for one enough engines read. `engines` names the ones that read it, where not every one does.
 */
export const below = (engines: string | undefined): string | undefined => {
  const count = countOf(engines);

  return baseline.least <= count
    ? undefined
    : `${engines ?? ""} alone read${count === 1 ? "s" : ""} it, and this build takes what ${baseline.least} of the ${asked} engines read: the option engines.`;
};
