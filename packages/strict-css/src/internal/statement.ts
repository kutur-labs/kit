// What a look states for the build's checks and emits no CSS for: what its colors draw
// (`contrast`), the surfaces it lies on (`on`), the surface it is (`surface`), how it shows its
// focus (`focus`), the second color of its ring (`halo`) and why it keeps its colors under forced
// colors (`kept`). Each is a slot, so two looks that state one are refused as two that set one key are, and `Look.replace`
// replaces it; none is a class, so nothing of it reaches a page.

import type { Entry, Field } from "./branches.ts";
import type { Slot } from "./look.ts";
import type { Marked } from "./mark.ts";
import type { Store } from "./store.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";
import { shared } from "./realm.ts";
import { store } from "./registry.ts";

/** The key a value of `Contrast` holds its name under. */
export const ContrastTypeId = "~strict-css/Contrast";

/** What the colors of an element draw. */
export const contrasts = ["text", "mark", "nothing", "inactive", "large"] as const;

export type ContrastName = (typeof contrasts)[number];

/** A value of `Contrast`: its name, and its text as a leaf of a field holds it. */
export interface Stated {
  readonly [ContrastTypeId]: ContrastName;
  readonly tree: Tree;
}

/**
 * The statement of nothing to read that `Surface.decor` makes, which holds no text by its own
 * statement and so gives no reason.
 */
export const decorUnread: Stated = Object.freeze({
  [ContrastTypeId]: "nothing",
  tree: ["nothing"],
});

export const isStated = (value: unknown): value is Stated =>
  Predicate.hasProperty(value, ContrastTypeId) &&
  contrasts.some((name) => value[ContrastTypeId] === name);

/** The slots that are statements, by id. */
export const statementIds = ["contrast", "on", "surface", "focus", "halo", "kept"] as const;

export type StatementId = (typeof statementIds)[number];

export const isStatement = (id: string): id is StatementId =>
  statementIds.some((statement) => statement === id);

/** The key a surface holds its name under, and the ground's group. */
export const SurfaceTypeId = "~strict-css/Surface";

/** `Surface.unknown`: a surface of any opaque color. */
export const unknownName = "~unknown";

/**
 * What the statement `surface` holds of a surface that has no name: what `Surface.page`,
 * `Surface.decor`, `Surface.clear` and `Surface.textFill` make. No element lies on one by name.
 */
export const unnamed = {
  page: "~page",
  decor: "~decor",
  clear: "~clear",
  text: "~text",
} as const;

/** A surface as the build reads it. */
export interface Made {
  readonly name: string;
  /** The ground's group, whose `fill` and `ink` the surface sets. */
  readonly group: string;
  /** The fill it themes its ground's `fill` with. */
  readonly fill: Field;
  /** The color it paints, which what lies on it inherits. */
  readonly ink: Field;
  /** The tokens the surface themes besides its ground's, as `--group.name`, with their fields. */
  readonly themes: ReadonlyMap<string, Field>;
  /**
   * What made it: `Surface.ground`, the page's, whose fill and ink are the ground's defaults;
   * `Surface.make`, a region what lies on the page may lie on; `Surface.own`, a control's fill,
   * which an element lies on only where its `on` names it.
   */
  readonly kind: "ground" | "region" | "own";
  /** The color of its placeholder, where it draws an input's. */
  readonly placeholder: Field | undefined;
  /** The scheme the surface holds for itself and what lies on it, where it holds one. */
  readonly scheme: "light" | "dark" | undefined;
  /** Where it was made, as a stack. */
  readonly stack: string | undefined;
}

// The package's own frames, as source and as built, and Node's.
const own = /[/\\]strict-css[/\\](?:src|dist)[/\\]|\bnode:/;

/** The first frame of a stack that is not this package's: where an author's call made a value. */
export const authorFrame = (stack: string | undefined): string | undefined =>
  (stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => /\(?((?:[a-z]+:\/\/)?[^\s()]+:\d+:\d+)\)?\s*$/.exec(line)?.[1])
    .find((place) => place !== undefined && !own.test(place));

// The surfaces each store's style modules made, by name: a build reads those of its own pass.
const surfaces = shared("surfaces/1", () => new WeakMap<Store, Map<string, Made>>());

/** The surfaces the style modules of a store made. */
export const surfacesOf = (of: Store): ReadonlyMap<string, Made> =>
  surfaces.get(of) ?? new Map<string, Made>();

/** Holds a surface made in this pass. One name made twice with other fills is refused. */
export const putSurface = (made: Made): void => {
  const all = surfaces.get(store()) ?? new Map<string, Made>();
  const before = all.get(made.name);

  surfaces.set(store(), all);

  const same = (a: Made, b: Made): boolean =>
    JSON.stringify([a.kind, a.group, a.fill.branches, a.ink.branches, [...a.themes], a.scheme]) ===
    JSON.stringify([b.kind, b.group, b.fill.branches, b.ink.branches, [...b.themes], b.scheme]);

  // A dev server runs an edited module again: the same call makes the surface anew.
  if (
    before !== undefined &&
    !same(before, made) &&
    authorFrame(before.stack) !== authorFrame(made.stack)
  ) {
    const by = { ground: "Surface.ground", region: "Surface.make", own: "Surface.own" } as const;

    throw new InvalidValue({
      where: by[made.kind],
      value: shown(made.name),
      takes:
        "A surface of this name is made already, with other colors: give each surface a name of its own.",
    });
  }

  all.set(made.name, made);
};

/** The names of the surfaces `on` holds, or `InvalidValue` for what is none. */
export const onOf = (where: string, given: Entry | Marked): ReadonlyArray<string> => {
  if (Predicate.hasProperty(given, SurfaceTypeId) && given[SurfaceTypeId] === unknownName) {
    return [unknownName];
  }

  // A list of it alone, as every other `on` is a list.
  const [only] = Array.isArray(given) ? given : [];

  if (
    Array.isArray(given) &&
    given.length === 1 &&
    Predicate.hasProperty(only, SurfaceTypeId) &&
    only[SurfaceTypeId] === unknownName
  ) {
    return [unknownName];
  }

  const names =
    Array.isArray(given) && given.length > 0
      ? given.map((each: Entry | Marked) =>
          Predicate.hasProperty(each, SurfaceTypeId) && Predicate.isString(each[SurfaceTypeId])
            ? each[SurfaceTypeId]
            : undefined,
        )
      : [undefined];

  if (names.some((name) => name === undefined || name === unknownName)) {
    throw new InvalidValue({
      where: `${where}: on`,
      value: shown(given),
      takes:
        "It takes a list of the surfaces the element lies on, each made by Surface.ground, Surface.make or Surface.own, or Surface.unknown alone, in a list or not.",
    });
  }

  return names.flatMap((name) => name ?? []);
};

/**
 * How an element shows its keyboard's focus, as the statement `focus` holds it: `ring` outside
 * its box, `inside` it, `within` on a container while focus is inside it, `delegated` to a
 * container `Style.on` names, `waived` with a reason. A drawing that states none keeps the
 * browser's own ring.
 */
export const facets = ["ring", "inside", "within", "delegated", "waived"] as const;

export type FacetName = (typeof facets)[number];

/** The statement of how an element shows its focus, as a slot. */
export const focusSlot = (facet: FacetName): Slot => ({
  id: "focus",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "focus",
  field: { branches: [{ lits: [], value: [facet] }], reads: [] },
});

/** The statement of a ring's second color, its halo (WCAG technique C40), as a slot. */
export const haloSlot = (field: Field): Slot => ({
  id: "halo",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "halo",
  field,
});

/** The statement of why a row keeps its own colors under forced colors, as a slot. */
export const keptSlot = (because: string): Slot => ({
  id: "kept",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "kept",
  field: { branches: [{ lits: [], value: [because] }], reads: [] },
});

/**
 * A statement's reason: a string literal with something in it. The type holds a literal, and the
 * run text that is not blank.
 */
export const becauseOf = (where: string, given: { readonly because: string }): string => {
  // A cast may hand anything: the reason is read again as the run sees it.
  const because: string | undefined = Predicate.isObject(given) ? given.because : undefined;

  if (!Predicate.isString(because) || because.trim() === "") {
    throw new InvalidValue({
      where,
      value: shown(given),
      takes: "It takes { because }: a sentence that says why, which the build's report lists.",
    });
  }

  return because;
};

/** A statement an author made, as the build's report lists it. */
export interface Statement {
  /** What says it: `Focus.waived`, `Forced.keep`, `Motion.noFlash`. */
  readonly by: string;
  readonly because: string;
  /** Where it was made, as a stack. */
  readonly stack: string | undefined;
}

const statements = shared("statements/1", () => new WeakMap<Store, Map<string, Statement>>());

/** Holds a statement made in this pass, once for each place and reason. */
export const putStatement = (statement: Statement): void => {
  const all = statements.get(store()) ?? new Map<string, Statement>();

  statements.set(store(), all);
  all.set(`${statement.by}|${statement.because}|${authorFrame(statement.stack) ?? ""}`, statement);
};

/** The statements the style modules of a store made. */
export const statementsOf = (of: Store): ReadonlyArray<Statement> => [
  ...(statements.get(of)?.values() ?? []),
];

// The keyframes `Motion.noFlash` was stated on, by their id, with the reason.
const unflashing = shared("unflashing/1", () => new WeakMap<Store, Map<string, string>>());

/** Holds that keyframes make no flash, as `Motion.noFlash` states it. */
export const putNoFlash = (id: string, because: string): void => {
  const all = unflashing.get(store()) ?? new Map<string, string>();

  unflashing.set(store(), all);
  all.set(id, because);
};

/** Why keyframes make no flash, where a `Motion.noFlash` states it. */
export const noFlashOf = (of: Store, id: string): string | undefined => unflashing.get(of)?.get(id);
