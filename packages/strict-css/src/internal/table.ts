// The property table: every key a look sets, the kinds and keywords each takes, the groups over
// the longhands, and the names left out on purpose. The types of `Look.make` and its checks when
// a style module runs both come from it.
//
// The longhands are generated: internal/properties.ts is written by scripts/properties.ts from
// the W3C's data of CSS, every standard longhand in one spelling, the flow-relative one where
// CSS has a physical one beside it. No longhand sets what another sets, which is what lets a
// merge replace key by key. The groups and the sentences for the names left out are here.
//
// A property's `key` is the letters its class tokens start with. Keys are append-only: a key that
// changed would give a stylesheet from another build a rule for the wrong property.
// scripts/property-keys.json holds every one, and test/table.test.ts pins them.

import type { Kind } from "../Css.ts";
import type { Kinds, Props, Ranges } from "./properties.ts";

import { longhands, renamed } from "./properties.ts";

export { longhands };

export type { Kinds, Props, Ranges, Wide } from "./properties.ts";

/** One place of a sequence: the kinds and the keywords written there. */
export interface Slot {
  readonly kinds: ReadonlyArray<Kind>;
  readonly words: ReadonlyArray<string>;
  readonly range?: Range | undefined;
}

/** A sequence of values a key takes, one slot each: what `Css.seq` writes. */
export type Sequence = ReadonlyArray<Slot>;

/** A list of values a key takes, what joins them and how many: what `Css.list` writes. */
export interface Many extends Slot {
  readonly sep: "," | " ";
  readonly min: number;
  readonly max?: number;
  readonly seqs?: ReadonlyArray<Sequence> | undefined;
}

/** What one key takes: values of some kinds, some keywords, and for one property keyframes. */
export interface Spec {
  readonly key: string;
  readonly kinds: ReadonlyArray<Kind>;
  readonly words: ReadonlyArray<string>;
  readonly frames: boolean;
  /** What a number or a length written as text must be for a browser to read the declaration. */
  readonly range?: Range | undefined;
  readonly many?: Many | undefined;
  readonly seqs?: ReadonlyArray<Sequence> | undefined;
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
  /** `false` for a length that is no percentage: a browser drops `border-width: 50%`. */
  readonly percent?: false;
}

/** The keywords every property takes. */
export const wide: ReadonlyArray<string> = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
];

/** A longhand: what a contract and a part's facts name. */
export type PropName = keyof Props;

interface Group<out P extends PropName = PropName, out L extends PropName = PropName> extends Spec {
  /** The longhand whose values the group takes. */
  readonly like: P;
  readonly longhands: ReadonlyArray<L>;
}

const widened = new Map<string, Spec>();

// A longhand as a look reads it: with the keywords every property takes, which the generated
// table leaves out of each row.
const withWide = (name: PropName): Spec => {
  const held = widened.get(name);

  if (held !== undefined) return held;

  const spec = longhands[name];
  const made = { ...spec, words: [...spec.words, ...wide] };

  widened.set(name, made);

  return made;
};

const g = <const P extends PropName, const L extends ReadonlyArray<PropName>>(
  key: string,
  like: P,
  ...names: L
): Group<P, L[number]> => ({ ...withWide(like), key, like, longhands: names });

/**
 * The groups: a key that sets several longhands to one value, written as the CSS shorthand of
 * its name. Two levels and no more: a longhand belongs to one group at most, and no group holds
 * a group.
 */
export const groups = {
  paddingBlock: g("pbl", "paddingBlockStart", "paddingBlockStart", "paddingBlockEnd"),
  paddingInline: g("pin", "paddingInlineStart", "paddingInlineStart", "paddingInlineEnd"),
  marginBlock: g("mbl", "marginBlockStart", "marginBlockStart", "marginBlockEnd"),
  marginInline: g("min", "marginInlineStart", "marginInlineStart", "marginInlineEnd"),
  insetBlock: g("ibl", "insetBlockStart", "insetBlockStart", "insetBlockEnd"),
  insetInline: g("iin", "insetInlineStart", "insetInlineStart", "insetInlineEnd"),
  gap: g("gp", "rowGap", "rowGap", "columnGap"),
  borderRadius: g(
    "rd",
    "borderStartStartRadius",
    "borderStartStartRadius",
    "borderStartEndRadius",
    "borderEndStartRadius",
    "borderEndEndRadius",
  ),
  cornerShape: g(
    "cs",
    "cornerStartStartShape",
    "cornerStartStartShape",
    "cornerStartEndShape",
    "cornerEndStartShape",
    "cornerEndEndShape",
  ),
  borderColor: g(
    "bc",
    "borderBlockStartColor",
    "borderBlockStartColor",
    "borderBlockEndColor",
    "borderInlineStartColor",
    "borderInlineEndColor",
  ),
  borderWidth: g(
    "bw",
    "borderBlockStartWidth",
    "borderBlockStartWidth",
    "borderBlockEndWidth",
    "borderInlineStartWidth",
    "borderInlineEndWidth",
  ),
  borderStyle: g(
    "bs",
    "borderBlockStartStyle",
    "borderBlockStartStyle",
    "borderBlockEndStyle",
    "borderInlineStartStyle",
    "borderInlineEndStyle",
  ),
  overflow: g("ov", "overflowX", "overflowX", "overflowY"),
  overscrollBehavior: g("ob", "overscrollBehaviorX", "overscrollBehaviorX", "overscrollBehaviorY"),
  placeItems: g("pli", "justifyItems", "alignItems", "justifyItems"),
} as const satisfies Readonly<Record<string, Group>>;

export type GroupName = keyof typeof groups;

/** A key of a look: a longhand or a group. */
export type Key = PropName | GroupName;

// The sentences written by hand: a shorthand whose keys are worth a word more than their
// names, and the prefixed names of the keys a look has under their own.
const reworded = {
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

/**
 * Names the table lacks on purpose, each with the sentence that says what to write: the other
 * spelling of a property, a legacy name and a shorthand, from the generated table, and the
 * sentences written by hand over them. A sentence as every other of the types: `Wrong` names
 * the package beside it.
 */
export const moved: Omit<typeof renamed, keyof typeof reworded> & typeof reworded = {
  ...renamed,
  ...reworded,
};

export type Moved = typeof moved;

type Like = { readonly [G in GroupName]: (typeof groups)[G]["like"] };

/** What a key takes: a group takes what each of its longhands does. */
export type ValueOf<K extends Key> = K extends GroupName
  ? Props[Like[K]]
  : K extends PropName
    ? Props[K]
    : never;

/** The kinds of value a key takes. */
export type KindsOf<K extends Key> = K extends GroupName
  ? Kinds[Like[K]]
  : K extends PropName
    ? Kinds[K]
    : never;

/**
 * The range of the numbers a key reads, or `never` for a key with none. A group has the range of
 * its longhands.
 */
export type RangeOf<K> =
  Sets<K> extends infer P ? (P extends keyof Ranges ? Ranges[P] : never) : never;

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
  "::first-line": "F",
  "::first-letter": "T",
  "::file-selector-button": "U",
  "::details-content": "C",
  "::target-text": "G",
  "::spelling-error": "E",
  "::grammar-error": "R",
  "::cue": "Q",
  "::checkmark": "K",
  "::picker-icon": "I",
} as const;

/** The pseudo-elements a look draws, as a sentence lists them. */
export const pseudoList = Object.keys(pseudos).join(", ");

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
  isLonghand(name) ? withWide(name) : undefined;

/** A group's spec and its longhands, or `undefined` for a name that is none. */
export const group = (name: string): Group | undefined =>
  isGroup(name) ? groups[name] : undefined;

/** The sentence for a name left out on purpose. */
export const movedTo = (name: string): string | undefined =>
  isMoved(name) ? moved[name] : undefined;

/** The group that holds a longhand, if one does. */
export const groupOf = (name: string): Group | undefined =>
  Object.values<Group>(groups).find((spec) => spec.longhands.some((own) => own === name));
