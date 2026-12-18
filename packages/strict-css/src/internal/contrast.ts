// The build's check of contrast. After every style module of an app has run, it reads what each
// element the build can draw puts its text on: every exported look, and every row of every
// recipe, compounds among them. For each it takes every cell of the conditions its colors read
// that `cond.ts` does not prove never holds, the app's schemes unless the row pins `colorScheme`,
// the combinations of themes its tokens can inherit, and, where
// its own fill lets what is under it show, every surface it may lie on. Each pair of ink and
// fill is held to WCAG 2.2's ratio at the worst 8-bit rounding (`color.ts`).
//
// Only the compiler imports this module (test/boundary.test.ts): no page, no view and no style
// module loads it.

import type { Field } from "./branches.ts";
import type { Slot } from "./look.ts";
import type { Exported, Holder } from "./serialize.ts";
import type { Keyframes, OverrideMade, Store } from "./store.ts";
import type { Tree } from "./value.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { evaluate, items, seconds, type Units } from "./calc.ts";
import {
  colorOf,
  hex,
  isNamedColor,
  over,
  painted,
  Unknown,
  worst,
  type Painted,
  type Rgba,
} from "./color.ts";
import { excludes, inconsistent } from "./cond.ts";
import {
  ContainerCapability,
  FocusUnseen,
  LowContrast,
  SchemeUndrawn,
  SurfaceMisdrawn,
  Unresolved,
  Unstated,
  type Contrasted,
  type Owed,
  type Placed,
} from "./errors.ts";
import { authorFrame } from "./frames.ts";
import { shownToken } from "./group-id.ts";
import { lookIn, overrideIn, placedAs, stackOf } from "./look.ts";
import { markPaints, paintOf } from "./paint.ts";
import { keyOfPart } from "./part.ts";
import { drawnRows, recipeIn, type Row } from "./recipe.ts";
import { madeKeyframes } from "./registry.ts";
import { both, type Scheme, type Schemes } from "./schemes.ts";
import {
  bySite,
  fileOf,
  sameField,
  surfacesOf,
  unknownName,
  unnamed,
  type Made,
} from "./statement.ts";
import { Ref } from "./value.ts";

/** A surface as the check reads it, with what a sentence names it by: its label and module. */
export type Surface = Made & { readonly shown: string };

// --- What the build can draw -------------------------------------------------------------------

/** An element the build can draw: an exported look, or an exported recipe's rows. */
export interface Drawable {
  readonly module: string;
  /** The export, with the path inside it: `surface.raised`. */
  readonly path: string;
  readonly rows: ReadonlyArray<Row>;
  /** Its rows that differ in the slots `wanted` keeps, for the build's other checks. */
  readonly rowsOf: (wanted: (id: string) => boolean) => ReadonlyArray<Row>;
  /**
   * What a caller's override sets, read for the themes it makes alone: the element it is drawn
   * on is not known, and every element that reads the group is read under them.
   */
  readonly themes?: ReadonlyArray<Row>;
  /** What it draws whatever its props: a look's slots, or a recipe's base. */
  readonly base?: ReadonlyMap<string, Slot> | undefined;
  /** The look or recipe itself, whose classes the audit's manifest names. */
  readonly value?: object | undefined;
  /** A caller's override: its classes, which the audit's manifest names. */
  readonly override?: string | undefined;
  /** For overrides joined to a recipe's rows: the recipe, which a sentence names after them. */
  readonly over?: Drawable | undefined;
  /**
   * For overrides joined to a recipe's rows: the overrides, the wrapper's own first and the
   * caller's last, as a view composes them. A refusal of the joined rows is placed at the
   * caller's, where it is written, unless the field it fails at is one of theirs.
   */
  readonly overrides?: ReadonlyArray<Drawable> | undefined;
  /**
   * Of an override, the other exports of its text: one text made twice is one override to the
   * build, and a sentence names each export of it.
   */
  readonly aliases?: ReadonlyArray<Drawable> | undefined;
  /**
   * Of overrides joined to a recipe's rows: the rows the audit reads, every row of the recipe with
   * the overrides' slots `wanted` keeps laid over it.
   */
  readonly joinedRowsOf?: ((wanted: (id: string) => boolean) => ReadonlyArray<Row>) | undefined;
}

// The keys the check reads, besides the tokens a row themes and the placeholder's own.
const keysRead = new Set([
  ...markPaints.keys(),
  "fillOpacity",
  "strokeOpacity",
  ...Array.from(markPaints.values()).flat(),
  "color",
  "WebkitTextFillColor",
  "backgroundColor",
  "backgroundImage",
  "opacity",
  "filter",
  "mixBlendMode",
  "backdropFilter",
  "forcedColorAdjust",
  "colorScheme",
  "fontSize",
  "fontWeight",
  "fontSizeAdjust",
  "position",
  "zoom",
  "scale",
  "transform",
  "backgroundClip",
  "display",
  "animationName",
  "animationFillMode",
  "animationDirection",
  "animationIterationCount",
  "animationPlayState",
  "animationDelay",
  // A recipe's rows keep these too: the frames a run holds an element in are chosen by its
  // duration, timeline and timing function (round keys2: a recipe's rows read every run as one
  // of 0s on the document's clock).
  "animationDuration",
  "animationTimeline",
  "animationTimingFunction",
  "contrast",
  "on",
  "surface",
  "outlineStyle",
  "outlineColor",
  "outlineWidth",
  "outlineOffset",
  "halo",
  "focus",
  "clipPath",
  "maskImage",
  "maskClip",
  "maskComposite",
  "maskMode",
  "maskOrigin",
  "maskPosition",
  "maskRepeat",
  "maskSize",
  "translate",
  "rotate",
  "offsetPath",
]);

const placeholder = "::placeholder.";

// The keys that change the colors an element draws after they are painted, and what each is
// where it changes nothing.
const effects = ["filter", "mixBlendMode", "backdropFilter"] as const;

const idle: Readonly<Record<(typeof effects)[number], string>> = {
  filter: "none",
  mixBlendMode: "normal",
  backdropFilter: "none",
};

// A shadow behind what an element draws, which changes none of its colors.
const shadows = /drop-shadow\((?:[^()]|\([^()]*\))*\)/g;

// What leaves a surface of one color as it is under `backdropFilter`: a blur, and a shadow.
const blurs = /(?:blur|drop-shadow)\((?:[^()]|\([^()]*\))*\)|\bnone\b/g;

// Whether a value of `filter` or `mixBlendMode` leaves the colors as they are painted: a filter
// of shadows alone does.
const isIdle = (id: (typeof effects)[number], text: string | undefined): boolean =>
  text !== undefined &&
  (text === idle[id] || (id === "filter" && text.replace(shadows, "").trim() === ""));

const wanted = (id: string): boolean =>
  keysRead.has(id) ||
  id.startsWith("--") ||
  (id.startsWith("::") && keysRead.has(id.slice(id.lastIndexOf(".") + 1))) ||
  id.startsWith(placeholder);

// What a value is to the check: an element, or data to read on into.
const drawableOf = (module: string, path: string, value: Holder | ReadonlyArray<Exported>) => {
  const held = lookIn(value);

  // A look that reads a fact of a part is drawn by a recipe alone, whose rows are read.
  if (held !== undefined) {
    const rows = [{ chosen: {}, slots: held.slots }];

    return held.reads.length === 0
      ? { module, path, rows, rowsOf: () => rows, base: held.slots, value }
      : null;
  }

  const drawn = recipeIn(value)?.drawn;

  if (drawn === undefined) return undefined;

  const rowsOf = drawnRows(drawn);

  return {
    module,
    path,
    rows: rowsOf(wanted),
    rowsOf,
    base: drawn.rules.find((rule) => rule.axes.length === 0)?.drawn({})?.slots,
    value,
  };
};

// The members of data the walk enters: a list's items and a plain record's fields.
const membersOf = (
  value: Holder | ReadonlyArray<Exported>,
): ReadonlyArray<readonly [string, Exported]> => {
  // A hole in a list is no member: `flatMap` passes over it.
  if (Array.isArray(value)) {
    return value.flatMap((item: Exported, index) => [[`[${index}]`, item] as const]);
  }

  const prototype: unknown = Reflect.getPrototypeOf(value);
  const authored = Object.keys(value).some((key) => key.startsWith("~strict-css/"));

  return (prototype === Object.prototype || prototype === null) && !authored
    ? Object.entries(value).map(([name, member]) => [`.${name}`, member])
    : [];
};

const isHeld = (value: Exported): value is Holder | ReadonlyArray<Exported> =>
  Predicate.isObjectOrArray(value);

/**
 * The elements a module's exports can draw, each once: an object two exports hold is the first
 * one's.
 */
export const drawablesOf = (
  module: string,
  exported: Holder,
  seen: WeakSet<object>,
): ReadonlyArray<Drawable> => {
  const out: Array<Drawable> = [];

  const walk = (value: Exported, path: string, depth: number): void => {
    const override = Predicate.isString(value) ? overrideIn(value) : undefined;

    if (Predicate.isString(value) && override !== undefined) {
      const slots = new Map(override.map((slot) => [slot.id, slot] as const));

      out.push({
        module,
        path,
        rows: [],
        rowsOf: () => [],
        themes: [{ chosen: {}, slots }],
        override: value,
      });

      return;
    }

    if (!isHeld(value) || seen.has(value) || depth > 8) return;

    seen.add(value);

    const drawn = drawableOf(module, path, value);

    if (drawn !== undefined) {
      if (drawn !== null) out.push(drawn);

      return;
    }

    for (const [step, member] of membersOf(value)) walk(member, `${path}${step}`, depth + 1);
  };

  for (const [name, value] of Object.entries(exported)) walk(value, name, 0);

  return out;
};

/**
 * Each element once, across modules: a look or a recipe two modules export, as a barrel's
 * `export *` does, is named by the module it was made in, where a refusal of it is placed (round
 * leftovers1: `strict-css check` said one refusal twice, under the barrel and under the module,
 * and `vite build` named the barrel). Where no module of them made it, the first is kept.
 */
export const oneEach = (drawables: ReadonlyArray<Drawable>): ReadonlyArray<Drawable> => {
  const groups = new Map<object | string, Array<Drawable>>();
  const order: Array<object | string> = [];

  for (const drawable of drawables) {
    const key =
      drawable.value ??
      (drawable.override === undefined ? drawable : `override:${drawable.override}`);

    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, [drawable]);
      order.push(key);
    } else group.push(drawable);
  }

  return order
    .map((key) => {
      const group = groups.get(key) ?? [];
      const [first] = group;
      const slot = first?.base?.values().next().value;
      const made = placeOfField(slot?.field).file;

      const kept =
        group.find((drawable) => made !== undefined && drawable.module === made) ?? first;

      const aliases = group.filter((drawable) => drawable !== kept && drawable.path !== kept?.path);

      // An override's other exports, which a sentence names beside it (round contracts1: a
      // refusal named an export of another component made of the same look).
      return kept?.override !== undefined && aliases.length > 0 ? { ...kept, aliases } : kept;
    })
    .flatMap((drawable) => (drawable === undefined ? [] : [drawable]));
};

// The rows of callers' overrides, each read as an element of its own (`withOverrides`).
const overrideRows = new WeakSet<Row>();

/** Whether a row is a caller's override, read as an element of its own (`withOverrides`). */
export const joined = (row: Row): boolean => overrideRows.has(row);

const asOverride = (row: Row): Row => {
  overrideRows.add(row);

  return row;
};

// A caller's override read as an element of its own, over what an element lies on by default,
// as its own fields draw it: a color, an opacity, a fill, a ring (round c1 C4: a color an
// override set on a white surface was taken and drawn at 1.16:1). What the build reads of an
// override of a key no recipe of the app has: it does not know where the override is drawn.
const alone = (drawable: Drawable): Drawable => ({
  ...drawable,
  rows: (drawable.themes ?? []).map((row) => asOverride({ ...row })),
  rowsOf: (keep: (id: string) => boolean) =>
    (drawable.themes ?? []).map((row) =>
      asOverride({
        chosen: {},
        slots: new Map([...row.slots].filter(([id]) => keep(id))),
      }),
    ),
});

// The fields of overrides laid over a recipe's rows: a refusal at one is placed there, and at
// any other field of a joined row at the caller's override (`refusedOf`).
const overFields = new WeakSet<Field>();

// A field of an override laid over a row's: its branches after the row's, so that of the
// branches that hold in a cell the override's is the last, which `pick` takes, as the override's
// layer wins over the recipe's in the stylesheet wherever one of its rules applies.
const laid = (under: Slot | undefined, over: Slot): Slot => {
  overFields.add(over.field);

  if (under === undefined) return over;

  const field: Field = {
    branches: [...under.field.branches, ...over.field.branches],
    reads: [...new Set([...under.field.reads, ...over.field.reads])],
  };

  placedAs(field, over.field);
  overFields.add(field);

  return { ...over, field };
};

// A row with the slots of some overrides laid over its own.
const rowUnder = (row: Row, overs: ReadonlyArray<ReadonlyMap<string, Slot>>): Row => {
  const slots = new Map(row.slots);

  for (const over of overs) {
    for (const [id, slot] of over) slots.set(id, laid(slots.get(id), slot));
  }

  return { chosen: row.chosen, slots };
};

// The class keys an override sets: of each class, the letters before its id.
const classKeys = (text: string): ReadonlyArray<string> =>
  text.split(" ").flatMap((name) => /^O([A-Za-z]+)\d/.exec(name)?.[1] ?? []);

// The sets of overrides a view can draw on one element of a key: each alone, and each made for a
// contract `Part.narrow` made with every set of others of the key that set only keys that
// contract narrowed and none in common, as `Override.compose(own, given)` joins a wrapper's own
// with a caller's made for that contract (its types refuse any other `given`). An override made
// for two narrowed contracts of the key is joined by each narrowing apart: a view composes it
// with the overrides of one wrapper (round contracts1: one look made for two wrappers was read
// with the own overrides of both).
const composable = (
  store: Store,
  key: string,
  overrides: ReadonlyArray<Drawable>,
): ReadonlyArray<ReadonlyArray<Drawable>> =>
  overrides.flatMap((given) => {
    const narrowings = [...(store.overrideKeys.get(given.override ?? "")?.get(key) ?? [])].filter(
      (narrowing) => narrowing !== "",
    );

    const out: Array<ReadonlyArray<Drawable>> = [[given]];

    for (const narrowing of narrowings) {
      const narrowed = new Set(narrowing.split(" "));

      const owns = overrides.filter((other) => {
        const keys = classKeys(other.override ?? "");

        return other !== given && keys.length > 0 && keys.every((each) => narrowed.has(each));
      });

      const walk = (from: number, chosen: ReadonlyArray<Drawable>, taken: ReadonlySet<string>) => {
        for (let index = from; index < owns.length; index++) {
          const own = owns[index];

          if (own === undefined) continue;

          const keys = classKeys(own.override ?? "");

          if (keys.some((each) => taken.has(each))) continue;

          const grown = [...chosen, own];

          out.push([...grown, given]);
          walk(index + 1, grown, new Set([...taken, ...keys]));
        }
      };

      walk(0, [], new Set());
    }

    // One set reached by two narrowings is read once.
    const seen = new Set<string>();

    return out.filter((set) => {
      const id = set.map((each) => each.override ?? "").join("\n");

      if (seen.has(id)) return false;

      seen.add(id);

      return true;
    });
  });

/**
 * S12: each exported override is read over every row of every recipe of the key of the
 * contract it was made for, alone and with each other override of the key it can be composed
 * with, as the element it is drawn on draws it: its fill under the recipe's text color, its color
 * on the recipe's fill. The types pass an override only to a recipe of its key (`Part.Key`), so
 * these are the elements an app can draw with it. An override of a key no recipe of the app has
 * is read as an element of its own (`alone`).
 */
export const withOverrides = (
  store: Store,
  drawables: ReadonlyArray<Drawable>,
): ReadonlyArray<Drawable> => {
  const recipesBy = new Map<string, Array<Drawable>>();

  for (const drawable of drawables) {
    const part = drawable.value === undefined ? undefined : recipeIn(drawable.value)?.part;
    const key = part === undefined ? undefined : keyOfPart(part);

    if (key !== undefined) recipesBy.set(key, [...(recipesBy.get(key) ?? []), drawable]);
  }

  const keysOf = (drawable: Drawable): ReadonlyArray<string> =>
    drawable.override === undefined ? [] : madeKeys(store, drawable.override);

  const overridesBy = new Map<string, Array<Drawable>>();

  for (const drawable of drawables) {
    for (const key of keysOf(drawable).filter((each) => recipesBy.has(each))) {
      overridesBy.set(key, [...(overridesBy.get(key) ?? []), forKey(store, drawable, key)]);
    }
  }

  const laidOver = [...overridesBy].flatMap(([key, overrides]) =>
    composable(store, key, overrides).flatMap((set) =>
      (recipesBy.get(key) ?? []).map((recipe): Drawable => {
        const [first] = set;
        const overs = set.map((each) => each.themes?.[0]?.slots ?? new Map<string, Slot>());

        // A set read for some keys alone: one of its overrides that sets none of them changes
        // no row the set's others do not, and is read without it.
        const rowsFor = (keep: (id: string) => boolean, joined = false) => {
          const selected = overs.map((over) => new Map([...over].filter(([id]) => keep(id))));

          if (!joined && selected.some((over) => over.size === 0)) return [];

          return recipe.rowsOf(keep).map((row) => rowUnder(row, selected));
        };

        return {
          module: first?.module ?? recipe.module,
          path: set.map((each) => each.path).join(" with "),
          rows: rowsFor(wanted),
          rowsOf: rowsFor,
          over: recipe,
          overrides: set,
          joinedRowsOf: (keep) => rowsFor(keep, true),
        };
      }),
    ),
  );

  // An override read alone for each key of it no recipe of the pass has, once per set of
  // statements: where its other keys' recipes are joined, these are drawn somewhere else.
  const lone = (drawable: Drawable): ReadonlyArray<Drawable> => {
    const keys = keysOf(drawable);

    if (keys.length === 0) return [alone(drawable)];

    const seen = new Set<string>();

    return keys
      .filter((key) => !recipesBy.has(key))
      .flatMap((key) => {
        const statements = madeFor(store, drawable.override ?? "", key)?.statements ?? "";

        if (seen.has(statements)) return [];

        seen.add(statements);

        return [alone(forKey(store, drawable, key))];
      });
  };

  return [
    ...drawables.flatMap((drawable) =>
      drawable.themes === undefined || drawable.rows.length > 0 ? [drawable] : lone(drawable),
    ),
    ...laidOver,
  ];
};

// The keys an override's text was made for in the pass, in the order first made. A dev server
// withdraws a module's with the module, so a key an edited module no longer gives is gone.
const madeKeys = (store: Store, text: string): ReadonlyArray<string> => [
  ...new Set((store.overrideStatements.get(text) ?? []).map((made) => made.key)),
];

// The override of a text as made for one key, the first by place: two made for one key that
// state apart are refused (`OverridesAlike`), so each is the key's.
const madeFor = (store: Store, text: string, key: string): OverrideMade | undefined =>
  (store.overrideStatements.get(text) ?? []).filter((made) => made.key === key).sort(bySite)[0];

/**
 * An exported override as the build reads it for one key: the slots it was made with for that
 * key, whose statements may be another key's apart (round contracts2: a close button's corner and
 * a badge's, of one look, lie on two surfaces), and of the exports of its text those of the
 * modules that made it for the key (round contracts2: a refusal over a button named an export
 * made for a chip). Where no module of the exports made it, each is named.
 */
const forKey = (store: Store, drawable: Drawable, key: string): Drawable => {
  const text = drawable.override ?? "";
  const made = madeFor(store, text, key);

  if (made === undefined) return drawable;

  const modules = new Set(
    (store.overrideStatements.get(text) ?? []).flatMap((each) =>
      each.key === key ? [each.module ?? fileOf(each)] : [],
    ),
  );

  const exports = [{ ...drawable, aliases: undefined }, ...(drawable.aliases ?? [])];
  const mine = exports.filter((each) => modules.has(each.module));
  const [kept = drawable, ...aliases] = mine.length > 0 ? mine : exports;

  return {
    ...kept,
    aliases: aliases.length > 0 ? aliases : undefined,
    themes: [{ chosen: {}, slots: new Map(made.slots.map((slot) => [slot.id, slot] as const)) }],
  };
};

// --- Cells -------------------------------------------------------------------------------------

/** A cell: the literals that hold, of those the fields read. */
export type Cell = ReadonlySet<string>;

export const atomOf = (literal: string): string =>
  literal.startsWith("!") ? literal.slice(1) : literal;

export const holds = (lits: ReadonlyArray<string>, cell: Cell): boolean =>
  lits.every((literal) =>
    literal.startsWith("!") ? !cell.has(literal.slice(1)) : cell.has(literal),
  );

export const isPageLiteral = (literal: string): boolean => /^!?@/.test(literal);

const cellsCache = new Map<string, ReadonlyArray<Cell>>();

const apartCache = new Map<string, boolean>();

const apart = (a: string, b: string): boolean => {
  const key = `${a}\n${b}`;
  const known = apartCache.get(key);

  if (known !== undefined) return known;

  const found = excludes([a], [b]);

  apartCache.set(key, found);

  return found;
};

// What `inconsistent` finds that two literals alone do not: two scopes, a place no child is at,
// places past what a type compares.
const together = /^!?(?:~scope\(|:nth-)/;

/**
 * Every cell of some literals that can hold: a literal that holds and one that does not, each,
 * with what `cond.ts` proves never holds left out. A literal is tried against the ones chosen
 * before it, and a whole cell once more where two literals alone cannot say.
 */
export const cellsOf = (atoms: ReadonlyArray<string>): ReadonlyArray<Cell> => {
  const key = atoms.join("\n");
  const known = cellsCache.get(key);

  if (known !== undefined) return known;

  const out: Array<Cell> = [];
  const chosen: Array<string> = [];

  const leaf = (): void => {
    if (chosen.some((literal) => together.test(literal)) && inconsistent(chosen) !== undefined) {
      return;
    }

    out.push(new Set(chosen.filter((literal) => !literal.startsWith("!"))));
  };

  const walk = (index: number): void => {
    const atom = atoms[index];

    if (atom === undefined) return leaf();

    for (const literal of [`!${atom}`, atom]) {
      if (chosen.some((other) => apart(literal, other))) continue;

      chosen.push(literal);
      walk(index + 1);
      chosen.pop();
    }
  };

  walk(0);
  cellsCache.set(key, out);

  return out;
};

/** A field's value in a cell: of the branches that hold, the last, which says most. */
const pickedBranch = (field: Field | undefined, cell: Cell) => {
  if (field === undefined) return undefined;

  for (let i = field.branches.length - 1; i >= 0; i--) {
    const branch = field.branches[i];

    if (branch !== undefined && holds(branch.lits, cell)) return branch;
  }

  return undefined;
};

export const pick = (field: Field | undefined, cell: Cell): Tree | undefined =>
  pickedBranch(field, cell)?.value;

// --- Values ------------------------------------------------------------------------------------

/** Why a value cannot be known at build. */
class Unresolvable extends Data.TaggedError("Unresolvable")<{ readonly reason: string }> {}

export const unresolvable = (reason: string): never => {
  throw new Unresolvable({ reason });
};

/** A value as an author reads it: tokens by their names. */
export const shownOf = (tree: Tree): string => {
  const text = tree
    .map((piece) => {
      if (Predicate.isString(piece)) return piece;

      if (Ref.$is("Var")(piece)) return piece.id;

      if (Ref.$is("Fact")(piece)) {
        return `var(${piece.name.startsWith("--") ? piece.name : `--${piece.name}`})`;
      }

      if (Ref.$is("Rule")(piece) && piece.kind === "function") return "<a custom function>";

      return Ref.$is("Dynamic")(piece) ? `the dynamic ${piece.name}` : piece._tag;
    })
    .join("");

  return text.length > 120 ? `${text.slice(0, 117)}...` : text;
};

/** What a token is in one cell, scheme and theme: its tree, or `undefined` for its default. */
type Tokens = (id: string) => Tree | undefined;

export interface Scope {
  readonly store: Store;
  readonly cell: Cell;
  /** The row's own themes, exact. */
  readonly own: ReadonlyMap<string, Field>;
  /** The themes chosen for what the row does not set, and a surface's. */
  readonly env: Tokens;
}

const defaultOf = (scope: Scope, id: string): Tree => {
  const variable = scope.store.variables.get(id);

  if (variable === undefined) {
    return unresolvable(`the token ${id}, which no style module of the build made`);
  }

  let found = variable.steps[0]?.value ?? [];

  variable.steps.forEach((step, index) => {
    const lits = variable.lits?.[index];

    if (index > 0 && lits !== undefined && holds(lits, scope.cell)) found = step.value;
  });

  return found;
};

export const tokenOf = (scope: Scope, id: string): Tree =>
  pick(scope.own.get(`--${id}`), scope.cell) ?? scope.env(id) ?? defaultOf(scope, id);

// What each scope resolved, by the tree: a scope is one cell, one choice of themes and one
// surface, so a tree is one text in it.
const resolvedIn = new WeakMap<Scope, Map<Tree, string | Unresolvable>>();

const pieceText = (scope: Scope, piece: Tree[number], depth: number): string => {
  if (Predicate.isString(piece)) return piece;

  if (Ref.$is("Var")(piece)) return resolved(scope, tokenOf(scope, piece.id), depth + 1);

  if (Ref.$is("Fact")(piece)) {
    return unresolvable(
      `var(${piece.name.startsWith("--") ? piece.name : `--${piece.name}`}), which the part writes when the page runs`,
    );
  }

  return Ref.$is("Dynamic")(piece)
    ? unresolvable(`the dynamic property ${piece.name}, which the view gives`)
    : unresolvable(`a value of the kind ${piece._tag}`);
};

/** A value as CSS text with every token put in, or `Unresolvable`. */
export function resolved(scope: Scope, tree: Tree, depth = 0): string {
  if (tree === unresolvedTheme)
    return unresolvable("an inherited theme whose token references cannot be resolved");

  if (tree.length === 1 && Predicate.isString(tree[0]) && depth <= 32) return tree[0];

  let cache = resolvedIn.get(scope);

  if (cache === undefined) {
    cache = new Map();
    resolvedIn.set(scope, cache);
  }

  const known = cache.get(tree);

  if (known instanceof Unresolvable) throw known;

  if (known !== undefined) return known;

  try {
    if (depth > 32) unresolvable("tokens that read each other past 32 steps");

    const text =
      tree.length === 1 && tree[0] !== undefined
        ? pieceText(scope, tree[0], depth)
        : tree.map((piece) => pieceText(scope, piece, depth)).join("");

    cache.set(tree, text);

    return text;
  } catch (cause) {
    if (cause instanceof Unresolvable) cache.set(tree, cause);

    throw cause;
  }
}

/** What a function gives, or `undefined` where it meets what the build cannot know. */
export const known = <A>(run: () => A): A | undefined => {
  try {
    return run();
  } catch (cause) {
    if (cause instanceof Unresolvable) return undefined;

    throw cause;
  }
};

/** What a function gives, or the reason the build cannot know it. */
const attempt = <A>(run: () => A): A | Unresolvable => {
  try {
    return run();
  } catch (cause) {
    if (cause instanceof Unresolvable) return cause;

    throw cause;
  }
};

const colors = new Map<string, Rgba | Unresolvable>();

// A color from its text, in a scheme: `currentColor` where `current` says.
const colorFrom = (text: string, scheme: "light" | "dark", current?: Rgba): Rgba => {
  const key = `${scheme}|${current?.join(",") ?? ""}|${text}`;
  const found = colors.get(key);

  if (found instanceof Unresolvable) throw found;

  if (found !== undefined) return found;

  try {
    const made = colorOf(text, { scheme, token: () => undefined, current });

    colors.set(key, made);

    return made;
  } catch (cause) {
    const refused = new Unresolvable({
      reason: cause instanceof Unknown ? cause.reason : String(cause),
    });

    colors.set(key, refused);

    throw refused;
  }
};

/**
 * Whether a color draws nothing: `transparent`, and any color of alpha 0 (`#0000`,
 * `alpha(from #0068d6 / 0)`). Chromium draws the browser's ring in the outline's color, so each
 * takes it away as `transparent` does.
 */
export const isClear = (text: string): boolean =>
  /^transparent$/i.test(text.trim()) || known(() => colorFrom(text, "light")[3]) === 0;

const isWide = (text: string): boolean =>
  /^(?:inherit|unset|revert|revert-layer|initial|currentcolor)$/i.test(text.trim());

// A number of `opacity`, or `Unresolvable`.
const opacityOf = (text: string): number => {
  const found = /^(-?[\d.]+(?:e-?\d+)?)(%?)$/.exec(text.trim());

  if (found === null) return unresolvable(`the opacity ${text}`);

  return Math.min(1, Math.max(0, Number(found[1]) / (found[2] === "%" ? 100 : 1)));
};

// The sizes of the keywords of an absolute size, in CSS pixels, at the engines' 16px medium.
const keywords = new Map([
  ["xx-small", 9],
  ["x-small", 10],
  ["small", 13],
  ["medium", 16],
  ["large", 18],
  ["x-large", 24],
  ["xx-large", 32],
  ["xxx-large", 48],
]);

const units = new Map([
  ["px", 1],
  ["rem", 16],
  ["pt", 4 / 3],
]);

// The arguments of a call, split at its commas outside parentheses.
const argumentsOf = (inner: string): ReadonlyArray<string> => {
  const out: Array<string> = [];
  let depth = 0;
  let from = 0;

  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index];

    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      out.push(inner.slice(from, index));
      from = index + 1;
    }
  }

  return [...out, inner.slice(from)];
};

// The least size of text in CSS pixels, where the build can say: 1rem is 16px, a point 4/3 of a
// pixel, and `medium` 16px. `clamp()` is never below its first argument, and `max()` never below
// any of its own.
const pixelsOf = (text: string | undefined): number | undefined => {
  const trimmed = text?.trim().toLowerCase() ?? "";
  const keyword = keywords.get(trimmed);

  if (keyword !== undefined) return keyword;

  const found = /^([\d.]+)(px|rem|pt)$/.exec(trimmed);

  if (found !== null) return Number(found[1]) * (units.get(found[2] ?? "") ?? Number.NaN);

  const call = /^(clamp|max)\((.*)\)$/.exec(trimmed);

  if (call === null) return undefined;

  const terms = argumentsOf(call[2] ?? "");

  if (call[1] === "clamp") return terms.length === 3 ? pixelsOf(terms[0]) : undefined;

  const least = terms.flatMap((term) => pixelsOf(term) ?? []);

  return least.length === 0 ? undefined : Math.max(...least);
};

// A weight the build can read: `bolder` is 400 over a parent of 100 to 349, so it is not bold.
const weightOf = (text: string | undefined): number =>
  text === "bold" ? 700 : Number(text ?? "400") || 400;

// --- Forced colors -----------------------------------------------------------------------------

const systemNames = new Set(
  [
    "AccentColor",
    "AccentColorText",
    "ActiveText",
    "ButtonBorder",
    "ButtonFace",
    "ButtonText",
    "Canvas",
    "CanvasText",
    "Field",
    "FieldText",
    "GrayText",
    "Highlight",
    "HighlightText",
    "LinkText",
    "Mark",
    "MarkText",
    "SelectedItem",
    "SelectedItemText",
    "VisitedText",
  ].map((name) => name.toLowerCase()),
);

/** The pairs of system colors forced colors keep apart: an ink and the fill it is made for. */
const pairs: ReadonlyArray<readonly [ink: string, fill: string]> = [
  ["CanvasText", "Canvas"],
  ["LinkText", "Canvas"],
  ["VisitedText", "Canvas"],
  ["ActiveText", "Canvas"],
  ["FieldText", "Field"],
  ["ButtonText", "ButtonFace"],
  ["HighlightText", "Highlight"],
  ["SelectedItemText", "SelectedItem"],
  ["MarkText", "Mark"],
  ["AccentColorText", "AccentColor"],
];

export const systemOf = (text: string): string | undefined =>
  systemNames.has(text.trim().toLowerCase()) ? text.trim() : undefined;

const authorColor = /#|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

// Whether a color is the user's alone under forced colors: system colors, and mixes of them
// with no color of the author's.
export const isUsers = (text: string): boolean =>
  !authorColor.test(text) &&
  text
    .split(/[^a-z-]+/i)
    .every((word) => !isNamedColor(word) || systemNames.has(word.toLowerCase()));

// A ratio is the same both ways: the fill of a pair drawn on its ink is the pair.
const paired = (ink: string, fill: string): boolean =>
  pairs.some(([a, b]) =>
    [
      [a, b],
      [b, a],
    ].some(
      ([x = "", y = ""]) =>
        x.toLowerCase() === ink.toLowerCase() && y.toLowerCase() === fill.toLowerCase(),
    ),
  );

export const pointer = new Set([":hover", ":active", "@hover"]);

/**
 * Whether a value of `forcedColorAdjust` keeps the author's colors under forced colors: `none`,
 * and `preserve-parent-color`, which is `none` for every key but a color the element inherits
 * (CSS Color Adjustment 1). White on white of Canvas under it in Chromium, Firefox and WebKit
 * (scratchpad/verify-b3-contrast PP2).
 */
export const keepsColors = (text: string): boolean =>
  text === "none" || text === "preserve-parent-color";

// The states of an element that hold on what holds it as well: the pointer on an element is on
// each element around it, and a focus inside an element is `:focus-within` of each around it.
const carried: ReadonlyArray<readonly [ReadonlyArray<string>, string]> = [
  [[":hover"], ":hover"],
  [[":active"], ":active"],
  [[":focus", ":focus-visible", ":focus-within", ":has(:focus-visible)"], ":focus-within"],
];

const surfaceAtoms = new WeakMap<Surface, ReadonlyArray<string>>();

const cellsByElement = new WeakMap<Surface, WeakMap<Cell, ReadonlyArray<Cell>>>();

const surfaceCellsCache = new WeakMap<Surface, Map<string, ReadonlyArray<Cell>>>();

/**
 * The cells a surface is drawn in while what lies on it is in `cell`: the page's literals of
 * `cell`, and each state of the surface's own element. A state of the surface is its element's,
 * not the one of what lies on it of the same name: a card darker under the pointer is so where
 * the pointer is on the card's padding and not on its caption (scratchpad/verify-b3-contrast
 * H2). What lies on it in a state the surface is in too holds only with that state.
 */
export const surfaceCells = (surface: Surface, cell: Cell): ReadonlyArray<Cell> => {
  let byCell = cellsByElement.get(surface);
  const existing = byCell?.get(cell);

  if (existing !== undefined) return existing;

  if (byCell === undefined) {
    byCell = new WeakMap();
    cellsByElement.set(surface, byCell);
  }

  const atoms =
    surfaceAtoms.get(surface) ??
    [
      ...new Set(
        [surface.fill, surface.ink, ...surface.themes.values()].flatMap((field) =>
          field.branches.flatMap((branch) =>
            branch.lits.flatMap((literal) => (isPageLiteral(literal) ? [] : [atomOf(literal)])),
          ),
        ),
      ),
    ].sort();

  surfaceAtoms.set(surface, atoms);

  const page = [...cell].filter(isPageLiteral).sort();

  const needed = carried.flatMap(([from, to]) =>
    atoms.includes(to) && from.some((literal) => cell.has(literal)) ? [to] : [],
  );

  const key = `${page.join("&")}|${needed.join("&")}`;
  const cache = surfaceCellsCache.get(surface) ?? new Map<string, ReadonlyArray<Cell>>();
  const known = cache.get(key);

  surfaceCellsCache.set(surface, cache);

  if (known !== undefined) {
    byCell.set(cell, known);

    return known;
  }

  const made =
    atoms.length === 0
      ? [new Set(page)]
      : cellsOf(atoms)
          .filter((own) => needed.every((literal) => own.has(literal)))
          .map((own) => new Set([...page, ...own]));

  cache.set(key, made);
  byCell.set(cell, made);

  return made;
};

// What a sentence says of a surface's own state: nothing at rest.
const surfaceState = (cell: Cell): string => {
  const own = [...cell].filter((literal) => !isPageLiteral(literal)).sort();

  return own.length === 0 ? "" : ` under its own ${own.join(" and ")}`;
};

// --- The app -----------------------------------------------------------------------------------

/** A theme of a group as one alternative: its tokens' fields, by `--group.name`. */
export interface Theme {
  readonly fields: ReadonlyMap<string, Field>;
  /** Where it was made, for a sentence. */
  readonly at: string | undefined;
}

/** What an app makes, which every element is read against. */
export interface App {
  readonly store: Store;
  /** The schemes the app draws: what every pair is read in. */
  readonly schemes: Schemes;
  /** The grounds and regions. */
  readonly surfaces: ReadonlyArray<Surface>;
  /**
   * What an element that names no `on` may lie on: the grounds and regions, less those whose
   * pair under forced colors is not drawn on Canvas (X3b). What lies on one names it.
   */
  readonly defaults: ReadonlyArray<Surface>;
  /** The own surfaces: a control's fill, which an element lies on where its `on` names it. */
  readonly owns: ReadonlyArray<Surface>;
  /** Each group's themes, by the group's name. */
  readonly themes: ReadonlyMap<string, ReadonlyArray<Theme>>;
  /** The groups whose themes reach no other element: `Token.local` and `Token.consts`. */
  readonly closed: ReadonlySet<string>;
  /** The groups of grounds: a surface sets them. */
  readonly grounds: ReadonlySet<string>;
  /**
   * The tokens the surfaces' fills and inks read: what lies on a surface is read under each
   * theme of them, with the surface, so a theme of the page's palette is read where it lies.
   */
  readonly underneath: ReadonlySet<string>;
}

export const groupOf = (id: string): string => id.slice(0, id.indexOf("."));

/** Whether a row is a `Surface.decor`'s element: it holds no text. */
export const isDecor = (row: Row): boolean =>
  row.slots.get("surface")?.field.branches[0]?.value[0] === unnamed.decor;

/** Whether a row is taken out of the flow in some cell: `absolute`, `fixed` or `sticky`. */
export const isPositioned = (row: Row): boolean =>
  (row.slots.get("position")?.field.branches ?? []).some((branch) =>
    branch.value.some((piece) => piece === "absolute" || piece === "fixed" || piece === "sticky"),
  );

// What a row names in `on`, where it names something.
const onOf = (row: Row): ReadonlyArray<string> | undefined =>
  row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);

/** The region a row is the element of, where it draws one: a ground's or `Surface.make`'s. */
export const regionOf = (app: App, row: Row): Surface | undefined => {
  const named = row.slots.get("surface")?.field.branches[0]?.value[0];

  return named === undefined ? undefined : app.surfaces.find((each) => each.id === named);
};

// The groups of some tokens a theme elsewhere may set: no element's own, no page's, no ground's.
export const openGroups = (app: App, ids: ReadonlySet<string>): ReadonlyArray<string> =>
  [
    ...new Set(
      [...ids].flatMap((id) => {
        const group = groupOf(id);

        return app.closed.has(group) || app.grounds.has(group) ? [] : [group];
      }),
    ),
  ].sort();

const valuesOf = (field: Field | undefined): ReadonlyArray<Tree> =>
  field?.branches.map((branch) => branch.value) ?? [];

// The trees a token may take: the row's own theme, its default, each theme of its group, and,
// for a ground's, every surface's.
const takenBy = (app: App, own: ReadonlyMap<string, Field>, id: string): ReadonlyArray<Tree> => [
  ...valuesOf(own.get(`--${id}`)),
  ...(app.store.variables.get(id)?.steps.map((step) => step.value) ?? []),
  ...(app.themes.get(groupOf(id)) ?? []).flatMap((theme) => valuesOf(theme.fields.get(`--${id}`))),
  ...(app.grounds.has(groupOf(id))
    ? app.surfaces.flatMap((surface) =>
        [surface.fill, surface.ink, ...surface.themes.values()].flatMap(valuesOf),
      )
    : []),
];

// Every token a tree reads, through the defaults and themes it may take.
export const tokensIn = (
  app: App,
  trees: ReadonlyArray<Tree>,
  own: ReadonlyMap<string, Field>,
): Set<string> => {
  const found = new Set<string>();
  const queue = [...trees];

  while (queue.length > 0) {
    for (const piece of queue.pop() ?? []) {
      if (Predicate.isString(piece) || !Ref.$is("Var")(piece) || found.has(piece.id)) continue;

      found.add(piece.id);
      queue.push(...takenBy(app, own, piece.id));
    }
  }

  return found;
};

// The page literals of every value a token may take: they are part of the cell.
export const literalsOf = (app: App, tokens: ReadonlySet<string>): ReadonlyArray<string> =>
  [...tokens].flatMap((id) => [
    ...(app.store.variables.get(id)?.lits ?? []).flat(),
    ...(app.themes.get(groupOf(id)) ?? []).flatMap((theme) =>
      (theme.fields.get(`--${id}`)?.branches ?? []).flatMap((branch) =>
        branch.lits.filter(isPageLiteral),
      ),
    ),
  ]);

// The trees a foreign theme's field gives in a cell: of the branches whose literals of the page
// hold, the last of each set of the element's own literals. An element's state of the element
// the theme is set on is not this one's: each is a value the theme may give.
const foreignOf = (field: Field, cell: Cell): ReadonlyArray<Tree> => {
  const by = new Map<string, Tree>();

  for (const branch of field.branches) {
    const page = branch.lits.filter(isPageLiteral);
    const state = branch.lits.filter((literal) => !isPageLiteral(literal));

    if (holds(page, cell)) by.set(state.join("&"), branch.value);
  }

  return [...by.values()];
};

/** One choice of themes for the groups an element reads and does not set. */
export interface Choice {
  readonly tokens: ReadonlyMap<string, Tree>;
  readonly said: string;
}

// The choices one theme adds to one choice: a value of each field it gives in the cell.
const withTheme = (
  choice: Choice,
  fields: ReadonlyArray<readonly [string, Field]>,
  cell: Cell,
  said: string,
): ReadonlyArray<Choice> => {
  let expanded: Array<Map<string, Tree>> = [new Map(choice.tokens)];

  for (const [slot, field] of fields) {
    const values = foreignOf(field, cell);

    if (values.length === 0) continue;

    expanded = expanded.flatMap((tokens) =>
      values.map((value) => new Map([...tokens, [slot.slice(2), value]])),
    );
  }

  return expanded.map((tokens) => ({ tokens, said: `${choice.said}${said}` }));
};

// The themes of a group an element may meet: of those that set a token it reads, one each.
const themesRead = (
  app: App,
  group: string,
  read: ReadonlySet<string>,
): ReadonlyArray<readonly [ReadonlyArray<readonly [string, Field]>, Theme]> => {
  const seen = new Set<string>();

  return (app.themes.get(group) ?? []).flatMap((theme) => {
    // A theme of tokens the element does not read draws it as their defaults do.
    const fields = [...theme.fields].filter(([slot]) => read.has(slot.slice(2)));
    const key = JSON.stringify(fields.map(([slot, field]) => [slot, field.branches]));

    if (fields.length === 0 || seen.has(key)) return [];

    seen.add(key);

    return [[fields, theme] as const];
  });
};

// How a branch names a theme it is read under, by its group's label and its place; `sharedTheme`
// reads it back.
const themeSaid = (group: string, at: string | undefined): string =>
  `, under the theme of ${shownToken(group)} made at ${at ?? "an unknown place"}`;

const themeIn = /under the theme of ([\w-]+) made at (\S+:\d+:\d+|an unknown place)/g;

/**
 * A line that names the theme most of some refusals fail under, where two or more do: one color
 * a theme sets reaches every element that reads its token, and the build refuses each element
 * apart (round a11y examples: one refused color of a brand was 129 refusals and named no theme).
 * `undefined` where no theme is in two refusals.
 */
export const sharedTheme = (refusals: ReadonlyArray<object>): string | undefined => {
  const counts = new Map<string, number>();

  for (const refusal of refusals) {
    const branch =
      Predicate.hasProperty(refusal, "branch") && Predicate.isString(refusal.branch)
        ? refusal.branch
        : "";

    // A theme once a refusal, though a branch may name it beside another group's.
    for (const theme of new Set(
      [...branch.matchAll(themeIn)].map(([, group, at]) => `${group} made at ${at}`),
    )) {
      counts.set(theme, (counts.get(theme) ?? 0) + 1);
    }
  }

  const [most] = [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));

  return most === undefined || most[1] < 2
    ? undefined
    : `${most[1]} of the ${refusals.length} refusals fail under the theme of ${most[0]}: each reads a color that theme sets, so look at its colors first.`;
};

// A declaration on an ancestor inherits the computed value of var(). Substitute the
// references together, before a descendant can change the palette they read.
const inherited = (app: App, cell: Cell, outer: Choice, inner: Choice): Choice => {
  const tokens = new Map([...outer.tokens, ...inner.tokens]);
  let depth = 0;

  const scope: Scope = {
    store: app.store,
    cell,
    own: new Map(),
    env: (id) => {
      const found = tokens.get(id);

      if (found !== undefined) depth = Math.max(depth, inheritedDepth.get(found) ?? 0);

      return found;
    },
  };

  const computed = new Map(tokens);

  for (const [id, tree] of inner.tokens) {
    if (!tree.some((piece) => !Predicate.isString(piece) && Ref.$is("Var")(piece))) continue;

    depth = 0;
    const value = attempt(() => resolved(scope, tree));

    // Two themes can feed a calculation back into itself on successive ancestors.
    // Apply the same depth limit as resolved() and refuse an unbounded expansion.
    if (value instanceof Unresolvable || depth >= 32 || value.length > 32768) {
      computed.set(id, unresolvedTheme);
    } else {
      const captured = [value];
      inheritedDepth.set(captured, depth + 1);
      computed.set(id, captured);
    }
  }

  return { tokens: computed, said: outer.said + inner.said };
};

const unresolvedTheme: Tree = [];

const inheritedDepth = new WeakMap<Tree, number>();

// A nearer theme replaces only the tokens it sets. Visit each distinct set of inherited
// values once, even when several orders of nesting give the same result.
const themeCache = new WeakMap<App, Map<string, ReadonlyArray<Choice>>>();

export const choicesOf = (
  app: App,
  groups: ReadonlyArray<string>,
  cell: Cell,
  read: ReadonlySet<string>,
): ReadonlyArray<Choice> => {
  const cache = themeCache.get(app) ?? new Map<string, ReadonlyArray<Choice>>();
  const key = JSON.stringify([groups, [...read].sort(), [...cell].filter(isPageLiteral).sort()]);
  const knownChoices = cache.get(key);

  if (knownChoices !== undefined) return knownChoices;

  const choices = nestedThemes(app, groups, cell, read);

  cache.set(key, choices);
  themeCache.set(app, cache);

  return choices;
};

const nestedThemes = (
  app: App,
  groups: ReadonlyArray<string>,
  cell: Cell,
  read: ReadonlySet<string>,
): ReadonlyArray<Choice> => {
  const emptyChoice: Choice = { tokens: new Map(), said: "" };

  const themes = groups.flatMap((group) =>
    themesRead(app, group, read).flatMap(([fields, theme]) =>
      withTheme(emptyChoice, fields, cell, themeSaid(group, theme.at)),
    ),
  );

  const choices = [emptyChoice];
  const seen = new Set(["[]"]);

  for (const outer of choices) {
    for (const inner of themes) {
      const choice = inherited(app, cell, outer, inner);
      const key = JSON.stringify([...choice.tokens].sort(([a], [b]) => a.localeCompare(b)));

      if (seen.has(key)) continue;

      seen.add(key);
      choices.push(choice);
    }
  }

  return choices;
};

// The option as a refusal names it.
const optionText = (schemes: Schemes): string => `the option schemes is ${JSON.stringify(schemes)}`;

// The schemes a value of `color-scheme` draws an element in, or `undefined` for a keyword that
// takes the parent's. `normal` and `only light` are the light scheme: with no
// `<meta name="color-scheme">` the engines draw `normal` light.
const namedSchemes = (value: string): Schemes | undefined => {
  const words = value.trim().split(/\s+/);

  if (["inherit", "unset", "revert", "revert-layer"].some((word) => words.includes(word))) {
    return undefined;
  }

  const named = both.filter((scheme) => words.includes(scheme));

  return named.length === 0 ? ["light"] : named;
};

/**
 * The schemes what lies on `on` may be drawn in: those the app draws, and the scheme of each
 * surface it may lie on that holds another, a region of one scheme in an app of the other.
 */
export const drawnUnder = (app: App, on: ReadonlyArray<string> | undefined): Schemes =>
  both.filter(
    (scheme) =>
      app.schemes.includes(scheme) ||
      app.surfaces.some(
        (surface) =>
          surface.scheme === scheme &&
          (on === undefined || on.includes(unknownName) || on.includes(surface.id)),
      ),
  );

/** The schemes an element is read in, and whether it holds fewer than it may be drawn in. */
interface InSchemes {
  readonly schemes: ReadonlyArray<Scheme>;
  readonly pinned: boolean;
}

// The schemes an element is drawn in. One that sets no scheme follows what it lies on: the
// app's schemes, and a surface's of another. One that sets a scheme is drawn in it alone; a
// scheme it names outside the app's is refused by itself (`schemeRefusals`) and read in none
// here, but a surface's own is read, as what lies on it is.
const schemesOf = (
  app: App,
  scheme: string | undefined,
  on: ReadonlyArray<string> | undefined,
  surface: boolean,
): InSchemes => {
  const drawn = drawnUnder(app, on);
  const named = scheme === undefined ? undefined : namedSchemes(scheme);

  if (named === undefined) return { schemes: drawn, pinned: false };

  const schemes = drawn.filter(
    (each) => named.includes(each) && (surface || app.schemes.includes(each)),
  );

  return { schemes, pinned: schemes.length < drawn.length };
};

const cellTexts = new WeakMap<Cell, string>();

export const cellText = (cell: Cell): string => {
  const found = cellTexts.get(cell);

  if (found !== undefined) return found;

  const text =
    cell.size === 0
      ? "at rest"
      : `under ${[...cell]
          .sort()
          .map((literal) =>
            literal === "@forced-colors" ? "@media (forced-colors: active)" : literal,
          )
          .join(" and ")}`;

  cellTexts.set(cell, text);

  return text;
};

export const rowText = (row: Row): string => {
  const named = Object.entries(row.chosen).filter(([, value]) => value !== "undefined");

  return named.length === 0
    ? ""
    : ` { ${named
        .map(([name, value]) =>
          value === "true" || value === "false" ? `${name}: ${value}` : `${name}: "${value}"`,
        )
        .join(", ")} }`;
};

const ratioText = (ratio: number): string => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;

const opaque = (color: Painted): boolean => color.low[3] >= 1;

// --- Reading an element ------------------------------------------------------------------------

/** One pair that fails in one row and cell. */
interface Found {
  readonly row: Row;
  readonly branch: string;
  readonly pair: string;
  readonly verdict: string;
  readonly field: Field | undefined;
  /** What answers it, where a statement of what the color draws does not. */
  readonly fix?: string | undefined;
}

/** One pair whose ratio reads a value the build cannot know. */
interface Unknowns {
  readonly row: Row;
  readonly branch: string;
  readonly pair: string;
  readonly unknown: string;
  readonly field: Field | undefined;
  /** What to write instead, where the refusal's own words do not say it. */
  readonly fix?: string;
}

/** What the check found of one element. */
interface Verdicts {
  readonly low: Array<Found>;
  /** Where an element that takes focus draws nothing (F3). */
  readonly unseen: Array<{
    readonly row: Row;
    readonly branch: string;
    readonly issue: string;
    readonly field: Field | undefined;
  }>;
  readonly unknown: Array<Unknowns>;
  readonly unstated: Array<{
    readonly row: Row;
    readonly where: string;
    readonly field: Field;
    /** The wide keyword the color is, where the row sets one. */
    readonly wide?: string | undefined;
  }>;
}

/** What one row draws a pair with: its fields, the tokens they read and the cells they hold in. */
interface RowRead {
  readonly mark: string | undefined;
  readonly app: App;
  readonly row: Row;
  readonly pseudo: string;
  readonly verdicts: Verdicts;
  readonly fieldAt: (id: string) => Field | undefined;
  readonly ink: Field | undefined;
  /** The element's fill, or a placeholder's element's, which lies under it. */
  readonly paint: Field | undefined;
  readonly image: Field | undefined;
  readonly opacity: Field | undefined;
  readonly ownOpacity: Field | undefined;
  readonly paintOpacity: Field | undefined;
  readonly own: ReadonlyMap<string, Field>;
  readonly on: ReadonlyArray<string> | undefined;
  /**
   * The row is positioned in some cell (`absolute`, `fixed`, `sticky`) and names no `on`: it is
   * read over `Surface.unknown`, and text with no opaque fill of its own there is refused.
   */
  readonly positioned: boolean;
  readonly groups: ReadonlyArray<string>;
  /** The groups a size reads: text is large where it is so under each of their themes. */
  readonly sizeGroups: ReadonlyArray<string>;
  /** Every token the colors and the size read, and the surfaces' fills and inks. */
  readonly read: ReadonlySet<string>;
  readonly readsGround: boolean;
}

/** One cell of a row, as far as it does not depend on the theme or the scheme. */
interface CellRead extends RowRead {
  readonly cell: Cell;
  readonly base: Scope;
  readonly forced: boolean;
  readonly stated: string;
  readonly inkTree: Tree | undefined;
  readonly paintTree: Tree | undefined;
  readonly underTree: Tree | undefined;
  /** No fill or image of its own is under its text: `display: contents`, or one clipped to it. */
  readonly boxless: boolean;
  readonly inkUnknown: boolean;
  readonly schemes: ReadonlyArray<Scheme>;
  /** The row holds one scheme for itself and what is inside it, of the two it may be drawn in. */
  readonly pinned: boolean;
  readonly needed: number;
  readonly what: string;
  readonly paintsShown: string;
  /** The opacity keyframes hold the element at, in place of its own. */
  readonly frameOpacity?: Tree | undefined;
}

const fieldsOf = (fields: ReadonlyArray<Field | undefined>): ReadonlyArray<Field> =>
  fields.flatMap((field) => (field === undefined ? [] : [field]));

const treesOf = (fields: ReadonlyArray<Field>): ReadonlyArray<Tree> => fields.flatMap(valuesOf);

// --- A registered token under a scheme apart from the root's ----------------------------------

// Whether a registered token may hold `light-dark()` where it is set: in its default, a theme of
// it, or a token either reads. A registered token is computed where it is set and inherited as
// computed, so its `light-dark()` is resolved in the scheme of the root, or of the element its
// theme is on, and not of the element that draws it.
const frozenIn = (app: App, id: string): boolean => {
  const variable = app.store.variables.get(id);

  if (variable?.syntax === undefined || variable.local) return false;

  const trees = takenBy(app, new Map(), id);

  return [
    ...trees,
    ...[...tokensIn(app, trees, new Map())].flatMap((each) => takenBy(app, new Map(), each)),
  ].some((tree) =>
    tree.some((piece) => Predicate.isString(piece) && piece.includes("light-dark(")),
  );
};

// Where a row may be drawn in a scheme the root is not in at once: on a surface of one scheme,
// or under a `colorScheme` of its own in an app of both. `<html>` is the root.
const apartOf = (app: App, row: Row): string | undefined => {
  const apart = (scheme: Scheme): boolean => app.schemes.some((each) => each !== scheme);
  const surface = regionOf(app, row);

  if (surface !== undefined) {
    return surface.scheme !== undefined && apart(surface.scheme)
      ? `${surface.scheme} scheme, the surface ${surface.shown}`
      : undefined;
  }

  if (pageOf(app, row) !== undefined) return undefined;

  const held = (row.slots.get("colorScheme")?.field.branches ?? []).flatMap(
    (branch) => namedSchemes(wordsOf(app.store, branch.value)) ?? [],
  );

  const pinned = held.find((scheme) => held.every((each) => each === scheme) && apart(scheme));

  if (pinned !== undefined) return `${pinned} scheme, under its colorScheme ${pinned}`;

  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);

  const region = app.surfaces.find(
    (surface) =>
      surface.scheme !== undefined &&
      apart(surface.scheme) &&
      (on === undefined || on.includes(unknownName) || on.includes(surface.id)),
  );

  return region?.scheme === undefined
    ? undefined
    : `${region.scheme} scheme, on the surface ${region.shown}`;
};

// A row drawn apart from the root's scheme that reads a registered token whose `light-dark()` is
// resolved where it is set: the engines draw the root's half there. A label of
// `light-dark(#171717, #ededed)` was #171717 on a dark region's black, 1.17:1, in Chromium,
// Firefox and WebKit on either system (scratchpad/verify-s2-schemes region-engines). A token the
// row sets itself is computed on it, in its own scheme.
const readRegistered = (app: App, row: Row, verdicts: Verdicts): void => {
  const where = apartOf(app, row);

  if (where === undefined) return;

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  for (const [key, { field }] of row.slots) {
    if (key === "on" || key === "surface") continue;

    const id = [...tokensIn(app, valuesOf(field), own)].find(
      (each) => !own.has(`--${each}`) && frozenIn(app, each),
    );

    if (id === undefined) continue;

    verdicts.unknown.push({
      row,
      branch: where,
      pair: `${key} ${shownOf(field.branches[0]?.value ?? [])}`,
      unknown: `the registered token ${id}, which is computed where it is set and inherited as computed: its Css.lightDark is resolved in the scheme of the root, or of the element a theme of it is on, which need not be this one`,
      field,
      fix: "Make its group with Token.vars, whose Css.lightDark follows the element that draws it, or give it one color.",
    });

    return;
  }
};

/** Reads one element, every row of it, into what fails. */
// --- Pairs under forced colors ----------------------------------------------------------------

// The system color a field draws under forced colors where `Forced.as` or a pair wrote one: the
// value of its branch of forced colors alone.
const forcedNameOf = (field: Field | undefined): string | undefined => {
  const branch = field?.branches.find(
    (each) => each.lits.length === 1 && each.lits[0] === "@forced-colors",
  );

  const [only] = branch?.value ?? [];

  return branch?.value.length === 1 && Predicate.isString(only) ? only : undefined;
};

/**
 * The fill a surface's pair draws under forced colors where it is drawn on another than Canvas:
 * a highlighted item's Highlight. `undefined` for one drawn on Canvas, or with no pair, whose
 * author fill the engine forces to Canvas.
 */
export const pairedOn = (fill: Field): string | undefined => {
  const name = forcedNameOf(fill);

  return name === undefined || name === "Canvas" ? undefined : name;
};

// A surface by its name, of any kind.
const surfaceNamed = (app: App, name: string): Surface | undefined =>
  [...app.surfaces, ...app.owns].find((surface) => surface.id === name);

interface PairRefusal {
  readonly pair: string;
  readonly verdict: string;
  readonly field: Field;
  readonly fix: string;
}

// A row that is a surface with a pair: its text is the pair's ink.
const ownPair = (row: Row, own: Surface, fill: string): PairRefusal | undefined => {
  const ink = forcedNameOf(own.ink);
  const color = row.slots.get("color")?.field;

  if (color === undefined || forcedNameOf(color) === ink) return undefined;

  return {
    pair: `text color ${forcedNameOf(color) ?? "of the author's, forced to CanvasText,"} on ${fill} of the surface ${own.shown}`,
    verdict: `is no pair forced colors keep apart: the surface draws ${ink ?? "its ink"} on ${fill} (WCAG 2.2 1.4.3).`,
    field: color,
    fix: "Leave the surface's ink as it writes it, or give the surface another Forced.pair.",
  };
};

// What lies on a surface of a pair not drawn on Canvas: it inherits the pair's text, and paints no
// author's fill there.
const onPair = (row: Row, surface: Surface, fill: string): PairRefusal | undefined => {
  const color = row.slots.get("color")?.field;
  const colorName = color === undefined ? undefined : forcedNameOf(color);

  if (color !== undefined && colorName !== "currentColor") {
    return {
      pair: `text color ${colorName ?? "of the author's"} on ${fill} of the surface ${surface.shown}`,
      verdict: `is drawn in ${colorName ?? "CanvasText"} there, which is no pair forced colors keep apart (WCAG 2.2 1.4.3).`,
      field: color,
      fix: `Leave its color to inherit, or write Forced.as(color, "currentColor").`,
    };
  }

  const paint = row.slots.get("backgroundColor")?.field;

  if (paint === undefined || forcedNameOf(paint) !== undefined) return undefined;

  const clear = paint.branches.every((branch) => {
    const [only, ...more] = branch.value;

    return more.length === 0 && only === "transparent";
  });

  if (clear) return undefined;

  return {
    pair: `backgroundColor of the author's on ${fill} of the surface ${surface.shown}`,
    verdict: `is drawn in Canvas there under the pair's text, ${forcedNameOf(surface.ink) ?? "its ink"}, which Firefox draws white on white (WCAG 2.2 1.4.3).`,
    field: paint,
    fix: "Draw no fill of its own there, or give it a Forced.pair, or a Surface.decor fill of Forced.as.",
  };
};

const pairRefusal = (app: App, row: Row): PairRefusal | undefined => {
  const named = row.slots.get("surface")?.field.branches[0]?.value[0];
  const own = Predicate.isString(named) ? surfaceNamed(app, named) : undefined;
  const ownFill = own === undefined ? undefined : pairedOn(own.fill);

  if (own !== undefined && ownFill !== undefined) {
    const refused = ownPair(row, own, ownFill);

    if (refused !== undefined) return refused;
  }

  // A row that is a surface with a pair of its own draws that pair's text on its own fill: a
  // pair inside a pair.
  if (own !== undefined && forcedNameOf(own.fill) !== undefined) return undefined;

  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString) ?? [];

  for (const name of on) {
    const surface = surfaceNamed(app, name);
    const fill = surface === undefined ? undefined : pairedOn(surface.fill);

    if (surface === undefined || fill === undefined || surface === own) continue;

    const refused = onPair(row, surface, fill);

    if (refused !== undefined) return refused;
  }

  return undefined;
};

/**
 * Text under forced colors is a pair (X3). A row that is a surface with a pair draws the pair's
 * text and fill together: another look of the row that writes either key with another name, or
 * with none, is refused, as the engine forces it to CanvasText on the pair's fill. A row that
 * names a surface with a pair not drawn on Canvas in `on` inherits its text there, or writes
 * `Forced.as(color, "currentColor")`, and draws no fill of the author's: Chromium forces an
 * author color to CanvasText on Highlight (about 1.8:1), and Firefox draws an author fill in
 * Canvas under HighlightText, white on white (scratchpad/design/a11y-sound/judge).
 */
const readPairs = (app: App, row: Row, verdicts: Verdicts): void => {
  // A row that keeps its own colors is read as its own: the build checks its cells under forced
  // colors as any other.
  if (row.slots.has("kept")) return;

  const refused = pairRefusal(app, row);

  if (refused !== undefined) verdicts.low.push({ row, branch: "under forced colors", ...refused });
};

// Whether every value of a row's fill is opaque in both schemes, as its tokens' defaults draw it.
const opaqueFill = (app: App, row: Row): boolean => {
  const paint = row.slots.get("backgroundColor")?.field;

  if (paint === undefined || paint.branches.length === 0) return false;

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  return paint.branches.every((branch) => {
    const scope: Scope = {
      store: app.store,
      cell: new Set(branch.lits),
      own,
      env: () => undefined,
    };

    return (["light", "dark"] as const).every(
      (scheme) =>
        known(() => painted(colorFrom(resolved(scope, branch.value), scheme)).low[3] >= 1) === true,
    );
  });
};

/**
 * S1.3 for what lies in a box taken out of the flow: it lies over whatever is under the box where
 * it is placed, which the build does not know, and what lies in the box is drawn over that too
 * (round c1 C5: a static child of #171717 over an own #111 banner, 1.05:1). Every row that sets
 * its own color is read over the regions and the ground; so a positioned box with no opaque fill
 * names in `on` what it lies on, and names those alone. Over an own surface, a pair or
 * Surface.unknown it needs a fill of its own. Text the row draws itself is refused where it is
 * read (`readOver`). A decor holds nothing that is read, and a region's fill is opaque.
 */
const readPositioned = (app: App, row: Row, verdicts: Verdicts): void => {
  if (!isPositioned(row) || isDecor(row) || regionOf(app, row) !== undefined || joined(row)) {
    return;
  }

  const ink = row.slots.get("color")?.field ?? row.slots.get("WebkitTextFillColor")?.field;
  const on = onOf(row);

  if (ink !== undefined && on === undefined) return;

  // A box that names a surface it lies on is in it: an own surface's or a pair's statement holds
  // what lies in it to name it too. Over Surface.unknown, what lies in it is read over nothing.
  const outside = on?.filter((name) => name === unknownName) ?? [];

  if (on !== undefined && outside.length === 0) return;

  if (opaqueFill(app, row)) return;

  verdicts.unknown.push({
    row,
    branch: "where it is positioned",
    pair:
      on === undefined
        ? "what lies in a positioned box with no opaque fill of its own"
        : `what lies in a positioned box with no opaque fill of its own, on ${outside.map((name) => name.replace(/^~/, "Surface.")).join(" and ")}`,
    unknown:
      on === undefined
        ? "what lies under the box where it is placed: what lies in it is drawn over that"
        : "a backdrop no row is read over: what lies in the box is read over the surfaces it lies on",
    field: row.slots.get("position")?.field,
    fix:
      on === undefined
        ? "Give it an opaque fill (Surface.own or Surface.make), or name the regions it lies on (on: [...])."
        : "Give it an opaque fill of its own (Surface.own or Surface.make): what lies in it is then drawn over that.",
  });
};

// How far a box's shadow reaches past its border box at most, in CSS pixels, of a value the build
// resolved: each layer that is not inset and not clear, its larger offset, its spread above 0 and
// its blur. `undefined` for a length the build cannot read.
const shadowReach = (text: string): number | undefined => {
  let most = 0;

  for (const layer of items(text)) {
    const words = layer.split(/\s+(?![^(]*\))/).filter((word) => word !== "");

    if (words.includes("inset") || words.length === 0 || layer === "none") continue;

    const lengths = words.filter(
      (word) => /^-?[\d.]/.test(word) || /^(?:calc|min|max|clamp)\(/.test(word),
    );

    const color = words.filter((word) => !lengths.includes(word)).join(" ");

    // A clear layer draws nothing: effect-ui's `#0000` for no shadow.
    if (/^(?:transparent|#[\da-f]{3}0|#[\da-f]{6}00)$/i.test(color)) continue;

    const read = lengths.map((length) =>
      evaluate(length, (unit) =>
        new Map([
          ["px", 1],
          ["rem", 16],
          ["", 1],
        ]).get(unit),
      ),
    );

    if (read.some((each) => each === undefined)) return undefined;

    const [x = 0, y = 0, blur = 0, spread = 0] = read.map((each) => each ?? 0);

    most = Math.max(most, Math.max(Math.abs(x), Math.abs(y)) + Math.max(spread, 0) + blur);
  }

  return most;
};

/**
 * A box's shadow in the flow that reaches more than 0.5rem past its border box: an inline box's,
 * and a box's that is positioned or makes a stacking context, is painted after the text of the
 * lines before it, and covers it (round c3 P1, P2: a paragraph before a span with a spread of
 * 100vmax was one color in Chromium, Firefox and WebKit). A box fixed or absolute lies over what
 * is beside it, and its shadow with it, and so does one that states it lies over the page as a
 * layer (`on: Surface.unknown`, a popup's or a dialog's): that stacking is the page's, a stated
 * limit. A shadow within 0.5rem is a box's edge and a card's drop.
 */
const readShadow = (app: App, row: Row, verdicts: Verdicts): void => {
  const field = row.slots.get("boxShadow")?.field;

  // A box that names Surface.unknown lies over the page as a layer of its own: a popup, a dialog.
  if (field === undefined || onOf(row)?.includes(unknownName) === true) return;

  const position = row.slots.get("position")?.field;

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  const fields = fieldsOf([field, position]);
  const tokens = tokensIn(app, treesOf(fields), own);

  const atoms = [
    ...new Set(
      [
        ...fields.flatMap((each) => each.branches.flatMap((branch) => branch.lits)),
        ...literalsOf(app, tokens),
      ].map(atomOf),
    ),
  ].sort();

  for (const cell of cellsOf(atoms)) {
    const tree = pick(field, cell);

    if (tree === undefined) continue;

    for (const choice of choicesOf(app, openGroups(app, tokens), cell, tokens)) {
      const scope: Scope = { store: app.store, cell, own, env: (id) => choice.tokens.get(id) };
      const reach = farShadow(scope, tree, pick(position, cell));

      if (reach === false) continue;

      verdicts.unknown.push({
        row,
        branch: `${cellText(cell)}${choice.said}`,
        pair: `boxShadow ${shownOf(tree)}`,
        unknown:
          reach === undefined
            ? "what the shadow covers past the box, by a length the build cannot read"
            : `what the shadow covers ${Math.round(reach * 10) / 10}px past the box, in the flow, where an inline box's shadow, and a positioned one's, is painted over the text of the lines before it`,
        field,
        fix: "Keep each layer's offset, spread above 0 and blur within 0.5rem together, or draw the shadow on a box placed with position absolute or fixed, or one that states it lies over the page as a layer (on: Surface.unknown).",
      });

      return;
    }
  }
};

// How far a shadow in the flow reaches past 0.5rem in a place, `undefined` where the build cannot
// read it, and `false` where it reaches no farther or its box is placed out of the flow.
const farShadow = (
  scope: Scope,
  tree: Tree,
  placed: Tree | undefined,
): number | false | undefined => {
  const where = placed === undefined ? undefined : known(() => resolved(scope, placed));

  if (where === "absolute" || where === "fixed") return false;

  const text = known(() => resolved(scope, tree));
  const reach = text === undefined ? undefined : shadowReach(text);

  return reach !== undefined && reach <= 8 ? false : reach;
};

// The pseudo-elements of a row that set a color of text, but the placeholder, read on its own.
const textPseudos = (row: Row): ReadonlyArray<string> => [
  ...new Set(
    [...row.slots.keys()].flatMap((id) => {
      const found = /^(::[^.]+\.)(?:color|WebkitTextFillColor)$/.exec(id);

      return found?.[1] === undefined || found[1] === placeholder ? [] : [found[1]];
    }),
  ),
];

/**
 * S7's exact timeline: an animation of a row read for contrast starts at a stop. A negative
 * delay starts it part way through, and a paused one holds the frame between stops there, which
 * the check of held stops does not read (round c1 C11: #eee text on #171717, 1.16:1). A decor
 * holds no text.
 */
const readTimeline = (row: Row, verdicts: Verdicts): void => {
  if (isDecor(row) || row.slots.get("animationName") === undefined) return;

  const refused = (id: string, test: (item: string) => boolean): Field | undefined => {
    const field = row.slots.get(id)?.field;

    return field?.branches.some((branch) =>
      branch.value
        .filter(Predicate.isString)
        .join("")
        .split(",")
        .some((item) => test(item.trim())),
    ) === true
      ? field
      : undefined;
  };

  const field = refused("animationDelay", (item) => item.startsWith("-"));

  if (field === undefined) return;

  verdicts.unknown.push({
    row,
    branch: "where it is animated",
    pair: "an animation started part way through by a negative delay",
    unknown: "the frame it holds between two stops, paused or not, which the check does not read",
    field,
    fix: "Start it at a stop, with a delay of 0s or more, or draw it on a Surface.decor.",
  });
};

const readMarks = (app: App, row: Row, verdicts: Verdicts): void => {
  for (const [id, slot] of row.slots) {
    const mark = paintOf(id);

    if (mark !== undefined && !slot.field.branches.every((branch) => branch.decorative))
      readRow(app, row, id.slice(0, -mark.length), verdicts, mark);
  }
};

const readElement = (app: App, element: Drawable): Verdicts => {
  const verdicts: Verdicts = { low: [], unknown: [], unstated: [], unseen: [] };

  for (const row of element.rows) readRegistered(app, row, verdicts);

  for (const row of element.rows) readRow(app, row, "", verdicts);

  for (const row of element.rows) {
    if ([...row.slots.keys()].some((id) => id.startsWith(placeholder))) {
      readRow(app, row, placeholder, verdicts);
    }

    // Text a pseudo-element draws in a color of its own: `::before`, `::first-letter`, `::marker`
    // were drawn at 1.16:1 and taken (round c1 C1, C15, C16).
    for (const pseudo of textPseudos(row)) readRow(app, row, pseudo, verdicts);
  }

  for (const row of element.rowsOf(ringKey)) readRing(app, row, verdicts);

  for (const row of element.rows) readMarks(app, row, verdicts);

  for (const row of element.rows) readPositioned(app, row, verdicts);

  for (const row of element.rows) readShadow(app, row, verdicts);

  for (const row of element.rows) readTimeline(row, verdicts);

  for (const row of element.rows) readPairs(app, row, verdicts);

  return verdicts;
};

// The literals of the element's own focus a ring is drawn under.
const focusLiterals = new Set([
  ":focus",
  ":focus-visible",
  ":focus-within",
  ":has(:focus-visible)",
]);

// The keys of an outline, any of which a branch of focus makes a ring of.
const outlineKeys = ["outlineStyle", "outlineColor", "outlineWidth", "outlineOffset"] as const;

/** What a row's ring is read with: its fields, the surfaces it may lie on and the tokens read. */
interface RingRead {
  readonly app: App;
  readonly row: Row;
  readonly verdicts: Verdicts;
  readonly fieldAt: (id: string) => Field | undefined;
  readonly color: Field | undefined;
  readonly own: ReadonlyMap<string, Field>;
  /** What it lies on: surfaces by name, `Surface.unknown`, or every surface where it says none. */
  readonly on: ReadonlyArray<string> | undefined;
  readonly read: ReadonlySet<string>;
  /** How the `Focus` constructor drew it: outside the box, inside it, or on a container. */
  readonly facet: "ring" | "inside" | "within";
}

/**
 * A ring of focus a `Focus` constructor draws, held as a mark to 3:1 (WCAG 2.2 1.4.11) against
 * what it is adjacent to, as the constructor says (F2-F4, F6): a ring outside the box against
 * each surface the element may lie on, and against its own fill too where it has no gap; one
 * inside the box against its own fill in each cell of focus, composited over each surface where
 * the fill lets it show. Its color is opaque. A ring of two colors (WCAG technique C40) holds the
 * two 9:1 apart and is seen over any backdrop. Under forced colors the ring is the constructor's
 * system color, read by name. An element that writes no outline keeps the browser's ring, which
 * WCAG exempts.
 */
const readRing = (app: App, row: Row, verdicts: Verdicts): void => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const facet = fieldAt("focus")?.branches[0]?.value[0];

  // A region's element is read as any element's for its ring (round neon C2: a white ring on a
  // region of white was taken); what lies on it is read over its fill.
  if (!(facet === "ring" || facet === "inside" || facet === "within")) {
    if (facet === undefined) readShown(app, row, verdicts);

    return;
  }

  const color = fieldAt("outlineColor");

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  // Text and sizing tokens do not set the ring's color. Only an inside or gapless
  // ring also has to contrast with the element's own fill.
  const againstFill =
    facet === "inside" ||
    valuesOf(fieldAt("outlineOffset")).some((tree) => lengthOf(shownOf(tree)) === 0);

  const colorsRead = fieldsOf([
    color,
    fieldAt("halo"),
    againstFill ? fieldAt("backgroundColor") : undefined,
  ]);

  const fields = fieldsOf(
    [
      ...outlineKeys,
      "halo",
      "backgroundColor",
      "colorScheme",
      "clipPath",
      "maskImage",
      "contrast",
      ...hidingKeys,
      ...animationKeys,
    ].map(fieldAt),
  );

  const tokens = tokensIn(app, treesOf(colorsRead), own);
  const conditions = tokensIn(app, treesOf(fields), own);

  const atoms = [
    ...new Set(
      [
        ...fields.flatMap((field) => field.branches.flatMap((branch) => branch.lits)),
        ...literalsOf(app, conditions),
        ":focus-visible",
      ].map(atomOf),
    ),
  ].sort();

  const named = onOf(row);

  const ring: RingRead = {
    app,
    row,
    verdicts,
    fieldAt,
    color,
    own,
    // A ring outside a box taken out of the flow lies over whatever is under it where it is
    // placed (round c1 F12): over Surface.unknown, unless `on` names what it lies on.
    on: named === undefined && isPositioned(row) ? [unknownName] : named,
    read: new Set([...tokens, ...app.underneath]),
    facet,
  };

  for (const cell of cellsOf(atoms)) {
    if (![...cell].some((literal) => focusLiterals.has(literal))) continue;

    if (cell.has("@forced-colors")) readRingForced(ring, cell);
    else readRingCell(ring, cell);
  }
};

// What hides the browser's ring beside what hides any ring (`ringHidden`), or `undefined`: a clip
// or a mask cuts it, as Firefox draws it inside the clip (round c1 F1), and a turn out of the
// plane and a motion path place it where the build does not read.
const shownAway = (say: (id: string) => string | undefined): string | undefined => {
  const clip = say("clipPath");
  const mask = say("maskImage");

  if (clip !== undefined && clip !== "none") {
    return `clipped by clipPath ${clip}, which cuts the browser's ring around it`;
  }

  if (mask !== undefined && mask !== "none") {
    return `masked by maskImage ${mask}, which cuts the browser's ring around it`;
  }

  return undefined;
};

// An orthographic turn around x or y projects one dimension by |cos(angle)|.
const projection = (turn: string) => {
  const match = /^(?:(x|y|z|0\s+0\s+1)\s+)?(-?\d*\.?\d+)(deg|turn|rad|grad)$/.exec(turn.trim());

  if (!match) return turn === "none" || turn === "0" ? 1 : undefined;

  if (match[1] !== "x" && match[1] !== "y") return 1;

  const radians = new Map([
    ["deg", Math.PI / 180],
    ["rad", 1],
    ["grad", Math.PI / 200],
    ["turn", 2 * Math.PI],
  ]);

  return Math.abs(Math.cos(Number(match[2]) * (radians.get(match[3] ?? "") ?? 1)));
};

const outOfPlane = (say: (id: string) => string | undefined) => {
  const turn = say("rotate");
  const path = say("offsetPath");

  const scale = projection(turn ?? "none");

  if (scale === undefined || scale < leastFactor - 1e-9)
    return `turned by rotate ${turn ?? ""}, projecting it below half size or by an angle the build cannot read`;

  return path !== undefined && path !== "none"
    ? `moved along offsetPath ${path}, which the build does not read`
    : undefined;
};

/**
 * An element that takes focus and keeps the browser's ring, given keys that hide or move it by
 * `Focus.shown` (the only way an element that takes focus is given them): read in each cell of
 * its focus as a ring a constructor draws is (`ringHidden`). A clip or a mask of it cuts the
 * browser's ring, which Firefox draws inside the clip (round c1 F1); a turn out of the plane and
 * a motion path place it where the build does not read (SC122).
 */
const readShown = (app: App, row: Row, verdicts: Verdicts): void => {
  if (![...row.slots.values()].some((slot) => slot.shown === true)) return;

  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const shownKeys = [...hidingKeys, "clipPath", "maskImage", "contrast"];
  const fields = fieldsOf([...shownKeys, ...animationKeys].map(fieldAt));

  const atoms = [
    ...new Set(
      [
        ...fields.flatMap((field) => field.branches.flatMap((branch) => branch.lits)),
        ":focus-visible",
      ].map(atomOf),
    ),
  ].sort();

  for (const cell of cellsOf(atoms)) {
    if (![...cell].some((literal) => focusLiterals.has(literal))) continue;

    const base: Scope = { store: app.store, cell, own: new Map(), env: () => undefined };

    // The keys Focus.shown wrote, and the row's statement of a disabled cell: a place in the
    // flow (an inset, a margin) of an element that keeps the browser's ring is the types' to
    // bound (`Drawing.Displaces`).
    const say = (id: string): string | undefined => {
      if (id !== "contrast" && row.slots.get(id)?.shown !== true) return undefined;

      const tree = pick(fieldAt(id), cell);

      return tree === undefined ? undefined : known(() => resolved(base, tree));
    };

    const frames = framesShown(app, fieldAt, cell, base);

    if (isUnheld(frames)) {
      verdicts.unseen.push({
        row,
        branch: cellText(cell),
        issue: `the element takes focus and keeps the browser's ring, and its keyframes run on ${frames.unheld}, which the build does not read where it may hide or move them (WCAG 2.2 2.4.7). Run them on the document's clock, with a delay of 0s or more, or take the element out of the focus order.`,
        field: fieldAt("animationName"),
      });

      continue;
    }

    const own =
      focusHides(fieldAt("visibility"), cell) ?? ringHidden("ring", cell, say) ?? shownAway(say);

    const held = frames.flatMap((frame) => {
      const framed = (id: string): string | undefined => frame.get(id) ?? say(id);
      const found = ringHidden("ring", cell, framed) ?? shownAway(framed);

      return found === undefined ? [] : [`${found}, in a frame its keyframes hold it in`];
    });

    const hidden = own ?? held[0];

    if (hidden === undefined) continue;

    const at =
      own === undefined
        ? "animationName"
        : shownKeys.find((id) => row.slots.get(id)?.shown === true && say(id) !== undefined);

    verdicts.unseen.push({
      row,
      branch: cellText(cell),
      // An opacity between 0 and 1 draws both, faded (round keys2: "neither is seen" was said of
      // a button breathing to 0.6).
      issue: `the element takes focus and keeps the browser's ring, and is ${hidden}, ${/^of opacity (?!0,|0$)/.test(hidden) ? "which fades it and its ring where it is not disabled" : "so neither is seen"} (WCAG 2.2 2.4.7). Draw it where it is seen in each cell of its focus, as a value under Cond.focusVisible does, or take it out of the focus order.`,
      field: at === undefined ? undefined : fieldAt(at),
    });
  }
};

// The keys of a row's animations, which choose the frames keyframes hold it in.
const animationKeys = [
  "animationName",
  "animationDuration",
  "animationDelay",
  "animationIterationCount",
  "animationDirection",
  "animationFillMode",
  "animationTimeline",
  "animationTimingFunction",
  "animationPlayState",
];

// The surfaces a ring may lie on: those it names, or every one.
const ringSurfaces = (ring: RingRead): ReadonlyArray<Surface> =>
  ring.on === undefined
    ? ring.app.defaults
    : [...ring.app.surfaces, ...ring.app.owns].filter(
        (surface) => ring.on?.includes(surface.id) === true,
      );

/**
 * The system colors Chromium computes under forced colors, under a light palette and a dark one,
 * and Firefox's one palette, as sRGB with alpha (test/built/forced.test.ts measures them). A ring
 * of a system color over a fill of one is read in each: Firefox draws Highlight at 2.94:1 on
 * Canvas (round neon M2), where Chromium's is far apart from it.
 */
type ForcedPalette = Readonly<Record<string, Rgba>>;

export const macChromium: ReadonlyArray<ForcedPalette> = [
  {
    canvas: [255, 255, 255, 1],
    canvastext: [0, 0, 0, 1],
    field: [255, 255, 255, 1],
    fieldtext: [0, 0, 0, 1],
    buttonface: [255, 255, 255, 1],
    buttontext: [0, 0, 0, 1],
    buttonborder: [0, 0, 0, 1],
    highlight: [5, 0, 73, 0.8],
    highlighttext: [255, 255, 255, 1],
    selecteditem: [179, 215, 255, 1],
    selecteditemtext: [0, 0, 0, 1],
    mark: [255, 255, 0, 1],
    marktext: [0, 0, 0, 1],
    accentcolor: [0, 117, 255, 1],
    accentcolortext: [255, 255, 255, 1],
    linktext: [0, 0, 159, 1],
    visitedtext: [0, 0, 159, 1],
    activetext: [0, 0, 159, 1],
    graytext: [96, 0, 0, 1],
  },
  {
    canvas: [0, 0, 0, 1],
    canvastext: [255, 255, 255, 1],
    field: [0, 0, 0, 1],
    fieldtext: [255, 255, 255, 1],
    buttonface: [0, 0, 0, 1],
    buttontext: [255, 255, 255, 1],
    buttonborder: [255, 255, 255, 1],
    highlight: [0, 230, 255, 0.8],
    highlighttext: [0, 0, 0, 1],
    selecteditem: [179, 215, 255, 1],
    selecteditemtext: [0, 0, 0, 1],
    mark: [255, 255, 0, 1],
    marktext: [0, 0, 0, 1],
    accentcolor: [0, 117, 255, 1],
    accentcolortext: [255, 255, 255, 1],
    linktext: [255, 255, 0, 1],
    visitedtext: [255, 255, 0, 1],
    activetext: [255, 255, 0, 1],
    graytext: [63, 242, 63, 1],
  },
];

export const linuxChromium = macChromium.map(
  (palette) =>
    ({
      ...palette,
      selecteditem: [25, 103, 210, 1],
      selecteditemtext: [255, 255, 255, 1],
    }) satisfies ForcedPalette,
);

export const firefoxPalette = {
  canvas: [255, 255, 255, 1],
  canvastext: [0, 0, 0, 1],
  field: [255, 255, 255, 1],
  fieldtext: [0, 0, 0, 1],
  buttonface: [233, 233, 237, 1],
  buttontext: [0, 0, 0, 1],
  buttonborder: [129, 127, 132, 1],
  highlight: [51, 153, 255, 1],
  highlighttext: [255, 255, 255, 1],
  selecteditem: [51, 153, 255, 1],
  selecteditemtext: [255, 255, 255, 1],
  mark: [255, 255, 0, 1],
  marktext: [0, 0, 0, 1],
  accentcolor: [0, 96, 223, 1],
  accentcolortext: [255, 255, 255, 1],
  linktext: [0, 0, 238, 1],
  visitedtext: [85, 26, 139, 1],
  activetext: [238, 0, 0, 1],
  graytext: [109, 109, 109, 1],
} satisfies ForcedPalette;

const chromiumPalettes = [...macChromium, ...linuxChromium];

export const forcedPalettes: ReadonlyArray<ForcedPalette> = [...chromiumPalettes, firefoxPalette];

// The text of each pair of the user's palette, by its fill: text over its own fill is the
// palette's to keep apart, as the engine's own text there is. Firefox's HighlightText on its
// Highlight is 2.94:1, which no author's color answers; a ring of one pair over another pair's
// fill is the author's choice, and is read in every palette.
const pairedText: ReadonlyMap<string, string> = new Map([
  ["canvas", "canvastext"],
  ["field", "fieldtext"],
  ["buttonface", "buttontext"],
  ["highlight", "highlighttext"],
  ["selecteditem", "selecteditemtext"],
  ["mark", "marktext"],
  ["accentcolor", "accentcolortext"],
]);

const forcedRatios = new Map<string, number>();

// The palettes a ring of a system color over a fill of one is read in: Chromium's for the
// text of the fill's own pair, and every one for any other color.
const palettesOf = (color: string, under: string) =>
  pairedText.get(under.toLowerCase()) === color.toLowerCase() ? chromiumPalettes : forcedPalettes;

// A system color of a palette as painted: its channels from 0 to 1.
const systemPainted = (
  palette: Readonly<Record<string, Rgba>>,
  name: string,
): Painted | undefined => {
  const found = palette[name.toLowerCase()];

  return found === undefined
    ? undefined
    : painted([found[0] / 255, found[1] / 255, found[2] / 255, found[3]]);
};

/**
 * The least ratio of a ring of a system color over another in the palettes, or `undefined`. No
 * ring a `Focus` constructor draws falls below 3:1 in Firefox's palette alone today; a ring of
 * `Canvas` over `Highlight` would (2.94:1), which test/access.test.ts holds the reader to.
 */
export const leastForced = (color: string, under: string): number | undefined => {
  const key = JSON.stringify([color.toLowerCase(), under.toLowerCase()]);
  const known = forcedRatios.get(key);

  if (known !== undefined) return known;

  const ratios = palettesOf(color, under).flatMap((palette) => {
    const top = systemPainted(palette, color);
    const below = systemPainted(palette, under);
    const canvas = systemPainted(palette, "Canvas");

    if (top === undefined || below === undefined || canvas === undefined) return [];

    // A translucent system color (Chromium's Highlight) is drawn over the page's Canvas.
    const ground = over(below, canvas);

    return [worst(over(top, ground), ground)];
  });

  if (ratios.length === 0) return undefined;

  const least = Math.min(...ratios);

  forcedRatios.set(key, least);

  return least;
};

// What a ring lies on under forced colors: the element's own fill of a system color for a ring
// inside it, and otherwise each surface it may lie on, by its system color or Canvas.
const forcedUnders = (
  ring: RingRead,
  cell: Cell,
  base: Scope,
  own: string | undefined,
  inside: boolean,
): ReadonlyArray<readonly [string, string]> => {
  if (inside && own !== undefined) return [[own, `inside its own backgroundColor ${own}`]];

  return ringSurfaces(ring).flatMap((surface) =>
    surfaceCells(surface, cell).map((at) => {
      const fill = pick(surface.fill, at);
      const text = fill === undefined ? undefined : known(() => resolved(base, fill));
      const name = systemOf(text ?? "") ?? "Canvas";

      return [name, `on the surface ${surface.shown}${surfaceState(at)}, ${name}`] as const;
    }),
  );
};

// A ring of a system color under forced colors, over what it lies on there: a surface's system
// color, or Canvas where an author's color is forced to it. It is read in each palette of
// `forcedPalettes`: a Canvas ring on the Canvas page changes no pixel in Chromium, Firefox and
// WebKit (scratchpad/verify-b2-rules f-forced-canvas-ring), and a HighlightText ring on Canvas
// draws white on white under a light palette and black on black under a dark one
// (scratchpad/verify-b3-rules forcedHighlightText).
const readRingForced = (ring: RingRead, cell: Cell): void => {
  const base: Scope = { store: ring.app.store, cell, own: ring.own, env: () => undefined };

  const say = (id: string): string | undefined => {
    const tree = pick(ring.fieldAt(id), cell);

    return tree === undefined ? undefined : known(() => resolved(base, tree));
  };

  const drawn = say("outlineStyle") ?? (cell.has(":focus-visible") ? "auto" : undefined);
  const ringTree = pick(ring.color, cell);

  if (drawn === undefined || drawn === "none" || ringTree === undefined) return;

  if (ringUnseen(ring, cell, ringTree, say)) return;

  if (/^0(?:\.0*)?[a-z]*$/i.test(say("outlineWidth") ?? "")) return;

  const color = systemOf(say("outlineColor") ?? "");

  if (color === undefined) return;

  const own = systemOf(say("backgroundColor") ?? "");
  const inside = (say("outlineOffset") ?? "").startsWith("-");

  const unders = forcedUnders(ring, cell, base, own, inside);

  const leastOver = (under: string): number | undefined => leastForced(color, under);

  // A ring drawn against the element's own fill of a system color, apart from it by 3:1, is seen
  // there: the item a list highlights in Highlight, ringed in HighlightText.
  if (
    own !== undefined &&
    lengthOf(say("outlineOffset") ?? "0") === 0 &&
    (leastOver(own) ?? 0) >= 3
  ) {
    return;
  }

  for (const [under, said] of unders) {
    const least = leastOver(under);

    if (least === undefined || least >= 3) continue;

    ring.verdicts.low.push({
      row: ring.row,
      branch: `${cellText(cell)}, ${said}`,
      pair: `focus outline color ${shownOf(ringTree)} over ${under}`,
      verdict: `is ${ratioText(least)} at worst in a palette of the user's that forced colors draw: no ring is seen (WCAG 2.2 2.4.7, 1.4.11).`,
      field: ring.color,
      fix:
        ring.facet === "inside"
          ? `Under forced colors this ring is drawn in ${color} inside the box: give Focus.inside the text of the pair its fill is drawn in there, forced: "HighlightText" on Highlight.`
          : `Under forced colors this ring is drawn in ${color} outside the box: draw it with Focus.inside, in the text of the pair its element's fill is drawn in.`,
    });
  }
};

// One cell of focus of a ring: drawn where its style is not none and its width not 0, as the
// constructor writes it under its condition.
// F6: a clip or a mask of the element cuts its own ring, outside the box or inside it: an inset
// clip of an inside ring hid it in Chromium, Firefox and WebKit (round c1 F2).
const ringClipped = (
  ring: RingRead,
  cell: Cell,
  ringTree: Tree,
  say: (id: string) => string | undefined,
): boolean => {
  const clip = say("clipPath");
  const clipped = clip !== undefined && clip !== "none";

  // A mask keyframes draw in this cell: `Surface.scrollFade`'s, along the element's scroll. It cut
  // a ring outside the box on the faded sides in Chromium and Firefox, and the whole ring in
  // WebKit, which clips a mask to the border box (round leftovers1).
  const framedMask = (pick(ring.fieldAt("animationName"), cell) ?? []).some(
    (piece) =>
      !Predicate.isString(piece) &&
      Ref.$is("Frames")(piece) &&
      (ring.app.store.keyframes.get(piece.id) ?? madeKeyframes(piece.id))?.stops.some((stop) =>
        stop.declarations.some((declaration) => declaration.property === "mask-image"),
      ) === true,
  );

  const mask = framedMask ? "of Surface.scrollFade, along its scroll" : say("maskImage");

  if (!clipped && (mask === undefined || mask === "none")) return false;

  ring.verdicts.low.push({
    row: ring.row,
    branch: cellText(cell),
    pair: `focus outline color ${shownOf(ringTree)} ${ring.facet === "inside" ? "inside" : "outside"} a box ${clipped ? "clipped" : "masked"} by ${clipped ? `clipPath ${clip}` : framedMask ? `a mask ${mask ?? ""}` : `maskImage ${mask ?? ""}`}`,
    verdict:
      "is not drawn: a clip or a mask of the element cuts its own focus ring (WCAG 2.2 2.4.7).",
    field: ring.color,
    fix: framedMask
      ? "A mask cuts the element's own focus ring, outside the box and inside it (WebKit clips a mask to the border box): draw the ring on a container around it with Focus.within, and this element with Focus.delegated."
      : ring.facet === "inside"
        ? "A clip or a mask of this element cuts its own focus ring: put the clip on a child, or state Focus.waived({ because })."
        : "clipPath clips this element's own focus ring: draw it with Focus.inside, and the clip on a child.",
  });

  return true;
};

// The keys a ringed element is hidden by in a cell of its focus, as `ringHidden` reads them.
const hidingKeys = [
  "position",
  "visibility",
  "rotate",
  "offsetPath",
  "opacity",
  "scale",
  "zoom",
  "transform",
  "translate",
  "inlineSize",
  "blockSize",
  "overflow",
  "overflowInline",
  "overflowBlock",
  "insetInline",
  "insetBlock",
  "insetInlineStart",
  "insetInlineEnd",
  "insetBlockStart",
  "insetBlockEnd",
  "marginInline",
  "marginBlock",
  "marginInlineStart",
  "marginBlockStart",
];

// A recipe variant can move a ring without changing any of the text colors.
const ringKeys = new Set([
  ...outlineKeys,
  ...hidingKeys,
  ...animationKeys,
  "focus",
  "halo",
  "on",
  "backgroundColor",
  "colorScheme",
  "clipPath",
  "maskImage",
  "contrast",
  "offsetPath",
  "rotate",
]);

const ringKey = (id: string): boolean => ringKeys.has(id) || id.startsWith("--");

// What a length is in CSS pixels where the build can read it, with a length of the viewport or
// a container read as 20px a unit (a window 2000px wide), and a percentage as `share` px a unit:
// 20 for an inset or a margin, of the box the element is placed in, and 1 for a translate, of the
// element's own box, which a move of less than 100% leaves partly where it was.
const moved =
  (share: number): Units =>
  (unit) =>
    unit === "%"
      ? share
      : (new Map([
          ["px", 1],
          ["rem", 16],
          ["em", 16],
          ["pt", 4 / 3],
          ["", 0],
        ]).get(unit) ??
        (/^(?:[a-z]*v[whib]|[a-z]*vmin|[a-z]*vmax|cq[a-z]+)$/.test(unit) ? 20 : undefined));

// Whether a value moves an element 100px or more toward the start of the page (`toward` -1), or
// toward its end (1), or by an amount the build cannot read: out of sight on a page that does not
// scroll there.
const farOff = (text: string | undefined, toward: -1 | 1, share: number): boolean =>
  items(text ?? "", " ")
    .filter((each) => each !== "" && each !== "auto")
    .some((each) => {
      const at = evaluate(each, moved(share));

      return at === undefined ? each.includes("-") : at * toward >= 100;
    });

// What one length places a box fixed to the window at, in CSS pixels, with a percentage and a
// length of the viewport worth 2.56px a unit: 100vh is the 256px of a window 1024px high zoomed
// to 400% (WCAG 2.2 1.4.10).
const windowed: Units = (unit) =>
  /^(?:%|[a-z]*v[whib]|[a-z]*vmin|[a-z]*vmax)$/.test(unit) ? 2.56 : moved(20)(unit);

// Whether a box fixed to the window is placed 256px or more from an edge by a value, or by one the
// build cannot read: past the window, where scrolling never brings it (round c3 F9: a ring at
// 200vh drew no pixel in Chromium, Firefox and WebKit).
const pastWindow = (text: string | undefined): boolean =>
  items(text ?? "", " ")
    .filter((each) => each !== "" && each !== "auto")
    .some((each) => {
      const at = evaluate(each, windowed);

      return at === undefined || Math.abs(at) >= 256;
    });

// The moves of a `transform` across and down, as `translate` writes them: each translate function
// in it, which the factors of `transformOf` read as a scale of 1.
const transformCalls = (text: string) =>
  items(text, " ")
    .filter(Boolean)
    .map((part) => /^([a-z0-9]+)\((.*)\)$/i.exec(part));

const translatesOf = (text: string | undefined): ReadonlyArray<string> =>
  transformCalls(text ?? "").flatMap((call) => {
    const name = call?.[1]?.toLowerCase();

    if (!name) return [];
    const [x = "0", y = "0", , , tx, ty] = argumentsOf(call?.[2] ?? "").map((each) => each.trim());

    if (name === "matrix") return [tx + "px " + ty + "px"];

    if (name === "translatex" || name === "translatey") return [x];

    return name === "translate" || name === "translate3d" ? [x + " " + y] : [];
  });

// The least factor a ringed element is drawn at: below it, a ring of 2px is drawn under 1px and the
// box at under half its size (round c3 F4: a scale of 0.001 drew no pixel).
const leastFactor = 0.5;

// What hides a ringed element in a cell of its focus, or `undefined`: an opacity other than 1
// outside a disabled cell, or 0 anywhere; a zoom, scale and transform whose product is below 0.5,
// or one the build cannot read; a box of no size whose overflow is hidden, for a ring inside it; a move of 100px or
// more off the start of the page by an inset, a margin, a translate or a transform; and a box
// fixed to the window that is placed past it. Tab focuses the element and its ring is drawn where
// it is (round c1 F3; round c2 N9 to N11, N20; round c3 F4, F9: no ring pixel in Chromium,
// Firefox and WebKit).
const ringHidden = (
  facet: RingRead["facet"],
  cell: Cell,
  say: (id: string) => string | undefined,
): string | undefined => {
  const opacity = say("opacity");

  // A disabled cell: of a condition of it, or one the row states Contrast.inactive in (S15: the
  // element is disabled there, as a recipe's case that disables it says).
  const disabled =
    cell.has(":disabled") || cell.has("[aria-disabled=true]") || say("contrast") === "inactive";

  if (opacity !== undefined && (Number(opacity) === 0 || (!disabled && Number(opacity) !== 1))) {
    return `of opacity ${opacity}`;
  }

  // The factors multiply: a zoom, a scale and a transform of 0.5 each drew a button at an eighth
  // of its size, its ring under 0.4px, in Chromium, Firefox and WebKit (round keys2 F3).
  const factors = [zoomOf(say("zoom")), scaleOf(say("scale")), transformOf(say("transform"))];

  const product = factors.reduce<number | undefined>(
    (all, factor) => (all === undefined || factor === undefined ? undefined : all * factor),
    1,
  );

  if (product === undefined || product < leastFactor - 1e-9) {
    return `scaled by ${["zoom", "scale", "transform"].flatMap((id) => (say(id) === undefined ? [] : [`${id} ${say(id) ?? ""}`])).join(", ")}, ${product === undefined ? "by a factor the build cannot read" : `${Math.round(product * 1000) / 1000} together, below ${leastFactor}`}`;
  }

  const clipped = ["overflow", "overflowInline", "overflowBlock"].some((id) =>
    /^(?:hidden|clip)/.test(say(id) ?? ""),
  );

  const empty = ["inlineSize", "blockSize"].find((id) => lengthOf(say(id) ?? "auto") === 0);

  if (facet === "inside" && clipped && empty !== undefined) {
    return `of ${empty} 0 whose overflow is hidden`;
  }

  return outOfPlane(say) ?? placedAway(say);
};

// The insets of a box, read for one fixed to the window.
const insets = [
  "insetInlineStart",
  "insetBlockStart",
  "insetInlineEnd",
  "insetBlockEnd",
  "insetInline",
  "insetBlock",
];

// How a ringed element is placed where it is not seen, or `undefined`: a box fixed to the window
// past it, or a move of 100px or more off the start of the page.
const placedAway = (say: (id: string) => string | undefined): string | undefined => {
  const fixed = say("position") === "fixed";
  const placed = fixed ? insets.find((id) => pastWindow(say(id))) : undefined;

  if (placed !== undefined) {
    return `fixed to the window and placed past it by ${placed} ${say(placed) ?? ""}`;
  }

  const moved = say("translate") ?? say("transform");

  if (fixed && [say("translate"), ...translatesOf(say("transform"))].some(pastWindow)) {
    return `fixed to the window and moved past it by ${say("translate") === undefined ? "transform" : "translate"} ${moved ?? ""}`;
  }

  const away =
    ["insetInlineStart", "insetBlockStart", "marginInlineStart", "marginBlockStart"].find((id) =>
      farOff(say(id), -1, 20),
    ) ??
    ["insetInlineEnd", "insetBlockEnd"].find((id) => farOff(say(id), 1, 1)) ??
    ["insetInline", "insetBlock", "marginInline", "marginBlock"].find((id) =>
      farOff(items(say(id) ?? "", " ")[0], -1, 20),
    ) ??
    (farOff(say("translate"), -1, 1)
      ? "translate"
      : translatesOf(say("transform")).some((shift) => farOff(shift, -1, 1))
        ? "transform"
        : undefined);

  return away === undefined ? undefined : `moved off the page by ${away} ${say(away) ?? ""}`;
};

// An element already hidden cannot receive focus. A focus rule that hides it
// after Tab, however, makes focus disappear.
const focusHides = (field: Field | undefined, cell: Cell) => {
  const hidden = (at: Cell) => {
    const value = pick(field, at)?.[0];

    return value === "hidden" || value === "collapse";
  };

  return hidden(cell) &&
    !hidden(new Set([...cell].filter((literal) => !focusLiterals.has(literal))))
    ? "hidden by visibility on focus"
    : undefined;
};

// An element that takes focus and draws nothing in a cell of it (`ringHidden`).
const ringUnseen = (
  ring: RingRead,
  cell: Cell,
  ringTree: Tree,
  say: (id: string) => string | undefined,
): boolean => {
  const hidden = focusHides(ring.fieldAt("visibility"), cell) ?? ringHidden(ring.facet, cell, say);

  if (hidden === undefined) return false;

  ring.verdicts.unseen.push({
    row: ring.row,
    branch: cellText(cell),
    issue: `the element takes focus and draws nothing: it is ${hidden}, so its focus outline in ${shownOf(ringTree)} is not seen (WCAG 2.2 2.4.7). Draw it where it is seen in each cell of its focus, as a value under Cond.focusVisible does, or take it out of the focus order.`,
    field: ring.color,
  });

  return true;
};

const readRingCell = (ring: RingRead, cell: Cell): void => {
  const base: Scope = { store: ring.app.store, cell, own: ring.own, env: () => undefined };

  const say = (id: string): string | undefined => {
    const tree = pick(ring.fieldAt(id), cell);

    return tree === undefined ? undefined : known(() => resolved(base, tree));
  };

  const drawn = say("outlineStyle");
  const ringTree = pick(ring.color, cell);

  if (drawn === undefined || drawn === "none" || ringTree === undefined) return;

  if (ringClipped(ring, cell, ringTree, say)) return;

  if (ringUnseen(ring, cell, ringTree, say)) return;

  const frames = framesShown(ring.app, ring.fieldAt, cell, base);

  if (isUnheld(frames)) {
    ring.verdicts.unseen.push({
      row: ring.row,
      branch: cellText(cell),
      issue: `the element takes focus, and its keyframes run on ${frames.unheld}, which the build does not read where it may hide or move its focus outline in ${shownOf(ringTree)} (WCAG 2.2 2.4.7). Run them on the document's clock, with a delay of 0s or more, or take the element out of the focus order.`,
      field: ring.fieldAt("animationName"),
    });

    return;
  }

  for (const frame of frames) {
    if (ringUnseen(ring, cell, ringTree, (id) => frame.get(id) ?? say(id))) return;
  }

  const width = lengthOf(say("outlineWidth") ?? "medium");

  if (width === 0) return;

  const offset = lengthOf(say("outlineOffset") ?? "0");

  const scheme = say("colorScheme");
  const gapless = ring.facet !== "inside" && offset === 0;
  const halo = pick(ring.fieldAt("halo"), cell);

  const fill =
    gapless || ring.facet === "inside" ? pick(ring.fieldAt("backgroundColor"), cell) : undefined;

  const key = JSON.stringify([
    ringTree,
    halo,
    fill,
    ring.on,
    ring.facet,
    gapless,
    scheme,
    [...cell],
    [...ring.read],
    [...ring.own].flatMap(([slot, field]) =>
      ring.read.has(slot.slice(2)) ? [[slot, pick(field, cell)]] : [],
    ),
  ]);

  const passed = passedRings.get(ring.app) ?? new Set<string>();

  if (passed.has(key)) return;

  const before = ring.verdicts.low.length + ring.verdicts.unknown.length;

  compareRing(ring, cell, ringTree, base, gapless, scheme);

  if (before === ring.verdicts.low.length + ring.verdicts.unknown.length) {
    passed.add(key);
    passedRings.set(ring.app, passed);
  }
};

// Rows with different geometry can draw the same ring. Only reuse successful color
// comparisons after checking visibility and clipping on the individual row.
const passedRings = new WeakMap<App, Set<string>>();

const compareRing = (
  ring: RingRead,
  cell: Cell,
  ringTree: Tree,
  base: Scope,
  gapless: boolean,
  colorScheme: string | undefined,
): void => {
  const choices = choicesOf(ring.app, openGroups(ring.app, ring.read), cell, ring.read);
  const schemes = schemesOf(ring.app, colorScheme, ring.on, false).schemes;

  checkChoices(choices, base, ring.verdicts, (choice, scope) => {
    for (const scheme of schemes) {
      readRingIn(ring, {
        cell,
        scope,
        choice,
        scheme,
        ringTree,
        inside: ring.facet === "inside",
        gapless,
      });
    }

    return true;
  });
};

// The widths of an outline's keywords, in CSS pixels.
const lineWidths = new Map([
  ["thin", 1],
  ["medium", 3],
  ["thick", 5],
]);

// A length in CSS pixels where the build can read it: px, rem at 16px, an outline's keywords.
const lengthOf = (text: string): number | undefined => {
  const trimmed = text.trim().toLowerCase();
  const keyword = lineWidths.get(trimmed);

  if (keyword !== undefined) return keyword;

  const found = /^(-?[\d.]+)(px|rem)?$/.exec(trimmed);

  if (found === null || (found[2] === undefined && Number(found[1]) !== 0)) return undefined;

  return Number(found[1]) * (found[2] === "rem" ? 16 : 1);
};

interface RingAt {
  readonly cell: Cell;
  readonly scope: Scope;
  readonly choice: Choice;
  readonly scheme: "light" | "dark";
  readonly ringTree: Tree;
  readonly inside: boolean;
  /** An outline outside the box with no gap: it lies against the element's own fill too. */
  readonly gapless: boolean;
}

/** What a ring lies on: a fill, the scope read on it and the ink an inherited color is there. */
interface RingUnder {
  readonly fill: Painted;
  readonly said: string;
  readonly scope: Scope;
  /** The color the element inherits there: a surface's ink, or none the build knows. */
  readonly ink: Tree | undefined;
}

// What a ring lies against in a scheme: its own fill where it is drawn inside the box, composited
// over each surface where that fill lets it show; each surface of the scheme outside the box, and
// the element's own fill too where the ring has no gap. `undefined` where the app makes no
// surface for it, and "unknown" where it lies on `Surface.unknown`.
const ringUnders = (
  ring: RingRead,
  at: RingAt,
): ReadonlyArray<RingUnder> | "unknown" | undefined => {
  const fillTree = pick(ring.fieldAt("backgroundColor"), at.cell);

  const ownFill =
    fillTree === undefined
      ? undefined
      : known(() => painted(colorFrom(resolved(at.scope, fillTree), at.scheme)));

  const ownSaid = `${at.inside ? "inside" : "against"} its own backgroundColor ${shownOf(fillTree ?? [])}`;

  if (at.inside && ownFill !== undefined && opaque(ownFill)) {
    return [{ fill: ownFill, said: ownSaid, scope: at.scope, ink: undefined }];
  }

  if (ring.on?.includes(unknownName) === true) return "unknown";

  const named = ringSurfaces(ring);

  if (named.length === 0) return undefined;

  const surfaces = named.flatMap((surface) => {
    // A surface that follows the page is drawn in the app's schemes alone.
    const drawn = surface.scheme === undefined ? ring.app.schemes : [surface.scheme];

    if (!drawn.includes(at.scheme)) return [];

    return surfaceCells(surface, at.cell).flatMap((cell) => {
      const scope: Scope = { ...at.scope, env: surfaceEnv(surface, cell, at.scope.env) };

      const fill = known(() =>
        painted(colorFrom(resolved(scope, pick(surface.fill, cell) ?? []), at.scheme)),
      );

      return fill === undefined || !opaque(fill)
        ? []
        : [
            {
              fill,
              said: `on the surface ${surface.shown}${surfaceState(cell)}, ${hex(fill.low)}`,
              scope,
              ink: pick(surface.ink, cell),
            },
          ];
    });
  });

  // Inside the box over a fill that lets the surface show: the two composited.
  if (at.inside && ownFill !== undefined) {
    return surfaces.map((under) => ({
      ...under,
      fill: over(ownFill, under.fill),
      said: `${ownSaid} ${under.said}`,
    }));
  }

  // Outside the box with no gap: against its own fill as well, where it is drawn.
  if (at.gapless && ownFill !== undefined) {
    return [
      ...surfaces,
      ...surfaces.map((under) => ({
        ...under,
        fill: over(ownFill, under.fill),
        said: `${ownSaid}, ${under.said}`,
      })),
    ];
  }

  return surfaces;
};

// A ring of two colors, held 9:1 apart so that one is 3:1 from any backdrop.
const readHalo = (
  ring: RingRead,
  at: RingAt,
  branch: string,
  shownRing: Painted,
  halo: Rgba,
  haloTree: Tree,
): void => {
  const ratio = halo[3] < 1 ? 1 : worst(shownRing, painted(halo));

  if (ratio >= 9) return;

  ring.verdicts.low.push({
    row: ring.row,
    branch,
    pair: `focus outline color ${shownOf(at.ringTree)} (${hex(shownRing.low)}) beside its halo ${shownOf(haloTree)}`,
    verdict: `is ${ratioText(ratio)} at worst rounding; a ring of two colors holds them 9:1 apart, so that one is 3:1 from any backdrop (WCAG technique C40).`,
    field: ring.color,
    fix: "Give the ring and its halo colors 9:1 apart, as #0b0b0b and #ffffff.",
  });
};

// A ring of one color over one thing it lies on. A surface may theme the ring's color for what
// lies on it: the ring is read in its scope.
const readRingOver = (
  ring: RingRead,
  at: RingAt,
  branch: string,
  shownRing: Painted,
  under: RingUnder,
): void => {
  const there =
    under.scope === at.scope
      ? shownRing
      : known(() => painted(colorFrom(resolved(under.scope, at.ringTree), at.scheme)));

  if (there === undefined) return;

  const ratio = worst(there, under.fill);

  if (ratio >= 3) return;

  ring.verdicts.low.push({
    row: ring.row,
    branch: `${branch}, ${under.said}`,
    pair: `focus outline color ${shownOf(at.ringTree)} (${hex(there.low)}) over ${hex(under.fill.low)}`,
    verdict: `is ${ratioText(ratio)} at worst rounding; a focus indicator needs 3:1 against what is next to it (WCAG 2.2 1.4.11).`,
    field: ring.color,
    fix: "Change the ring's color, theme it on that surface, or give it a halo 9:1 from it (WCAG technique C40).",
  });
};

// A ring in one scheme and choice of themes, against each thing it lies on (F2, F3). Its color
// is opaque: Chromium draws no ring in a clear one. A ring with a halo holds the two colors 9:1
// apart: one of them is then 3:1 from any backdrop, equal at their geometric mean.
const readRingIn = (ring: RingRead, at: RingAt): void => {
  const text = attempt(() => resolved(at.scope, at.ringTree));
  const branch = `${at.scheme} scheme, ${cellText(at.cell)}${at.choice.said}`;

  const unknown = (reason: string, said: string, fix?: string): void => {
    ring.verdicts.unknown.push({
      row: ring.row,
      branch: `${branch}${said === "" ? "" : `, ${said}`}`,
      pair: `focus outline color ${shownOf(at.ringTree)}`,
      unknown: reason,
      field: ring.color ?? ring.fieldAt("outlineStyle"),
      fix: fix ?? "Give the ring a color the build knows, apart from what it lies on by 3:1.",
    });
  };

  if (text instanceof Unresolvable) return unknown(text.reason, "");

  const color = attempt(() => colorFrom(text, at.scheme));

  if (color instanceof Unresolvable) return unknown(color.reason, "");

  if (color[3] < 1) {
    ring.verdicts.low.push({
      row: ring.row,
      branch,
      pair: `focus outline color ${shownOf(at.ringTree)} (${text})`,
      verdict:
        "is not opaque: a focus ring's color must be opaque, Chromium draws no ring in a clear one (WCAG 2.2 2.4.7).",
      field: ring.color,
      fix: "Give the ring an opaque color, in every scheme and theme.",
    });

    return;
  }

  const shownRing = painted(color);
  const haloTree = pick(ring.fieldAt("halo"), at.cell);

  // A ring of two colors: 9:1 apart, and nothing else is read.
  if (haloTree !== undefined) {
    const halo = attempt(() => colorFrom(resolved(at.scope, haloTree), at.scheme));

    if (halo instanceof Unresolvable) return unknown(halo.reason, "its halo");

    readHalo(ring, at, branch, shownRing, halo, haloTree);

    return;
  }

  const unders = ringUnders(ring, at);

  if (unders === "unknown") {
    return unknown(
      "what it lies on, Surface.unknown: a ring of one color is 3:1 from no color of every backdrop",
      "on Surface.unknown",
      "Give the ring a halo 9:1 from its color, Focus.ring({ color, halo, ... }), which is seen over any backdrop (WCAG technique C40).",
    );
  }

  if (unders === undefined) {
    return unknown(
      "what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's",
      "",
    );
  }

  for (const under of unders) readRingOver(ring, at, branch, shownRing, under);
};

// The one token a field holds in every cell, as `Surface.page` writes it: its id, or none.
const onlyToken = (field: Field | undefined): string | undefined => {
  const [branch] = field?.branches ?? [];

  const piece =
    field?.branches.length === 1 && branch?.lits.length === 0 && branch.value.length === 1
      ? branch.value[0]
      : undefined;

  return piece !== undefined && !Predicate.isString(piece) && Ref.$is("Var")(piece)
    ? piece.id
    : undefined;
};

// The surfaces of the ground whose own look a row is, `Surface.page(ground)` as `<html>` draws
// it: its fill and its ink are the ground's two tokens. `<html>` lies on no other surface. Read
// on one, the ground's fill there is that surface's and the ink the ground's, which no element
// draws: a light page read on a dark region was 1.04:1 (scratchpad/verify-b2-author p1).
export const pageOf = (app: App, row: Row): ReadonlyArray<string> | undefined => {
  const fill = onlyToken(row.slots.get("backgroundColor")?.field);
  const ink = onlyToken(row.slots.get("color")?.field);
  const group = fill === undefined ? undefined : groupOf(fill);

  if (group === undefined || fill !== `${group}.fill` || ink !== `${group}.ink`) return undefined;

  const names = app.surfaces.flatMap((surface) =>
    surface.kind === "ground" && surface.group === group ? [surface.id] : [],
  );

  return names.length === 0 ? undefined : names;
};

// Whether a row that sets no color and no fill changes what the text it inherits is drawn with.
// The keys besides a color and a fill do: an element that sets one fades, filters or rescopes
// it. So do keyframes that set a color, a fill or an opacity, in each frame they hold it in
// (round keys1 P6: #777777 held on #767676, 1.01:1, in three engines). A placeholder whose color
// no look sets is the engine's, which is read too.
const changesText = (app: App, fieldAt: (id: string) => Field | undefined): boolean =>
  ["backgroundImage", ...effects, "opacity", "colorScheme", "backgroundClip"].some(
    (id) => fieldAt(id) !== undefined,
  ) || framesColor(app, fieldAt("animationName"));

// The color of text as a sentence names it: a row that sets none draws the color it inherits.
const textColor = (tree: Tree | undefined): string =>
  tree === undefined ? "the text color it inherits" : `text color ${shownOf(tree)}`;

// The color a row's text, or a pseudo-element's, is drawn in. A pseudo-element's color of
// inherit, unset or currentColor is its element's (round gemini1: a ::before and a ::marker of
// inherit were refused with a sentence of ::placeholder). A placeholder's is the engine's own grey
// wherever it states none.
const inkOf = (
  fieldAt: (id: string) => Field | undefined,
  pseudo: string,
  mark?: string,
): Field | undefined => {
  if (mark !== undefined) return fieldAt(pseudo + mark);

  const own = fieldAt(`${pseudo}WebkitTextFillColor`) ?? fieldAt(`${pseudo}color`);

  const inherits =
    pseudo !== "" &&
    pseudo !== placeholder &&
    own !== undefined &&
    own.branches.every(
      (branch) =>
        branch.value.length === 1 &&
        Predicate.isString(branch.value[0]) &&
        /^(?:inherit|unset|currentcolor)$/i.test(branch.value[0]),
    );

  return inherits ? (fieldAt("WebkitTextFillColor") ?? fieldAt("color")) : own;
};

const markOpacity = (mark: string | undefined, fieldAt: (key: string) => Field | undefined) =>
  mark === "stroke" || mark === "fill" ? fieldAt(`${mark}Opacity`) : undefined;

const markColors = (ink: Field | undefined, pseudo: string, fieldAt: RowRead["fieldAt"]) => {
  if (!ink?.branches.some((branch) => branch.value[0] === "currentColor")) return [];

  return pseudo === "" ? [fieldAt("color")] : [fieldAt(pseudo + "color"), fieldAt("color")];
};

const readRow = (app: App, row: Row, pseudo: string, verdicts: Verdicts, mark?: string): void => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const ink = inkOf(fieldAt, pseudo, mark);

  // A pseudo-element draws its text over its own fill, a Surface's, or else over its element's.
  const paint = fieldAt(pseudo + "backgroundColor") ?? fieldAt("backgroundColor");

  // An element that is a region is read where the region is made, and its row held to it. An
  // own surface's element is read as any element is: over its fill, on what it lies on.
  if (
    mark === undefined &&
    regionOf(app, row) !== undefined &&
    (pseudo === "" || pseudo === placeholder)
  )
    return;

  if (pseudo === "" && ink === undefined && paint === undefined && !changesText(app, fieldAt)) {
    return;
  }

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  // What the colors read: a theme of an opacity or a filter is a choice of the colors' as a
  // theme of a color is.
  const local = (id: string) => fieldAt(pseudo + id);
  const paintOpacity = markOpacity(mark, local);

  const colorFields = fieldsOf([
    ink,
    paintOpacity,
    ...markColors(ink, pseudo, fieldAt),
    paint,
    fieldAt("backgroundImage"),
    fieldAt("opacity"),
    pseudo === "" ? undefined : fieldAt(`${pseudo}opacity`),
    ...effects.map(fieldAt),
  ]);

  const sizeFields = fieldsOf([
    fieldAt(`${pseudo}fontSize`) ?? fieldAt("fontSize"),
    fieldAt(`${pseudo}fontWeight`) ?? fieldAt("fontWeight"),
    fieldAt("fontSizeAdjust"),
    fieldAt("zoom"),
    fieldAt("scale"),
    fieldAt("transform"),
    fieldAt("rotate"),
  ]);

  const control = fieldsOf([
    ...(markPaints.get(mark ?? "") ?? []).map(local),
    fieldAt("forcedColorAdjust"),
    fieldAt("colorScheme"),
    fieldAt("contrast"),
    fieldAt("backgroundClip"),
    fieldAt("display"),
    ...(pseudo === ""
      ? [
          "animationName",
          "animationFillMode",
          "animationDirection",
          "animationIterationCount",
          "animationPlayState",
          "animationDelay",
          "animationDuration",
          "animationTimeline",
        ].map(fieldAt)
      : []),
  ]);

  // The tokens the colors read, and those of the size: a theme of a size is read for the size
  // alone, and is no choice of the colors'.
  const tokens = tokensIn(app, treesOf(colorFields), own);
  const sized = tokensIn(app, treesOf(sizeFields), own);
  const ownRead = [...tokens, ...sized].flatMap((id) => own.get(`--${id}`) ?? []);
  const read = [...colorFields, ...sizeFields, ...control, ...ownRead];

  const atoms = [
    ...new Set(
      [
        ...read.flatMap((field) => field.branches.flatMap((branch) => branch.lits)),
        ...literalsOf(app, tokens),
        ...literalsOf(app, sized),
        // A row that keeps its colors under forced colors is read there too (X2).
        ...(fieldAt("kept") === undefined ? [] : ["@forced-colors"]),
      ].map(atomOf),
    ),
  ].sort();

  const open = (ids: ReadonlySet<string>): ReadonlyArray<string> => openGroups(app, ids);

  const on =
    (pseudo === "" ? pageOf(app, row) : undefined) ??
    fieldAt("on")?.branches[0]?.value.filter(Predicate.isString);

  // A box taken out of the flow lies over whatever is under it where it is placed, which the
  // build does not know: text in it needs a fill of its own, or `on` naming what it lies on.
  const positioned = on === undefined && isPositioned(row);

  const asked: RowRead = {
    mark,
    app,
    row,
    pseudo,
    verdicts,
    fieldAt,
    ink,
    paint,
    image: fieldAt("backgroundImage"),
    opacity: fieldAt("opacity"),
    ownOpacity: pseudo === "" ? undefined : local("opacity"),
    paintOpacity,
    own,
    on: positioned ? [unknownName] : on,
    positioned,
    groups: open(new Set([...tokens, ...app.underneath])),
    sizeGroups: open(sized),
    read: new Set([...tokens, ...sized, ...app.underneath]),
    readsGround: [...tokens].some((id) => app.grounds.has(groupOf(id))),
  };

  const seen = new Set<string>();

  for (const cell of cellsOf(atoms)) {
    // Two cells that pick the same branch of every field read, under the same conditions of the
    // page, which tokens read, draw the same: the first is read.
    const signature = `${read
      .map((field) =>
        field.branches.reduce((at, branch, index) => (holds(branch.lits, cell) ? index : at), -1),
      )
      .join(",")}|${[...cell].filter(isPageLiteral).sort().join("&")}`;

    if (seen.has(signature)) continue;

    seen.add(signature);
    readCell(asked, cell);
  }
};

// The factor `zoom` scales an element's text by, where the build can read it: a number or a
// percentage. The engines give `font-size` as written and draw it scaled: 24px at a zoom of 0.5
// is drawn 12px high (scratchpad/verify-b2-contrast F5).
const zoomOf = (text: string | undefined): number | undefined => {
  if (text === undefined || text === "normal" || text === "reset") return 1;

  const found = /^([\d.]+)(%?)$/.exec(text.trim());

  // A zoom of 0 is drawn as 1 in Chromium, Firefox and WebKit (scratchpad/verify-c3-measure
  // engine-zoom0.mjs): the engines keep the legacy reading.
  return found === null
    ? undefined
    : Number(found[1]) === 0
      ? 1
      : Number(found[1]) / (found[2] === "%" ? 100 : 1);
};

// A factor of `scale` or of a scale in `transform`: a number or a percentage.
const factorOf = (text: string | undefined): number | undefined => {
  const found = /^(-?[\d.]+(?:e-?\d+)?)(%?)$/.exec(text?.trim() ?? "");

  return found === null ? undefined : Math.abs(Number(found[1]) / (found[2] === "%" ? 100 : 1));
};

// The least factor `scale` draws an element's text at, where the build can read it: of its two
// axes on the screen, the smaller.
const scaleOf = (text: string | undefined): number | undefined => {
  if (text === undefined || text.trim() === "none") return 1;

  const factors = text.trim().split(/\s+/).map(factorOf);

  if (factors.some((factor) => factor === undefined) || factors.length > 3) return undefined;

  const [x = 1, y = x] = factors.flatMap((factor) => (factor === undefined ? [] : [factor]));

  return Math.min(x, y);
};

// The factors one function of `transform` scales by across and down, where the build can read
// them: a scale, and a move or a turn in the plane, which keep a size. A skew, a matrix of a
// turn and a move in depth are read as none.
const stepOf = (name: string, inner: string): readonly [number, number] | undefined => {
  const values = argumentsOf(inner).map((each) => each.trim());
  const factors = values.map(factorOf);
  const lower = name.toLowerCase();

  if (/^(?:translate[xy]?|rotatez?|scalez)$/.test(lower)) return [1, 1];

  if (factors.some((factor) => factor === undefined)) return undefined;

  const [a = 1, b = a, , d = 1] = factors.flatMap((factor) =>
    factor === undefined ? [] : [factor],
  );

  // A matrix that neither turns nor skews: its scale is on its diagonal.
  const flat = values.length === 6 && values[1] === "0" && values[2] === "0";

  const scaled = new Map<string, readonly [number, number] | undefined>([
    ["scale", [a, b]],
    ["scale3d", [a, b]],
    ["scalex", [a, 1]],
    ["scaley", [1, a]],
    ["matrix", flat ? [a, d] : undefined],
  ]);

  return scaled.get(lower);
};

// The least factor `transform` draws an element's text at, where the build can read it: of its
// two axes on the screen, the smaller, across every function.
export const transformOf = (text: string | undefined): number | undefined => {
  if (text === undefined || text.trim() === "none") return 1;

  const calls = transformCalls(text);
  let x = 1;
  let y = 1;

  for (const call of calls) {
    const step = call ? stepOf(call[1] ?? "", call[2] ?? "") : undefined;

    if (step === undefined) return undefined;

    x *= step[0];
    y *= step[1];
  }

  const least = Math.min(x, y);

  return Number.isNaN(least) ? undefined : least;
};

// Whether text in a cell is large: under every theme of what its size reads. A size the build
// cannot read is not large, nor one `zoom`, `scale` or `transform` makes smaller by a factor it
// cannot read, nor one `fontSizeAdjust` draws at the height of another font's letters. The
// engines give `font-size` as written and draw it scaled: 24px at a scale of 0.5 is drawn 14px
// high (scratchpad/verify-b3-contrast S1).
const isLarge = (asked: RowRead, cell: Cell, base: Scope): boolean => {
  const size = pick(asked.fieldAt(`${asked.pseudo}fontSize`) ?? asked.fieldAt("fontSize"), cell);

  const weight = pick(
    asked.fieldAt(`${asked.pseudo}fontWeight`) ?? asked.fieldAt("fontWeight"),
    cell,
  );

  return (
    size !== undefined &&
    choicesOf(asked.app, asked.sizeGroups, cell, asked.read).every((choice) => {
      const at: Scope = { ...base, env: (id) => choice.tokens.get(id) };
      const pixels = pixelsOf(known(() => resolved(at, size)));

      const heavy = weightOf(
        known(() => (weight === undefined ? undefined : resolved(at, weight))),
      );

      const say = (id: string): string | undefined => {
        const tree = pick(asked.fieldAt(id), cell);

        return tree === undefined ? undefined : (known(() => resolved(at, tree)) ?? "?");
      };

      // A turn of the element in depth draws its text shorter (round c1 C3): any turn but none
      // is read as a factor the build does not know.
      // A turn in the plane, of any angle, draws it at its size (round c2: a quarter turn was
      // refused); one about the x or y axis does not.
      const turned = say("rotate");

      const turn =
        turned === undefined ||
        /^(?:none|-?[\d.]+(?:deg|rad|turn|grad)?|z\s+-?[\d.]+(?:deg|rad|turn|grad)?)$/.test(
          turned.trim(),
        )
          ? 1
          : undefined;

      const factors = [
        zoomOf(say("zoom")),
        scaleOf(say("scale")),
        transformOf(say("transform")),
        turn,
      ];

      const zoom = factors.some((factor) => factor === undefined)
        ? undefined
        : factors.reduce<number>((product, factor) => product * (factor ?? 1), 1);

      const adjust = pick(asked.fieldAt("fontSizeAdjust"), cell);

      const adjusted = adjust !== undefined && (known(() => resolved(at, adjust)) ?? "") !== "none";

      if (pixels === undefined || zoom === undefined || adjusted) return false;

      const drawn = pixels * zoom;

      // WCAG's 18pt and 14pt: 24px and 18.667px.
      return drawn >= 24 || (drawn >= 56 / 3 - 1e-9 && heavy >= 700);
    })
  );
};

// The opacity of a cell, the element's and a placeholder's own together, or why it is unknown:
// the element's is the one its keyframes hold it at where they do.
const opacityIn = (asked: CellRead, cell: Cell, base: Scope): number | Unresolvable => {
  const of = (tree: Tree | undefined): number =>
    tree === undefined ? 1 : opacityOf(resolved(base, tree));

  return attempt(
    () => of(asked.frameOpacity ?? pick(asked.opacity, cell)) * of(pick(asked.ownOpacity, cell)),
  );
};

// A filter or a blend mode changes the colors after they are painted, which the build does not
// evaluate: `contrast(0.2)` draws #171717 on white at 1.87:1, `screen` at 1:1. Says whether a
// cell has one, which is refused.
const isFiltered = (asked: RowRead, cell: Cell, base: Scope): boolean =>
  (["filter", "mixBlendMode"] as const).some((id) => {
    const tree = pick(asked.fieldAt(id), cell);

    if (
      tree === undefined ||
      isIdle(
        id,
        known(() => resolved(base, tree)),
      )
    )
      return false;

    asked.verdicts.unknown.push({
      row: asked.row,
      branch: cellText(cell),
      pair: `${id} ${shownOf(tree)}`,
      unknown: `a ${id === "filter" ? "filter" : "blend mode"}, which changes the colors drawn after they are painted and which the build does not evaluate`,
      field: asked.fieldAt(id),
      fix: `Give "${id}" the value ${idle[id]} where the element draws text, or say why it draws none with contrast: Contrast.nothing({ because }).`,
    });

    return true;
  });

// What a cell paints under its text, for a sentence.
const paintsOf = (paintTree: Tree | undefined, underTree: Tree | undefined): string => {
  if (paintTree !== undefined) return `backgroundColor ${shownOf(paintTree)}`;

  return underTree === undefined
    ? "no fill of its own"
    : `its element's backgroundColor ${shownOf(underTree)}`;
};

// The alpha of a color in a cell, where the build can read it.
const alphaOf = (tree: Tree, base: Scope): number | undefined =>
  known(() => colorFrom(resolved(base, tree), "light")[3]);

// A field's value in a cell, as a visited link draws it: the engines take a visited color's
// alpha from the value of the link that is not, so a fill transparent there is never drawn
// (Firefox draws #fff on a visited fill of #000 over white at 1:1; F8).
const visitedOf = (field: Field | undefined, cell: Cell, base: Scope): Tree | undefined => {
  const tree = pick(field, cell);

  if (tree === undefined || !cell.has(":visited")) return tree;

  const unvisited = pick(field, new Set([...cell].filter((literal) => literal !== ":visited")));

  return unvisited !== undefined && alphaOf(unvisited, base) === 0 ? unvisited : tree;
};

// A visited link's text, where the link that is not visited draws a translucent color: the engines
// draw the visited color with that alpha, a mix the check does not read (round neon M3:
// rgb(0 0 0 / 0.58) beside #005fcc under :visited drew 2.66:1 in Firefox). `null` then.
const visitedInk = (asked: RowRead, cell: Cell, base: Scope): Tree | undefined | null => {
  const tree = visitedOf(asked.ink, cell, base);

  if (asked.mark !== undefined && tree?.[0] === "currentColor")
    return pick(asked.fieldAt(asked.pseudo + "color"), cell) ?? pick(asked.fieldAt("color"), cell);

  if (tree === undefined || !cell.has(":visited")) return tree;

  const unvisited = pick(asked.ink, new Set([...cell].filter((literal) => literal !== ":visited")));

  if (unvisited === undefined) return tree;

  const alpha = alphaOf(unvisited, base);

  if (alpha === undefined || alpha === 0 || alpha === 1) return tree;

  asked.verdicts.unknown.push({
    row: asked.row,
    branch: cellText(cell),
    pair: `${textColor(tree)} on a visited link`,
    unknown: `the alpha of ${shownOf(unvisited)}, which the link draws where it is not visited, and which the engines draw the visited color with`,
    field: asked.ink,
    fix: "Make the color of the link where it is not visited opaque.",
  });

  return null;
};

// The color text clipped to its fill is drawn in: its own, where it is opaque, or the fill
// where it is transparent. A translucent one mixes the two, which is refused; `null` then.
const clippedInk = (asked: RowRead, cell: Cell, base: Scope): Tree | undefined | null => {
  const ink = pick(asked.ink, cell);
  const fill = pick(asked.paint, cell);
  const alpha = ink === undefined ? 1 : alphaOf(ink, base);

  if (alpha === 0) return fill;

  if (alpha === 1) return ink;

  asked.verdicts.unknown.push({
    row: asked.row,
    branch: cellText(cell),
    pair: `${textColor(ink)} over backgroundClip text`,
    unknown:
      "a translucent color over the fill clipped to the text, whose mix the build does not read",
    field: asked.fieldAt("backgroundClip"),
    fix: "Make the color opaque, or transparent to draw the text in the fill.",
  });

  return null;
};

// Where an element paints its fill in a cell. `display: contents` draws no box: the fill and the
// image are never painted, and the text lies on what is under the element (F4).
// `backgroundClip: text` paints the fill inside the glyphs alone: the text lies on what is under
// the element, drawn in its color, or in the fill where the color is transparent (F3, R2).
interface Box {
  /** No box is drawn: `display: contents`. */
  readonly boxless: boolean;
  /** The fill is painted inside the glyphs alone: `backgroundClip: text`. */
  readonly clipped: boolean;
}

const boxOf = (asked: RowRead, say: (field: Field | undefined) => string | undefined): Box => {
  if (asked.pseudo !== "") return { boxless: false, clipped: false };

  const clip = say(asked.fieldAt("backgroundClip"));

  return {
    boxless: say(asked.fieldAt("display")) === "contents",
    clipped: clip !== undefined && /(?:^|[\s,])text(?:$|[\s,])/.test(clip),
  };
};

// An opacity between 0 and 1 fades what the element draws by an amount the check takes only of
// a control that takes no input: a decor holds no text, and an inactive cell is owed no ratio.
// Says whether the cell is so faded, which is refused.
const fadedIn = (
  asked: RowRead,
  cell: Cell,
  stated: string,
  say: (field: Field | undefined) => string | undefined,
): boolean => {
  if (asked.mark !== undefined || stated === "inactive" || isDecor(asked.row)) return false;

  const faded = [asked.opacity, asked.ownOpacity].flatMap((field) => {
    const text = say(field);
    const amount = text === undefined ? undefined : known(() => opacityOf(text));

    return amount !== undefined && amount > 0 && amount < 1 ? [text ?? ""] : [];
  });

  if (faded.length === 0) return false;

  asked.verdicts.unknown.push({
    row: asked.row,
    branch: cellText(cell),
    pair: `an opacity of ${faded.join(" and ")}`,
    unknown: "a fade of the text between 0 and 1, which the check takes only on a disabled element",
    field: asked.opacity ?? asked.ownOpacity,
    fix: "State Contrast.inactive in this cell, or draw the text in a lighter color.",
  });

  return true;
};

// Large text is a statement, `Contrast.large`, read again against the size drawn in the cell
// (S8): where the text is drawn smaller, or by a factor the build cannot read, the statement is
// refused and the text is held to 4.5:1.
const largeHere = (asked: RowRead, cell: Cell, base: Scope): boolean => {
  if (isLarge(asked, cell, base)) return true;

  asked.verdicts.unknown.push({
    row: asked.row,
    branch: cellText(cell),
    pair: "Contrast.large",
    unknown:
      "whether the text is large here: it is drawn below 24px (18.67px bold), or by a zoom, a scale, a transform or a turn the build cannot read",
    field: asked.fieldAt("contrast"),
    fix: "Keep the size Contrast.large states in every cell, with no zoom or scale below 1 and no turn in depth, or hold the text to 4.5:1 without it.",
  });

  return false;
};

// The ratio a cell's colors are held to, and what they draw, as a sentence names it.
const neededOf = (stated: string, large: boolean) => ({
  needed: stated === "mark" || large ? 3 : 4.5,
  what: stated === "mark" ? "a mark" : large ? "large text" : "text",
});

const statementOfCell = (
  asked: RowRead,
  cell: Cell,
  say: (field: Field | undefined) => string | undefined,
) => {
  const statement = say(asked.fieldAt("contrast")) ?? (cell.has(":disabled") ? "inactive" : "text");
  const stated = asked.mark === undefined || statement === "inactive" ? statement : "mark";

  if (asked.mark !== undefined) {
    const branch = pickedBranch(asked.ink, cell);

    if (branch === undefined || branch.decorative) return undefined;

    const [width, style] = markPaints.get(asked.mark) ?? [];

    if (
      style !== undefined &&
      ["none", "hidden"].includes(say(asked.fieldAt(asked.pseudo + style)) ?? "none")
    )
      return undefined;

    if (
      width !== undefined &&
      /^0(?:[a-z%]+)?$/.test(say(asked.fieldAt(asked.pseudo + width)) ?? "")
    )
      return undefined;

    if (say(asked.ink) === "none") return undefined;
  }

  return stated;
};

/** What a cell draws apart from the theme and the scheme, or `undefined` where it draws nothing to read. */
const cellOf = (asked: RowRead, cell: Cell): CellRead | undefined => {
  const base: Scope = { store: asked.app.store, cell, own: asked.own, env: () => undefined };
  const forced = cell.has("@forced-colors");

  const say = (field: Field | undefined): string | undefined => {
    const tree = pick(field, cell);

    return tree === undefined ? undefined : known(() => resolved(base, tree));
  };

  // Under forced colors with `auto` the user's palette is drawn: nothing of the author's.
  if (forced && !keepsColors(say(asked.fieldAt("forcedColorAdjust")) ?? "auto")) return undefined;

  // A cell of `:disabled` is of a control that takes no input, as Contrast.inactive states (S15):
  // the program says so in its condition, and is not asked to say it again (round keys1).
  const stated = statementOfCell(asked, cell, say);

  if (stated === undefined) return undefined;

  if (fadedIn(asked, cell, stated, say)) return undefined;

  if (stated === "nothing" || stated === "inactive") return undefined;

  const { boxless, clipped } = boxOf(asked, say);

  const inkTree = clipped ? clippedInk(asked, cell, base) : visitedInk(asked, cell, base);

  if (inkTree === null) return undefined;

  const inkText = inkTree === undefined ? undefined : known(() => resolved(base, inkTree));

  const paintTree =
    asked.pseudo === "" && !boxless && !clipped ? visitedOf(asked.paint, cell, base) : undefined;

  const underTree = asked.pseudo === "" ? undefined : pick(asked.paint, cell);

  const held = schemesOf(
    asked.app,
    say(asked.fieldAt("colorScheme")),
    asked.on,
    regionOf(asked.app, asked.row) !== undefined,
  );

  return {
    ...asked,
    cell,
    base,
    forced,
    stated,
    inkTree,
    paintTree,
    underTree,
    boxless: boxless || clipped,
    inkUnknown: inkTree === undefined || (inkText !== undefined && isWide(inkText)),
    schemes: held.schemes,
    pinned: held.pinned,
    ...neededOf(stated, stated === "large" && largeHere(asked, cell, base)),
    paintsShown: paintsOf(paintTree, underTree),
  };
};

const readCell = (asked: RowRead, cell: Cell): void => {
  const at = cellOf(asked, cell);

  if (at === undefined) return;

  const image = at.boxless ? undefined : pick(asked.image, cell);

  // A background image under text: the build reads no image.
  if (image !== undefined && known(() => resolved(at.base, image)) !== "none" && !at.inkUnknown) {
    asked.verdicts.unknown.push({
      row: asked.row,
      branch: cellText(cell),
      pair: `${textColor(at.inkTree)} on backgroundImage ${shownOf(image)}`,
      unknown: "an image, whose colors the build does not read",
      field: asked.image,
    });

    return;
  }

  const held = at.pseudo === "" ? heldOf(at) : [];

  if (isUnheld(held)) {
    asked.verdicts.unknown.push({
      row: asked.row,
      branch: cellText(cell),
      pair: `${textColor(at.inkTree)} on ${at.paintsShown}, held by its keyframes`,
      unknown: held.unheld,
      field: asked.fieldAt("animationName"),
      fix:
        held.fix ??
        "Start it at a stop, with a delay of 0s or more, and run it for 5 seconds or less, or draw it on a Surface.decor.",
    });

    return;
  }

  const choices = choicesOf(asked.app, asked.groups, cell, asked.read);

  checkChoices(choices, at.base, at.verdicts, (choice, scope) => {
    // A filter is refused once a cell, under the first theme that has one.
    if (isFiltered(asked, cell, scope)) return false;

    readChoice(at, choice, scope);

    for (const state of held) {
      readChoice(heldAt(at, state), { ...choice, said: `${choice.said}${state.said}` }, scope);
    }

    return true;
  });
};

// Only inherited tokens consulted by a successful check can change its outcome.
// Record misses too: another theme may supply a value where this one used a default.
// Bound the search so distinct themes never turn it into a quadratic scan.
const checkChoices = (
  choices: ReadonlyArray<Choice>,
  base: Scope,
  verdicts: Verdicts,
  checkOne: (choice: Choice, scope: Scope) => boolean,
): void => {
  const passed: Array<ReadonlyMap<string, Tree | undefined>> = [];

  for (const choice of choices) {
    if (passed.some((reads) => agrees(reads, choice))) continue;

    const reads = new Map<string, Tree | undefined>();

    const env: Tokens = (id) => {
      const tree = choice.tokens.get(id);

      reads.set(id, tree);

      return tree;
    };

    const before = failures(verdicts);

    if (!checkOne(choice, { ...base, env })) return;

    if (failures(verdicts) === before && passed.length < 16) passed.push(reads);
  }
};

const failures = (verdicts: Verdicts): number =>
  verdicts.low.length + verdicts.unknown.length + verdicts.unstated.length + verdicts.unseen.length;

const agrees = (reads: ReadonlyMap<string, Tree | undefined>, choice: Choice): boolean => {
  for (const [id, tree] of reads) if (choice.tokens.get(id) !== tree) return false;

  return true;
};

const frameEnds = new Map([
  ["from", 0],
  ["to", 1],
]);

// A frame's offset in an iteration: `from`, `to` or a percentage.
const offsetOf = (stop: string): number =>
  frameEnds.get(stop.trim()) ?? Number.parseFloat(stop.trim()) / 100;

// The keys of keyframes the check reads, by their CSS names.
const framed = new Map([
  ["color", "color"],
  ["-webkit-text-fill-color", "fill"],
  ["background-color", "paint"],
  ["opacity", "opacity"],
]);

/** What keyframes hold an element in: a frame of each key they set, and what a sentence says. */
interface Held {
  readonly trees: ReadonlyMap<string, Tree>;
  readonly said: string;
}

/** Why the frame keyframes hold an element in is not known. */
interface Unheld {
  readonly unheld: string;
  /** What draws it at a stop, where it differs from the sentence of a run's timing. */
  readonly fix?: string;
}

// The value of each key keyframes set at a progress of an iteration: the frame at it, or none
// where no frame sets the key and the element's own holds. Between two frames the value is a
// mix the timing function shapes, which the build does not read.
const frameAt = (
  made: Keyframes,
  progress: number,
  keys: ReadonlyMap<string, string> = framed,
): Map<string, Tree> | Unheld => {
  const out = new Map<string, Tree>();

  for (const [property, key] of keys) {
    // Of two declarations of a key, and of two frames at one offset, the later is drawn.
    const offsets = made.stops.flatMap((stop) => {
      const value = stop.declarations
        .filter((declaration) => declaration.property === property)
        .at(-1)?.value;

      return value === undefined
        ? []
        : stop.stop.split(",").map((each) => [offsetOf(each), value] as const);
    });

    if (offsets.length === 0) continue;

    const exact = offsets.filter(([offset]) => Math.abs(offset - progress) < 1e-9).at(-1);

    if (exact !== undefined) out.set(key, exact[1]);
    else if (progress > 0 && progress < 1) {
      return {
        unheld: `a moment between two frames of "${property}", at ${Math.round(progress * 1000) / 10}% of an iteration`,
      };
    }
  }

  return out;
};

export const isUnheld = <A>(found: ReadonlyArray<A> | Unheld): found is Unheld =>
  Predicate.hasProperty(found, "unheld");

// A token's value in a sum or a product is one operand: `calc(150ms * var(--motion))` is read
// as `150ms * (1)`, so a token whose value is itself a sum keeps its terms together. What the page
// writes when it runs is a word no number is, so a list keeps the items the build can read.
export const numeric = (scope: Scope, tree: Tree, depth = 0): string =>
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

// A number of a list of an animation's key, by the index of the animation.
const listed = (text: string | undefined, index: number, initial: string): string => {
  // A comma inside a function, `cubic-bezier(0.5, -1, 0.5, 2)`, separates its arguments.
  const list = (text ?? initial).split(/,(?![^(]*\))/).map((each) => each.trim());

  return list[index % list.length] ?? initial;
};

// A state a reader stays in for as long as text is read: 5 seconds, as WCAG 2.2 2.2.2 counts
// what moves for longer.
const lasting = 5;

/** How one animation of a list runs: its delay and its duration, in seconds where known. */
interface Run {
  readonly delayed: number | undefined;
  readonly lasts: number | undefined;
  /** The iteration count, the direction and the fill mode, as written. */
  readonly count: string;
  readonly direction: string;
  readonly fill: string;
  /** The timeline, as written: `auto` is the document's clock. */
  readonly timeline: string;
  /**
   * The play state, as written: a run that is not `running` in a cell may have been paused there
   * at any moment, and holds the frame it was paused at for as long as the cell holds.
   */
  readonly playState: string;
}

// The progress of its keyframes a run that fills forwards ends on, from 0 to 1, or `undefined`
// where it ends on no frame (an infinite count, or a fill that keeps no end): a count of 0.5
// ends half way, played backwards where the direction reverses the last iteration. A count of 0
// has no active duration and ends where it starts, at progress 0 of its first iteration (round
// keys2 F2: a fade-in played 0 times and filling forwards held a button at opacity 0 in
// Chromium, Firefox and WebKit, where its last frame was read).
const endOf = (run: Run): number | undefined => {
  if (!/^(?:forwards|both)$/.test(run.fill) || run.count === "infinite") return undefined;

  const count = Number(run.count);

  if (!Number.isFinite(count) || count < 0) return undefined;

  const whole = Math.floor(count);
  const part = count - whole;
  // The iteration the run ends in: the last whole one where the count is whole.
  const last = part === 0 ? Math.max(whole - 1, 0) : whole;
  const progress = count === 0 ? 0 : part === 0 ? 1 : part;

  const reversed =
    run.direction === "reverse" ||
    (run.direction === "alternate" && last % 2 === 1) ||
    (run.direction === "alternate-reverse" && last % 2 === 0);

  return reversed ? 1 - progress : progress;
};

// The keys of keyframes the check reads, as frames declare them.
const readsFrames = (made: Keyframes): boolean =>
  made.stops.some((stop) => stop.declarations.some((each) => framed.has(each.property)));

// Whether a field names, in some branch, keyframes that set a key the check reads.
const framesColor = (app: App, field: Field | undefined): boolean =>
  field?.branches.some((branch) =>
    branch.value.some((piece) => {
      if (Predicate.isString(piece) || !Ref.$is("Frames")(piece)) return false;

      const made = app.store.keyframes.get(piece.id) ?? madeKeyframes(piece.id);

      return made !== undefined && readsFrames(made);
    }),
  ) === true;

/**
 * The frames one animation can leave the element in, of the keys the check reads: every stop,
 * whatever its fill mode, count and direction (round c2: two pale stops played once for an hour,
 * and a pale stop held for half of each of 1000 runs, were taken where only held stops were
 * read). Between two stops the value is a mix the timing function shapes, which is read as
 * transient where a run lasts 5 seconds or less and starts at a stop: a delay the build cannot
 * evaluate or a negative one, and a longer or unknown duration, are not known.
 */
// A run off the document's clock: a timeline of none is inactive, and draws the element's own
// values; a scroll or a view timeline holds the mix between two stops for as long as the reader
// leaves the page scrolled there (round keys1 P1: #000000 to #ffffff over #767676 held at
// 2.86:1 half way, in three engines). `undefined` for the document's clock.
const offClock = (run: Run): ReadonlyArray<Held> | Unheld | undefined => {
  if (run.timeline === "auto") return undefined;

  if (run.timeline === "none") return [];

  return {
    unheld: `a timeline of ${run.timeline}, which holds it between two frames for as long as the page is scrolled there`,
    // A decor holds no text, so it is no fix of text a timeline reveals (round keys2).
    fix: "Run it on the document's clock, with no timeline.",
  };
};

// Why a run on the document's clock holds text between two stops for as long as it is read, or
// `undefined`: a delay that starts it there, a pause, and a run longer than 5 seconds.
const heldBetween = (run: Run): Unheld | undefined => {
  if (run.delayed === undefined || run.delayed < 0) {
    return {
      unheld:
        run.delayed === undefined
          ? "a delay the build cannot evaluate, which may start it between two frames"
          : "a negative delay, which starts it between two frames",
    };
  }

  if (run.playState !== "running") {
    return {
      unheld: `a play state of ${run.playState}, which holds it between two frames for as long as it is paused`,
      fix: 'Pause it where it holds no text, or run it with playState "running".',
    };
  }

  if (run.lasts === undefined || run.lasts > lasting) {
    return {
      unheld: `the frames between two stops, drawn for ${run.lasts === undefined ? "a duration the build cannot evaluate" : `${run.lasts}s, more than 5 seconds`}`,
    };
  }

  return undefined;
};

const framesHeld = (made: Keyframes, run: Run): ReadonlyArray<Held> | Unheld => {
  if (!readsFrames(made)) return [];

  const unheld = offClock(run) ?? heldBetween(run);

  if (unheld !== undefined) return unheld;

  const offsets = [
    ...new Set(made.stops.flatMap((stop) => stop.stop.split(",").map((each) => offsetOf(each)))),
  ];

  // A run that fills forwards on no stop holds the mix between two (round c3: a count of 0.5
  // held #000000 to #ffffff at rgb(205, 205, 205) on #767676, 2.86:1, in Chromium, Firefox and
  // WebKit). An end at 0 or 1 is the implicit first or last frame, the element's own value.
  const end = endOf(run);

  if (
    end !== undefined &&
    end > 0 &&
    end < 1 &&
    !offsets.some((offset) => Math.abs(offset - end) < 1e-9)
  ) {
    return {
      unheld: `an end between two frames, at ${Math.round(end * 1000) / 10}% of its keyframes, which it holds by its fill`,
    };
  }

  const frames: Array<Held> = [];

  for (const progress of offsets) {
    const frame = frameAt(made, progress);

    if (!(frame instanceof Map)) return frame;

    if (frame.size > 0) {
      frames.push({
        trees: frame,
        said: `, at the frame of ${Math.round(progress * 1000) / 10}% of its keyframes`,
      });
    }
  }

  return frames;
};

// The keys of keyframes that hide or move an element and its ring, by their CSS names.
const guardedFramed = new Map([
  ["opacity", "opacity"],
  ["scale", "scale"],
  ["zoom", "zoom"],
  ["rotate", "rotate"],
  ["translate", "translate"],
  ["transform", "transform"],
  ["clip-path", "clipPath"],
  ["offset-path", "offsetPath"],
  ["offset-distance", "offsetDistance"],
  ["offset-anchor", "offsetAnchor"],
  ["offset-position", "offsetPosition"],
  ["offset-rotate", "offsetRotate"],
]);

/** The keys of keyframes that scale what an element draws, by their CSS names. */
export const scalingFramed: ReadonlyMap<string, string> = new Map([
  ["scale", "scale"],
  ["zoom", "zoom"],
  ["transform", "transform"],
  ["rotate", "rotate"],
]);

// Whether a timing function leaves the range of its stops: a cubic Bézier curve whose points pass
// 0 or 1, or a linear() of a point outside them. The value between two stops is then no longer
// between theirs.
const overshoots = (easing: string): boolean =>
  [...easing.matchAll(/(cubic-bezier|linear)\(([^()]*)\)/g)].some(([, name, inner = ""]) => {
    const numbers = inner
      .split(",")
      .map((each) => Number.parseFloat(each.trim().split(/\s+/)[0] ?? ""));

    const outputs = name === "cubic-bezier" ? [numbers[1], numbers[3]] : numbers;

    return outputs.some((value) => value === undefined || !(value >= 0 && value <= 1));
  });

/**
 * The frames one animation holds an element that takes focus in, of the keys that hide or move
 * it (round keys1 P2: a button faded to 0, moved off the page or shrunk to 4px by keyframes it
 * held, in Chromium, Firefox and WebKit). A run of 5 seconds or less that starts on the document's
 * clock passes its stops in a moment, and holds its last frame where it fills forwards and its
 * first through a delay of more than 5 seconds where it fills backwards. One that repeats without
 * end, or runs longer, holds each stop, and the values between them where its timing function
 * keeps to the stops' range. A scroll or a view timeline holds any frame for as long as the page
 * is scrolled there.
 */
const focusHeld = (
  made: Keyframes,
  run: Run & { readonly easing: string },
  keys: ReadonlyMap<string, string>,
): ReadonlyArray<number> | Unheld => {
  const sets = made.stops.some((stop) => stop.declarations.some((each) => keys.has(each.property)));

  if (!sets || run.timeline === "none") return [];

  if (run.timeline !== "auto") {
    return { unheld: `a timeline of ${run.timeline}, which holds any of its frames` };
  }

  if (run.delayed === undefined) {
    return { unheld: "a delay the build cannot evaluate, which may hold it at any frame" };
  }

  // A run paused in a cell holds the frame it was paused at, which may be any of them (round
  // keys2 F1: a fade-in paused held a button at opacity 0 in Chromium, Firefox and WebKit).
  if (
    run.playState !== "running" ||
    run.count === "infinite" ||
    run.lasts === undefined ||
    run.lasts > lasting
  ) {
    return everyStop(made, run);
  }

  const end = endOf(run);
  const reversed = run.direction === "reverse" || run.direction === "alternate-reverse";
  const start = /^(?:backwards|both)$/.test(run.fill) && run.delayed > lasting;

  return [...(end === undefined ? [] : [end]), ...(start ? [reversed ? 1 : 0] : [])];
};

// A run that repeats without end, or for more than 5 seconds, holds each stop, and the values
// between them where its timing function keeps to their range.
const everyStop = (
  made: Keyframes,
  run: Run & { readonly easing: string },
): ReadonlyArray<number> | Unheld => {
  if (overshoots(run.easing)) {
    return {
      unheld: `a timing function of ${run.easing}, which draws it past its stops, ${run.playState === "running" ? `played ${run.count === "infinite" ? "without end" : "for more than 5 seconds"}` : "held where it is paused"}`,
    };
  }

  const offsets = made.stops.flatMap((stop) => stop.stop.split(",").map((each) => offsetOf(each)));

  return [...new Set([...offsets, 0, 1])];
};

/**
 * What the keyframes of a row hold it in, in a cell, of the keys that hide or move it: each frame
 * a value of each key it sets, which stands for the row's own. A later animation of a list sets a
 * key over an earlier one.
 */
export const framesShown = (
  app: App,
  fieldAt: (id: string) => Field | undefined,
  cell: Cell,
  base: Scope,
  keys: ReadonlyMap<string, string> = guardedFramed,
): ReadonlyArray<ReadonlyMap<string, string>> | Unheld => {
  const say = (id: string): string | undefined => {
    const tree = pick(fieldAt(id), cell);

    return tree === undefined ? undefined : (known(() => numeric(base, tree)) ?? "?");
  };

  const ids = (pick(fieldAt("animationName"), cell) ?? []).flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece) ? [piece.id] : [],
  );

  let states: ReadonlyArray<ReadonlyMap<string, string>> = [new Map()];

  for (const [index, id] of ids.entries()) {
    const made = app.store.keyframes.get(id) ?? madeKeyframes(id);

    if (made === undefined) continue;

    const held = focusHeld(
      made,
      {
        delayed: evaluate(listed(say("animationDelay"), index, "0s"), seconds),
        lasts: evaluate(listed(say("animationDuration"), index, "0s"), seconds),
        count: listed(say("animationIterationCount"), index, "1"),
        direction: listed(say("animationDirection"), index, "normal"),
        fill: listed(say("animationFillMode"), index, "none"),
        timeline: listed(say("animationTimeline"), index, "auto"),
        playState: listed(say("animationPlayState"), index, "running"),
        easing: listed(say("animationTimingFunction"), index, "ease"),
      },
      keys,
    );

    if (isUnheld(held)) return held;

    const frames: Array<ReadonlyMap<string, string>> = [];

    for (const progress of held) {
      const frame = frameAt(made, progress, keys);

      if (!(frame instanceof Map)) return frame;

      frames.push(
        new Map(
          [...frame].map(([key, tree]) => [key, known(() => resolved(base, tree)) ?? "?"] as const),
        ),
      );
    }

    if (frames.length > 0) {
      states = states.flatMap((state) => frames.map((frame) => new Map([...state, ...frame])));
    }
  }

  return states.filter((state) => state.size > 0);
};

/**
 * What keyframes can leave an element in: each stop of each animation, as `framesHeld` reads it.
 * Keyframes that end on their first frame, by `alternate` and an even count, or on a frame of
 * 60% at a count of 0.6, left the text at 1.16:1 in Chromium, Firefox and WebKit
 * (scratchpad/verify-b3-contrast K4, K6; verify-b3-rules framesAlternate): a stop is read
 * whatever the fill mode, count and direction.
 */
const heldOf = (at: CellRead): ReadonlyArray<Held> | Unheld => {
  const say = (id: string): string | undefined => {
    const tree = pick(at.fieldAt(id), at.cell);

    return tree === undefined ? undefined : (known(() => numeric(at.base, tree)) ?? "?");
  };

  const ids = (pick(at.fieldAt("animationName"), at.cell) ?? []).flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece) ? [piece.id] : [],
  );

  let states: ReadonlyArray<Held> = [{ trees: new Map(), said: "" }];

  for (const [index, id] of ids.entries()) {
    const made = at.app.store.keyframes.get(id) ?? madeKeyframes(id);

    const frames =
      made === undefined
        ? []
        : framesHeld(made, {
            delayed: evaluate(listed(say("animationDelay"), index, "0s"), seconds),
            lasts: evaluate(listed(say("animationDuration"), index, "0s"), seconds),
            count: listed(say("animationIterationCount"), index, "1"),
            direction: listed(say("animationDirection"), index, "normal"),
            fill: listed(say("animationFillMode"), index, "none"),
            timeline: listed(say("animationTimeline"), index, "auto"),
            playState: listed(say("animationPlayState"), index, "running"),
          });

    if (isUnheld(frames)) return frames;

    // A later animation of the list sets a key over an earlier one.
    if (frames.length > 0) {
      states = states.flatMap((state) =>
        frames.map((frame) => ({
          trees: new Map([...state.trees, ...frame.trees]),
          said: frame.said,
        })),
      );
    }
  }

  return states.filter((state) => state.trees.size > 0);
};

// What an element is drawn in while keyframes hold it: their text's fill over their color, and
// the element's own fill of text over both; their fill and their opacity.
const heldAt = (at: CellRead, held: Held): CellRead => {
  const ownFill = pick(at.fieldAt("WebkitTextFillColor"), at.cell) !== undefined;
  const fill = held.trees.get("fill");
  const color = held.trees.get("color");
  const paint = held.trees.get("paint");
  const inkTree = fill ?? (ownFill ? at.inkTree : (color ?? at.inkTree));
  const inkText = inkTree === undefined ? undefined : known(() => resolved(at.base, inkTree));
  const paintTree = at.boxless ? undefined : (paint ?? at.paintTree);

  return {
    ...at,
    inkTree,
    paintTree,
    frameOpacity: held.trees.get("opacity") ?? at.frameOpacity,
    inkUnknown: inkTree === undefined || (inkText !== undefined && isWide(inkText)),
    paintsShown: paintsOf(paintTree, at.underTree),
  };
};

/** What a choice of themes reads, in each scheme and on each surface. */
interface ChoiceRead extends CellRead {
  readonly scope: Scope;
  /** The opacity of the element and a placeholder's own together, under the choice's themes. */
  readonly opacityOf: number;
  readonly said: string;
  /** What is read on a surface in one of its cells (`surfaceCells`). */
  readonly surfaceScope: (surface: Surface, cell: Cell) => Scope;
}

// What is read on a surface: its fill and ink for the ground's tokens, and its themes, picked
// once a cell of the surface.
const surfaceScopes = (scope: Scope): ((surface: Surface, cell: Cell) => Scope) => {
  const made = new Map<Surface, Map<Cell, Scope>>();

  return (surface, cell) => {
    const bySurface = made.get(surface) ?? new Map<Cell, Scope>();
    const found = bySurface.get(cell);

    made.set(surface, bySurface);

    if (found !== undefined) return found;

    const own = new Map<string, Tree>();

    for (const [slot, field] of surface.themes) {
      const tree = pick(field, cell);

      if (tree !== undefined) own.set(slot.slice(2), tree);
    }

    // A surface themes its ground's fill; its ink is its element's color, and no token. A ground
    // is read as its tokens' defaults, whatever surface the scope was made in.
    const fill = surface.kind === "region" ? pick(surface.fill, cell) : undefined;

    if (fill !== undefined) own.set(`${surface.group}.fill`, fill);

    const grounded = (id: string): boolean =>
      surface.kind === "ground" &&
      (id === `${surface.group}.fill` || id === `${surface.group}.ink`);

    const scoped: Scope = {
      ...scope,
      env: (id) => own.get(id) ?? (grounded(id) ? undefined : scope.env(id)),
    };

    bySurface.set(cell, scoped);

    return scoped;
  };
};

// A choice of themes: the opacity is read in it, as a color is, so a theme that fades the
// element is read faded (F10, R9).
const readChoice = (at: CellRead, choice: Choice, scope: Scope): void => {
  const opacity = opacityIn(at, at.cell, scope);

  if (opacity instanceof Unresolvable) {
    at.verdicts.unknown.push({
      row: at.row,
      branch: `${cellText(at.cell)}${choice.said}`,
      pair: "its opacity",
      unknown: opacity.reason,
      field: at.opacity,
    });

    return;
  }

  if (opacity === 0) return;

  const read: ChoiceRead = {
    ...at,
    opacityOf: opacity,
    scope,
    said: choice.said,
    surfaceScope: surfaceScopes(scope),
  };

  for (const scheme of at.schemes) readScheme(read, scheme);
};

const branchOf = (at: ChoiceRead, scheme: "light" | "dark"): string =>
  `${scheme} scheme, ${cellText(at.cell)}${at.forced ? ", forcedColorAdjust none" : ""}${at.said}`;

// An element that holds one scheme for what is inside it, over a surface that follows the
// page's: `light-dark()` inside it resolves in its scheme, and what lies under it in the other
// (#ededed of the dark scheme over the light page's white, 1.17:1). Says whether it is one,
// which is refused.
const isHeldApart = (at: ChoiceRead, scheme: "light" | "dark", ownOpaque: boolean): boolean => {
  if (!at.pinned || at.pseudo !== "" || ownOpaque) return false;

  at.verdicts.unknown.push({
    row: at.row,
    branch: branchOf(at, scheme),
    pair: `colorScheme ${scheme} over ${at.paintsShown}`,
    unknown: `the scheme of what lies under it: it holds the ${scheme} scheme for itself and what is inside it, while the surface under it follows the page's`,
    field: at.fieldAt("colorScheme"),
    fix: `Make it a surface of that scheme, Surface.make(ground, { fill, ink, scheme: "${scheme}" }), whose fill is read in it.`,
  });

  return true;
};

// A fill that lets what is under it show shows it filtered, which the build does not evaluate.
// Says whether it is, which is refused.
const isBackdropFiltered = (at: ChoiceRead, scheme: "light" | "dark"): boolean => {
  const filter = pick(at.fieldAt("backdropFilter"), at.cell);
  const text = filter === undefined ? "none" : known(() => resolved(at.scope, filter));

  // A blur or a shadow of a surface of one color changes no color of it: #171717 over a white
  // of alpha 0.9 is read over each surface as it is without the blur (scratchpad/verify-b3-contrast
  // G1, G2).
  if (filter === undefined || (text !== undefined && text.replace(blurs, "").trim() === "")) {
    return false;
  }

  at.verdicts.unknown.push({
    row: at.row,
    branch: branchOf(at, scheme),
    pair: `${textColor(at.inkTree)} on ${at.paintsShown}, over backdropFilter ${shownOf(filter)}`,
    unknown:
      "what shows through its fill, which the filter changes and the build does not evaluate",
    field: at.fieldAt("backdropFilter"),
    fix: "Make the fill opaque where the filter is drawn, or give backdropFilter none.",
  });

  return true;
};

const readScheme = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  // Forced colors with `Forced.keep` (X2): two system colors are a pair or are refused, by name,
  // once for both schemes. Colors of the author's are drawn as written in each scheme, and the
  // elements around draw the user's colors: text is read over its own opaque fill alone.
  if (at.forced) {
    if (scheme === at.schemes[0] && readForced(at, branchOf(at, scheme))) return;

    if (at.inkUnknown) return readUnstated(at, scheme);

    if (!isOwnOpaque(at, scheme)) {
      at.verdicts.unknown.push({
        row: at.row,
        branch: branchOf(at, scheme),
        pair: `${textColor(at.inkTree)} on ${at.paintsShown}`,
        unknown:
          "what lies under it under forced colors: the elements around draw the user's colors, which the build does not know",
        field: at.ink,
        fix: "Give this kept row an opaque fill of its own, or say why it holds no text with Contrast.nothing({ because }).",
      });

      return;
    }

    return compare(at, scheme, at.scope, undefined, "");
  }

  const ownOpaque = isOwnOpaque(at, scheme);

  if (isHeldApart(at, scheme, ownOpaque)) return;

  if (at.inkUnknown) return readUnstated(at, scheme);

  // An opaque fill of its own is read on itself, once, unless a region it may lie on themes a
  // token it reads: then under each region's theme (round neon C3: white on white under a
  // region's theme of the own fill's tokens was taken; `Surface.make` says what lies on it is
  // checked with its theme).
  if ((ownOpaque && !at.readsGround && !regionThemed(at)) || isUserFilled(at, scheme)) {
    return compare(at, scheme, at.scope, undefined, regionSaid(at, scheme));
  }

  if (!ownOpaque && isBackdropFiltered(at, scheme)) return;

  readOver(at, scheme, ownOpaque);
};

// Whether a region the row may lie on themes a token the row reads.
const regionThemed = (at: ChoiceRead): boolean =>
  at.app.surfaces.some(
    (surface) =>
      surface.kind === "region" &&
      (at.on === undefined || at.on.includes(surface.id)) &&
      [...surface.themes.keys()].some((id) => at.read.has(id.slice(2))),
  );

// A row read on its own fill in a scheme the app does not draw is read so for a region of it,
// a surface of that scheme it may lie on, which the sentence names: an app of the light scheme
// alone with a dark band was refused "dark scheme" with no band named (scratchpad/verify-s2-author
// marketing-build-m2).
const regionSaid = (at: ChoiceRead, scheme: "light" | "dark"): string => {
  if (at.app.schemes.includes(scheme)) return "";

  const names = at.app.surfaces.flatMap((surface) =>
    surface.scheme === scheme &&
    (at.on === undefined || at.on.includes(unknownName) || at.on.includes(surface.id))
      ? [surface.shown]
      : [],
  );

  return names.length === 0 ? "" : `, where it lies on the surface ${names.join(" or ")}`;
};

// Under forced colors with `none`, a fill of the user's under an ink of the author's: the build
// reads no system color, and the pair is compared to say so.
const isUserFilled = (at: ChoiceRead, scheme: "light" | "dark"): boolean => {
  const { paintTree } = at;

  return (
    at.forced &&
    paintTree !== undefined &&
    attempt(() => colorFrom(resolved(at.scope, paintTree), scheme)) instanceof Unresolvable
  );
};

// Text over each backdrop it may lie on, through its own fill where that lets them show.
const readOver = (at: ChoiceRead, scheme: "light" | "dark", ownOpaque: boolean): void => {
  if (at.positioned && !ownOpaque) {
    at.verdicts.unknown.push({
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `${textColor(at.inkTree)} on ${at.paintsShown}`,
      unknown: "what lies under a positioned box with no fill of its own: this text lies over it",
      field: at.ink,
      fix: "Give it an opaque fill (Surface.own), or name what it lies on (on: [...]).",
    });

    return;
  }

  const under = backdropsOf(at, scheme, ownOpaque);

  if (isUnknowns(under)) {
    if (ownOpaque) compare(at, scheme, at.scope, undefined, "");
    else at.verdicts.unknown.push(under);

    return;
  }

  let common: ReturnType<typeof pairOf> | undefined;

  for (const backdrop of under) {
    const scoped = at.readsGround || backdrop.themes;

    // What reads no token a surface sets is read once, as the element's own scope has it.
    compare(
      at,
      scheme,
      scoped ? backdrop.scope : at.scope,
      ownOpaque ? undefined : backdrop.fill,
      backdrop.said,
      scoped ? undefined : (common ??= pairOf(at, scheme, at.scope)),
    );
  }
};

// Whether the element's own fill, or a placeholder's element's, is opaque in a scheme.
const isOwnOpaque = (at: ChoiceRead, scheme: "light" | "dark"): boolean => {
  const filled = (tree: Tree | undefined): boolean =>
    tree !== undefined &&
    known(() => painted(colorFrom(resolved(at.scope, tree), scheme)).low[3] >= 1) === true;

  return at.opacityOf === 1 && (filled(at.paintTree) || filled(at.underTree));
};

// A cell that draws text it did not say the color of: over a fill or an image it paints, of a
// placeholder the engine colors, or faded by its opacity, which is read with each surface's ink.
const readUnstated = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  if (at.mark !== undefined) return readInherited(at, scheme);

  if (at.pseudo !== "" && at.pseudo !== placeholder) {
    at.verdicts.unknown.push({
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `${at.pseudo.slice(0, -1)} text on ${at.paintsShown}`,
      unknown:
        "a color it takes from around its element, which the build does not know: neither sets one that holds here",
      field: at.fieldAt(`${at.pseudo}color`) ?? at.paint,
      fix: `Give ${at.pseudo.slice(0, -1)} or its element a color that holds in every cell.`,
    });

    return;
  }

  if (at.pseudo !== "") {
    at.verdicts.unknown.push({
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `::placeholder text on ${at.paintsShown}`,
      unknown:
        "the engine's own grey, which WebKit draws at 2.35:1 on white: no branch of the placeholder's color holds here",
      field: at.fieldAt(`${at.pseudo}color`) ?? at.paint,
      fix: "Give ::placeholder a color that holds in every cell: a value at rest.",
    });

    return;
  }

  const image = at.boxless ? undefined : pick(at.image, at.cell);

  if (image !== undefined && known(() => resolved(at.scope, image)) !== "none") {
    at.verdicts.unstated.push({
      row: at.row,
      where: `backgroundImage ${shownOf(image)}, ${branchOf(at, scheme)}`,
      field: at.image ?? at.row.slots.values().next().value?.field ?? { branches: [], reads: [] },
    });

    return;
  }

  const { paintTree } = at;

  if (at.paint !== undefined && paintTree !== undefined) {
    const paint = attempt(() => colorFrom(resolved(at.scope, paintTree), scheme));

    if (paint instanceof Unresolvable || paint[3] > 0) {
      const { inkTree } = at;

      at.verdicts.unstated.push({
        row: at.row,
        where: `${at.paintsShown}, ${branchOf(at, scheme)}`,
        field: at.paint,
        wide: inkTree === undefined ? undefined : known(() => resolved(at.scope, inkTree)),
      });

      return;
    }
  }

  if (at.opacityOf < 1) readInherited(at, scheme);
};

// Text an element inherits, faded by its opacity: each surface's ink over its fill.
const readInherited = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  const under = backdropsOf(at, scheme, false);

  if (isUnknowns(under)) {
    at.verdicts.unknown.push(under);

    return;
  }

  for (const backdrop of under) {
    if (backdrop.ink === undefined) {
      at.verdicts.unstated.push({
        row: at.row,
        where: `opacity ${at.opacityOf} over an unknown color, ${branchOf(at, scheme)}`,
        field: at.opacity ?? { branches: [], reads: [] },
      });

      return;
    }

    compare(
      { ...at, inkTree: backdrop.ink, ink: at.opacity },
      scheme,
      backdrop.scope,
      backdrop.fill,
      `${backdrop.said}, in the surface's ink`,
    );
  }
};

const forcedFix =
  'Under forced colors with forcedColorAdjust none, give the color and the fill branches [Cond.forcedColors] of a pair of system colors, as Css.system("CanvasText") on Css.system("Canvas").';

// A backdrop: the surface's fill as painted, the scope read on it, and what a sentence says.
interface Backdrop {
  readonly fill: Painted;
  readonly scope: Scope;
  readonly said: string;
  /** The surface themes tokens besides its ground's, which what lies on it may read. */
  readonly themes: boolean;
  /** The surface's ink, which an element that sets no color inherits; none on an unknown one. */
  readonly ink: Tree | undefined;
}

const isUnknowns = (found: ReadonlyArray<Backdrop> | Unknowns): found is Unknowns =>
  Predicate.hasProperty(found, "unknown");

const greys = Array.from({ length: 256 }, (_, level) =>
  painted([level / 255, level / 255, level / 255, 1]),
);

// What lies under an element on `Surface.unknown`: any opaque color. Under an opaque fill, black
// and white are the worst. Under a fill that lets it show, the worst is the color that brings
// the fill nearest the ink, which for an opaque ink is a grey: the ratio reads luminance alone,
// and the greys sweep every luminance the fill can take over the cube.
const unknownsOf = (
  at: ChoiceRead,
  scheme: "light" | "dark",
  ownOpaque: boolean,
): ReadonlyArray<Backdrop> | Unknowns => {
  const backdrop = (fill: Painted): Backdrop => ({
    fill,
    scope: at.scope,
    said: `, on Surface.unknown, over ${fill === greys[0] ? "black" : fill === greys[255] ? "white" : hex(fill.low)}`,
    themes: false,
    ink: undefined,
  });

  const ends = [greys[0], greys[255]].flatMap((each) => (each === undefined ? [] : [each]));

  if (ownOpaque) return ends.map(backdrop);

  const colorsOf = pairOf(at, scheme, at.scope);

  if (colorsOf instanceof Unresolvable) return ends.map(backdrop);

  // A translucent ink, or an opacity below 1, mixes the backdrop into the ink as well: the worst
  // backdrop is no longer a grey.
  if (colorsOf[0][3] < 1 || at.opacityOf < 1) {
    return {
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `${textColor(at.inkTree)} on ${at.paintsShown}`,
      unknown: `${at.opacityOf < 1 ? "an opacity below 1" : "a translucent ink"} over a fill that lets Surface.unknown show, whose worst color the build does not find`,
      field: at.ink,
      fix: "Make the element's fill opaque, or the ink opaque at an opacity of 1.",
    };
  }

  // The grey that brings the fill nearest the ink, beside black and white.
  let nearest = ends;
  let least = Number.POSITIVE_INFINITY;

  for (const grey of greys) {
    const [ink, fill] = shown(colorsOf, grey, 1);
    const ratio = worst(ink, fill);

    if (ratio < least) {
      least = ratio;
      nearest = [grey];
    }
  }

  return [...new Set([...ends, ...nearest])].map(backdrop);
};

// What lies under a control's own fill that lets it show: each region's fill and the ground's,
// in the page's literals of the cell and each of the region's own states. A region is opaque
// (`SurfaceMisdrawn` refuses one that is not), and one of another scheme is read in it alone.
const regionFills = (
  at: Pick<ChoiceRead, "app" | "surfaceScope">,
  cell: Cell,
  scheme: "light" | "dark",
): ReadonlyArray<readonly [Painted, string]> => {
  // One backdrop of each color: two regions of one fill are read once.
  const found = new Map<string, readonly [Painted, string]>();

  for (const region of at.app.surfaces) {
    if (region.scheme !== undefined && region.scheme !== scheme) continue;

    for (const each of surfaceCells(region, cell)) {
      const fill = known(() =>
        painted(
          colorFrom(resolved(at.surfaceScope(region, each), pick(region.fill, each) ?? []), scheme),
        ),
      );

      const color = fill === undefined ? "" : `${hex(fill.low)}${hex(fill.high)}`;

      if (fill !== undefined && opaque(fill) && !found.has(color)) {
        found.set(color, [fill, `${region.shown}${surfaceState(each)}`]);
      }
    }
  }

  return [...found.values()];
};

// What lies under the element's fill: each surface it may lie on. A surface of a scheme of its
// own is read in it, and only where the element follows it: an element that sets no scheme
// lies on it in that scheme alone.
const backdropsOf = (
  at: ChoiceRead,
  scheme: "light" | "dark",
  ownOpaque: boolean,
): ReadonlyArray<Backdrop> | Unknowns => {
  if (at.on?.includes(unknownName) === true) return unknownsOf(at, scheme, ownOpaque);

  const named =
    at.on === undefined
      ? at.app.defaults
      : [...at.app.surfaces, ...at.app.owns].filter(
          (surface) => at.on?.includes(surface.id) === true,
        );

  if (named.length === 0) {
    return {
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `${textColor(at.inkTree)} on ${at.paintsShown}`,
      unknown:
        "what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's",
      field: at.ink,
      fix: "Make the page's surface, Surface.ground(name, { fill, ink }), and paint it on <html> with Surface.page(ground); or name what it lies on with on: Surface.unknown.",
    };
  }

  let unread: Surface | undefined;

  const found = named.flatMap((surface): ReadonlyArray<Backdrop> => {
    // A surface that follows the page is drawn in the app's schemes alone: in a region of
    // another, what lies there is read over the region's surface.
    const drawn: ReadonlyArray<"light" | "dark"> =
      surface.scheme === undefined
        ? at.pinned
          ? at.app.schemes
          : at.app.schemes.includes(scheme)
            ? [scheme]
            : []
        : at.pinned || surface.scheme === scheme
          ? [surface.scheme]
          : [];

    return surfaceCells(surface, at.cell).flatMap((cell) => {
      const on = at.surfaceScope(surface, cell);

      return drawn.flatMap((its) => {
        const fill = known(() =>
          painted(colorFrom(resolved(on, pick(surface.fill, cell) ?? []), its)),
        );

        // Under forced colors a surface is the user's, which an author's color is not read over.
        if (fill === undefined && at.forced) unread = surface;

        const said = `, on the surface ${surface.shown}${surfaceState(cell)}${its === scheme ? "" : ` in the ${its} scheme`}`;

        // A region that lets what is under it show is refused by itself. A control's own fill
        // may: it is composited over each region the control may lie on.
        if (fill === undefined || (!opaque(fill) && surface.kind !== "own")) return [];

        const unders: ReadonlyArray<readonly [Painted, string]> = opaque(fill)
          ? [[fill, ""]]
          : regionFills(at, cell, its).map(([region, name]) => [over(fill, region), name]);

        return unders.map(([painted, name]) => ({
          fill: painted,
          scope: on,
          themes: surface.themes.size > 0,
          ink: pick(surface.ink, cell),
          said: `${said}${name === "" ? "" : `, over ${name}`}, ${hex(painted.low)}`,
        }));
      });
    });
  });

  return unread === undefined
    ? found
    : {
        row: at.row,
        branch: branchOf(at, scheme),
        pair: `${textColor(at.inkTree)} on ${at.paintsShown}, over the surface ${unread.shown}`,
        unknown: "a fill of the user's palette under a color of the author's",
        field: at.ink,
        fix: forcedFix,
      };
};

// The proof of `contrast-color()`: white or black, whichever is farther from an opaque fill,
// reaches 4.58:1 at least.
const isContrastColor = (at: ChoiceRead): boolean => {
  const paint = at.paintTree === undefined ? undefined : shownOf(at.paintTree);

  return (
    paint !== undefined &&
    shownOf(at.inkTree ?? []) === `contrast-color(${paint})` &&
    paint.startsWith("alpha(from ") &&
    paint.endsWith("/1)") &&
    at.needed <= 4.5 &&
    at.opacityOf === 1
  );
};

// A pair of system colors forced colors keep apart, drawn outside forced colors: the engines
// draw CanvasText on Canvas at 21:1 in both schemes (scratchpad/verify-b3-contrast X3). Read by
// name, as under forced colors.
const isSystemPair = (at: ChoiceRead, scope: Scope): boolean => {
  const { inkTree, paintTree } = at;

  if (at.forced || inkTree === undefined || paintTree === undefined || at.opacityOf < 1)
    return false;

  const ink = systemOf(known(() => resolved(scope, inkTree)) ?? "");
  const fill = systemOf(known(() => resolved(scope, paintTree)) ?? "");

  return ink !== undefined && fill !== undefined && paired(ink, fill);
};

// The colors of a pair in a scope: the ink, the element's fill and a placeholder's element's.
const pairOf = (
  at: ChoiceRead,
  scheme: "light" | "dark",
  scope: Scope,
): readonly [Rgba, Rgba, Rgba | undefined] | Unresolvable =>
  attempt(() => {
    const ink = colorFrom(resolved(scope, at.inkTree ?? []), scheme);
    const { paintTree, underTree } = at;
    const alpha = pick(at.paintOpacity, at.cell);

    // SVG fill and stroke opacity affect that paint alone. The background keeps its alpha.
    const drawn: Rgba =
      alpha === undefined
        ? ink
        : [ink[0], ink[1], ink[2], ink[3] * opacityOf(resolved(scope, alpha))];

    return [
      drawn,
      paintTree === undefined ? [0, 0, 0, 0] : colorFrom(resolved(scope, paintTree), scheme, ink),
      underTree === undefined ? undefined : colorFrom(resolved(scope, underTree), scheme, ink),
    ] as const;
  });

// Text and its fill as painted, over what lies under the element where its own fill is not
// opaque: an element of an opacity below 1 is its text and its fill at that alpha over it.
const shown = (
  colorsOf: readonly [Rgba, Rgba, Rgba | undefined],
  under: Painted | undefined,
  opacity: number,
): readonly [Painted, Painted] => {
  const [ink, paint, lower] = colorsOf;
  // The layers under the ink, the top first: the element's fill, and under a placeholder the
  // fill of its element.
  const layers = [painted(paint), ...(lower === undefined ? [] : [painted(lower)])];

  const fill =
    under === undefined
      ? layers.reduceRight((below, layer) => over(layer, below))
      : layers.reduceRight((below, layer) => over(layer, below), under);

  const inked = over(painted(ink), fill);

  if (opacity >= 1 || under === undefined) return [inked, fill];

  const alpha = painted([0, 0, 0, opacity]);

  const fade = (color: Painted): Painted =>
    over(
      {
        low: [color.low[0], color.low[1], color.low[2], alpha.low[3]],
        high: [color.high[0], color.high[1], color.high[2], alpha.high[3]],
      },
      under,
    );

  return [fade(inked), fade(fill)];
};

const compare = (
  at: ChoiceRead,
  scheme: "light" | "dark",
  scope: Scope,
  under: Painted | undefined,
  said: string,
  colorsOf = pairOf(at, scheme, scope),
): void => {
  if (colorsOf instanceof Unresolvable) {
    if (isContrastColor(at) || isSystemPair(at, scope)) return;

    const unknown: Unknowns = {
      row: at.row,
      branch: `${branchOf(at, scheme)}${said}`,
      pair: `${textColor(at.inkTree)} on ${at.paintsShown}`,
      unknown: colorsOf.reason,
      field: at.ink,
    };

    at.verdicts.unknown.push(at.forced ? { ...unknown, fix: forcedFix } : unknown);

    return;
  }

  if (at.mark !== undefined && colorsOf[0][3] === 0) return;

  const [ink, fill] = shown(colorsOf, under, at.opacityOf);
  const ratio = worst(ink, fill);

  if (ratio >= at.needed) return;

  at.verdicts.low.push({
    row: at.row,
    branch: `${branchOf(at, scheme)}${said}`,
    pair: `${at.pseudo === "" ? "" : `${at.pseudo.slice(0, -1)} `}${at.mark === undefined ? textColor(at.inkTree) : `${at.mark} ${shownOf(at.inkTree ?? [])}`} (${hex(ink.low)}) on ${at.paintsShown} (${hex(fill.low)})`,
    verdict: `is ${ratioText(ratio)} at worst rounding; ${at.what} needs ${at.needed}:1 (WCAG 2.2 ${at.stated === "mark" ? "1.4.11" : "1.4.3"}).`,
    field: at.paintTree !== undefined && under === undefined ? at.paint : at.ink,
    // In a scheme the app does not draw, the pair is read for a region of it: each token and
    // theme is read in that scheme's half there, which the surface's own theme may set.
    fix: at.app.schemes.includes(scheme)
      ? undefined
      : `Change a color, give its ${scheme} half with Css.lightDark, theme it on the surface with Surface.make's theme, or say what the color draws with contrast.`,
  });
};

// The fills under forced colors a pair is drawn on: its own, or each surface's where it has none.
const forcedFills = (at: ChoiceRead, paint: string): ReadonlyArray<readonly [string, string]> => {
  if (!/^transparent$/i.test(paint)) return [[paint, ""]];

  const named =
    at.on === undefined
      ? at.app.defaults
      : [...at.app.surfaces, ...at.app.owns].filter(
          (surface) => at.on?.includes(surface.id) === true,
        );

  return named.flatMap((surface) =>
    surfaceCells(surface, at.cell).flatMap((cell) => {
      const fill = known(() =>
        resolved(at.surfaceScope(surface, cell), pick(surface.fill, cell) ?? []),
      );

      return fill === undefined
        ? []
        : [[fill, `, on the surface ${surface.shown}${surfaceState(cell)}`] as const];
    }),
  );
};

/**
 * Compares two system colors by name, and says whether it did: a pair with a color of the
 * author's is compared as any other.
 */
const readForced = (at: ChoiceRead, branch: string): boolean => {
  const states = [...at.cell].filter((literal) => literal !== "@forced-colors");
  const { inkTree, paintTree } = at;
  const ink = inkTree === undefined ? undefined : known(() => resolved(at.scope, inkTree));

  const paint =
    paintTree === undefined ? "transparent" : known(() => resolved(at.scope, paintTree));

  // A moment of the pointer: a mix of the user's colors there is not evaluated, since the palette
  // is the user's and the cell lasts while the pointer stays. A color of the author's there is
  // drawn as written, and compared.
  if (
    states.some((literal) => pointer.has(literal)) &&
    ink !== undefined &&
    paint !== undefined &&
    isUsers(ink) &&
    isUsers(paint)
  ) {
    return true;
  }

  const inkName = ink === undefined ? undefined : systemOf(ink);
  const fills = paint === undefined ? [] : forcedFills(at, paint);

  if (inkName === undefined || fills.length === 0) return false;

  if (fills.some(([fill]) => systemOf(fill) === undefined)) return false;

  for (const [fill, said] of fills) {
    if (paired(inkName, fill)) continue;

    const answers = pairs.flatMap(([text, made]) =>
      made.toLowerCase() === fill.toLowerCase() ? [`${text} on ${made}`] : [],
    );

    at.verdicts.low.push({
      row: at.row,
      branch: `${branch}${said}`,
      pair: `text color ${inkName} on ${paintTree === undefined ? "nothing, over" : "backgroundColor"} ${fill}`,
      verdict: `is no pair forced colors keep apart. Use ${answers.join(" or ") || "CanvasText on Canvas or HighlightText on Highlight"}.`,
      field: at.ink,
    });
  }

  return true;
};

// --- The check ---------------------------------------------------------------------------------

/** A refusal of the check, made once its place is read in its source. */
export interface Draft {
  readonly place: Placed;
  readonly make: (place: Placed) => Contrasted | Owed;
}

export const draft = (place: Placed, make: (place: Placed) => Contrasted | Owed): Draft => ({
  place,
  make,
});

const placeAt = (frame: string | undefined): Placed => {
  const found = /^(?:file:\/\/)?(.+):(\d+):(\d+)$/.exec(frame ?? "");

  return found === null ? {} : { file: found[1], line: Number(found[2]), column: Number(found[3]) };
};

export const placeOfField = (field: Field | undefined): Placed =>
  placeAt(field === undefined ? undefined : authorFrame(stackOf(field)));

/**
 * Where a refusal of an element at a field is placed: at the field, or of overrides joined to a
 * recipe's rows, at the caller's override where the field is the recipe's (round contracts1: a
 * refusal of an app's override was placed at a library's fill, which its author cannot change).
 * The sentence names the recipe's row.
 */
export const placeIn = (element: Drawable, field: Field | undefined): Placed => {
  if (element.overrides === undefined || (field !== undefined && overFields.has(field))) {
    return placeOfField(field);
  }

  const caller = element.overrides.at(-1)?.themes?.[0]?.slots;
  const slots = [...(caller?.values() ?? [])];
  const [written = slots[0]] = slots.filter((slot) => slot.statement === undefined);

  return placeOfField(written?.field ?? field);
};

// --- Surfaces ----------------------------------------------------------------------------------

// What one cell of a surface refuses: a fill that is not opaque, or an ink that does not read.
const surfaceRefused = (
  surface: Surface,
  scope: Scope,
  scheme: "light" | "dark",
  branch: string,
): Draft | undefined => {
  const place = placeAt(surface.stack === undefined ? undefined : authorFrame(surface.stack));
  const fillTree = pick(surface.fill, scope.cell) ?? [];
  const inkTree = pick(surface.ink, scope.cell) ?? [];

  const colorsOf = attempt(
    () =>
      [
        colorFrom(resolved(scope, fillTree), scheme),
        colorFrom(resolved(scope, inkTree), scheme),
      ] as const,
  );

  const refused = (issue: string) =>
    draft(place, (at) => new SurfaceMisdrawn({ surface: surface.shown, branch, issue, ...at }));

  if (colorsOf instanceof Unresolvable) {
    return draft(
      place,
      (at) =>
        new Unresolved({
          element: `the surface ${surface.shown}`,
          branch,
          pair: `ink ${shownOf(inkTree)} on fill ${shownOf(fillTree)}`,
          unknown: colorsOf.reason,
          fix: "A surface's fill and ink are colors the build knows.",
          ...at,
        }),
    );
  }

  const [fill, ink] = colorsOf;

  if (fill[3] < 1) {
    return refused(
      `its fill ${shownOf(fillTree)} has an alpha of ${Math.round(fill[3] * 1000) / 1000}. What lies on a surface is checked over its fill alone: make the fill opaque, or make it a control's own fill with Surface.own.`,
    );
  }

  const under = painted(fill);

  const inks = [
    ["ink", inkTree],
    ...(surface.placeholder === undefined
      ? []
      : [["placeholder", pick(surface.placeholder, scope.cell) ?? []] as const]),
  ] as const;

  for (const [what, tree] of inks) {
    const color = what === "ink" ? ink : attempt(() => colorFrom(resolved(scope, tree), scheme));

    if (color instanceof Unresolvable) {
      return draft(
        place,
        (at) =>
          new Unresolved({
            element: `the surface ${surface.shown}`,
            branch,
            pair: `${what} ${shownOf(tree)} on fill ${shownOf(fillTree)}`,
            unknown: color.reason,
            fix: "A surface's fill, ink and placeholder are colors the build knows.",
            ...at,
          }),
      );
    }

    const ratio = worst(over(painted(color), under), under);

    // An ink that does not read on the surface's fill is low contrast, as text is: the fill is
    // opaque here (round a11y examples: a ground's ink below 4.5:1 was called not opaque).
    if (ratio < 4.5) {
      return draft(
        place,
        (at) =>
          new LowContrast({
            element: `the surface ${surface.shown}`,
            branch,
            pair: `its ${what} ${shownOf(tree)} (${hex(color)}) over its fill ${shownOf(fillTree)} (${hex(fill)})`,
            verdict: `is ${ratioText(ratio)} at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3).`,
            fix: `Change the ${what} or the fill.`,
            ...at,
          }),
      );
    }
  }

  return undefined;
};

// What a surface's own tokens are in a cell, beside a choice of themes.
const surfaceEnv =
  (surface: Surface, cell: Cell, inheritedToken: Tokens): Tokens =>
  (id) =>
    pick(surface.themes.get(`--${id}`), cell) ??
    (id === `${surface.group}.fill` && surface.kind !== "ground"
      ? pick(surface.fill, cell)
      : inheritedToken(id));

// The schemes a surface is drawn in: its own alone, where it holds one, or those the app draws.
const surfaceSchemes = (app: App, surface: Surface): ReadonlyArray<Scheme> =>
  surface.scheme === undefined ? app.schemes : [surface.scheme];

/** A surface's fill is opaque, and its ink reads on it, in every cell, scheme and theme. */
const readSurface = (app: App, surface: Surface): Draft | undefined => {
  const fields = fieldsOf([surface.fill, surface.ink, surface.placeholder]);
  const tokens = tokensIn(app, treesOf(fields), new Map());

  const atoms = [
    ...new Set(
      [
        ...[...fields, ...surface.themes.values()].flatMap((field) =>
          field.branches.flatMap((branch) => branch.lits),
        ),
        ...literalsOf(app, tokens),
      ].map(atomOf),
    ),
  ].sort();

  const groups = openGroups(app, tokens);

  // Under forced colors a surface is the user's.
  const cells = cellsOf(atoms).filter((cell) => !cell.has("@forced-colors"));

  for (const cell of cells) {
    for (const choice of choicesOf(app, groups, cell, tokens)) {
      const scope: Scope = {
        store: app.store,
        cell,
        own: new Map(),
        env: surfaceEnv(surface, cell, (id) => choice.tokens.get(id)),
      };

      const refused = surfaceSchemes(app, surface).reduce<Draft | undefined>(
        (found, scheme) =>
          found ??
          surfaceRefused(
            surface,
            scope,
            scheme,
            `${scheme} scheme, ${cellText(cell)}${choice.said}`,
          ),
        undefined,
      );

      if (refused !== undefined) return refused;
    }
  }

  return undefined;
};

// An element that is a surface paints the surface's fill and ink and no other: what lies on it
// is read over that fill.
const paintsItsSurface = (row: Row, surface: Surface): boolean => {
  const paints = (id: string, token: string): boolean =>
    (row.slots.get(id)?.field.branches ?? []).every(
      (branch) =>
        branch.lits.length === 0 &&
        branch.value.length === 1 &&
        Ref.$is("Var")(branch.value[0]) &&
        branch.value[0].id === `${surface.group}.${token}`,
    );

  return (
    paints("backgroundColor", "fill") &&
    sameField(row.slots.get("color")?.field, surface.ink) &&
    sameField(row.slots.get(`--${surface.group}.fill`)?.field, surface.fill)
  );
};

// What of a region's own row draws its text in other colors than the region's pair, as the key
// and a sentence of why: a fill of text, a placeholder of its own, an opacity between 0 and 1
// outside a disabled cell (its own, or one its keyframes hold it at), and keyframes that set a
// color of text. A ring is read as any element's. A popup that fades or grows in as it opens is
// taken: its keyframes end at its own opacity (round gemini1 R3: a region its keyframes held at
// 0.12 drew 1.30:1 in Chromium, Firefox and WebKit). A filter, a backdrop filter and a blend that
// recolor are a decor's alone, in a look and in a frame (`Look.make`, `Motion.keyframes`): what
// a region's row may write of them draws shadows and blurs, which change no color of its text.
const regionRedrawn = (
  app: App,
  row: Row,
  surface: Surface,
): { readonly key: string; readonly field: Field; readonly why: string } | undefined => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;

  const drawn = (key: string, why: string) => {
    const field = fieldAt(key);

    return field === undefined ? undefined : { key, field, why };
  };

  if (fieldAt("WebkitTextFillColor") !== undefined) {
    return drawn("WebkitTextFillColor", ", which draws its text in another color");
  }

  const placeholder = fieldAt("::placeholder.color");

  if (placeholder !== undefined && !sameField(placeholder, surface.placeholder)) {
    return drawn("::placeholder.color", ", which draws its placeholder in another color");
  }

  const recolors = (fieldAt("animationName")?.branches ?? []).some((branch) =>
    branch.value.some(
      (piece) =>
        !Predicate.isString(piece) &&
        Ref.$is("Frames")(piece) &&
        (madeKeyframes(piece.id)?.animates ?? []).some((name) =>
          ["color", "WebkitTextFillColor"].includes(name),
        ),
    ),
  );

  if (recolors) {
    return drawn("animationName", " to keyframes that recolor its text");
  }

  return regionFaded(app, fieldAt, drawn);
};

// What fades a region's text in a cell outside a disabled one: an opacity of 1 draws the pair, and
// one of 0 draws nothing, as a dialog that leaves. Between them it is taken in a cell of
// `:disabled` or of Contrast.inactive, as any element's fade is.
const regionFaded = <A>(
  app: App,
  fieldAt: (id: string) => Field | undefined,
  drawn: (key: string, why: string) => A | undefined,
): A | undefined => {
  const fields = fieldsOf(["opacity", "contrast", ...animationKeys].map(fieldAt));

  const atoms = [
    ...new Set(fields.flatMap((field) => field.branches.flatMap((branch) => branch.lits))),
  ]
    .map(atomOf)
    .sort();

  for (const cell of cellsOf([...new Set(atoms)])) {
    const base: Scope = { store: app.store, cell, own: new Map(), env: () => undefined };

    const say = (id: string): string | undefined => {
      const tree = pick(fieldAt(id), cell);

      return tree === undefined ? undefined : known(() => resolved(base, tree));
    };

    if (cell.has(":disabled") || say("contrast") === "inactive") continue;

    const faded = (text: string | undefined): boolean => {
      const amount = text === undefined ? 1 : known(() => opacityOf(text));

      return amount === undefined || (amount > 0 && amount < 1);
    };

    const own = say("opacity");

    if (faded(own)) {
      return drawn(
        "opacity",
        ` of ${own ?? ""}${cell.size === 0 ? "" : ` ${cellText(cell)}`}, which fades its text`,
      );
    }

    const frames = framesShown(app, fieldAt, cell, base, opacityFramed);

    if (isUnheld(frames)) {
      return drawn("animationName", ` to keyframes of opacity played with ${frames.unheld}`);
    }

    const held = frames.find((frame) => faded(frame.get("opacity")));

    if (held !== undefined) {
      return drawn(
        "animationName",
        ` to keyframes that hold it at opacity ${held.get("opacity") ?? ""}${cell.size === 0 ? "" : ` ${cellText(cell)}`}, which fades its text`,
      );
    }
  }

  return undefined;
};

// The key of keyframes that fades a region, by its CSS name.
const opacityFramed: ReadonlyMap<string, string> = new Map([["opacity", "opacity"]]);

const moduleShown = (module: string, root: string): string =>
  module.startsWith(root) ? module.slice(root.length) : module;

// An export, and the other exports of its text: each in its module where that is another.
const pathShown = (element: Drawable, root: string): string =>
  [
    element.path,
    ...(element.aliases ?? []).map((alias) =>
      alias.module === element.module
        ? alias.path
        : `${moduleShown(alias.module, root)} ${alias.path}`,
    ),
  ].join(" or ");

/**
 * An element as a sentence names it: its module and export, and of overrides joined to a recipe,
 * each override (in its module where that is another than the one before) over the recipe.
 */
export const nameOf = (element: Drawable, root: string): string => {
  if (element.over === undefined || element.overrides === undefined) {
    return `${moduleShown(element.module, root)} ${pathShown(element, root)}${
      element.over === undefined ? "" : ` over ${nameOf(element.over, root)}`
    }`;
  }

  const named = element.overrides.map((each, index) =>
    index > 0 && element.overrides?.[index - 1]?.module === each.module
      ? pathShown(each, root)
      : `${moduleShown(each.module, root)} ${pathShown(each, root)}`,
  );

  return `${named.join(" with ")} over ${nameOf(element.over, root)}`;
};

const repainted = (app: App, element: Drawable, root: string): Draft | undefined => {
  const { surfaces } = app;

  for (const row of element.rows) {
    // A caller's override is read for what it draws (S12), not for where a surface is drawn:
    // the element it is passed to is not known.
    if (joined(row)) continue;

    const named = row.slots.get("surface")?.field.branches[0]?.value[0];

    // The region the row is, or whose fill it themes: a case that draws another surface keeps
    // the region's theme of the ground's fill, which what lies on the element reads.
    const surface =
      surfaces.find((each) => each.id === named && each.kind === "region") ??
      surfaces.find(
        (each) =>
          each.kind === "region" &&
          sameField(row.slots.get(`--${each.group}.fill`)?.field, each.fill),
      );

    if (surface === undefined) continue;

    // A region's element draws its text in the region's pair, which the build holds to 4.5:1 where
    // the region is made, and reads nothing else of it: a key that draws the text in other colors
    // is refused there (round neon C2: white text fill, an opacity of 0.1 and a white ring on a
    // region of white were taken, and drawn at 1.00:1 to 1.26:1 in three engines).
    const redrawn = named === surface.id ? regionRedrawn(app, row, surface) : undefined;

    if (redrawn !== undefined) {
      return draft(
        placeOfField(redrawn.field),
        (at) =>
          new SurfaceMisdrawn({
            surface: surface.shown,
            branch: `drawn by ${nameOf(element, root)}${rowText(row)}`,
            issue: `this element is the surface and sets ${redrawn.key}${redrawn.why}: its text is drawn in other colors than the surface's pair, held to 4.5:1 where it is made. Draw the text in an element on the region, or give it a surface of its own with Surface.own.`,
            ...at,
          }),
      );
    }

    if (named === surface.id && paintsItsSurface(row, surface)) continue;

    const field = row.slots.get("backgroundColor")?.field;

    return draft(
      placeOfField(field),
      (at) =>
        new SurfaceMisdrawn({
          surface: surface.shown,
          branch: `drawn by ${nameOf(element, root)}${rowText(row)}`,
          issue: `this element is the surface and paints ${shownOf(field?.branches[0]?.value ?? [])} or another color in place of the surface's fill or ink. What lies on a surface is read over the surface's fill: draw another fill with another Surface.make.`,
          ...at,
        }),
    );
  }

  return undefined;
};

// `<html>` draws the ground: what lies on the ground (`on: [ground]`) is read over the ground's
// fill in the app's schemes. A recipe of the page's look with a case that is a surface draws the
// surface's fill and scheme there: a light app's label on the ground was drawn #333333 on black,
// 1.66:1 (scratchpad/verify-s2-schemes html-night). `Style.htmlClass` refuses it in the types
// (`Drawing.Grounded`); a look given `<html>` by other means is not known to be the page's.
const pageSurfaced = (app: App, element: Drawable, root: string): Draft | undefined => {
  if (
    !element.rows.some((row) => regionOf(app, row) === undefined && pageOf(app, row) !== undefined)
  ) {
    return undefined;
  }

  for (const row of element.rows) {
    const field = row.slots.get("surface")?.field;
    const surface = regionOf(app, row);

    if (surface === undefined || joined(row)) continue;

    const { scheme } = surface;

    const answer =
      scheme === undefined
        ? "Draw the surface on a region inside the page."
        : app.schemes.includes(scheme)
          ? `Draw the surface on a region inside the page, and hold the page's ${scheme} scheme with a case of colorScheme: "${scheme}".`
          : `Draw the surface on a region inside the page; the page itself draws the ${scheme} scheme once the option schemes holds "${scheme}" (${optionText(app.schemes)}).`;

    return draft(
      placeOfField(field),
      (at) =>
        new SurfaceMisdrawn({
          surface: surface.shown,
          branch: `drawn on <html> by ${nameOf(element, root)}${rowText(row)}`,
          issue: `<html> draws the page's ground, and what lies on the ground is read over the ground's fill in the app's schemes, while the surface there draws its own fill${scheme === undefined ? "" : ` in the ${scheme} scheme`}, which no check read. ${answer}`,
          ...at,
        }),
    );
  }

  return undefined;
};

// --- The app's schemes -------------------------------------------------------------------------

const drawnText = (app: App): string =>
  `the app draws ${app.schemes.length === 1 ? `the ${app.schemes[0] ?? ""} scheme alone` : "both schemes"} (${optionText(app.schemes)})`;

// Why a scheme outside the app's is refused, and what answers it. A surface of the scheme is
// read in it, with what lies on it; `<html>` draws the ground, never a surface (`pageSurfaced`).
const outside = (app: App, scheme: Scheme, page: boolean): string =>
  `${drawnText(app)}, so the page would draw the ${scheme} scheme there, which no check of the build read. ${page ? `Remove it, or add "${scheme}" to the option schemes.` : `Remove it, make the region a surface of that scheme, Surface.make(ground, { fill, ink, scheme: "${scheme}" }), or add "${scheme}" to the option schemes.`}`;

// A value and what it draws through: the frames of the keyframes it names, which the element
// is drawn in while they run.
const framesIn = (store: Store, tree: Tree): ReadonlyArray<Tree> => [
  tree,
  ...tree.flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece)
      ? ((store.keyframes.get(piece.id) ?? madeKeyframes(piece.id))?.stops ?? []).flatMap((stop) =>
          stop.declarations.map((declaration) => declaration.value),
        )
      : [],
  ),
];

// The text of a value, of the frames it names, and of the defaults of the tokens they read.
const wordsOf = (store: Store, tree: Tree): string => {
  const trees = framesIn(store, tree);

  return [
    ...trees,
    ...[...readBy(store, trees)].flatMap((id) =>
      (store.variables.get(id)?.steps ?? []).map((step) => step.value),
    ),
  ]
    .flatMap((each) => each.filter((piece) => Predicate.isString(piece)))
    .join(" ");
};

// Whether a value, the frames of keyframes it names, or a default of a token they read,
// branches on the system's scheme: `Css.when` of `Cond.dark` writes
// `media(prefers-color-scheme:dark)`.
const asksSystem = (store: Store, tree: Tree): boolean =>
  wordsOf(store, tree).includes("prefers-color-scheme") ||
  [...readBy(store, framesIn(store, tree))].some((id) =>
    (store.variables.get(id)?.lits ?? []).some((lits) =>
      lits.some((one) => atomOf(one) === "@dark"),
    ),
  );

// Whether a token's default branches on the system's scheme.
const defaultAsks = (store: Store, id: string): boolean => {
  const variable = store.variables.get(id);

  return (
    (variable?.lits ?? []).some((lits) => lits.some((one) => atomOf(one) === "@dark")) ||
    (variable?.steps ?? []).some((step) =>
      step.value.some(
        (piece) => Predicate.isString(piece) && piece.includes("prefers-color-scheme"),
      ),
    )
  );
};

// Where a value asks the system's scheme, and what answers it: the value itself (`Css.when`), or
// a token's default it reads.
const askedWithin = (store: Store, value: Tree): readonly [string, string] | undefined => {
  if (value.some((piece) => Predicate.isString(piece) && piece.includes("prefers-color-scheme"))) {
    return ["", "Write the value with no branch on Cond.dark."];
  }

  const id = [...readBy(store, [value])].find((each) => defaultAsks(store, each));

  return id === undefined
    ? undefined
    : [
        `, through ${id}, whose default branches on it`,
        `Write the default of ${id} with no branch on Cond.dark, or read another token.`,
      ];
};

// Where a value that does not branch itself asks the system's scheme, and what answers it: a
// token's default it reads, or a frame of keyframes it names. "Write the value with no branch"
// was said of { rest: glow, [Cond.reducedMotion]: "none" }, which has none
// (scratchpad/verify-s2-author kf-token, kf-when).
const systemAsked = (store: Store, tree: Tree): readonly [where: string, fix: string] => {
  const own = askedWithin(store, tree);

  if (own !== undefined) return own;

  const frames = tree.flatMap((piece) =>
    !Predicate.isString(piece) && Ref.$is("Frames")(piece)
      ? ((store.keyframes.get(piece.id) ?? madeKeyframes(piece.id))?.stops ?? []).flatMap((stop) =>
          stop.declarations.map((declaration) => ({ stop: stop.stop, declaration })),
        )
      : [],
  );

  for (const { stop, declaration } of frames) {
    const found = askedWithin(store, declaration.value);

    if (found === undefined) continue;

    return [
      `, in the frame ${stop} of its keyframes, at ${declaration.property}${found[0]}`,
      found[0] === "" ? "Write the frame with no branch on Cond.dark." : found[1],
    ];
  }

  return ["", "Write the value with no branch on Cond.dark."];
};

// What one branch of a field says against the app's schemes, if anything.
const branchRefused = (
  app: App,
  id: string,
  branch: Field["branches"][number],
  surface: boolean,
  page: boolean,
): string | undefined => {
  const where = `${id} ${branch.lits.length === 0 ? "at rest" : `under ${branch.lits.join(" & ")}`}`;

  // A surface's own scheme is refused as the surface's.
  if (id === "colorScheme" && !surface) {
    const named = namedSchemes(wordsOf(app.store, branch.value)) ?? app.schemes;
    const undrawn = named.find((scheme) => !app.schemes.includes(scheme));

    if (undrawn !== undefined) {
      return `${where} is ${JSON.stringify(shownOf(branch.value))}: ${outside(app, undrawn, page)}`;
    }
  }

  if (app.schemes.length > 1) return undefined;

  if (branch.lits.some((one) => atomOf(one) === "@dark")) {
    return `${where} branches on the system's scheme (Cond.dark), and ${drawnText(app)}: the system's setting does not say which scheme the page is drawn in. Write the value with no branch on Cond.dark.`;
  }

  if (!asksSystem(app.store, branch.value)) return undefined;

  const [through, fix] = systemAsked(app.store, branch.value);

  return `${where} branches on the system's scheme (Cond.dark)${through}, and ${drawnText(app)}: the system's setting does not say which scheme the page is drawn in. ${fix}`;
};

// The first field of an element's rows that says something against the app's schemes, and what.
const firstUndrawn = (
  app: App,
  element: Drawable,
): { readonly row: Row; readonly field: Field; readonly issue: string } | undefined => {
  if (app.schemes.length > 1) return undefined;

  const seen = new Set<Field>();

  for (const row of [...element.rowsOf(() => true), ...(element.themes ?? [])]) {
    // A region's scheme is a region of it; the page's scheme is the page's, held to the app's.
    const surface = regionOf(app, row) !== undefined;
    const page = !surface && pageOf(app, row) !== undefined;

    for (const [id, { field }] of row.slots) {
      const issue = seen.has(field)
        ? undefined
        : field.branches
            .map((branch) => branchRefused(app, id, branch, surface, page))
            .find((each) => each !== undefined);

      seen.add(field);

      if (issue !== undefined) return { row, field, issue };
    }
  }

  return undefined;
};

/**
 * What names a scheme the app does not draw: a `colorScheme` of the page, `Surface.page`'s;
 * and in an app of one scheme a branch on the system's, which no longer says the scheme drawn.
 * A surface of another scheme is a region of it, read in it with what lies on it. Each element
 * is refused once.
 */
const schemeRefusals = (
  app: App,
  drawables: ReadonlyArray<Drawable>,
  root: string,
): ReadonlyArray<Draft> =>
  drawables.flatMap((element) => {
    const found = firstUndrawn(app, element);

    return found === undefined
      ? []
      : [
          draft(
            placeIn(element, found.field),
            (at) =>
              new SchemeUndrawn({
                element: `${nameOf(element, root)}${rowText(found.row)}`,
                issue: found.issue,
                ...at,
              }),
          ),
        ];
  });

const summary = (
  found: ReadonlyArray<{ readonly row: Row; readonly branch: string }>,
): string | undefined => {
  if (found.length < 2) return undefined;

  const rest = found.slice(1);

  const listed = rest
    .slice(0, 3)
    .map((each) => `${rowText(each.row).trim() || "the element"}, ${each.branch}`);

  return `It fails ${rest.length} more time${rest.length === 1 ? "" : "s"} besides: ${listed.join("; ")}${rest.length > 3 ? "; and more" : ""}.`;
};

// Each group's themes in what a row sets: one theme look a group.
const themesIn = (
  slots: ReadonlyMap<string, Slot>,
  regions: ReadonlySet<string>,
): ReadonlyMap<string, Map<string, Field>> => {
  const byGroup = new Map<string, Map<string, Field>>();
  const named = slots.get("surface")?.field.branches[0]?.value[0];

  // A region's themes are read with the region, for what lies on it.
  if (Predicate.isString(named) && regions.has(named)) return byGroup;

  for (const [id, slot] of slots) {
    if (!id.startsWith("--")) continue;

    const group = groupOf(id.slice(2));
    const fields = byGroup.get(group) ?? new Map<string, Field>();

    fields.set(id, slot.field);
    byGroup.set(group, fields);
  }

  return byGroup;
};

/** The themes of each group an app makes: each look that sets a token of it, a theme look. */
const themesOf = (
  drawables: ReadonlyArray<Drawable>,
  regions: ReadonlySet<string>,
): Map<string, Array<Theme>> => {
  const out = new Map<string, Array<Theme>>();
  const seen = new Set<string>();

  for (const row of drawables.flatMap((drawable) => [
    ...drawable.rows,
    ...(drawable.themes ?? []),
  ])) {
    for (const [group, fields] of themesIn(row.slots, regions)) {
      const key = `${group}|${JSON.stringify([...fields].map(([id, field]) => [id, field.branches]))}`;

      if (seen.has(key)) continue;

      seen.add(key);

      const [first] = fields.values();
      const list = out.get(group) ?? [];

      list.push({ fields, at: first === undefined ? undefined : authorFrame(stackOf(first)) });
      out.set(group, list);
    }
  }

  return out;
};

/** Every token a set of trees reads, through the defaults of the tokens it reads. */
const readBy = (store: Store, trees: ReadonlyArray<Tree>): Set<string> => {
  const found = new Set<string>();
  const queue = [...trees];

  while (queue.length > 0) {
    for (const piece of queue.pop() ?? []) {
      if (Predicate.isString(piece) || !Ref.$is("Var")(piece) || found.has(piece.id)) continue;

      found.add(piece.id);
      queue.push(...(store.variables.get(piece.id)?.steps.map((step) => step.value) ?? []));
    }
  }

  return found;
};

// What a low contrast of overrides joined to a recipe's row says to do: `on` names what the
// element lies on, and the pair that fails is the override's color on the recipe's fill, or the
// recipe's color on the override's (round contracts1: a muted color for a ghost button, read
// over the solid one, was told to name what it lies on, which changed nothing).
const overFix =
  "An override is read over every row of the recipes of its key, as its type passes it with every variant: change its color so it reads over each, or give it a fill of its own with Surface.own, so its text is read on that fill.";

// What one element is refused for: a code at most once, the first pair that fails named and
// the rest counted.
const refusedOf = (app: App, element: Drawable, root: string): ReadonlyArray<Draft> => {
  const verdicts = readElement(app, element);
  const name = nameOf(element, root);
  const [low] = verdicts.low;
  const [unknown] = verdicts.unknown;
  const [unseen] = verdicts.unseen;
  const [unstated] = verdicts.unstated;
  const out: Array<Draft> = [];

  if (unstated !== undefined) {
    const rows = new Set(verdicts.unstated.map((each) => rowText(each.row).trim() || "at"));
    const more = verdicts.unstated.length - 1;

    out.push(
      draft(
        placeIn(element, unstated.field),
        (at) =>
          new Unstated({
            element: `${name}${rowText(unstated.row)}`,
            wide: unstated.wide,
            paints: `${unstated.where}${more === 0 ? "" : `, and in ${more} more cell${more === 1 ? "" : "s"}${rows.size > 1 ? ` across ${rows.size} rows` : " of this row"}`}`,
            ...at,
          }),
      ),
    );
  }

  if (unknown !== undefined) {
    out.push(
      draft(
        placeIn(element, unknown.field),
        (at) =>
          new Unresolved({
            element: `${name}${rowText(unknown.row)}`,
            branch: unknown.branch,
            pair: unknown.pair,
            unknown: unknown.unknown,
            fix:
              unknown.fix ??
              "Write the color as Css.contrastColor of the same opaque fill, or name what it lies on with on: Surface.unknown and a fill that holds over any color.",
            ...at,
          }),
      ),
    );
  }

  if (unseen !== undefined) {
    out.push(
      draft(
        placeIn(element, unseen.field),
        (at) =>
          new FocusUnseen({
            element: `${name}${rowText(unseen.row)}`,
            branch: unseen.branch,
            issue: unseen.issue,
            more: summary(verdicts.unseen),
            ...at,
          }),
      ),
    );
  }

  if (low !== undefined) {
    out.push(
      draft(
        placeIn(element, low.field),
        (at) =>
          new LowContrast({
            element: `${name}${rowText(low.row)}`,
            branch: low.branch,
            pair: low.pair,
            verdict: low.verdict,
            more: summary(verdicts.low),
            fix: low.fix ?? (element.overrides === undefined ? undefined : overFix),
            ...at,
          }),
      ),
    );
  }

  return out;
};

// `Contrast.inactive` at rest in a look drawn alone or in a recipe's base exempts an element the
// build cannot hold to being disabled: one that is never disabled is exempt too. It is taken under
// a condition or in a variant's case, which a prop chooses.
const restInactive = (element: Drawable, root: string): Draft | undefined => {
  const field = element.base?.get("contrast")?.field;

  const invalid = field?.branches.find(
    (branch) =>
      branch.value[0] === "inactive" &&
      (branch.lits.length === 0 ||
        branch.lits.some((lit) => lit === ":enabled" || lit === "[aria-disabled=false]")),
  );

  return invalid === undefined
    ? undefined
    : draft(
        placeOfField(field),
        (at) =>
          new Unresolved({
            element: nameOf(element, root),
            branch: invalid.lits.length === 0 ? "at rest" : "under " + invalid.lits.join(" and "),
            pair: "Contrast.inactive",
            unknown:
              invalid.lits.length === 0
                ? "whether the element is disabled: at rest it exempts an element that is never disabled"
                : "an inactive exemption on an explicitly enabled element",
            fix: "Put Contrast.inactive under Cond.disabled, or in the variant that disables it.",
            ...at,
          }),
      );
};

// A surface's fill is painted by its element's box, and `display: contents` draws none: what
// lies on the surface lies on what is under it.
const boxlessSurface = (element: Drawable, root: string): Draft | undefined => {
  for (const row of element.rows) {
    const [named, label] = row.slots.get("surface")?.field.branches[0]?.value ?? [];
    const display = row.slots.get("display")?.field;

    if (
      !Predicate.isString(named) ||
      named === unnamed.clear ||
      named === unnamed.text ||
      display?.branches.some((branch) => branch.value.includes("contents")) !== true
    ) {
      continue;
    }

    return draft(
      placeOfField(display),
      (at) =>
        new Unresolved({
          element: `${nameOf(element, root)}${rowText(row)}`,
          branch: "where display is contents",
          // A surface of no id is named by what made it, one of an id by its label.
          pair: named.startsWith("~")
            ? `the fill of its surface ${named.slice(1)}`
            : `the fill of its surface${Predicate.isString(label) ? ` ${label}` : ""}`,
          unknown: "a fill no box paints: display: contents draws no box",
          fix: "Draw the surface on an element that has a box, or leave display: contents out of its cells.",
          ...at,
        }),
    );
  }

  return undefined;
};

// `Surface.scrollFade` writes the overflow on its axis, `auto`, and a look merged with it that
// writes another is a type error: a recipe's case may replace it, as a case replaces the base's
// keys. A row that holds the fade and does not scroll keeps its end edge faded over its text, with
// no scroll to bring it out (round leftovers1: #000 on white at 3.54:1 under the end edge, in
// Chromium and Firefox). The fade's mask repeats along the other axis: `repeat-y` is the inline
// fade's, `repeat-x` the block fade's.
const fadeUnscrolled = (element: Drawable, root: string): Draft | undefined => {
  const keep = (id: string) =>
    id === "maskRepeat" || id === "overflowInline" || id === "overflowBlock";

  // A keyword as written: a piece that is no text is no keyword.
  const word = (tree: Tree): string =>
    tree.map((piece) => (Predicate.isString(piece) ? piece : "?")).join("");

  for (const row of element.rowsOf(keep)) {
    const repeat = row.slots.get("maskRepeat")?.field;

    const along = repeat?.branches.every((branch) => word(branch.value) === "repeat-y")
      ? "overflowInline"
      : repeat?.branches.every((branch) => word(branch.value) === "repeat-x")
        ? "overflowBlock"
        : undefined;

    // Only the fade writes its mask with no image: a stated mask has one, or no fade's repeat.
    if (along === undefined || row.slots.has("maskImage")) continue;

    const overflow = row.slots.get(along)?.field;

    const still = overflow?.branches.find(
      (branch) => !["auto", "scroll"].includes(word(branch.value)),
    );

    if (overflow !== undefined && still === undefined) continue;

    return draft(
      placeOfField(overflow ?? repeat),
      (at) =>
        new Unresolved({
          element: `${nameOf(element, root)}${rowText(row)}`,
          branch: `where ${along} is ${still === undefined ? "not written" : word(still.value)}`,
          pair: "its text under the end edge Surface.scrollFade fades",
          unknown: "a fade the reader cannot scroll out of, as the box does not scroll",
          fix: `Leave ${along} as Surface.scrollFade writes it, auto, in each row that holds the fade.`,
          ...at,
        }),
    );
  }

  return undefined;
};

// A decor states that its element holds no text, so the check reads none of its colors: a color
// of text in a row of one is refused, whichever look of the row writes it, a recipe's case or
// a merge (round neon C4: #dddddd on a decor of #eeeeee drew 1.17:1 in Chromium, Firefox and
// WebKit), and so is a color of text of a pseudo-element on it, and generated text, whatever the
// pseudo-element's own fill (round gemini1 D1, D3: the same pair drawn by ::first-line and by
// ::before). Text on a fill is a surface's own, whose ink is read over it. A decor a
// pseudo-element draws is a fill of its own there, over which its text is read.
const decorInked = (element: Drawable, root: string): Draft | undefined => {
  for (const row of element.rows) {
    // A color is named before the text it draws.
    const ids = [...row.slots.keys()].sort(
      (a, b) => Number(a.endsWith("content")) - Number(b.endsWith("content")),
    );

    const found = ids.find((id) => {
      const parts = id.split(".");
      const key = parts.at(-1) ?? "";
      const pseudos = parts.slice(0, -1);

      if (
        !["color", "WebkitTextFillColor", "content"].includes(key) ||
        !pseudos.every((each) => each.startsWith("::"))
      ) {
        return false;
      }

      // A pseudo-element's surface is no slot of its own: its fill is read as a fill.
      const drawnOn = row.slots.get("surface")?.field.branches[0]?.value[0];

      if (drawnOn !== unnamed.decor) return false;

      return (
        key !== "content" ||
        (row.slots.get(id)?.field.branches ?? []).some((branch) => texted(branch.value))
      );
    });

    if (found === undefined) continue;

    const field = row.slots.get(found)?.field;

    return draft(
      placeOfField(field),
      (at) =>
        new Unresolved({
          element: `${nameOf(element, root)}${rowText(row)}`,
          branch: found.endsWith("content")
            ? `where ${found} draws text`
            : `where it sets ${found}`,
          pair: "text on a Surface.decor",
          unknown:
            "a fill whose element the decor states holds no text, and of which the check reads no color",
          fix: "Draw a fill that holds text with Surface.own({ fill, ink }), or leave the text and its color out of the decor's element.",
          ...at,
        }),
    );
  }

  return undefined;
};

// Whether generated content draws text: a string that is not empty, an attribute's text, a
// counter or a quotation mark. What follows `/` is what a screen reader reads in its place.
const texted = (tree: Tree): boolean => {
  const text = tree.map((piece) => (Predicate.isString(piece) ? piece : "x")).join("");
  const drawn = text.replace(/\/\s*"(?:[^"\\]|\\.)*"\s*$/, "");

  return /"(?:[^"\\]|\\.)+"|\b(?:attr|counters?)\(|\b(?:open|close)-quote\b/.test(drawn);
};

/** What an app makes, read once for every check of the build. */
export const appOf = (
  store: Store,
  drawables: ReadonlyArray<Drawable>,
  schemes: Schemes,
  shown: ReadonlyMap<string, string> = new Map(),
): App => {
  colors.clear();
  cellsCache.clear();
  apartCache.clear();

  const made = [...surfacesOf(store).values()].map((surface) => ({
    ...surface,
    shown: shown.get(surface.id) ?? surface.label ?? surface.id,
  }));

  const surfaces = made.filter((surface) => surface.kind !== "own");

  return {
    store,
    schemes,
    surfaces,
    defaults: surfaces.filter((surface) => pairedOn(surface.fill) === undefined),
    owns: made.filter((surface) => surface.kind === "own"),
    themes: themesOf(
      drawables,
      new Set(surfaces.flatMap((surface) => (surface.kind === "region" ? [surface.id] : []))),
    ),
    closed: new Set(
      [...store.variables.values()].flatMap((variable) =>
        variable.local || variable.fixed === true ? [groupOf(variable.id)] : [],
      ),
    ),
    grounds: new Set(surfaces.map((surface) => surface.group)),
    underneath: readBy(store, treesOf(surfaces.flatMap((surface) => [surface.fill, surface.ink]))),
  };
};

/**
 * What the check refuses of each element by itself, with no other module read: `vite dev` and
 * Vitest with the plugin run these as each style module compiles, and the build with the rest.
 */
export const elementRefusals = (
  drawables: ReadonlyArray<Drawable>,
  root = "",
): ReadonlyArray<Draft> => [
  ...drawables.flatMap((element) => restInactive(element, root) ?? []),
  ...drawables.flatMap((element) => boxlessSurface(element, root) ?? []),
  ...drawables.flatMap((element) => decorInked(element, root) ?? []),
  ...drawables.flatMap((element) => fadeUnscrolled(element, root) ?? []),
];

/**
 * What the check refuses of an app: its elements, `drawables`, and what its style modules made,
 * read as `app`. Each element is one refusal of a code at most, which names the first pair that
 * fails and counts the rest. `root` is cut off the start of a module's path in a sentence.
 */
export const check = (
  app: App,
  drawables: ReadonlyArray<Drawable>,
  root = "",
): ReadonlyArray<Draft> => [
  // Each surface's fill is opaque and its ink reads on it.
  ...app.surfaces.flatMap((surface) => readSurface(app, surface) ?? []),
  ...drawables.flatMap((element) => repainted(app, element, root) ?? []),
  ...drawables.flatMap((element) => pageSurfaced(app, element, root) ?? []),
  ...elementRefusals(drawables, root),
  ...containerCapabilities(drawables, root),
  ...schemeRefusals(app, drawables, root),
  ...drawables.flatMap((element) => refusedOf(app, element, root)),
];

// A query and its container share the page's media conditions. They can have
// different local states and can come from different modules.
const markedTypes = (drawables: readonly Drawable[]) => {
  const marks = new Map<string, Row[]>();

  for (const element of drawables) {
    for (const row of element.rowsOf(
      (id) => id === "mark" || id === "containerType" || id === "containerName",
    )) {
      const mark = row.slots.get("mark")?.mark;

      if (!mark) continue;
      const rows = marks.get(mark) ?? [];
      rows.push(row);
      marks.set(mark, rows);
    }
  }

  return marks;
};

const containerRequirement = (row: Row, field: Field, query: string, feature: string) => {
  const type = row.slots.get("containerType")?.field;
  const name = row.slots.get("containerName")?.field;

  const local = [
    ...new Set(
      fieldsOf([type, name]).flatMap((slot) =>
        slot.branches.flatMap((branch) => branch.lits.map(atomOf)),
      ),
    ),
  ];

  const requiredIn = (parent: Cell) => {
    if (pick(name, parent)) return "generated name";
    const words = pick(type, parent)?.filter(Predicate.isString).join("").split(" ");

    return missingCapability(new Set(words), feature);
  };

  if (!local.length) return requiredIn(new Set());

  const queries = [
    ...new Set([
      ...local.filter(isPageLiteral),
      ...field.branches.flatMap((branch) => branch.lits.map(atomOf)),
    ]),
  ];

  const states = local.filter((literal) => !isPageLiteral(literal));

  for (const child of cellsOf(queries)) {
    if (!pickedBranch(field, child)?.lits.includes(query)) continue;
    const page = [...child].filter(isPageLiteral);

    const needed = carried.flatMap(([from, to]) =>
      states.includes(to) && from.some((literal) => child.has(literal)) ? [to] : [],
    );

    for (const own of cellsOf(states)) {
      if (!needed.every((literal) => own.has(literal))) continue;
      const parent = new Set([...page, ...own]);

      const required = requiredIn(parent);

      if (required) return required;
    }
  }

  return undefined;
};

// Each drawing can be used on its own. A size container in a different
// recipe or variant cannot supply a missing capability on this one.
const requirementAcross = (rows: readonly Row[], field: Field, query: string, feature: string) => {
  for (const row of rows) {
    const required = containerRequirement(row, field, query, feature);

    if (required) return required;
  }

  return undefined;
};

const containerCapabilities = (drawables: readonly Drawable[], root: string) => {
  const marks = markedTypes(drawables);

  if (!marks.size) return [];
  const seen = new Set<Field>();
  const issues: Draft[] = [];

  const read = (element: Drawable, field: Field) => {
    if (seen.has(field)) return;
    seen.add(field);

    for (const query of field.branches.flatMap((branch) => branch.lits)) {
      const match =
        /^!?~(min-inline-size|min-block-size|min-aspect-ratio|portrait|stuck|snapped|scrollable|scrolled)\(([^)]+)\)/.exec(
          query,
        );

      if (!match) continue;
      const [, feature = "", mark = ""] = match;
      const rows = marks.get(mark);

      if (!rows) continue;
      const required = requirementAcross(rows, field, query, feature);

      if (required)
        issues.push(
          draft(
            placeOfField(field),
            (at) =>
              new ContainerCapability({
                element: nameOf(element, root),
                query,
                mark,
                required,
                ...at,
              }),
          ),
        );
    }
  };

  for (const element of drawables) {
    for (const row of element.rowsOf(() => true)) {
      for (const { field } of row.slots.values()) read(element, field);
    }
  }

  return issues;
};

const missingCapability = (types: ReadonlySet<string>, feature: string) => {
  if (["inherit", "revert", "revert-layer"].some((word) => types.has(word))) return undefined;

  if (!feature.startsWith("min-") && feature !== "portrait")
    return types.has("scroll-state") ? undefined : "scroll-state";

  if (types.has("size")) return undefined;

  if (feature === "min-inline-size")
    return types.has("inline-size") ? undefined : "inline-size or size";

  return "size";
};
