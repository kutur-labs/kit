// The build's check of contrast. After every style module of an app has run, it reads what each
// element the build can draw puts its text on: every exported look, and every row of every
// recipe, compounds among them. For each it takes every cell of the conditions its colors read
// that `cond.ts` does not prove never holds, both schemes unless the row pins `colorScheme`,
// every theme of a token it reads and does not set (jointly, a theme look at a time), and, where
// its own fill lets what is under it show, every surface it may lie on. Each pair of ink and
// fill is held to WCAG 2.2's ratio at the worst 8-bit rounding (`color.ts`).
//
// Only the compiler imports this module (test/boundary.test.ts): no page, no view and no style
// module loads it.

import type { Field } from "./branches.ts";
import type { Slot } from "./look.ts";
import type { Exported, Holder } from "./serialize.ts";
import type { Store } from "./store.ts";
import type { Tree } from "./value.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { colorOf, hex, over, painted, Unknown, worst, type Painted, type Rgba } from "./color.ts";
import { excludes, inconsistent } from "./cond.ts";
import {
  LowContrast,
  SurfaceNotOpaque,
  Unresolved,
  Unstated,
  type Contrasted,
  type Owed,
  type Placed,
} from "./errors.ts";
import { lookIn, stackOf } from "./look.ts";
import { drawnRows, recipeIn, type Row } from "./recipe.ts";
import { authorFrame, surfacesOf, unknownName, type Made as Surface } from "./statement.ts";
import { Ref } from "./value.ts";

// --- What the build can draw -------------------------------------------------------------------

/** An element the build can draw: an exported look, or an exported recipe's rows. */
export interface Drawable {
  readonly module: string;
  /** The export, with the path inside it: `surface.raised`. */
  readonly path: string;
  readonly rows: ReadonlyArray<Row>;
  /** Its rows that differ in the slots `wanted` keeps, for the build's other checks. */
  readonly rowsOf: (wanted: (id: string) => boolean) => ReadonlyArray<Row>;
}

// The keys the check reads, besides the tokens a row themes and the placeholder's own.
const keysRead = new Set([
  "color",
  "WebkitTextFillColor",
  "backgroundColor",
  "backgroundImage",
  "opacity",
  "forcedColorAdjust",
  "colorScheme",
  "fontSize",
  "fontWeight",
  "contrast",
  "on",
  "surface",
]);

const placeholder = "::placeholder.";

const wanted = (id: string): boolean =>
  keysRead.has(id) || id.startsWith("--") || id.startsWith(placeholder);

// What a value is to the check: an element, or data to read on into.
const drawableOf = (module: string, path: string, value: Holder | ReadonlyArray<Exported>) => {
  const held = lookIn(value);

  // A look that reads a fact of a part is drawn by a recipe alone, whose rows are read.
  if (held !== undefined) {
    const rows = [{ chosen: {}, slots: held.slots }];

    return held.reads.length === 0 ? { module, path, rows, rowsOf: () => rows } : null;
  }

  const drawn = recipeIn(value)?.drawn;

  return drawn === undefined
    ? undefined
    : {
        module,
        path,
        rows: drawnRows(drawn, wanted),
        rowsOf: (keep: (id: string) => boolean) => drawnRows(drawn, keep),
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
export const pick = (field: Field | undefined, cell: Cell): Tree | undefined => {
  let found: Tree | undefined;

  for (const branch of field?.branches ?? []) if (holds(branch.lits, cell)) found = branch.value;

  return found;
};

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
  const cache = resolvedIn.get(scope) ?? new Map<Tree, string | Unresolvable>();
  const known = cache.get(tree);

  resolvedIn.set(scope, cache);

  if (known instanceof Unresolvable) throw known;

  if (known !== undefined) return known;

  try {
    if (depth > 32) unresolvable("tokens that read each other past 32 steps");

    const text = tree.map((piece) => pieceText(scope, piece, depth)).join("");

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

const isWide = (text: string): boolean =>
  /^(?:inherit|unset|revert|revert-layer|initial|currentcolor)$/i.test(text.trim());

// A number of `opacity`, or `Unresolvable`.
const opacityOf = (text: string): number => {
  const found = /^(-?[\d.]+(?:e-?\d+)?)(%?)$/.exec(text.trim());

  if (found === null) return unresolvable(`the opacity ${text}`);

  return Math.min(1, Math.max(0, Number(found[1]) / (found[2] === "%" ? 100 : 1)));
};

// The size of text in CSS pixels, where the build can say: 1rem is 16px.
const pixelsOf = (text: string | undefined): number | undefined => {
  const found = /^([\d.]+)(px|rem)$/.exec(text?.trim() ?? "");

  return found === null ? undefined : Number(found[1]) * (found[2] === "rem" ? 16 : 1);
};

const weightOf = (text: string | undefined): number =>
  text === "bold" || text === "bolder" ? 700 : Number(text ?? "400") || 400;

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

// --- The app -----------------------------------------------------------------------------------

/** A theme of a group as one alternative: its tokens' fields, by `--group.name`. */
interface Theme {
  readonly fields: ReadonlyMap<string, Field>;
  /** Where it was made, for a sentence. */
  readonly at: string | undefined;
}

/** What an app makes, which every element is read against. */
export interface App {
  readonly store: Store;
  readonly surfaces: ReadonlyArray<Surface>;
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

export const choicesOf = (
  app: App,
  groups: ReadonlyArray<string>,
  cell: Cell,
  read: ReadonlySet<string>,
): ReadonlyArray<Choice> =>
  groups.reduce<ReadonlyArray<Choice>>(
    (out, group) => {
      const themes = themesRead(app, group, read);

      return out.flatMap((choice) => [
        // The default of every token of the group.
        choice,
        ...themes.flatMap(([fields, theme]) =>
          withTheme(
            choice,
            fields,
            cell,
            `, under the theme of ${group} made at ${theme.at ?? "an unknown place"}`,
          ),
        ),
      ]);
    },
    [{ tokens: new Map(), said: "" }],
  );

const schemesOf = (scheme: string | undefined): ReadonlyArray<"light" | "dark"> => {
  const words = (scheme ?? "normal").split(/\s+/);

  if (words.includes("light") && !words.includes("dark")) return ["light"];

  if (words.includes("dark") && !words.includes("light")) return ["dark"];

  return ["light", "dark"];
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
}

/** One pair whose ratio reads a value the build cannot know. */
interface Unknowns {
  readonly row: Row;
  readonly branch: string;
  readonly pair: string;
  readonly unknown: string;
  readonly field: Field | undefined;
}

/** What the check found of one element. */
interface Verdicts {
  readonly low: Array<Found>;
  readonly unknown: Array<Unknowns>;
  readonly unstated: Array<{ readonly row: Row; readonly where: string; readonly field: Field }>;
}

/** What one row draws a pair with: its fields, the tokens they read and the cells they hold in. */
interface RowRead {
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
  readonly own: ReadonlyMap<string, Field>;
  readonly on: ReadonlyArray<string> | undefined;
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
  readonly opacityOf: number;
  readonly inkUnknown: boolean;
  readonly schemes: ReadonlyArray<"light" | "dark">;
  readonly needed: number;
  readonly what: string;
  readonly paintsShown: string;
}

const fieldsOf = (fields: ReadonlyArray<Field | undefined>): ReadonlyArray<Field> =>
  fields.flatMap((field) => (field === undefined ? [] : [field]));

const treesOf = (fields: ReadonlyArray<Field>): ReadonlyArray<Tree> => fields.flatMap(valuesOf);

/** Reads one element, every row of it, into what fails. */
const readElement = (app: App, element: Drawable): Verdicts => {
  const verdicts: Verdicts = { low: [], unknown: [], unstated: [] };

  for (const row of element.rows) readRow(app, row, "", verdicts);

  for (const row of element.rows) {
    if ([...row.slots.keys()].some((id) => id.startsWith(placeholder))) {
      readRow(app, row, placeholder, verdicts);
    }
  }

  return verdicts;
};

const readRow = (app: App, row: Row, pseudo: string, verdicts: Verdicts): void => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const ink = fieldAt(`${pseudo}WebkitTextFillColor`) ?? fieldAt(`${pseudo}color`);
  const paint = fieldAt("backgroundColor");

  // A placeholder whose color no look sets is the engine's: the types ask a look to set it. An
  // element that is a surface is read where the surface is made, and its row held to it.
  if ((pseudo !== "" && ink === undefined) || row.slots.has("surface")) return;

  if (ink === undefined && paint === undefined) return;

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  const colorFields = fieldsOf([
    ink,
    paint,
    fieldAt("backgroundImage"),
    fieldAt("opacity"),
    pseudo === "" ? undefined : fieldAt(`${pseudo}opacity`),
  ]);

  const sizeFields = fieldsOf([
    fieldAt(`${pseudo}fontSize`) ?? fieldAt("fontSize"),
    fieldAt(`${pseudo}fontWeight`) ?? fieldAt("fontWeight"),
  ]);

  const control = fieldsOf([
    fieldAt("forcedColorAdjust"),
    fieldAt("colorScheme"),
    fieldAt("contrast"),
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
      ].map(atomOf),
    ),
  ].sort();

  const open = (ids: ReadonlySet<string>): ReadonlyArray<string> => openGroups(app, ids);

  const asked: RowRead = {
    app,
    row,
    pseudo,
    verdicts,
    fieldAt,
    ink,
    paint,
    image: fieldAt("backgroundImage"),
    opacity: fieldAt("opacity"),
    ownOpacity: pseudo === "" ? undefined : fieldAt(`${pseudo}opacity`),
    own,
    on: fieldAt("on")?.branches[0]?.value.filter(Predicate.isString),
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

// Whether text in a cell is large: under every theme of what its size reads. A size the build
// cannot read is not large.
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

      return pixels !== undefined && (pixels >= 24 || (pixels >= 18.66 && heavy >= 700));
    })
  );
};

// The opacity of a cell, the element's and a placeholder's own together, or why it is unknown.
const opacityIn = (asked: RowRead, cell: Cell, base: Scope): number | Unresolvable => {
  const of = (field: Field | undefined): number => {
    const tree = pick(field, cell);

    return tree === undefined ? 1 : opacityOf(resolved(base, tree));
  };

  return attempt(() => of(asked.opacity) * of(asked.ownOpacity));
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
  if (forced && (say(asked.fieldAt("forcedColorAdjust")) ?? "auto") !== "none") return undefined;

  const stated = say(asked.fieldAt("contrast")) ?? "text";

  if (stated === "nothing" || stated === "inactive") return undefined;

  const opacity = opacityIn(asked, cell, base);

  if (opacity instanceof Unresolvable) {
    asked.verdicts.unknown.push({
      row: asked.row,
      branch: cellText(cell),
      pair: "its opacity",
      unknown: opacity.reason,
      field: asked.opacity,
    });

    return undefined;
  }

  if (opacity === 0) return undefined;

  const inkTree = pick(asked.ink, cell);
  const inkText = inkTree === undefined ? undefined : known(() => resolved(base, inkTree));
  const large = isLarge(asked, cell, base);
  const paintTree = asked.pseudo === "" ? pick(asked.paint, cell) : undefined;

  return {
    ...asked,
    cell,
    base,
    forced,
    stated,
    inkTree,
    paintTree,
    underTree: asked.pseudo === "" ? undefined : pick(asked.paint, cell),
    opacityOf: opacity,
    inkUnknown: inkTree === undefined || (inkText !== undefined && isWide(inkText)),
    schemes: schemesOf(say(asked.fieldAt("colorScheme"))),
    needed: stated === "mark" || large ? 3 : 4.5,
    what: stated === "mark" ? "a mark" : large ? "large text" : "text",
    paintsShown: paintTree === undefined ? "nothing" : `backgroundColor ${shownOf(paintTree)}`,
  };
};

const readCell = (asked: RowRead, cell: Cell): void => {
  const at = cellOf(asked, cell);

  if (at === undefined) return;

  const image = pick(asked.image, cell);

  // A background image under text: the build reads no image.
  if (image !== undefined && known(() => resolved(at.base, image)) !== "none" && !at.inkUnknown) {
    asked.verdicts.unknown.push({
      row: asked.row,
      branch: cellText(cell),
      pair: `text color ${shownOf(at.inkTree ?? [])} on backgroundImage ${shownOf(image)}`,
      unknown: "an image, whose colors the build does not read",
      field: asked.image,
    });

    return;
  }

  for (const choice of choicesOf(asked.app, asked.groups, cell, asked.read)) {
    readChoice(at, choice);
  }
};

/** What a choice of themes reads, in each scheme and on each surface. */
interface ChoiceRead extends CellRead {
  readonly scope: Scope;
  readonly said: string;
  readonly surfaceScope: (surface: Surface) => Scope;
}

// What is read on a surface: its fill and ink for the ground's tokens, and its themes, picked
// once a cell.
const surfaceScopes = (at: CellRead, scope: Scope): ((surface: Surface) => Scope) => {
  const made = new Map<Surface, Scope>();

  return (surface) => {
    const found = made.get(surface);

    if (found !== undefined) return found;

    const own = new Map<string, Tree>();

    for (const [slot, field] of surface.themes) {
      const tree = pick(field, at.cell);

      if (tree !== undefined) own.set(slot.slice(2), tree);
    }

    // A surface themes its ground's fill; its ink is its element's color, and no token.
    const fill = surface.ground ? undefined : pick(surface.fill, at.cell);

    if (fill !== undefined) own.set(`${surface.group}.fill`, fill);

    const scoped: Scope = { ...scope, env: (id) => own.get(id) ?? scope.env(id) };

    made.set(surface, scoped);

    return scoped;
  };
};

const readChoice = (at: CellRead, choice: Choice): void => {
  const env: Tokens = (id) => choice.tokens.get(id);
  const scope: Scope = { ...at.base, env };

  const read: ChoiceRead = {
    ...at,
    scope,
    said: choice.said,
    surfaceScope: surfaceScopes(at, scope),
  };

  for (const scheme of at.schemes) readScheme(read, scheme);
};

const branchOf = (at: ChoiceRead, scheme: "light" | "dark"): string =>
  `${scheme} scheme, ${cellText(at.cell)}${at.forced ? ", forcedColorAdjust none" : ""}${at.said}`;

const readScheme = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  // Forced colors with `none`: two system colors are a pair or are refused, by name, once for
  // both schemes. Two of the author's colors are drawn as written, and compared below.
  if (at.forced && (scheme !== at.schemes[0] || readForced(at, branchOf(at, scheme)))) return;

  if (at.inkUnknown) return readUnstated(at, scheme);

  const ownOpaque = isOwnOpaque(at, scheme);

  if (ownOpaque && !at.readsGround) return compare(at, scheme, at.scope, undefined, "");

  const under = backdropsOf(at, scheme);

  if (isUnknowns(under)) {
    if (ownOpaque) compare(at, scheme, at.scope, undefined, "");
    else at.verdicts.unknown.push(under);

    return;
  }

  for (const backdrop of under) {
    // What reads no token a surface sets is read once, as the element's own scope has it.
    compare(
      at,
      scheme,
      at.readsGround || backdrop.themes ? backdrop.scope : at.scope,
      ownOpaque ? undefined : backdrop.fill,
      backdrop.said,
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

// A cell that paints a backdrop and draws text it did not say the color of.
const readUnstated = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  if (at.paint === undefined || at.paintTree === undefined) return;

  const { paintTree } = at;
  const paint = attempt(() => colorFrom(resolved(at.scope, paintTree), scheme));

  if (paint instanceof Unresolvable || paint[3] > 0) {
    at.verdicts.unstated.push({
      row: at.row,
      where: `${at.paintsShown}, ${branchOf(at, scheme)}`,
      field: at.paint,
    });
  }
};

// A backdrop: the surface's fill as painted, the scope read on it, and what a sentence says.
interface Backdrop {
  readonly fill: Painted;
  readonly scope: Scope;
  readonly said: string;
  /** The surface themes tokens besides its ground's, which what lies on it may read. */
  readonly themes: boolean;
}

const isUnknowns = (found: ReadonlyArray<Backdrop> | Unknowns): found is Unknowns =>
  Predicate.hasProperty(found, "unknown");

const black: Painted = painted([0, 0, 0, 1]);

const white: Painted = painted([1, 1, 1, 1]);

// What lies under the element's fill: each surface it may lie on.
const backdropsOf = (
  at: ChoiceRead,
  scheme: "light" | "dark",
): ReadonlyArray<Backdrop> | Unknowns => {
  if (at.on?.includes(unknownName) === true) {
    return [
      { fill: black, scope: at.scope, said: ", on Surface.unknown, over black", themes: false },
      { fill: white, scope: at.scope, said: ", on Surface.unknown, over white", themes: false },
    ];
  }

  const named =
    at.on === undefined
      ? at.app.surfaces
      : at.app.surfaces.filter((surface) => at.on?.includes(surface.name) === true);

  if (named.length === 0) {
    return {
      row: at.row,
      branch: branchOf(at, scheme),
      pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}`,
      unknown:
        "what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's",
      field: at.ink,
    };
  }

  return named.flatMap((surface): ReadonlyArray<Backdrop> => {
    const on = at.surfaceScope(surface);

    const fill = known(() =>
      painted(colorFrom(resolved(on, pick(surface.fill, at.cell) ?? []), scheme)),
    );

    // A surface that lets what is under it show is refused by itself.
    return fill === undefined || !opaque(fill)
      ? []
      : [
          {
            fill,
            scope: on,
            themes: surface.themes.size > 0,
            said: `, on the surface ${surface.name}, ${hex(fill.low)}`,
          },
        ];
  });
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

// The colors of a pair in a scope: the ink, the element's fill and a placeholder's element's.
const pairOf = (
  at: ChoiceRead,
  scheme: "light" | "dark",
  scope: Scope,
): readonly [Rgba, Rgba, Rgba | undefined] | Unresolvable =>
  attempt(() => {
    const ink = colorFrom(resolved(scope, at.inkTree ?? []), scheme);
    const { paintTree, underTree } = at;

    return [
      ink,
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
): void => {
  const colorsOf = pairOf(at, scheme, scope);

  if (colorsOf instanceof Unresolvable) {
    if (isContrastColor(at)) return;

    at.verdicts.unknown.push({
      row: at.row,
      branch: `${branchOf(at, scheme)}${said}`,
      pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}`,
      unknown: colorsOf.reason,
      field: at.ink,
    });

    return;
  }

  const [ink, fill] = shown(colorsOf, under, at.opacityOf);
  const ratio = worst(ink, fill);

  if (ratio >= at.needed) return;

  at.verdicts.low.push({
    row: at.row,
    branch: `${branchOf(at, scheme)}${said}`,
    pair: `${at.pseudo === "" ? "" : `${at.pseudo.slice(0, -1)} `}text color ${shownOf(at.inkTree ?? [])} (${hex(ink.low)}) on ${at.paintsShown} (${hex(fill.low)})`,
    verdict: `is ${ratioText(ratio)} at worst rounding; ${at.what} needs ${at.needed}:1 (WCAG 2.2 ${at.stated === "mark" ? "1.4.11" : "1.4.3"}).`,
    field: at.paintTree !== undefined && under === undefined ? at.paint : at.ink,
  });
};

// The fills under forced colors a pair is drawn on: its own, or each surface's where it has none.
const forcedFills = (at: ChoiceRead, paint: string): ReadonlyArray<readonly [string, string]> => {
  if (!/^transparent$/i.test(paint)) return [[paint, ""]];

  const named =
    at.on === undefined
      ? at.app.surfaces
      : at.app.surfaces.filter((surface) => at.on?.includes(surface.name) === true);

  return named.flatMap((surface) => {
    const fill = known(() => resolved(at.surfaceScope(surface), pick(surface.fill, at.cell) ?? []));

    return fill === undefined ? [] : [[fill, `, on the surface ${surface.name}`] as const];
  });
};

/**
 * Compares two system colors by name, and says whether it did: a pair with a color of the
 * author's is compared as any other.
 */
const readForced = (at: ChoiceRead, branch: string): boolean => {
  const states = [...at.cell].filter((literal) => literal !== "@forced-colors");

  // A state of the pointer alone: a mix of the user's colors there is not evaluated, since the
  // palette is the user's.
  if (states.length > 0 && states.every((literal) => pointer.has(literal))) return true;

  const { inkTree, paintTree } = at;
  const ink = inkTree === undefined ? undefined : known(() => resolved(at.scope, inkTree));

  const paint =
    paintTree === undefined ? "transparent" : known(() => resolved(at.scope, paintTree));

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
    draft(place, (at) => new SurfaceNotOpaque({ surface: surface.name, branch, issue, ...at }));

  if (colorsOf instanceof Unresolvable) {
    return draft(
      place,
      (at) =>
        new Unresolved({
          element: `the surface ${surface.name}`,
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
      `its fill ${shownOf(fillTree)} has an alpha of ${Math.round(fill[3] * 1000) / 1000}. What lies on a surface is checked over its fill alone: make the fill opaque.`,
    );
  }

  const ratio = worst(over(painted(ink), painted(fill)), painted(fill));

  return ratio >= 4.5
    ? undefined
    : refused(
        `its ink ${shownOf(inkTree)} (${hex(ink)}) is ${ratioText(ratio)} over its fill ${shownOf(fillTree)} (${hex(fill)}) at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3).`,
      );
};

// What a surface's own tokens are in a cell, beside a choice of themes.
const surfaceEnv =
  (surface: Surface, cell: Cell, choice: Choice): Tokens =>
  (id) =>
    pick(surface.themes.get(`--${id}`), cell) ??
    (id === `${surface.group}.fill` && !surface.ground
      ? pick(surface.fill, cell)
      : choice.tokens.get(id));

/** A surface's fill is opaque, and its ink reads on it, in every cell, scheme and theme. */
const readSurface = (app: App, surface: Surface): Draft | undefined => {
  const tokens = tokensIn(app, treesOf([surface.fill, surface.ink]), new Map());

  const atoms = [
    ...new Set(
      [
        ...[surface.fill, surface.ink, ...surface.themes.values()].flatMap((field) =>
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
        env: surfaceEnv(surface, cell, choice),
      };

      const refused =
        surfaceRefused(surface, scope, "light", `light scheme, ${cellText(cell)}${choice.said}`) ??
        surfaceRefused(surface, scope, "dark", `dark scheme, ${cellText(cell)}${choice.said}`);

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
    row.slots.get("color")?.field === surface.ink &&
    row.slots.get(`--${surface.group}.fill`)?.field === surface.fill
  );
};

export const nameOf = (element: Drawable, root: string): string =>
  `${element.module.startsWith(root) ? element.module.slice(root.length) : element.module} ${element.path}`;

const repainted = (
  element: Drawable,
  surfaces: ReadonlyArray<Surface>,
  root: string,
): Draft | undefined => {
  for (const row of element.rows) {
    const named = row.slots.get("surface")?.field.branches[0]?.value[0];
    const surface = surfaces.find((each) => each.name === named);

    if (surface === undefined || paintsItsSurface(row, surface)) continue;

    const field = row.slots.get("backgroundColor")?.field;

    return draft(
      placeOfField(field),
      (at) =>
        new SurfaceNotOpaque({
          surface: surface.name,
          branch: `drawn by ${nameOf(element, root)}${rowText(row)}`,
          issue: `this element is the surface and paints ${shownOf(field?.branches[0]?.value ?? [])} or another color in place of the surface's fill or ink. What lies on a surface is read over the surface's fill: draw another fill with another Surface.make.`,
          ...at,
        }),
    );
  }

  return undefined;
};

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
const themesIn = (slots: ReadonlyMap<string, Slot>): ReadonlyMap<string, Map<string, Field>> => {
  const byGroup = new Map<string, Map<string, Field>>();

  if (slots.has("surface")) return byGroup;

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
const themesOf = (drawables: ReadonlyArray<Drawable>): Map<string, Array<Theme>> => {
  const out = new Map<string, Array<Theme>>();
  const seen = new Set<string>();

  for (const row of drawables.flatMap((drawable) => drawable.rows)) {
    for (const [group, fields] of themesIn(row.slots)) {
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

// What one element is refused for: a code at most once, the first pair that fails named and
// the rest counted.
const refusedOf = (app: App, element: Drawable, root: string): ReadonlyArray<Draft> => {
  const verdicts = readElement(app, element);
  const name = nameOf(element, root);
  const [low] = verdicts.low;
  const [unknown] = verdicts.unknown;
  const [unstated] = verdicts.unstated;
  const out: Array<Draft> = [];

  if (unstated !== undefined) {
    const rows = new Set(verdicts.unstated.map((each) => rowText(each.row).trim() || "at"));
    const more = verdicts.unstated.length - 1;

    out.push(
      draft(
        placeOfField(unstated.field),
        (at) =>
          new Unstated({
            element: `${name}${rowText(unstated.row)}`,
            paints: `${unstated.where}${more > 0 ? `, and in ${more} more cells and rows (${rows.size} rows)` : ""}`,
            ...at,
          }),
      ),
    );
  }

  if (unknown !== undefined) {
    out.push(
      draft(
        placeOfField(unknown.field),
        (at) =>
          new Unresolved({
            element: `${name}${rowText(unknown.row)}`,
            branch: unknown.branch,
            pair: unknown.pair,
            unknown: unknown.unknown,
            fix: "Write the color as Css.contrastColor of the same opaque fill, or name what it lies on with on: Surface.unknown and a fill that holds over any color.",
            ...at,
          }),
      ),
    );
  }

  if (low !== undefined) {
    out.push(
      draft(
        placeOfField(low.field),
        (at) =>
          new LowContrast({
            element: `${name}${rowText(low.row)}`,
            branch: low.branch,
            pair: low.pair,
            verdict: low.verdict,
            more: summary(verdicts.low),
            ...at,
          }),
      ),
    );
  }

  return out;
};

/** What an app makes, read once for every check of the build. */
export const appOf = (store: Store, drawables: ReadonlyArray<Drawable>): App => {
  colors.clear();
  cellsCache.clear();
  apartCache.clear();

  const surfaces = [...surfacesOf(store).values()];

  return {
    store,
    surfaces,
    themes: themesOf(drawables),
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
  ...drawables.flatMap((element) => repainted(element, app.surfaces, root) ?? []),
  ...drawables.flatMap((element) => refusedOf(app, element, root)),
];
