// The functions a constructor of `Css` writes that fewer engines read than every one, each with
// the engines that read it, as scripts/engines.json (`functions`) has them. The build's
// `engines` holds a constructor to them when the style module runs, as it holds a key: no kind of
// value is held by itself, so the constructor is. test/engines.test.ts holds this table to the
// file.

import { below } from "./baseline.ts";
import { InvalidValue } from "./errors.ts";

export const functionEngines = {
  "calc-mix()": "WebKit",
  "calc-size()": "Chromium and WebKit",
  "cross-fade()": "WebKit",
  "cross-origin()": "Chromium and WebKit",
  "dynamic-range-limit-mix()": "Chromium",
  "filter()": "WebKit",
  "if()": "Chromium and WebKit",
  "inherit()": "WebKit",
  "integrity()": "Chromium",
  "paint()": "Chromium",
  "palette-mix()": "Chromium and WebKit",
  "random()": "Chromium and WebKit",
  "random-item()": "WebKit",
  "referrer-policy()": "Chromium and WebKit",
  "superellipse()": "Chromium and WebKit",
} as const;

/** A function some engines read and others do not. */
export type Some = keyof typeof functionEngines;

/** `InvalidValue` where fewer engines read the function than the build's `engines` asks for. */
export const heldTo = (where: string, fn: Some): void => {
  const few = below(functionEngines[fn]);

  if (few !== undefined) throw new InvalidValue({ where, value: fn, takes: few });
};
