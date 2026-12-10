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
  LowContrast,
  SurfaceNotOpaque,
  Unresolved,
  Unstated,
  type Contrasted,
  type Owed,
  type Placed,
} from "./errors.ts";
import { lookIn, overrideIn, stackOf } from "./look.ts";
import { drawnRows, recipeIn, type Row } from "./recipe.ts";
import { madeKeyframes } from "./registry.ts";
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
  /**
   * What a caller's override sets, read for the themes it makes alone: the element it is drawn
   * on is not known, and every element that reads the group is read under them.
   */
  readonly themes?: ReadonlyArray<Row>;
}

// The keys the check reads, besides the tokens a row themes and the placeholder's own.
const keysRead = new Set([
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
  "zoom",
  "backgroundClip",
  "display",
  "animationName",
  "animationFillMode",
  "contrast",
  "on",
  "surface",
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

// Whether a value of `filter` or `mixBlendMode` leaves the colors as they are painted: a filter
// of shadows alone does.
const isIdle = (id: (typeof effects)[number], text: string | undefined): boolean =>
  text !== undefined &&
  (text === idle[id] || (id === "filter" && text.replace(shadows, "").trim() === ""));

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
    const override = Predicate.isString(value) ? overrideIn(value) : undefined;

    if (override !== undefined) {
      const slots = new Map(override.map((slot) => [slot.id, slot] as const));

      out.push({ module, path, rows: [], rowsOf: () => [], themes: [{ chosen: {}, slots }] });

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
  /** What answers it, where a statement of what the color draws does not. */
  readonly fix?: string;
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
  /** No fill or image of its own is under its text: `display: contents`, or one clipped to it. */
  readonly boxless: boolean;
  readonly inkUnknown: boolean;
  readonly schemes: ReadonlyArray<"light" | "dark">;
  /** The row holds one scheme for itself and what is inside it. */
  readonly pinned: boolean;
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

  for (const row of element.rows) readRing(app, row, verdicts);

  return verdicts;
};

// The literals of the element's own focus a ring is drawn under.
const focusLiterals = new Set([
  ":focus",
  ":focus-visible",
  ":focus-within",
  ":has(:focus-visible)",
]);

/** What a row's ring is read with: its fields, the surfaces it may lie on and the tokens read. */
interface RingRead {
  readonly app: App;
  readonly row: Row;
  readonly verdicts: Verdicts;
  readonly fieldAt: (id: string) => Field | undefined;
  readonly color: Field;
  readonly own: ReadonlyMap<string, Field>;
  readonly named: ReadonlyArray<Surface>;
  readonly read: ReadonlySet<string>;
}

/**
 * A ring of focus an outline draws, held as a mark to 3:1 (WCAG 2.2 1.4.11) over what it lies
 * on: each surface the element may lie on, or its own fill where the outline is drawn inside the
 * box. Forced colors draw the user's ring, and an outline of no color the row sets is the
 * browser's. An outline of a color the row sets and of no style is the browser's ring under
 * `:focus-visible`, which Chromium draws in that color: #ffffff on a white page shows no focus
 * (scratchpad/verify-b2-rules f-white-rest).
 */
const readRing = (app: App, row: Row, verdicts: Verdicts): void => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const style = fieldAt("outlineStyle");
  const color = fieldAt("outlineColor");

  if (
    color === undefined ||
    row.slots.has("surface") ||
    (style !== undefined &&
      !style.branches.some((branch) => branch.lits.some((literal) => focusLiterals.has(literal))))
  ) {
    return;
  }

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  const fields = fieldsOf(
    [
      "outlineStyle",
      "outlineColor",
      "outlineOffset",
      "outlineWidth",
      "backgroundColor",
      "colorScheme",
    ].map(fieldAt),
  );

  const tokens = tokensIn(app, treesOf(fields), own);

  const atoms = [
    ...new Set(
      [
        ...fields.flatMap((field) => field.branches.flatMap((branch) => branch.lits)),
        ...literalsOf(app, tokens),
        ":focus-visible",
      ].map(atomOf),
    ),
  ].sort();

  const on = fieldAt("on")?.branches[0]?.value.filter(Predicate.isString);

  const ring: RingRead = {
    app,
    row,
    verdicts,
    fieldAt,
    color,
    own,
    named: on === undefined ? app.surfaces : app.surfaces.filter((each) => on.includes(each.name)),
    read: new Set([...tokens, ...app.underneath]),
  };

  for (const cell of cellsOf(atoms)) {
    if (![...cell].some((literal) => focusLiterals.has(literal))) continue;

    if (cell.has("@forced-colors")) readRingForced(ring, cell);
    else readRingCell(ring, cell);
  }
};

// The fills of the user's palette that forced colors draw alike: Windows' themes give Canvas,
// Field and ButtonFace one color.
const forcedGrounds = new Set(["canvas", "field", "buttonface"]);

// A ring of a system color under forced colors, over what it lies on there: a surface's system
// color, or Canvas where an author's color is forced to it. One of the color of what is under
// it shows no focus: a Canvas ring on the Canvas page changes no pixel in Chromium, Firefox and
// WebKit (scratchpad/verify-b2-rules f-forced-canvas-ring).
const readRingForced = (ring: RingRead, cell: Cell): void => {
  const base: Scope = { store: ring.app.store, cell, own: ring.own, env: () => undefined };

  const say = (id: string): string | undefined => {
    const tree = pick(ring.fieldAt(id), cell);

    return tree === undefined ? undefined : known(() => resolved(base, tree));
  };

  const drawn = say("outlineStyle") ?? (cell.has(":focus-visible") ? "auto" : undefined);
  const ringTree = pick(ring.color, cell);

  if (drawn === undefined || drawn === "none" || ringTree === undefined) return;

  if (/^0(?:\.0*)?[a-z]*$/i.test(say("outlineWidth") ?? "")) return;

  const color = systemOf(say("outlineColor") ?? "");

  if (color === undefined) return;

  const own = systemOf(say("backgroundColor") ?? "");
  const inside = (say("outlineOffset") ?? "").startsWith("-");

  const unders: ReadonlyArray<readonly [string, string]> =
    inside && own !== undefined
      ? [[own, `inside its own backgroundColor ${own}`]]
      : ring.named.map((surface) => {
          const fill = pick(surface.fill, cell);

          const name =
            systemOf((fill === undefined ? undefined : known(() => resolved(base, fill))) ?? "") ??
            "Canvas";

          return [name, `on the surface ${surface.name}, ${name}`] as const;
        });

  const alike = (a: string, b: string): boolean =>
    a.toLowerCase() === b.toLowerCase() ||
    (forcedGrounds.has(a.toLowerCase()) && forcedGrounds.has(b.toLowerCase()));

  for (const [under, said] of unders) {
    if (!alike(color, under)) continue;

    ring.verdicts.low.push({
      row: ring.row,
      branch: `${cellText(cell)}, ${said}`,
      pair: `focus outline color ${shownOf(ringTree)} over ${under}`,
      verdict:
        "is the color of what it lies on, or one forced colors draw alike: no ring is seen (WCAG 2.2 2.4.7).",
      field: ring.color,
      fix: 'Under forced colors, give the outline a color apart from what it lies on: Css.system("Highlight") or Css.system("CanvasText").',
    });
  }
};

// One cell of focus of a ring: drawn where its style is not none and its width not 0.
const readRingCell = (ring: RingRead, cell: Cell): void => {
  const base: Scope = { store: ring.app.store, cell, own: ring.own, env: () => undefined };

  const say = (id: string): string | undefined => {
    const tree = pick(ring.fieldAt(id), cell);

    return tree === undefined ? undefined : known(() => resolved(base, tree));
  };

  // No branch of the style: the browser's, `auto` under `:focus-visible` and none elsewhere.
  const drawn = say("outlineStyle") ?? (cell.has(":focus-visible") ? "auto" : undefined);
  const ringTree = pick(ring.color, cell);

  if (drawn === undefined || drawn === "none" || ringTree === undefined) return;

  if (/^0(?:\.0*)?[a-z]*$/i.test(say("outlineWidth") ?? "")) return;

  const inside = (say("outlineOffset") ?? "").startsWith("-");

  for (const choice of choicesOf(ring.app, openGroups(ring.app, ring.read), cell, ring.read)) {
    const scope: Scope = { ...base, env: (id) => choice.tokens.get(id) };

    for (const scheme of schemesOf(say("colorScheme"))) {
      readRingIn(ring, { cell, scope, choice, scheme, ringTree, inside });
    }
  }
};

interface RingAt {
  readonly cell: Cell;
  readonly scope: Scope;
  readonly choice: Choice;
  readonly scheme: "light" | "dark";
  readonly ringTree: Tree;
  readonly inside: boolean;
}

// What a ring lies on in a scheme: its own opaque fill where it is drawn inside the box, or each
// surface of the scheme.
const ringUnders = (ring: RingRead, at: RingAt): ReadonlyArray<readonly [Painted, string]> => {
  const fillTree = pick(ring.fieldAt("backgroundColor"), at.cell);

  const ownFill =
    fillTree === undefined
      ? undefined
      : known(() => painted(colorFrom(resolved(at.scope, fillTree), at.scheme)));

  if (at.inside && ownFill !== undefined && opaque(ownFill)) {
    return [[ownFill, `inside its own backgroundColor ${shownOf(fillTree ?? [])}`]];
  }

  return ring.named.flatMap((surface) => {
    if (surface.scheme !== undefined && surface.scheme !== at.scheme) return [];

    const scope: Scope = { ...at.scope, env: surfaceEnv(surface, at.cell, at.choice) };

    const fill = known(() =>
      painted(colorFrom(resolved(scope, pick(surface.fill, at.cell) ?? []), at.scheme)),
    );

    return fill === undefined || !opaque(fill)
      ? []
      : [[fill, `on the surface ${surface.name}, ${hex(fill.low)}`] as const];
  });
};

// A ring in one scheme and choice of themes, over each thing it lies on.
const readRingIn = (ring: RingRead, at: RingAt): void => {
  const text = known(() => resolved(at.scope, at.ringTree));
  const color = text === undefined ? undefined : known(() => colorFrom(text, at.scheme));

  // A ring of `currentColor` or of what the build cannot know is not read, and a clear one is
  // none: the outline forced colors draw, beside a ring of another key.
  if (text === undefined || color === undefined || color[3] === 0 || isWide(text)) return;

  for (const [under, said] of ringUnders(ring, at)) {
    const shownRing = over(painted(color), under);
    const ratio = worst(shownRing, under);

    if (ratio < 3) {
      ring.verdicts.low.push({
        row: ring.row,
        branch: `${at.scheme} scheme, ${cellText(at.cell)}${at.choice.said}, ${said}`,
        pair: `focus outline color ${shownOf(at.ringTree)} (${hex(shownRing.low)}) over ${hex(under.low)}`,
        verdict: `is ${ratioText(ratio)} at worst rounding; a focus indicator needs 3:1 against what is next to it (WCAG 2.2 1.4.11).`,
        field: ring.color,
        fix: "Change the outline's color.",
      });
    }
  }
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
const pageOf = (app: App, row: Row): ReadonlyArray<string> | undefined => {
  const fill = onlyToken(row.slots.get("backgroundColor")?.field);
  const ink = onlyToken(row.slots.get("color")?.field);
  const group = fill === undefined ? undefined : groupOf(fill);

  if (group === undefined || fill !== `${group}.fill` || ink !== `${group}.ink`) return undefined;

  const names = app.surfaces.flatMap((surface) =>
    surface.ground && surface.group === group ? [surface.name] : [],
  );

  return names.length === 0 ? undefined : names;
};

const readRow = (app: App, row: Row, pseudo: string, verdicts: Verdicts): void => {
  const fieldAt = (id: string): Field | undefined => row.slots.get(id)?.field;
  const ink = fieldAt(`${pseudo}WebkitTextFillColor`) ?? fieldAt(`${pseudo}color`);
  const paint = fieldAt("backgroundColor");

  // An element that is a surface is read where the surface is made, and its row held to it.
  if (row.slots.has("surface")) return;

  // The keys besides a color and a fill that change what text is drawn with: an element that
  // sets one and no color fades, filters or rescopes the text it inherits. A placeholder whose
  // color no look sets is the engine's, which is read too.
  const changes = ["backgroundImage", ...effects, "opacity", "colorScheme", "backgroundClip"].some(
    (id) => fieldAt(id) !== undefined,
  );

  if (pseudo === "" && ink === undefined && paint === undefined && !changes) return;

  const own = new Map(
    [...row.slots].flatMap(([id, slot]) =>
      id.startsWith("--") ? [[id, slot.field] as const] : [],
    ),
  );

  // What the colors read: a theme of an opacity or a filter is a choice of the colors' as a
  // theme of a color is.
  const colorFields = fieldsOf([
    ink,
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
  ]);

  const control = fieldsOf([
    fieldAt("forcedColorAdjust"),
    fieldAt("colorScheme"),
    fieldAt("contrast"),
    fieldAt("backgroundClip"),
    fieldAt("display"),
    ...(pseudo === "" ? [fieldAt("animationName"), fieldAt("animationFillMode")] : []),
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
    on:
      (pseudo === "" ? pageOf(app, row) : undefined) ??
      fieldAt("on")?.branches[0]?.value.filter(Predicate.isString),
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

  return found === null ? undefined : Number(found[1]) / (found[2] === "%" ? 100 : 1);
};

// Whether text in a cell is large: under every theme of what its size reads. A size the build
// cannot read is not large, nor one `zoom` makes smaller by a factor it cannot read, nor one
// `fontSizeAdjust` draws at the height of another font's letters.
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

      const zoomTree = pick(asked.fieldAt("zoom"), cell);
      const zoom = zoomOf(zoomTree === undefined ? undefined : known(() => resolved(at, zoomTree)));
      const adjust = pick(asked.fieldAt("fontSizeAdjust"), cell);

      const adjusted = adjust !== undefined && (known(() => resolved(at, adjust)) ?? "") !== "none";

      if (pixels === undefined || zoom === undefined || adjusted) return false;

      const drawn = pixels * zoom;

      // WCAG's 18pt and 14pt: 24px and 18.667px.
      return drawn >= 24 || (drawn >= 56 / 3 - 1e-9 && heavy >= 700);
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
      fix: `Give "${id}" the value ${idle[id]} where the element draws text, or say it draws none with contrast: Contrast.nothing.`,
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
    pair: `text color ${shownOf(ink ?? [])} over backgroundClip text`,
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

  const { boxless, clipped } = boxOf(asked, say);

  const inkTree = clipped ? clippedInk(asked, cell, base) : visitedOf(asked.ink, cell, base);

  if (inkTree === null) return undefined;

  const inkText = inkTree === undefined ? undefined : known(() => resolved(base, inkTree));
  const large = isLarge(asked, cell, base);

  const paintTree =
    asked.pseudo === "" && !boxless && !clipped ? visitedOf(asked.paint, cell, base) : undefined;

  const underTree = asked.pseudo === "" ? undefined : pick(asked.paint, cell);
  const schemes = schemesOf(say(asked.fieldAt("colorScheme")));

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
    schemes,
    pinned: schemes.length === 1,
    needed: stated === "mark" || large ? 3 : 4.5,
    what: stated === "mark" ? "a mark" : large ? "large text" : "text",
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
      pair: `text color ${shownOf(at.inkTree ?? [])} on backgroundImage ${shownOf(image)}`,
      unknown: "an image, whose colors the build does not read",
      field: asked.image,
    });

    return;
  }

  const end = endOf(at);

  // A filter is refused once a cell, under the first theme that has one.
  let filtered = false;

  for (const choice of choicesOf(asked.app, asked.groups, cell, asked.read)) {
    const scope: Scope = { ...at.base, env: (id) => choice.tokens.get(id) };

    if (!filtered && isFiltered(asked, cell, scope)) filtered = true;

    if (filtered) continue;

    readChoice(at, choice, scope);

    if (end !== undefined) {
      readChoice(
        end,
        { ...choice, said: `${choice.said}, once its keyframes end and fill forwards` },
        scope,
      );
    }
  }
};

const ending = new Set(["to", "100%"]);

// What keyframes that fill forwards leave an element drawn in once they end: the last frame's
// color and fill, where it sets one. They are no moment: the element stays so. Keyframes to a
// transparent color left the label gone in Chromium, Firefox and WebKit (scratchpad/verify-b2-rules
// framesTextTransparent). Read as the keyframes run forwards: the last frame of each of a list,
// a later one over an earlier.
const endOf = (at: CellRead): CellRead | undefined => {
  if (at.pseudo !== "") return undefined;

  const named = pick(at.fieldAt("animationName"), at.cell);
  const filled = pick(at.fieldAt("animationFillMode"), at.cell);

  if (named === undefined || filled === undefined) return undefined;

  const modes = (known(() => resolved(at.base, filled)) ?? "")
    .split(",")
    .map((mode) => mode.trim());

  let ink: Tree | undefined;
  let paint: Tree | undefined;

  named
    .flatMap((piece) => (!Predicate.isString(piece) && Ref.$is("Frames")(piece) ? [piece.id] : []))
    .forEach((id, index) => {
      const mode = modes[index % modes.length] ?? "none";

      if (mode !== "forwards" && mode !== "both") return;

      const made = at.app.store.keyframes.get(id) ?? madeKeyframes(id);

      for (const stop of made?.stops ?? []) {
        if (!stop.stop.split(",").some((each) => ending.has(each.trim()))) continue;

        for (const { property, value } of stop.declarations) {
          if (property === "color" || property === "-webkit-text-fill-color") ink = value;
          else if (property === "background-color") paint = value;
        }
      }
    });

  if (ink === undefined && paint === undefined) return undefined;

  const inkTree = ink ?? at.inkTree;
  const inkText = inkTree === undefined ? undefined : known(() => resolved(at.base, inkTree));

  return {
    ...at,
    inkTree,
    paintTree: at.boxless ? undefined : (paint ?? at.paintTree),
    inkUnknown: inkTree === undefined || (inkText !== undefined && isWide(inkText)),
    paintsShown: paintsOf(at.boxless ? undefined : (paint ?? at.paintTree), at.underTree),
  };
};

/** What a choice of themes reads, in each scheme and on each surface. */
interface ChoiceRead extends CellRead {
  readonly scope: Scope;
  /** The opacity of the element and a placeholder's own together, under the choice's themes. */
  readonly opacityOf: number;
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
    surfaceScope: surfaceScopes(at, scope),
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
    fix: `Make it a surface of that scheme, Surface.make(ground, { name, fill, ink, scheme: "${scheme}" }), whose fill is read in it.`,
  });

  return true;
};

// A fill that lets what is under it show shows it filtered, which the build does not evaluate.
// Says whether it is, which is refused.
const isBackdropFiltered = (at: ChoiceRead, scheme: "light" | "dark"): boolean => {
  const filter = pick(at.fieldAt("backdropFilter"), at.cell);

  if (filter === undefined || known(() => resolved(at.scope, filter)) === "none") return false;

  at.verdicts.unknown.push({
    row: at.row,
    branch: branchOf(at, scheme),
    pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}, over backdropFilter ${shownOf(filter)}`,
    unknown:
      "what shows through its fill, which the filter changes and the build does not evaluate",
    field: at.fieldAt("backdropFilter"),
    fix: "Make the fill opaque where the filter is drawn, or give backdropFilter none.",
  });

  return true;
};

const readScheme = (at: ChoiceRead, scheme: "light" | "dark"): void => {
  // Forced colors with `none`: two system colors are a pair or are refused, by name, once for
  // both schemes. Two of the author's colors are drawn as written, and compared below.
  if (at.forced && (scheme !== at.schemes[0] || readForced(at, branchOf(at, scheme)))) return;

  const ownOpaque = isOwnOpaque(at, scheme);

  if (isHeldApart(at, scheme, ownOpaque)) return;

  if (at.inkUnknown) return readUnstated(at, scheme);

  if ((ownOpaque && !at.readsGround) || isUserFilled(at, scheme)) {
    return compare(at, scheme, at.scope, undefined, "");
  }

  if (!ownOpaque && isBackdropFiltered(at, scheme)) return;

  readOver(at, scheme, ownOpaque);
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
  const under = backdropsOf(at, scheme, ownOpaque);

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

// A cell that draws text it did not say the color of: over a fill or an image it paints, of a
// placeholder the engine colors, or faded by its opacity, which is read with each surface's ink.
const readUnstated = (at: ChoiceRead, scheme: "light" | "dark"): void => {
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
      at.verdicts.unstated.push({
        row: at.row,
        where: `${at.paintsShown}, ${branchOf(at, scheme)}`,
        field: at.paint,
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
      pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}`,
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
      fix: "Make the page's surface, Surface.ground(name, { fill, ink }), and paint it on <html> with Surface.page(ground); or name what it lies on with on: Surface.unknown.",
    };
  }

  let unread: Surface | undefined;

  const found = named.flatMap((surface): ReadonlyArray<Backdrop> => {
    const on = at.surfaceScope(surface);

    const drawn: ReadonlyArray<"light" | "dark"> =
      surface.scheme === undefined
        ? at.pinned
          ? ["light", "dark"]
          : [scheme]
        : at.pinned || surface.scheme === scheme
          ? [surface.scheme]
          : [];

    return drawn.flatMap((its) => {
      const fill = known(() =>
        painted(colorFrom(resolved(on, pick(surface.fill, at.cell) ?? []), its)),
      );

      // Under forced colors a surface is the user's, which an author's color is not read over.
      if (fill === undefined && at.forced) unread = surface;

      // A surface that lets what is under it show is refused by itself.
      return fill === undefined || !opaque(fill)
        ? []
        : [
            {
              fill,
              scope: on,
              themes: surface.themes.size > 0,
              ink: pick(surface.ink, at.cell),
              said: `, on the surface ${surface.name}${its === scheme ? "" : ` in the ${its} scheme`}, ${hex(fill.low)}`,
            },
          ];
    });
  });

  return unread === undefined
    ? found
    : {
        row: at.row,
        branch: branchOf(at, scheme),
        pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}, over the surface ${unread.name}`,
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

    const unknown: Unknowns = {
      row: at.row,
      branch: `${branchOf(at, scheme)}${said}`,
      pair: `text color ${shownOf(at.inkTree ?? [])} on ${at.paintsShown}`,
      unknown: colorsOf.reason,
      field: at.ink,
    };

    at.verdicts.unknown.push(at.forced ? { ...unknown, fix: forcedFix } : unknown);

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

// The schemes a surface is drawn in: its own alone, where it holds one.
const surfaceSchemes = (surface: Surface): ReadonlyArray<"light" | "dark"> =>
  surface.scheme === undefined ? ["light", "dark"] : [surface.scheme];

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

      const refused = surfaceSchemes(surface).reduce<Draft | undefined>(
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

  for (const row of drawables.flatMap((drawable) => [
    ...drawable.rows,
    ...(drawable.themes ?? []),
  ])) {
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
            paints: `${unstated.where}${more === 0 ? "" : `, and in ${more} more cell${more === 1 ? "" : "s"}${rows.size > 1 ? ` across ${rows.size} rows` : " of this row"}`}`,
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
            fix:
              unknown.fix ??
              "Write the color as Css.contrastColor of the same opaque fill, or name what it lies on with on: Surface.unknown and a fill that holds over any color.",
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
            fix: low.fix,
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
