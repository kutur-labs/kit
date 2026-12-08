// What the generator of the property table is told by hand. scripts/properties.ts reads the
// W3C's data (@webref/css) and types every longhand it can from the grammar alone: keywords,
// and the value types named under `terminals`. Everything else it knows is in this file, so
// what the data does not say is in one place:
//
// - `terminals`: the CSS value types a kind of `Css` stands for.
// - `byHand`: a part of a property's grammar the generator does not read, with the kinds whose
//   constructors write it.
// - `untyped`: a part of a property's grammar no look can write, with the reason. The gap.
// - `excluded`: a longhand of the data no look sets, with the reason.
// - `whole`: a shorthand of the data a look sets as one key.
// - `added`: a key of a look the data has no longhand for.
//
// The generator fails on an entry here that the data no longer has, and on a part of a grammar
// that is in none of the lists.

import type { Kind } from "../src/Css.ts";
import type { Range } from "../src/internal/table.ts";

/** What a CSS value type is written as: values of some kinds, or keyframes. */
export type Stands = Kind | "~frames";

/**
 * The value types a kind stands for. A type left out is read through to its own grammar.
 */
/** The kinds each value type stands for, by the type's name in the data. */
export interface Terminals {
  readonly [type: string]: ReadonlyArray<Stands>;
}

export const terminals: Terminals = {
  color: ["color"],
  "length-percentage": ["length"],
  length: ["length"],
  percentage: ["percentage"],
  number: ["number"],
  integer: ["number"],
  time: ["time"],
  angle: ["angle"],
  resolution: ["resolution"],
  string: ["string"],
  url: ["url"],
  image: ["image", "url"],
  "easing-function": ["easing"],
  position: ["position", "pair"],
  "bg-position": ["position", "pair"],
  "custom-ident": ["ident"],
  "dashed-ident": ["dashed"],
  "anchor-name": ["dashed"],
  "counter-style-name": ["ident"],
  "counter-name": ["ident"],
  ratio: ["number", "ratio"],
  "basic-shape": ["clip"],
  "filter-value-list": ["filter", "url"],
  "track-list": ["tracks"],
  "auto-track-list": ["tracks"],
  "track-size": ["length", "tracks"],
  "superellipse()": ["corner"],
  "transform-list": ["transform"],
  "anchor()": ["length"],
  "anchor-size()": ["length"],
  "calc-size()": ["length"],
  "single-transition-property": ["properties"],
  "keyframes-name": ["~frames"],
  "scroll()": ["timeline"],
  "view()": ["timeline"],
  "symbols()": ["symbols"],
  "ray()": ["ray"],
  "feature-tag-value": ["feature"],
  "marker-ref": ["url"],
  "attr()": ["string"],
  counter: ["string"],
  "opentype-tag": ["string"],
  flex: ["tracks"],
  "inset()": ["clip"],
  "rect()": ["clip"],
  "xywh()": ["clip"],
  "reversed-counter-name": ["reversed"],
};

/** A part of a grammar written by constructors the generator cannot name from the data. */
export interface ByHand {
  /** The parts of the grammar, as the generator prints them, that these kinds write. */
  readonly covers: ReadonlyArray<string>;
  readonly kinds: ReadonlyArray<Stands>;
  readonly words?: ReadonlyArray<string>;
  readonly range?: Range;
  /** What joins the values of a list of these kinds, where the covered part is a list. */
  readonly listed?: "," | " ";
  /** What of the covered parts no constructor writes: a gap inside a part that is typed. */
  readonly lacks?: string;
}

const stretched = [
  "stretch( <length-percentage [0,∞]> )",
  "fit-content( <length-percentage [0,∞]> )",
];

// `Css.fitContent` and `Css.stretch` make a length.
const sized: ByHand = { covers: stretched, kinds: ["length"] };

// One corner's radius across and one down: `Css.list` of two lengths is the slash-less form.
const ruleLists =
  "a list of rules with repeat(): one value for every rule is typed, and Css.list of them";

const lineStyles = [
  "none",
  "hidden",
  "dotted",
  "dashed",
  "solid",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
];

// `Css.span(2)`, and `Css.span(2, name)` for the lines of a name.
const spanned: ByHand = {
  covers: ["[ span && [ <integer [1,∞]> || <custom-ident> ] ]"],
  kinds: ["span"],
};

const trackWords = ["auto", "min-content", "max-content"];

const radius: ByHand = {
  covers: ["<length-percentage [0,∞]> [ / <length-percentage [0,∞]> ]?"],
  kinds: ["length"],
};

const clipMargin: ByHand = {
  covers: ["<visual-box> || <length>"],
  kinds: ["length"],
  range: { min: 0 },
  lacks: "the box the margin is measured from",
};

const range: ByHand = {
  covers: ["[ normal | <length-percentage> | <timeline-range-name> <length-percentage>? ]#"],
  kinds: ["length", "range"],
  words: ["normal"],
};

/**
 * By the property's name in CSS. Each entry names what it covers, so an entry the data has
 * outgrown fails the generator.
 */
/** The parts typed by hand, by the property's name in CSS. */
export interface TypedByHand {
  readonly [property: string]: ByHand;
}

export const byHand: TypedByHand = {
  "block-size": sized,
  "inline-size": sized,
  "min-block-size": sized,
  "min-inline-size": sized,
  "max-block-size": sized,
  "max-inline-size": sized,
  "column-width": sized,
  "flex-basis": sized,
  "border-start-start-radius": radius,
  "border-start-end-radius": radius,
  "border-end-start-radius": radius,
  "border-end-end-radius": radius,
  "overflow-clip-margin": clipMargin,
  "animation-range-start": range,
  "animation-range-end": range,
  "column-rule-color": {
    covers: [
      "<line-color-or-repeat>#",
      "<line-color-or-repeat>#? , <auto-repeat-line-color> , <line-color-or-repeat>#?",
    ],
    kinds: ["color"],
    lacks: ruleLists,
  },
  "row-rule-color": {
    covers: [
      "<line-color-or-repeat>#",
      "<line-color-or-repeat>#? , <auto-repeat-line-color> , <line-color-or-repeat>#?",
    ],
    kinds: ["color"],
    lacks: ruleLists,
  },
  "column-rule-style": {
    covers: [
      "<line-style-or-repeat>#",
      "<line-style-or-repeat>#? , <auto-repeat-line-style> , <line-style-or-repeat>#?",
    ],
    kinds: [],
    words: lineStyles,
    lacks: ruleLists,
  },
  "row-rule-style": {
    covers: [
      "<line-style-or-repeat>#",
      "<line-style-or-repeat>#? , <auto-repeat-line-style> , <line-style-or-repeat>#?",
    ],
    kinds: [],
    words: lineStyles,
    lacks: ruleLists,
  },
  "column-rule-width": {
    covers: [
      "<line-width-or-repeat>#",
      "<line-width-or-repeat>#? , <auto-repeat-line-width> , <line-width-or-repeat>#?",
    ],
    kinds: ["length"],
    words: ["hairline", "thin", "medium", "thick"],
    range: { min: 0 },
    lacks: ruleLists,
  },
  "row-rule-width": {
    covers: [
      "<line-width-or-repeat>#",
      "<line-width-or-repeat>#? , <auto-repeat-line-width> , <line-width-or-repeat>#?",
    ],
    kinds: ["length"],
    words: ["hairline", "thin", "medium", "thick"],
    range: { min: 0 },
    lacks: ruleLists,
  },
  "vertical-align": {
    covers: ["[ first | last ] || <'alignment-baseline'> || <'baseline-shift'>"],
    kinds: ["length"],
    words: [
      "baseline",
      "top",
      "middle",
      "bottom",
      "text-top",
      "text-bottom",
      "sub",
      "super",
      "center",
      "alphabetic",
      "ideographic",
      "central",
      "mathematical",
      "first",
      "last",
    ],
    lacks: "first or last beside a baseline or a shift",
  },
  // `Css.shadow` is one layer and `Css.shadows` several.
  "box-shadow": { covers: ["<spread-shadow>#"], kinds: ["shadow"] },
  "grid-row-start": spanned,
  "grid-row-end": spanned,
  "grid-column-start": spanned,
  "grid-column-end": spanned,
  "text-shadow": { covers: ["<shadow>#"], kinds: ["textShadow"] },
  "font-family": {
    covers: ["[ <font-family-name> | <generic-font-family> ]#"],
    kinds: ["fontFamily"],
  },
  "transition-property": { covers: ["<single-transition-property>#"], kinds: ["properties"] },
  "will-change": { covers: ["<animateable-feature>#"], kinds: ["properties"] },
  "transition-duration": { covers: ["<time [0s,∞]>#"], kinds: ["time", "times"] },
  "transition-delay": { covers: ["<time>#"], kinds: ["time", "times"] },
  "animation-delay": {
    covers: ["[ <'animation-delay-start'> <'animation-delay-end'>? ]#"],
    kinds: ["time"],
  },
  "grid-template-columns": {
    covers: ["subgrid <line-name-list>?"],
    kinds: ["tracks"],
    words: ["subgrid"],
  },
  "grid-template-rows": {
    covers: ["subgrid <line-name-list>?"],
    kinds: ["tracks"],
    words: ["subgrid"],
  },
  "grid-auto-rows": { covers: ["<track-size>+"], kinds: ["length", "tracks"], words: trackWords },
  "grid-auto-columns": {
    covers: ["<track-size>+"],
    kinds: ["length", "tracks"],
    words: trackWords,
  },
  "grid-template-areas": { covers: ["<string>+"], kinds: ["areas"] },
  "background-size": {
    covers: ["<bg-size>#"],
    kinds: ["length", "pair"],
    words: ["auto", "cover", "contain"],
  },
  "mask-size": {
    covers: ["<bg-size>#"],
    kinds: ["length", "pair"],
    words: ["auto", "cover", "contain"],
  },
  "border-spacing": {
    covers: ["<length [0,∞]>{1,2}"],
    kinds: ["length", "pair"],
    range: { min: 0 },
  },
  translate: {
    covers: ["<length-percentage> [ <length-percentage> <length>? ]?"],
    kinds: ["length", "pair"],
  },
  scale: { covers: ["[ <number> | <percentage> ]{1,3}"], kinds: ["number", "factors"] },
  rotate: { covers: ["[ x | y | z | <number>{3} ] && <angle>"], kinds: ["angle", "turned"] },
  "transform-origin": {
    covers: [
      "[ left | center | right | <length-percentage> ] [ top | center | bottom | <length-percentage> ] <length>?",
      "[ [ center | left | right ] && [ center | top | bottom ] ] <length>?",
      "<length-percentage>",
    ],
    kinds: ["position", "pair"],
  },
  content: {
    covers: ["[ <content-replacement> | <content-list> ] [ / <alt-text> ]?"],
    kinds: ["string", "image", "url", "content"],
  },
  quotes: { covers: ["[ <string> <string> ]+"], kinds: ["quotes"] },
  "font-style": {
    covers: ["oblique <angle [-90deg,90deg]>?"],
    kinds: ["slant"],
    words: ["oblique"],
  },
  // `Css.feature("wght", 625)`, one or a list of them.
  "font-variation-settings": {
    covers: ["[ <opentype-tag> <number> ]#"],
    kinds: ["feature"],
    listed: ",",
  },
  "font-feature-settings": {
    covers: ["<feature-tag-value>#"],
    kinds: ["feature"],
    listed: ",",
  },
  "offset-path": { covers: ["<offset-path> || <coord-box>"], kinds: ["clip", "ray", "url"] },
  "position-try-fallbacks": {
    covers: ["[ [ <dashed-ident> || <try-tactic> ] | <position-area> ]#"],
    kinds: ["dashed"],
    words: ["flip-block", "flip-inline", "flip-start", "flip-block flip-inline"],
  },
  "color-scheme": {
    covers: ["[ light | dark | <custom-ident> ]+ && only?"],
    kinds: [],
    words: ["light", "dark", "light dark", "only light", "only dark"],
  },
  "text-overflow": {
    covers: ["[ clip | ellipsis | <string> | fade | <fade()> ]{1,2}"],
    kinds: ["string"],
    words: ["clip", "ellipsis"],
  },
  cursor: {
    covers: ["[ <cursor-image> , ]* <cursor-predefined>"],
    kinds: ["cursor"],
    words: [
      "auto",
      "default",
      "none",
      "context-menu",
      "help",
      "pointer",
      "progress",
      "wait",
      "cell",
      "crosshair",
      "text",
      "vertical-text",
      "alias",
      "copy",
      "move",
      "no-drop",
      "not-allowed",
      "grab",
      "grabbing",
      "e-resize",
      "n-resize",
      "ne-resize",
      "nw-resize",
      "s-resize",
      "se-resize",
      "sw-resize",
      "w-resize",
      "ew-resize",
      "ns-resize",
      "nesw-resize",
      "nwse-resize",
      "col-resize",
      "row-resize",
      "all-scroll",
      "zoom-in",
      "zoom-out",
    ],
  },
};

const nested = "a list inside a list or a sequence, which Css.list and Css.seq do not write";

const stripes = { "stripes( <color-stripe># )": "no constructor writes stripes()" };

const decibel = { "<url> <decibel>?": "no kind is a level in decibels" };

const child = { "child( <integer> )": "no constructor writes child()" };

const nav = {
  "<id> [ current | root | <target-name> ]?": "no kind is an element's id, and none a frame's name",
};

const triggerRange = {
  "[ normal | <length-percentage> | <timeline-range-name> <length-percentage>? ]#":
    "Css.range is typed for animationRangeStart and animationRangeEnd alone",
};

const activeRange = {
  "[ auto | normal | <length-percentage> | <timeline-range-name> <length-percentage>? ]#":
    "Css.range is typed for animationRangeStart and animationRangeEnd alone",
};

const voice = {
  "<frequency [0Hz,∞]> && absolute": "no kind is a frequency",
  "[ [ x-low | low | medium | high | x-high ] || [ <frequency [0Hz,∞]> | <semitones> | <percentage> ] ]":
    "no kind is a frequency",
};

/**
 * The gap: a part of a property's grammar no look can write, with the reason. The property's
 * other values are typed.
 */
/** A reason for each part of a grammar, as the generator prints the part. */
export interface Reasons {
  readonly [part: string]: string;
}

/** The untyped parts, by the property's name in CSS. */
export interface Untyped {
  readonly [property: string]: Reasons;
}

export const untyped: Untyped = {
  "animation-range-center": {
    "[ normal | [ <length-percentage> | <timeline-range-center-subject> <length-percentage>? ] ]#":
      "the data gives <timeline-range-center-subject> in prose",
  },
  "animation-trigger": { "[ none | [ <dashed-ident> <animation-action>+ ]+ ]#": nested },
  "bookmark-label": {
    "[ <string> | <image> | <attr()> | contents | <quote> | <leader()> | <target> | <string()> | <content()> | <counter> | <symbolic-glyph> ]+":
      "no constructor writes leader(), target-counter(), string() or content()",
  },
  "border-block-start-color": stripes,
  "border-block-end-color": stripes,
  "border-inline-start-color": stripes,
  "border-inline-end-color": stripes,
  "outline-color": stripes,
  content: { "element( <id-selector> )": "no constructor writes element()" },
  "copy-into": {
    "[ [ <custom-ident> <content-level> ] [, <custom-ident> <content-level> ]* ]?": nested,
  },
  "cue-after": decibel,
  "cue-before": decibel,
  "dynamic-range-limit": {
    "dynamic-range-limit-mix( [ <'dynamic-range-limit'> && <percentage [0,100]> ]# )":
      "no constructor writes dynamic-range-limit-mix()",
  },
  "event-trigger": { "[ <'event-trigger-name'> <'event-trigger-source'> ]#": nested },
  "event-trigger-source": {
    "[ none | <event-function>+ [ / <event-function>+ ]? ]#": "no constructor writes event()",
  },
  fill: child,
  stroke: child,
  "fill-image": { "<paint>#": "no list of paints is written: one paint is" },
  "stroke-image": { "<paint>#": "no list of paints is written: one paint is" },
  float: {
    "snap-block( <length> , [ start | end | near ]? )": "no constructor writes snap-block()",
    "snap-inline( <length> , [ left | right | near ]? )": "no constructor writes snap-inline()",
  },
  "font-palette": {
    "palette-mix( <color-interpolation-method>? , [ <'font-palette'> && <percentage [0,100]>? ]# )":
      "no constructor writes palette-mix()",
  },
  "font-variant-alternates": {
    "[ stylistic( <font-feature-value-name> ) || historical-forms || styleset( <font-feature-value-name># ) || character-variant( <font-feature-value-name># ) || swash( <font-feature-value-name> ) || ornaments( <font-feature-value-name> ) || annotation( <font-feature-value-name> ) ]":
      "its functions name values of @font-feature-values, which no module declares",
  },
  "link-parameters": { "<param()>#": "no constructor writes param()" },
  "math-depth": { "add( <integer> )": "no constructor writes add()" },
  "nav-down": nav,
  "nav-left": nav,
  "nav-right": nav,
  "nav-up": nav,
  "portal-stage": { "[ auto | <length> ]{1,4} [ / [ auto | <length> ]{1,2} ]?": nested },
  position: { "running( <custom-ident> )": "no constructor writes running()" },
  "string-set": { "[ <custom-ident> <string>+ ]#": nested },
  "timeline-trigger-activation-range-start": triggerRange,
  "timeline-trigger-activation-range-end": triggerRange,
  "timeline-trigger-active-range-start": activeRange,
  "timeline-trigger-active-range-end": activeRange,
  "timeline-trigger-source": {
    "[ none | auto | [ <dashed-ident> | <scroll()> | <view()> ]+ ]#": nested,
  },
  "voice-family": {
    "[ <voice-family-name> | <generic-voice> ]#": "no constructor writes a voice",
  },
  "voice-pitch": voice,
  "voice-range": voice,
  "voice-volume": {
    "[ [ x-soft | soft | medium | loud | x-loud ] || <decibel> ]": "no kind is a level in decibels",
  },
};

/** A longhand of the data no look sets, with the reason. */
export const excluded: Reasons = {
  all: "it resets every property, so it shares a longhand with every key of a look",
  clip: "obsolete: clipPath replaced it",
  "glyph-orientation-vertical": "obsolete: textOrientation replaced it",
  "page-break-after": "obsolete: breakAfter replaced it",
  "page-break-before": "obsolete: breakBefore replaced it",
  "page-break-inside": "obsolete: breakInside replaced it",
  "-webkit-user-select": "a prefixed spelling of userSelect, which the stylesheet writes",
  "-webkit-box-align": "the compatibility standard names it and gives no grammar",
  "-webkit-box-flex": "the compatibility standard names it and gives no grammar",
  "-webkit-box-ordinal-group": "the compatibility standard names it and gives no grammar",
  "-webkit-box-orient": "the compatibility standard names it and gives no grammar",
  "-webkit-box-pack": "the compatibility standard names it and gives no grammar",
  "background-tbd": "a placeholder of the draft, not a property",
  "max-lines": "set by lineClamp",
  "block-ellipsis": "set by lineClamp",
  continue: "set by lineClamp",
  "alignment-baseline": "set by verticalAlign",
  "baseline-shift": "set by verticalAlign",
  "baseline-source": "set by verticalAlign",
  "overflow-clip-margin-block-start": "set by overflowClipMargin",
  "overflow-clip-margin-block-end": "set by overflowClipMargin",
  "overflow-clip-margin-inline-start": "set by overflowClipMargin",
  "overflow-clip-margin-inline-end": "set by overflowClipMargin",
  "background-repeat-x": "set by backgroundRepeat",
  "background-repeat-y": "set by backgroundRepeat",
  "background-repeat-block": "set by backgroundRepeat",
  "background-repeat-inline": "set by backgroundRepeat",
  "background-position-block": "set by backgroundPosition",
  "background-position-inline": "set by backgroundPosition",
};

/**
 * A shorthand of the data a look sets as one key, because the browsers read it as one property.
 * Its longhands in the data are excluded: they would set what the key sets.
 */
/** A shorthand set as one key: why, and the longhands of it that stay keys of their own. */
export interface Whole {
  readonly [property: string]: { readonly reason: string; readonly keeps?: ReadonlyArray<string> };
}

export const whole: Whole = {
  "background-position": { reason: "a look places a background with one value" },
  "box-shadow": { reason: "a shadow is one value, made by Css.shadow" },
  "overflow-clip-margin": { reason: "a look sets one margin for the four sides" },
  "animation-delay": { reason: "a delay is one time" },
  "vertical-align": { reason: "a look aligns a box in its line with one value" },
  // `text-align-last` is a longhand of its own in every browser, and `text-align` leaves it be.
  "text-align": { reason: "a look aligns text with one value", keeps: ["text-align-last"] },
};

/**
 * The logical property groups a look spells by axis. A look has one spelling of each property:
 * the flow-relative one where CSS has a physical one beside it, and for these the axis, which
 * is what a scroller's part names.
 */
export const byAxis: ReadonlyArray<string> = ["overflow", "overscroll-behavior"];

/** A key of a look the data has no longhand for. */
/** The keys the data has no longhand for, each with what it takes. */
export interface Added {
  readonly [key: string]: {
    readonly kinds: ReadonlyArray<Kind>;
    readonly words: ReadonlyArray<string>;
    readonly range?: Range;
  };
}

export const added: Added = {
  // One key for the two prefixed properties a browser on macOS reads, which have no standard one.
  fontSmoothing: { kinds: [], words: ["auto", "antialiased"] },
  // The lines a block of text shows before it is cut with an ellipsis. Every browser reads it
  // under the prefixed name, on an element with `display: "-webkit-box"` and a hidden overflow.
  lineClamp: { kinds: ["number"], words: ["none"], range: { min: 1, whole: true } },
};

// A line of a grid is counted from 1, or from -1 back.
const line = { range: { whole: true, nonZero: true } } as const;

/** What a key takes beside what the data says, and the range it reads where the data has none. */
/** What a key takes besides, by the property's name in CSS. */
export interface Also {
  readonly [property: string]: {
    readonly kinds?: ReadonlyArray<Kind>;
    readonly words?: ReadonlyArray<string>;
    readonly range?: Range;
  };
}

export const also: Also = {
  // SVG gives a paint as a color; the data has the grammar of a draft that splits `fill` up.
  fill: { kinds: ["color"], words: ["context-fill", "context-stroke"] },
  stroke: { kinds: ["color"], words: ["context-fill", "context-stroke"] },
  // What `lineClamp` cuts lines in: the one layout every browser clamps.
  display: { words: ["-webkit-box"] },
  // The data has a counter style as a name: these are the ones CSS defines.
  "list-style-type": {
    words: [
      "disc",
      "circle",
      "square",
      "decimal",
      "decimal-leading-zero",
      "lower-roman",
      "upper-roman",
      "lower-alpha",
      "upper-alpha",
      "lower-latin",
      "upper-latin",
      "lower-greek",
      "disclosure-open",
      "disclosure-closed",
    ],
  },
  "stroke-width": { range: { min: 0 } },
  // A browser drops `repeat()` in the tracks a grid adds.
  "grid-auto-rows": { range: { min: 0, repeats: false } },
  "grid-auto-columns": { range: { min: 0, repeats: false } },
  "aspect-ratio": { range: { min: 0 } },
  "grid-row-start": line,
  "grid-row-end": line,
  "grid-column-start": line,
  "grid-column-end": line,
  // CSS clamps an opacity outside 0 to 1: a look refuses it, since it is drawn as another.
  opacity: { range: { min: 0, max: 1 } },
};
