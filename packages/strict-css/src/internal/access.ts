// What a reader is owed: a program known to fail a success criterion of WCAG 2.2 at level A or
// AA, or 2.3.3 (Animation from Interactions) at AAA. Each check reads one field of a look as the
// types read it (`Unowed` in Look.ts), so that a value that is not literal is refused when the
// style module runs, and a literal one is a type error first.

import type { Branch, Entry, Field, Placed } from "./branches.ts";
import type { Keyframes } from "./store.ts";

import * as Predicate from "effect/Predicate";

import { expansionOf, isColor, isTinted } from "./branches.ts";
import { says, whereOf } from "./cond.ts";
import { InvalidValue, shown } from "./errors.ts";
import { shownToken } from "./group-id.ts";
import { madeKeyframes, madeVariable } from "./registry.ts";
import { isStill, pointerBounded, pointerKinds, pointerSafe, tinting } from "./table.ts";
import {
  framesOf,
  isComposed,
  isSystemText,
  isUnspoken,
  isUnzoomed,
  kindOf,
  Ref,
  zoomOfText,
  type Single,
  type Tree,
} from "./value.ts";

const reduced = "@reduced-motion";

const both = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  says(a, b) && says(b, a);

const text = (lits: ReadonlyArray<string>): string =>
  lits.length === 0 ? '"rest"' : JSON.stringify(lits.join("&"));

// Whether a branch is answered for a reader who asks the page to move less: it excludes
// `@reduced-motion`, or a branch of exactly its literals and `@reduced-motion` holds a value
// that moves nothing.
const calmed = (
  branches: ReadonlyArray<Branch>,
  branch: Branch,
  calm: (value: Tree) => boolean,
): boolean =>
  branch.lits.includes(`!${reduced}`) ||
  branches.some(
    (other) =>
      both(other.lits, [...branch.lits, reduced]) &&
      !both(other.lits, branch.lits) &&
      calm(other.value),
  );

// The longhands the keyframes of a value move: what they animate outside the still set. Keyframes
// the realm does not hold are not known here, and count as moving: the check does not pass what
// it cannot read.
const moving = (value: Tree): ReadonlyArray<string> =>
  value.flatMap((piece) => {
    if (Predicate.isString(piece) || !Ref.$is("Frames")(piece)) return [];

    const made = madeKeyframes(piece.id);

    return made === undefined
      ? ["what keyframes the build does not hold animate"]
      : made.animates.filter((name) => !isStill(name));
  });

/**
 * Refuses keyframes that move with no answer under reduced motion, in `branches` of a field of
 * `animationName`, or of a declaration that takes no branches.
 */
export const motion = (
  where: string,
  branches: ReadonlyArray<Branch>,
  takes = 'No engine stops them under prefers-reduced-motion: make them with Motion.keyframes(frames, { reduced }) and give what plays there, still keyframes or "none".',
): void => {
  for (const branch of branches) {
    const moved = moving(branch.value);

    if (moved.length === 0 || calmed(branches, branch, (value) => moving(value).length === 0)) {
      continue;
    }

    throw new InvalidValue({
      where,
      value: `keyframes that move ${[...new Set(moved)].sort().join(", ")} in the branch ${text(branch.lits)}`,
      takes,
    });
  }
};

// The keyframes a value names, as the store holds them: `undefined` for keyframes it does not
// hold, which count as setting every key.
const framesIn = (value: Tree): ReadonlyArray<Keyframes | undefined> =>
  value.flatMap((piece) =>
    Predicate.isString(piece) || !Ref.$is("Frames")(piece) ? [] : [madeKeyframes(piece.id)],
  );

/**
 * Refuses keyframes that set a color under the system's color scheme or under forced colors, as a
 * branch of a color is refused there, in `branches` of a field of `animationName`.
 */
export const framesSchemed = (where: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    const dark = branch.lits.some((literal) => literal === "@dark" || literal === "!@dark");
    const forcedHere = branch.lits.includes("@forced-colors");

    if (!dark && !forcedHere) continue;

    if (!framesIn(branch.value).some((frames) => frames?.colored ?? true)) continue;

    throw new InvalidValue({
      where,
      value: `keyframes of a color in the branch ${text(branch.lits)}`,
      takes: dark
        ? "Cond.dark follows the system's setting alone, and a region of the page can set another colorScheme. Animate Css.lightDark(light, dark) in keyframes keyed by no scheme, which follows colorScheme."
        : 'Under forced colors they draw their colors over the user\'s: write "none" there, or keyframes of no color.',
    });
  }
};

/**
 * Whether a token's default answers forced colors: its branch under them, written by itself, is
 * a system color, `currentColor` or such a token, or the whole default is one.
 */
export const answersForced = (id: string, seen: ReadonlySet<string> = new Set()): boolean => {
  const steps = madeVariable(id)?.steps ?? [];
  const [rest] = steps;

  // A token's step is kept as the rule it is written under, `@media (forced-colors:active)`.
  const forcedAt = JSON.stringify(
    whereOf(["@forced-colors"]).at.map((rule) => rule.filter(Predicate.isString).join("")),
  );

  // And `not (forced-colors:active)`: a default whose every branch but `rest` is under it is
  // its `rest` under forced colors.
  const unforcedAt = JSON.stringify(
    whereOf(["!@forced-colors"]).at.map((rule) => rule.filter(Predicate.isString).join("")),
  );

  const branch = steps.find((step) => JSON.stringify(step.at) === forcedAt);

  if (seen.has(id)) return false;

  if (branch !== undefined) return isForced(branch.value, new Set([...seen, id]));

  return rest !== undefined &&
    steps.slice(1).every((step) => JSON.stringify(step.at) === unforcedAt)
    ? isForced(rest.value, new Set([...seen, id]))
    : false;
};

/** Whether a value is the user's own under forced colors. */
export const isForced = (value: Tree, seen: ReadonlySet<string> = new Set()): boolean => {
  const [only] = value;

  if (value.length !== 1 || only === undefined) return false;

  if (Predicate.isString(only)) return only === "currentColor" || isSystemText(only);

  return Ref.$is("Var")(only) && answersForced(only.id, seen);
};

// The keywords every key takes.
const wideWords: ReadonlyArray<string> = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "revert-rule",
];

const textKeys: ReadonlyArray<string> = [
  "color",
  "WebkitTextFillColor",
  "textDecorationColor",
  "textEmphasisColor",
  "caretColor",
];

const forcedTaken =
  "A color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser.";

/**
 * Refuses a value under `Cond.forcedColors`, alone, negated or with another condition, of a key
 * whose value carries a color (`tinting`), or of a token: the answer to forced colors is
 * `Forced.as` in the value. A key of text takes `currentColor` there alone, where its author
 * writes it: text by name is a surface's `Forced.pair`, which the constructor writes.
 */
export const forcedHeld = (
  where: string,
  name: string,
  value: Single,
  at: Placed,
  constructed: boolean,
): void => {
  if (name === "" ? !(isColor(value) || isTinted(value)) : !tinting.includes(name)) return;

  const forcedHere = at.lits.includes("@forced-colors");

  if (!forcedHere && !at.lits.includes("!@forced-colors")) return;

  const marked = isComposed(value) ? value.forced : undefined;

  if (marked === undefined || !forcedHere) {
    throw new InvalidValue({
      where,
      value: `${isComposed(value) ? value.tree.filter(Predicate.isString).join("") || "a composed value" : shown(value)} in the branch ${text(at.lits)}`,
      takes: forcedTaken,
    });
  }

  if (!constructed && textKeys.includes(name) && marked !== "currentColor") {
    throw new InvalidValue({
      where,
      value: `Forced.as(…, ${JSON.stringify(marked)})`,
      takes:
        "Text under forced colors is a surface's Forced.pair: on a key of text, Forced.as takes currentColor alone.",
    });
  }
};

/**
 * Refuses a theme that takes a token's answer to forced colors away: the token's default is
 * `Forced.as` and the theme's value is not. An element under the theme with
 * `forced-color-adjust: none` would draw the value.
 */
export const answered = (where: string, id: string, field: Field): void => {
  if (!answersForced(id)) return;

  if (
    field.branches.some((branch) => branch.lits.length === 1 && branch.lits[0] === "@forced-colors")
  ) {
    return;
  }

  throw new InvalidValue({
    where,
    value: "a value with no answer to forced colors",
    takes: `${shownToken(id)} answers forced colors in its default, Forced.as: every theme of it does. Write Forced.as(value, name).`,
  });
};

/**
 * Refuses keyframes that move with no answer under reduced motion in a value of `animationName`,
 * and a branch of it by reduced motion its author wrote: the answer is the value's,
 * `Motion.keyframes(frames, { reduced })`. A list of keyframes is one value, which carries no
 * answer.
 */
export const motionHeld = (where: string, value: Single, at: Placed): void => {
  // A list of animations each with its answer: `Motion.animations` wrote the branch, of each
  // keyframes' answer (`Motion.keyframes`).
  if (at.by === "Motion.animations") return;

  if (at.own.some((literal) => literal === reduced || literal === `!${reduced}`)) {
    throw new InvalidValue({
      where,
      value: `the branch ${text(at.own)}`,
      takes:
        "animationName is not branched by Cond.reducedMotion: the answer is the value's, Motion.keyframes(frames, { reduced }).",
    });
  }

  const frames = framesOf(value);
  const listed = isComposed(value) && kindOf(value) === "list" ? (value.items ?? []) : [];

  const moved = [
    ...(frames === undefined || at.by === "Motion.keyframes"
      ? []
      : moving([Ref.Frames({ id: frames })])),
    ...listed.flatMap((item) => {
      const id = framesOf(item);

      return id === undefined ? [] : moving([Ref.Frames({ id })]);
    }),
  ];

  if (moved.length === 0) return;

  throw new InvalidValue({
    where,
    value: `keyframes that move ${[...new Set(moved)].sort().join(", ")}`,
    takes:
      'No engine stops them under prefers-reduced-motion: make them with Motion.keyframes(frames, { reduced }) and give what plays there, still keyframes or "none". A list of keyframes carries no answer: give each its own element, or still keyframes.',
  });
};

// Whether a literal is a branch of the pointer: over the element, over a mark around it, or not.
const byPointer = (literal: string): boolean => literal.includes(":hover");

// Whether every value of a field is the text of one that hides nothing, by `pointerBounded`.
const bounded = (name: string, branches: ReadonlyArray<Branch>): boolean => {
  const test = pointerBounded.get(name);

  // A token's paint is read as drawn, as the types read it (a stated limit): the paint around it,
  // a mix toward transparent or an alpha after a slash, is read.
  const tokened = name === "fill" || name === "stroke";

  return (
    test !== undefined &&
    branches.every(
      (branch) =>
        (tokened || branch.value.every(Predicate.isString)) &&
        test(branch.value.filter(Predicate.isString).join("")),
    )
  );
};

/** The sentence for a key a look branches by the pointer, which the types say too. */
export const pointerTakes =
  "A key that can hide what the element draws is not branched by the pointer: hiding by the pointer is written by Reveal.onHover(look, { focus, touch }), which shows the element under focus and where the device cannot hover too. Under the pointer a look changes colors, an icon's opaque paint, border colors and styles, a border's width of 8px or 0.5rem at most, corners, shadows, glyphs, letter spacing of 0.1em or 2px at most, decoration, the cursor, the stacking order, a turn in the plane, a scale of 0.5 to 2 and a move of 8px or 0.5rem at most.";

/**
 * Refuses a field branched by the pointer of a key that can hide what the element draws, whatever
 * its values: the open space of what hides an element (a clip, a transform, a size, a text
 * indent, generated content) is not read. Hiding by the pointer is written by `Reveal.onHover`,
 * whose keys a constructor writes (`written`), and which shows the element under focus and where
 * the device cannot hover too (WCAG 2.2 1.4.13, 2.1.1).
 */
export const revealHeld = (
  where: string,
  name: string,
  branches: ReadonlyArray<Branch>,
  written: boolean,
): void => {
  if (written || pointerSafe.some((key) => key === name)) return;

  const pointed = branches.find((branch) => branch.lits.some(byPointer));

  if (pointed === undefined || bounded(name, branches)) return;

  throw new InvalidValue({
    where,
    value: `the key ${JSON.stringify(name)}, branched by the pointer in the branch ${text(pointed.lits)}`,
    takes: pointerTakes,
  });
};

/** Whether a token's default is 0s under reduced motion: `Motion.calmed` in it. */
export const calmVariable = (id: string): boolean => {
  const at = JSON.stringify(
    whereOf([reduced]).at.map((rule) => rule.filter(Predicate.isString).join("")),
  );

  return (madeVariable(id)?.steps ?? []).some(
    (step) =>
      JSON.stringify(step.at) === at && step.value.filter(Predicate.isString).join("") === "0s",
  );
};

/**
 * Refuses a theme of a token whose default is calm (`Motion.calmed`) to a duration that is not:
 * a transition that reads the token would move under reduced motion where the theme applies.
 */
export const calmThemed = (where: string, id: string, written: Entry): void => {
  if (!calmVariable(id)) return;

  if (written === "0s" || written === "0ms" || expansionOf(written)?.by === "Motion.calmed") return;

  throw new InvalidValue({
    where,
    value: shown(written),
    takes: `${shownToken(id)} is 0s under reduced motion in its default, Motion.calmed: a theme of it is "0s" or Motion.calmed(t), so a transition that reads it stops there too.`,
  });
};

/**
 * Refuses a theme or a default of a token branched by the pointer, unless the token is a color
 * or a shadow: a key that reads a token of another kind can hide the element by it.
 */
export const pointerThemed = (where: string, kind: string, field: Field): void => {
  if (pointerKinds.includes(kind)) return;

  const pointed = field.branches.find((branch) => branch.lits.some(byPointer));

  if (pointed === undefined) return;

  throw new InvalidValue({
    where,
    value: `a value of the kind ${kind}, branched by the pointer in the branch ${text(pointed.lits)}`,
    takes:
      "A token branched by the pointer is a color or a shadow: a key that reads a token of another kind can hide the element by it. Hiding by the pointer is written by Reveal.onHover(look, { focus, touch }).",
  });
};

// The words `content` takes that need no alternative: none, and a wide keyword.
const contentWords: ReadonlyArray<string> = ["none", "normal", ...wideWords];

/**
 * Refuses a value of `content` outside `::marker` that a screen reader reads with nothing said in
 * its place: text that says something, and an image, a resource, the text of an attribute, a
 * counter or a quotation mark written on the key, which `Css.content` takes with its alt.
 */
export const contentHeld = (where: string, value: Single): void => {
  if (Predicate.isString(value) && contentWords.includes(value)) return;

  if (isComposed(value) && kindOf(value) === "content") return;

  const [only] = isComposed(value) ? value.tree : [];

  if (
    isComposed(value) &&
    kindOf(value) === "string" &&
    value.tree.length === 1 &&
    Predicate.isString(only) &&
    only.startsWith('"')
  ) {
    if (isUnspoken(only)) return;

    throw new InvalidValue({
      where,
      value: only,
      takes:
        'Generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none.',
    });
  }

  throw new InvalidValue({
    where,
    value: isComposed(value) ? `a value of the kind ${kindOf(value)}` : JSON.stringify(value),
    takes:
      "An image, a resource, the text of an attribute, a counter and a quotation mark are written through Css.content(parts), with { alt } for what a screen reader reads in place of an image, a resource or an attribute's text.",
  });
};

// Whether a text size may not double when the page is zoomed, as `Unzoomed` of Look.ts reads it:
// a length of the viewport or a container, or a term against zoom, written as text or as the
// terms of a calculation, or one of the values `Css.when` chooses among that is one. `Css.fluid`
// bounds such a term, and is scaled alone (S10).
export const unzoomed = (value: Single): boolean => {
  if (Predicate.isString(value)) return zoomOfText(value) === "fixed";

  if (!isComposed(value)) return false;

  return isUnzoomed(value.zoom ?? []) || (value.choices ?? []).some((choice) => unzoomed(choice));
};

/**
 * Refuses a text size zoom cannot double (WCAG 2.2 1.4.4), and a factor of `zoom` or `scale` of a
 * length of the viewport or a container, or of a value the page gives: the text it scales does not
 * double either (round c2 N34, N35: a zoom of `progress(100vw, 0px, 1280px)` drew 20 device px at
 * 100% and at 500% in three engines).
 */
export const zoomHeld = (where: string, value: Single, name = "fontSize"): void => {
  if (!unzoomed(value)) return;

  throw new InvalidValue({
    where,
    value: Predicate.isString(value)
      ? value
      : "a calculation with a length of the viewport or a container, a term against zoom, or a value the page gives,",
    takes:
      name === "fontSize"
        ? "It may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4): a length of the viewport or a container in a text size is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min. A value the page gives, attr(), is none."
        : "The text it scales may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4): a factor of zoom or scale is a number.",
  });
};

/**
 * Refuses a field of a look that fails a reader, as the types refuse it: keyframes of a color by
 * the system's scheme, and an element hidden by the pointer. Generated content and a text size
 * are asked of each value as it is written (`contentHeld`, `zoomHeld`), and a value under forced
 * colors or of `animationName` where it stands (`forcedHeld`, `motionHeld`).
 */
export const owed = (where: string, name: string, field: Field, written: boolean): void => {
  const { branches } = field;

  if (name === "animationName") framesSchemed(where, branches);

  revealHeld(where, name, branches, written);
};
