import type { Loose } from "../src/internal/value.ts";

// The options of the at-rule modules (FontFace, CounterStyle, Page, PositionTry, FontPalette,
// FontFeatures, CustomFunction and ViewTransition) against what the engines keep
// (scripts/engines.json, `descriptors`). Each form the engines were asked about is written with the options here, or is
// excluded with a reason, or has no option that writes it. A form an engine keeps is taken where
// the build takes what that many engines read, and refused where it asks for one more; a form
// no engine keeps is refused, or has no option. test/types/rules.ts holds the same in the types.
import { Predicate } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forms as cssom, sources } from "../scripts/engine-rules.ts";
import answers from "../scripts/engines.json" with { type: "json" };
import * as CounterStyle from "../src/CounterStyle.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import * as FontFace from "../src/FontFace.ts";
import * as FontFeatures from "../src/FontFeatures.ts";
import * as FontPalette from "../src/FontPalette.ts";
import { holdTo } from "../src/internal/baseline.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Page from "../src/Page.ts";
import * as PositionTry from "../src/PositionTry.ts";
import * as Sheet from "../src/Sheet.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { fresh } from "./fresh.ts";
import { said } from "./thrown.ts";
import { untyped } from "./untyped.ts";

type Written = () => string;

interface Excluded {
  readonly excluded: string;
}

// No option writes the form.
const none = "none" as const;

type Entry = Written | Excluded | typeof none;

const isExcluded = (entry: Entry | undefined): entry is Excluded => Predicate.isObject(entry);

// By the id of a form, or by the part of the id after a rule or a descriptor.
interface Entries {
  readonly [id: string]: Entry;
}

// What a module's constructor is given: its options, the run reads each.
interface Given {
  readonly [option: string]: Loose;
}

const face =
  (options: Given): Written =>
  () =>
    Sheet.css(
      Look.make({
        fontFamily: FontFace.family(
          untyped(FontFace.make)({ sources: [FontFace.local("Inter")], ...options }),
        ),
      }),
    );

// A face of one source, which says what is given of its file.
const sourced =
  (options: Given): Written =>
  () =>
    Sheet.css(
      Look.make({
        fontFamily: FontFace.family(
          FontFace.make({ sources: [untyped(FontFace.source)(Css.url("/f.woff2"), options)] }),
        ),
      }),
    );

const palette =
  (options: Given): Written =>
  () =>
    Sheet.css(
      Look.make({
        fontPalette: untyped(FontPalette.make)(
          FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] })),
          options,
        ),
      }),
    );

const counter =
  (options: Given): Written =>
  () =>
    Sheet.css(Look.make({ listStyleType: untyped(CounterStyle.make)(options) }));

const cyclic = (options: Given): Written =>
  counter({ system: "cyclic", symbols: ["a"], ...options });

const page =
  (options: Given): Written =>
  () =>
    Sheet.css(Look.make({ page: untyped(Page.make)(options) }));

const tried =
  (fields: Given): Written =>
  () =>
    Sheet.css(Look.make({ positionTryFallbacks: untyped(PositionTry.make)(fields) }));

let made = 0;

const transition =
  (options: Given): Written =>
  () => {
    made++;

    return Sheet.css(
      Look.make({
        viewTransitionName: untyped(ViewTransition.make)(`enginesT${made}`, {
          group: { animationName: "none" },
          ...options,
        }),
      }),
    );
  };

const tip = Css.anchorName("enginesTip");

// Another spelling of a form that is written: one spelling a value.
const spelt = (of: string): Excluded => ({ excluded: `another spelling of ${of}` });

const wholes = (descriptor: string, values: Entries) =>
  Object.fromEntries(
    Object.entries(values).map(([value, entry]) => [`${descriptor}|${value}`, entry]),
  );

const at = (rule: string, entries: Entries) =>
  Object.fromEntries(Object.entries(entries).map(([id, entry]) => [`${rule}|${id}`, entry]));

const overrides = (option: string): Entries => ({
  "0%": face({ [option]: "0%" }),
  "90%": face({ [option]: "90%" }),
  "110%": face({ [option]: "110%" }),
  "-5%": face({ [option]: "-5%" }),
  normal: face({ [option]: "normal" }),
  auto: face({ [option]: "auto" }),
});

const fontFace = at("@font-face", {
  ...wholes("font-weight", {
    auto: face({ weight: "auto" }),
    normal: face({ weight: "normal" }),
    bold: face({ weight: "bold" }),
    bolder: face({ weight: "bolder" }),
    "1": face({ weight: 1 }),
    "400": face({ weight: 400 }),
    "1000": face({ weight: 1000 }),
    "0": face({ weight: 0 }),
    "1001": face({ weight: 1001 }),
    "400.5": face({ weight: 400.5 }),
    "100 900": face({ weight: [100, 900] }),
    "900 100": face({ weight: [900, 100] }),
    "bold 900": face({ weight: ["bold", 900] }),
    "normal bold": face({ weight: ["normal", "bold"] }),
  }),
  ...wholes("font-style", {
    auto: face({ style: "auto" }),
    normal: face({ style: "normal" }),
    italic: face({ style: "italic" }),
    oblique: face({ style: "oblique" }),
    "oblique 10deg": face({ style: Css.oblique("10deg") }),
    "oblique -10deg 10deg": face({ style: ["-10deg", "10deg"] }),
    "oblique 10deg -10deg": face({ style: ["10deg", "-10deg"] }),
    "oblique 90deg": face({ style: Css.oblique("90deg") }),
    "oblique 91deg": face({ style: ["91deg", "91deg"] }),
    "italic 10deg": none,
    left: none,
    right: none,
  }),
  ...wholes("font-stretch", {
    auto: face({ stretch: "auto" }),
    normal: face({ stretch: "normal" }),
    "ultra-condensed": face({ stretch: "ultra-condensed" }),
    condensed: face({ stretch: "condensed" }),
    "semi-expanded": face({ stretch: "semi-expanded" }),
    "ultra-expanded": face({ stretch: "ultra-expanded" }),
    "0%": face({ stretch: "0%" }),
    "50%": face({ stretch: "50%" }),
    "-10%": face({ stretch: "-10%" }),
    "75% 125%": face({ stretch: ["75%", "125%"] }),
    "125% 75%": face({ stretch: ["125%", "75%"] }),
    "condensed expanded": face({ stretch: ["condensed", "expanded"] }),
  }),
  ...wholes("font-width", {
    condensed: {
      excluded:
        "a second name of font-stretch, which every engine keeps and Chromium alone writes so",
    },
    "50%": {
      excluded:
        "a second name of font-stretch, which every engine keeps and Chromium alone writes so",
    },
  }),
  ...wholes("font-display", {
    auto: face({ display: "auto" }),
    block: face({ display: "block" }),
    swap: face({ display: "swap" }),
    fallback: face({ display: "fallback" }),
    optional: face({ display: "optional" }),
    none: face({ display: "none" }),
  }),
  ...wholes(
    "unicode-range",
    Object.fromEntries(
      [
        "U+0131",
        "u+26",
        "U+0000-00FF",
        "U+0-10FFFF",
        "U+4??",
        "U+10????",
        "U+110000",
        "U+00FF-0000",
        "U+??????",
        "U+0-FFFFFF",
        "U+4?-5F",
        "U+1234567",
      ].map((range) => [range, face({ unicodeRange: [range] })]),
    ),
  ),
  "unicode-range|U+0000-00FF,U+0131": face({ unicodeRange: ["U+0000-00FF", "U+0131"] }),
  ...wholes("size-adjust", overrides("sizeAdjust")),
  ...wholes("ascent-override", overrides("ascentOverride")),
  // Two values, the second for the other side of a face's lines: no engine keeps them.
  "ascent-override|90% 80%": none,
  ...wholes("descent-override", overrides("descentOverride")),
  ...wholes("line-gap-override", overrides("lineGapOverride")),
  ...wholes("font-feature-settings", {
    '"liga"': face({ featureSettings: Css.feature("liga") }),
    '"liga" 0': face({ featureSettings: Css.feature("liga", 0) }),
    normal: face({ featureSettings: "normal" }),
  }),
  ...wholes("font-variation-settings", {
    '"wght" 400': face({ variationSettings: Css.axis("wght", 400) }),
    normal: face({ variationSettings: "normal" }),
  }),
  ...wholes("font-named-instance", { auto: none, '"Bold"': none }),
  ...wholes("font-language-override", {
    normal: face({ languageOverride: "normal" }),
    '"TRK"': face({ languageOverride: Css.str("TRK") }),
  }),
  ...wholes("font-size", { auto: none, "12": none, "10 20": none }),
  ...Object.fromEntries(
    [
      "subscript-position-override",
      "subscript-size-override",
      "superscript-position-override",
      "superscript-size-override",
    ].flatMap((descriptor) =>
      ["normal", "from-font", "10%"].map((value) => [`${descriptor}|${value}`, none]),
    ),
  ),
  // A format or a technology is asked by loading a source that says it: `sources`.
  'src|local("Inter")': () =>
    Sheet.css(
      Look.make({
        fontFamily: FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] })),
      }),
    ),
  ...wholes("src", {
    ...Object.fromEntries(
      [
        "woff2",
        "woff",
        "opentype",
        "truetype",
        "collection",
        "embedded-opentype",
        "svg",
        "ttf",
      ].map((format) => [`format("${format}")`, sourced({ format })]),
    ),
    ...Object.fromEntries(
      [
        "features-opentype",
        "features-aat",
        "features-graphite",
        "color-COLRv0",
        "color-COLRv1",
        "color-SVG",
        "color-sbix",
        "color-CBDT",
        "variations",
        "palettes",
        "incremental",
      ].map((tech) => [`tech(${tech})`, sourced({ tech: [tech] })]),
    ),
    'format("woff2-variations")': {
      excluded:
        'the spelling of a draft that every engine loads: format "woff2" with tech variations',
    },
    "tech(variations,palettes)": sourced({ tech: ["variations", "palettes"] }),
    'format("woff2") tech(variations)': sourced({ format: "woff2", tech: ["variations"] }),
  }),
});

const counterStyle = at("@counter-style", {
  ...wholes("system", {
    cyclic: counter({ system: "cyclic", symbols: ["a"] }),
    symbolic: counter({ system: "symbolic", symbols: ["a"] }),
    numeric: counter({ system: "numeric", symbols: ["0", "1"] }),
    alphabetic: counter({ system: "alphabetic", symbols: ["a", "b"] }),
    fixed: counter({ system: "fixed", symbols: ["a"] }),
    "fixed 3": counter({ system: "fixed", first: 3, symbols: ["a"] }),
    "fixed -2": counter({ system: "fixed", first: -2, symbols: ["a"] }),
    "fixed 1.5": counter({ system: "fixed", first: 1.5, symbols: ["a"] }),
    additive: counter({ system: "additive", additiveSymbols: [[1, "I"]] }),
    "extends decimal": counter({ system: "extends", extends: Css.ident("decimal") }),
  }),
  ...wholes("symbols", {
    '"a"': cyclic({}),
    '""': cyclic({ symbols: [""] }),
    '"a" "b"': cyclic({ symbols: ["a", "b"] }),
    a: spelt('"a"'),
    "url(/a.png)": cyclic({ symbols: [Css.url("/a.png")] }),
    '"a" url(/a.png)': cyclic({ symbols: ["a", Css.url("/a.png")] }),
  }),
  ...wholes("additive-symbols", {
    '1 "I"': counter({ system: "additive", additiveSymbols: [[1, "I"]] }),
    '5 "V",1 "I"': counter({
      system: "additive",
      additiveSymbols: [
        [5, "V"],
        [1, "I"],
      ],
    }),
    '1 "I",5 "V"': counter({
      system: "additive",
      additiveSymbols: [
        [1, "I"],
        [5, "V"],
      ],
    }),
    '5 "V",5 "v"': counter({
      system: "additive",
      additiveSymbols: [
        [5, "V"],
        [5, "v"],
      ],
    }),
    '0 "z"': counter({ system: "additive", additiveSymbols: [[0, "z"]] }),
    '-1 "I"': counter({ system: "additive", additiveSymbols: [[-1, "I"]] }),
    '1.5 "I"': counter({ system: "additive", additiveSymbols: [[1.5, "I"]] }),
    "url(/a.png) 1": counter({ system: "additive", additiveSymbols: [[1, Css.url("/a.png")]] }),
  }),
  ...wholes("negative", {
    '"-"': cyclic({ negative: "-" }),
    '"(" ")"': cyclic({ negative: ["(", ")"] }),
    '""': cyclic({ negative: "" }),
  }),
  ...wholes("prefix", {
    '"("': cyclic({ prefix: "(" }),
    '""': cyclic({ prefix: "" }),
    "url(/a.png)": cyclic({ prefix: Css.url("/a.png") }),
  }),
  ...wholes("suffix", {
    '") "': cyclic({ suffix: ") " }),
    '""': cyclic({ suffix: "" }),
    "url(/a.png)": cyclic({ suffix: Css.url("/a.png") }),
  }),
  ...wholes("range", {
    auto: cyclic({ range: "auto" }),
    "1 10": cyclic({ range: [[1, 10]] }),
    "10 1": cyclic({ range: [[10, 1]] }),
    "1 1": cyclic({ range: [[1, 1]] }),
    "infinite 5": cyclic({ range: [["infinite", 5]] }),
    "7 infinite": cyclic({ range: [[7, "infinite"]] }),
    "1 10,20 30": cyclic({
      range: [
        [1, 10],
        [20, 30],
      ],
    }),
    "1.5 3": cyclic({ range: [[1.5, 3]] }),
  }),
  ...wholes("pad", {
    '3 "0"': cyclic({ pad: [3, "0"] }),
    '0 "0"': cyclic({ pad: [0, "0"] }),
    '-1 "0"': cyclic({ pad: [-1, "0"] }),
    '1.5 "0"': cyclic({ pad: [1.5, "0"] }),
    '"0" 3': spelt('3 "0"'),
  }),
  ...wholes("fallback", {
    decimal: cyclic({ fallback: Css.ident("decimal") }),
    "lower-roman": cyclic({ fallback: Css.ident("lower-roman") }),
    x: cyclic({ fallback: Css.ident("x") }),
  }),
  ...wholes("speak-as", {
    auto: cyclic({ speakAs: "auto" }),
    bullets: cyclic({ speakAs: "bullets" }),
    numbers: cyclic({ speakAs: "numbers" }),
    words: cyclic({ speakAs: "words" }),
    "spell-out": cyclic({ speakAs: "spell-out" }),
    decimal: cyclic({ speakAs: Css.ident("decimal") }),
  }),
});

const atPage = at("@page", {
  ...wholes("size", {
    auto: page({ size: "auto" }),
    a4: page({ size: "a4" }),
    a2: page({ size: "a2" }),
    a6: page({ size: "a6" }),
    b6: page({ size: "b6" }),
    "jis-b5": page({ size: "jis-b5" }),
    letter: page({ size: "letter" }),
    ledger: page({ size: "ledger" }),
    portrait: page({ size: "portrait" }),
    landscape: page({ size: "landscape" }),
    "a4 landscape": page({ size: ["a4", "landscape"] }),
    "landscape a4": spelt("a4 landscape"),
    "210mm": page({ size: "210mm" }),
    "210mm 297mm": page({ size: ["210mm", "297mm"] }),
    "0px 0px": page({ size: ["0px", "0px"] }),
    "-1mm 10mm": page({ size: ["-1mm", "10mm"] }),
    "50% 50%": page({ size: ["50%", "50%"] }),
    "10em 20em": page({ size: ["10em", "20em"] }),
    "10vw 20vh": page({ size: ["10vw", "20vh"] }),
    "1Q": page({ size: "1Q" }),
  }),
  ...wholes("margin-top", {
    "1mm": page({ margins: { top: "1mm" } }),
    "0": page({ margins: { top: 0 } }),
    "-5mm": page({ margins: { top: "-5mm" } }),
    "10%": page({ margins: { top: "10%" } }),
    auto: page({ margins: { top: "auto" } }),
    "calc(1mm + 2mm)": page({ margins: { top: Css.plus("1mm", "2mm") } }),
    "10vw": page({ margins: { top: "10vw" } }),
    "10dvh": page({ margins: { top: Css.plus("10dvh", "1mm") } }),
  }),
  ...wholes("page-orientation", {
    upright: page({ orientation: "upright" }),
    "rotate-left": page({ orientation: "rotate-left" }),
    "rotate-right": page({ orientation: "rotate-right" }),
    sideways: page({ orientation: "sideways" }),
  }),
  ...wholes("marks", { none, crop: none, cross: none }),
  ...wholes("bleed", { auto: none, "1mm": none }),
  ...wholes("page-margin-safety", {
    none: page({ marginSafety: "none" }),
    clamp: page({ marginSafety: "clamp" }),
    add: page({ marginSafety: "add" }),
  }),
  ...wholes("selector", {
    ":first": page({ first: { margins: { top: "1px" } } }),
    ":left": page({ left: { margins: { top: "1px" } } }),
    ":right": page({ right: { margins: { top: "1px" } } }),
    ":blank": page({ blank: { margins: { top: "1px" } } }),
    "x:first": page({ size: "a4", first: { margins: { top: "1px" } } }),
    ":nth(2)": none,
    x: page({ margins: { top: "1px" } }),
  }),
  ...Object.fromEntries(
    [
      "top-left-corner",
      "top-left",
      "top-center",
      "top-right",
      "top-right-corner",
      "bottom-left-corner",
      "bottom-left",
      "bottom-center",
      "bottom-right",
      "bottom-right-corner",
      "left-top",
      "left-middle",
      "left-bottom",
      "right-top",
      "right-middle",
      "right-bottom",
    ].map((box) => [
      `box|${box}`,
      page({ boxes: { [box]: { content: Css.content([Css.str("x")], { alt: "" }) } } }),
    ]),
  ),
});

// A fallback sets each longhand by the key a look names it with. The physical insets, margins
// and sizes are the same longhands under another name: a look writes the logical ones.
const physical = (of: string): Excluded => ({
  excluded: `a physical name of ${of}: a fallback writes the logical longhand`,
});

const positionTry = at("@position-try", {
  "inset-block-start|auto": tried({ insetBlockStart: "auto" }),
  "inset-block-end|auto": tried({ insetBlockEnd: "auto" }),
  "inset-inline-start|auto": tried({ insetInlineStart: "auto" }),
  "inset-inline-end|auto": tried({ insetInlineEnd: "auto" }),
  "top|auto": physical("insetBlockStart"),
  "right|auto": physical("insetInlineEnd"),
  "bottom|auto": physical("insetBlockEnd"),
  "left|auto": physical("insetInlineStart"),
  "margin-block-start|auto": tried({ marginBlockStart: "auto" }),
  "margin-block-end|auto": tried({ marginBlockEnd: "auto" }),
  "margin-inline-start|auto": tried({ marginInlineStart: "auto" }),
  "margin-inline-end|auto": tried({ marginInlineEnd: "auto" }),
  "margin-top|auto": physical("marginBlockStart"),
  "margin-right|auto": physical("marginInlineEnd"),
  "margin-bottom|auto": physical("marginBlockEnd"),
  "margin-left|auto": physical("marginInlineStart"),
  "inline-size|auto": tried({ inlineSize: "auto" }),
  "block-size|auto": tried({ blockSize: "auto" }),
  "min-inline-size|auto": tried({ minInlineSize: "auto" }),
  "min-block-size|auto": tried({ minBlockSize: "auto" }),
  "max-inline-size|none": tried({ maxInlineSize: "none" }),
  "max-block-size|none": tried({ maxBlockSize: "none" }),
  "width|auto": physical("inlineSize"),
  "height|auto": physical("blockSize"),
  "min-width|auto": physical("minInlineSize"),
  "min-height|auto": physical("minBlockSize"),
  "max-width|none": physical("maxInlineSize"),
  "max-height|none": physical("maxBlockSize"),
  "align-self|auto": tried({ alignSelf: "auto" }),
  "justify-self|auto": tried({ justifySelf: "auto" }),
  "position-anchor|auto": tried({ positionAnchor: "auto" }),
  "position-area|none": tried({ positionArea: "none" }),
  "align-self|anchor-center": tried({ alignSelf: "anchor-center" }),
  "align-self|center": tried({ alignSelf: "center" }),
  "justify-self|anchor-center": tried({ justifySelf: "anchor-center" }),
  "justify-self|center": tried({ justifySelf: "center" }),
  "position-anchor|--a": tried({ positionAnchor: tip }),
  "position-area|top": {
    excluded: "a physical keyword: a fallback writes block-start, which the test of Look holds",
  },
  "position-area|span-all": tried({ positionArea: "span-all" }),
  "inset-inline-start|anchor(bottom)": {
    excluded: "a physical side of an anchor: Css.anchor writes start and end",
  },
  "inset-inline-start|anchor(start)": tried({ insetInlineStart: Css.anchor("start") }),
  "inline-size|anchor-size(width)": {
    excluded: "a physical size of an anchor: Css.anchorSize writes inline and block",
  },
  "inline-size|-1px": tried({ inlineSize: "-1px" }),
  "margin-block-start|-4px": tried({ marginBlockStart: "-4px" }),
  "margin|auto": { excluded: "a shorthand of several properties: a fallback writes the longhands" },
  "inset|auto": { excluded: "a shorthand of several properties: a fallback writes the longhands" },
  "inset-block|auto": tried({ insetBlock: "auto" }),
  "place-self|auto": {
    excluded: "a shorthand of several properties: a fallback writes the longhands",
  },
  "gap|auto": tried({ gap: "1px" }),
  "color|red": tried({ color: "#ff0000" }),
  "position-try-order|auto": tried({ positionTryOrder: "normal" }),
});

const fontPalette = at("@font-palette-values", {
  "font-family|x": palette({}),
  "font-family|x,y": {
    excluded: "two families: a palette is of the one family FontFace.family made",
  },
  'font-family|"x y"': { excluded: "a family's name in quotes: FontFace.family names its family" },
  "font-family|sans-serif": none,
  "base-palette|light": palette({ base: "light" }),
  "base-palette|dark": palette({ base: "dark" }),
  "base-palette|0": palette({ base: 0 }),
  "base-palette|1": palette({ base: 1 }),
  "base-palette|-1": palette({ base: -1 }),
  "base-palette|1.5": palette({ base: 1.5 }),
  "override-colors|0 red": palette({ colors: [[0, "#ff0000"]] }),
  "override-colors|0 red,1 #00f": palette({
    colors: [
      [0, "#f00"],
      [1, "#00f"],
    ],
  }),
  "override-colors|-1 red": palette({ colors: [[-1, "#ff0000"]] }),
  "override-colors|1.5 red": palette({ colors: [[1.5, "#ff0000"]] }),
  "override-colors|0 transparent": spelt('"#0000"'),
  "override-colors|0 currentcolor": palette({ colors: [[0, "currentColor"]] }),
  "override-colors|0 light-dark(red,blue)": palette({
    colors: [[0, Css.lightDark("#ff0000", "#0000ff")]],
  }),
  "override-colors|0 rgb(0 0 0/.5)": spelt('"#00000080"'),
  "override-colors|0 var(--c)": palette({ colors: [[0, "var(--c)"]] }),
});

// Named alternates of a family, and the value that turns on the one named `a`.
const features =
  (options: Given): Written =>
  () => {
    const family = FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] }));
    const [option = ""] = Object.keys(options);

    return Sheet.css(
      Look.make({
        fontFamily: family,
        fontVariantAlternates: untyped(FontFeatures.alternates)(
          untyped(FontFeatures.make)(family, options),
          // The name of a set or a variant is given as a list, of one here.
          { [option]: option === "styleset" || option === "characterVariant" ? ["a"] : "a" },
        ),
      }),
    );
  };

const alternatesOf = (block: string, values: Entries): Entries =>
  Object.fromEntries(Object.entries(values).map(([value, entry]) => [`${block}|${value}`, entry]));

const indices = (option: string, values: ReadonlyArray<string>): Entries =>
  Object.fromEntries(
    values.map((value) => {
      const numbers = value.split(" ").map(Number);

      // One index of a set or a variant is a list too: one spelling each.
      const several = option === "styleset" || option === "characterVariant";

      return [
        value,
        features({ [option]: { a: numbers.length === 1 && !several ? numbers[0] : numbers } }),
      ];
    }),
  );

const fontFeatureValues = at("@font-feature-values", {
  "family|x": features({ swash: { a: 1 } }),
  'family|"x y"': { excluded: "a family's name in quotes: FontFace.family names its family" },
  "family|x,y": {
    excluded: "two families: alternates are of the one family FontFace.family made",
  },
  "family|serif": none,
  ...alternatesOf("swash", indices("swash", ["1", "0", "1 2", "-1", "1.5"])),
  ...alternatesOf("stylistic", indices("stylistic", ["1", "1 2"])),
  ...alternatesOf("ornaments", indices("ornaments", ["1", "1 2"])),
  ...alternatesOf("annotation", indices("annotation", ["1", "1 2"])),
  "historical-forms|1": none,
  ...alternatesOf("styleset", indices("styleset", ["1", "1 2 3", "21"])),
  ...alternatesOf("character-variant", indices("characterVariant", ["1", "1 2", "1 2 3", "100 1"])),
});

// A custom function of a parameter of a kind, or returning a kind, in a key that takes it.
const kinds = {
  "<color>": ["color", "color", "#000001"],
  "<length-percentage>": ["length", "inlineSize", "1px"],
  "<percentage>": ["percentage", "fillOpacity", "50%"],
  "<number>": ["number", "flexGrow", 0.5],
  "<angle>": ["angle", "rotate", "5deg"],
  "<time>": ["time", "animationDuration", "1s"],
} as const;

const fn =
  (parameter: keyof typeof kinds | undefined, returns: keyof typeof kinds): Written =>
  () => {
    const [kind, key, sample] = kinds[returns];
    const given = parameter === undefined ? {} : { a: kinds[parameter][0] };
    const made = untyped(CustomFunction.make)(given, kind, () => sample);
    const args = parameter === undefined ? {} : { a: kinds[parameter][2] };

    const value = untyped(CustomFunction.call)(made, args);

    // A time is an animation's duration, which Motion.animate writes.
    return Sheet.css(
      key === "animationDuration"
        ? Motion.animations(
            untyped(Motion.animate)(Motion.keyframes({ from: { opacity: 0 } }), {
              duration: value,
            }),
          )
        : untyped(Look.make)({ [key]: value }),
    );
  };

const customFunction = at("@function", {
  "result|1px": fn(undefined, "<length-percentage>"),
  "default|<length-percentage>: 2px": () => {
    const made = untyped(CustomFunction.make)(
      { a: { kind: "length", otherwise: "2px" } },
      "length",
      () => "1px",
    );

    return Sheet.css(untyped(Look.make)({ inlineSize: untyped(CustomFunction.call)(made, {}) }));
  },
  // Each engine that reads `@function` writes this back as `<length>`, the spelling a kind writes.
  "parameter|type(<length>)": none,
  ...Object.fromEntries(
    Object.keys(kinds).flatMap((syntax) => {
      // SAFETY: a key of `kinds`, as `Object.keys` gives it.
      const typed = syntax as keyof typeof kinds;

      return [
        [`parameter|${syntax}`, fn(typed, "<length-percentage>")],
        [`returns|${syntax}`, fn(undefined, typed)],
      ];
    }),
  ),
});

const viewTransition = at("@view-transition", {
  "navigation|auto": transition({ navigation: "auto" }),
  "navigation|none": transition({ navigation: "none" }),
  "types|slide": transition({ types: ["slide"] }),
  "types|slide fade": transition({ types: ["slide", "fade"] }),
  "types|none": transition({ types: "none" }),
});

// The rules no module writes: scripts/inventory.ts says why of each.
const unwritten: Entries = {
  "@color-profile|src|url(x.icc)": none,
  "@color-profile|rendering-intent|perceptual": none,
  "@color-profile|components|a b c": none,
  "@environment-map|src|url(x.hdr)": none,
  "@environment-map|format|hdr": none,
  "@font-feature-values|font-display|swap": none,
};

// Each form, whether asked of the CSSOM or by loading a source.
const forms = [...cssom, ...sources];

const entries: Entries = {
  ...fontFace,
  ...counterStyle,
  ...atPage,
  ...positionTry,
  ...fontPalette,
  ...fontFeatureValues,
  ...customFunction,
  ...viewTransition,
  ...unwritten,
};

const descriptors: Readonly<Record<string, string>> = answers.descriptors;

// The engines that keep a form: every one where the file has no entry.
const keptBy = (id: string): number => {
  const engines = descriptors[id];

  return engines === undefined ? 3 : engines === "" ? 0 : engines.split(" ").length;
};

beforeEach(fresh);

afterEach(() => {
  holdTo(0);
});

describe("the forms of an at-rule the engines were asked about", () => {
  it("each has an entry here, and each entry is a form asked", () => {
    const ids = forms.map((form) => form.id);

    expect(ids.filter((id) => entries[id] === undefined)).toEqual([]);
    expect(Object.keys(entries).filter((id) => !ids.includes(id))).toEqual([]);
  });

  const kept = forms.filter((form) => keptBy(form.id) > 0);
  const dropped = forms.filter((form) => keptBy(form.id) === 0);

  it.each(kept.map((form) => [form.id, form] as const))(
    "%s: an engine keeps it, and an option writes it or a reason leaves it out",
    (id, form) => {
      const entry = entries[id];
      const count = keptBy(id);

      if (isExcluded(entry)) {
        expect(entry.excluded.length).toBeGreaterThan(20);

        return;
      }

      if (!Predicate.isFunction(entry)) {
        expect.fail(`${id} is kept by ${count} engines, and no option writes it`);
      }

      holdTo(count);

      const css = entry().replaceAll(/\s/g, "");

      expect(
        form.exact === true ? css.includes(form.has.replace(/^x/, "")) : css.includes(form.has),
      ).toBe(true);

      if (count < 3) {
        fresh();
        holdTo(count + 1);

        expect(said(entry)).toMatch(/alone reads? it, and this build takes what/);
      }
    },
  );

  it.each(dropped.map((form) => [form.id] as const))(
    "%s: no engine keeps it, and no option writes it",
    (id) => {
      const entry = entries[id];

      expect(Predicate.isFunction(entry) ? said(entry) : entry).not.toBe("nothing");
      expect(isExcluded(entry)).toBe(false);
    },
  );
});
