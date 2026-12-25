// Every key of a look, classed by what a reader is owed (WCAG 2.2 at levels A and AA, and 2.3.3):
//
// - neutral: a look writes it. Either it changes nothing a reader is owed, or the build reads
//   every value the types take of it exactly, or what it owes is the page's, which the build does
//   not read yet (the browser audit reads it at test time);
// - constructed: written only through a constructor, whose output the build fully knows;
// - refused: no look writes it, and no constructor does.
//
// The table is the one place a key is classed: `constructed` and `refusedKeys` of
// internal/table.ts are read from it, so a key that leaves `Look.make` leaves pseudo-elements,
// recipes and parts with it. scripts/properties.ts generates the longhands from the W3C's data,
// and a key it gains has no class until one is written here: the type below and
// test/classes.test.ts fail on it. scratchpad/design/keys/SPEC.md gives the reasons at length.

/** What a key is to what a reader is owed. */
export type Class = "neutral" | "constructed" | "refused";

/** Why a key has its class: the reason, the criteria it is read against, and what reads it. */
export interface Classed<
  out C extends Class = Class,
  out By extends string = string,
  out Form extends "key" | "value" = "key" | "value",
> {
  readonly class: C;
  /** The reason, as a sentence. */
  readonly why: string;
  /** The success criteria of WCAG 2.2 the key can fail, or `""` for none. */
  readonly wcag: string;
  /** What writes the key, for a constructed one: the sentence a refusal of a look says. */
  readonly by: By;
  /**
   * Whether a constructor writes the key's value, which a look's field takes (`fontSize` takes a
   * size of a type scale), or the key itself, which a look leaves out.
   */
  readonly form: Form;
  /**
   * What reads the key where it is neutral: a check of the build or the types, the browser
   * audit's rule for what is the page's, or `"open"` where nothing reads it yet.
   */
  readonly read: string;
}

const neutral = <const W extends string>(
  why: string,
  wcag: W,
  read: string,
): Classed<"neutral", "", "key"> => ({ class: "neutral", why, wcag, by: "", form: "key", read });

const constructedBy = <const B extends string, const Form extends "key" | "value" = "key">(
  by: B,
  why: string,
  wcag: string,
  // SAFETY: a key's form is "key" where none is given.
  form: Form = "key" as Form,
): Classed<"constructed", B, Form> => ({ class: "constructed", why, wcag, by, form, read: "" });

const refused = <const B extends string>(
  by: B,
  why: string,
  wcag: string,
): Classed<"refused", B, "key"> => ({
  class: "refused",
  why,
  wcag,
  by,
  form: "key",
  read: "",
});

// --- Constructed --------------------------------------------------------------------------------

const surface = constructedBy(
  "is written by a Surface: Surface.make for a region others lie on, Surface.own for a control's fill and label, Surface.decor for a fill that holds no text",
  "A fill is what text is read over: the contrast pass reads it exactly only as a surface draws it, with its ink, its states and what lies on it (S1).",
  "1.4.3, 1.4.11",
);

const scheme = constructedBy(
  "is written by Surface.page or Surface.make with scheme, so the build reads the region in the scheme it draws",
  "A scheme with no fill of its own has no correct reading: light-dark() would resolve against what lies under it (S3).",
  "1.4.3",
);

const keep = constructedBy(
  "is written by Forced.keep({ because }): the build then checks this row's own colors under forced colors, over any backdrop",
  "Keeping author colors under forced colors is a statement the build reads every forced cell of (X2).",
  "1.4.3, 1.4.11",
);

const focus = constructedBy(
  "is written by Focus.ring, Focus.inside or Focus.within (a focus indicator), Forced.edge (an edge under forced colors) or Focus.waived (no indicator, with a reason)",
  "An outline is a focus indicator or an edge under forced colors: the build reads its color, width, offset and facet only as a Focus constructor writes them (F1 to F4).",
  "2.4.7, 1.4.11",
);

const transition = constructedBy(
  "is written by Motion.transitions, with Motion.fade for keys that move nothing and Motion.move for keys that move, with a duration of 0s under reduced motion, and a delay in their options: { delay }",
  "A transition of a key that moves owes a duration of 0s under reduced motion, and one list names each key with its own duration (M2).",
  "2.3.3",
);

const animation = constructedBy(
  "is written by Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill })), so the build knows every stop it plays and when it starts",
  "Keyframes, their durations, delays, counts, directions and fill modes together decide which frames an element is held at and how often it changes: the build reads them exactly only as one constructor writes them all, each keyframes Motion.keyframes made, a delay and a count as literals (S7, M1, M5).",
  "1.4.3, 2.2.2, 2.3.1, 2.3.3",
);

const size = constructedBy(
  "is a size of a type scale: TypeScale.make(sizes), each a length zoom scales or a Css.fluid whose bounds are within 2.5 times, or inherit",
  "A text size owes doubling when the page is zoomed (1.4.4): the type scale checks each size once, in the types and when the module runs, and the build reads each size, token and theme of one (S10, SC118).",
  "1.4.4, 1.4.3",
  "value",
);

// A mask is written by a constructor the build knows, or with the author's statement: a gradient
// mask of alpha 0.1 drew #111111 text on white at 1.24:1 in Chromium, Firefox and WebKit, and was
// taken (round neon C9). A scroller fades its edges by Surface.scrollFade, whose fade follows the
// scroll; an avatar of a stack cuts its edge under the next one with Surface.mask's statement.
const masked = constructedBy(
  "is written by Surface.scrollFade({ axis, size }), which fades a scroller's edges by its scroll, or by Surface.mask({ because, ... }), which states that the mask cuts nothing a reader needs: the build reads no other mask, and its report lists the statement",
  "A mask draws text it covers at a contrast the pass does not read: #767676 ink drew at 3.95:1 under a gradient mask in three engines (S5).",
  "1.4.3",
);

// --- Refused ------------------------------------------------------------------------------------

const spoken = refused(
  "is refused: what a screen reader says is the markup's (aria-label, a visually hidden text), not the stylesheet's",
  "It makes a screen reader say another text than the one shown, or none, which no check of a stylesheet can read against what the page means.",
  "1.3.1, 4.1.2",
);

const composed = refused(
  "is refused: a frame of keyframes is the value drawn, so Motion.animate writes no composition with the element's own value",
  "A frame added to or accumulated with the element's own value draws a value neither states: #595959 added to #595959 drew text at 2.12:1, and a scale of 0.5 added to one of 0.5 drew a button at a quarter, in Chromium, Firefox and WebKit (round keys2 C1, F4).",
  "1.4.3, 1.4.4, 2.4.7",
);

// --- Neutral ------------------------------------------------------------------------------------

const ink = neutral(
  "The color of text: the contrast pass reads it over every surface it may lie on, in each cell, scheme and theme.",
  "1.4.3",
  "the contrast pass (S1, S2, X3)",
);

const narrow = neutral(
  "The types take it in a narrow form the build reads exactly: an opacity literal, a filter of shadows, a thin line, no stroke, a shadow near its text or box, and the factors of a scale or a zoom.",
  "1.4.3, 1.4.4, 2.4.7",
  "the types (Narrowed) and the contrast pass (S4, S5, S8, F3)",
);

const generated = neutral(
  "Generated text and counters are read aloud: the types take them only with the text a screen reader reads.",
  "1.1.1, 1.3.1",
  "the types and the run (rule 1, Css.content)",
);

const hiding = neutral(
  "It shows or hides the element for every reader at once, and the pointer may branch it only through Reveal.onHover.",
  "1.4.13",
  "the types and the run (Reveal.onHover, rule 13)",
);

const moving = neutral(
  "It moves, turns or scales the element: under reduced motion it changes only through Motion, and on a focusable element only through Focus.shown, which the build reads in each cell of focus.",
  "2.3.3, 2.4.7, 1.4.4",
  "the types (Focus.shown on a focusable element), the contrast pass (F3, S8)",
);

const weight = neutral(
  "The weight and the adjusted size of glyphs: the build reads them where a look states Contrast.large.",
  "1.4.3",
  "the contrast pass (S8)",
);

const placed = neutral(
  "It takes the box out of the flow: what it lies on is read over the surface it names, or over Surface.unknown.",
  "1.4.3, 2.4.11",
  "the contrast pass (S1.3); what it covers is the page's",
);

const layout = neutral(
  "It places or sizes a box. Whether text reflows at 320px, is clipped when a reader spaces it, or a target is large enough is the page's: the build does not read the page yet.",
  "1.4.10, 1.4.12, 2.5.8",
  "the browser audit at test time (Reflow, Clipped, Target)",
);

const order = neutral(
  "It orders boxes apart from the document. A screen reader and Tab follow the document, so the order a reader sees is the page's: the build does not read the page yet.",
  "1.3.2, 2.4.3",
  "open: no audit rule reads it yet",
);

const glyph = neutral(
  "The form of glyphs, their spacing, alignment and wrapping. A reader's own spacing must lose nothing, which is the page's.",
  "1.4.12",
  "the browser audit at test time (Clipped)",
);

const line = neutral(
  "A line, an edge, a decoration, an icon's paint or the engine's own control in a color. A reader needs 3:1 of one that identifies a control or its state; the build checks visible borders, SVG paint and focus rings.",
  "1.4.11, 1.4.1",
  "the contrast pass checks borders and SVG paint. Browser accents need a page check",
);

const scroll = neutral(
  "How a box scrolls and snaps. A scroller a reader cannot reach by keyboard is the page's.",
  "2.1.1",
  "the browser audit at test time (Reflow); keyboard reach is open",
);

const named = neutral(
  "A name other keys refer to, or what a part of the engine is: it draws nothing a reader is owed by itself.",
  "",
  "nothing to read",
);

const inert = neutral(
  "It changes how the engine renders or takes input, and nothing a reader is owed.",
  "",
  "nothing to read",
);

/**
 * Each key of a look, by its class. A key no entry lists fails the type of `listed` below and
 * test/classes.test.ts.
 */
export const classes = [
  [
    surface,
    [
      "backgroundAttachment",
      "backgroundBlendMode",
      "backgroundClip",
      "backgroundColor",
      "backgroundImage",
      "backgroundOrigin",
      "backgroundPosition",
      "backgroundRepeat",
      "backgroundSize",
    ],
  ],
  [scheme, ["colorScheme"]],
  [keep, ["forcedColorAdjust"]],
  [focus, ["outlineColor", "outlineOffset", "outlineStyle", "outlineWidth"]],
  [
    transition,
    [
      "transitionBehavior",
      "transitionDelay",
      "transitionDuration",
      "transitionProperty",
      "transitionTimingFunction",
    ],
  ],
  [
    animation,
    [
      "animationDelay",
      "animationDirection",
      "animationDuration",
      "animationFillMode",
      "animationIterationCount",
      "animationName",
      "animationPlayState",
      "animationRangeEnd",
      "animationRangeStart",
      "animationTimeline",
      "animationTimingFunction",
    ],
  ],
  [size, ["fontSize"]],
  [
    masked,
    [
      "maskBorderOutset",
      "maskBorderRepeat",
      "maskBorderSlice",
      "maskBorderSource",
      "maskBorderWidth",
      "maskClip",
      "maskComposite",
      "maskImage",
      "maskMode",
      "maskOrigin",
      "maskPosition",
      "maskRepeat",
      "maskSize",
    ],
  ],
  [spoken, ["speak", "speakAs"]],
  [composed, ["animationComposition"]],
  [ink, ["color", "WebkitTextFillColor"]],
  [
    narrow,
    [
      "opacity",
      "filter",
      "backdropFilter",
      "mixBlendMode",
      "textShadow",
      "boxShadow",
      "textDecorationThickness",
      "WebkitTextStrokeWidth",
      "scrollBehavior",
      "clipPath",
    ],
  ],
  [generated, ["content", "quotes", "counterIncrement", "counterReset", "counterSet"]],
  [
    hiding,
    [
      "display",
      "displayVisibility",
      "visibility",
      "contentVisibility",
      "lineClamp",
      "textOverflow",
    ],
  ],
  [
    moving,
    [
      "scale",
      "zoom",
      "rotate",
      "translate",
      "transform",
      "offsetAnchor",
      "offsetDistance",
      "offsetPath",
      "offsetPosition",
      "offsetRotate",
    ],
  ],
  [weight, ["fontWeight", "fontSizeAdjust"]],
  [placed, ["position", "zIndex"]],
  [
    layout,
    [
      "alignContent",
      "alignItems",
      "alignSelf",
      "alignmentBaseline",
      "aspectRatio",
      "baselineShift",
      "baselineSource",
      "blockSize",
      "borderBlockEndWidth",
      "borderBlockStartWidth",
      "borderCollapse",
      "borderInlineEndWidth",
      "borderInlineStartWidth",
      "borderSpacing",
      "borderWidth",
      "boxDecorationBreak",
      "boxSizing",
      "breakAfter",
      "breakBefore",
      "breakInside",
      "captionSide",
      "clear",
      "columnCount",
      "columnFill",
      "columnGap",
      "columnHeight",
      "columnSpan",
      "columnWidth",
      "columnWrap",
      "contain",
      "containIntrinsicBlockSize",
      "containIntrinsicInlineSize",
      "cx",
      "cy",
      "d",
      "emptyCells",
      "fieldSizing",
      "flexBasis",
      "flexGrow",
      "flexLineCount",
      "flexShrink",
      "float",
      "frameSizing",
      "gap",
      "gridAutoColumns",
      "gridAutoRows",
      "gridTemplateColumns",
      "gridTemplateRows",
      "inlineSize",
      "insetBlock",
      "insetBlockEnd",
      "insetBlockStart",
      "insetInline",
      "insetInlineEnd",
      "insetInlineStart",
      "justifyContent",
      "justifyItems",
      "justifySelf",
      "marginBlock",
      "marginBlockEnd",
      "marginBlockStart",
      "marginInline",
      "marginInlineEnd",
      "marginInlineStart",
      "marginTrim",
      "maxBlockSize",
      "maxInlineSize",
      "minBlockSize",
      "minInlineSize",
      "objectFit",
      "objectPosition",
      "objectViewBox",
      "orphans",
      "overflow",
      "overflowBlock",
      "overflowClipMargin",
      "overflowInline",
      "paddingBlock",
      "paddingBlockEnd",
      "paddingBlockStart",
      "paddingInline",
      "paddingInlineEnd",
      "paddingInlineStart",
      "page",
      "perspective",
      "perspectiveOrigin",
      "placeItems",
      "positionArea",
      "positionTryFallbacks",
      "positionTryOrder",
      "positionVisibility",
      "r",
      "resize",
      "rowGap",
      "rx",
      "ry",
      "shapeImageThreshold",
      "shapeMargin",
      "shapeOutside",
      "tableLayout",
      "transformBox",
      "transformOrigin",
      "transformStyle",
      "backfaceVisibility",
      "verticalAlign",
      "widows",
      "x",
      "y",
      "boxAlign",
      "boxFlex",
      "boxOrient",
      "boxPack",
      "borderRadius",
      "borderStartStartRadius",
      "borderStartEndRadius",
      "borderEndStartRadius",
      "borderEndEndRadius",
      "cornerShape",
      "cornerStartStartShape",
      "cornerStartEndShape",
      "cornerEndStartShape",
      "cornerEndEndShape",
      "borderShape",
      "fitTolerance",
    ],
  ],
  [
    order,
    [
      "order",
      "flexDirection",
      "flexWrap",
      "gridAutoFlow",
      "gridColumnEnd",
      "gridColumnStart",
      "gridRowEnd",
      "gridRowStart",
      "gridTemplateAreas",
      "readingFlow",
      "readingOrder",
      "direction",
      "unicodeBidi",
      "writingMode",
      "boxDirection",
      "boxOrdinalGroup",
      "rtlOrdering",
    ],
  ],
  [
    glyph,
    [
      "fontFamily",
      "fontFeatureSettings",
      "fontKerning",
      "fontLanguageOverride",
      "fontOpticalSizing",
      "fontPalette",
      "fontStretch",
      "fontStyle",
      "fontSynthesisPosition",
      "fontSynthesisSmallCaps",
      "fontSynthesisStyle",
      "fontSynthesisWeight",
      "fontVariantAlternates",
      "fontVariantCaps",
      "fontVariantEastAsian",
      "fontVariantEmoji",
      "fontVariantLigatures",
      "fontVariantNumeric",
      "fontVariantPosition",
      "fontVariationSettings",
      "hangingPunctuation",
      "hyphenateCharacter",
      "hyphenateLimitChars",
      "hyphenateLimitLines",
      "hyphens",
      "initialLetter",
      "letterSpacing",
      "lineBreak",
      "lineHeight",
      "mathDepth",
      "mathShift",
      "mathStyle",
      "overflowWrap",
      "rubyAlign",
      "rubyOverhang",
      "rubyPosition",
      "tabSize",
      "textAlign",
      "textAlignLast",
      "textAnchor",
      "textAutospace",
      "textBoxEdge",
      "textBoxTrim",
      "textCombineUpright",
      "textFit",
      "textIndent",
      "textJustify",
      "textOrientation",
      "textSizeAdjust",
      "textSpacingTrim",
      "textTransform",
      "textWrapMode",
      "textWrapStyle",
      "whiteSpaceCollapse",
      "whiteSpaceTrim",
      "wordBreak",
      "wordSpacing",
      "wrapInside",
      "dominantBaseline",
      "textSecurity",
      "locale",
    ],
  ],
  [
    line,
    [
      "accentColor",
      "borderBlockEndColor",
      "borderBlockEndStyle",
      "borderBlockStartColor",
      "borderBlockStartStyle",
      "borderColor",
      "borderImageOutset",
      "borderImageRepeat",
      "borderImageSlice",
      "borderImageSource",
      "borderImageWidth",
      "borderInlineEndColor",
      "borderInlineEndStyle",
      "borderInlineStartColor",
      "borderInlineStartStyle",
      "borderStyle",
      "caretColor",
      "columnRuleBreak",
      "columnRuleColor",
      "columnRuleInsetCapEnd",
      "columnRuleInsetCapStart",
      "columnRuleInsetJunctionEnd",
      "columnRuleInsetJunctionStart",
      "columnRuleStyle",
      "columnRuleVisibilityItems",
      "columnRuleWidth",
      "rowRuleBreak",
      "rowRuleColor",
      "rowRuleInsetCapEnd",
      "rowRuleInsetCapStart",
      "rowRuleInsetJunctionEnd",
      "rowRuleInsetJunctionStart",
      "rowRuleStyle",
      "rowRuleVisibilityItems",
      "rowRuleWidth",
      "ruleOverlap",
      "fill",
      "fillOpacity",
      "fillRule",
      "floodColor",
      "floodOpacity",
      "lightingColor",
      "listStyleImage",
      "listStylePosition",
      "listStyleType",
      "markerEnd",
      "markerMid",
      "markerStart",
      "paintOrder",
      "scrollbarColor",
      "stopColor",
      "stopOpacity",
      "stroke",
      "strokeColor",
      "strokeDasharray",
      "strokeDashoffset",
      "strokeLinecap",
      "strokeLinejoin",
      "strokeMiterlimit",
      "strokeOpacity",
      "strokeWidth",
      "textDecorationColor",
      "textDecorationInset",
      "textDecorationLine",
      "textDecorationSkipInk",
      "textDecorationStyle",
      "textEmphasisColor",
      "textEmphasisPosition",
      "textEmphasisStyle",
      "textUnderlineOffset",
      "textUnderlinePosition",
      "WebkitTextStrokeColor",
      "appearance",
      "boxReflect",
      "tapHighlightColor",
      "caretShape",
    ],
  ],
  [
    scroll,
    [
      "overflowAnchor",
      "overscrollBehavior",
      "overscrollBehaviorBlock",
      "overscrollBehaviorInline",
      "scrollAxisLock",
      "scrollInitialTarget",
      "scrollMarginBlockEnd",
      "scrollMarginBlockStart",
      "scrollMarginInlineEnd",
      "scrollMarginInlineStart",
      "scrollMarkerGroup",
      "scrollPaddingBlockEnd",
      "scrollPaddingBlockStart",
      "scrollPaddingInlineEnd",
      "scrollPaddingInlineStart",
      "scrollSnapAlign",
      "scrollSnapStop",
      "scrollSnapType",
      "scrollTargetGroup",
      "scrollbarGutter",
      "scrollbarWidth",
      "touchAction",
    ],
  ],
  [
    named,
    [
      "anchorName",
      "anchorScope",
      "positionAnchor",
      "containerName",
      "containerType",
      "scrollTimelineAxis",
      "scrollTimelineName",
      "viewTimelineAxis",
      "viewTimelineInset",
      "viewTimelineName",
      "timelineScope",
      "timelineTriggerActivationRangeEnd",
      "timelineTriggerActivationRangeStart",
      "timelineTriggerActiveRangeEnd",
      "timelineTriggerActiveRangeStart",
      "timelineTriggerName",
      "timelineTriggerSource",
      "triggerScope",
      "animationTrigger",
      "viewTransitionClass",
      "viewTransitionGroup",
      "viewTransitionName",
      "viewTransitionScope",
      "linkParameters",
      "maskType",
      "interestDelayEnd",
      "interestDelayStart",
    ],
  ],
  [
    inert,
    [
      "colorInterpolation",
      "colorInterpolationFilters",
      "colorRendering",
      "bufferedRendering",
      "shapeRendering",
      "textRendering",
      "fontSmoothing",
      "imageOrientation",
      "imageRendering",
      "isolation",
      "willChange",
      "printColorAdjust",
      "dynamicRangeLimit",
      "cursor",
      "pointerEvents",
      "userSelect",
      "userDrag",
      "userModify",
      "imeMode",
      "interactivity",
      "caretAnimation",
      "vectorEffect",
      "clipRule",
      "appRegion",
      "windowDrag",
      "overlay",
      "interpolateSize",
    ],
  ],
] as const satisfies ReadonlyArray<readonly [Classed, ReadonlyArray<string>]>;

type Entries = (typeof classes)[number];

/** The class and reason of a key, from `classes`: `never` for a key it does not list. */
export type ClassOfKey<K> = Entries extends infer E
  ? E extends readonly [infer C, infer Keys extends ReadonlyArray<string>]
    ? K extends Keys[number]
      ? C
      : never
    : never
  : never;

/** The keys `classes` lists. */
export type Listed = Entries[1][number];

/** The class of each key, by its name. */
export const classOf: ReadonlyMap<string, Classed> = new Map(
  classes.flatMap(([classed, keys]) => keys.map((key) => [key, classed] as const)),
);

/**
 * Where a key is written other than in a look's own fields, and its class there where it is not
 * the key's own: under a pseudo-element, in a frame of keyframes, in a part of a view transition,
 * and on an element that takes focus. Every other key has its own class in each.
 */
export interface Context {
  /** Where: `pseudo` (one or more pseudo-elements), `frame`, `part`, `focusable`. */
  readonly where: "pseudo" | "frame" | "part" | "focusable";
  /** The pseudo-elements of a `pseudo` context, as a look's key names them. */
  readonly pseudos?: ReadonlyArray<string>;
  readonly keys: ReadonlyArray<string>;
  readonly classed: Classed;
}

/** The pseudo-elements the engine colors beside the author: their text's color is a Surface's. */
export const engineColored: ReadonlyArray<string> = [
  "::selection",
  "::target-text",
  "::search-text",
  "::spelling-error",
  "::grammar-error",
  "::highlight()",
  "::file-selector-button",
  "::picker(select)",
];

/** The keys of an animation: written by `Motion.animations` in a look and a pseudo-element. */
export const animationKeys: ReadonlyArray<string> =
  classes.find(([classed]) => classed === animation)?.[1] ?? [];

/**
 * The keys that hide or move an element and its ring: an element that takes focus is given them
 * by `Focus.shown` alone (`Focus.Guarded`).
 */
export const guardedKeys: ReadonlyArray<string> = [
  "opacity",
  "scale",
  "zoom",
  "rotate",
  "translate",
  "transform",
  "clipPath",
  "offsetAnchor",
  "offsetDistance",
  "offsetPath",
  "offsetPosition",
  "offsetRotate",
];

/** The classes a key has where it is written other than in a look's own fields. */
export const contexts: ReadonlyArray<Context> = [
  {
    where: "pseudo",
    pseudos: engineColored,
    keys: ["color", "WebkitTextFillColor"],
    classed: constructedBy(
      "is a Surface's ink: the engine draws the pseudo-element in colors of its own the build does not read, so give it a Surface's look",
      "The engine fills and colors the pseudo-element beside the author's text color (ButtonFace, the selection's color), which the contrast pass does not read (S2, round c3 K2b).",
      "1.4.3",
    ),
  },
  {
    where: "pseudo",
    pseudos: [
      "::view-transition",
      "::view-transition-group()",
      "::view-transition-group-children()",
      "::view-transition-image-pair()",
      "::view-transition-old()",
      "::view-transition-new()",
    ],
    keys: animationKeys,
    classed: neutral(
      "A part of a view transition is the document's: its animation keys time the browser's animation of it, which the sheet stops under reduced motion for every group, and its keyframes are Motion.keyframes' (M1, M4).",
      "2.3.3",
      "the types and the run (Unmoving, motion), the sheet's group rule (M4)",
    ),
  },
  {
    where: "part",
    keys: animationKeys,
    classed: neutral(
      "A part of a view transition is the document's: its animation keys time the browser's animation of it, which the sheet stops under reduced motion for every group, and its keyframes are Motion.keyframes' (M1, M4).",
      "2.3.3",
      "the types and the run (Unmoving, motion), the sheet's group rule (M4)",
    ),
  },
  {
    where: "frame",
    keys: ["fontSize"],
    classed: refused(
      "is refused in a frame: keyframes change no text size, the check reads the sizes an element is drawn in",
      "A text size between two stops is drawn at no size the check knows, and one at a stop is a state the element is not given by a condition (S7, b2: a size reaching 0).",
      "1.4.4, 1.4.3",
    ),
  },
  {
    where: "frame",
    keys: ["backgroundColor", "backgroundImage"],
    classed: constructedBy(
      'is a Surface\'s state in a frame: a fill that changes is its fill by condition, with Motion.fade("backgroundColor", t)',
      "A fill is a Surface's, and a fill that changes is one of its states, read as a cell (S1, S7).",
      "1.4.3",
    ),
  },
  {
    where: "focusable",
    keys: guardedKeys,
    classed: constructedBy(
      "is written by Focus.shown on an element that takes focus, in a look or in keyframes Focus.shown(Motion.animations(...)) runs, which the build reads in each cell of focus",
      "On an element that takes focus (by its tag or its part), a key that hides or moves it hides or moves its ring, in a look or in a frame its keyframes hold it in: the build reads it in each cell of focus only as Focus.shown writes it (F3, SC122; owner's decision 1; round keys1 P2).",
      "2.4.7, 2.4.11",
    ),
  },
];
