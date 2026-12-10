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
import type { Applied, Hints, Kinds, Props, Ranges } from "./properties.ts";

import { below } from "./baseline.ts";
import {
  alone,
  applied,
  engines,
  longhands,
  pseudoEngines,
  pseudoKeyEngines,
  renamed,
  unread,
} from "./properties.ts";

export { engines, longhands, pseudoEngines };

/**
 * What is said of a key under a pseudo-element that fewer engines apply there than the build
 * asks for, or `undefined`: a group by each of its longhands.
 */
export const fewApply = (pseudo: string, name: string): string | undefined => {
  const held = pseudoKeyEngines[familyOf(pseudo)];
  const names = isGroup(name) ? groups[name].longhands : [name];

  const enginesOf = (own: string): string | undefined =>
    Object.entries(held ?? {}).find(([, keys]) => keys.includes(own))?.[0];

  return names
    .map((own) => below(enginesOf(own)))
    .find((said) => said !== undefined)
    ?.replace(" reads it, ", ` applies it to ${pseudo}, `)
    .replace(" read it, ", ` apply it to ${pseudo}, `);
};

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
  /** The engines that read a list in the key, where fewer do than read the key. */
  readonly engines?: string | undefined;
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
  /** The physical keywords the key refuses, each with the flow-relative one to write. */
  readonly physical?: Readonly<Record<string, string>> | undefined;
  /** The engines that read the property, where not every one does: `Chromium and WebKit`. */
  readonly engines?: string | undefined;
  /** The keywords some engines read and some do not, each with the engines that do. */
  readonly some?: Readonly<Record<string, string>> | undefined;
  /** The kinds fewer engines read than read the key, each with the engines that do. */
  readonly kindsBy?: Readonly<Partial<Record<Kind, string>>> | undefined;
  /** The same of the sequences, by each one's place among `seqs`. */
  readonly seqsBy?: Readonly<Record<string, string>> | undefined;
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
  /** `true` for a key that reads a side of an anchor (`Css.anchor`): an inset. */
  readonly anchor?: true;
  /**
   * The engines that read the least number, where fewer read it than read the key: what the
   * build's `engines` holds `min` to.
   */
  readonly leastBy?: string;
  /** `true` for a key that reads a size of an anchor (`Css.anchorSize`). */
  readonly anchorSize?: true;
  /**
   * The names the key's grammar keeps for itself: `span` where a grid line is named, `and` where
   * a container is. An engine drops the declaration that has one as a name.
   */
  readonly reserved?: ReadonlyArray<string>;
  /**
   * `true` for a key that takes an OpenType tag as a string: 1 to 4 characters of printable
   * ASCII, with no quote or backslash. An engine drops `font-language-override: "TOOLONG"`.
   */
  readonly tag?: true;
}

/** The keywords every property takes. */
export const wide: ReadonlyArray<string> = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "revert-rule",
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
  overflow: g("ov", "overflowInline", "overflowInline", "overflowBlock"),
  overscrollBehavior: g(
    "ob",
    "overscrollBehaviorInline",
    "overscrollBehaviorInline",
    "overscrollBehaviorBlock",
  ),
  placeItems: g("pli", "justifyItems", "alignItems", "justifyItems"),
} as const satisfies Readonly<Record<string, Group>>;

export type GroupName = keyof typeof groups;

/** A key of a look: a longhand or a group. */
export type Key = PropName | GroupName;

// The sentences written by hand: a shorthand whose keys are worth a word more than their
// names, and the prefixed names of the keys a look has under their own.
const reworded = {
  // Deprecated, and no legacy name of clipPath: the owner's rule leaves out a property the
  // specification deprecates for another, as `page-break-after` for breakAfter.
  clip: "write clipPath: clip is deprecated, and clipPath with Css.inset or Css.rect cuts the same rectangle",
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
  outline:
    "an outline is written by Focus.ring, Focus.inside or Focus.within (a focus indicator), or Forced.edge (an edge under forced colors)",
  transition: "a transition is written by Motion.transitions",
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
 * The keys a look writes under `:visited`: the color of the text alone. A browser draws a few
 * color keys on a visited link and hides every other, and what a page reads back of them, so that
 * no page learns where its reader has been. A fill there is drawn only over a fill of the link's
 * own, and an outline's color is a focus ring's: the check reads the text's color, opaque.
 */
export const visitable = ["color"] as const satisfies ReadonlyArray<Key>;

/** A key `:visited` draws. */
export type Visitable = (typeof visitable)[number];

/** What is said of a branch of `:visited` under any other key. */
export const unvisitable =
  "A browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited.";

/**
 * Whether a branch holds on a visited link: of the element itself, or of a marked one the branch
 * names (`Cond.within(mark, Cond.visited)`). `!:visited` is every other element.
 */
export const visits = (lits: ReadonlyArray<string>): boolean =>
  lits.some((lit) => /(?<!!):visited/.test(lit));

/**
 * The pseudo-elements a look can draw, each with the letters that end its keys: a capital, and
 * small letters after it where one letter does not tell it from the others.
 */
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
  "::picker(select)": "Jp",
  "::view-transition": "Vr",
  "::scroll-marker": "Ym",
  "::scroll-marker-group": "Yg",
  "::scroll-button(block-start)": "Ybs",
  "::scroll-button(block-end)": "Ybe",
  "::scroll-button(inline-start)": "Yis",
  "::scroll-button(inline-end)": "Yie",
  "::column": "Zc",
  "::search-text": "Zs",
  "::interest-button": "Nb",
  "::field-content": "Nc",
  "::slider-thumb": "Ht",
  "::slider-track": "Hk",
  "::slider-fill": "Hf",
  "::scrollbar": "Ws",
  "::scrollbar-thumb": "Wt",
  "::scrollbar-track": "Wk",
  "::scrollbar-track-piece": "Wp",
  "::scrollbar-button": "Wb",
  "::scrollbar-corner": "Wc",
  "::resizer": "Wr",
} as const;

/**
 * The pseudo-elements whose own states are written as their argument: a cue's part read aloud
 * before or after the current one is `::cue(:past)`, and `::cue:past` is no selector. Chromium
 * and WebKit read the argument, where Firefox reads `::cue` alone.
 */
export const statesInArgument: ReadonlyArray<string> = ["::cue"];

/**
 * The pseudo-elements with an argument, by the name the engines' answers give them, each with
 * the letters that end its keys. A key of a look is one with its argument: `::highlight(hit)`.
 */
export const families = {
  "::highlight()": "Nh",
  "::part()": "Np",
  "::view-transition-group()": "Vg",
  "::view-transition-group-children()": "Vc",
  "::view-transition-image-pair()": "Vi",
  "::view-transition-old()": "Vo",
  "::view-transition-new()": "Vn",
} as const;

/** The names a pseudo-element is written under, by its key. */
export interface Written {
  readonly [pseudo: string]: ReadonlyArray<string>;
}

/**
 * The pseudo-elements the stylesheet writes under each engine's own name, where no engine reads
 * one name of them: a key of each is a rule for each name. A rule is never a list of them: an
 * engine drops a list of selectors with one pseudo-element it does not read, and Chromium and
 * WebKit read no `::-moz-` one.
 */
export const written: Written = {
  "::slider-thumb": ["::-webkit-slider-thumb", "::-moz-range-thumb"],
  "::slider-track": ["::-webkit-slider-runnable-track", "::-moz-range-track"],
  "::slider-fill": ["::-moz-range-progress"],
  "::scrollbar": ["::-webkit-scrollbar"],
  "::scrollbar-thumb": ["::-webkit-scrollbar-thumb"],
  "::scrollbar-track": ["::-webkit-scrollbar-track"],
  "::scrollbar-track-piece": ["::-webkit-scrollbar-track-piece"],
  "::scrollbar-button": ["::-webkit-scrollbar-button"],
  "::scrollbar-corner": ["::-webkit-scrollbar-corner"],
  "::resizer": ["::-webkit-resizer"],
};

/**
 * The names of pseudo-elements an engine reads that are no key, each with the key to write: an
 * engine's own name of one the stylesheet writes under each engine's, a physical direction, and
 * a name that is two keys at once.
 */
export const pseudoMoved = {
  "::-webkit-slider-thumb": "write ::slider-thumb: the stylesheet writes each engine's name of it",
  "::-moz-range-thumb": "write ::slider-thumb: the stylesheet writes each engine's name of it",
  "::-webkit-slider-runnable-track":
    "write ::slider-track: the stylesheet writes each engine's name of it",
  "::-moz-range-track": "write ::slider-track: the stylesheet writes each engine's name of it",
  "::-moz-range-progress": "write ::slider-fill: the stylesheet writes each engine's name of it",
  "::-webkit-scrollbar": "write ::scrollbar: the stylesheet writes the engines' name of it",
  "::-webkit-scrollbar-thumb":
    "write ::scrollbar-thumb: the stylesheet writes the engines' name of it",
  "::-webkit-scrollbar-track":
    "write ::scrollbar-track: the stylesheet writes the engines' name of it",
  "::-webkit-scrollbar-track-piece":
    "write ::scrollbar-track-piece: the stylesheet writes the engines' name of it",
  "::-webkit-scrollbar-button":
    "write ::scrollbar-button: the stylesheet writes the engines' name of it",
  "::-webkit-scrollbar-corner":
    "write ::scrollbar-corner: the stylesheet writes the engines' name of it",
  "::-webkit-resizer": "write ::resizer: the stylesheet writes the engines' name of it",
  "::-webkit-input-placeholder": "a legacy name: write ::placeholder",
  "::scroll-button(up)": "a physical side: write ::scroll-button(block-start)",
  "::scroll-button(down)": "a physical side: write ::scroll-button(block-end)",
  "::scroll-button(left)": "a physical side: write ::scroll-button(inline-start)",
  "::scroll-button(right)": "a physical side: write ::scroll-button(inline-end)",
  "::scroll-button(*)":
    "every button at once: write each of the four, so that no button has a key twice",
  "::view-transition-group(*)":
    "every transition at once: write a class of ViewTransition.makeClass, or a transition",
  "::view-transition-group-children(*)":
    "every transition at once: write a class of ViewTransition.makeClass, or a transition",
  "::view-transition-image-pair(*)":
    "every transition at once: write a class of ViewTransition.makeClass, or a transition",
  "::view-transition-old(*)":
    "every transition at once: write a class of ViewTransition.makeClass, or a transition",
  "::view-transition-new(*)":
    "every transition at once: write a class of ViewTransition.makeClass, or a transition",
} as const;

/** What is said of a fill's key a look writes: a Surface constructor writes it. */
export const surfaceWrites =
  "is written by a Surface: Surface.make for a region others lie on, Surface.own for a control's fill and label, Surface.decor for a fill that holds no text";

/** What is said of `colorScheme` a look writes. */
export const schemeWrites =
  "is written by Surface.page or Surface.make with scheme, so the build reads the region in the scheme it draws";

/** What is said of an outline's key a look writes: a Focus constructor writes it. */
export const focusWrites =
  "is written by Focus.ring, Focus.inside or Focus.within (a focus indicator), Forced.edge (an edge under forced colors) or Focus.waived (no indicator, with a reason)";

/** What is said of `forcedColorAdjust` a look writes. */
export const keepWrites =
  "is written by Forced.keep({ because }): the build then checks this row's own colors under forced colors, over any backdrop";

/** What is said of a transition's key a look writes. */
export const motionWrites =
  "is written by Motion.transitions, with Motion.fade for keys that move nothing and Motion.move for keys that move, with a duration of 0s under reduced motion, and a delay in their options: { delay }";

/**
 * The longhands a look does not write, each with what writes it: the accessibility check reads
 * them exactly only as a constructor writes them (the seventh reason of the README's rule for
 * what is CSS). The constructor writes them through the internals, past this table.
 */
export const constructed = {
  backgroundAttachment: surfaceWrites,
  backgroundBlendMode: surfaceWrites,
  backgroundClip: surfaceWrites,
  backgroundColor: surfaceWrites,
  backgroundImage: surfaceWrites,
  backgroundOrigin: surfaceWrites,
  backgroundPosition: surfaceWrites,
  backgroundRepeat: surfaceWrites,
  backgroundSize: surfaceWrites,
  colorScheme: schemeWrites,
  forcedColorAdjust: keepWrites,
  outlineColor: focusWrites,
  outlineOffset: focusWrites,
  outlineStyle: focusWrites,
  outlineWidth: focusWrites,
  transitionBehavior: motionWrites,
  transitionDelay: motionWrites,
  transitionDuration: motionWrites,
  transitionProperty: motionWrites,
  transitionTimingFunction: motionWrites,
} as const satisfies Partial<Readonly<Record<PropName, string>>>;

/** A longhand a constructor writes, and a look does not. */
export type Constructed = keyof typeof constructed;

/** What writes each longhand a constructor writes. */
export type ConstructedBy = typeof constructed;

/** The sentence for a longhand a constructor writes, or `undefined`. */
export const constructedBy = (name: string): string | undefined =>
  isConstructed(name) ? `"${name}" ${constructed[name]}` : undefined;

const isConstructed = (name: string): name is Constructed => Object.hasOwn(constructed, name);

/**
 * The keys a look may branch by the pointer (a literal of `:hover`, the element's or a mark's).
 * None of them hides what the element draws: a color is read in every cell by the contrast pass,
 * and a border's color and style, a corner, a shadow, a filter of shadows (all a look's `filter`
 * takes), a glyph's form and weight, a decoration (whose thickness a look holds to 0.15em) or the
 * cursor hides nothing. Any other key can hide the element at rest and show it under the pointer,
 * which only `Reveal.onHover` writes (owner's answer 5). `scale`, `translate`, `fill` and `stroke`
 * are taken too where every value is `pointerBounded`.
 */
export const pointerSafe = [
  "accentColor",
  "backgroundColor",
  "borderBlockEndColor",
  "borderBlockStartColor",
  "borderColor",
  "borderInlineEndColor",
  "borderInlineStartColor",
  "borderStyle",
  "borderBlockStartStyle",
  "borderBlockEndStyle",
  "borderInlineStartStyle",
  "borderInlineEndStyle",
  "borderRadius",
  "borderStartStartRadius",
  "borderStartEndRadius",
  "borderEndStartRadius",
  "borderEndEndRadius",
  "boxShadow",
  "caretColor",
  "color",
  "columnRuleColor",
  "cursor",
  "filter",
  "fontFeatureSettings",
  "fontStyle",
  "fontVariantAlternates",
  "fontVariantCaps",
  "fontVariantLigatures",
  "fontVariantNumeric",
  "fontVariationSettings",
  "fontWeight",
  "scrollbarColor",
  "textDecorationColor",
  "textDecorationLine",
  "textDecorationStyle",
  "textDecorationThickness",
  "textShadow",
  "textUnderlineOffset",
  // A stacking order raises the element over what is beside it, as a positioned box does: that
  // stacking is the page's (a stated limit).
  "zIndex",
] as const satisfies ReadonlyArray<Key>;

/** A key a look may branch by the pointer. */
export type PointerSafe = (typeof pointerSafe)[number];

// A factor from 0.5 to 2, written as one number: it shrinks no element out of sight. The sheet
// prints a number below 1 with no leading zero, `.95`.
const factor = (text: string): boolean => {
  const found = /^(\d*\.?\d+)(%?)$/.exec(text.trim());
  const size = Number(found?.[1]) / (found?.[2] === "%" ? 100 : 1);

  return found !== null && size >= 0.5 && size <= 2;
};

// A length of at most 8px or 0.5rem, or 0, on each of up to `most` axes: a lift or a nudge, which
// moves no element out of sight, and a border's width. An em is the element's text size, which no
// bound holds (round c3: 0.5em of 10rem text moved it 80px).
const within =
  (most: number) =>
  (text: string): boolean => {
    const axes = text.split(" ");

    return (
      axes.length <= most &&
      axes.every((axis) => {
        const found = /^-?(\d*\.?\d+)(px|rem)?$/.exec(axis);
        const size = Number(found?.[1]);

        if (found === null) return /^(?:thin|medium|thick)$/.test(axis);

        if (found[2] === undefined) return size === 0;

        return found[2] === "px" ? size <= 8 : size <= 0.5;
      })
    );
  };

const nudge = within(2);

/**
 * Whether the text of a paint shows it drawn: no `none`, no `transparent` (a mix toward it
 * among them), no hex of an alpha below 1 and no alpha below 1 written after a slash. A token is
 * read as drawn: its value is not in the text (a stated limit).
 */
export const opaquePaint = (text: string): boolean =>
  !/(?:^|[^-\w])(?:none|transparent)(?:$|[^-\w])/i.test(text) &&
  !/#(?:[\da-f]{3}(?![\da-f]{3})[\da-e]|[\da-f]{6}(?:[\da-e][\da-f]|f[\da-e]))(?![\da-f])/i.test(
    text,
  ) &&
  ![...text.matchAll(/\/\s*([\d.]+)(%?)/g)].some(
    ([, number = "", percent]) => Number(number) / (percent === "%" ? 100 : 1) < 1,
  );

// A turn in the plane: an angle, with no axis, which turns no element out of sight.
const planeTurn = (text: string): boolean =>
  /^(?:none|-?\d*\.?\d+(?:deg|turn|rad|grad)|0)$/.test(text.trim());

// A spacing of letters of at most 0.1em either way, or 2px: wider ones push glyphs over each
// other or apart from their word.
const spacing = (text: string): boolean => {
  const found = /^-?(\d*\.?\d+)(px|em)?$/.exec(text.trim());

  if (text.trim() === "normal") return true;

  if (found === null) return false;

  return found[2] === undefined
    ? Number(found[1]) === 0
    : Number(found[1]) <= (found[2] === "px" ? 2 : 0.1);
};

/**
 * The keys a look may branch by the pointer where every value is a literal that hides nothing,
 * each with its test of the value's text: a hover's grow, a lift or a nudge, and an icon's paint.
 */
export const pointerBounded: ReadonlyMap<string, (text: string) => boolean> = new Map([
  ["scale", factor],
  ["translate", nudge],
  ["fill", opaquePaint],
  ["stroke", opaquePaint],
  ["rotate", planeTurn],
  ["letterSpacing", spacing],
  ...[
    "borderWidth",
    "borderBlockStartWidth",
    "borderBlockEndWidth",
    "borderInlineStartWidth",
    "borderInlineEndWidth",
  ].map((key) => [key, within(4)] as const),
]);

/** The kinds of token a theme may branch by the pointer: a color, and a shadow. */
export const pointerKinds: ReadonlyArray<string> = ["color", "shadow", "textShadow"];

/** The names of `pseudoMoved`, with what to write for each. */
export type PseudoMoved = typeof pseudoMoved;

/** The pseudo-elements of the document's root: a look drawn on `<html>` draws them. */
export const rooted: ReadonlyArray<string> = [
  "::view-transition",
  "::view-transition-group()",
  "::view-transition-group-children()",
  "::view-transition-image-pair()",
  "::view-transition-old()",
  "::view-transition-new()",
];

type Fixed = keyof typeof pseudos;

type Family = keyof typeof families;

/** A pseudo-element with an argument, as a key of a look: `::highlight(${string})`. */
type Argued = {
  readonly [F in Family]: F extends `${infer H}()` ? `${H}(${string})` : never;
}[Family];

/** The name the engines' answers give a key of a look: `::highlight()` for `::highlight(hit)`. */
export type FamilyOf<E> = E extends Fixed
  ? E
  : E extends `${infer H}(${string})`
    ? `${H}()` extends Family
      ? `${H}()`
      : never
    : never;

/**
 * The longhands a pseudo-element takes. The engines decide: a key is taken where a declaration
 * of it changes the style an engine computes for the pseudo-element (scripts/engine-pseudo.ts),
 * and a browser drops the rest, so a look that set one would draw nothing with it.
 */
type Longhands<E> = LonghandsOf<FamilyOf<E>>;

type LonghandsOf<F> = F extends keyof Applied
  ? Applied[F] extends { readonly only: infer Only }
    ? Only & PropName
    : Applied[F] extends { readonly except: infer Except }
      ? Exclude<PropName, Except>
      : PropName
  : PropName;

/** The keys a pseudo-element takes: a group where it takes each longhand of the group. */
export type AppliesTo<E> =
  | Longhands<E>
  | { readonly [G in GroupName]: [Sets<G>] extends [Longhands<E>] ? G : never }[GroupName];

/** The name of the pseudo-elements of a key with an argument, or the key. */
export const familyOf = (name: string): string => {
  if (Object.hasOwn(pseudos, name)) return name;

  const head = /^(::[a-z-]+)\(.*\)$/s.exec(name)?.[1];

  return head !== undefined && Object.hasOwn(families, `${head}()`) ? `${head}()` : name;
};

const takes = (pseudo: string, name: string): boolean => {
  const held = applied[familyOf(pseudo)];

  if (held?.only !== undefined) return held.only.includes(name);

  return held?.except?.includes(name) !== true;
};

/** What is said of a key no engine applies to a pseudo-element, or `undefined` for one it takes. */
export const inapplicable = (pseudo: string, name: string): string | undefined => {
  const names = isGroup(name) ? groups[name].longhands : [name];

  return names.every((own) => takes(pseudo, own))
    ? undefined
    : `No browser applies it to ${pseudo}: ${engines} were asked what a declaration of it changes there.`;
};

/** The pseudo-elements a look draws, as a sentence lists them. */
export const pseudoList = [...Object.keys(pseudos), ...Object.keys(families)].join(", ");

/** A pseudo-element of a look: one of the table, or one with an argument. */
export type PseudoName = Fixed | Argued;

/** A pseudo-element with no argument: what a contract may leave a caller. */
export type FixedPseudo = Fixed;

const isFixed = (name: string): name is Fixed => Object.hasOwn(pseudos, name);

const isFamily = (name: string): name is Family => Object.hasOwn(families, name);

/**
 * The letters that end the keys of a pseudo-element, or `undefined` for a name that is none. A
 * pseudo-element with an argument is held to its argument by `internal/pseudo.ts`.
 */
export const pseudoLetter = (name: string): string | undefined => {
  if (isFixed(name)) return pseudos[name];

  const family = familyOf(name);

  return isFamily(family) ? families[family] : undefined;
};

/** The letters of a pseudo-element without an argument, or `undefined`: what a contract lists. */
export const fixedLetter = (name: string): string | undefined =>
  isFixed(name) ? pseudos[name] : undefined;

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

const isPseudoMoved = (name: string): name is keyof typeof pseudoMoved =>
  Object.hasOwn(pseudoMoved, name);

/** The sentence for a name left out on purpose, or for one no engine reads. */
export const movedTo = (name: string): string | undefined => {
  if (isMoved(name)) return moved[name];

  if (isPseudoMoved(name)) return pseudoMoved[name];

  if (name.startsWith("::")) return `it is no pseudo-element a look draws: ${pseudoList}`;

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

// --- What moves ---------------------------------------------------------------------------------

/**
 * The keys whose change moves nothing on the page: what is drawn, and whether, and in which
 * color. Every other key moves, so a key the table gains later counts as moving until it is
 * listed here. Keyframes and transitions of these keys are drawn under
 * `prefers-reduced-motion: reduce` as they are elsewhere: WCAG 2.2 2.3.3 asks to stop motion,
 * not fades.
 */
const stillOwn = [
  "opacity",
  "visibility",
  "display",
  "overlay",
  "contentVisibility",
  "interactivity",
  "fill",
  "stroke",
] as const;

/** The longhands whose value is a color. */
export const colorKeys: ReadonlyArray<string> = Object.entries(longhands).flatMap(
  ([name, spec]): ReadonlyArray<string> =>
    spec.kinds.some((kind) => kind === "color") ? [name] : [],
);

/** Whether a longhand moves nothing when it changes. */
export const isStill = (name: string): boolean =>
  stillOwn.some((own) => own === name) || colorKeys.includes(name);

// Each key by the name CSS spells it with: a longhand's or a group's, prefixed where only a
// prefixed name is read, as `Css.props` and a keyframe's declaration write it.
const keysByName = new Map(
  [...Object.keys(longhands), ...Object.keys(groups)].map(
    (name) => [alone[kebab(name)] ?? kebab(name), name] as const,
  ),
);

/** The key a name CSS spells is written for: `"background-color"` is `backgroundColor`. */
export const keyOfName = (name: string): string | undefined => keysByName.get(name);

/**
 * Whether a transition or keyframes of a name CSS spells move nothing: a longhand of the still
 * set, or a group whose longhands all are. Any other name moves, `all` and the physical names a
 * part writes inline among them.
 */
export const isStillName = (name: string): boolean => {
  const key = keysByName.get(name);

  if (key === undefined) return name === "overlay";

  return isStill(key) || (group(key)?.longhands.every(isStill) ?? false);
};

/** The longhands whose value is a color, in the types. */
export type ColorKey = {
  readonly [K in PropName]: "color" extends Kinds[K] ? K : never;
}[PropName];

/**
 * The keys of a color that forced colors replace, and that a branch under them answers: every key
 * whose value is a color, a group of them among it, and `scrollbarColor`, a sequence of two.
 */
export const forcedKeys: ReadonlyArray<string> = [
  ...colorKeys,
  ...Object.entries(groups).flatMap(([name, spec]): ReadonlyArray<string> =>
    colorKeys.includes(spec.like) ? [name] : [],
  ),
  "scrollbarColor",
];

// The kinds of value that carry a color: forced colors replace or drop each.
const tintKinds: ReadonlyArray<string> = ["color", "shadow", "textShadow", "image", "filter"];

/**
 * The keys whose value carries a color, which a branch under `Cond.forcedColors` does not set:
 * every key of a color, a shadow, an image or a gradient, a filter, a group of them and
 * `scrollbarColor`. `Forced.as` writes the answer to forced colors in the value. Generated from
 * the table, so a key it gains later is held too.
 */
export const tinting: ReadonlyArray<string> = [
  ...forcedKeys,
  ...Object.entries(longhands).flatMap(([name, spec]): ReadonlyArray<string> =>
    spec.kinds.some((kind) => tintKinds.includes(kind)) && !forcedKeys.includes(name) ? [name] : [],
  ),
  "animationName",
];

/** `forcedKeys` in the types. */
export type ForcedKey =
  | ColorKey
  | { readonly [G in GroupName]: Like[G] extends ColorKey ? G : never }[GroupName]
  | "scrollbarColor";

/**
 * The keys whose change moves nothing, in the types: `isStill`, and a group whose longhands are
 * colors, `borderColor`, as `isStillName` reads one.
 */
export type Still =
  | (typeof stillOwn)[number]
  | ColorKey
  | { readonly [G in GroupName]: Like[G] extends ColorKey ? G : never }[GroupName];
