// The build's checks of what a reader is owed, beside contrast: what one element draws across the
// looks a recipe's row puts together, with the tokens they read resolved as the check of contrast
// resolves them (`contrast.ts`). Each reads every exported look and every row of every recipe,
// in every cell of the conditions its fields read that `cond.ts` does not prove never holds, and
// under each theme of a token it reads and does not set.
//
// - A transition of a key that moves, under prefers-reduced-motion (WCAG 2.2 2.3.3): `Unstilled`.
// - A focus shown only in what forced colors drop (2.4.7): `FocusUnkept`.
// - Colors other than system colors where the element keeps its own colors under forced colors,
//   in its keys and in the keyframes it runs (1.4.3, 1.4.11): `ForcedUnanswered`.
// - An animation that flashes more than three times in one second (2.3.1): `Flashes`.
// - A text size that zoom up to 500% does not bring to twice its size (1.4.4): `Unzoomable`.
//
// Only the compiler imports this module (test/boundary.test.ts).

import type { Branch, Field } from "./branches.ts";
import type { Slot } from "./look.ts";
import type { Row } from "./recipe.ts";
import type { Schemes } from "./schemes.ts";
import type { Keyframes } from "./store.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { evaluate, items, seconds, type Units } from "./calc.ts";
import { colorOf, luminance, type Rgba } from "./color.ts";
import { excludes } from "./cond.ts";
import {
  atomOf,
  cellsOf,
  cellText,
  choicesOf,
  draft,
  drawnUnder,
  holds,
  isClear,
  isPageLiteral,
  isUsers,
  keepsColors,
  known,
  literalsOf,
  nameOf,
  openGroups,
  placeOfField,
  pointer,
  resolved,
  rowText,
  shownOf,
  tokenOf,
  tokensIn,
  unresolvable,
  type App,
  type Cell,
  type Draft,
  type Drawable,
  type Scope,
} from "./contrast.ts";
import { FocusUnkept, Flashes, ForcedUnanswered, Unstilled, Unzoomable } from "./errors.ts";
import { madeKeyframes } from "./registry.ts";
import { ruleKey, treesOf } from "./store.ts";
import { colorKeys, forcedKeys, isStillName, keyOfName } from "./table.ts";
import { forcedSystemColors, Ref } from "./value.ts";

// --- Reading a row -----------------------------------------------------------------------------

/** One place of a row's fields in one cell and one choice of themes. */
interface At {
  readonly cell: Cell;
  readonly scope: Scope;
  /** The cell and the theme, for a sentence. */
  readonly said: string;
}

const fieldIn = (row: Row, pseudo: string, key: string): Field | undefined =>
  row.slots.get(pseudo === "" ? key : `${pseudo}.${key}`)?.field;

// The element and each pseudo-element a row draws something of.
const pseudosOf = (row: Row): ReadonlyArray<string> => [
  "",
  ...new Set([...row.slots.values()].flatMap((slot) => (slot.pseudo === "" ? [] : [slot.pseudo]))),
];

const ownOf = (row: Row): ReadonlyMap<string, Field> =>
  new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

const fieldsOf = (fields: ReadonlyArray<Field | undefined>): ReadonlyArray<Field> =>
  fields.flatMap((field) => (field === undefined ? [] : [field]));

const valuesOf = (fields: ReadonlyArray<Field>): ReadonlyArray<Tree> =>
  fields.flatMap((field) => field.branches.map((branch) => branch.value));

// Rows of a recipe share their looks' fields, so a check of some fields is read once for each
// set of them and of the themes the row sets, and its findings are the row's where it repeats.
const ids = new WeakMap<object, number>();

let made = 0;

const idOf = (held: Field): number => {
  const known = ids.get(held);

  if (known !== undefined) return known;

  made += 1;
  ids.set(held, made);

  return made;
};

const themesKeys = new WeakMap<Row, string>();

const themesKey = (row: Row): string => {
  const known = themesKeys.get(row);

  if (known !== undefined) return known;

  const made = [...row.slots]
    .flatMap(([id, slot]) => (id.startsWith("--") ? [idOf(slot.field)] : []))
    .join(",");

  themesKeys.set(row, made);

  return made;
};

/** What a check found of some fields of a row, read again where another row has the same. */
const memo = (
  seen: Map<string, ReadonlyArray<Failure>>,
  row: Row,
  key: string,
  read: () => ReadonlyArray<Failure>,
): ReadonlyArray<Failure> => {
  const full = `${key}|${themesKey(row)}`;
  const known = seen.get(full);

  if (known !== undefined) return known.map((failure) => ({ ...failure, row }));

  const found = read();

  seen.set(full, found);

  return found;
};

/**
 * Each cell of the conditions some fields read, with `also`, that `keep` takes, under each choice
 * of themes of the tokens they read and the row does not set. Two cells that pick the same
 * branch of every field and hold the same conditions of the page are read once.
 */
const placesOf = function* (
  app: App,
  row: Row,
  fields: ReadonlyArray<Field>,
  also: ReadonlyArray<string>,
  keep: (cell: Cell) => boolean,
): Generator<At> {
  const own = ownOf(row);
  const tokens = tokensIn(app, valuesOf(fields), own);
  const ownRead = [...tokens].flatMap((id) => own.get(`--${id}`) ?? []);
  const read = [...fields, ...ownRead];

  const atoms = [
    ...new Set(
      [
        ...read.flatMap((field) => field.branches.flatMap((branch) => branch.lits)),
        ...literalsOf(app, tokens),
        ...also,
      ].map(atomOf),
    ),
  ].sort();

  const groups = openGroups(app, tokens);
  const seen = new Set<string>();

  for (const cell of cellsOf(atoms)) {
    if (!keep(cell)) continue;

    const signature = `${read
      .map((field) =>
        field.branches.reduce((at, branch, index) => (holds(branch.lits, cell) ? index : at), -1),
      )
      .join(",")}|${[...cell].filter(isPageLiteral).sort().join("&")}`;

    if (seen.has(signature)) continue;

    seen.add(signature);

    for (const choice of choicesOf(app, groups, cell, tokens)) {
      yield {
        cell,
        scope: { store: app.store, cell, own, env: (id) => choice.tokens.get(id) },
        said: `${cellText(cell)}${choice.said}`,
      };
    }
  }
};

/** The branch of a field that holds in a cell: the last, which says most. */
const branchIn = (field: Field | undefined, cell: Cell) => {
  let found: Field["branches"][number] | undefined;

  for (const branch of field?.branches ?? []) if (holds(branch.lits, cell)) found = branch;

  return found;
};

// A token's value in a sum or a product is one operand: `calc(150ms * var(--motion))` is read
// as `150ms * (1)`, so a token whose value is itself a sum keeps its terms together. What the page
// writes when it runs is a word no number is, so a list keeps the items the build can read.
const numeric = (scope: Scope, tree: Tree, depth = 0): string =>
  tree
    .map((piece) => {
      if (Predicate.isString(piece)) return piece;

      if (Ref.$is("Var")(piece)) {
        if (depth > 32) return unresolvable("tokens that read each other past 32 steps");

        const text = numeric(scope, tokenOf(scope, piece.id), depth + 1);

        return items(text).length === 1 ? `(${text})` : text;
      }

      return "unknown";
    })
    .join("");

const suffixes = ["th", "st", "nd", "rd"];

const ordinal = (index: number): string => {
  const n = index + 1;
  const teen = n % 100 >= 11 && n % 100 <= 13;

  return `${n}${teen ? "th" : (suffixes[n % 10] ?? "th")}`;
};

/** One thing that fails in one row of an element. */
interface Failure {
  readonly row: Row;
  readonly said: string;
  readonly issue: string;
  readonly field: Field | undefined;
}

// The other rows and cells that fail, counted: the first is named.
const more = (found: ReadonlyArray<Failure>): string => {
  const [first] = found;
  const rows = new Set(found.flatMap((each) => (each.row === first?.row ? [] : [each.row]))).size;
  const cells = found.length - 1;

  if (cells === 0) return "";

  return ` It fails ${cells} more time${cells === 1 ? "" : "s"} besides${rows === 0 ? "" : `, in ${rows} more row${rows === 1 ? "" : "s"}`}.`;
};

// --- Transitions under reduced motion ----------------------------------------------------------

const reduced = "@reduced-motion";

// The names a transition runs on, as CSS spells them: a key, a token's custom property, `all`,
// or nothing for `none`. A token is named by its custom property, and moves unless it is a color.
const transitioned = (app: App, tree: Tree): ReadonlyArray<string> => {
  const names: Array<string> = [];
  let text = "";

  const flush = (): void => {
    for (const name of text.split(",")) if (name.trim() !== "") names.push(name.trim());

    text = "";
  };

  for (const piece of tree) {
    if (Predicate.isString(piece)) {
      text += piece;
    } else if (Ref.$is("Var")(piece)) {
      flush();
      names.push(app.store.variables.get(piece.id)?.kind === "color" ? "color" : `--${piece.id}`);
    }
  }

  flush();

  return names.length === 1 && names[0] === "none" ? [] : names;
};

const moves = (name: string): boolean => name.startsWith("--") || !isStillName(name);

/** What a transition of an element and of its pseudo-elements moves under reduced motion. */
const unstilled = (app: App, row: Row, pseudo: string): ReadonlyArray<Failure> => {
  const property = fieldIn(row, pseudo, "transitionProperty");
  const duration = fieldIn(row, pseudo, "transitionDuration");

  // A transition of no duration is none, and `transitionProperty` is `all` where none is set.
  if (duration === undefined) return [];

  const found: Array<Failure> = [];
  const said = new Set<string>();

  for (const at of placesOf(
    app,
    row,
    [duration, ...(property === undefined ? [] : [property])],
    [reduced],
    (cell) => cell.has(reduced),
  )) {
    const durationTree = branchIn(duration, at.cell)?.value;

    if (durationTree === undefined) continue;

    const propertyTree = branchIn(property, at.cell)?.value;
    const names = propertyTree === undefined ? ["all"] : transitioned(app, propertyTree);
    const text = known(() => numeric(at.scope, durationTree));

    const times =
      text === undefined ? undefined : items(text).map((each) => evaluate(each, seconds));

    names.forEach((name, index) => {
      if (!moves(name)) return;

      const time = times === undefined ? undefined : times[index % times.length];

      if (time === 0) return;

      const key = `${index}|${at.said}`;

      if (said.has(key)) return;

      said.add(key);

      const what =
        propertyTree === undefined
          ? `"transitionDuration" is ${shownOf(durationTree)} with no "transitionProperty", which is then all`
          : `"transitionProperty" moves ${name === "all" ? "all" : `"${keyOfName(name) ?? name}"`} (its ${ordinal(index)} property) and "transitionDuration" is ${shownOf(durationTree)} there`;

      found.push({
        row,
        said: `${pseudo === "" ? "" : `${pseudo}, `}${at.said}`,
        field: duration,
        issue: `${what}${time === undefined ? ", which the build cannot read" : ""}. No engine stops a transition under prefers-reduced-motion: give "transitionDuration" a branch [Cond.reducedMotion] that is 0s at that place${times !== undefined && times.length > 1 ? ', as Css.list(…, "0s")' : ""}, or name only keys that move nothing (opacity, colors, visibility) in "transitionProperty".`,
      });
    });
  }

  return found;
};

// --- Focus under forced colors -----------------------------------------------------------------

const forced = "@forced-colors";

// A literal of the element's own focus: its focus, a focus inside it, and a marked element
// inside it in focus.
const isFocus = (literal: string): boolean =>
  [":focus", ":focus-visible", ":focus-within", ":has(:focus-visible)"].includes(literal) ||
  /^~has\([^)]*:focus/.test(literal);

// A branch of focus: keyed by a focus of the element and, beside it, by whether forced colors
// are on alone, as the types hold it (`Look.FocusIn`). A branch of focus and another state
// (pressed while focused) says what that state draws, and one of focus and another condition of
// the page (`@print`) leaves the page's other states with none: neither is a focus indicator.
const isFocusBranch = (lits: ReadonlyArray<string>): boolean =>
  lits.some(isFocus) &&
  lits.every((literal) => isFocus(literal) || literal === forced || literal === `!${forced}`);

// A branch of focus that can hold under forced colors.
const shownBy = new Map<string, boolean>();

const showsFocus = (lits: ReadonlyArray<string>): boolean => {
  const key = lits.join("&");
  const known = shownBy.get(key);

  if (known !== undefined) return known;

  const shows = isFocusBranch(lits) && !excludes(lits, [forced]);

  shownBy.set(key, shows);

  return shows;
};

// The tokens a field reads by name, and those their defaults read in turn: what a key of the
// row draws a theme of the row through.
const namedIn = new WeakMap<Field, ReadonlySet<string>>();

const namesOf = (app: App, held: Field): ReadonlySet<string> => {
  const known = namedIn.get(held);

  if (known !== undefined) return known;

  const found = new Set<string>();
  const queue = [...valuesOf([held])];

  while (queue.length > 0) {
    for (const piece of queue.pop() ?? []) {
      if (Predicate.isString(piece) || !Ref.$is("Var")(piece) || found.has(piece.id)) continue;

      found.add(piece.id);
      queue.push(...(app.store.variables.get(piece.id)?.steps.map((step) => step.value) ?? []));
    }
  }

  namedIn.set(held, found);

  return found;
};

// The keys forced colors draw as they are written: an outline, a border, a line of text.
const keptKey = (key: string): boolean =>
  /^outline(?:Style|Width|Offset)$/.test(key) ||
  /^border.*(?:Style|Width)$/.test(key) ||
  key === "textDecorationLine";

// What a key of the row is in a cell, as text, or `undefined` where no branch holds.
const textIn = (
  app: App,
  row: Row,
  pseudo: string,
  key: string,
  cell: Cell,
): string | undefined => {
  const tree = branchIn(fieldIn(row, pseudo, key), cell)?.value;

  if (tree === undefined) return undefined;

  const scope: Scope = { store: app.store, cell, own: ownOf(row), env: () => undefined };

  return known(() => resolved(scope, tree)) ?? shownOf(tree);
};

const isZero = (text: string | undefined): boolean =>
  text !== undefined && /^0(?:\.0*)?(?:[a-z]+)?$/i.test(text.trim());

// Whether a line of an outline or a border is drawn in a cell: its style is not none and its
// width is not 0. An outline whose style no branch sets is the browser's, `auto` under
// `:focus-visible`; a border's is none. A border's side reads the style of all four where it
// sets none of its own.
const lineDrawn = (app: App, row: Row, pseudo: string, key: string, cell: Cell): boolean => {
  const line = /^(outline|border.*?)(?:Style|Width|Offset|Color)$/.exec(key)?.[1];

  if (line === undefined) return true;

  const style =
    textIn(app, row, pseudo, `${line}Style`, cell) ??
    (line.startsWith("border") ? textIn(app, row, pseudo, "borderStyle", cell) : undefined);

  const width = textIn(app, row, pseudo, `${line}Width`, cell);
  const browsers = line === "outline" && cell.has(":focus-visible") ? "auto" : "none";

  return (style ?? browsers) !== "none" && style !== "hidden" && !isZero(width);
};

// Whether a shadow draws something: a layer of a color that draws something, with a spread, a
// blur or an offset.
const shadowDrawn = (text: string | undefined): boolean =>
  text !== undefined &&
  items(text).some((layer) => {
    const words = layer.trim().split(/\s+(?![^()]*\))/);
    const lengths = words.filter((word) => /^-?[\d.]+(?:[a-z]+)?$/i.test(word));
    const color = words.filter((word) => !lengths.includes(word) && word !== "inset").join(" ");

    return (
      layer.trim() !== "none" &&
      (color === "" || !isClear(color)) &&
      lengths.some((length) => !isZero(length))
    );
  });

// Whether a branch of focus draws something where forced colors are off: a line whose style is
// not none, whose width is not 0 and whose color is not clear, a shadow that draws something,
// and a pseudo-element `::before` or `::after` with content. An outline of the focus's style in
// a clear color, one by focus at a width of 0, a border of no style and a pseudo-element of no
// content changed no pixel on focus in Chromium, Firefox and WebKit (scratchpad/verify-b3-rules
// draw3).
const drawsOnScreen = (app: App, row: Row, slot: Slot, branch: Branch): boolean => {
  const key = slot.pseudo === "" ? slot.id : slot.id.slice(slot.pseudo.length + 1);

  const cell: Cell = new Set(
    branch.lits.filter((literal) => !literal.startsWith("!") && literal !== forced),
  );

  if (
    (slot.pseudo === "::before" || slot.pseudo === "::after") &&
    /^(?:none|normal)?$/.test(textIn(app, row, slot.pseudo, "content", cell) ?? "")
  ) {
    return false;
  }

  if (!lineDrawn(app, row, slot.pseudo, key, cell)) return false;

  if (key.startsWith("outline")) {
    return !isClear(textIn(app, row, slot.pseudo, "outlineColor", cell) ?? "currentColor");
  }

  return key === "boxShadow" ? shadowDrawn(textIn(app, row, slot.pseudo, key, cell)) : true;
};

// A cell of a branch under forced colors: the literals it holds, with forced colors on.
const forcedCell = (branch: Branch): Cell =>
  new Set([...branch.lits.filter((literal) => !literal.startsWith("!")), forced]);

// Whether a color answers forced colors: a system color, `currentColor`, `auto`, and
// `transparent` of a fill or a line. Under `auto` the browser keeps a fill of `transparent`
// alone; with `none` (`kept`) every key keeps it, and it draws nothing over the user's colors.
// Text in `transparent` is text gone: keyframes that end there and fill forwards left the
// label unseen in every engine (scratchpad/verify-b2-rules r5-frames-text-transparent).
const isForcedAnswer = (key: string, text: string, kept = false): boolean =>
  text
    .trim()
    .split(/\s+/)
    .every(
      (word) =>
        forcedSystemColors.some((name) => name.toLowerCase() === word.toLowerCase()) ||
        /^currentcolor$/i.test(word) ||
        word === "auto" ||
        (word === "transparent" &&
          key !== "color" &&
          key !== "WebkitTextFillColor" &&
          (kept || key === "backgroundColor")),
    );

// Whether a branch of focus of a key of a color or of a shadow is drawn under forced colors: a
// system color is the user's own, and with forcedColorAdjust none every color and shadow is drawn
// as written.
const keptColor = (app: App, row: Row, slot: Slot, key: string, branch: Branch): boolean => {
  const cell = forcedCell(branch);
  const scope: Scope = { store: app.store, cell, own: ownOf(row), env: () => undefined };
  const adjust = branchIn(fieldIn(row, slot.pseudo, "forcedColorAdjust"), cell)?.value;

  if (adjust !== undefined && keepsColors(known(() => resolved(scope, adjust)) ?? "")) return true;

  const text = key === "boxShadow" ? undefined : known(() => resolved(scope, branch.value));

  return text !== undefined && isForcedAnswer(key, text);
};

// Whether a branch that shows focus is drawn under forced colors. A branch of an outline's or a
// border's width, offset or color draws nothing where the line's style is none, and one of its
// style nothing where its width is 0.
const keptBy = (app: App, row: Row, slot: Slot, branch: Branch): boolean => {
  const key = slot.pseudo === "" ? slot.id : slot.id.slice(slot.pseudo.length + 1);

  if (!lineDrawn(app, row, slot.pseudo, key, forcedCell(branch))) return false;

  if (keptKey(key)) return true;

  return (
    (forcedKeys.includes(key) || key === "boxShadow") && keptColor(app, row, slot, key, branch)
  );
};

// Whether the browser's own ring shows the focus in a cell: no branch of the row's outline
// removes it there, by a style of none or a color of alpha 0.
const ringIn = (app: App, row: Row, cell: Cell): boolean =>
  lineDrawn(app, row, "", "outlineStyle", cell) &&
  !isClear(textIn(app, row, "", "outlineColor", cell) ?? "currentColor");

// Whether an outline shows the focus under forced colors: drawn under focus and not at rest.
// Forced colors draw it in the user's color in both states, whatever the author's color is,
// unless the row keeps its colors: an outline of `transparent` at rest and #0068d6 under focus
// was solid black in both in Firefox's forced palettes (scratchpad/verify-b3-rules
// forcedColorOnly).
const ringKept = (app: App, row: Row): boolean => {
  const drawn = (cell: Cell): boolean =>
    lineDrawn(app, row, "", "outlineStyle", cell) &&
    (!keepsColors(textIn(app, row, "", "forcedColorAdjust", cell) ?? "auto") ||
      !isClear(textIn(app, row, "", "outlineColor", cell) ?? "currentColor"));

  return drawn(new Set([forced, ":focus-visible"])) && !drawn(new Set([forced]));
};

// The slots of a row that show focus: a theme where a key of the row reads its token.
const showing = (app: App, row: Row): ReadonlyArray<Slot> =>
  [...row.slots.values()].filter(
    (slot) =>
      slot.statement === undefined &&
      slot.mark === undefined &&
      slot.field.branches.some((branch) => isFocusBranch(branch.lits)) &&
      (!slot.id.startsWith("--") ||
        [...row.slots.values()].some(
          (other) =>
            !other.id.startsWith("--") &&
            other.statement === undefined &&
            namesOf(app, other.field).has(slot.id.slice(2)),
        )),
  );

// A row that removes the browser's ring and shows the focus only under another condition of the
// page (`@print`, `Cond.not(Cond.dark)`): in the page's other states it shows none, under forced
// colors among them.
const partial = (app: App, row: Row): ReadonlyArray<Failure> => {
  const slot = [...row.slots.values()].find(
    (each) =>
      each.statement === undefined &&
      each.field.branches.some(
        (branch) =>
          branch.lits.some(isFocus) &&
          branch.lits.every((literal) => isFocus(literal) || isPageLiteral(literal)),
      ),
  );

  if (slot === undefined) return [];

  const lits = slot.field.branches
    .find((branch) => branch.lits.some(isFocus))
    ?.lits.filter((literal) => !isFocus(literal));

  // The states of the page the focus branches name, each with the focus: one where the ring is
  // gone is one with no focus shown.
  const atoms = [
    ...new Set(
      slot.field.branches.flatMap((branch) =>
        branch.lits.filter((literal) => !isFocus(literal)).map(atomOf),
      ),
    ),
  ].sort();

  const removed = cellsOf(atoms).some((cell) => {
    const focused = new Set([...cell, ":focus-visible"]);

    return (
      textIn(app, row, "", "outlineStyle", focused) === "none" ||
      isClear(textIn(app, row, "", "outlineColor", focused) ?? "currentColor")
    );
  });

  if (!removed) return [];

  return [
    {
      row,
      said: "under forced colors",
      field: slot.field,
      issue: `it removes the browser's focus ring and shows the keyboard's focus in "${slot.id}" only under ${(lits ?? []).join(" and ")}, which leaves the page's other states, forced colors among them, with none (WCAG 2.2 2.4.7). Show it under [Cond.focusVisible] alone, with an outline, which forced colors keep.`,
    },
  ];
};

const onScreen = new WeakMap<Row, boolean>();

/** Whether a row shows the focus on a screen: a branch of focus that draws something there. */
const focusOnScreen = (app: App, row: Row): boolean => {
  const known = onScreen.get(row);

  if (known !== undefined) return known;

  const found = showing(app, row).some((slot) =>
    slot.field.branches.some(
      (branch) =>
        isFocusBranch(branch.lits) &&
        !branch.lits.includes(forced) &&
        drawsOnScreen(app, row, slot, branch),
    ),
  );

  onScreen.set(row, found);

  return found;
};

/**
 * Whether a row shows the keyboard's focus only in what forced colors drop, or nowhere. `others`
 * says that another row of the recipe shows the focus on a screen: the element takes focus, and
 * a row that removes the ring and shows none is drawn with no focus (scratchpad/verify-b3-author
 * b1-quiet-case).
 */
const focusUnkept = (app: App, row: Row, others: boolean): ReadonlyArray<Failure> => {
  const shown = showing(app, row);
  const [first] = shown;
  const ringed = ringIn(app, row, new Set([":focus-visible"]));

  if (first === undefined) {
    const outline = row.slots.get("outlineStyle")?.field ?? row.slots.get("outlineColor")?.field;

    return others && !ringed
      ? [
          {
            row,
            said: "where forced colors are off",
            field: outline,
            issue:
              "it removes the browser's focus ring and shows no focus, which other rows of the recipe show: drawn with these props the focused element is not seen (WCAG 2.2 2.4.7). Show the focus in the base, or in every case of the variant.",
          },
        ]
      : partial(app, row);
  }

  // A focus shown under forced colors alone, beside a ring removed where they are off: there
  // focusing changes no pixel in Chromium, Firefox and WebKit (scratchpad/verify-b2-rules
  // f-forced-only). The types refuse it at `Style.on` of an element that takes focus.
  const forcedOnly = !shown.some((slot) =>
    slot.field.branches.some(
      (branch) => isFocusBranch(branch.lits) && !branch.lits.includes(forced),
    ),
  );

  if (forcedOnly && !ringed) {
    return [
      {
        row,
        said: "where forced colors are off",
        field: first.field,
        issue: `it removes the browser's focus ring and shows the keyboard's focus in ${shown.map(({ id }) => `"${id}"`).join(", ")} only under forced colors: where they are off the focus is not seen (WCAG 2.2 2.4.7). Show it under [Cond.focusVisible] alone.`,
      },
    ];
  }

  const kept =
    ringKept(app, row) ||
    shown.some((slot) =>
      slot.field.branches.some(
        (branch) => showsFocus(branch.lits) && keptBy(app, row, slot, branch),
      ),
    );

  if (kept) return [];

  const ids = shown.map(({ id }) => `"${id.startsWith("--") ? `the token ${id.slice(2)}` : id}"`);

  // Every branch of focus excludes forced colors: there the row shows none at all.
  const gated = !shown.some((slot) =>
    slot.field.branches.some((branch) => showsFocus(branch.lits)),
  );

  const lined = shown.some((slot) => /^(?:outline|border)/.test(slot.id));

  // Branches that draw nothing on a screen either: the focus is seen nowhere.
  const nowhere = !ringed && !focusOnScreen(app, row);

  const why = nowhere
    ? "in branches that draw nothing, where forced colors are on or off: an outline of no style, no width or a clear color, a border of no style, a shadow of none or of a clear color, or a pseudo-element with no content"
    : gated
      ? "only where forced colors are off"
      : `alone, which forced colors drop or replace in both states${lined ? ", or in a line whose style is none or whose width is 0 there" : ""}`;

  return [
    {
      row,
      said: nowhere ? "where forced colors are on or off" : "under forced colors",
      field: first.field,
      issue: `it shows the keyboard's focus in ${ids.join(", ")} ${why}: there the focus is not seen (WCAG 2.2 2.4.7). Draw it with an outline as well, outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" }, which forced colors keep.`,
    },
  ];
};

// --- Own colors under forced colors ------------------------------------------------------------

// A branch keyed by a pointer: what a hover draws for a moment is no state a reader stays in, and
// a mix of the user's colors there is not read. A color of the author's there is read as
// any other: it is drawn over the user's while the pointer stays.
const pointerOnly = (lits: ReadonlyArray<string>): boolean =>
  lits.some((literal) => pointer.has(literal));

const framesOf = (app: App, tree: Tree): ReadonlyArray<Keyframes | undefined> =>
  tree.flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece)
      ? [app.store.keyframes.get(piece.id) ?? madeKeyframes(piece.id)]
      : [],
  );

const colorNames = new Set(colorKeys.map((key) => key));

const unanswered =
  "which is no system color: this element keeps its own colors under forced colors, so it draws this over the user's (WCAG 2.2 1.4.3, 1.4.11).";

// The keys of a color a row sets at a pseudo-element, with their fields.
const colorsOf = (row: Row, pseudo: string): ReadonlyArray<readonly [string, Field]> =>
  forcedKeys.flatMap((key) => {
    const field = fieldIn(row, pseudo, key);

    return field === undefined ? [] : [[key, field] as const];
  });

// What an element says its colors draw in a cell: nothing a reader reads, or a control that
// takes no input, which WCAG 2.2 asks no ratio of, are not read, as the check of contrast reads
// neither.
const drawsText = (at: At, stated: Field | undefined): boolean => {
  const statement = branchIn(stated, at.cell)?.value;
  const draws = statement === undefined ? "text" : known(() => resolved(at.scope, statement));

  return draws !== "nothing" && draws !== "inactive";
};

// The keys of a color that draw no system color in a cell.
const colorsUnanswered = (
  at: At,
  colored: ReadonlyArray<readonly [string, Field]>,
): ReadonlyArray<Omit<Failure, "row" | "said">> =>
  colored.flatMap(([key, field]) => {
    const branch = branchIn(field, at.cell);

    if (branch === undefined) return [];

    const text = known(() => resolved(at.scope, branch.value));

    if (
      text !== undefined &&
      (isForcedAnswer(key, text, true) || (pointerOnly(branch.lits) && isUsers(text)))
    ) {
      return [];
    }

    return [
      {
        field,
        issue: `"${key}" is ${shownOf(branch.value)}${text === undefined ? "" : ` (${text})`}, ${unanswered} Give it a branch [Cond.forcedColors] with Css.system("…") or currentColor.`,
      },
    ];
  });

// The first declaration of keyframes that sets a color no system color is, or `null` for
// keyframes the build does not hold. A value of another key that carries one (a gradient of
// `backgroundImage`) is drawn over the user's colors as well; `boxShadow` is no answer to forced
// colors in either state, and is read where it shows focus.
const colorOfFrames = (at: At, made: Keyframes | undefined, pointed: boolean) => {
  if (made === undefined) return null;

  return made.stops
    .flatMap((stop) => stop.declarations)
    .find((declaration) => {
      const key = keyOfName(declaration.property);

      if (key === undefined || key === "boxShadow") return false;

      const text = known(() => resolved(at.scope, declaration.value));

      if (!colorNames.has(key)) return text !== undefined && !isUsers(text);

      return text === undefined || !(isForcedAnswer(key, text, true) || (pointed && isUsers(text)));
    });
};

// Keyframes of colors that are no system colors, run in a cell.
const framesUnanswered = (
  app: App,
  at: At,
  frames: Field | undefined,
): ReadonlyArray<Omit<Failure, "row" | "said">> => {
  const named = branchIn(frames, at.cell);

  if (named === undefined) return [];

  return framesOf(app, named.value).flatMap((made) => {
    const set = colorOfFrames(at, made, pointerOnly(named.lits));

    if (set === undefined) return [];

    const what =
      set === null ? "what the build does not hold" : `"${set.property}" to ${shownOf(set.value)}`;

    return [
      {
        field: frames,
        issue: `"animationName" runs keyframes that set ${what}, ${unanswered} Give "animationName" a branch [Cond.forcedColors] with "none" or keyframes of system colors.`,
      },
    ];
  });
};

/** Colors an element that keeps its own colors under forced colors draws there that are none. */
const forcedUnanswered = (app: App, row: Row, pseudo: string): ReadonlyArray<Failure> => {
  // `forced-color-adjust` is inherited: a pseudo-element keeps the element's where it sets none.
  const adjust = fieldIn(row, pseudo, "forcedColorAdjust") ?? fieldIn(row, "", "forcedColorAdjust");

  if (
    adjust === undefined ||
    !adjust.branches.some((branch) => keepsColors(shownOf(branch.value)))
  ) {
    return [];
  }

  const colored = colorsOf(row, pseudo);
  const frames = fieldIn(row, pseudo, "animationName");
  const stated = fieldIn(row, "", "contrast");
  const read = [adjust, ...colored.map(([, field]) => field), frames, stated];
  const found: Array<Failure> = [];
  const said = new Set<string>();

  for (const at of placesOf(app, row, fieldsOf(read), [forced], (cell) => cell.has(forced))) {
    const adjustTree = branchIn(adjust, at.cell)?.value;

    const none =
      adjustTree !== undefined && keepsColors(known(() => resolved(at.scope, adjustTree)) ?? "");

    if (!none || !drawsText(at, stated)) continue;

    const where = `${pseudo === "" ? "" : `${pseudo}, `}${at.said}, with forcedColorAdjust none`;

    for (const failure of [
      ...colorsUnanswered(at, colored),
      ...framesUnanswered(app, at, frames),
    ]) {
      const key = `${failure.issue.slice(0, failure.issue.indexOf('"', 1))}|${where}`;

      if (said.has(key)) continue;

      said.add(key);
      found.push({ ...failure, row, said: where });
    }
  }

  return found;
};

// --- Flashes -----------------------------------------------------------------------------------

// The keys whose change a person sees as a flash: how much light the element sends, its colors
// and what carries one (a gradient, a shadow), and what makes it appear or vanish (a scale or a
// size that reaches 0, a clip of all of it).
type Flashing = "light" | "carried" | "vanish";

const carriers = new Set(["backgroundImage", "boxShadow", "textShadow", "maskImage"]);

// A text size of 0 takes the text away: it vanished 5 times a second at 200ms in Chromium,
// Firefox and WebKit (scratchpad/verify-b2-rules font0).
const vanishing = new Set([
  "scale",
  "transform",
  "clipPath",
  "width",
  "height",
  "inlineSize",
  "blockSize",
  "maxWidth",
  "maxHeight",
  "maxInlineSize",
  "maxBlockSize",
  "fontSize",
]);

const flashing = (property: string): Flashing | undefined => {
  const key = keyOfName(property);

  if (key === undefined) return undefined;

  if (key === "opacity" || key === "visibility" || key === "filter" || colorNames.has(key)) {
    return "light";
  }

  if (carriers.has(key)) return "carried";

  return vanishing.has(key) ? "vanish" : undefined;
};

// Whether a value of a key that makes an element vanish does: a size of 0, a scale with a factor
// of 0 on any axis, a clip of all of it. A scale of 0 by 1 vanished 5 times a second at 200ms in
// Chromium, Firefox and WebKit (scratchpad/verify-b3-rules scaleAxis0).
const vanishes = (property: string, text: string): boolean => {
  const zero = /^0(?:\.0*)?[a-z%]*$/i;

  // A factor of the depth flattens the element in the plane of the screen, which hides nothing.
  if (property === "scale") {
    return text
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .some((factor) => zero.test(factor));
  }

  return (
    /^(?:0(?:\.0*)?[a-z%]*\s*)+$/i.test(text.trim()) ||
    [...text.matchAll(/scale(?:[xy]|3d)?\(([^()]*)\)/gi)].some(([, inner = ""]) =>
      inner
        .split(",")
        .slice(0, 2)
        .some((factor) => zero.test(factor.trim())),
    ) ||
    /^inset\(\s*50%/i.test(text.trim()) ||
    /^circle\(\s*0(?:\.0*)?[a-z%]*\s*[)a]/i.test(text.trim())
  );
};

const ends = new Map([
  ["from", 0],
  ["to", 100],
]);

const offsetOf = (stop: string): number => ends.get(stop) ?? Number.parseFloat(stop);

// What a key is at the element's own value, where keyframes leave a stop out: unknown, and not
// equal to any value the frames give.
const own = "\u0000own";

// How many times one key changes in a cycle: consecutive changes of a number in one direction
// are one change, and so are all changes of one value into another of no known order.
const changesOf = (values: ReadonlyArray<string>, alternate: boolean): number => {
  let count = 0;
  let last = 0;
  const numbers = values.map((value) => (value === own ? Number.NaN : Number(value)));

  for (let index = 1; index < values.length; index += 1) {
    if (values[index] === values[index - 1]) continue;

    const [before = Number.NaN, after = Number.NaN] = [numbers[index - 1], numbers[index]];
    const direction = Number.isNaN(before) || Number.isNaN(after) ? 0 : Math.sign(after - before);

    if (direction === 0 || direction !== last) count += 1;

    last = direction;
  }

  // A cycle that ends on another value than it starts on jumps back where the next one starts,
  // unless the next one plays backwards.
  return count + (!alternate && values[0] !== values[values.length - 1] ? 1 : 0);
};

// WCAG 2.2's general flash: a change of relative luminance of 10% of the most, where the darker
// state is below 0.80. A shimmer of #ffffff and #f0f0f0 (0.871 to 1.000) is none.
const step = 0.1;

const bright = 0.8;

// How many times a series turns in a cycle: a run of one direction is one change, and a turn of
// less than `step` is none, nor one whose lower end is at `floor` or above. A slow ramp of greys
// turns once a cycle; hues of one lightness never.
const turnsOf = (
  lights: ReadonlyArray<number>,
  alternate: boolean,
  floor = Number.POSITIVE_INFINITY,
): number => {
  const series = alternate ? lights : [...lights, ...lights.slice(0, 1)];
  let count = 0;
  let direction = 0;
  let extreme = series[0] ?? 0;

  for (const light of series.slice(1)) {
    const turned = turnOf(light, extreme, direction);

    // A turn is counted where the lower of its two ends is below `floor`.
    if (turned !== direction && Math.min(light, extreme) < floor) count += 1;

    // The furthest point of the current run, which a turn is measured back from.
    if (turned !== 0 && (turned !== direction || (light - extreme) * turned > 0)) {
      extreme = light;
    }

    direction = turned;
  }

  return count;
};

// The direction of a run after one more value: on, where it goes further; the other way, where
// it comes back by `step` or more; as it was otherwise.
const turnOf = (light: number, extreme: number, direction: number): number => {
  if ((direction > 0 && light > extreme) || (direction < 0 && light < extreme)) return direction;

  if (direction <= 0 && light - extreme >= step) return 1;

  if (direction >= 0 && extreme - light >= step) return -1;

  return direction;
};

// A color of WCAG's red flash: red at least 80% of the sum of its channels.
const isRed = ([r, g, b]: Rgba): boolean => r + g + b > 0 && r / (r + g + b) >= 0.8;

// The luminance of each color of a key, in a scheme, or `undefined` where one is unknown or a
// saturated red, whose every change WCAG counts.
const lightsOf = (
  values: ReadonlyArray<string>,
  scheme: "light" | "dark",
): ReadonlyArray<number> | undefined => {
  const lights: Array<number> = [];

  for (const value of values) {
    if (value === own) return undefined;

    try {
      const color = colorOf(value, { scheme, token: () => undefined });

      if (color[3] < 1 || isRed(color)) return undefined;

      lights.push(luminance(color));
    } catch {
      return undefined;
    }
  }

  return lights;
};

/** Each key keyframes change, with the values it takes at each stop in order. */
const flashesOf = (
  scope: Scope,
  made: Keyframes,
): ReadonlyArray<readonly [string, ReadonlyArray<string>]> => {
  const byKey = new Map<string, Array<readonly [number, string]>>();
  const kinds = new Map<string, Flashing>();

  for (const stop of made.stops) {
    for (const declaration of stop.declarations) {
      const kind = flashing(declaration.property);

      if (kind === undefined) continue;

      const list = byKey.get(declaration.property) ?? [];
      const text = known(() => resolved(scope, declaration.value)) ?? shownOf(declaration.value);

      for (const each of stop.stop.split(",")) list.push([offsetOf(each.trim()), text]);

      byKey.set(declaration.property, list);
      kinds.set(declaration.property, kind);
    }
  }

  return [...byKey].flatMap(([property, list]) => {
    const sorted = [...list].sort(([a], [b]) => a - b);
    const values = sorted.map(([, value]) => value);
    const kind = kinds.get(property) ?? "light";

    // A size or a scale that never reaches 0 moves, and does not flash.
    if (kind === "vanish" && !values.some((value) => vanishes(property, value))) return [];

    return [
      [
        property,
        [
          ...(sorted[0]?.[0] === 0 ? [] : [own]),
          ...values,
          ...(sorted[sorted.length - 1]?.[0] === 100 ? [] : [own]),
        ],
      ] as const,
    ];
  });
};

// How many times a key changes in a cycle: colors by their luminance in each scheme the app
// draws, the most of them, and other values by their text. `stepped` keyframes hold each stop.
const countOf = (
  property: string,
  values: ReadonlyArray<string>,
  alternate: boolean,
  stepped: boolean,
  schemes: Schemes,
): number => {
  const key = keyOfName(property);

  if (key !== undefined && colorNames.has(key)) {
    const turns = schemes.map((scheme) => {
      const lights = lightsOf(values, scheme);

      return lights === undefined ? undefined : turnsOf(lights, alternate, bright);
    });

    if (turns.every((each) => each !== undefined)) return Math.max(...turns);
  }

  // An opacity turns by a tenth or more to count: 1 to 0.97 changes no pair of states by 10%.
  if (key === "opacity") {
    const numbers = values.map(Number);

    if (numbers.every(Number.isFinite)) return turnsOf(numbers, alternate);
  }

  // Visibility interpolates to `visible` wherever one end is: a stop hidden alone is hidden for
  // an instant (Chromium and Firefox drew no frame of it at 200ms). It hides between two stops
  // that are both hidden.
  if (key === "visibility") return changesOf(stepped ? values : heldHidden(values), alternate);

  return changesOf(values, alternate);
};

// The values of visibility as drawn: a hidden stop with no hidden stop beside it is visible.
const heldHidden = (values: ReadonlyArray<string>): ReadonlyArray<string> =>
  values.map((value, index) =>
    value === "hidden" && values[index - 1] !== "hidden" && values[index + 1] !== "hidden"
      ? "visible"
      : value,
  );

// What a key is where keyframes leave a stop out: the element's own value, or for these keys
// their initial one. Of another key the build knows neither.
const initials = new Map([
  ["opacity", "1"],
  ["visibility", "visible"],
]);

// Whether keyframes hold each stop until the next: a timing function of steps, on the element
// or in a frame.
const isStepped = (text: string | undefined): boolean => /\bstep/i.test(text ?? "");

/** An animation of the element or of a pseudo-element that flashes more than 3 times a second. */
const flashes = (app: App, row: Row, pseudo: string): ReadonlyArray<Failure> => {
  const names = fieldIn(row, pseudo, "animationName");
  const duration = fieldIn(row, pseudo, "animationDuration");

  if (names === undefined || duration === undefined) return [];

  const count = fieldIn(row, pseudo, "animationIterationCount");
  const direction = fieldIn(row, pseudo, "animationDirection");
  const timeline = fieldIn(row, pseudo, "animationTimeline");
  const delay = fieldIn(row, pseudo, "animationDelay");
  const timing = fieldIn(row, pseudo, "animationTimingFunction");

  const fields = [names, duration, count, direction, timeline, delay, timing].flatMap((field) =>
    field === undefined ? [] : [field],
  );

  const found: Array<Failure> = [];
  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);

  for (const at of placesOf(app, row, fields, [], () => true)) {
    const named = branchIn(names, at.cell)?.value;
    const timed = branchIn(duration, at.cell)?.value;

    if (named === undefined || timed === undefined) continue;

    // An animation a scroll drives flashes as fast as the page is scrolled, which is the reader's.
    const driven = branchIn(timeline, at.cell)?.value;

    if (driven !== undefined && known(() => resolved(at.scope, driven)) !== "auto") continue;

    const listed = (field: Field | undefined, otherwise: string): ReadonlyArray<string> => {
      const tree = branchIn(field, at.cell)?.value;

      return items(
        tree === undefined ? otherwise : (known(() => resolved(at.scope, tree)) ?? otherwise),
      );
    };

    const durations = items(known(() => numeric(at.scope, timed)) ?? "").map((each) =>
      evaluate(each, seconds),
    );

    const counts = listed(count, "1");
    const directions = listed(direction, "normal");
    const delays = listed(delay, "0s");
    const timings = listed(timing, "ease");
    const said = `${pseudo === "" ? "" : `${pseudo}, `}${at.said}`;

    // The changes each animation of the list makes in one second, with when it plays: two that
    // play in step change what is drawn at the same moments.
    const rates: Array<readonly [when: string, changes: number]> = [];

    framesOf(app, named).forEach((made, index) => {
      const time = durations[index % durations.length];

      if (made === undefined || time === undefined || time <= 0) return;

      const cycles = counts[index % counts.length] ?? "1";
      const total = cycles === "infinite" ? Number.POSITIVE_INFINITY : Number(cycles);
      const alternate = (directions[index % directions.length] ?? "").startsWith("alternate");

      const stepped =
        isStepped(timings[index % timings.length]) ||
        made.stops.some((stop) =>
          stop.declarations.some(
            (declaration) =>
              declaration.property === "animation-timing-function" &&
              isStepped(shownOf(declaration.value)),
          ),
        );

      let most = 0;

      for (const [property, given] of flashesOf(at.scope, made)) {
        const key = keyOfName(property) ?? "";
        const kept = textIn(app, row, pseudo, key, at.cell) ?? initials.get(key) ?? own;
        const values = given.map((value) => (value === own ? kept : value));

        // Each scheme the row may be drawn in: a region of another scheme draws its other half.
        const changes = countOf(property, values, alternate, stepped, drawnUnder(app, on));

        // The most changes in any one second: a second's worth of cycles, or all of them.
        const inSecond = Math.min(
          changes * (Number.isNaN(total) ? 1 : total),
          Math.ceil(changes / time - 1e-9),
        );

        most = Math.max(most, inSecond);

        const flashed = changes === 0 ? 0 : Math.floor(inSecond / 2);

        if (flashed <= 3 || found.length > 0) continue;

        found.push({
          row,
          said,
          field: names,
          issue: `"animationName" changes "${property}" ${changes} time${changes === 1 ? "" : "s"} a cycle of ${shownOf(timed)}${alternate ? ", played back and forth" : ""}, which is ${flashed} flashes in one second: a page flashes 3 times a second at most (WCAG 2.2 2.3.1). Make the cycle slower, or give the keyframes fewer stops.`,
        });
      }

      const when = [time, delays[index % delays.length], cycles, alternate].join("|");

      if (most > 0) rates.push([when, most]);
    });

    if (found.length > 0 || rates.length < 2) continue;

    // The animations of a list together: those that play in step change at one moment and are
    // counted once, the most of them, and others add theirs. Two of 500ms each vanishing twice a
    // second, a quarter cycle apart, vanished 4 times a second in every engine (r12-list-two).
    const together = new Map<string, number>();

    for (const [when, changes] of rates)
      together.set(when, Math.max(together.get(when) ?? 0, changes));

    const sum = [...together.values()].reduce((all, each) => all + each, 0);
    const flashed = Math.floor(sum / 2);

    if (flashed <= 3) continue;

    found.push({
      row,
      said,
      field: names,
      issue: `"animationName" runs ${rates.length} animations that together change what is drawn ${sum} times in one second, which is ${flashed} flashes: a page flashes 3 times a second at most (WCAG 2.2 2.3.1). Make the cycles slower, or play them in step.`,
    });
  }

  return found;
};

// --- Text sizes under zoom ---------------------------------------------------------------------

const viewport = /^(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/;

// What one of each unit that scales with zoom is worth in CSS pixels: a font's are taken as 16px.
const worths = new Map([
  ["px", 1],
  ["rem", 16],
  ["em", 16],
  ["%", 0.16],
  ["ex", 8],
  ["ch", 8],
  ["cap", 11],
  ["ic", 16],
  ["lh", 19.2],
  ["rlh", 19.2],
  ["pt", 4 / 3],
  ["pc", 16],
  ["in", 96],
  ["cm", 96 / 2.54],
  ["mm", 96 / 25.4],
  ["q", 96 / 101.6],
]);

// What one of a unit of a text size is worth in CSS pixels, in a window `width` device pixels
// wide at `zoom`: zoom scales a CSS pixel, and a viewport's or a container's length stays what
// the window is.
const sized =
  (width: number, zoom: number): Units =>
  (unit) => {
    if (viewport.test(unit)) return width / (100 * zoom);

    return worths.get(unit);
  };

const widths = [320, ...Array.from({ length: 140 }, (_, index) => 336 + index * 16), 2560];

const zooms = Array.from({ length: 401 }, (_, index) => 1 + index / 100);

// The most device pixels a size reaches under zoom in a window, up to twice what it is at 100%.
const mostOf = (text: string, width: number, at: number): number => {
  let most = at;

  for (const zoom of zooms) {
    const size = evaluate(text, sized(width, zoom));

    if (size !== undefined) most = Math.max(most, zoom * size);

    if (most >= 2 * at - 1e-9) return most;
  }

  return most;
};

/** Where a size zoom does not double: the window's width, the size, and the most zoom gives. */
const unzoomedAt = (
  text: string,
): { readonly width: number; readonly at: number; readonly most: number } | undefined => {
  for (const width of widths) {
    const at = evaluate(text, sized(width, 1));

    if (at === undefined || at <= 0) continue;

    const most = mostOf(text, width, at);

    if (most < 2 * at - 1e-9) return { width, at, most };
  }

  return undefined;
};

const pixels = (n: number): string => `${Math.round(n * 10) / 10}px`;

const viewportText = /\d(?:[sld]?v|cq)[a-z]+/;

// The tokens a value of the viewport or a container may reach through, by their defaults and
// themes: a size that reads none of them, and writes no such length, scales with zoom.
const viewportTokens = new WeakMap<App, ReadonlySet<string>>();

const viewportOf = (app: App): ReadonlySet<string> => {
  const known = viewportTokens.get(app);

  if (known !== undefined) return known;

  const valuesBy = new Map<string, Array<Tree>>(
    [...app.store.variables.values()].map((variable) => [
      variable.id,
      variable.steps.map((step) => step.value),
    ]),
  );

  const themed = [...app.themes.values()].flatMap((themes) =>
    themes.flatMap((theme) => [...theme.fields]),
  );

  for (const [slot, field] of themed) {
    const id = slot.slice(2);

    valuesBy.set(id, [...(valuesBy.get(id) ?? []), ...valuesOf([field])]);
  }

  const found = new Set<string>();
  let grew = true;

  while (grew) {
    grew = false;

    for (const [id, trees] of valuesBy) {
      if (!found.has(id) && trees.some((tree) => readsViewport(tree, found))) {
        found.add(id);
        grew = true;
      }
    }
  }

  viewportTokens.set(app, found);

  return found;
};

const readsViewport = (tree: Tree, tokens: ReadonlySet<string>): boolean =>
  tree.some((piece) =>
    Predicate.isString(piece)
      ? viewportText.test(piece)
      : Ref.$is("Var")(piece) && tokens.has(piece.id),
  );

// Whether a value reads a length of the viewport: written, through a token, or in a custom
// function it calls, whose result the build does not expand.
const readsWindow = (app: App, tree: Tree, depth = 0): boolean =>
  readsViewport(tree, viewportOf(app)) ||
  (depth < 8 &&
    tree.some(
      (piece) =>
        !Predicate.isString(piece) &&
        Ref.$is("Rule")(piece) &&
        piece.kind === "function" &&
        treesOf(app.store.rules.get(ruleKey("function", piece.id))).some((inner) =>
          readsWindow(app, inner, depth + 1),
        ),
    ));

/** What one text size fails under zoom, or `undefined` where it doubles. */
const sizeFails = (app: App, at: At, tree: Tree, what: string): string | undefined => {
  if (!readsWindow(app, tree)) return undefined;

  const text = known(() => numeric(at.scope, tree));

  // A size of the viewport the build cannot evaluate: a custom function's result, a value a
  // part writes. It is refused, as zoom may not double it.
  if (text === undefined || evaluate(text, sized(1280, 1)) === undefined) {
    return `${what} ${shownOf(tree)} reads a length of the viewport through what the build cannot evaluate${text?.includes("unknown") === true ? " (a custom function's result)" : ""}, so zoom up to 500% may not bring it to twice its size (WCAG 2.2 1.4.4). Write the size where the build reads it, with more of a rem term beside the viewport's.`;
  }

  // A size of no length of the viewport or a container scales with zoom as its terms do.
  if (!/\d(?:[sld]?v|cq)[a-z]+/.test(text)) return undefined;

  const found = unzoomedAt(text);

  return found === undefined
    ? undefined
    : `${what} ${shownOf(tree)} is ${pixels(found.at)} in a window ${found.width}px wide and reaches ${pixels(found.most)} at most under zoom up to 500%: text reaches twice its size by zoom (WCAG 2.2 1.4.4). Give it more of a rem term beside the viewport's, or a cap that is no less than twice the size.`;
};

// The sizes keyframes set, of those a field names: each `font-size` of each stop.
const framedSizes = (app: App, tree: Tree | undefined): ReadonlyArray<Tree> =>
  tree === undefined
    ? []
    : framesOf(app, tree).flatMap((made) =>
        (made?.stops ?? []).flatMap((stop) =>
          stop.declarations.flatMap((declaration) =>
            declaration.property === "font-size" ? [declaration.value] : [],
          ),
        ),
      );

// Whether a row's size, or a theme the row sets, reads a length of the viewport.
const sizeReadsWindow = (app: App, row: Row, size: Field | undefined): boolean =>
  size !== undefined &&
  [size, ...ownOf(row).values()].some((field) =>
    field.branches.some(
      (branch) => readsWindow(app, branch.value) || readsViewport(branch.value, viewportOf(app)),
    ),
  );

/** A text size of the element or of a pseudo-element that zoom does not bring to twice. */
const unzoomable = (app: App, row: Row, pseudo: string): ReadonlyArray<Failure> => {
  const size = fieldIn(row, pseudo, "fontSize");
  const named = fieldIn(row, pseudo, "animationName");

  // Keyframes a size is read in: those that set one, which is the element's while they run and
  // after them where they fill.
  const frames =
    named !== undefined &&
    named.branches.some((branch) => framedSizes(app, branch.value).length > 0)
      ? named
      : undefined;

  if (frames === undefined && !sizeReadsWindow(app, row, size)) return [];

  const fields = fieldsOf([size, frames]);

  for (const at of placesOf(app, row, fields, [], () => true)) {
    const said = `${pseudo === "" ? "" : `${pseudo}, `}${at.said}`;
    const tree = branchIn(size, at.cell)?.value;
    const own = tree === undefined ? undefined : sizeFails(app, at, tree, '"fontSize"');

    if (own !== undefined) return [{ row, said, field: size, issue: own }];

    const framed = framedSizes(app, branchIn(frames, at.cell)?.value)
      .map((value) => sizeFails(app, at, value, '"animationName" runs keyframes whose "fontSize"'))
      .find((issue) => issue !== undefined);

    if (framed !== undefined) return [{ row, said, field: frames, issue: framed }];
  }

  return [];
};

// --- The check ---------------------------------------------------------------------------------

const refused = (
  element: Drawable,
  root: string,
  found: ReadonlyArray<Failure>,
  make: (fields: {
    readonly element: string;
    readonly branch: string;
    readonly issue: string;
  }) => (place: Parameters<Draft["make"]>[0]) => ReturnType<Draft["make"]>,
): ReadonlyArray<Draft> => {
  const [first] = found;

  if (first === undefined) return [];

  return [
    draft(
      placeOfField(first.field),
      make({
        element: `${nameOf(element, root)}${rowText(first.row)}`,
        branch: first.said,
        issue: `${first.issue}${more(found)}`,
      }),
    ),
  ];
};

/**
 * What the build refuses of an app's elements, beside contrast: each element is one refusal of a
 * code at most, which names the first place that fails and counts the rest.
 */
export const owed = (
  app: App,
  drawables: ReadonlyArray<Drawable>,
  root = "",
): ReadonlyArray<Draft> => {
  const stilled = new Map<string, ReadonlyArray<Failure>>();
  const flashed = new Map<string, ReadonlyArray<Failure>>();
  const kept = new Map<string, ReadonlyArray<Failure>>();
  const forcedRead = ["forcedColorAdjust", "animationName", "contrast", ...forcedKeys];

  return drawables.flatMap((element) => {
    const rows = element.rowsOf(() => true);

    const each = (read: (row: Row, pseudo: string) => ReadonlyArray<Failure>) =>
      rows.flatMap((row) => pseudosOf(row).flatMap((pseudo) => read(row, pseudo)));

    const keyOf = (row: Row, pseudo: string, keys: ReadonlyArray<string>): string =>
      `${pseudo}|${keys
        .map((key) => {
          const field = fieldIn(row, pseudo, key);

          return field === undefined ? "" : idOf(field);
        })
        .join(",")}`;

    return [
      ...refused(
        element,
        root,
        each((row, pseudo) =>
          memo(stilled, row, keyOf(row, pseudo, ["transitionProperty", "transitionDuration"]), () =>
            unstilled(app, row, pseudo),
          ),
        ),
        (fields) => (at) => new Unstilled({ ...fields, ...at }),
      ),
      ...refused(
        element,
        root,
        rows.flatMap((row) =>
          focusUnkept(
            app,
            row,
            rows.some((other) => other !== row && focusOnScreen(app, other)),
          ),
        ),
        (fields) => (at) => new FocusUnkept({ ...fields, ...at }),
      ),
      ...refused(
        element,
        root,
        each((row, pseudo) =>
          memo(
            kept,
            row,
            `${keyOf(row, "", ["forcedColorAdjust", "contrast"])}|${keyOf(row, pseudo, forcedRead)}`,
            () => forcedUnanswered(app, row, pseudo),
          ),
        ),
        (fields) => (at) => new ForcedUnanswered({ ...fields, ...at }),
      ),
      ...refused(
        element,
        root,
        each((row, pseudo) =>
          memo(
            flashed,
            row,
            keyOf(row, pseudo, [
              "animationName",
              "animationDuration",
              "animationIterationCount",
              "animationDirection",
              "animationTimeline",
              "animationDelay",
              "animationTimingFunction",
              "opacity",
              "visibility",
              ...colorKeys,
            ]),
            () => flashes(app, row, pseudo),
          ),
        ),
        (fields) => (at) => new Flashes({ ...fields, ...at }),
      ),
      ...refused(
        element,
        root,
        each((row, pseudo) => unzoomable(app, row, pseudo)),
        (fields) => (at) => new Unzoomable({ ...fields, ...at }),
      ),
    ];
  });
};
