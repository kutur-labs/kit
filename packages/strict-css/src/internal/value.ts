// A value as data: CSS text with the names left open. A custom property, keyframes and a mark
// are references, so the stylesheet's writer chooses what each is called (a hash here, a short
// name in an app's build) and the text around them is fixed when the value is made.

import type { Frames, Kind, Value } from "../Css.ts";
import type { Many, Range, Sequence, Spec } from "./table.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { below } from "./baseline.ts";
import { InvalidValue, shown } from "./errors.ts";
import { heldUnder } from "./functions.ts";
import { unreadBy, wide } from "./table.ts";

/** A name the stylesheet's writer chooses. */
export type Ref = Data.TaggedEnum<{
  /**
   * A token, by `group.name`. `bare` where its custom property is named and not read:
   * `transition-property: --angle`.
   */
  Var: { readonly id: string; readonly bare?: true };
  /**
   * A custom property effect/ui/kit writes inline, by its own name. `otherwise` is the text
   * read where the part writes none.
   */
  Fact: { readonly name: string; readonly otherwise?: string };
  /** A number a view gives as a prop of a recipe that lists it under `dynamic`. */
  Dynamic: { readonly name: string };
  Frames: { readonly id: string };
  Mark: { readonly name: string };
  /**
   * A rule of the stylesheet a value names: a font's faces, a counter style, a fallback of a
   * position, a page, a view transition. By its content, as keyframes are.
   */
  Rule: { readonly kind: RuleKind; readonly id: string };
  /**
   * A parameter of a custom function, by its place: read in the function's result alone, where
   * it is `var(--0)`.
   */
  Param: { readonly index: number };
}>;

/** The rules a value names, by what each is. */
export type RuleKind =
  | "font-face"
  | "counter-style"
  | "font-palette-values"
  | "position-try"
  | "page"
  | "view-transition"
  | "view-transition-class"
  | "font-feature-values"
  | "function";

export const Ref = Data.taggedEnum<Ref>();

/** CSS text, in pieces: text as it is written, and names. */
export type Tree = ReadonlyArray<string | Ref>;

/** One thing written where a value goes: a text form, or a composed value. */
export type Written = Value<Kind, string> | string | number;

/** What a key of a look takes besides: keyframes, for `animationName`. */
export type Single = Written | Frames<string>;

const framesKey = "~strict-css/frames";

interface Framed {
  readonly [framesKey]: string;
}

/** Keyframes as a look's value: the id the stylesheet's writer names them by. */
export const framed = (id: string): Framed => Object.freeze({ [framesKey]: id });

/** What a constructor is given behind a cast: any value, read back before it is used. */
export type Loose = string | number | boolean | null | undefined | object;

/** A list a constructor is given, or the empty one for what is no list. */
// oxlint-disable-next-line anti-slop/no-object-parameters -- this is where what a cast let through is read: the constructors of the rules take typed options, and hand each member here to be held to a list
export const listOf = (given: Loose): ReadonlyArray<Loose> =>
  // SAFETY: a list's members are values, each read back by what takes it.
  Array.isArray(given) ? (given as ReadonlyArray<Loose>) : [];

/** The id of keyframes, or `undefined` for a value that is none. */
// oxlint-disable-next-line anti-slop/no-object-parameters -- a guard: it is asked of what a look, a list and a rule are given, before any of it is read as a value
export const framesOf = (value: Loose): string | undefined =>
  Predicate.isObject(value) &&
  Predicate.hasProperty(value, framesKey) &&
  Predicate.isString(value[framesKey])
    ? value[framesKey]
    : undefined;

const brand = "~strict-css/value";

/** What `Css` and `Token` make. Frozen, and plain data but for a dynamic's `toString`. */
export interface Composed {
  readonly [brand]: Kind;
  readonly tree: Tree;
  /** The tree is the inside of a `calc()`: written with its brackets alone inside another. */
  readonly math: boolean;
  /** The facts of a part the value reads. */
  readonly reads: ReadonlyArray<string>;
  /** The values of a list or a sequence as they were written: the key that takes it reads them. */
  readonly items?: ReadonlyArray<Single> | undefined;
  /**
   * The values one of which is the value, as they were written: what `if()` and `random-item()`
   * choose among and the fallback of `inherit()`. The key that takes it reads each.
   */
  readonly choices?: ReadonlyArray<Single> | undefined;
  /**
   * The functions in it that fewer engines read than every one, or that some key reads in fewer:
   * the key that takes the value holds it to the engines that read each there.
   */
  readonly held?: ReadonlyArray<string> | undefined;
  /** A length that may be a percentage: a key that takes none refuses it. */
  readonly percent?: true | undefined;
  /** What its terms are to page zoom, as `Css.ZoomRead` says. */
  readonly zoom?: ReadonlyArray<Zoom> | undefined;
  /** A value of another kind that carries a color, as `Css.TintRead` says. */
  readonly tinted?: true | undefined;
  /**
   * The tests of `if()` the value asks, each as the conjunction it is asked under: a branch of a
   * look, or of another `if()`, the value is set in holds each to what it holds there.
   */
  readonly tests?: ReadonlyArray<string> | undefined;
  /**
   * The system color forced colors draw it as, where `Forced.as` made it: a branch under forced
   * colors of a key that carries a color takes this alone.
   */
  readonly forced?: string | undefined;
  /**
   * A size of a type scale (`TypeScale.make`), or a token whose default is one: what `fontSize`
   * takes.
   */
  readonly sized?: true | undefined;
}

export const compose = (
  kind: Kind,
  tree: Tree,
  options: {
    readonly math?: boolean;
    readonly reads?: ReadonlyArray<string>;
    readonly items?: ReadonlyArray<Single> | undefined;
    readonly choices?: ReadonlyArray<Single> | undefined;
    readonly held?: ReadonlyArray<string> | undefined;
    readonly percent?: boolean | undefined;
    readonly zoom?: ReadonlyArray<Zoom> | undefined;
    readonly tinted?: boolean | undefined;
    readonly tests?: ReadonlyArray<string> | undefined;
    readonly forced?: string | undefined;
    readonly sized?: boolean | undefined;
  } = {},
): Composed =>
  Object.freeze({
    [brand]: kind,
    tree: Object.freeze([...tree]),
    math: options.math ?? false,
    reads: Object.freeze([...new Set(options.reads)]),
    items: options.items === undefined ? undefined : Object.freeze([...options.items]),
    choices:
      options.choices === undefined || options.choices.length === 0
        ? undefined
        : Object.freeze([...options.choices]),
    held:
      options.held === undefined || options.held.length === 0
        ? undefined
        : Object.freeze([...new Set(options.held)]),
    percent: kind === "length" && options.percent === true ? true : undefined,
    zoom:
      options.zoom === undefined || options.zoom.length === 0
        ? undefined
        : Object.freeze([...new Set(options.zoom)].sort()),
    tinted: options.tinted === true ? true : undefined,
    tests:
      options.tests === undefined || options.tests.length === 0
        ? undefined
        : Object.freeze([...options.tests]),
    forced: options.forced,
    sized: options.sized === true ? true : undefined,
  });

/**
 * What a term is to page zoom: a length of the viewport or a container, one zoom scales, or one
 * zoom scales that is subtracted or negative, which zoom shrinks.
 */
export type Zoom = "fixed" | "scaled" | "against";

const turned: Readonly<Record<Zoom, Zoom>> = {
  fixed: "fixed",
  scaled: "against",
  against: "scaled",
};

/** What terms are to page zoom with their sign turned, as `Negated` of Css.ts reads them. */
export const negated = (zoom: ReadonlyArray<Zoom>): ReadonlyArray<Zoom> =>
  zoom.map((one) => turned[one]);

// A length of the viewport or a container, which page zoom leaves as it is.
const fixedUnit = /^(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/;

/**
 * What a length or a percentage written as text is to page zoom: 0 is neither. The text is read
 * as it is written and as it is printed, where a number below 1 has no leading 0: `.5rem`.
 */
export const zoomOfText = (text: string): Zoom | undefined => {
  const match = /^(-?)(\d*\.?\d+)([A-Za-z]+|%)$/.exec(text);

  if (match === null || Number(match[2]) === 0) return undefined;

  if (fixedUnit.test(match[3] ?? "")) return "fixed";

  return match[1] === "-" ? "against" : "scaled";
};

/** What a value read is to page zoom: what a composed one carries, and a length written as text. */
export const zoomOf = (value: Pick<Read, "kind" | "tree" | "zoom">): ReadonlyArray<Zoom> => {
  const [only] = value.tree;

  if (value.zoom !== undefined) return value.zoom;

  if (value.tree.length !== 1 || !Predicate.isString(only)) return [];

  if (value.kind !== "length" && value.kind !== "percentage") return [];

  const zoom = zoomOfText(only);

  return zoom === undefined ? [] : [zoom];
};

/**
 * Whether a text size of what a value is to page zoom may fail to double under zoom to 500%: a
 * term of the viewport or a container, which zoom leaves as it is (S10). A term against zoom
 * beside scaled ones alone scales with them: `2rem - 1px` doubles at 200% (round c3).
 * `calc(1rem + 1vw)` reached 1.95 times its size in a window 5120px wide (round c1 Z1): such a
 * term is bounded by `Css.fluid`, whose value is scaled alone.
 */
export const isUnzoomed = (zoom: ReadonlyArray<Zoom>): boolean => zoom.includes("fixed");

/**
 * What a token is to page zoom from what each branch of its default is, as `TokenZoom` of Look.ts
 * has it: fixed where one is a size zoom leaves as it is, and else scaled where one scales, with
 * `against` where one has a term zoom shrinks.
 */
export const tokenZoom = (zooms: ReadonlyArray<ReadonlyArray<Zoom>>): ReadonlyArray<Zoom> => {
  if (zooms.some((one) => isUnzoomed(one))) return ["fixed"];

  if (!zooms.some((one) => one.includes("scaled"))) return [];

  return zooms.some((one) => one.includes("against")) ? ["scaled", "against"] : ["scaled"];
};

/**
 * What the least of some values is to page zoom, as `min()` and `random()` choose: where one is a
 * size zoom leaves as it is, it can be the one chosen, and then the size stays as it is; what the
 * others are does not change that. Otherwise, what the values are together.
 */
export const leastZoom = (
  values: ReadonlyArray<Pick<Read, "kind" | "tree" | "zoom">>,
): ReadonlyArray<Zoom> =>
  values.some((one) => isUnzoomed(zoomOf(one))) ? ["fixed"] : values.flatMap((one) => zoomOf(one));

export const isComposed = <V extends Single | undefined>(value: V): value is V & Composed =>
  Predicate.isObject(value) &&
  Predicate.hasProperty(value, brand) &&
  Predicate.hasProperty(value, "tree");

export const kindOf = (value: Composed): Kind => value[brand];

// A number as CSS reads it, with no exponent: `${number}` in a type also takes "1e3" and
// "Infinity", which this refuses.
const magnitude = String.raw`(?:0|[1-9]\d*)(?:\.\d*[1-9])?`;

// The same with a sign: no zero is below 0, as JavaScript prints none (`String(-0)` is "0"), so
// "-0px" is refused as the types refuse it.
const signed = String.raw`(?:-(?!0(?!\.)))?${magnitude}`;

const lengthUnits = [
  "px",
  "rem",
  "em",
  "ch",
  "lh",
  "rlh",
  "vw",
  "vh",
  "dvw",
  "dvh",
  "svh",
  "lvh",
  "cqi",
  "cqb",
  "%",
  "vmin",
  "vmax",
  "vi",
  "vb",
  "svw",
  "lvw",
  "dvi",
  "dvb",
  "svi",
  "svb",
  "lvi",
  "lvb",
  "cqw",
  "cqh",
  "cqmin",
  "cqmax",
  "ex",
  "cap",
  "ic",
  "rex",
  "rcap",
  "rch",
  "ric",
  "cm",
  "mm",
  "Q",
  "in",
  "pt",
  "pc",
];

const lengthText = new RegExp(`^${signed}(?:${lengthUnits.join("|")})$`);

// A delay is a time below 0 too; a duration is held to 0 by its key's range.
const timeText = new RegExp(`^${signed}(?:ms|s)$`);

const angleText = new RegExp(`^${signed}(?:deg|turn|rad|grad)$`);

const percentageText = new RegExp(`^${signed}%$`);

const resolutionText = new RegExp(`^${magnitude}(?:dppx|dpi|dpcm|x)$`);

const hexText = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

const trackText = new RegExp(`^${magnitude}fr$`);

/**
 * The colors CSS names: the 148 of CSS Color 4, a closed set, which `Css.named` takes. A name
 * outside it is no color, where a stylesheet would take any word and draw nothing.
 */
/**
 * The system colors `Css.system` takes: the colors of the user's own under forced colors, each of
 * CSS Color 4's that every engine reads (test/browser/values.test.ts).
 */
export const systemColors = [
  "Canvas",
  "CanvasText",
  "Highlight",
  "HighlightText",
  "ButtonBorder",
  "ButtonFace",
  "ButtonText",
  "Field",
  "FieldText",
  "GrayText",
  "LinkText",
  "VisitedText",
  "ActiveText",
  "Mark",
  "MarkText",
  "SelectedItem",
  "SelectedItemText",
  "AccentColor",
  "AccentColorText",
] as const;

/**
 * The system colors forced colors set to the user's palette: each one Chromium draws otherwise
 * under a light palette and a dark one (test/built/forced.test.ts). `Mark`, `SelectedItem` and
 * `AccentColor` with their texts keep one color under both, so a branch under forced colors in
 * one of them draws a color that is not the user's: white text on `Mark` is 1.07:1.
 */
export const forcedSystemColors = [
  "Canvas",
  "CanvasText",
  "Highlight",
  "HighlightText",
  "ButtonBorder",
  "ButtonFace",
  "ButtonText",
  "Field",
  "FieldText",
  "GrayText",
  "LinkText",
  "VisitedText",
  "ActiveText",
] as const satisfies ReadonlyArray<(typeof systemColors)[number]>;

/** Whether a value's text is a system color of the user's palette under forced colors. */
export const isSystemText = (text: string | Ref | undefined): boolean =>
  forcedSystemColors.some((name) => name === text);

export const namedColors = [
  ...(["aliceblue", "antiquewhite", "aqua", "aquamarine", "azure", "beige"] as const),
  ...(["bisque", "black", "blanchedalmond", "blue", "blueviolet", "brown"] as const),
  ...(["burlywood", "cadetblue", "chartreuse", "chocolate", "coral", "cornflowerblue"] as const),
  ...(["cornsilk", "crimson", "cyan", "darkblue", "darkcyan", "darkgoldenrod"] as const),
  ...(["darkgray", "darkgreen", "darkgrey", "darkkhaki", "darkmagenta", "darkolivegreen"] as const),
  ...([
    "darkorange",
    "darkorchid",
    "darkred",
    "darksalmon",
    "darkseagreen",
    "darkslateblue",
  ] as const),
  ...([
    "darkslategray",
    "darkslategrey",
    "darkturquoise",
    "darkviolet",
    "deeppink",
    "deepskyblue",
  ] as const),
  ...(["dimgray", "dimgrey", "dodgerblue", "firebrick", "floralwhite", "forestgreen"] as const),
  ...(["fuchsia", "gainsboro", "ghostwhite", "gold", "goldenrod", "gray"] as const),
  ...(["green", "greenyellow", "grey", "honeydew", "hotpink", "indianred"] as const),
  ...(["indigo", "ivory", "khaki", "lavender", "lavenderblush", "lawngreen"] as const),
  ...([
    "lemonchiffon",
    "lightblue",
    "lightcoral",
    "lightcyan",
    "lightgoldenrodyellow",
    "lightgray",
  ] as const),
  ...([
    "lightgreen",
    "lightgrey",
    "lightpink",
    "lightsalmon",
    "lightseagreen",
    "lightskyblue",
  ] as const),
  ...([
    "lightslategray",
    "lightslategrey",
    "lightsteelblue",
    "lightyellow",
    "lime",
    "limegreen",
  ] as const),
  ...(["linen", "magenta", "maroon", "mediumaquamarine", "mediumblue", "mediumorchid"] as const),
  ...([
    "mediumpurple",
    "mediumseagreen",
    "mediumslateblue",
    "mediumspringgreen",
    "mediumturquoise",
    "mediumvioletred",
  ] as const),
  ...(["midnightblue", "mintcream", "mistyrose", "moccasin", "navajowhite", "navy"] as const),
  ...(["oldlace", "olive", "olivedrab", "orange", "orangered", "orchid"] as const),
  ...([
    "palegoldenrod",
    "palegreen",
    "paleturquoise",
    "palevioletred",
    "papayawhip",
    "peachpuff",
  ] as const),
  ...(["peru", "pink", "plum", "powderblue", "purple", "rebeccapurple"] as const),
  ...(["red", "rosybrown", "royalblue", "saddlebrown", "salmon", "sandybrown"] as const),
  ...(["seagreen", "seashell", "sienna", "silver", "skyblue", "slateblue"] as const),
  ...(["slategray", "slategrey", "snow", "springgreen", "steelblue", "tan"] as const),
  ...(["teal", "thistle", "tomato", "turquoise", "violet", "wheat"] as const),
  ...(["white", "whitesmoke", "yellow", "yellowgreen"] as const),
];

const keywords: Readonly<Partial<Record<Kind, ReadonlyArray<string>>>> = {
  color: ["transparent", "currentColor"],
  easing: ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end"],
  shadow: ["none"],
  properties: ["none", "all"],
  position: [
    "center",
    "top",
    "bottom",
    "left",
    "right",
    "top left",
    "top right",
    "bottom left",
    "bottom right",
  ],
};

/** The words a kind takes as they are written, beside its text forms. */
export const keywordsOf = (kind: Kind): ReadonlyArray<string> => keywords[kind] ?? [];

// `0.5rem` is `.5rem` and `#ffffff` is `#fff`: the same value in fewer bytes.
const trimmed = (text: string): string => text.replace(/^(-?)0+(?=\.\d)/, "$1");

const shortHex = (text: string): string => {
  const hex = text.toLowerCase();
  const pairs = hex.slice(1).match(/../g) ?? [];

  return (hex.length === 7 || hex.length === 9) && pairs.every((pair) => pair[0] === pair[1])
    ? `#${pairs.map((pair) => pair[0]).join("")}`
    : hex;
};

/**
 * A value written as text, as a stylesheet holds it: a hex color shortened and in lower case, a
 * number with no leading zero. A query of a token compares the token's text with this.
 */
export const asWritten = (text: string): string =>
  hexText.test(text) ? shortHex(text) : trimmed(text);

/** A finite number as CSS text, or `undefined`. JavaScript writes small ones as `1e-7`, which CSS reads. */
const numberText = (value: Single): string | undefined =>
  Predicate.isNumber(value) && Number.isFinite(value) ? trimmed(String(value)) : undefined;

const patterns: Readonly<Partial<Record<Kind, RegExp>>> = {
  length: lengthText,
  time: timeText,
  angle: angleText,
  tracks: trackText,
  percentage: percentageText,
  resolution: resolutionText,
};

/** The text of something written for a kind, or `undefined` if the kind does not take it. */
const textOf = (kind: Kind, input: Single): string | undefined => {
  if (Predicate.isNumber(input)) {
    if (kind === "number") return numberText(input);

    return kind === "length" && input === 0 ? "0" : undefined;
  }

  if (!Predicate.isString(input)) return undefined;

  if (keywords[kind]?.includes(input) === true) return input;

  if (kind === "color") return hexText.test(input) ? shortHex(input) : undefined;

  return patterns[kind]?.test(input) === true ? trimmed(input) : undefined;
};

// How many keywords a sentence lists before it counts the rest: `display` has over a hundred.
const listedWords = 12;

// A kind with its article: `an image`, `a length`.
const aKind = (kind: Kind): string => `${/^[aeio]/.test(kind) ? "an" : "a"} ${kind}`;

const taken = (kinds: ReadonlyArray<Kind>, words: ReadonlyArray<string>): string => {
  // The keywords every property takes are in no sentence: each would end with the same five.
  const own = words.filter((word) => !wide.includes(word));

  const forms = [
    ...kinds.map((kind) => aKind(kind)),
    ...own.slice(0, listedWords).map((word) => JSON.stringify(word)),
    ...(own.length > listedWords ? [`${own.length - listedWords} more keywords`] : []),
  ];

  return `It takes ${forms.join(", ") || "nothing"}.`;
};

// What a range takes, as the end of a sentence.
const ranged = (range: Range): string =>
  [
    range.percent === false ? "a length that is no percentage" : "",
    range.whole === true ? "a whole number" : "",
    range.nonZero === true ? "not 0" : "",
    range.min === undefined ? "" : `${range.min} or more`,
    range.max === undefined ? "" : `${range.max} or less`,
  ]
    .filter((part) => part !== "")
    .join(", ");

// A number or a length written as text, held to the property's range: outside it the browser
// drops the declaration. A composed value is a calculation or a token, whose number no build
// knows.
const measured: ReadonlyArray<Kind> = ["number", "length", "percentage", "time"];

const inRange = (range: Range | undefined, kind: Kind, text: string): boolean => {
  if (range === undefined || !measured.includes(kind)) return true;

  const number = Number.parseFloat(text);

  // The bounds are a number's and a length's. Of a percentage and a time the key reads beside
  // them, the range says one thing: none is below 0 where the least is 0.
  if (kind === "percentage" || kind === "time") return range.min !== 0 || number >= 0;

  return (
    (range.percent !== false || !text.endsWith("%")) &&
    (range.min === undefined || number >= range.min) &&
    (range.max === undefined || number <= range.max) &&
    // A whole number is digits: JavaScript prints 1e21 and above with an exponent, which no
    // engine reads as an integer.
    (range.whole !== true || (Number.isInteger(number) && Math.abs(number) < 1e21)) &&
    (range.nonZero !== true || number !== 0)
  );
};

// A text form as a read value, or `InvalidValue` for a number outside the property's range.
const within = (
  where: string,
  range: Range | undefined,
  kind: Kind,
  text: string,
  written: string,
): Read => {
  if (!inRange(range, kind, text)) {
    throw new InvalidValue({ where, value: written, takes: `It takes ${ranged(range ?? {})}.` });
  }

  // The least number, where fewer engines read it than the key: held to the build's baseline.
  const few =
    range?.leastBy !== undefined && measured.includes(kind) && Number.parseFloat(text) === range.min
      ? below(range.leastBy)
      : undefined;

  if (few !== undefined) throw new InvalidValue({ where, value: written, takes: few });

  return kind === "length" && text.endsWith("%")
    ? { kind, tree: [text], math: false, reads: [], percent: true }
    : { kind, tree: [text], math: false, reads: [] };
};

// A length or a number as a tree holds it: `-.5px` for "-0.5px".
const measureText = /^-?(?:\d+\.?\d*|\.\d+)[A-Za-z%]*$/;

// A composed value, held to what the property reads of it beyond its kind. The two lengths of a
// pair are held to the property's range as one length is: `border-spacing:2px -4px` is dropped
// as `border-spacing:-4px` is. A length inside a calculation or a function is no length of the
// pair. And tracks that repeat are refused where the property takes them written out.
const composedWithin = (where: string, range: Range | undefined, kind: Kind, tree: Tree): void => {
  if (range?.repeats === false && Predicate.isString(tree[0]) && tree[0].startsWith("repeat(")) {
    throw new InvalidValue({
      where,
      value: "a repeat of tracks",
      takes:
        "It takes its tracks written out: Css.tracks with no count. A browser reads repeat() in gridTemplateRows and gridTemplateColumns alone.",
    });
  }

  const [name] = tree;

  if (
    kind === "ident" &&
    Predicate.isString(name) &&
    range?.reserved?.includes(name.toLowerCase()) === true
  ) {
    throw new InvalidValue({
      where,
      value: `the name ${JSON.stringify(name)}`,
      takes: `The property keeps ${range.reserved.map((word) => JSON.stringify(word)).join(", ")} for itself: a name is another word.`,
    });
  }

  // A tag is quoted with no escape in it: a quote or a backslash would be written as two.
  const text = tree.filter(Predicate.isString).join("");

  if (kind === "string" && range?.tag === true && !/^"[ !#-[\]-~]{1,4}"$/.test(text)) {
    throw new InvalidValue({
      where,
      value: text,
      takes:
        "It takes an OpenType tag: Css.str of 1 to 4 characters of printable ASCII, with no quote or backslash.",
    });
  }

  if (kind === "pair") measuresWithin(where, range, tree);
};

// The lengths of a pair, each held to the key's range. A length inside a calculation or a
// function is no length of the pair.
const measuresWithin = (where: string, range: Range | undefined, tree: Tree): void => {
  let depth = 0;

  for (const piece of tree) {
    if (!Predicate.isString(piece)) continue;

    if (piece.endsWith("(")) depth += 1;
    else if (piece === ")") depth -= 1;
    else if (depth === 0 && measureText.test(piece)) {
      within(where, range, "length", piece, shown(piece));
    }
  }
};

// A side of an anchor, read by the insets alone. Each side `Css.anchor` writes is flow-relative,
// and one of either axis.
const sideWithin = (where: string, sided: true | undefined): void => {
  if (sided === undefined) {
    throw new InvalidValue({
      where,
      value: "a side of an anchor",
      takes: "Css.anchor is read by the insets: insetBlockStart, insetInlineEnd.",
    });
  }
};

/**
 * Holds a value written for a key to what the key reads of an anchor. A browser reads
 * `anchor()` in the insets alone, and `anchor-size()` in the insets,
 * the sizes and the margins; anywhere else the declaration is dropped when it is computed, which
 * no parser reports. A token whose default reads an anchor is known to no build.
 */
export const anchoredWithin = (where: string, range: Range | undefined, tree: Tree): void => {
  for (const piece of tree) {
    if (piece === "anchor-size(" && range?.anchorSize !== true) {
      throw new InvalidValue({
        where,
        value: "a size of an anchor",
        takes: "Css.anchorSize is read by the insets, the sizes and the margins.",
      });
    }

    if (piece === "anchor(") sideWithin(where, range?.anchor);
  }
};

/** The key a value is read for, by its letters: none where a constructor reads it. */
interface KeyOf {
  readonly key?: string | undefined;
}

/** What one written value comes to: its text, and the facts it reads. */
export interface Read {
  readonly kind: Kind | undefined;
  readonly tree: Tree;
  readonly math: boolean;
  readonly reads: ReadonlyArray<string>;
  /** As `Composed` has them. */
  readonly held?: ReadonlyArray<string> | undefined;
  readonly percent?: true | undefined;
  readonly zoom?: ReadonlyArray<Zoom> | undefined;
  readonly tinted?: true | undefined;
}

// A composed value as its key reads it, or `undefined` for one the key does not take.
const readComposed = (
  where: string,
  spec: Pick<Spec, "kinds" | "words" | "range" | "many" | "seqs"> &
    Partial<Pick<Spec, "frames" | "some" | "engines" | "kindsBy" | "seqsBy">> &
    KeyOf,
  input: Composed,
): Read | undefined => {
  const kind = kindOf(input);

  if (kind === "list") {
    return spec.many === undefined ? undefined : listed(where, spec, spec.many, input);
  }

  if (kind === "seq") {
    return spec.seqs === undefined ? undefined : sequenced(where, spec, spec.seqs, input);
  }

  // A percentage is a length that is a percentage: `<length-percentage>` takes it, as it takes
  // "50%" written as text.
  if (!spec.kinds.includes(kind) && !(kind === "percentage" && spec.kinds.includes("length"))) {
    return undefined;
  }

  composedWithin(where, spec.range, kind, input.tree);

  if ((input.percent === true || kind === "percentage") && spec.range?.percent === false) {
    throw new InvalidValue({
      where,
      value: "a length that may be a percentage",
      takes: "It takes a length that is no percentage.",
    });
  }

  // What `if()` and `random-item()` choose among, each held to the key as one value of it is.
  for (const choice of input.choices ?? []) {
    read(where, { ...spec, kinds: [kind], words: [] }, choice);
  }

  enoughOf(where, spec, kind, aKind(kind));

  heldUnder(where, spec.key, spec.kindsBy?.[kind] ?? spec.engines, input.held ?? []);

  return {
    kind,
    tree: input.tree,
    math: input.math,
    reads: input.reads,
    held: input.held,
    percent: kind === "percentage" ? true : input.percent,
    zoom: input.zoom,
    tinted: input.tinted,
  };
};

// A keyword held to the baseline of the build: enough engines read it, or `InvalidValue`.
const enough = (
  where: string,
  spec: Partial<Pick<Spec, "some" | "engines">>,
  word: string,
): void => {
  const few = below(spec.some?.[word] ?? spec.engines);

  if (few !== undefined) throw new InvalidValue({ where, value: shown(word), takes: few });
};

// A kind held to the baseline of the build where fewer engines read it than read the key:
// `counterReset` takes `Css.reversed` in Firefox alone.
const enoughOf = (
  where: string,
  spec: Partial<Pick<Spec, "kindsBy">>,
  kind: Kind,
  value: string,
): void => {
  const few = below(spec.kindsBy?.[kind]);

  if (few !== undefined) throw new InvalidValue({ where, value, takes: few });
};

// As the types refuse it (`Uncanonical` of Look.ts): they read a text that starts as a number
// does a character at a time, and no longer one.
const overlong = (where: string, input: Single): void => {
  if (Predicate.isString(input) && input.length > 256 && !/^[A-Za-z#]/.test(input)) {
    throw new InvalidValue({
      where,
      value: `a text of ${input.length} characters`,
      takes: "A value written as a number with its unit is at most 256 characters.",
    });
  }
};

/**
 * Reads something written where values of `kinds` and the keywords `words` are taken: a composed
 * value of one of the kinds, a text form of one, or a keyword. Anything else is `InvalidValue`,
 * which is what a value behind a cast meets.
 */
export const read = (
  where: string,
  spec: Pick<Spec, "kinds" | "words" | "range" | "many" | "seqs" | "unread" | "physical"> &
    Partial<Pick<Spec, "frames" | "some" | "engines" | "kindsBy" | "seqsBy">> &
    KeyOf,
  input: Single,
): Read => {
  if (isComposed(input)) {
    const made = readComposed(where, spec, input);

    if (made !== undefined) return made;
  } else {
    overlong(where, input);

    for (const kind of spec.kinds) {
      const text = textOf(kind, input);

      if (text !== undefined) {
        enoughOf(where, spec, kind, shown(input));

        return within(where, spec.range, kind, text, shown(input));
      }
    }

    if (Predicate.isString(input) && spec.words.includes(input)) {
      enough(where, spec, input);

      return { kind: undefined, tree: [input], math: false, reads: [] };
    }
  }

  throw new InvalidValue({
    where,
    value: isComposed(input) ? aKind(kindOf(input)) : shown(input),
    takes: refusedWord(spec, input),
  });
};

// What is said of a value a key does not take: of a keyword no engine reads, and of a physical
// one, why, and then what the key takes.
const refusedWord = (
  spec: Pick<Spec, "kinds" | "words" | "unread" | "physical">,
  input: Single,
) => {
  const flow =
    Predicate.isString(input) && spec.physical !== undefined && Object.hasOwn(spec.physical, input)
      ? spec.physical[input]
      : undefined;

  if (flow !== undefined) {
    return `It is a physical keyword: write "${flow}", which means the same in a horizontal writing mode from left to right and follows the flow in every other.`;
  }

  if (Predicate.isString(input) && spec.unread?.includes(input) === true) {
    return `A specification gives the keyword, and ${unreadBy}. ${taken(spec.kinds, spec.words)}`;
  }

  // A number with a unit written another way than JavaScript prints it, as the types say why
  // (round c2: "1.50rem" was refused as no length, in a sentence that said a length is taken).
  return Predicate.isString(input) && misprinted.test(input)
    ? `${input} is not a number as JavaScript prints it: write ${String(Number.parseFloat(input))}${/[a-z%]+$/i.exec(input)?.[0] ?? ""}. ${taken(spec.kinds, spec.words)}`
    : taken(spec.kinds, spec.words);
};

// A number with a unit that JavaScript prints another way: a zero before it or after its last
// decimal, a plus, or a point with no digit before it or after it.
const misprinted = /^(?:\+|-?0\d|-?\.\d|-?\d+\.(?!\d)|-?\d*\.\d*0(?![\d.]))[\d.]*[a-z%]*$/i;

// A slot as the end of a sentence: what is written there.
const slotText = (slot: Pick<Spec, "kinds" | "words">): string =>
  [...slot.kinds.map((kind) => `<${kind}>`), ...slot.words].join(" | ");

// A list, each value held to what the key takes of one. Keyframes are a value of the one key
// that takes them, by the name the stylesheet's writer gives them.
const listed = (
  where: string,
  spec: Pick<Spec, "range"> &
    Partial<Pick<Spec, "frames" | "some" | "engines" | "kindsBy">> &
    KeyOf,
  many: Many,
  input: Composed,
): Read => {
  const items = input.items ?? [];
  const few = below(many.engines);

  if (few !== undefined) throw new InvalidValue({ where, value: "a list", takes: few });

  if (items.length < many.min || (many.max !== undefined && items.length > many.max)) {
    throw new InvalidValue({
      where,
      value: `a list of ${items.length}`,
      takes: `It takes a list of ${many.min}${many.max === undefined ? " or more" : ` to ${many.max}`}.`,
    });
  }

  const each = items.map((item): Tree => {
    const frames = framesOf(item);

    if (frames !== undefined) {
      if (spec.frames === true) return [Ref.Frames({ id: frames })];

      throw new InvalidValue({
        where,
        value: "keyframes",
        takes: "Keyframes are a value of animationName.",
      });
    }

    return wholeOf(
      read(
        where,
        {
          kinds: many.kinds,
          words: many.words,
          range: spec.range,
          seqs: many.seqs,
          some: spec.some,
          engines: many.engines ?? spec.engines,
          kindsBy: spec.kindsBy,
          key: spec.key,
        },
        item,
      ),
    );
  });

  return {
    kind: "list",
    tree: each.flatMap((item, index) => [...(index === 0 ? [] : [many.sep]), ...item]),
    math: false,
    reads: input.reads,
  };
};

// A sequence, held to the first of the key's sequences it is one of.
const sequenced = (
  where: string,
  spec: Partial<Pick<Spec, "engines" | "kindsBy" | "seqsBy">> & KeyOf,
  taken_: ReadonlyArray<Sequence>,
  input: Composed,
): Read => {
  const parts = input.items ?? [];

  // The first sequence the parts are, with each part read.
  const matched = ((): { readonly at: number; readonly each: ReadonlyArray<Read> } | undefined => {
    for (const [at, sequence] of taken_.entries()) {
      if (sequence.length !== parts.length) continue;

      try {
        const each = parts.map((part, index) =>
          read(
            where,
            {
              ...(sequence[index] ?? { kinds: [], words: [] }),
              engines: spec.engines,
              key: spec.key,
            },
            part,
          ),
        );

        return { at, each };
      } catch (error) {
        if (!(error instanceof InvalidValue)) throw error;
      }
    }

    return undefined;
  })();

  if (matched === undefined) {
    throw new InvalidValue({
      where,
      value: `a sequence of ${parts.map((part) => (isComposed(part) ? `a ${kindOf(part)}` : shown(part))).join(", ")}`,
      takes: `It takes one of these sequences: ${taken_.map((sequence) => sequence.map((slot) => `[${slotText(slot)}]`).join(" ")).join("; ")}.`,
    });
  }

  // Held to the baseline once it is known which sequence the parts are: a sequence and a kind
  // fewer engines read than read the key, as a keyword of `some` is.
  const by = spec.seqsBy?.[String(matched.at)];
  const few = below(by);

  if (few !== undefined) throw new InvalidValue({ where, value: "the sequence", takes: few });

  // The functions its parts carry, held to the engines that read the sequence.
  if (by !== undefined) {
    heldUnder(
      where,
      spec.key,
      by,
      matched.each.flatMap((part) => part.held ?? []),
    );
  }

  for (const [index, part] of matched.each.entries()) {
    if (part.kind !== undefined) enoughOf(where, spec, part.kind, shownPart(parts[index]));
  }

  return {
    kind: "seq",
    tree: matched.each.flatMap((part, index) => [...(index === 0 ? [] : [" "]), ...wholeOf(part)]),
    math: false,
    reads: input.reads,
  };
};

// A part of a sequence as a sentence names it.
const shownPart = (part: Single | undefined): string =>
  isComposed(part) ? aKind(kindOf(part)) : shown(part);

/** A read value as it stands alone. */
export const wholeOf = (value: Read): Tree =>
  value.math ? ["calc(", ...value.tree, ")"] : value.tree;

/** A read value as an operand of a calculation. */
export const operandOf = (value: Read): Tree =>
  value.math ? ["(", ...value.tree, ")"] : value.tree;

/** The kind of a token's default, read off what is written. */
export const kindOfWritten = (where: string, input: Single): Kind => {
  const kinds: ReadonlyArray<Kind> = ["number", "color", "time", "angle", "length"];

  const kind = isComposed(input)
    ? kindOf(input)
    : kinds.find((candidate) => textOf(candidate, input) !== undefined);

  // A list and a sequence are read by the key that takes them: a token is one value.
  if (kind === undefined || kind === "list" || kind === "seq") {
    throw new InvalidValue({
      where,
      value: shown(input),
      takes: "It takes a number, a hex color, a length, a time, an angle or a composed value.",
    });
  }

  return kind;
};

/** Whether a tree reads a token, a dynamic property or a fact of a part. */
export const refers = (tree: Tree): boolean => tree.some((piece) => !Predicate.isString(piece));

/** Whether a tree reads one token. */
export const readsVariable = (tree: Tree, id: string): boolean =>
  tree.some((piece) => !Predicate.isString(piece) && Ref.$is("Var")(piece) && piece.id === id);

/** Whether a quoted string is read as nothing: empty, or of spaces and `. , : ( )` alone. */
export const isUnspoken = (text: string): boolean => /^"[ .,:()]*"$/.test(text);

/** A string as CSS quotes it. Every character that could end the string or the rule is escaped. */
export const quoted = (text: string): string =>
  `"${text.replaceAll(/["\\<>{};\n\r\f]/g, (char) => `\\${char.codePointAt(0)?.toString(16) ?? ""} `)}"`;

/** A finite number as CSS text, or `InvalidValue`. */
export const finite = (where: string, value: number): string => {
  const text = numberText(value);

  if (text === undefined) {
    throw new InvalidValue({ where, value: shown(value), takes: "It takes a finite number." });
  }

  return text;
};
