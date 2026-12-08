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
import type { Hints, Kinds, Props, Ranges } from "./properties.ts";

import { engines, longhands, renamed, unread } from "./properties.ts";

export { engines, longhands };

export type { Hints, Kinds, Props, Ranges, Wide } from "./properties.ts";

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
  /** The keywords a specification gives the property that no engine reads. */
  readonly unread?: ReadonlyArray<string> | undefined;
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
  /** The axis of a key that reads a side of an anchor (`Css.anchor`): an inset's own. */
  readonly anchor?: "block" | "inline";
  /** `true` for a key that reads a size of an anchor (`Css.anchorSize`). */
  readonly anchorSize?: true;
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

/** A longhand of a specification that no engine reads. */
export type Unread = (typeof unread)[number];

/** What is said of a key no engine reads, and of a keyword none reads. */
export const unreadBy = `no browser reads it: ${engines} were asked`;

/** `unreadBy` as a type has it: the engines' versions are in the sentence of the run alone. */
export type UnreadBy =
  "no browser engine reads it: scripts/engines.json has what Chromium, Firefox and WebKit were asked";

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
  "columnRuleColor",
  "textEmphasisColor",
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
  "A browser draws color, backgroundColor, borderColor, outlineColor, columnRuleColor, caretColor, textDecorationColor, textEmphasisColor, fill and stroke on a visited link, and no other property.";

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

// The properties of text a first line takes, by CSS Pseudo-Elements 4: a name, or the start of
// several with `*` after it.
const firstLine = [
  ...(["font*", "color", "opacity", "background*", "lineHeight", "letterSpacing"] as const),
  ...(["wordSpacing", "textDecoration*", "textUnderline*", "textEmphasis*"] as const),
  ...(["textShadow", "textTransform", "verticalAlign", "WebkitText*", "fill", "stroke*"] as const),
];

// What a highlight takes: its colors, the lines under its text and the text's shadow.
const highlight = [
  ...(["color", "backgroundColor", "textDecoration*", "textUnderline*", "textEmphasis*"] as const),
  ...(["textShadow", "WebkitText*", "fill", "stroke*"] as const),
];

/**
 * The keys a pseudo-element takes, where CSS applies some properties to it and no other: a
 * browser drops the rest, so a look that set one would draw nothing with it. A name ending in
 * `*` is every key that starts so. A pseudo-element left out is a box, and takes every key.
 * From CSS Pseudo-Elements 4 (`::first-line` 2.1, `::first-letter` 2.2, the highlights 3.2,
 * `::placeholder` 4.3), CSS Lists 3 (`::marker` 3.1) and WebVTT (`::cue`).
 */
export const applies = {
  "::first-line": firstLine,
  "::placeholder": firstLine,
  "::first-letter": [
    ...firstLine,
    ...(["margin*", "padding*", "border*", "boxShadow", "float", "initialLetter"] as const),
  ],
  "::selection": highlight,
  "::target-text": highlight,
  "::spelling-error": highlight,
  "::grammar-error": highlight,
  "::marker": [
    ...(["font*", "color", "content", "direction", "unicodeBidi", "textCombineUpright"] as const),
    ...([
      "whiteSpaceCollapse",
      "textWrapMode",
      "textWrapStyle",
      "animation*",
      "transition*",
    ] as const),
  ],
  "::cue": [
    ...([
      "color",
      "opacity",
      "visibility",
      "textDecoration*",
      "textShadow",
      "background*",
    ] as const),
    ...(["outline*", "font*", "lineHeight", "whiteSpaceCollapse", "textWrapMode"] as const),
    ...(["textCombineUpright", "rubyPosition"] as const),
  ],
} as const satisfies Readonly<Partial<Record<PseudoName, ReadonlyArray<string>>>>;

type Started<P> = P extends `${infer Head}*` ? `${Head}${string}` : P;

/** The keys a pseudo-element takes: every key, for one that is a box. */
export type AppliesTo<E> = E extends keyof typeof applies
  ? Extract<Key, Started<(typeof applies)[E][number]>>
  : Key;

/** What is said of a key CSS does not apply to a pseudo-element, or `undefined` for one it does. */
export const inapplicable = (pseudo: string, name: string): string | undefined => {
  const taken: ReadonlyArray<string> | undefined = Object.hasOwn(applies, pseudo)
    ? // SAFETY: `pseudo` is a key of `applies`, as the line above asked.
      applies[pseudo as keyof typeof applies]
    : undefined;

  if (taken === undefined) return undefined;

  return taken.some((own) => (own.endsWith("*") ? name.startsWith(own.slice(0, -1)) : own === name))
    ? undefined
    : `CSS applies some properties to ${pseudo} and no other: ${taken.join(", ")}.`;
};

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

const unreadNames: ReadonlyArray<string> = unread;

/** The sentence for a name left out on purpose, or for one no engine reads. */
export const movedTo = (name: string): string | undefined => {
  if (isMoved(name)) return moved[name];

  return unreadNames.includes(name) ? unreadBy : undefined;
};

// The longhand a key's values are read as: a group's is the one it is like.
type Named<K> = [K] extends [GroupName] ? Like[K & GroupName] : K;

/**
 * The end of a type error on a key: the constructors of the composed values it takes, or `""`
 * for a key whose values are all written as text.
 */
export type HintOf<K> = [Named<K>] extends [keyof Hints] ? Hints[Named<K> & keyof Hints] : "";

/**
 * The keys whose lists a browser reads side by side, under the key that says how many there
 * are: the second duration is the second animation's. A look holds the lists of one set to one
 * count; one value beside lists is the value of each.
 */
export const parallel = {
  animationName: [
    "animationDuration",
    "animationDelay",
    "animationTimingFunction",
    "animationIterationCount",
    "animationDirection",
    "animationFillMode",
    "animationPlayState",
    "animationComposition",
    "animationTimeline",
  ],
  transitionProperty: [
    "transitionDuration",
    "transitionDelay",
    "transitionTimingFunction",
    "transitionBehavior",
  ],
  backgroundImage: [
    "backgroundSize",
    "backgroundPosition",
    "backgroundRepeat",
    "backgroundOrigin",
    "backgroundClip",
    "backgroundAttachment",
    "backgroundBlendMode",
  ],
  maskImage: [
    "maskSize",
    "maskPosition",
    "maskRepeat",
    "maskOrigin",
    "maskClip",
    "maskMode",
    "maskComposite",
  ],
} as const satisfies { readonly [Lead in PropName]?: ReadonlyArray<PropName> };

/** The keys of each set of lists read side by side, by the key that leads it. */
export type Parallel = {
  readonly [Lead in keyof typeof parallel]: (typeof parallel)[Lead][number];
};

const leads: ReadonlyMap<string, string> = new Map(
  Object.entries(parallel).flatMap(([lead, rest]) => [
    [lead, lead],
    ...rest.map((name): [string, string] => [name, lead]),
  ]),
);

/** The key that leads the set of lists a key is one of, or `undefined` for a key of none. */
export const leadOf = (name: string): string | undefined => leads.get(name);

/** The group that holds a longhand, if one does. */
export const groupOf = (name: string): Group | undefined =>
  Object.values<Group>(groups).find((spec) => spec.longhands.some((own) => own === name));
