// The functions a constructor of `Css` writes that fewer engines read than every one, each with
// the engines that read it, as scripts/engines.json (`functions`) has them. The build's
// `engines` holds a constructor to them when the style module runs, as it holds a key: no kind of
// value is held by itself, so the constructor is. A value made of one carries its name, and the
// key it is set on holds it again to the engines that read both: a function WebKit alone reads
// is read by no engine in a key Chromium alone reads. test/engines.test.ts holds these tables to
// the file.

import { below } from "./baseline.ts";
import { InvalidValue } from "./errors.ts";
import { readBy } from "./forms.ts";
import { longhands } from "./properties.ts";

export const functionEngines = {
  "calc-mix()": "WebKit",
  "calc-size()": "Chromium and WebKit",
  "cross-fade()": "WebKit",
  "cross-origin()": "Chromium and WebKit",
  "dynamic-range-limit-mix()": "Chromium",
  "filter()": "WebKit",
  "if()": "Chromium and WebKit",
  "inherit()": "WebKit",
  "integrity()": "Chromium and WebKit",
  "paint()": "Chromium",
  "palette-mix()": "Chromium and WebKit",
  "random-item()": "WebKit",
  "referrer-policy()": "Chromium and WebKit",
  "superellipse()": "Chromium and WebKit",
} as const;

/** A function some engines read and others do not. */
export type Some = keyof typeof functionEngines;

/**
 * By a function a value carries, the keys that read it in fewer engines than read the function
 * and the key: what `takes` of scripts/engines.json says of the texts the step tried it with
 * there, among the keys that take the kind of value it makes. `""` is no engine. `calc()` stands
 * for every calculation of a length, and `calc() of numbers` for every one of numbers; `random()`,
 * `calc-mix()` and `attr()` with a type are split by the kind they make, and `progress()` by what it compares. A
 * function that makes a number is held as one in a key of numbers, and `in lengths` and the
 * like where a calculation of another kind has it as an operand: `calc(7px * sibling-index())`
 * is a length. A number that rounds to 0 is tried beside one that does not: a grid has no line 0.
 */
export const keyedEngines = {
  "attr()": {},
  "attr() of angles": {},
  "attr() of colors": {},
  "attr() of numbers": {},
  "attr() of percentages": {},
  "attr() of times": {},
  "calc()": {
    overflowClipMargin: "Firefox",
  },
  "calc() of angles": {},
  "calc() of numbers": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    gridColumnEnd: "Firefox and WebKit",
    gridColumnStart: "Firefox and WebKit",
    gridRowEnd: "Firefox and WebKit",
    gridRowStart: "Firefox and WebKit",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "calc() of percentages": {
    shapeImageThreshold: "Chromium and Firefox",
    textDecorationInset: "Chromium and WebKit",
    textSizeAdjust: "Chromium",
  },
  "calc() of times": {},
  "calc-mix()": {},
  "calc-mix() of angles": {},
  "calc-mix() of numbers": {
    baselineShift: "",
    cx: "",
    cy: "",
    r: "",
    rx: "",
    ry: "",
    x: "",
    y: "",
  },
  "calc-mix() of percentages": {
    shapeImageThreshold: "",
  },
  "calc-mix() of times": {},
  "fit-content()": {},
  "path()": {
    shapeOutside: "Chromium and WebKit",
  },
  "progress()": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    gridColumnEnd: "Firefox and WebKit",
    gridColumnStart: "Firefox and WebKit",
    gridRowEnd: "Firefox and WebKit",
    gridRowStart: "Firefox and WebKit",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "progress() in angles": {},
  "progress() in lengths": {
    overflowClipMargin: "Firefox",
  },
  "progress() in percentages": {
    shapeImageThreshold: "Chromium and Firefox",
    textDecorationInset: "Chromium and WebKit",
    textSizeAdjust: "Chromium",
  },
  "progress() in times": {},
  "progress() of lengths": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    gridColumnEnd: "Firefox and WebKit",
    gridColumnStart: "Firefox and WebKit",
    gridRowEnd: "Firefox and WebKit",
    gridRowStart: "Firefox and WebKit",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "progress() of percentages": {
    animationIterationCount: "Chromium and WebKit",
    aspectRatio: "Chromium and WebKit",
    baselineShift: "Chromium",
    borderImageOutset: "Chromium and WebKit",
    borderImageWidth: "Chromium and WebKit",
    boxFlex: "Chromium and WebKit",
    boxOrdinalGroup: "Chromium and WebKit",
    columnCount: "Chromium and WebKit",
    cx: "Chromium",
    cy: "Chromium",
    flexGrow: "Chromium and WebKit",
    flexShrink: "Chromium and WebKit",
    fontSizeAdjust: "Chromium and WebKit",
    fontWeight: "Chromium and WebKit",
    gridColumnEnd: "WebKit",
    gridColumnStart: "WebKit",
    gridRowEnd: "WebKit",
    gridRowStart: "WebKit",
    hyphenateLimitChars: "Chromium and WebKit",
    lineClamp: "Chromium and WebKit",
    mathDepth: "Chromium and WebKit",
    order: "Chromium and WebKit",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeMiterlimit: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    tabSize: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
    zIndex: "WebKit",
  },
  "random()": {
    overflowClipMargin: "Firefox",
  },
  "random() of angles": {},
  "random() of numbers": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "random() of percentages": {
    shapeImageThreshold: "Chromium and Firefox",
    textDecorationInset: "Chromium and WebKit",
    textSizeAdjust: "Chromium",
  },
  "random() of times": {},
  "random-item()": {},
  "shape()": {
    shapeOutside: "Chromium and WebKit",
  },
  "shape() with a fill rule": {
    offsetPath: "Chromium and WebKit",
    shapeOutside: "Chromium and WebKit",
  },
  "sibling-count()": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "sibling-count() in angles": {},
  "sibling-count() in lengths": {
    overflowClipMargin: "Firefox",
  },
  "sibling-count() in percentages": {
    shapeImageThreshold: "Chromium and Firefox",
    textDecorationInset: "Chromium and WebKit",
    textSizeAdjust: "Chromium",
  },
  "sibling-count() in times": {},
  "sibling-index()": {
    baselineShift: "Chromium",
    cx: "Chromium",
    cy: "Chromium",
    r: "Chromium",
    rx: "Chromium",
    ry: "Chromium",
    strokeDasharray: "Chromium and WebKit",
    strokeDashoffset: "Chromium and WebKit",
    strokeWidth: "Chromium and WebKit",
    x: "Chromium",
    y: "Chromium",
  },
  "sibling-index() in angles": {},
  "sibling-index() in lengths": {
    overflowClipMargin: "Firefox",
  },
  "sibling-index() in percentages": {
    shapeImageThreshold: "Chromium and Firefox",
    textDecorationInset: "Chromium and WebKit",
    textSizeAdjust: "Chromium",
  },
  "sibling-index() in times": {},
} as const satisfies Readonly<
  Record<string, Readonly<Partial<Record<keyof typeof longhands, string>>>>
>;

/** A function a value carries for the key that takes it to hold. */
export type Held = Some | keyof typeof keyedEngines;

const engineNames: ReadonlyArray<string> = ["Chromium", "Firefox", "WebKit"];

// `Chromium and WebKit` as a list; none named is every engine, and `""` is none.
const listOf = (engines: string | undefined): ReadonlyArray<string> =>
  engines === undefined ? engineNames : engines === "" ? [] : engines.split(/, | and /);

const namedOf = (engines: ReadonlyArray<string>): string | undefined =>
  engines.length === engineNames.length
    ? undefined
    : engines.length < 2
      ? engines.join("")
      : `${engines.slice(0, -1).join(", ")} and ${engines.at(-1) ?? ""}`;

// Who reads: "WebKit reads", "Chromium and WebKit read", "every engine reads".
const said = (engines: ReadonlyArray<string>): string =>
  `${namedOf(engines) ?? "every engine"} ${engines.length === 1 || engines.length === engineNames.length ? "reads" : "read"}`;

const isSome = (fn: string): fn is Some => Object.hasOwn(functionEngines, fn);

// A form of `@function` a value carries, as a sentence names it: its id is no text of CSS.
const forms = new Map([
  ["@function|result|1px", "a call of a custom function"],
  ["@function|argument|a call", "a call of a custom function given to another's argument"],
]);

const shownHeld = (fn: string): string => forms.get(fn) ?? fn;

// By a function, the keys it is read in by fewer engines, and the engines that read it there.
const keyed = new Map(
  Object.entries(keyedEngines).map(([fn, keys]) => [fn, new Map(Object.entries(keys))]),
);

// A key of a look by the letters its classes start with.
const byKey = new Map(Object.entries(longhands).map(([name, spec]) => [spec.key, name]));

// The engines that read a function in a key, as the step tried it there or as the function's own.
const readIn = (fn: string, key: string | undefined): string | undefined => {
  const name = key === undefined ? undefined : byKey.get(key);
  const own = name === undefined ? undefined : keyed.get(fn)?.get(name);

  // `random() of numbers` is read by the engines that read `random()`, in a key the step found
  // no fewer in. A form of an at-rule a value is made of (a call of a custom function) is read
  // by the engines that keep it.
  const base = fn.replace(/\(\).*$/, "()");

  return own ?? (isSome(base) ? functionEngines[base] : readBy[fn]);
};

/** `InvalidValue` where fewer engines read the function than the build's `engines` asks for. */
export const heldTo = (where: string, fn: Some): void => {
  const few = below(functionEngines[fn]);

  if (few !== undefined) throw new InvalidValue({ where, value: fn, takes: few });
};

/**
 * `InvalidValue` where no engine reads both the key and the functions a value carries, or
 * fewer than the build's `engines` asks for. `key` is the key's letters and `engines` the
 * engines that read the key; both are left out where a constructor reads the value.
 */
export const heldUnder = (
  where: string,
  key: string | undefined,
  engines: string | undefined,
  held: ReadonlyArray<string>,
): void => {
  let both = listOf(engines);

  for (const fn of held) {
    const own = listOf(readIn(fn, key));

    both = both.filter((engine) => own.includes(engine));

    if (both.length === 0) {
      throw new InvalidValue({
        where,
        value: shownHeld(fn),
        takes:
          own.length === 0
            ? "No engine reads it in this key."
            : `No engine reads it here: ${said(own)} it, and ${said(listOf(engines))} the key.`,
      });
    }
  }

  const few = below(namedOf(both));

  if (few !== undefined) {
    throw new InvalidValue({ where, value: held.map(shownHeld).join(" and "), takes: few });
  }
};
