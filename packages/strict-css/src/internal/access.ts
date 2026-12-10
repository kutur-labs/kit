// What a reader is owed: a program known to fail a success criterion of WCAG 2.2 at level A or
// AA, or 2.3.3 (Animation from Interactions) at AAA. Each check reads one field of a look as the
// types read it (`Unowed` in Look.ts), so that a value that is not literal is refused when the
// style module runs, and a literal one is a type error first.

import type { Branch, Field } from "./branches.ts";
import type { Keyframes } from "./store.ts";

import * as Predicate from "effect/Predicate";

import { says, whereOf } from "./cond.ts";
import { InvalidValue } from "./errors.ts";
import { madeKeyframes, madeVariable } from "./registry.ts";
import { forcedKeys, isStill } from "./table.ts";
import {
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
  takes = 'Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch of its conditions and [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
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

// A value the user's colors draw, as `OwnColors` of Look.ts reads it: a system color,
// `currentColor`, such a token, the browser's own `auto`, and a sequence of them
// (`scrollbarColor`). `transparent` draws nothing, which a background alone may. A wide keyword
// is none: under forced-color-adjust none Chromium draws the parent's author colors through it.
const ownColors = (name: string, value: Tree): boolean =>
  isForced(value) ||
  one(value) === "auto" ||
  (name === "backgroundColor" && one(value) === "transparent") ||
  (name === "scrollbarColor" &&
    value.length === 3 &&
    value[1] === " " &&
    isForced(value.slice(0, 1)) &&
    isForced(value.slice(2)));

/**
 * Refuses a branch under forced colors of a color key, a token's default or a theme's value that
 * is not the user's own. `name` is the key, or `""` for a token.
 */
export const forced = (where: string, name: string, branches: ReadonlyArray<Branch>): void => {
  for (const branch of branches) {
    if (!branch.lits.includes("@forced-colors")) continue;

    if (ownColors(name, branch.value)) continue;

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
        "It is no system color of the user's palette. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user's colors. Write Css.system(\"…\"), currentColor, or a token that answers forced colors.",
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

// The keys that show or hide an element, and the values that hide it. An opacity below 0.1 is
// one no reader sees; a size of 0, in any unit, draws nothing.
const zero = (text: string): boolean => text === "0" || /^0[A-Za-z%]+$/.test(text);

// A number below 0.1 written as text: an alpha or an opacity no reader sees.
const faint = (text: string): boolean =>
  /^(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?$/.test(text) && Number(text) < 0.1;

// A color no reader sees: `transparent`, and a hex whose alpha is below 0.1, `#rgba` with an alpha
// digit of 0 or 1 and `#rrggbbaa` with an alpha of 00 to 19, as `FaintHex` of Look.ts reads it.
const faintColor = (text: string): boolean =>
  text === "transparent" || /^#[\da-f]{3}[01]$|^#[\da-f]{6}(?:0[\da-f]|1\d)$/i.test(text);

const hidesBy = new Map<string, (text: string) => boolean>([
  ["color", faintColor],
  ["WebkitTextFillColor", faintColor],
  ["opacity", (text) => (text.endsWith("%") ? Number(text.slice(0, -1)) < 10 : faint(text))],
  ["visibility", (text) => text === "hidden" || text === "collapse"],
  ["display", (text) => text === "none"],
  ["contentVisibility", (text) => text === "hidden"],
  // A factor of 0 across or down hides it, as `Css.factors(0, 1)`.
  ["scale", (text) => text.split(" ").some((factor) => factor === "0" || factor === "0%")],
  ["blockSize", zero],
  ["maxBlockSize", zero],
  ["inlineSize", zero],
  ["maxInlineSize", zero],
]);

// How far a piece of text opens brackets, less what it closes.
const depthOf = (piece: string | Ref): number =>
  Predicate.isString(piece) ? piece.split("(").length - piece.split(")").length : 0;

// A color of a constructor given an alpha below 0.1, as `Css.rgb(0, 0, 0, 0)` and
// `Css.alpha(color, 0.05)` write it: `/`, the alpha and the closing bracket of the outermost
// function, as `Css.Alpha` reads it.
const faintAlpha = (value: Tree): boolean => {
  const [slash, alpha, close] = value.slice(-3);

  return (
    slash === "/" &&
    close === ")" &&
    Predicate.isString(alpha) &&
    closedAt(value) === value.length - 1 &&
    faint(alpha)
  );
};

// Where the bracket the first piece opens is closed, or -1.
const closedAt = (value: Tree): number => {
  let depth = 0;

  for (const [index, piece] of value.entries()) {
    depth += depthOf(piece);

    if (depth <= 0) return index;
  }

  return -1;
};

// The values an `if()` of `Css.when` chooses among: after `:` of each branch, and after `else:`,
// at the depth of the `if()` itself. `undefined` for a value that is none.
const choicesOf = (value: Tree): ReadonlyArray<Tree> | undefined => {
  if (value[0] !== "if(" || value.at(-1) !== ")") return undefined;

  const choices: Array<Array<string | Ref>> = [];
  let current: Array<string | Ref> | undefined;
  let depth = 0;

  for (const piece of value.slice(1, -1)) {
    if (depth === 0 && (piece === ":" || piece === "else:")) {
      current = [];
      choices.push(current);
    } else if (depth === 0 && piece === ";") {
      current = undefined;
    } else {
      depth += depthOf(piece);
      current?.push(piece);
    }
  }

  return choices;
};

// A key that hides an element so that the pointer cannot reach it: it is shown under the pointer
// on a mark around it, and focused through one.
const unreached: ReadonlyArray<string> = ["display", "visibility"];

// What a literal shows the element under the pointer of: `""` for the element itself, and the
// opening of the literal of a mark (`~within(row`), or `undefined`.
const hoverOf = (literal: string): string | undefined => {
  if (literal === ":hover") return "";

  return /^(~[a-z]+\(.*):hover\)$/.exec(literal)?.[1];
};

const ownFocus: ReadonlyArray<string> = [
  ":focus",
  ":focus-visible",
  ":focus-within",
  ":has(:focus-visible)",
];

// The literals that show the element under a focus of the element itself, or of the mark. A
// reveal on a mark's hover is answered by the element's own focus too, but where `display` or
// `visibility` hides the element: hidden so, it takes no focus.
const focusOf = (name: string, subject: string): ReadonlyArray<string> =>
  subject === ""
    ? ownFocus
    : [
        `${subject}:focus)`,
        `${subject}:focus-visible)`,
        `${subject}:focus-within)`,
        ...(unreached.includes(name) ? [] : ownFocus),
      ];

// Whether a value of `name` hides the element, as `Look.Hides` reads it: as its text does,
// `Css.when` where a value it chooses among does, a color where its alpha does, and a token,
// alone or among other pieces, where a value of its default does, in any branch.
const hidesValue = (
  name: string,
  test: (text: string) => boolean,
  value: Tree,
  seen: ReadonlySet<string>,
): boolean => {
  const choices = choicesOf(value);

  if (choices !== undefined) {
    return choices.some((choice) => hidesValue(name, test, choice, seen));
  }

  if ((name === "color" || name === "WebkitTextFillColor") && faintAlpha(value)) return true;

  const at = value.findIndex((piece) => !Predicate.isString(piece));
  const token = value[at];

  if (token === undefined || Predicate.isString(token)) {
    return test(value.filter(Predicate.isString).join(""));
  }

  if (!Ref.$is("Var")(token) || seen.has(token.id)) return false;

  return (madeVariable(token.id)?.steps ?? []).some((step) =>
    hidesValue(
      name,
      test,
      [...value.slice(0, at), ...step.value, ...value.slice(at + 1)],
      new Set([...seen, token.id]),
    ),
  );
};

// What a reveal that is not answered is to be answered with: a device that cannot hover, a focus,
// or both.
const answerOf = (focus: boolean, unhover: boolean, subject: string): string => {
  const within = subject === "" ? "[Cond.focusWithin]" : "Cond.within(mark, Cond.focusWithin)";

  if (focus) return "[Cond.not(Cond.hoverable)]";

  return unhover ? `${within}, and in one of them and [Cond.not(Cond.hoverable)]` : within;
};

const revealed = (where: string, name: string, branches: ReadonlyArray<Branch>): void => {
  const test = hidesBy.get(name);

  if (test === undefined) return;

  const hides = (branch: Branch): boolean => hidesValue(name, test, branch.value, new Set());

  // A branch of exactly `lits` and `literal` that shows the element.
  const answers = (lits: ReadonlyArray<string>, literal: string): boolean =>
    branches.some((other) => !hides(other) && both(other.lits, [...lits, literal]));

  for (const hidden of branches.filter(hides)) {
    // The elements and marks a branch that says more than the hidden one shows it under the
    // pointer of.
    const subjects = new Set(
      branches
        .filter((other) => !hides(other) && says(other.lits, hidden.lits))
        .flatMap((other) =>
          other.lits
            .filter((literal) => !hidden.lits.includes(literal))
            .flatMap((literal) => hoverOf(literal) ?? []),
        ),
    );

    for (const subject of subjects) {
      const at = `the key ${JSON.stringify(name)}, hidden in the branch ${text(hidden.lits)}`;

      if (subject === "" && unreached.includes(name)) {
        throw new InvalidValue({
          where,
          value: `${at} and shown under its own :hover`,
          takes:
            "An element hidden so takes no pointer and no focus, so it is never shown. Show it under the pointer on a mark around it, Cond.within(mark, Cond.hover), and under Cond.within(mark, Cond.focusWithin).",
        });
      }

      const focus = focusOf(name, subject).some((literal) => answers(hidden.lits, literal));

      // A branch hidden where the device can hover needs no answer where it cannot.
      const unhover = !hidden.lits.includes("@hover") && !answers(hidden.lits, "!@hover");

      if (focus && !unhover) continue;

      throw new InvalidValue({
        where,
        value: `${at} and shown under :hover alone`,
        takes: `A keyboard and a device that cannot hover never give it: show it too in a branch of the hidden one's conditions and ${answerOf(focus, unhover, subject)}.`,
      });
    }
  }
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

// Whether a text size keeps its size when the page is zoomed, as `Unzoomed` of Look.ts reads it:
// a length of the viewport or a container alone, written as text or as the terms of a
// calculation, or one of the values `Css.when` chooses among that is one.
export const unzoomed = (value: Single): boolean => {
  if (Predicate.isString(value)) return zoomOfText(value) === "fixed";

  if (!isComposed(value)) return false;

  return isUnzoomed(value.zoom ?? []) || (value.choices ?? []).some((choice) => unzoomed(choice));
};

/** Refuses a text size zoom cannot double (WCAG 2.2 1.4.4). */
export const zoomHeld = (where: string, value: Single): void => {
  if (!unzoomed(value)) return;

  throw new InvalidValue({
    where,
    value: Predicate.isString(value)
      ? value
      : "a calculation that can be lengths of the viewport or a container alone",
    takes:
      'It keeps its size when the page is zoomed, or shrinks: add a rem or em term, and subtract none, so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw"). In min(), max(), clamp() and random(), add it to each term that can be chosen.',
  });
};

/**
 * Refuses a field of a look that fails a reader, as the types refuse it: motion with no answer
 * under reduced motion, a color under forced colors that is not the user's own, and an element
 * shown under the pointer alone. Generated text and a text size are asked of each value as it
 * is written (`contentHeld`, `zoomHeld`).
 */
export const owed = (where: string, name: string, field: Field): void => {
  const { branches } = field;

  if (name === "animationName") {
    // A value is held to its branch first, as the types hold it.
    framesSchemed(where, branches);
    motion(where, branches);
  }

  if (name === "scrollBehavior") smooth(where, branches);

  if (forcedKeys.includes(name)) forced(where, name, branches);

  revealed(where, name, branches);
};
