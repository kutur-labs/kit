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
import { authorFrame, pathOf } from "./frames.ts";
import { shownToken } from "./group-id.ts";
import { hasRun } from "./makers.ts";
import { contentId } from "./names.ts";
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

/** The key a surface holds its id under: a ground's group, or the hash of its definition. */
export const SurfaceTypeId = "~strict-css/Surface";

/**
 * The key `Surface.ground` marks the defaults it gives `Token.vars` by, so the group's definition
 * names `Surface.ground` as what made it. A symbol: `Token.vars` reads a default by each string
 * key, and no program outside the package holds this one.
 */
export const groundMade: unique symbol = Symbol("strict-css/ground");

/** `Surface.unknown`: a surface of any opaque color. */
export const unknownName = "~unknown";

/**
 * What the statement `surface` holds of a surface that has no id: what `Surface.page`,
 * `Surface.decor`, `Surface.clear` and `Surface.textFill` make. No element lies on one by name.
 */
export const unnamed = {
  page: "~page",
  decor: "~decor",
  clear: "~clear",
  text: "~text",
} as const;

/**
 * A definition the build gives an id from what it says and tells apart from a copy by where it was
 * written: a surface, or a token group.
 */
export interface Defined {
  readonly id: string;
  /** The label a sentence names it by, or none. */
  readonly label: string | undefined;
  /** Where it was made, as a stack. */
  readonly stack: string | undefined;
  /** Where it was written: its author's frame of `stack` (`siteOf`). */
  readonly site: string | undefined;
  /**
   * The module whose body made it, where the host says (the plugin's runner); else the file it
   * was written in is read from `stack`. A sentence names it by its label there.
   */
  readonly module: string | undefined;
}

/** A token group as the duplicate rule reads it: what made it, besides its id and place. */
export interface GroupMade extends Defined {
  /** `Token.vars`, `Token.local`, `Token.consts`, `Token.registered` or `Surface.ground`. */
  readonly made: string;
}

/**
 * Whether no theme sets a group of what made it: a group made by `Token.consts`, and a ground. Two
 * such groups written alike draw alike wherever they are read, whatever their labels.
 */
export const unthemable = (made: string): boolean =>
  made === "Token.consts" || made === "Surface.ground";

/** A surface as the build reads it. */
export interface Made extends Defined {
  /**
   * What `on` and every check key it by: a ground's group, or `@` and the hash of the definition
   * as written (`surfaceId`), so two surfaces are one id only when they are written alike.
   */
  readonly id: string;
  /** The label a sentence names it by: a ground's group, the `label` given, or none. */
  readonly label: string | undefined;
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
}

/**
 * Where a surface was written: its author's frame, less a query of the file a dev server adds
 * when it imports a module again (`?t=`), so a module run again is at the same place.
 */
export const siteOf = (stack: string | undefined): string | undefined =>
  authorFrame(stack)?.replace(/\?[^:]*(?=:\d+:\d+$)/, "");

// A field as written. The constructors hold a field's branches, and each branch's literals, in one
// order whatever the order they were given in (`fieldOf` in branches.ts): test/compiler/
// contrast.test.ts "refuses a copy whose conditions are written in another order" holds it.
const canonical = (field: Field | undefined): ReadonlyArray<string> =>
  (field?.branches ?? []).map((branch) => JSON.stringify([branch.lits, branch.value]));

/**
 * Whether two fields are written alike, as a surface's id compares them. A surface written alike
 * in two packages is one id and is held once, by its first definition, while a look drawn with the
 * other holds the other's fields: an element is read as a surface's by what its fields say, not by
 * which object they are (round ids2: an app's region written as effect-ui's was refused SC115).
 */
export const sameField = (a: Field | undefined, b: Field | undefined): boolean =>
  a === b ||
  (a !== undefined && b !== undefined && canonical(a).join("\n") === canonical(b).join("\n"));

/**
 * A surface's id: `@` and a hash of its definition as written. Token references are compared by
 * the token, literals and calculations by their text: two tokens of one value today may part
 * under a theme. The label is not in it.
 */
export const surfaceId = (
  made: Pick<Made, "kind" | "group" | "fill" | "ink" | "placeholder" | "scheme" | "themes">,
  contrast: Field | undefined,
): string =>
  `@${contentId(
    JSON.stringify([
      made.kind,
      made.group,
      canonical(made.fill),
      canonical(made.ink),
      canonical(made.placeholder),
      made.scheme ?? null,
      [...made.themes].map(([id, field]) => JSON.stringify([id, canonical(field)])).sort(),
      canonical(contrast),
    ]),
  )}`;

/** The surfaces the style modules of a store made, by id: the first of each by its place. */
export const surfacesOf = (of: Store): ReadonlyMap<string, Made> => of.surfaces;

/** Every definition of the surfaces of a store, by id, each id's by place. */
export const definitionsOf = (of: Store): ReadonlyArray<Made> =>
  [...of.definitions.values()].flat();

// A place `file:line:column` as its three parts, the numbers as numbers.
const partsOf = (site: string | undefined): readonly [string, number, number] => {
  const found = /^(.*):(\d+):(\d+)$/.exec(site ?? "");

  return found === null ? [site ?? "", 0, 0] : [found[1] ?? "", Number(found[2]), Number(found[3])];
};

/**
 * Orders surfaces by where they were written: file, then line, then column, then label and
 * module. Whichever host runs the modules, in whatever order, the same one comes first.
 */
export const bySite = (a: Defined, b: Defined): number => {
  const [fileA, lineA, columnA] = partsOf(a.site);
  const [fileB, lineB, columnB] = partsOf(b.site);

  if (fileA !== fileB) return fileA < fileB ? -1 : 1;

  if (lineA !== lineB || columnA !== columnB) return lineA - lineB || columnA - columnB;

  // One place under two labels, as a helper makes: by the label, then the module.
  const [labelA, labelB] = [a.label ?? "", b.label ?? ""];
  const [moduleA, moduleB] = [a.module ?? "", b.module ?? ""];

  return labelA === labelB
    ? moduleA === moduleB
      ? 0
      : moduleA < moduleB
        ? -1
        : 1
    : labelA < labelB
      ? -1
      : 1;
};

/** The file of the place a surface was written at. */
export const fileOf = (made: Defined): string => pathOf((made.site ?? "").replace(/:\d+:\d+$/, ""));

/**
 * The file a surface was written in, as a sentence names it: the file of its place where that is
 * a module a host ran (a helper's module, or the style module itself), else the module whose body
 * made it (the test table's host runs functions written in a test file), else the place's file.
 */
export const writtenIn = (made: Defined): string | undefined => {
  const file = made.site === undefined ? undefined : fileOf(made);

  return file !== undefined && hasRun(file) ? file : (made.module ?? file);
};

// Holds a definition beside every other of its id. The same id from the same place, under the
// same label and by the same module, is the one made again, as a dev server runs a module again,
// and takes its place. Any other is kept beside it for the compile to refuse as a copy, and leaves
// with the module that made it (`withdraw`), so a dev server that compiles a module twice refuses
// it twice. Returns the first by place, which the build holds.
const define = <D extends Defined>(
  map: Map<string, ReadonlyArray<D>>,
  made: D,
  key: string = made.id,
): D => {
  const others = (map.get(key) ?? []).filter(
    (each) => each.site !== made.site || each.label !== made.label || each.module !== made.module,
  );

  const definitions = [...others, made].sort(bySite);

  map.set(key, definitions);

  return definitions[0] ?? made;
};

/**
 * Holds a surface made in this pass, under its id, beside every other definition of the id
 * (`DuplicateSurface`).
 */
export const putSurface = (given: Omit<Made, "site">): void => {
  const all = store();

  all.surfaces.set(given.id, define(all.definitions, { ...given, site: siteOf(given.stack) }));
};

/**
 * Holds a token group made in this pass beside every other definition of its id
 * (`DuplicateGroup`). A group no theme sets is held under the hash of its definition, which its id
 * holds after its label, so two labels of one definition are read as a copy. A group a theme sets
 * is held under its id: two labels of one definition are two groups a theme sets apart (round
 * tokens1: `buttonColors` and `linkColors` of one default, themed apart, were refused).
 */
export const putGroupDefinition = (given: Omit<GroupMade, "site">): void => {
  define(
    store().groupDefinitions,
    { ...given, site: siteOf(given.stack) },
    unthemable(given.made) ? given.id.slice(given.id.indexOf("~") + 1) : given.id,
  );
};

/**
 * Holds a contract's key where `Part.make` was given it, beside every other place it was given
 * at (`DuplicateKey`). The same place run again, as a dev server runs a module again, is the one
 * made again.
 */
export const putKeyDefinition = (given: Omit<Defined, "site">): void => {
  define(store().keyDefinitions, { ...given, site: siteOf(given.stack) });
};

/** The first definition of a token group's id by place, or none. */
const groupMade = (id: string): GroupMade | undefined =>
  groupDefinitionsOf(store())
    .filter((each) => each.id === id)
    .sort(bySite)[0];

/**
 * Two token groups as one sentence names them: each by its label and, where the two share their
 * label, the file it was written in, from the first folder at which the two files part, with its
 * line where the file is one (round tokens1: a refusal named "palette" for a contract that lists
 * a palette, another one).
 */
export const groupsApart = (a: string, b: string): readonly [string, string] => {
  const [labelA, labelB] = [shownToken(a), shownToken(b)];
  const [madeA, madeB] = [groupMade(a), groupMade(b)];

  const [fileA, fileB] = [madeA, madeB].map((made) =>
    made === undefined ? undefined : writtenIn(made),
  );

  if (labelA !== labelB || fileA === undefined || fileB === undefined) return [labelA, labelB];

  const [partsA, partsB] = [fileA.split("/"), fileB.split("/")];
  let parted = 0;

  while (
    parted < partsA.length - 1 &&
    parted < partsB.length - 1 &&
    partsA[parted] === partsB[parted]
  ) {
    parted += 1;
  }

  // One file: each by its line.
  const line = (made: GroupMade | undefined): string =>
    fileA === fileB ? `:${partsOf(made?.site)[1]}` : "";

  return [
    `${labelA} made in ${partsA.slice(parted).join("/")}${line(madeA)}`,
    `${labelB} made in ${partsB.slice(parted).join("/")}${line(madeB)}`,
  ];
};

/**
 * A token group a contract does not list, and the one of its label the contract lists (by the
 * letters of each group it lists), as a sentence names the two: or `undefined` where the contract
 * lists no other group of the label.
 */
export const listedAlike = (
  listed: ReadonlyArray<string>,
  id: string,
): readonly [string, string] | undefined => {
  const alike = listed
    .map((letters) => store().groups.get(letters))
    .find((other) => other !== undefined && other !== id && shownToken(other) === shownToken(id));

  return alike === undefined ? undefined : groupsApart(id, alike);
};

/** Every definition of the token groups of a store, by id, each id's by place. */
export const groupDefinitionsOf = (of: Store): ReadonlyArray<GroupMade> =>
  [...of.groupDefinitions.values()].flat();

/**
 * A definition written as another is: at another place of one package, or at one under two
 * labels.
 */
export interface Copied<D extends Defined = Made> {
  readonly first: D;
  readonly copy: D;
  /** Whether the two were made at one place, under two labels: a helper's, or a loop's. */
  readonly labels: boolean;
}

/**
 * The copies among definitions, each list one id's, by where the copy was written: the same
 * definition at two places of one package (`packageOf` a file: a library's own copies are its own,
 * and an app cannot import what a library does not export), or at one place under two labels.
 * Only pairs one of which `reaches` are given: a dev server's pass asks of the modules it compiled.
 */
export const copiesOf = <D extends Defined>(
  lists: Iterable<ReadonlyArray<D>>,
  packageOf: (file: string) => string | undefined,
  reaches: (made: D) => boolean,
): ReadonlyArray<Copied<D>> => {
  // Of two definitions of one id, the later by place: a copy, or none.
  const copied = (first: D, copy: D): ReadonlyArray<Copied<D>> => {
    if (!reaches(first) && !reaches(copy)) return [];

    if (first.site === copy.site) {
      return first.label === copy.label ? [] : [{ first, copy, labels: true }];
    }

    return packageOf(fileOf(first)) === packageOf(fileOf(copy))
      ? [{ first, copy, labels: false }]
      : [];
  };

  return [...lists]
    .flatMap((definitions) =>
      definitions.flatMap((copy, index) =>
        definitions.slice(0, index).flatMap((first) => copied(first, copy)),
      ),
    )
    .sort((a, b) => bySite(a.copy, b.copy) || bySite(a.first, b.first));
};

/**
 * The definitions of the surfaces of a store that the duplicate rule of surfaces reads, by id. A
 * ground is a token group, whose copies the rule of groups refuses.
 */
export const surfaceLists = (of: Store): ReadonlyArray<ReadonlyArray<Made>> =>
  [...of.definitions.values()].filter((definitions) =>
    definitions.every((made) => made.kind !== "ground"),
  );

/** The ids of the surfaces `on` holds, or `InvalidValue` for what is none. */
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
