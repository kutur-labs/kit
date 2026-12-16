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
export type Stands = Kind | "~frames" | "~anchor" | "~anchorSize";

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
  // An anchor `Css.anchorName` made: a dashed name of the author's would be every package's.
  "anchor-name": ["anchor"],
  // A predefined style by its name (`Css.ident("georgian")`), or one `CounterStyle.make` made.
  "counter-style-name": ["ident", "counterStyle"],
  // A palette `FontPalette.make` made: a dashed name of the author's names a rule nobody wrote.
  "palette-identifier": ["palette"],
  "counter-name": ["ident"],
  ratio: ["number", "ratio"],
  // A rectangle (`inset()`, `rect()`, `xywh()`) is a shape of its own kind: `object-view-box` takes
  // it and no other shape.
  "basic-shape": ["clip", "rect", "path"],
  "filter-value-list": ["filter", "url"],
  "track-list": ["tracks"],
  "auto-track-list": ["tracks"],
  "track-size": ["length", "tracks"],
  "superellipse()": ["corner"],
  "transform-list": ["transform"],
  // A length, and a mark on the key: `Css.anchor` is read where the grammar has `anchor()`.
  "anchor()": ["length", "~anchor"],
  "anchor-size()": ["length", "~anchorSize"],
  // A size of `auto` is taken where the key takes `auto`, and the other intrinsic sizes by
  // every size: the engines decide which key reads which.
  "calc-size()": ["size", "autoSize"],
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
  "inset()": ["rect"],
  "rect()": ["rect"],
  "xywh()": ["rect"],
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
  // The initial box: discovery finds a keyword by the style it computes, and this one computes
  // the style an element has already.
  words: ["padding-box"],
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

// A range of a trigger's timeline is a range of an animation's: `Css.range("entry", "25%")`.
const activeRange: ByHand = {
  covers: ["[ auto | normal | <length-percentage> | <timeline-range-name> <length-percentage>? ]#"],
  kinds: ["length", "range"],
  words: ["auto", "normal"],
};

export const byHand: TypedByHand = {
  "dynamic-range-limit": {
    covers: ["dynamic-range-limit-mix( [ <'dynamic-range-limit'> && <percentage [0,100]> ]# )"],
    kinds: ["rangeLimit"],
  },
  // The alternates of a family `FontFeatures.make` names, which `FontFeatures.alternates`
  // writes with `historical-forms` where it is given.
  "font-variant-alternates": {
    covers: [
      "[ stylistic( <font-feature-value-name> ) || historical-forms || styleset( <font-feature-value-name># ) || character-variant( <font-feature-value-name># ) || swash( <font-feature-value-name> ) || ornaments( <font-feature-value-name> ) || annotation( <font-feature-value-name> ) ]",
    ],
    kinds: ["alternates"],
    words: ["historical-forms"],
  },
  "font-palette": {
    covers: [
      "palette-mix( <color-interpolation-method>? , [ <'font-palette'> && <percentage [0,100]>? ]# )",
    ],
    kinds: ["palette"],
  },
  "timeline-trigger-activation-range-start": range,
  "timeline-trigger-activation-range-end": range,
  "timeline-trigger-active-range-start": activeRange,
  "timeline-trigger-active-range-end": activeRange,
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
  // One time, or `Css.list` of one a property the transition names.
  "transition-duration": {
    covers: ["<time [0s,∞]>#"],
    kinds: ["time"],
    range: { min: 0 },
    listed: ",",
  },
  "transition-delay": { covers: ["<time>#"], kinds: ["time"], listed: "," },
  "animation-delay": {
    covers: ["[ <'animation-delay-start'> <'animation-delay-end'>? ]#"],
    kinds: ["time"],
    listed: ",",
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
  // One size, or `Css.list` of one a layer.
  "background-size": {
    covers: ["<bg-size>#"],
    kinds: ["length", "pair"],
    words: ["auto", "cover", "contain"],
    listed: ",",
  },
  "mask-size": {
    covers: ["<bg-size>#"],
    kinds: ["length", "pair"],
    words: ["auto", "cover", "contain"],
    listed: ",",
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
  // `Css.axis("wght", 625)`, one or a list of them.
  "font-variation-settings": {
    covers: ["[ <opentype-tag> <number> ]#"],
    kinds: ["axis"],
    listed: ",",
  },
  "font-feature-settings": {
    covers: ["<feature-tag-value>#"],
    kinds: ["feature"],
    listed: ",",
  },
  "offset-path": {
    covers: ["<offset-path> || <coord-box>"],
    kinds: ["clip", "rect", "path", "ray", "url"],
  },
  // One function or one reference, or `Css.list` of them: each is drawn over the one before.
  // A name with no rule behind it names nothing: a page is one `Page.make` made, and a view
  // transition one `ViewTransition.make` made.
  page: { covers: ["<custom-ident>"], kinds: ["page"] },
  "view-transition-name": { covers: ["<custom-ident>"], kinds: ["transition"] },
  // A class is one `ViewTransition.makeClass` made, alone or in `Css.list`.
  "view-transition-class": { covers: ["<custom-ident>+"], kinds: ["transitionClass"], listed: " " },
  filter: { covers: ["<filter-value-list>"], kinds: ["filter", "url"], listed: " " },
  "backdrop-filter": { covers: ["<filter-value-list>"], kinds: ["filter", "url"], listed: " " },
  "position-try-fallbacks": {
    covers: ["[ [ <dashed-ident> || <try-tactic> ] | <position-area> ]#"],
    // A fallback is one `PositionTry.make` made: a dashed name with no rule is no fallback.
    kinds: ["fallback"],
    words: ["flip-block", "flip-inline", "flip-start", "flip-block flip-inline"],
    listed: ",",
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
  "link-parameters": {
    "<param()>#":
      "param() names a custom property of the linked image: a name of another document, written as text no build holds to anything",
  },
  "math-depth": { "add( <integer> )": "no constructor writes add()" },
  "nav-down": nav,
  "nav-left": nav,
  "nav-right": nav,
  "nav-up": nav,
  "portal-stage": { "[ auto | <length> ]{1,4} [ / [ auto | <length> ]{1,2} ]?": nested },
  position: { "running( <custom-ident> )": "no constructor writes running()" },
  "string-set": { "[ <custom-ident> <string>+ ]#": nested },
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

/**
 * Keywords of properties an engine alone has, and the prefixed keywords of standard properties,
 * which the W3C's data has in no grammar: discovery tries each with every property, as it tries
 * the data's identifiers. Each was found read by two engines or more and refused for not being
 * asked.
 */
export const engineWords: ReadonlyArray<string> = [
  "visual",
  "read-write-plaintext-only",
  "inline-axis",
  "block-axis",
  "subpixel-antialiased",
  "grayscale",
  "after-white-space",
  "push-button",
  "square-button",
  "slider-horizontal",
  "-webkit-center",
  "-webkit-left",
  "-webkit-right",
  "-webkit-match-parent",
  "-moz-center",
  "-moz-left",
  "-moz-right",
  "-webkit-box",
  "-webkit-inline-box",
  "-moz-box",
  "-moz-inline-box",
  "-webkit-optimize-contrast",
  "-moz-crisp-edges",
  "-webkit-grab",
  "-webkit-grabbing",
  "-webkit-zoom-in",
  "-webkit-zoom-out",
  "-moz-grab",
  "-moz-grabbing",
  "-moz-zoom-in",
  "-moz-zoom-out",
];

/**
 * CSS text that stands for an untyped part, by the part as the generator prints it: what the
 * engines are asked, so that a part an engine starts to read is a failing test
 * (test/properties.test.ts) and not a gap nobody sees.
 */
export const untypedSamples: Reasons = {
  "[ none | [ <dashed-ident> <animation-action>+ ]+ ]#": "--trigger play-forwards",
  "stripes( <color-stripe># )": "stripes(red, blue)",
  "element( <id-selector> )": "element(#a)",
  "child( <integer> )": "child(1)",
  "snap-block( <length> , [ start | end | near ]? )": "snap-block(1px, start)",
  "snap-inline( <length> , [ left | right | near ]? )": "snap-inline(1px, left)",
  "<param()>#": "param(--a, 1)",
  "add( <integer> )": "add(1)",
  "running( <custom-ident> )": "running(a)",
  "[ none | auto | [ <dashed-ident> | <scroll()> | <view()> ]+ ]#": "--a view()",
};

// A side or an axis of position-area, by the flow-relative one: `top` is `block-start`, and
// `x-start`, the start of the horizontal axis, is `inline-start`. A side of an axis is also
// written with `span-`, and one of the element's own axis with `self-` and `span-self-`.
const areaSide = (side: string, flow: string): ReadonlyArray<readonly [string, string]> => [
  [side, flow],
  [`span-${side}`, `span-${flow}`],
];

const axisSide = (side: string, flow: string): ReadonlyArray<readonly [string, string]> => [
  ...areaSide(side, flow),
  [`self-${side}`, `self-${flow}`],
  [`span-self-${side}`, `span-self-${flow}`],
];

const areaSides: Readonly<Record<string, string>> = Object.fromEntries([
  ...areaSide("top", "block-start"),
  ...areaSide("bottom", "block-end"),
  ...areaSide("left", "inline-start"),
  ...areaSide("right", "inline-end"),
  ...axisSide("x-start", "inline-start"),
  ...axisSide("x-end", "inline-end"),
  ...axisSide("y-start", "block-start"),
  ...axisSide("y-end", "block-end"),
]);

const startEnd = { left: "start", right: "end" };

const inlineSides = { left: "inline-start", right: "inline-end" };

const axes = { x: "inline", y: "block" };

/**
 * The keywords of a key that name a physical side or axis, each word of a keyword by the
 * flow-relative word of the key that means the same in a horizontal writing mode: a look writes
 * `scrollSnapType: "inline mandatory"` and not `"x mandatory"`, as it writes `overflowInline` and
 * not `overflowX`. scripts/properties.ts drops a keyword spelt with one where the key takes the
 * flow-relative keyword and every engine that reads the first reads it too, and says which to
 * write; a sequence with one is dropped. A keyword with no flow-relative one stays: a
 * background's `left`, `touchAction: "pan-x"`, a page's `left` where Firefox reads no `verso`.
 * `captionSide: "top"` is flow-relative already: the side of the table's block start.
 */
export const physicalWords = {
  scrollSnapType: axes,
  scrollTimelineAxis: axes,
  viewTimelineAxis: axes,
  resize: { horizontal: "inline", vertical: "block" },
  boxOrient: { horizontal: "inline-axis", vertical: "block-axis" },
  float: inlineSides,
  clear: inlineSides,
  // The prefixed words are physical too: Firefox reads `-webkit-left` as `-moz-left`.
  textAlign: {
    ...startEnd,
    "-webkit-left": "start",
    "-webkit-right": "end",
    "-moz-left": "start",
    "-moz-right": "end",
  },
  textAlignLast: startEnd,
  justifyContent: startEnd,
  justifyItems: startEnd,
  justifySelf: startEnd,
  breakAfter: { left: "verso", right: "recto" },
  breakBefore: { left: "verso", right: "recto" },
  positionArea: areaSides,
  positionTryFallbacks: { ...areaSides, "flip-x": "flip-inline", "flip-y": "flip-block" },
  positionTryOrder: { "most-width": "most-inline-size", "most-height": "most-block-size" },
} satisfies Readonly<Record<string, Readonly<Record<string, string>>>>;

/** A longhand of the data no look sets, with the reason. */
export const excluded: Reasons = {
  all: "it resets every property, so it shares a longhand with every key of a look",
  clip: "deprecated for clipPath, which cuts the same rectangle: a look that names it is told so",
  "glyph-orientation-vertical": "obsolete: textOrientation replaced it",
  "page-break-after": "obsolete: breakAfter replaced it",
  "page-break-before": "obsolete: breakBefore replaced it",
  "page-break-inside": "obsolete: breakInside replaced it",
  "-webkit-user-select": "a prefixed spelling of userSelect, which the stylesheet writes",
  "background-tbd": "a placeholder of the draft, not a property",
  "max-lines": "set by lineClamp",
  "block-ellipsis": "set by lineClamp",
  continue: "set by lineClamp",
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
 * A property an engine lists that the data lacks, and no look sets, with the reason.
 * scripts/properties.ts makes a key of each other one the engines read as a longhand.
 */
export const excludedBeyond: Reasons = {
  "-webkit-text-combine": "a legacy name of textCombineUpright, which the engines keep beside it",
  "-webkit-text-decorations-in-effect": "what an editing command reads: no stylesheet sets it",
  "page-orientation": "a descriptor of @page, which Page.make writes",
  "page-margin-safety": "a descriptor of @page, which Page.make writes",
};

/**
 * The kinds a property an engine lists that the data lacks takes, beside what discovery finds:
 * discovery tries the kinds written as text, and these are made by a constructor.
 */
export const kindsBeyond: ReadonlyMap<string, ReadonlyArray<Kind>> = new Map([
  // A language, as a string, or `auto`: the element's own.
  ["-webkit-locale", ["string"]],
]);

/**
 * A shorthand of the data a look sets as one key, because the browsers read it as one property.
 * Its longhands in the data are excluded: they would set what the key sets.
 */
/** A shorthand set as one key: why, and the longhands of it that stay keys of their own. */
export interface Whole {
  readonly [property: string]: {
    readonly reason: string;
    readonly keeps?: ReadonlyArray<string>;
    /** The key takes what every engine that reads it does, and no more. */
    readonly every?: true;
  };
}

export const whole: Whole = {
  "background-position": { reason: "a look places a background with one value" },
  "box-shadow": { reason: "a shadow is one value, made by Css.shadow" },
  "overflow-clip-margin": { reason: "a look sets one margin for the four sides" },
  "animation-delay": { reason: "a delay is one time" },
  // Firefox expands it into the three baseline properties, and Chromium and WebKit read it as a
  // property of its own beside them. All four are keys; this one takes what every engine reads
  // under it, so that it means one thing in each, and the rest is the longhands'.
  "vertical-align": {
    reason: "a look aligns a box in its line with one value",
    keeps: ["alignment-baseline", "baseline-shift", "baseline-source"],
    every: true,
  },
  // `text-align-last` is a longhand of its own in every browser, and `text-align` leaves it be.
  "text-align": { reason: "a look aligns text with one value", keeps: ["text-align-last"] },
};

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
  fontSmoothing: { kinds: [], words: ["auto", "antialiased", "none", "subpixel-antialiased"] },
  // The lines a block of text shows before it is cut with an ellipsis. Every browser reads it
  // under the prefixed name, on an element with `display: "-webkit-box"` and a hidden overflow.
  lineClamp: { kinds: ["number"], words: ["none"], range: { min: 1, whole: true } },
};

// A line of a grid is counted from 1, or from -1 back.
// And `span` there is the keyword of a span, which `Css.span` writes.
const line = { range: { whole: true, nonZero: true, reserved: ["span"] } } as const;

// The data gives `anchor()` and `anchor-size()` to the physical insets, and a look has the
// flow-relative ones.
const inset = { range: { anchor: true, anchorSize: true } } as const;

/** What a key takes beside what the data says, and the range it reads where the data has none. */
/** What a key takes besides, by the property's name in CSS. */
export interface Also {
  readonly [property: string]: {
    readonly kinds?: ReadonlyArray<Kind>;
    readonly words?: ReadonlyArray<string>;
    readonly range?: Range;
    /** Sequences `Css.seq` writes, each slot the kinds and the keywords written there. */
    readonly seqs?: ReadonlyArray<
      ReadonlyArray<{
        readonly kinds: ReadonlyArray<Kind>;
        readonly words: ReadonlyArray<string>;
        readonly range?: Range;
      }>
    >;
  };
}

export const also: Also = {
  "inset-block-start": inset,
  "inset-block-end": inset,
  "inset-inline-start": inset,
  "inset-inline-end": inset,
  // The data has the grammar of SVG 2's draft, a string. Every engine that reads the property
  // reads `path()`.
  d: { kinds: ["path"] },
  // The engines read the keywords of the draft after the one the data has.
  "view-transition-name": { words: ["match-element", "auto"] },
  // The two features that are no property.
  "will-change": { words: ["scroll-position", "contents"] },
  // The third value: how far the origin is from the plane of the element.
  "transform-origin": {
    seqs: [
      [
        { kinds: ["position", "pair"], words: [] },
        { kinds: ["length"], words: [], range: { percent: false } },
      ],
    ],
  },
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
  // A container query joins conditions with these words, so no container is named one.
  "container-name": { range: { reserved: ["and", "or", "not"] } },
  // An OpenType language system: every engine that reads the key drops a string of more than
  // four characters, of none, or of one outside printable ASCII.
  "font-language-override": { range: { tag: true } },
  // CSS clamps an opacity outside 0 to 1: a look refuses it, since it is drawn as another.
  opacity: { range: { min: 0, max: 1 } },
};

/**
 * The groups of src/internal/table.ts, by name: a key of a look that is no row of the table, so
 * the generator writes no refusal for the shorthand of its name. test/table.test.ts holds this
 * to the groups.
 */
export const grouped: ReadonlyArray<string> = [
  "paddingBlock",
  "paddingInline",
  "marginBlock",
  "marginInline",
  "insetBlock",
  "insetInline",
  "gap",
  "borderRadius",
  "cornerShape",
  "borderColor",
  "borderWidth",
  "borderStyle",
  "overflow",
  "overscrollBehavior",
  "placeItems",
];

/**
 * The constructor a kind with no text form is made by: what a key's documentation and its type
 * error name. A kind left out is written as text ("1px", "#102030", 2).
 */
export const makers: Reasons = {
  properties: "Css.props",
  fontFamily: "Css.fontStack",
  string: "Css.str",
  tracks: "Css.tracks",
  pair: "Css.xy",
  clip: "Css.circle",
  rect: "Css.inset",
  image: "Css.linearGradient",
  timeline: "Css.scroll",
  corner: "Css.superellipse",
  filter: "Css.filter",
  shadow: "Css.shadow",
  textShadow: "Css.textShadow",
  span: "Css.span",
  factors: "Css.factors",
  url: "Css.url",
  ident: "Css.ident",
  dashed: "Css.dashed",
  ratio: "Css.ratio",
  transform: "Css.transform",
  symbols: "Css.symbols",
  ray: "Css.ray",
  feature: "Css.feature",
  axis: "Css.axis",
  range: "Css.range",
  areas: "Css.areas",
  turned: "Css.turned",
  content: "Css.content",
  quotes: "Css.quotes",
  slant: "Css.oblique",
  cursor: "Css.cursor",
  reversed: "Css.reversed",
  position: "Css.position",
  path: "Css.path",
  counterStyle: "CounterStyle.make",
  palette: "FontPalette.make",
  fallback: "PositionTry.make",
  page: "Page.make",
  transition: "ViewTransition.make",
  transitionClass: "ViewTransition.makeClass",
  anchor: "Css.anchorName",
  alternates: "FontFeatures.alternates",
};
