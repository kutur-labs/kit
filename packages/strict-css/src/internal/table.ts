// The property table: every key a look sets, the kinds and keywords each takes, the groups over
// the longhands, and the names left out on purpose. The types of `Look.make` and its checks when
// a style module runs both come from these three objects.
//
// A property's `key` is the letters its class tokens start with. Keys are append-only: a key that
// changed would give a stylesheet from another build a rule for the wrong property.
// test/table.test.ts pins every one.

import type { Frames, In, Kind } from "../Css.ts";

/** What one key takes: values of some kinds, some keywords, and for one property keyframes. */
export interface Spec<
  out K extends Kind = Kind,
  out W extends string = string,
  out F extends boolean = boolean,
> {
  readonly key: string;
  readonly kinds: ReadonlyArray<K>;
  readonly words: ReadonlyArray<W>;
  readonly frames: F;
  /** What a number or a length written as text must be for a browser to read the declaration. */
  readonly range?: Range;
}

/** The numbers a property reads. One outside them is a declaration the browser drops. */
export interface Range {
  readonly min?: number;
  readonly max?: number;
  /** A whole number. */
  readonly whole?: boolean;
  /** Any number but 0. */
  readonly nonZero?: boolean;
  /** `false` for tracks written out: a browser drops `repeat()` in `grid-auto-rows`. */
  readonly repeats?: false;
}

const p = <const K extends ReadonlyArray<Kind>, const W extends ReadonlyArray<string>>(
  key: string,
  kinds: K,
  ...words: W
): Spec<K[number], W[number], false> => ({ key, kinds, words, frames: false });

// A property with a range. The type keeps the range, so `Look.make` refuses a negative text
// for a property that reads none.
const within = <S extends Spec, const R extends Range>(spec: S, range: R): S & { range: R } => ({
  ...spec,
  range,
});

const from0 = { min: 0 } as const;

const whole = { whole: true } as const;

const listed = { min: 0, repeats: false } as const;

const trackWords = ["auto", "min-content", "max-content"] as const;

const line = { whole: true, nonZero: true } as const;

const colors = ["color"] as const;

const lengths = ["length"] as const;

const numbers = ["number"] as const;

const none = [] as const;

const lines = ["none", "solid", "dashed", "dotted"] as const;

const sizes = ["auto", "min-content", "max-content", "fit-content"] as const;

const maxSizes = ["none", "min-content", "max-content", "fit-content"] as const;

const scrolls = ["visible", "hidden", "clip", "auto", "scroll"] as const;

const corners = ["round", "squircle", "bevel", "notch", "scoop"] as const;

const curves = ["corner"] as const;

// A line of a grid by its number, or a number of tracks from the other line: `Css.span(2)`.
const placed = ["number", "span"] as const;

const boxes = ["border-box", "padding-box", "content-box"] as const;

const repeats = ["repeat", "repeat-x", "repeat-y", "no-repeat"] as const;

const inLine = [
  "baseline",
  "top",
  "middle",
  "bottom",
  "text-top",
  "text-bottom",
  "sub",
  "super",
] as const;

const times = ["time", "times"] as const;

const behaviors = ["auto", "contain", "none"] as const;

const easings = ["easing"] as const;

const aligns = [
  "center",
  "start",
  "end",
  "flex-start",
  "flex-end",
  "stretch",
  "baseline",
  "normal",
] as const;

const spreads = [
  "center",
  "start",
  "end",
  "flex-start",
  "flex-end",
  "stretch",
  "space-between",
  "space-around",
  "space-evenly",
  "normal",
] as const;

/**
 * The longhands: one spelling of each property, the logical one where CSS has two. No longhand
 * sets what another sets, which is what lets a merge replace key by key.
 */
export const longhands = {
  color: p("co", colors, "inherit"),
  backgroundColor: p("bg", colors, "inherit"),
  outlineColor: p("oc", colors),
  accentColor: p("acc", colors, "auto"),
  caretColor: p("cc", colors, "auto"),
  fill: p("fi", colors, "none"),
  stroke: p("st", colors, "none"),
  strokeWidth: within(p("sw", ["length", "number"]), from0),
  borderBlockStartColor: p("bct", colors),
  borderBlockEndColor: p("bcb", colors),
  borderInlineStartColor: p("bcs", colors),
  borderInlineEndColor: p("bce", colors),
  borderBlockStartWidth: within(p("bwt", lengths), from0),
  borderBlockEndWidth: within(p("bwb", lengths), from0),
  borderInlineStartWidth: within(p("bws", lengths), from0),
  borderInlineEndWidth: within(p("bwe", lengths), from0),
  borderBlockStartStyle: p("bst", none, ...lines),
  borderBlockEndStyle: p("bsb", none, ...lines),
  borderInlineStartStyle: p("bss", none, ...lines),
  borderInlineEndStyle: p("bse", none, ...lines),
  borderStartStartRadius: within(p("rss", lengths, "inherit"), from0),
  borderStartEndRadius: within(p("rse", lengths, "inherit"), from0),
  borderEndStartRadius: within(p("res", lengths, "inherit"), from0),
  borderEndEndRadius: within(p("ree", lengths, "inherit"), from0),
  cornerStartStartShape: p("css", curves, ...corners),
  cornerStartEndShape: p("cse", curves, ...corners),
  cornerEndStartShape: p("ces", curves, ...corners),
  cornerEndEndShape: p("cee", curves, ...corners),
  outlineWidth: within(p("ow", lengths), from0),
  outlineStyle: p("os", none, ...lines),
  outlineOffset: p("oo", lengths),
  boxShadow: p("sh", ["shadow"]),
  paddingBlockStart: within(p("pdt", lengths), from0),
  paddingBlockEnd: within(p("pdb", lengths), from0),
  paddingInlineStart: within(p("pds", lengths), from0),
  paddingInlineEnd: within(p("pde", lengths), from0),
  marginBlockStart: p("mgt", lengths, "auto"),
  marginBlockEnd: p("mgb", lengths, "auto"),
  marginInlineStart: p("mgs", lengths, "auto"),
  marginInlineEnd: p("mge", lengths, "auto"),
  insetBlockStart: p("int", lengths, "auto"),
  insetBlockEnd: p("inb", lengths, "auto"),
  insetInlineStart: p("ins", lengths, "auto"),
  insetInlineEnd: p("ine", lengths, "auto"),
  inlineSize: within(p("wi", lengths, ...sizes), from0),
  blockSize: within(p("he", lengths, ...sizes), from0),
  minInlineSize: within(p("wn", lengths, ...sizes), from0),
  minBlockSize: within(p("hn", lengths, ...sizes), from0),
  // `inherit` lets a scroller inside an element bounded by its maximum scroll at that bound.
  maxInlineSize: within(p("wx", lengths, ...maxSizes, "inherit"), from0),
  maxBlockSize: within(p("hx", lengths, ...maxSizes, "inherit"), from0),
  aspectRatio: within(p("ar", numbers, "auto"), from0),
  rowGap: within(p("gr", lengths), from0),
  columnGap: within(p("gc", lengths), from0),
  boxSizing: p("bx", none, "border-box", "content-box"),
  position: p("po", none, "static", "relative", "absolute", "fixed", "sticky"),
  display: p(
    "di",
    none,
    "block",
    "inline",
    "inline-block",
    "flex",
    "inline-flex",
    "grid",
    "inline-grid",
    "contents",
    "none",
    "revert",
    // A block that holds its floats and its children's margins: a scroller's content.
    "flow-root",
    // What `lineClamp` cuts lines in: the one layout every browser clamps.
    "-webkit-box",
  ),
  visibility: p("vi", none, "visible", "hidden"),
  isolation: p("iso", none, "auto", "isolate"),
  flexDirection: p("fxd", none, "row", "row-reverse", "column", "column-reverse"),
  flexWrap: p("fxw", none, "nowrap", "wrap", "wrap-reverse"),
  flexGrow: within(p("fxg", numbers), from0),
  flexShrink: within(p("fxs", numbers), from0),
  flexBasis: within(p("fxb", lengths, "auto", "content"), from0),
  order: within(p("or", numbers), whole),
  alignItems: p("ai", none, ...aligns),
  alignSelf: p("as", none, ...aligns, "auto"),
  alignContent: p("ac", none, ...spreads),
  justifyContent: p("jc", none, ...spreads),
  justifyItems: p("ji", none, ...aligns),
  justifySelf: p("js", none, ...aligns, "auto"),
  gridTemplateColumns: p("gtc", ["tracks"], "none", "subgrid"),
  gridTemplateRows: p("gtr", ["tracks"], "none", "subgrid"),
  gridAutoFlow: p("gaf", none, "row", "column", "dense", "row dense", "column dense"),
  gridColumnStart: within(p("gcs", placed, "auto"), line),
  gridColumnEnd: within(p("gce", placed, "auto"), line),
  gridRowStart: within(p("grs", placed, "auto"), line),
  gridRowEnd: within(p("gre", placed, "auto"), line),
  overflowX: p("ox", none, ...scrolls),
  overflowY: p("oy", none, ...scrolls),
  overscrollBehaviorX: p("obx", none, ...behaviors),
  overscrollBehaviorY: p("oby", none, ...behaviors),
  scrollbarWidth: p("sbw", none, "auto", "thin", "none"),
  zIndex: within(p("zi", numbers, "auto"), whole),
  opacity: within(p("op", numbers), { min: 0, max: 1 }),
  scale: p("sc", ["number", "factors"], "none"),
  rotate: p("ro", ["angle"], "none"),
  transformOrigin: p("to", ["position", "pair"]),
  translate: p("tl", ["length", "pair"], "none"),
  clipPath: p("cp", ["clip"], "none"),
  maskImage: p("mi", ["image"], "none"),
  backgroundImage: p("bgi", ["image"], "none"),
  maskClip: p("mc", none, ...boxes, "no-clip"),
  maskPosition: p("mp", ["position", "pair"]),
  maskRepeat: p("mr", none, ...repeats),
  maskSize: p("ms", ["length", "pair"], "auto", "cover", "contain"),
  objectFit: p("of", none, "fill", "contain", "cover", "none", "scale-down"),
  appearance: p("ap", none, "none", "auto"),
  cursor: p(
    "cu",
    none,
    "default",
    "pointer",
    "not-allowed",
    "text",
    "grab",
    "grabbing",
    "context-menu",
    // What the browser would show there: a control that takes the pointer's default back.
    "auto",
    "ew-resize",
    "ns-resize",
  ),
  pointerEvents: p("pe", none, "auto", "none"),
  userSelect: p("us", none, "auto", "none", "text", "all"),
  touchAction: p("tca", none, "auto", "none", "manipulation", "pan-x", "pan-y"),
  resize: p("rs", none, "none", "both", "horizontal", "vertical"),
  fontFamily: p("ff", ["fontFamily"], "inherit"),
  fontSize: within(p("fz", lengths, "inherit"), from0),
  fontWeight: within(p("fw", numbers, "inherit", "normal", "bold"), { min: 1, max: 1000 }),
  fontStyle: p("fst", none, "normal", "italic"),
  // One key for the two prefixed properties a browser on macOS reads, which have no standard one.
  fontSmoothing: p("fsm", none, "auto", "antialiased"),
  lineHeight: within(p("lh", ["length", "number"], "normal", "inherit"), from0),
  letterSpacing: p("ls", lengths, "normal"),
  fontVariantNumeric: p("fvn", none, "normal", "tabular-nums"),
  textAlign: p("ta", none, "start", "end", "center", "justify"),
  textTransform: p("tt", none, "none", "uppercase", "lowercase", "capitalize"),
  textDecorationLine: p("tdl", none, "none", "underline", "line-through"),
  textOverflow: p("tov", none, "clip", "ellipsis"),
  textWrapMode: p("twm", none, "wrap", "nowrap"),
  textWrapStyle: p("tws", none, "auto", "balance", "pretty"),
  overflowWrap: p("owr", none, "normal", "break-word", "anywhere"),
  wordBreak: p("wb", none, "normal", "break-all", "keep-all"),
  listStyleType: p("lst", none, "none", "disc", "decimal"),
  content: p("ct", ["string"], "none"),
  forcedColorAdjust: p("fca", none, "auto", "none"),
  colorScheme: p("csc", none, "normal", "light", "dark", "light dark"),
  transitionProperty: p("tp", ["properties"]),
  transitionDuration: p("td", times),
  transitionDelay: p("tdy", times),
  transitionTimingFunction: p("tf", easings),
  transitionBehavior: p("tb", none, "normal", "allow-discrete"),
  animationName: {
    key: "an",
    kinds: none,
    words: ["none"],
    frames: true,
  } satisfies Spec<never, "none", true>,
  animationDuration: p("ad", ["time"]),
  animationDelay: p("ady", ["time"]),
  animationTimeline: p("atl", ["timeline"], "auto", "none"),
  animationTimingFunction: p("af", easings),
  animationIterationCount: within(p("aic", numbers, "infinite"), from0),
  animationDirection: p("adi", none, "normal", "reverse", "alternate", "alternate-reverse"),
  animationFillMode: p("afm", none, "none", "forwards", "backwards", "both"),
  // What makes an element a container `Cond.minInlineSize` can ask the size of.
  containerType: p("cty", none, "normal", "inline-size", "size"),
  verticalAlign: p("va", lengths, ...inLine),
  // Appended since: a key's letters are for good, and the order above is the order they were given.
  filter: p("fl", ["filter"], "none"),
  backdropFilter: p("bdf", ["filter"], "none"),
  textShadow: p("tsh", ["textShadow"], "none"),
  backgroundSize: p("bgz", ["length", "pair"], "auto", "cover", "contain"),
  backgroundPosition: p("bgp", ["position", "pair"]),
  backgroundRepeat: p("bgr", none, ...repeats),
  // `text` clips the background to the glyphs: a gradient as the text's color.
  backgroundClip: p("bgk", none, ...boxes, "text"),
  objectPosition: p("opo", ["position", "pair"]),
  // The size of the tracks a grid adds, in turn: a list is written out, and none repeats.
  gridAutoRows: within(p("gar", ["length", "tracks"], ...trackWords), listed),
  gridAutoColumns: within(p("gac", ["length", "tracks"], ...trackWords), listed),
  borderCollapse: p("bcl", none, "separate", "collapse"),
  borderSpacing: within(p("bsp", ["length", "pair"]), from0),
  tableLayout: p("tly", none, "auto", "fixed"),
  captionSide: p("cps", none, "top", "bottom"),
  scrollbarGutter: p("sbg", none, "auto", "stable", "stable both-edges"),
  // The lines a block of text shows before it is cut with an ellipsis. Every browser reads it
  // under the prefixed name, on an element with `display: "-webkit-box"` and a hidden overflow.
  lineClamp: within(p("lcl", numbers, "none"), { min: 1, whole: true }),
  // How far under its text an underline is drawn.
  textUnderlineOffset: p("tuo", lengths, "auto"),
  // The color of an underline, where it is not the text's.
  textDecorationColor: p("tdc", colors),
  // How far past its box an element with `overflow: clip` still paints.
  overflowClipMargin: within(p("ocm", lengths), from0),
} as const satisfies Readonly<Record<string, Spec>>;

/** A longhand: what a contract and a part's facts name. */
export type PropName = keyof typeof longhands;

interface Group<
  out K extends Kind = Kind,
  out W extends string = string,
  out L extends PropName = PropName,
> extends Spec<K, W, false> {
  readonly longhands: ReadonlyArray<L>;
}

const g = <S extends Spec<Kind, string, false>, const L extends ReadonlyArray<PropName>>(
  key: string,
  like: S,
  ...names: L
): Group<S["kinds"][number], S["words"][number], L[number]> => {
  const whole = {
    key,
    kinds: like.kinds,
    words: like.words,
    frames: false,
    longhands: names,
  } as const;

  // A group reads the numbers its longhands do.
  return like.range === undefined ? whole : { ...whole, range: like.range };
};

/**
 * The groups: a key that sets several longhands to one value, written as the CSS shorthand of
 * its name. Two levels and no more: a longhand belongs to one group at most, and no group holds
 * a group.
 */
export const groups = {
  paddingBlock: g("pbl", longhands.paddingBlockStart, "paddingBlockStart", "paddingBlockEnd"),
  paddingInline: g("pin", longhands.paddingInlineStart, "paddingInlineStart", "paddingInlineEnd"),
  marginBlock: g("mbl", longhands.marginBlockStart, "marginBlockStart", "marginBlockEnd"),
  marginInline: g("min", longhands.marginInlineStart, "marginInlineStart", "marginInlineEnd"),
  insetBlock: g("ibl", longhands.insetBlockStart, "insetBlockStart", "insetBlockEnd"),
  insetInline: g("iin", longhands.insetInlineStart, "insetInlineStart", "insetInlineEnd"),
  gap: g("gp", longhands.rowGap, "rowGap", "columnGap"),
  borderRadius: g(
    "rd",
    longhands.borderStartStartRadius,
    "borderStartStartRadius",
    "borderStartEndRadius",
    "borderEndStartRadius",
    "borderEndEndRadius",
  ),
  cornerShape: g(
    "cs",
    longhands.cornerStartStartShape,
    "cornerStartStartShape",
    "cornerStartEndShape",
    "cornerEndStartShape",
    "cornerEndEndShape",
  ),
  borderColor: g(
    "bc",
    longhands.borderBlockStartColor,
    "borderBlockStartColor",
    "borderBlockEndColor",
    "borderInlineStartColor",
    "borderInlineEndColor",
  ),
  borderWidth: g(
    "bw",
    longhands.borderBlockStartWidth,
    "borderBlockStartWidth",
    "borderBlockEndWidth",
    "borderInlineStartWidth",
    "borderInlineEndWidth",
  ),
  borderStyle: g(
    "bs",
    longhands.borderBlockStartStyle,
    "borderBlockStartStyle",
    "borderBlockEndStyle",
    "borderInlineStartStyle",
    "borderInlineEndStyle",
  ),
  overflow: g("ov", longhands.overflowX, "overflowX", "overflowY"),
  overscrollBehavior: g(
    "ob",
    longhands.overscrollBehaviorX,
    "overscrollBehaviorX",
    "overscrollBehaviorY",
  ),
  placeItems: g("pli", longhands.justifyItems, "alignItems", "justifyItems"),
} as const satisfies Readonly<Record<string, Group>>;

export type GroupName = keyof typeof groups;

/** A key of a look: a longhand or a group. */
export type Key = PropName | GroupName;

/**
 * Names the table lacks on purpose, each with the sentence that says what to write. A sentence
 * as every other of the types: `Wrong` names the package beside it.
 */
export const moved = {
  padding: "write paddingBlock and paddingInline",
  margin: "write marginBlock and marginInline",
  inset: "write insetBlock and insetInline",
  top: "write insetBlockStart",
  bottom: "write insetBlockEnd",
  left: "write insetInlineStart",
  right: "write insetInlineEnd",
  paddingTop: "write paddingBlockStart",
  paddingBottom: "write paddingBlockEnd",
  paddingLeft: "write paddingInlineStart",
  paddingRight: "write paddingInlineEnd",
  marginTop: "write marginBlockStart",
  marginBottom: "write marginBlockEnd",
  marginLeft: "write marginInlineStart",
  marginRight: "write marginInlineEnd",
  width: "write inlineSize",
  height: "write blockSize",
  minWidth: "write minInlineSize",
  minHeight: "write minBlockSize",
  maxWidth: "write maxInlineSize",
  maxHeight: "write maxBlockSize",
  background: "write backgroundColor and backgroundImage",
  transform: "write translate, scale and rotate",
  border: "write borderWidth, borderStyle and borderColor, or draw an edge with boxShadow",
  outline: "write outlineWidth, outlineStyle, outlineColor",
  transition: "write transitionProperty, transitionDuration, transitionTimingFunction",
  animation: "write animationName and animationDuration",
  font: "write fontFamily, fontSize, fontWeight and lineHeight",
  flex: "write flexGrow, flexShrink and flexBasis",
  whiteSpace: "write textWrapMode",
  textWrap: "write textWrapMode and textWrapStyle",
  textDecoration: "write textDecorationLine",
  placeContent: "write alignContent and justifyContent",
  listStyle: "write listStyleType",
  flexFlow: "write flexDirection and flexWrap",
  gridColumn: "write gridColumnStart and gridColumnEnd",
  gridRow: "write gridRowStart and gridRowEnd",
  gridArea: "write gridRowStart, gridColumnStart, gridRowEnd and gridColumnEnd",
  gridTemplate: "write gridTemplateRows and gridTemplateColumns",
  borderTop: "write borderBlockStartWidth, borderBlockStartStyle, borderBlockStartColor",
  borderBottom: "write borderBlockEndWidth, borderBlockEndStyle, borderBlockEndColor",
  borderLeft: "write borderInlineStartWidth, borderInlineStartStyle, borderInlineStartColor",
  borderRight: "write borderInlineEndWidth, borderInlineEndStyle, borderInlineEndColor",
  borderBlockStart: "write borderBlockStartWidth, borderBlockStartStyle, borderBlockStartColor",
  borderBlockEnd: "write borderBlockEndWidth, borderBlockEndStyle, borderBlockEndColor",
  borderInlineStart: "write borderInlineStartWidth, borderInlineStartStyle, borderInlineStartColor",
  borderInlineEnd: "write borderInlineEndWidth, borderInlineEndStyle, borderInlineEndColor",
  // A prefixed name: the key is the property's own, and the stylesheet has the prefix where a
  // browser still reads it.
  WebkitLineClamp: "write lineClamp",
  WebkitBackdropFilter: "write backdropFilter",
  WebkitBackgroundClip: "write backgroundClip",
} as const satisfies Readonly<Record<string, string>>;

export type Moved = typeof moved;

type Takes<S> =
  S extends Spec<infer K, infer W, infer F>
    ? In[K] | W | (F extends true ? Frames<string> : never)
    : never;

/** The value each longhand takes. */
export type Props = { readonly [P in PropName]: Takes<(typeof longhands)[P]> };

/** What a key takes: a group takes what each of its longhands does. */
export type ValueOf<K extends Key> = K extends GroupName
  ? Takes<(typeof groups)[K]>
  : K extends PropName
    ? Props[K]
    : never;

/** The kinds of value a key takes. */
export type KindsOf<K extends Key> = K extends GroupName
  ? (typeof groups)[K] extends Spec<infer Kd, string, boolean>
    ? Kd
    : never
  : K extends PropName
    ? (typeof longhands)[K] extends Spec<infer Kd, string, boolean>
      ? Kd
      : never
    : never;

/**
 * The range of the numbers a key reads, or `never` for a key with none. A group has the range of
 * its longhands.
 */
export type RangeOf<K> = (typeof longhands)[Sets<K>] extends infer S
  ? S extends { readonly range: infer R }
    ? R
    : never
  : never;

/** The longhands a key sets. */
export type Sets<K> = K extends GroupName
  ? (typeof groups)[K]["longhands"][number]
  : K extends PropName
    ? K
    : never;

/**
 * The keys a browser draws on a visited link. It hides every other property of `:visited`, and
 * what a page reads back of these, so that no page learns where its reader has been.
 */
export const visitable = [
  "color",
  "backgroundColor",
  "outlineColor",
  "caretColor",
  "textDecorationColor",
  "fill",
  "stroke",
  "borderColor",
  "borderBlockStartColor",
  "borderBlockEndColor",
  "borderInlineStartColor",
  "borderInlineEndColor",
] as const satisfies ReadonlyArray<Key>;

/** A key `:visited` draws. */
export type Visitable = (typeof visitable)[number];

/** What is said of a branch of `:visited` under any other key. */
export const unvisitable =
  "A browser draws color, backgroundColor, borderColor, outlineColor, caretColor, textDecorationColor, fill and stroke on a visited link, and no other property.";

/**
 * Whether a branch holds on a visited link: of the element itself, or of a marked one the branch
 * names (`Cond.within(mark, Cond.visited)`). `!:visited` is every other element.
 */
export const visits = (lits: ReadonlyArray<string>): boolean =>
  lits.some((lit) => /(?<!!):visited/.test(lit));

/** The pseudo-elements a look can draw, each with the letter that ends its keys. */
export const pseudos = {
  "::before": "B",
  "::after": "A",
  "::placeholder": "P",
  "::backdrop": "D",
  "::selection": "S",
  "::marker": "L",
} as const;

export type PseudoName = keyof typeof pseudos;

const isPseudo = (name: string): name is PseudoName => Object.hasOwn(pseudos, name);

/** The letter that ends the keys of a pseudo-element, or `undefined` for a name that is none. */
export const pseudoLetter = (name: string): string | undefined =>
  isPseudo(name) ? pseudos[name] : undefined;

/** `backgroundColor` as CSS spells it. */
export const kebab = (name: string): string =>
  name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const isLonghand = (name: string): name is PropName => Object.hasOwn(longhands, name);

const isGroup = (name: string): name is GroupName => Object.hasOwn(groups, name);

const isMoved = (name: string): name is keyof Moved => Object.hasOwn(moved, name);

/** A longhand's spec, or `undefined` for a name that is none. */
export const longhand = (name: string): Spec | undefined =>
  isLonghand(name) ? longhands[name] : undefined;

/** A group's spec and its longhands, or `undefined` for a name that is none. */
export const group = (name: string): Group | undefined =>
  isGroup(name) ? groups[name] : undefined;

/** The sentence for a name left out on purpose. */
export const movedTo = (name: string): string | undefined =>
  isMoved(name) ? moved[name] : undefined;

/** The group that holds a longhand, if one does. */
export const groupOf = (name: string): Group | undefined =>
  Object.values<Group>(groups).find((spec) => spec.longhands.some((own) => own === name));
