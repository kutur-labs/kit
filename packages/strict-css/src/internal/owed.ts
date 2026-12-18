// The build's checks of what a reader is owed, beside contrast: what one element draws across the
// looks a recipe's row puts together, with the tokens they read resolved as the check of contrast
// resolves them (`contrast.ts`). Each reads every exported look and every row of every recipe,
// in every cell of the conditions its fields read that `cond.ts` does not prove never holds, and
// under each theme of a token it reads and does not set.
//
// - An animation that can flash more than three times in one second, and a repeating pattern
//   that keyframes move (2.3.1): `Flashes`.
// - A text size that zoom up to 500% does not bring to twice its size (1.4.4): `Unzoomable`.
//
// Only the compiler imports this module (test/boundary.test.ts).

import type { Field } from "./branches.ts";
import type { Row } from "./recipe.ts";
import type { Schemes } from "./schemes.ts";
import type { Keyframes } from "./store.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { evaluate, items, seconds, type Units } from "./calc.ts";
import { colorOf, luminance, type Rgba } from "./color.ts";
import {
  atomOf,
  cellsOf,
  cellText,
  choicesOf,
  draft,
  drawnUnder,
  holds,
  isDecor,
  isPageLiteral,
  known,
  literalsOf,
  nameOf,
  numeric,
  openGroups,
  placeIn,
  resolved,
  rowText,
  shownOf,
  framesShown,
  isUnheld,
  scalingFramed,
  tokensIn,
  transformOf,
  type App,
  type Cell,
  type Draft,
  type Drawable,
  type Scope,
} from "./contrast.ts";
import { Flashes, Unzoomable } from "./errors.ts";
import { bright, isRed, turnsOf } from "./flash.ts";
import { madeKeyframes } from "./registry.ts";
import { noFlashOf } from "./statement.ts";
import { ruleKey, treesOf } from "./store.ts";
import { colorKeys, group, isStill, keyOfName } from "./table.ts";
import { Ref } from "./value.ts";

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
const pseudosOf = (row: Row): ReadonlyArray<string> => {
  const pseudos = new Set([""]);

  for (const slot of row.slots.values()) if (slot.pseudo !== "") pseudos.add(slot.pseudo);

  return [...pseudos];
};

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

// What a key is in a cell of a row, as text, or `undefined` where no branch holds.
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

const framesOf = (app: App, tree: Tree): ReadonlyArray<Keyframes | undefined> =>
  tree.flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece)
      ? [app.store.keyframes.get(piece.id) ?? madeKeyframes(piece.id)]
      : [],
  );

const colorNames = new Set(colorKeys.map((key) => key));

// --- Flashes -----------------------------------------------------------------------------------
//
// An animation is counted by its stops, not by what they change (M5): each segment between two
// stops is one change, `steps(n)` is n, `linear()` is its turns and one more, a cubic-bezier that
// leaves [0, 1] is 3, and the jump back at the end of a cycle is one unless the direction
// alternates. The count is refined only where every key the keyframes animate is a color or an
// opacity: then their relative luminance is read in each scheme, a run of one direction is one
// change, and a turn of less than 10%, or one whose darker end is 0.80 or above, is none (WCAG
// 2.2's general flash); a saturated red keeps every change. The changes of every animation of a
// row, its pseudo-elements' among them, are laid on one timeline, and a window of one second
// that holds 8 is more than 3 flashes.
//
// A row's animation changes what its descendants draw too, and the build does not know which rows
// lie in which: the busiest seconds of every row whose animation repeats are added up over the
// app, with the busiest of the rows that play once, and 8 or more is refused as one row's is.

const ends = new Map([
  ["from", 0],
  ["to", 100],
]);

const offsetOf = (stop: string): number => ends.get(stop) ?? Number.parseFloat(stop);

// How many changes one segment of a timing function makes: steps hold n values, a `linear()`
// turns where its points do, and a curve that leaves [0, 1] overshoots and comes back.
const segmentChanges = (timing: string): number => {
  const text = timing.trim().toLowerCase();
  const stepped = /^steps\(\s*(\d+)/.exec(text);

  if (stepped !== null) return Math.max(Number(stepped[1]), 1);

  if (text === "step-start" || text === "step-end") return 1;

  if (text.startsWith("linear(")) {
    const points = text
      .slice("linear(".length, -1)
      .split(",")
      .map((point) => Number.parseFloat(point.trim()))
      .filter(Number.isFinite);

    let turns = 0;
    let last = 0;

    for (let index = 1; index < points.length; index += 1) {
      const direction = Math.sign((points[index] ?? 0) - (points[index - 1] ?? 0));

      if (direction !== 0 && last !== 0 && direction !== last) turns += 1;

      if (direction !== 0) last = direction;
    }

    return turns + 1;
  }

  const bezier = /^cubic-bezier\(([^)]*)\)/.exec(text);

  if (bezier !== null) {
    const [, y1 = 0, , y2 = 0] = (bezier[1] ?? "").split(",").map((each) => Number(each.trim()));

    return y1 < 0 || y1 > 1 || y2 < 0 || y2 > 1 ? 3 : 1;
  }

  return 1;
};

// Whether a timing function is one the refinement reads: it holds the order of the stops.
const monotone = (timing: string): boolean =>
  segmentChanges(timing) === 1 || /^steps?/.test(timing.trim());

/** One cycle of keyframes, as the build counts it: the changes it makes and when. */
interface Cycle {
  /** When each change happens, as a share of the cycle, from 0 to 1, played forwards. */
  readonly at: ReadonlyArray<number>;
  /** When each happens played backwards: a segment's change is where its traversal starts. */
  readonly back: ReadonlyArray<number>;
  /** Whether a cycle that follows another starts where it ended. */
  readonly alternate: boolean;
  /**
   * Whether a stop at 0% and one at 100% set a key: where neither does, a cycle starts and ends on
   * the element's own values, and the jump between two cycles, or back after the last, changes
   * nothing. A cycle counted by luminance has its jumps among its turns, and sets neither.
   */
  readonly starts: boolean;
  readonly ends: boolean;
}

// The changes of one cycle, counted by the stops: each segment's changes spread over it.
const stopCycle = (
  made: Keyframes,
  timing: string,
  alternate: boolean,
  drawsOwn: (offset: number) => boolean = () => false,
): Cycle => {
  const offsets = [
    ...new Set([
      0,
      100,
      ...made.stops.flatMap((stop) => stop.stop.split(",").map((each) => offsetOf(each.trim()))),
    ]),
  ].sort((a, b) => a - b);

  // A stop's own timing function governs the segment that starts at it.
  const timingAt = (offset: number): string => {
    for (const stop of made.stops) {
      if (!stop.stop.split(",").some((each) => offsetOf(each.trim()) === offset)) continue;

      const own = stop.declarations.find(
        (declaration) => declaration.property === "animation-timing-function",
      );

      if (own !== undefined) return shownOf(own.value);
    }

    return timing;
  };

  const at: Array<number> = [];
  const back: Array<number> = [];

  for (let index = 1; index < offsets.length; index += 1) {
    const from = offsets[index - 1] ?? 0;
    const to = offsets[index] ?? 100;
    const changes = segmentChanges(timingAt(from));

    // Each change is placed at the middle of its share of the segment, apart from where a
    // cycle turns or starts again.
    for (let each = 0; each < changes; each += 1) {
      const share = (from + ((to - from) * (each + 0.5)) / changes) / 100;

      at.push(share);
      back.push(1 - share);
    }
  }

  // Whether a stop at an offset sets a key, beside its own timing function.
  const sets = (offset: number): boolean =>
    made.stops.some(
      (stop) =>
        stop.stop.split(",").some((each) => offsetOf(each.trim()) === offset) &&
        stop.declarations.some(
          (declaration) => declaration.property !== "animation-timing-function",
        ),
    );

  return {
    at,
    back,
    alternate,
    starts: sets(0) && !drawsOwn(0),
    ends: sets(100) && !drawsOwn(100),
  };
};

// The turns of a whole number of rounds: 360deg, 1turn, 400grad, or 2π rad, each drawn as no
// turn at all.
const isRound = (text: string): boolean => {
  const found = /^(-?(?:\d+\.?\d*|\.\d+))(deg|turn|grad|rad)$/.exec(text.trim());

  if (found === null) return text.trim() === "none" || text.trim() === "0";

  const per = new Map([
    ["deg", 360],
    ["turn", 1],
    ["grad", 400],
    ["rad", 2 * Math.PI],
  ]).get(found[2] ?? "");

  const rounds = Number(found[1]) / (per ?? Number.NaN);

  return Math.abs(rounds - Math.round(rounds)) < 1e-6;
};

// Whether a stop of keyframes draws what the element draws of its own: each key it sets a turn of
// whole rounds where the element's own turn is none. A spinner of `to: { rotate: "360deg" }` ends
// where the next round starts, and jumps by nothing between two rounds.
const ownAt =
  (app: App, row: Row, pseudo: string, cell: Cell, made: Keyframes) =>
  (offset: number): boolean => {
    const declarations = made.stops
      .filter((stop) => stop.stop.split(",").some((each) => offsetOf(each.trim()) === offset))
      .flatMap((stop) => stop.declarations)
      .filter((declaration) => declaration.property !== "animation-timing-function");

    const own = keptIn(app, row, pseudo, "rotate", cell);

    return (
      declarations.length > 0 &&
      (own === undefined || isRound(own)) &&
      declarations.every(
        (declaration) => declaration.property === "rotate" && isRound(shownOf(declaration.value)),
      )
    );
  };

// The luminance of a value of a key at a stop in a scheme, or `undefined` where it is not known
// or a saturated red, whose every change WCAG counts.
const lightOf = (property: string, text: string, scheme: "light" | "dark"): number | undefined => {
  if (property === "opacity") {
    const n = Number(text);

    return Number.isFinite(n) ? n : undefined;
  }

  try {
    const color = colorOf(text, { scheme, token: () => undefined });

    return color[3] < 1 || isRed(color) ? undefined : luminance(color);
  } catch {
    return undefined;
  }
};

// Whether a property of keyframes is one the refinement reads: an opacity or a color, a group of
// colors (`border-color`) as the longhand it is like (round c2: a shimmer of a border between
// #ffffff and #f0f0f0 was counted by its stops).
const refined = (property: string): boolean => {
  const named = keyOfName(property);
  const key = named === undefined ? undefined : (group(named)?.like ?? named);

  return key === "opacity" || (key !== undefined && colorNames.has(key));
};

// The values each key of keyframes takes, by the offset of its stop, where every key is a color
// or an opacity whose values the build reads; `undefined` where one is not.
const stopValues = (
  made: Keyframes,
  scope: Scope,
): ReadonlyMap<string, ReadonlyArray<readonly [number, string]>> | undefined => {
  const byKey = new Map<string, Array<readonly [number, string]>>();

  for (const stop of made.stops) {
    for (const declaration of stop.declarations) {
      if (declaration.property === "animation-timing-function") continue;

      if (!refined(declaration.property)) return undefined;

      const text = known(() => resolved(scope, declaration.value));

      if (text === undefined) return undefined;

      const list = byKey.get(declaration.property) ?? [];

      for (const each of stop.stop.split(",")) list.push([offsetOf(each.trim()), text]);

      byKey.set(declaration.property, list);
    }
  }

  return byKey;
};

// The value an element keeps of a key where its keyframes leave a stop out: of a group of
// colors (`borderColor`), the value its longhands share (round c3: a shimmer of a border from
// #ffffff written as one group was counted by its stops).
const keptIn = (
  app: App,
  row: Row,
  pseudo: string,
  key: string,
  cell: Cell,
): string | undefined => {
  const own = textIn(app, row, pseudo, key, cell);
  const longhands = group(key)?.longhands;

  if (own !== undefined || longhands === undefined) return own;

  const values = new Set(longhands.map((each) => textIn(app, row, pseudo, each, cell)));

  return values.size === 1 ? [...values][0] : undefined;
};

/** The luminance a decor's fill is drawn at, at an opacity, over one backdrop, in a scheme. */
type Fade = (opacity: number, scheme: "light" | "dark") => number | undefined;

// What an opacity of a decor draws over each surface it names in `on`: its fill composited over
// that surface's fill at rest, read by luminance as a color is (round c3: a decor of #f0f0f0 on
// white faded from 1 to 0 at 200ms drew 0.871 to 1.000, which is no general flash). A decor that
// names none may lie on anything, another decor or an image among them: a white scrim faded to
// 0.85 over a black decor flashed (round c3 L1, L2), so its opacity is read by its own number.
// `undefined` where the row is no decor of one opaque fill the build reads, names no region it
// lies on, or a backdrop is not read.
const fadedOver = (app: App, row: Row, cell: Cell): ReadonlyArray<Fade> | undefined => {
  if (!isDecor(row) || row.slots.has("backgroundImage")) return undefined;

  const fill = textIn(app, row, "", "backgroundColor", cell);
  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);
  const under = app.surfaces.filter((surface) => on?.includes(surface.id) === true);

  if (fill === undefined || on === undefined || under.length !== on.length) return undefined;

  const scope: Scope = { store: app.store, cell, own: ownOf(row), env: () => undefined };

  const read = (text: string, scheme: "light" | "dark"): Rgba | undefined => {
    try {
      const color = colorOf(text, { scheme, token: () => undefined });

      return color[3] < 1 ? undefined : color;
    } catch {
      return undefined;
    }
  };

  return under.map((surface) => (opacity, scheme) => {
    const rest = surface.fill.branches.find((branch) => branch.lits.length === 0)?.value;
    const backdrop = rest === undefined ? undefined : known(() => resolved(scope, rest));
    const top = read(fill, scheme);
    const bottom = backdrop === undefined ? undefined : read(backdrop, scheme);

    if (top === undefined || bottom === undefined || !Number.isFinite(opacity)) return undefined;

    const mix = (index: 0 | 1 | 2): number => top[index] * opacity + bottom[index] * (1 - opacity);
    const mixed: Rgba = [mix(0), mix(1), mix(2), 1];

    return isRed(mixed) ? undefined : luminance(mixed);
  });
};

// The most turns one key's values make in a cycle in any scheme, with the value the element keeps
// where the keyframes leave 0% or 100% out; `undefined` where one is not read.
const keyTurns = (
  key: string,
  list: ReadonlyArray<readonly [number, string]>,
  kept: string | undefined,
  alternate: boolean,
  schemes: Schemes,
  fade?: Fade,
): number | undefined => {
  const sorted = [...list].sort(([a], [b]) => a - b);
  const opens = sorted[0]?.[0] === 0;
  const closes = sorted.at(-1)?.[0] === 100;

  if (kept === undefined && !(opens && closes)) return undefined;

  // The element's own value before the first run and after the last, which a run played once
  // jumps from and back to: five rows of opacity 0 that each hold 1 for 100ms flashed five times
  // (round c2 N15), where their frames alone change nothing.
  const values =
    kept === undefined
      ? sorted.map(([, value]) => value)
      : [kept, ...sorted.map(([, value]) => value), kept];

  let most = 0;

  for (const scheme of schemes) {
    const lights = values.map((value) =>
      fade === undefined ? lightOf(key, value, scheme) : fade(Number(value), scheme),
    );

    const numbers = lights.flatMap((light) => (light === undefined ? [] : [light]));

    if (numbers.length < lights.length) return undefined;

    most = Math.max(
      most,
      turnsOf(numbers, alternate, key === "opacity" && fade === undefined ? Infinity : bright),
    );
  }

  return most;
};

// The changes of one cycle where every key the keyframes animate is a color or an opacity whose
// values the build reads: the most turns of a key in any scheme, spread over the cycle. Where one
// is not, `undefined`, and the stops are counted.
const lightCycle = (
  app: App,
  row: Row,
  pseudo: string,
  at: { readonly cell: Cell; readonly scope: Scope },
  made: Keyframes,
  alternate: boolean,
  schemes: Schemes,
): ReadonlyArray<number> | undefined => {
  const byKey = stopValues(made, at.scope);

  if (byKey === undefined) return undefined;

  let most = 0;

  for (const [property, list] of byKey) {
    const key = keyOfName(property) ?? "";
    const kept = keptIn(app, row, pseudo, key, at.cell) ?? (key === "opacity" ? "1" : undefined);
    const fades = key === "opacity" ? fadedOver(app, row, at.cell) : undefined;

    const turns =
      fades === undefined
        ? keyTurns(key, list, kept, alternate, schemes)
        : Math.max(
            ...fades.map((fade) => keyTurns(key, list, kept, alternate, schemes, fade) ?? Infinity),
          );

    if (turns === Infinity) return undefined;

    if (turns === undefined) return undefined;

    most = Math.max(most, turns);
  }

  return Array.from({ length: most }, (_, index) => index / Math.max(most, 1));
};

// A cycle of changes spread evenly, the same both ways.
const evenCycle = (at: ReadonlyArray<number>, alternate: boolean): Cycle => ({
  at,
  back: at.map((share) => (share === 0 ? 0 : 1 - share)),
  alternate,
  starts: false,
  ends: false,
});

// The changes of one cycle of a run, the jump back to its first frame among them.
const cycleTimes = (
  cycle: Cycle,
  index: number,
  start: number,
  duration: number,
  count: number,
): ReadonlyArray<number> => {
  const jump = index > 0 && !cycle.alternate && (cycle.starts || cycle.ends) ? [start] : [];

  // A cycle played backwards meets its changes in the other order.
  const shares = cycle.alternate && index % 2 === 1 ? cycle.back : cycle.at;

  // A count that ends within a cycle stops there.
  const end = Math.min(1, count - index);

  return [...jump, ...shares.flatMap((share) => (share <= end ? [start + share * duration] : []))];
};

// When the last run of a count returns to the element's own values, where it ends on a frame a
// stop sets: the last whole cycle ends at its 100% frame, or at its 0% where it alternates back,
// and a part of one between two.
const endChange = (
  cycle: Cycle,
  duration: number,
  delay: number,
  count: number,
): number | undefined => {
  if (!Number.isFinite(count) || count <= 0) return undefined;

  const backwards = cycle.alternate && (Math.ceil(count) - 1) % 2 === 1;

  const onSet = Number.isInteger(count)
    ? backwards
      ? cycle.starts
      : cycle.ends
    : cycle.starts || cycle.ends;

  return onSet ? delay + count * duration : undefined;
};

// The times of every change an animation makes, in seconds, up to `until`. A cycle that repeats
// without alternating jumps back to its first frame where a stop at 0% or 100% sets a key, and
// the last run returns to the element's own values where its fill keeps no end and it ends on a
// frame a stop sets (round keys1: a fade-up from 0 played once was 2 changes, its end among them,
// where it ends on the element's own values).
//
// A run that fills backwards draws its first frame from the moment it is given, through its delay:
// the change into that frame is then at 0, the moment the element appears or its condition
// starts the run, not at the end of the delay (round keys2: four items that rise in turn, each
// held at its first frame by a backwards fill, were counted as jumping into it 60ms apart).
const timeline = (
  cycle: Cycle,
  duration: number,
  delay: number,
  count: number,
  until: number,
  holdsEnd: boolean,
  holdsStart: boolean,
): ReadonlyArray<number> => {
  const times: Array<number> = [];
  const cycles = Math.min(count, Math.ceil((until - Math.min(delay, 0)) / duration) + 1);

  for (let index = 0; index < cycles; index += 1) {
    const start = delay + index * duration;

    if (start > until) break;

    const each = cycleTimes(cycle, index, start, duration, count);

    times.push(
      ...(index === 0 && holdsStart && delay > 0
        ? each.map((time) => (Math.abs(time - delay) < 1e-9 ? 0 : time))
        : each),
    );

    // A run that fills none draws the element's own values through its delay, and jumps into its
    // first frame where it starts, after the element has appeared.
    if (index === 0 && cycle.starts && delay > 0 && !holdsStart) times.push(delay);
  }

  const ended = holdsEnd ? undefined : endChange(cycle, duration, delay, count);

  if (ended !== undefined && ended <= until) times.push(ended);

  // Two changes at one moment are one.
  return [
    ...new Set(times.flatMap((time) => (time >= 0 ? [Math.round(time * 1e9) / 1e9] : []))),
  ].sort((a, b) => a - b);
};

// The most changes in any window of one second.
const busiest = (times: ReadonlyArray<number>): number => {
  let most = 0;
  let from = 0;

  for (let to = 0; to < times.length; to += 1) {
    while ((times[to] ?? 0) - (times[from] ?? 0) >= 1 - 1e-9) from += 1;

    most = Math.max(most, to - from + 1);
  }

  return most;
};

// The changes the animations of one pseudo-element make in a place, in seconds over 3 seconds, and
// the duration the build cannot evaluate of one that repeats; `undefined` where it runs none or a
// scroll drives it.
const changesOf = (
  app: App,
  row: Row,
  pseudo: string,
  at: { readonly cell: Cell; readonly scope: Scope },
  schemes: Schemes,
):
  | {
      readonly times: ReadonlyArray<number>;
      readonly unknownDuration: string | undefined;
      readonly field: Field | undefined;
      readonly repeats: boolean;
      readonly staggered: boolean;
      readonly scrolled: boolean;
    }
  | undefined => {
  const names = fieldIn(row, pseudo, "animationName");
  const named = branchIn(names, at.cell)?.value;

  if (named === undefined) return undefined;

  // An animation a scroll drives changes as fast as the page is scrolled: one fling of the wheel
  // runs its whole timeline in well under a second, so it is counted as played in one second
  // (round c2 N22: 50 runs over a scroll blinked 12 times in 300px in three engines, the same
  // under reduced motion). WCAG 2.2 2.3.1 exempts no flash the reader starts.
  const driven = branchIn(fieldIn(row, pseudo, "animationTimeline"), at.cell)?.value;

  const scrolled =
    driven !== undefined && (known(() => resolved(at.scope, driven)) ?? "") !== "auto";

  const listed = (key: string, otherwise: string): ReadonlyArray<string> => {
    const tree = branchIn(fieldIn(row, pseudo, key), at.cell)?.value;

    return items(
      tree === undefined ? otherwise : (known(() => resolved(at.scope, tree)) ?? otherwise),
    );
  };

  const timed = branchIn(fieldIn(row, pseudo, "animationDuration"), at.cell)?.value;

  const durations =
    timed === undefined
      ? [0]
      : items(known(() => numeric(at.scope, timed)) ?? "unknown").map((each) =>
          evaluate(each, seconds),
        );

  const counts = listed("animationIterationCount", "1");
  const directions = listed("animationDirection", "normal");
  const delays = listed("animationDelay", "0s").map((each) => evaluate(each, seconds) ?? 0);
  const timings = listed("animationTimingFunction", "ease");
  const fills = listed("animationFillMode", "none");
  const times: Array<number> = [];
  let unknownDuration: string | undefined;
  let repeats = false;
  let staggered = false;

  framesOf(app, named).forEach((made, index) => {
    // Keyframes stated with `Motion.noFlash` are not counted: the author says they flash no area.
    if (made === undefined || noFlashOf(app.store, made.id) !== undefined) return;

    const cycles = counts[index % counts.length] ?? "1";
    const total = cycles === "infinite" ? Number.POSITIVE_INFINITY : Number(cycles);
    const time = scrolled ? 1 / total : durations[index % durations.length];

    if (scrolled && !Number.isFinite(total)) {
      unknownDuration ??= "a timeline a scroll drives, run an infinite number of times,";

      return;
    }

    if (time === undefined || !Number.isFinite(time)) {
      if (!(total <= 1)) unknownDuration ??= shownOf(timed ?? []);

      return;
    }

    if (time <= 0 || !(total > 0)) return;

    // A scroller's own timeline runs as its reader scrolls it, apart from what runs in time: it is
    // counted alone.
    repeats ||= total > 1 && !scrolled;

    const alternate = (directions[index % directions.length] ?? "").startsWith("alternate");
    const timing = timings[index % timings.length] ?? "ease";
    const delay = scrolled ? 0 : (delays[index % delays.length] ?? 0);

    // A run that changes later than it starts: by a delay, a stop between its ends, or steps.
    staggered ||=
      (!scrolled && delay > 0) ||
      (!scrolled && /\bsteps\(/.test(timing)) ||
      (!scrolled &&
        made.stops.some((stop) =>
          stop.stop.split(",").some((each) => {
            const offset = offsetOf(each.trim());

            return offset > 0 && offset < 100;
          }),
        ));
    const cycle = cycleOf(app, row, pseudo, at, made, timing, alternate, schemes);

    const fill = fills[index % fills.length] ?? "none";

    times.push(
      ...timeline(
        cycle,
        time,
        delay,
        total,
        Math.max(delay, 0) + 3,
        /^(?:forwards|both)$/.test(fill),
        /^(?:backwards|both)$/.test(fill),
      ),
    );
  });

  return { times, unknownDuration, field: names, repeats, staggered, scrolled };
};

// The changes of one cycle: by luminance where every timing is monotone and the build reads every
// value, and by the stops otherwise.
const cycleOf = (
  app: App,
  row: Row,
  pseudo: string,
  at: { readonly cell: Cell; readonly scope: Scope },
  made: Keyframes,
  timing: string,
  alternate: boolean,
  schemes: Schemes,
): Cycle => {
  const smooth =
    monotone(timing) &&
    made.stops.every((stop) =>
      stop.declarations.every(
        (declaration) =>
          declaration.property !== "animation-timing-function" ||
          monotone(shownOf(declaration.value)),
      ),
    );

  const lights = smooth ? lightCycle(app, row, pseudo, at, made, alternate, schemes) : undefined;

  return lights === undefined
    ? stopCycle(made, timing, alternate, ownAt(app, row, pseudo, at.cell, made))
    : evenCycle(lights, alternate);
};

/**
 * What a row changes in one preference of motion: the most in a second, the most after the moment
 * each run is given, and whether one changes at that moment. Rows that change as they appear
 * change together, at one moment, so the sum of the app counts that moment once (round keys2:
 * four items held at their first frame by a backwards fill, each rising in turn, were counted as
 * 8 changes in a second).
 */
interface Counted {
  readonly most: number;
  readonly later: number;
  readonly starts: boolean;
}

const uncounted: Counted = { most: 0, later: 0, starts: false };

const widened = (a: Counted, b: Counted): Counted => ({
  most: Math.max(a.most, b.most),
  later: Math.max(a.later, b.later),
  starts: a.starts || b.starts,
});

/** What a row's animations change in their busiest second, where they change something. */
interface Busiest {
  readonly most: number;
  /**
   * The most under reduced motion and where motion is welcome: the reader's preference is one
   * for the whole page, so the rows added up are read in the same one (round keys1: a spinner
   * at rest was added to fades that play under reduced motion in its place).
   */
  readonly calm: Counted;
  readonly moving: Counted;
  readonly repeats: boolean;
  /** Whether a run of it that plays once changes later than it starts (`changesOf`). */
  readonly staggered: boolean;
  /** Whether a scroll drives every run of it that changes: it is counted alone. */
  readonly alone: boolean;
  readonly said: string;
  readonly field: Field | undefined;
}

// What some changes of a row count in a second: the most, the most after the moment the runs are
// given, and whether one changes at that moment.
const countedOf = (times: ReadonlyArray<number>): Counted => {
  const sorted = [...times].sort((a, b) => a - b);

  return {
    most: busiest(sorted),
    later: busiest(sorted.filter((time) => time > 1e-9)),
    starts: sorted.some((time) => time <= 1e-9),
  };
};

/** What the flash count reads of a row: its own refusals, and its busiest second. */
interface Flashed {
  readonly failures: ReadonlyArray<Failure>;
  readonly busiest: Busiest | undefined;
}

// The changes of a row's animations in a place, its pseudo-elements' together: their times, the
// first field that changes, a duration the build cannot evaluate of one that repeats, and
// whether one that changes repeats.
const runsAt = (
  app: App,
  row: Row,
  pseudos: ReadonlyArray<string>,
  at: { readonly cell: Cell; readonly scope: Scope },
  schemes: Schemes,
) => {
  const times: Array<number> = [];
  let first: Field | undefined;
  let unknownDuration: string | undefined;
  let repeats = false;
  let staggered = false;
  let timed = false;

  for (const pseudo of pseudos) {
    const run = changesOf(app, row, pseudo, at, schemes);

    if (run === undefined) continue;

    times.push(...run.times);
    unknownDuration ??= run.unknownDuration;
    repeats ||= run.repeats && run.times.length > 0;
    staggered ||= run.staggered && run.times.length > 0;
    timed ||= !run.scrolled && run.times.length > 0;

    if (run.times.length > 0) first ??= run.field;
  }

  return { times, first, unknownDuration, repeats, staggered, alone: !timed };
};

/** The animations of a row, its pseudo-elements' among them, that flash more than 3 times a second. */
const flashes = (app: App, row: Row): Flashed => {
  const pseudos = pseudosOf(row).filter(
    (pseudo) => fieldIn(row, pseudo, "animationName") !== undefined,
  );

  if (pseudos.length === 0) return { failures: [], busiest: undefined };

  const keys = [
    "animationName",
    "animationDuration",
    "animationIterationCount",
    "animationDirection",
    "animationTimeline",
    "animationDelay",
    "animationTimingFunction",
    "animationFillMode",
  ];

  const fields = pseudos.flatMap((pseudo) =>
    keys.flatMap((key) => {
      const field = fieldIn(row, pseudo, key);

      return field === undefined ? [] : [field];
    }),
  );

  const found: Array<Failure> = [];
  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);
  const schemes = drawnUnder(app, on);
  let busiestAt: Omit<Busiest, "calm" | "moving"> | undefined;
  let calm = uncounted;
  let moving = uncounted;
  let anyRepeats = false;
  let anyStaggered = false;
  let allAlone = true;

  // Whether the row's cells part reduced motion from motion: where they do not, each is both.
  const byReduced = fields.some((field) =>
    field.branches.some((branch) =>
      branch.lits.some((literal) => literal.endsWith("@reduced-motion")),
    ),
  );

  for (const at of placesOf(app, row, fields, [], () => true)) {
    const { times, first, unknownDuration, repeats, staggered, alone } = runsAt(
      app,
      row,
      pseudos,
      at,
      schemes,
    );

    if (unknownDuration !== undefined && found.length === 0) {
      found.push({
        row,
        said: at.said,
        field: first ?? fieldIn(row, "", "animationName"),
        issue: `"animationDuration" is ${unknownDuration}, which the build cannot evaluate, and the animation repeats: its flashes are not counted. Give it a duration the build reads.`,
      });

      continue;
    }

    const here = countedOf(times);
    const { most } = here;
    const reduced = at.cell.has("@reduced-motion");

    if (!byReduced || reduced) calm = widened(calm, here);

    if (!byReduced || !reduced) moving = widened(moving, here);

    if (most > (busiestAt?.most ?? 0)) {
      busiestAt = { most, repeats, staggered, alone, said: at.said, field: first };
    }

    anyRepeats ||= repeats;
    anyStaggered ||= staggered;
    allAlone &&= alone;

    if (most < 8 || found.length > 0) continue;

    found.push({
      row,
      said: at.said,
      field: first,
      issue: `this animation can change ${most} times in a second (more than 3 flashes, WCAG 2.2 2.3.1): slow it, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.`,
    });
  }

  return {
    failures: found,
    busiest:
      busiestAt === undefined
        ? undefined
        : {
            ...busiestAt,
            calm,
            moving,
            repeats: anyRepeats,
            staggered: anyStaggered,
            alone: allAlone,
          },
  };
};

/**
 * The rows whose animations together can change 8 times in a second, where no row alone does:
 * an element that animates lies in another that animates, or beside it in one box, which the
 * build does not see. Each row whose animation repeats is counted, and each that plays once and
 * changes later than it starts (by a delay, a stop between its ends or steps), with the busiest
 * of the other rows that play once: five rows that flash once each, 200ms apart, drew 5 flashes in
 * a second in Chromium, Firefox and WebKit (round c2 N15). A row that plays once from its start
 * with no step changes as an element appears, as every other does.
 */
const flashesTogether = (
  counted: ReadonlyArray<{ readonly row: Row; readonly busiest: Busiest }>,
): ReadonlyArray<Failure> => {
  const under = counted.filter(({ busiest }) => busiest.most < 8 && !busiest.alone);
  const added = under.filter(({ busiest }) => busiest.repeats || busiest.staggered);
  const others = under.filter(({ busiest }) => !busiest.repeats && !busiest.staggered);

  // Each row's busiest second added up, beside the busiest of the others; or each row's changes
  // after the moment it is given, with the moment they all change together, as they appear,
  // counted once. Both bound what a second can hold, so the smaller is read.
  const totalIn = (world: "calm" | "moving"): number => {
    const most = Math.max(0, ...others.map(({ busiest }) => busiest[world].most));
    const each = added.reduce((sum, { busiest }) => sum + busiest[world].most, most);
    const starts = added.some(({ busiest }) => busiest[world].starts) ? 1 : 0;

    const apart = added.reduce(
      (sum, { busiest }) => sum + busiest[world].later,
      Math.max(most, starts),
    );

    return Math.min(each, apart);
  };

  const calmTotal = totalIn("calm");
  const total = Math.max(calmTotal, totalIn("moving"));

  if (added.length === 0 || total < 8) return [];

  // Under reduced motion the keyframes that play are the answers Motion.keyframes was given.
  const where =
    calmTotal >= total && calmTotal > totalIn("moving")
      ? "of the keyframes they play under reduced motion, the reduced answers of their Motion.keyframes"
      : "of their Motion.keyframes";

  return added.map(({ row, busiest }) => ({
    row,
    said: busiest.said,
    field: busiest.field,
    issue: `this animation ${busiest.repeats ? "repeats" : "changes after it starts"}, and with the app's others can change ${total} times in a second (more than 3 flashes, WCAG 2.2 2.3.1) where one element lies in another or beside it: the build adds up every row that repeats or is staggered, as it does not know which lie together. Slow them, or state flashes: Motion.noFlash({ because }) in the options ${where}.`,
  }));
};

// --- Patterned paint ---------------------------------------------------------------------------
//
// A pattern that moves flickers where its stripes pass: a repeating gradient translated, or its
// position animated, which the count of stops does not read. A row that paints a repeating
// gradient of 3 stops or more, or an image it repeats, and runs keyframes that move, is refused
// unless their keyframes state `Motion.noFlash`.

// The color stops of each repeating gradient a value paints: its arguments, less a direction, a
// shape or a position before them.
const repeatingStops = (text: string): ReadonlyArray<number> =>
  [...text.matchAll(/repeating-(?:linear|radial|conic)-gradient\(/gi)].map((found) => {
    let depth = 1;
    const args: Array<string> = [""];

    for (
      let index = (found.index ?? 0) + found[0].length;
      index < text.length && depth > 0;
      index += 1
    ) {
      const char = text[index] ?? "";

      if (char === "(") depth += 1;
      else if (char === ")") depth -= 1;

      if (depth === 0) break;

      if (char === "," && depth === 1) args.push("");
      else args[args.length - 1] += char;
    }

    const [first = ""] = args;

    const placed =
      /^\s*(?:to |at |from |in |circle|ellipse|closest|farthest|-?[\d.]+(?:deg|turn|rad|grad)\b)/.test(
        first,
      );

    return args.length - (placed ? 1 : 0);
  });

const patterned = (app: App, row: Row, pseudos: ReadonlyArray<string>): ReadonlyArray<Failure> => {
  const found: Array<Failure> = [];

  const fields = pseudos.flatMap((pseudo) =>
    ["backgroundImage", "backgroundRepeat", "animationName"].flatMap((key) => {
      const field = fieldIn(row, pseudo, key);

      return field === undefined ? [] : [field];
    }),
  );

  for (const at of placesOf(app, row, fields, [], () => true)) {
    const painted = pseudos.some((pseudo) => {
      const image = textIn(app, row, pseudo, "backgroundImage", at.cell) ?? "";
      const repeat = textIn(app, row, pseudo, "backgroundRepeat", at.cell) ?? "";

      return (
        repeatingStops(image).some((stops) => stops >= 3) ||
        (/\burl\(/i.test(image) && /\b(?:repeat|repeat-x|repeat-y|round|space)\b/.test(repeat))
      );
    });

    if (!painted) continue;

    for (const pseudo of pseudos) {
      const names = fieldIn(row, pseudo, "animationName");
      const named = branchIn(names, at.cell)?.value;

      if (named === undefined) continue;

      const moving = framesOf(app, named).filter(
        (made) =>
          made === undefined ||
          (noFlashOf(app.store, made.id) === undefined &&
            made.animates.some((key) => !isStill(key))),
      );

      if (moving.length === 0 || found.length > 0) continue;

      found.push({
        row,
        said: `${pseudo === "" ? "" : `${pseudo}, `}${at.said}`,
        field: names,
        issue: `this row paints a repeating pattern and runs keyframes that move it, which flickers where its stripes pass (WCAG 2.2 2.3.1): stop the pattern moving, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.`,
      });
    }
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
// `Css.fluid`'s value: clamp() of two literals of one unit zoom scales, the largest at most 2.5
// times the least, which zoom to 500% doubles at any width whatever the middle term is (S10).
const fluidSize = (tree: Tree): boolean => {
  const [first, ...rest] = tree;
  const last = rest.at(-1);

  if (first !== "clamp(" || last !== ")") return false;

  const text = tree.filter(Predicate.isString).join("");
  const found = /^clamp\((\d*\.?\d+)(px|rem|em|pt),.*,(\d*\.?\d+)(px|rem|em|pt)\)$/.exec(text);

  if (found === null || found[2] !== found[4]) return false;

  const [low, high] = [Number(found[1]), Number(found[3])];

  return low > 0 && high >= low && high <= 2.5 * low + 1e-9;
};

const sizeFails = (app: App, at: At, tree: Tree, what: string): string | undefined => {
  if (!readsWindow(app, tree) || fluidSize(tree)) return undefined;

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
    field.branches.some((branch) => readsWindow(app, branch.value)),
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

// A condition zoom moves the window across: a width, a height or a density of the viewport, and a
// size of a container. Zoom to 200% halves the window's width in CSS pixels and doubles its
// density, so a size branched by one is chosen again under zoom (round c3 Z1 to Z3).
const zoomMoved = (literal: string): boolean =>
  /^(?:@min-(?:width|height|resolution):|~min-(?:inline|block)-size\()/.test(atomOf(literal));

// What a factor of `zoom` or `scale` is, where the build reads it: a number or a percentage, the
// smaller of two axes.
const factorIn = (text: string | undefined): number | undefined => {
  if (text === undefined || /^(?:none|normal|reset)$/.test(text.trim())) return 1;

  const factors = text
    .trim()
    .split(/\s+/)
    .map((each) => {
      const found = /^(-?\d*\.?\d+(?:e-?\d+)?)(%?)$/.exec(each);

      return found === null ? undefined : Math.abs(Number(found[1])) / (found[2] === "%" ? 100 : 1);
    });

  return factors.some((factor) => factor === undefined)
    ? undefined
    : Math.min(...factors.flatMap((factor) => (factor === undefined ? [] : [factor])));
};

// What a factor of `rotate` is, where the build reads it: a turn in the plane, about z, keeps
// the size it draws; a turn about x, y or another axis draws it edge-on toward 0, by a factor a
// perspective around it changes, which the build does not read (round keys2 Z4: text turned 84deg
// about y in a narrow window was drawn at a tenth of its width at 200% and 500% zoom).
const rotateIn = (text: string | undefined): number | undefined => {
  const parts = (text ?? "none").trim().split(/\s+/);

  if (parts.length === 1) {
    return /^(?:none|0|-?(?:\d+\.?\d*|\.\d+)(?:deg|grad|rad|turn))$/.test(parts[0] ?? "")
      ? 1
      : undefined;
  }

  const axis = parts.slice(0, -1);

  if (axis.length === 1 && axis[0] === "z") return 1;

  return axis.length === 3 &&
    Number(axis[0]) === 0 &&
    Number(axis[1]) === 0 &&
    Number(axis[2]) !== 0
    ? 1
    : undefined;
};

// The CSS pixels a size keyword is drawn at, at a size of 16px: the least of Chromium's table and
// of CSS Fonts 4's ratios, and the larger (round keys1: medium beside xxx-large, 16px and 48px,
// was taken).
const keywordPx: ReadonlyMap<string, readonly [number, number]> = new Map([
  ["xx-small", [9, 9.6]],
  ["x-small", [10, 12]],
  ["small", [13, 14.23]],
  ["medium", [16, 16]],
  ["large", [18, 19.2]],
  ["x-large", [24, 24]],
  ["xx-large", [32, 32]],
  ["xxx-large", [48, 48]],
]);

// The least and the most CSS pixels a text size is at any width, where the build reads it:
// `Css.fluid`'s two bounds, or a size of no length of the viewport at both.
const sizeBounds = (at: At, tree: Tree | undefined): readonly [number, number] | undefined => {
  if (tree === undefined) return [16, 16];

  const text = known(() => numeric(at.scope, tree));

  if (text === undefined) return undefined;

  const keyword = keywordPx.get(text.trim());

  if (keyword !== undefined) return keyword;

  const fluid = /^clamp\((\d*\.?\d+)(px|rem|em|pt),.*,(\d*\.?\d+)(px|rem|em|pt)\)$/.exec(text);

  if (fluid !== null && viewportText.test(text)) {
    const low = Number(fluid[1]) * (worths.get(fluid[2] ?? "") ?? 1);
    const high = Number(fluid[3]) * (worths.get(fluid[4] ?? "") ?? 1);

    return [low, Math.max(low, high)];
  }

  const size = evaluate(text, sized(1280, 1));

  return size === undefined ? undefined : [size, size];
};

// Whether a text size is a share of the size around: an em, a percentage, a unit of the font
// around, or a keyword that takes its size. Where the size around is branched by the window too,
// the two multiply (round keys2 Z3: 1rem or 2.4rem around 1em or 2.4em, each within 2.5 times,
// drew text at 0.34 of its size at 200% zoom in Chromium and WebKit, 0.41 in Firefox).
const aroundIn = (at: At, tree: Tree | undefined): boolean => {
  if (tree === undefined) return false;

  const text = known(() => numeric(at.scope, tree)) ?? "";

  return /\d(?:em|ex|ch|cap|ic|lh)(?![a-z])|\d%|^(?:inherit|unset|revert|revert-layer|revert-rule)$/.test(
    text.trim(),
  );
};

// The least and the most size a row draws its text at, in each cell of the conditions zoom does
// not move and each theme: its size by its zoom, its scale and its transform, where the build
// reads each. A place of a factor it does not read is `unread`.
const drawnApart = (
  app: App,
  row: Row,
  size: Field | undefined,
  factors: ReadonlyArray<Factor>,
  framing: ReadonlyArray<Field>,
): Apart => {
  const drawn = new Map<string, Drawn>();
  let unread: At | undefined;
  let around: At | undefined;
  const sizeMoves = size?.branches.some((branch) => branch.lits.some(zoomMoved)) === true;

  for (const at of placesOf(
    app,
    row,
    fieldsOf([size, ...factors.map((factor) => factor.field), ...framing]),
    [],
    () => true,
  )) {
    const tree = branchIn(size, at.cell)?.value;
    const bounds = sizeBounds(at, tree);
    const times = factorsAt(app, row, at, factors, framing.length > 0);

    if (times === undefined || (bounds === undefined && sizeMoves)) unread ??= at;

    if (sizeMoves && aroundIn(at, tree)) around ??= at;

    if (bounds === undefined || times === undefined) continue;

    const kept = [...at.cell].filter((literal) => !zoomMoved(literal)).sort();
    const key = `${kept.join("&")}|${at.said.slice(cellText(at.cell).length)}`;
    const seen = drawn.get(key);
    const here: Drawn = { least: bounds[0] * times[0], most: bounds[1] * times[1], at };

    drawn.set(key, seen === undefined ? here : widest(seen, here));
  }

  return { drawn, unread, around };
};

/**
 * The sizes a row draws its text at, by the cell zoom does not move, a place it does not read,
 * and one where a size branched by the window is a share of the size around.
 */
interface Apart {
  readonly drawn: ReadonlyMap<string, Drawn>;
  readonly unread: At | undefined;
  readonly around: At | undefined;
}

/** A key that scales what a row draws, and how a value of it is read as a factor. */
interface Factor {
  readonly name: string;
  readonly field: Field | undefined;
  readonly read: (text: string | undefined) => number | undefined;
}

/** The least and the most size of a row's text across some places, and the place of the least. */
interface Drawn {
  readonly least: number;
  readonly most: number;
  readonly at: At;
}

const widest = (a: Drawn, b: Drawn): Drawn => ({
  least: Math.min(a.least, b.least),
  most: Math.max(a.most, b.most),
  at: b.least < a.least ? b.at : a.at,
});

// The least and the most product of a row's `zoom`, `scale` and `transform` in a place, or
// `undefined` where one is not read. Where its animations are `framed`, each frame they hold it
// in sets the keys it sets over the row's own (`framesShown`).
const factorsAt = (
  app: App,
  row: Row,
  at: At,
  factors: ReadonlyArray<Factor>,
  framed: boolean,
): readonly [number, number] | undefined => {
  const own = (field: Field | undefined): string | undefined => {
    const tree = branchIn(field, at.cell)?.value;

    return tree === undefined ? undefined : (known(() => numeric(at.scope, tree)) ?? "?");
  };

  const held = framed
    ? framesShown(app, (id) => fieldIn(row, "", id), at.cell, at.scope, scalingFramed)
    : [];

  if (isUnheld(held)) return undefined;

  const products = (held.length === 0 ? [new Map<string, string>()] : held).map((frame) => {
    let times: number | undefined = 1;

    for (const { name, field, read } of factors) {
      const factor = read(frame.get(name) ?? own(field));

      times = factor === undefined || times === undefined ? undefined : times * factor;
    }

    return times;
  });

  if (products.some((times) => times === undefined)) return undefined;

  const all = products.flatMap((times) => (times === undefined ? [] : [times]));

  return [Math.min(...all), Math.max(...all)];
};

// Where a row of a pseudo-element, or the element, is read.
const placeText = (pseudo: string, at: At): string =>
  `${pseudo === "" ? "" : `${pseudo}, `}${at.said}`;

/**
 * A text size, a zoom or a scale branched by a condition zoom moves the window across, whose
 * branches draw the text more than 2.5 times apart: at zoom 5 the size is at least 5 times the
 * least branch, which is twice the most only where the most is within 2.5 times (S10). Each
 * branch doubles alone, and zoom chooses another: `1rem`, and `0.25rem` in a window under 64rem,
 * is drawn at 20px in a window 1280px wide at 500% (round c3 Z1 to Z3, drawn in Chromium, Firefox
 * and WebKit at the same size at 100% and 200%). Branches by any other condition are read apart.
 */
const zoomBranched = (app: App, row: Row, pseudo: string): ReadonlyArray<Failure> => {
  const size = fieldIn(row, pseudo, "fontSize");

  // Round keys1 P4: a transform of scale(0.2) in a window under 60rem drew text at 0.4 times its
  // size at 200% zoom in Chromium, Firefox and WebKit, where the same branch of `scale` was
  // refused.
  const factors: ReadonlyArray<Factor> = [
    { name: "zoom", field: fieldIn(row, "", "zoom"), read: factorIn },
    { name: "scale", field: fieldIn(row, "", "scale"), read: factorIn },
    { name: "transform", field: fieldIn(row, "", "transform"), read: transformOf },
    { name: "rotate", field: fieldIn(row, "", "rotate"), read: rotateIn },
  ];

  // Round keys1 P5: keyframes held at a scale of 0.2 in a window under 60rem, and none above,
  // drew text at 0.4 times its size at 200% zoom in three engines. Animations branched by such a
  // condition are read by the frames they hold the element in; ones that are not scale every
  // branch alike.
  const animations = fieldsOf(
    [
      "animationName",
      "animationDuration",
      "animationDelay",
      "animationIterationCount",
      "animationDirection",
      "animationFillMode",
      "animationTimeline",
      "animationTimingFunction",
      "animationPlayState",
    ].map((key) => fieldIn(row, "", key)),
  );

  const moving = (field: Field): boolean =>
    field.branches.some((branch) => branch.lits.some(zoomMoved));

  const framing = pseudo === "" && animations.some(moving) ? animations : [];
  const fields = fieldsOf([size, ...factors.map((factor) => factor.field)]);

  if (!fields.some(moving) && framing.length === 0) return [];

  const { drawn, unread, around } = drawnApart(app, row, size, factors, framing);

  const keys = [
    ...(size === undefined ? [] : ['"fontSize"']),
    ...factors.flatMap(({ name, field }) => (field === undefined ? [] : [`"${name}"`])),
    ...(framing.length === 0 ? [] : ["the keyframes of animations"]),
  ];

  const branched = [...fields, ...framing].find(moving);

  if (around !== undefined) {
    return [
      {
        row,
        said: placeText(pseudo, around),
        field: size,
        issue: `"fontSize" branched by a width, a height or a density of the window, or a size of a container, is a share of the size around (an em, a percentage, or inherit), which may be branched by the window too: the two multiply, so zoom up to 500% may not bring the text to twice its size (WCAG 2.2 1.4.4). Write the size in rem, px or pt, or branch it by a condition zoom does not move.`,
      },
    ];
  }

  if (unread !== undefined) {
    return [
      {
        row,
        said: placeText(pseudo, unread),
        field: branched,
        issue: `${keys.join(" and ")} branched by a width, a height or a density of the window, or a size of a container, scale the text by a factor the build does not read, so it cannot know that zoom up to 500% brings the text to twice its size (WCAG 2.2 1.4.4). Write the factor as a number, a scale(), a translate() or a turn in the plane, or branch by a condition zoom does not move.`,
      },
    ];
  }

  for (const { least, most, at } of drawn.values()) {
    if (most <= 2.5 * least + 1e-9) continue;

    return [
      {
        row,
        said: placeText(pseudo, at),
        field: branched,
        issue: `${keys.join(" and ")} branched by a width, a height or a density of the window, or a size of a container, draw the text from ${pixels(least)} to ${pixels(most)}, more than 2.5 times apart: zoom moves the window across the condition, so zoom up to 500% may not bring the text to twice its size (WCAG 2.2 1.4.4). Keep every branch within 2.5 times of the others, or branch by a condition zoom does not move.`,
      },
    ];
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
      placeIn(element, first.field),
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
  const flashed = new Map<string, Flashed>();
  const counted = new Map<Row, { readonly element: Drawable; readonly busiest: Busiest }>();

  const own = drawables.flatMap((element) => {
    const rows = element.rowsOf(() => true);

    const parts = rows.map((row) => ({ row, pseudos: pseudosOf(row) }));

    const keyOf = (row: Row, pseudos: ReadonlyArray<string>, keys: ReadonlyArray<string>): string =>
      pseudos
        .map(
          (pseudo) =>
            `${pseudo}|${keys
              .map((key) => {
                const field = fieldIn(row, pseudo, key);

                return field === undefined ? "" : idOf(field);
              })
              .join(",")}`,
        )
        .join(";");

    return [
      ...refused(
        element,
        root,
        parts.flatMap(({ row, pseudos }) => [
          ...(pseudos.some((pseudo) => fieldIn(row, pseudo, "animationName") !== undefined)
            ? flashedOf(
                flashed,
                row,
                keyOf(row, pseudos, [
                  "animationName",
                  "animationDuration",
                  "animationIterationCount",
                  "animationDirection",
                  "animationTimeline",
                  "animationDelay",
                  "animationTimingFunction",
                  "animationFillMode",
                  "opacity",
                  ...colorKeys,
                ]),
                () => flashes(app, row),
                (busiest) => {
                  if (!counted.has(row)) counted.set(row, { element, busiest });
                },
              )
            : []),
          ...(pseudos.some((pseudo) => fieldIn(row, pseudo, "backgroundImage") !== undefined)
            ? patterned(app, row, pseudos)
            : []),
        ]),
        (fields) => (at) => new Flashes({ ...fields, ...at }),
      ),
      ...refused(
        element,
        root,
        parts.flatMap(({ row, pseudos }) =>
          pseudos.flatMap((pseudo) => {
            const found = unzoomable(app, row, pseudo);

            return found.length > 0 ? found : zoomBranched(app, row, pseudo);
          }),
        ),
        (fields) => (at) => new Unzoomable({ ...fields, ...at }),
      ),
    ];
  });

  const entries = [...counted].map(([row, { element, busiest }]) => ({ row, element, busiest }));
  const together = flashesTogether(entries);

  return [
    ...own,
    ...together.flatMap((failure) => {
      const element = counted.get(failure.row)?.element;

      return element === undefined
        ? []
        : refused(element, root, [failure], (fields) => (at) => new Flashes({ ...fields, ...at }));
    }),
  ];
};

// The refusals of a row's flashes, read once for rows of the same fields and themes, and its
// busiest second given to `count`.
const flashedOf = (
  seen: Map<string, Flashed>,
  row: Row,
  key: string,
  read: () => Flashed,
  count: (busiest: Busiest) => void,
): ReadonlyArray<Failure> => {
  const full = `${key}|${themesKey(row)}`;
  const known = seen.get(full) ?? read();

  seen.set(full, known);

  if (known.busiest !== undefined) count(known.busiest);

  return known.failures.map((failure) => ({ ...failure, row }));
};
