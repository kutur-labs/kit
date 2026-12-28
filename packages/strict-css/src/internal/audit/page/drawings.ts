// Which look or recipe of the build drew an element, found by its classes in the build's
// manifest, and which branch of each of its statements holds now. An element that holds the
// classes of callers' overrides beside a recipe's is read by the rows of the overrides laid over
// the recipe, as the build read them, where the manifest has them. `Style.on` gives an element
// exactly the classes its drawing and its override come to, so an element drawn through the
// binding matches its drawing exactly; an element drawn by hand with classes of the build that
// no drawing holds together is unidentified. A class the build did not make, which a renderer
// may add beside a drawing's (`Drawing.make`), is left out: the element is found by the build's
// classes it holds.
//
// Which branch holds is read with the page's own cascade: a probe rule a branch, written as the
// stylesheet writes the branch with the element's classes, sets a custom property to the
// branch's index, and a reset before them stops it inheriting. The probes are adopted in the
// still phase, whose finalizer removes them with its own sheet.

import type { Manifest, ManifestDrawing, ManifestRow } from "../manifest.ts";

import { unshadowed } from "./dom.ts";

const classesOf = (element: Element): ReadonlyArray<string> => [...unshadowed(element).classList];

/** A drawing and one of its rows that may have drawn an element. */
export interface Candidate {
  readonly drawing: ManifestDrawing;
  readonly row: ManifestRow;
  /** What each statement of the row holds now, by kind; `undefined` where no branch holds. */
  readonly holds: Readonly<Partial<Record<"contrast" | "focus" | "kept", string>>>;
}

export interface Drawings {
  /** The drawings that may have drawn an element, or `undefined` for an element not the build's. */
  readonly of: (element: Element) => ReadonlyArray<Candidate> | undefined;
  /** Elements that hold classes of the build which no drawing draws together. */
  readonly unidentified: ReadonlyArray<readonly [Element, ReadonlyArray<string>]>;
  readonly manifest: Manifest;
}

interface Matched {
  readonly drawing: ManifestDrawing;
  readonly rows: ReadonlyArray<ManifestRow>;
}

const isSubset = (part: ReadonlyArray<string>, whole: ReadonlySet<string>): boolean =>
  part.every((each) => whole.has(each));

// The cases a drawing's tables give an element with these classes, or `undefined` where its
// classes are not the drawing's: the base, and one row of each table, and nothing else.
const casesOf = (
  drawing: ManifestDrawing,
  classes: ReadonlySet<string>,
): ReadonlyMap<string, ReadonlySet<string>> | undefined => {
  if (!isSubset(drawing.base, classes)) return undefined;

  const left = new Set([...classes].filter((each) => !drawing.base.includes(each)));
  const cases = new Map<string, Set<string>>();

  for (const table of drawing.tables) {
    const fitting = table.rows.filter((row) => isSubset(row.classes, left));
    const most = Math.max(-1, ...fitting.map((row) => row.classes.length));

    if (most < 0) return undefined;

    const chosen = fitting.filter((row) => row.classes.length === most);

    for (const each of chosen[0]?.classes ?? []) left.delete(each);

    table.variants.forEach((variant, index) => {
      const held = cases.get(variant) ?? new Set<string>();

      for (const row of chosen) held.add(row.cases[index] ?? "");
      cases.set(variant, held);
    });
  }

  return left.size === 0 ? cases : undefined;
};

const matchOf = (drawing: ManifestDrawing, classes: ReadonlySet<string>): Matched | undefined => {
  const cases = casesOf(drawing, classes);

  if (cases === undefined) return undefined;

  // A variant no table holds draws no class, so every case of it may be the element's.
  const rows = drawing.rows.filter((row) =>
    Object.entries(row.chosen).every(([variant, value]) => cases.get(variant)?.has(value) ?? true),
  );

  return { drawing, rows };
};

interface Probe {
  readonly property: string;
  readonly rules: string;
}

// The build's classes, and the drawings that hold each.
const indexOf = (manifest: Manifest) => {
  const byClass = new Map<string, Array<ManifestDrawing>>();

  for (const drawing of manifest.drawings) {
    const all = [
      ...drawing.base,
      ...drawing.tables.flatMap((table) => table.rows.flatMap((row) => row.classes)),
    ];

    for (const each of new Set(all)) byClass.set(each, [...(byClass.get(each) ?? []), drawing]);
  }

  return byClass;
};

// The probes of some elements' statements: one for each statement with conditions of each set of
// classes an element holds, each under a custom property of its own.
class Probes {
  readonly #held = new Map<string, Probe>();

  of(element: Element, rules: string): Probe {
    const classes = [...classesOf(element)].sort();
    const id = `${classes.join(" ")}|${rules}`;
    const held = this.#held.get(id);

    if (held !== undefined) return held;

    const property = `--kk-audit-${this.#held.size}`;
    const selector = `:is(${classes.map((each) => `.${CSS.escape(each)}`).join("")})`;

    const probe = {
      property,
      rules: rules.replaceAll(/\.kkprobe(?![\w-])/g, selector).replaceAll("--kkprobe", property),
    };

    this.#held.set(id, probe);

    return probe;
  }

  /** One sheet of every probe, with the reset before them that stops each inheriting. */
  sheet(): CSSStyleSheet | undefined {
    const all = [...this.#held.values()];

    if (all.length === 0) return undefined;
    const sheet = new CSSStyleSheet();
    const reset = all.map(({ property }) => `${property}:initial`).join(";");

    sheet.replaceSync(`@layer sc{:where(*){${reset}}}${all.map(({ rules }) => rules).join("")}`);

    return sheet;
  }
}

// What each statement of a row holds now, read off the element by its probe.
const holdsOf = (probes: Probes, element: Element, row: ManifestRow): Candidate["holds"] => {
  const style = getComputedStyle(element);

  return Object.fromEntries(
    row.statements.flatMap((statement) => {
      const index =
        statement.probe === null
          ? 0
          : Number.parseInt(
              style.getPropertyValue(probes.of(element, statement.probe).property).trim(),
              10,
            );

      const value = Number.isNaN(index) ? undefined : statement.branches[index];

      return value === undefined ? [] : [[statement.kind, value] as const];
    }),
  );
};

/**
 * The drawings of the elements given, read in the page as it is now. Adopts the probe sheet
 * with `adopt`; the caller removes it.
 */
export const drawingsOf = (
  manifest: Manifest,
  elements: ReadonlyArray<Element>,
  adopt: (sheet: CSSStyleSheet) => void,
): Drawings => {
  const overrides = new Set(manifest.overrides);
  const byClass = indexOf(manifest);
  const byKey = new Map<string, ReadonlyArray<Matched>>();

  // An element's drawings: those its classes are, and of a recipe drawn with overrides the build
  // laid over it, the joined drawing of exactly those overrides in place of the recipe's own.
  const matchedOf = (
    classes: ReadonlyArray<string>,
    overridden: ReadonlyArray<string>,
  ): ReadonlyArray<Matched> => {
    const key = `${classes.join(" ")}|${overridden.join(" ")}`;
    const held = byKey.get(key);

    if (held !== undefined) return held;
    const set = new Set(classes);
    const drawings = [...new Set(classes.flatMap((each) => byClass.get(each) ?? []))];

    const fits = (drawing: ManifestDrawing): boolean =>
      drawing.overrides.length === overridden.length &&
      drawing.overrides.every((each) => overridden.includes(each));

    const joined = drawings.flatMap((drawing) =>
      drawing.overrides.length > 0 && fits(drawing) ? (matchOf(drawing, set) ?? []) : [],
    );

    const replaced = new Set(joined.map(({ drawing }) => drawing.over));

    const matched = [
      ...drawings.flatMap((drawing) =>
        drawing.overrides.length === 0 && !replaced.has(drawing.name)
          ? (matchOf(drawing, set) ?? [])
          : [],
      ),
      ...joined,
    ];

    byKey.set(key, matched);

    return matched;
  };

  const found = new Map<Element, ReadonlyArray<Matched>>();
  const unidentified: Array<readonly [Element, ReadonlyArray<string>]> = [];

  for (const element of elements) {
    const classes = classesOf(element)
      .filter((each) => !overrides.has(each) && byClass.has(each))
      .sort();

    if (classes.length === 0) continue;

    const overridden = classesOf(element)
      .filter((each) => overrides.has(each))
      .sort();

    const matched = matchedOf(classes, overridden);

    if (matched.length === 0) unidentified.push([element, classes]);
    else found.set(element, matched);
  }

  const probes = new Probes();

  const statements = [...found].flatMap(([element, matched]) =>
    matched.flatMap(({ rows }) =>
      rows.flatMap((row) => row.statements.map((each) => [element, each] as const)),
    ),
  );

  for (const [element, statement] of statements) {
    if (statement.probe !== null) probes.of(element, statement.probe);
  }

  const sheet = probes.sheet();

  if (sheet !== undefined) adopt(sheet);

  const read = new Map(
    [...found].map(([element, matched]) => [
      element,
      matched.flatMap(({ drawing, rows }) =>
        rows.map((row) => ({ drawing, row, holds: holdsOf(probes, element, row) })),
      ),
    ]),
  );

  return { of: (element) => read.get(element), unidentified, manifest };
};
