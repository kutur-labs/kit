// The key of every property: the letters its class tokens start with. A key that changed would
// give a stylesheet from an earlier build a rule for another property under a class it already
// has, so the table is append-only and this file holds every key it has had.

import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, it } from "@effect/vitest";

import { keyTable } from "../src/internal/names.ts";
import * as Look from "../src/Look.ts";
import { classOf } from "./untyped.ts";

const pinned = {
  color: "co",
  backgroundColor: "bg",
  outlineColor: "oc",
  accentColor: "acc",
  caretColor: "cc",
  fill: "fi",
  stroke: "st",
  strokeWidth: "sw",
  borderBlockStartColor: "bct",
  borderBlockEndColor: "bcb",
  borderInlineStartColor: "bcs",
  borderInlineEndColor: "bce",
  borderBlockStartWidth: "bwt",
  borderBlockEndWidth: "bwb",
  borderInlineStartWidth: "bws",
  borderInlineEndWidth: "bwe",
  borderBlockStartStyle: "bst",
  borderBlockEndStyle: "bsb",
  borderInlineStartStyle: "bss",
  borderInlineEndStyle: "bse",
  borderStartStartRadius: "rss",
  borderStartEndRadius: "rse",
  borderEndStartRadius: "res",
  borderEndEndRadius: "ree",
  cornerStartStartShape: "css",
  cornerStartEndShape: "cse",
  cornerEndStartShape: "ces",
  cornerEndEndShape: "cee",
  outlineWidth: "ow",
  outlineStyle: "os",
  outlineOffset: "oo",
  boxShadow: "sh",
  paddingBlockStart: "pdt",
  paddingBlockEnd: "pdb",
  paddingInlineStart: "pds",
  paddingInlineEnd: "pde",
  marginBlockStart: "mgt",
  marginBlockEnd: "mgb",
  marginInlineStart: "mgs",
  marginInlineEnd: "mge",
  insetBlockStart: "int",
  insetBlockEnd: "inb",
  insetInlineStart: "ins",
  insetInlineEnd: "ine",
  inlineSize: "wi",
  blockSize: "he",
  minInlineSize: "wn",
  minBlockSize: "hn",
  maxInlineSize: "wx",
  maxBlockSize: "hx",
  aspectRatio: "ar",
  rowGap: "gr",
  columnGap: "gc",
  boxSizing: "bx",
  position: "po",
  display: "di",
  visibility: "vi",
  isolation: "iso",
  flexDirection: "fxd",
  flexWrap: "fxw",
  flexGrow: "fxg",
  flexShrink: "fxs",
  flexBasis: "fxb",
  order: "or",
  alignItems: "ai",
  alignSelf: "as",
  alignContent: "ac",
  justifyContent: "jc",
  justifyItems: "ji",
  justifySelf: "js",
  gridTemplateColumns: "gtc",
  gridTemplateRows: "gtr",
  gridAutoFlow: "gaf",
  overflowInline: "oi",
  overflowBlock: "obl",
  overscrollBehaviorInline: "obi",
  overscrollBehaviorBlock: "obb",
  scrollbarWidth: "sbw",
  zIndex: "zi",
  opacity: "op",
  scale: "sc",
  rotate: "ro",
  transformOrigin: "to",
  objectFit: "of",
  appearance: "ap",
  cursor: "cu",
  pointerEvents: "pe",
  userSelect: "us",
  touchAction: "tca",
  resize: "rs",
  fontFamily: "ff",
  fontSize: "fz",
  fontWeight: "fw",
  fontStyle: "fst",
  lineHeight: "lh",
  letterSpacing: "ls",
  fontVariantNumeric: "fvn",
  textAlign: "ta",
  textTransform: "tt",
  textDecorationLine: "tdl",
  textOverflow: "tov",
  textWrapMode: "twm",
  textWrapStyle: "tws",
  overflowWrap: "owr",
  wordBreak: "wb",
  listStyleType: "lst",
  content: "ct",
  forcedColorAdjust: "fca",
  colorScheme: "csc",
  transitionProperty: "tp",
  transitionDuration: "td",
  transitionDelay: "tdy",
  transitionTimingFunction: "tf",
  transitionBehavior: "tb",
  animationName: "an",
  animationDuration: "ad",
  animationDelay: "ady",
  animationTimingFunction: "af",
  animationIterationCount: "aic",
  animationDirection: "adi",
  animationFillMode: "afm",
  paddingBlock: "pbl",
  paddingInline: "pin",
  marginBlock: "mbl",
  marginInline: "min",
  insetBlock: "ibl",
  insetInline: "iin",
  gap: "gp",
  borderRadius: "rd",
  cornerShape: "cs",
  borderColor: "bc",
  borderWidth: "bw",
  borderStyle: "bs",
  overflow: "ov",
  overscrollBehavior: "ob",
  placeItems: "pli",
  translate: "tl",
  clipPath: "cp",
  maskImage: "mi",
  backgroundImage: "bgi",
  maskClip: "mc",
  maskPosition: "mp",
  maskRepeat: "mr",
  maskSize: "ms",
  gridColumnStart: "gcs",
  gridColumnEnd: "gce",
  gridRowStart: "grs",
  gridRowEnd: "gre",
  fontSmoothing: "fsm",
  animationTimeline: "atl",
  containerType: "cty",
  verticalAlign: "va",
  filter: "fl",
  backdropFilter: "bdf",
  textShadow: "tsh",
  backgroundSize: "bgz",
  backgroundPosition: "bgp",
  backgroundRepeat: "bgr",
  backgroundClip: "bgk",
  objectPosition: "opo",
  gridAutoRows: "gar",
  gridAutoColumns: "gac",
  borderCollapse: "bcl",
  borderSpacing: "bsp",
  tableLayout: "tly",
  captionSide: "cps",
  scrollbarGutter: "sbg",
  lineClamp: "lcl",
  textUnderlineOffset: "tuo",
  textDecorationColor: "tdc",
  overflowClipMargin: "ocm",
};

it("keeps the key of every property it has had", () => {
  expect(keyTable()).toMatchObject(pinned);
});

it("has the keys the generator's record holds, which is every key the table has had", () => {
  // SAFETY: the committed keys, a record of names and letters.
  const held = JSON.parse(
    readFileSync(path.join(import.meta.dirname, "../scripts/property-keys.json"), "utf8"),
  ) as Readonly<Record<string, string>>;

  expect(keyTable()).toEqual(held);
  // The keys given before the table was generated are pinned here too, by hand.
  expect(held).toMatchObject(pinned);
});

it("gives no two properties one key, and every key letters alone", () => {
  const keys = Object.values(keyTable());

  expect(new Set(keys).size).toBe(keys.length);
  // A contract reads a class's key as its leading letters, so a digit in a key would end it,
  // and takes a class that starts with `O` for a caller's override, so no key has a capital.
  expect(keys.filter((key) => !/^[a-z]{2,3}$/.test(key))).toEqual([]);
});

it("starts a look's class with its property's key, and a digit after it", () => {
  const [color = "", padding = ""] = classOf(
    Look.make({ color: "#101010", paddingInline: "3px" }),
  ).split(" ");

  expect(color).toMatch(new RegExp(`^${pinned.color}\\d[\\da-z]{5}$`));
  expect(padding).toMatch(new RegExp(`^${pinned.paddingInline}\\d[\\da-z]{5}$`));
});
