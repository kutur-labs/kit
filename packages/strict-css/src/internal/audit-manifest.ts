// The audit's manifest of a build: what each look and recipe the app's style modules export
// states for the build's checks of contrast, by the classes an element drawn with it holds. The
// plugin writes it as `.vite/strict-css-statements.json` beside the build's output and serves it
// in dev at `/@strict-css/statements.json`; `@kutur-kit/strict-css/Audit` checks the page against
// it. See `audit/manifest.ts` for its shape.

import type { Manifest, ManifestRow, ManifestStatement } from "./audit/manifest.ts";
import type { Field } from "./branches.ts";
import type { Naming } from "./emit.ts";
import type { Row } from "./recipe.ts";
import type { Made } from "./statement.ts";
import type { Atom, Store } from "./store.ts";

import * as Predicate from "effect/Predicate";

import { whereOf } from "./cond.ts";
import { render } from "./emit.ts";
import { lookIn } from "./look.ts";
import { recipeIn, type Rows } from "./recipe.ts";
import { empty } from "./registry.ts";
import { unknownName, unnamed, writtenIn } from "./statement.ts";

/**
 * What the manifest reads of an element the build can draw, as `contrast.ts` enumerates them:
 * named here, so the manifest's module loads none of the check of contrast.
 */
export interface Drawable {
  readonly module: string;
  readonly path: string;
  readonly rowsOf: (wanted: (id: string) => boolean) => ReadonlyArray<Row>;
  readonly themes?: ReadonlyArray<Row>;
  readonly value?: object | undefined;
  readonly override?: string | undefined;
  /** Of overrides laid over a recipe's rows: the recipe. */
  readonly over?: Drawable | undefined;
  /** Of overrides laid over a recipe's rows: the overrides. */
  readonly overrides?: ReadonlyArray<Drawable> | undefined;
  /** Of overrides laid over a recipe's rows: the recipe's rows under them. */
  readonly joinedRowsOf?: ((wanted: (id: string) => boolean) => ReadonlyArray<Row>) | undefined;
}

/** What a manifest is made from: a build's or a dev server's compiled style modules. */
export interface Input {
  readonly drawables: ReadonlyArray<Drawable>;
  readonly store: Store;
  /**
   * Every definition of each surface, the first of an id by its place first (`definitionsOf`): a
   * surface written alike in two packages is one id, named by each.
   */
  readonly definitions: ReadonlyArray<Made>;
  /** The classes of a text as the build names them. */
  readonly rename: (classes: string) => string;
  readonly naming: Naming;
  /** A module as the manifest names it: from the app's root. */
  readonly moduleName: (id: string) => string;
  readonly report: Manifest["report"];
  readonly stylesheet: string | null;
}

// The surfaces of an input: the first definition of each id, in the order of the definitions.
const firsts = new WeakMap<Input, ReadonlyArray<Made>>();

const surfacesIn = (input: Input): ReadonlyArray<Made> => {
  const held = firsts.get(input);

  if (held !== undefined) return held;

  const byId = new Map<string, Made>();

  for (const made of input.definitions) if (!byId.has(made.id)) byId.set(made.id, made);

  const made = [...byId.values()];

  firsts.set(input, made);

  return made;
};

// The slots of a row the audit reads.
const read = new Set([
  "color",
  "WebkitTextFillColor",
  "on",
  "surface",
  "position",
  "backgroundColor",
  "contrast",
  "focus",
  "kept",
]);

// Whether a row is taken out of the flow in some cell, as the check of contrast reads it.
const isPositioned = (row: Row): boolean =>
  (row.slots.get("position")?.field.branches ?? []).some((branch) =>
    branch.value.some((piece) => piece === "absolute" || piece === "fixed" || piece === "sticky"),
  );

const classesIn = (text: string): ReadonlyArray<string> =>
  text.split(/\s+/).filter((each) => each !== "");

// The probe of a field with branches under conditions: a rule a branch, as the stylesheet writes
// the field's own, that sets `--kkprobe` to the branch's index on `.kkprobe`.
const probeOf = (field: Field, naming: Naming): string | null => {
  if (field.branches.every((branch) => branch.lits.length === 0)) return null;

  const atom: Atom = {
    className: "kkprobe",
    layer: "sc",
    property: ["--kkprobe"],
    pseudo: "",
    rules: field.branches.map((branch, index) => ({
      ...whereOf(branch.lits, ""),
      value: [String(index)],
    })),
    encoding: "",
  };

  return render(
    { ...empty(), atoms: new Map([["kkprobe", atom]]) },
    { ...naming, atom: (className) => className },
  );
};

const valuesOf = (field: Field): ReadonlyArray<string> =>
  field.branches.map((branch) => branch.value.filter(Predicate.isString).join(" "));

const statementsOf = (row: Row, naming: Naming): ReadonlyArray<ManifestStatement> =>
  (["contrast", "focus", "kept"] as const).flatMap((kind) => {
    const field = row.slots.get(kind)?.field;

    return field === undefined || field.branches.length === 0
      ? []
      : [{ kind, branches: valuesOf(field), probe: probeOf(field, naming) }];
  });

const firstName = (row: Row, id: string): string | undefined => {
  const [piece] = row.slots.get(id)?.field.branches[0]?.value ?? [];

  return Predicate.isString(piece) ? piece : undefined;
};

// The token a field reads, where it reads one token and nothing else.
const onlyToken = (field: Field | undefined): string | undefined => {
  const [branch] = field?.branches ?? [];
  const [piece] = branch?.value ?? [];

  return field?.branches.length === 1 && branch?.lits.length === 0 && branch.value.length === 1
    ? Predicate.isObject(piece) && "id" in piece && Predicate.isString(piece.id)
      ? piece.id
      : undefined
    : undefined;
};

const rowOf = (input: Input, row: Row): ManifestRow => {
  const named = firstName(row, "surface");

  const made =
    named === undefined ? undefined : surfacesIn(input).find((each) => each.id === named);

  // `Surface.page(ground)` on `<html>`: the ground whose fill and ink it paints.
  const fill = onlyToken(row.slots.get("backgroundColor")?.field);
  const group = fill?.slice(0, fill.indexOf("."));

  const page =
    named === unnamed.page
      ? surfacesIn(input).find((each) => each.kind === "ground" && each.group === group)
      : undefined;

  const surface = made?.id ?? page?.id ?? (named === unnamed.decor ? unnamed.decor : null);
  const on = row.slots.get("on")?.field.branches[0]?.value.filter(Predicate.isString);
  const inks = row.slots.has("color") || row.slots.has("WebkitTextFillColor");

  const defaults = surfacesIn(input).flatMap((each) => (each.kind === "own" ? [] : [each.id]));

  return {
    chosen: { ...row.chosen },
    surface,
    inks,
    on: on ?? null,
    readOver:
      page !== undefined
        ? [page.id]
        : (on ?? (isPositioned(row) && named === undefined ? [unknownName] : defaults)),
    statements: statementsOf(row, input.naming),
  };
};

// The rows of a table, each with the case of every variant of it.
const flattened = (
  input: Input,
  rows: Rows,
  cases: ReadonlyArray<string> = [],
): ReadonlyArray<{
  readonly cases: ReadonlyArray<string>;
  readonly classes: ReadonlyArray<string>;
}> =>
  Predicate.isString(rows)
    ? [{ cases, classes: classesIn(input.rename(rows)) }]
    : Object.entries(rows).flatMap(([name, inner]) => flattened(input, inner, [...cases, name]));

const nameIn = (input: Input, drawable: Drawable): string =>
  `${input.moduleName(drawable.module)} ${drawable.path}`;

// Overrides laid over a recipe, as an element drawn with both holds them: read by the audit where
// one of them sets what it reads (a color, `on`, a statement). One that sets none of it changes
// nothing the recipe's own drawing does not say.
const joinedOf = (input: Input, drawable: Drawable): Manifest["drawings"][number] | undefined => {
  const { over, overrides, joinedRowsOf } = drawable;
  const recipe = over?.value === undefined ? undefined : recipeIn(over.value);

  if (over === undefined || overrides === undefined || joinedRowsOf === undefined) return undefined;

  if (recipe === undefined) return undefined;

  const reads = overrides.some((each) =>
    (each.themes ?? []).some((row) => [...row.slots.keys()].some((id) => read.has(id))),
  );

  if (!reads) return undefined;

  const [base, , , tables] = recipe.compiled;

  return {
    name: `${overrides.map((each) => nameIn(input, each)).join(" with ")} over ${nameIn(input, over)}`,
    base: classesIn(input.rename(base)),
    tables: tables.map(([variants, rows]) => ({ variants, rows: flattened(input, rows) })),
    rows: joinedRowsOf((id) => read.has(id)).map((row) => rowOf(input, row)),
    overrides: overrides.flatMap((each) => classesIn(input.rename(each.override ?? ""))),
    over: nameIn(input, over),
  };
};

const drawingOf = (input: Input, drawable: Drawable): Manifest["drawings"][number] | undefined => {
  const { value } = drawable;

  if (value === undefined) return joinedOf(input, drawable);

  const name = nameIn(input, drawable);
  const look = lookIn(value);

  if (look !== undefined && Array.isArray(value)) {
    const classes: unknown = value[0];

    return {
      name,
      base: classesIn(input.rename(Predicate.isString(classes) ? classes : "")),
      tables: [],
      rows: [rowOf(input, { chosen: {}, slots: look.slots })],
      overrides: [],
      over: null,
    };
  }

  const recipe = recipeIn(value);

  if (recipe === undefined) return undefined;

  const [base, , , tables] = recipe.compiled;

  return {
    name,
    base: classesIn(input.rename(base)),
    tables: tables.map(([variants, rows]) => ({
      variants,
      rows: flattened(input, rows),
    })),
    rows: drawable.rowsOf((id) => read.has(id)).map((row) => rowOf(input, row)),
    overrides: [],
    over: null,
  };
};

/** The manifest of some compiled style modules. */
// A definition as the manifest names it: its label in the file it was written in, from the app's
// root, or its place where it has no label.
const shownIn = (input: Input, surface: Made): string => {
  const module = writtenIn(surface);
  const where = module === undefined ? undefined : input.moduleName(module);

  return surface.label === undefined
    ? `at ${where ?? surface.id}`
    : `${surface.label}${where === undefined ? "" : ` in ${where}`}`;
};

export const manifestOf = (input: Input): Manifest => ({
  version: 1,
  stylesheet: input.stylesheet,
  report: input.report,
  overrides: [...input.store.atoms.values()].flatMap((atom) =>
    atom.layer === "so" ? classesIn(input.rename(atom.className)) : [],
  ),
  surfaces: surfacesIn(input).map((surface) => ({
    id: surface.id,
    label: surface.label ?? null,
    shown: [
      ...new Set(
        input.definitions
          .filter((each) => each.id === surface.id && (each === surface || each.kind !== "ground"))
          .map((each) => shownIn(input, each)),
      ),
    ].join(" or "),
    kind: surface.kind,
    scheme: surface.scheme ?? null,
  })),
  surfaced: input.drawables.flatMap(({ override, themes = [] }) => {
    const names = new Set(surfacesIn(input).map((surface) => surface.id));

    const [named] = themes.flatMap((row) => {
      const name = firstName(row, "surface");

      return name !== undefined && names.has(name) ? [name] : [];
    });

    return override === undefined || named === undefined
      ? []
      : [{ classes: classesIn(input.rename(override)), surface: named }];
  }),
  drawings: input.drawables.flatMap((drawable) => drawingOf(input, drawable) ?? []),
});
