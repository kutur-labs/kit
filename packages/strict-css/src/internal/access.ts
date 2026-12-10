// What a reader is owed: a program known to fail a success criterion of WCAG 2.2 at level A or
// AA, or 2.3.3 (Animation from Interactions) at AAA. Each check reads one field of a look as the
// types read it (`Unowed` in Look.ts), so that a value that is not literal is refused when the
// style module runs, and a literal one is a type error first.

import type { Branch, Field } from "./branches.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { says, whereOf } from "./cond.ts";
import { InvalidValue } from "./errors.ts";
import { madeVariable, store } from "./registry.ts";
import { isStill } from "./table.ts";
import { isSystemText, Ref } from "./value.ts";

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

// The longhands the keyframes of a value move: what they animate outside the still set.
const moving = (value: Tree): ReadonlyArray<string> =>
  value.flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece)
      ? (store().keyframes.get(piece.id)?.animates ?? []).filter((name) => !isStill(name))
      : [],
  );

const motion = (where: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    const moved = moving(branch.value);

    if (moved.length === 0 || calmed(branches, branch, (value) => moving(value).length === 0)) {
      continue;
    }

    throw new InvalidValue({
      where,
      value: `keyframes that move ${[...new Set(moved)].sort().join(", ")} in the branch ${text(branch.lits)}`,
      takes:
        'Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
    });
  }
};

const one = (value: Tree): string | undefined => {
  const [only] = value;

  return value.length === 1 && Predicate.isString(only) ? only : undefined;
};

const smooth = (where: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    if (one(branch.value) !== "smooth") continue;

    if (calmed(branches, branch, (value) => one(value) === "auto")) continue;

    throw new InvalidValue({
      where,
      value: `"smooth" in the branch ${text(branch.lits)}`,
      takes:
        'It is "smooth" under prefers-reduced-motion too: no engine scrolls at once there. Key it with Cond.not(Cond.reducedMotion), or give [Cond.reducedMotion]: "auto".',
    });
  }
};

/** The keys of a color that forced colors replace, and that a branch under them answers. */
const forcedKeys: ReadonlyArray<string> = [
  "color",
  "backgroundColor",
  "borderColor",
  "borderBlockColor",
  "borderInlineColor",
  "borderBlockStartColor",
  "borderBlockEndColor",
  "borderInlineStartColor",
  "borderInlineEndColor",
  "outlineColor",
  "caretColor",
  "accentColor",
  "columnRuleColor",
  "textDecorationColor",
  "fill",
  "stroke",
];

/**
 * Whether a token's default answers forced colors: its branch under them, written by itself, is
 * a system color, `currentColor` or such a token, or the whole default is such a token.
 */
export const answersForced = (id: string, seen: ReadonlySet<string> = new Set()): boolean => {
  const steps = madeVariable(id)?.steps ?? [];
  const [rest] = steps;

  // A token's step is kept as the rule it is written under, `@media (forced-colors:active)`.
  const forcedAt = JSON.stringify(
    whereOf(["@forced-colors"]).at.map((rule) => rule.filter(Predicate.isString).join("")),
  );

  const branch = steps.find((step) => JSON.stringify(step.at) === forcedAt);

  if (seen.has(id)) return false;

  if (branch !== undefined) return isForced(branch.value, new Set([...seen, id]));

  return steps.length === 1 && rest !== undefined && isToken(rest.value)
    ? isForced(rest.value, new Set([...seen, id]))
    : false;
};

const isToken = (value: Tree): boolean => {
  const [only] = value;

  return (
    value.length === 1 && only !== undefined && !Predicate.isString(only) && Ref.$is("Var")(only)
  );
};

/** Whether a value is the user's own under forced colors. */
export const isForced = (value: Tree, seen: ReadonlySet<string> = new Set()): boolean => {
  const [only] = value;

  if (value.length !== 1 || only === undefined) return false;

  if (Predicate.isString(only)) return only === "currentColor" || isSystemText(only);

  return Ref.$is("Var")(only) && answersForced(only.id, seen);
};

const forced = (where: string, name: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    if (!branch.lits.includes("@forced-colors")) continue;

    if (isForced(branch.value)) continue;

    if (name === "backgroundColor" && one(branch.value) === "transparent") continue;

    const [only] = branch.value;

    throw new InvalidValue({
      where,
      value: `${
        branch.value.length === 1 && only !== undefined && !Predicate.isString(only)
          ? Ref.$is("Var")(only)
            ? only.id
            : "a composed color"
          : (one(branch.value) ?? "a composed color")
      } in the branch ${text(branch.lits)}`,
      takes:
        'It is no system color. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user\'s colors. Write Css.system("…"), currentColor, or a token that answers forced colors.',
    });
  }
};

/**
 * Refuses a theme that takes a token's answer to forced colors away: the token's default answers
 * them, and the theme's value is not the user's own there, nor has a branch under forced colors
 * that is. An element under the theme with `forced-color-adjust: none` would draw the value.
 */
export const answered = (where: string, id: string, field: Field): void => {
  if (!answersForced(id)) return;

  const { branches } = field;
  const [rest] = branches;

  if (branches.length === 1 && rest !== undefined && isForced(rest.value)) return;

  const branch = branches.find(
    (each) => each.lits.length === 1 && each.lits[0] === "@forced-colors",
  );

  if (branch !== undefined && isForced(branch.value)) return;

  throw new InvalidValue({
    where,
    value: "a value with no answer to forced colors",
    takes: `${id} answers forced colors in its default: an element under this theme with forced-color-adjust: none draws the theme's value in place of the user's colors. Give it a branch [Cond.forcedColors] with a system color, or a token that answers forced colors.`,
  });
};

const showing: ReadonlyArray<string> = [
  "opacity",
  "visibility",
  "display",
  "maxBlockSize",
  "blockSize",
];

const hiding: ReadonlyArray<string> = ["0", "0px", "hidden", "collapse", "none"];

const hides = (value: Tree): boolean => hiding.includes(one(value) ?? "");

// What a literal shows the element under the pointer of: `""` for the element itself, and the
// opening of the literal of a mark (`~within(row`), or `undefined`.
const hoverOf = (literal: string): string | undefined => {
  if (literal === ":hover") return "";

  return /^(~[a-z]+\(.*):hover\)$/.exec(literal)?.[1];
};

const focusOf = (subject: string): ReadonlyArray<string> =>
  subject === ""
    ? [":focus-visible", ":focus-within", ":has(:focus-visible)"]
    : [`${subject}:focus-visible)`, `${subject}:focus-within)`];

const revealed = (where: string, name: string, branches: ReadonlyArray<Branch>): void => {
  if (!branches.some((branch) => branch.lits.length === 0 && hides(branch.value))) return;

  const shown = branches.filter((branch) => !hides(branch.value));

  const hovered = new Set(
    shown.flatMap((branch) => branch.lits.flatMap((literal) => hoverOf(literal) ?? [])),
  );

  if (hovered.size === 0) return;

  const under = new Set(shown.flatMap((branch) => branch.lits));

  const focused = [...hovered].every((subject) =>
    focusOf(subject).some((literal) => under.has(literal)),
  );

  if (focused && under.has("!@hover")) return;

  throw new InvalidValue({
    where,
    value: `the key ${JSON.stringify(name)} shown under :hover alone`,
    takes:
      "A keyboard never shows it, and a device that cannot hover never does. Give it the same value under a focus condition of the same element ([Cond.focusWithin]) and under [Cond.not(Cond.hoverable)].",
  });
};

// A length of the viewport or a container alone, which zoom leaves as it is.
const unzoomed = /^-?(?:\d+\.?\d*|\.\d+)(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/;

// Text of `content` that a screen reader reads, with nothing said in its place.
const spoken = (where: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    const said = one(branch.value);

    if (said !== undefined && said.startsWith('"') && said !== '""') {
      throw new InvalidValue({
        where,
        value: said,
        takes:
          'Generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none.',
      });
    }
  }
};

// A text size zoom cannot double.
const zoomed = (where: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    const said = one(branch.value);

    if (said !== undefined && unzoomed.test(said)) {
      throw new InvalidValue({
        where,
        value: said,
        takes:
          'It keeps its size when the page is zoomed: add a rem or em term so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw").',
      });
    }
  }
};

/**
 * Refuses a field of a look that fails a reader, as the types refuse it: generated text with no
 * alternative, motion with no answer under reduced motion, a color under forced colors that is
 * not the user's own, and an element shown under the pointer alone. `pseudo` is the
 * pseudo-element the key is under, or `""`.
 */
export const owed = (where: string, name: string, pseudo: string, field: Field): void => {
  const { branches } = field;

  if (name === "content" && pseudo !== "::marker") spoken(where, branches);

  if (name === "fontSize") zoomed(where, branches);

  if (name === "animationName") motion(where, branches);

  if (name === "scrollBehavior") smooth(where, branches);

  if (forcedKeys.includes(name)) forced(where, name, branches);

  if (showing.includes(name)) revealed(where, name, branches);
};
