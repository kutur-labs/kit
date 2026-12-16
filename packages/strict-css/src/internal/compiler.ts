// The compiler. It runs style modules whole, reads what each exports, and writes two things: the
// modules a bundle holds (their exports as literals) and the stylesheet of the classes those
// literals hold. The Vite plugin, the CLI and the tests run this one program; what differs
// between them is how a module is run, which is the `Evaluator` service.
//
// `Look.make` and `Recipe.make` give the values a compiled module holds, so there is nothing to
// compute here: a recipe's tables, a contract's expression and every refusal of a cascade or a
// tie are made, or thrown, when the style module runs. The compiler places what was thrown in
// its source, leaves out what no element is drawn with, and names the rest.

import type { Listed, OverrideMade, Store } from "./store.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import {
  appOf,
  check,
  drawablesOf,
  oneEach,
  elementRefusals,
  withOverrides,
  type Drawable,
  type Draft,
} from "./contrast.ts";
import { hashed, listed, render, type Naming } from "./emit.ts";
import {
  codes,
  DuplicateGroup,
  DuplicateKey,
  DuplicateSurface,
  ModuleThrew,
  NamesMissing,
  OverridesAlike,
  type Contrasted,
  type Owed,
  type Diagnostic,
  type Refusal,
  type Thrown,
} from "./errors.ts";
import { isOwnPlace, pathOf } from "./frames.ts";
import { contentId } from "./names.ts";
import { owed } from "./owed.ts";
import { packageDirectory } from "./package-directory.ts";
import { adopt, empty, made, swap } from "./registry.ts";
import { rootScheme, type Schemes } from "./schemes.ts";
import {
  asIs,
  classesOf,
  classify,
  declared,
  dynamicsOf,
  held,
  listsOf,
  print,
  sourceMap,
  type Exports,
  type Holder,
  type Position,
  type Printed,
  type Rename,
} from "./serialize.ts";
import * as Short from "./short.ts";
import {
  bySite,
  copiesOf,
  fileOf as fileWritten,
  surfaceLists,
  unthemable,
  writtenIn,
  type Copied,
  type Defined,
} from "./statement.ts";

// What a tool prints above the refusals of the whole app: the compiler alone imports the check.
export { sharedTheme } from "./contrast.ts";

/** Runs a style module, as the host does: Vite's module runner, Node's `import()`, a table. */
export class Evaluator extends Context.Service<
  Evaluator,
  {
    /** The module's exports, after it and every module it imports ran. */
    readonly run: (id: string) => Effect.Effect<Holder, Refusal>;
    /** The module's own text, for source maps. `undefined` where there is none to read. */
    readonly source: (id: string) => Effect.Effect<string | undefined>;
    /** A place of the running code, in its source: the host's map back, or the place itself. */
    readonly placed: (place: Place) => Effect.Effect<Place>;
    /**
     * The compiled style modules of libraries, run as authored, that the modules run so far
     * imported and the host did not compile itself: `strict-css check` compiles every style module
     * of their libraries with the app's, so it joins an app's override to a library's recipe as a
     * build does. A bundler's host compiles every style module it is asked for, and has none.
     */
    readonly imported: () => ReadonlyArray<string>;
  }
>()("@kutur-kit/strict-css/Evaluator") {}

/** A package whose style modules a build compiles with the app's. */
export interface Library {
  readonly name: string;
  /** The package's directory, with a trailing slash. */
  readonly directory: string;
  /**
   * The style modules `strict-css build` compiled, each to the file that holds it as it was
   * authored: the build runs that one. Empty for a library published as it was written.
   */
  readonly sources: ReadonlyMap<string, string>;
}

/** A style module, compiled. */
export interface Module {
  readonly id: string;
  readonly exports: Exports;
  /** The exports a compiled module does not keep, each with what it is. */
  readonly left: ReadonlyArray<readonly [string, string]>;
  readonly source: string | undefined;
  /** The elements its exports can draw, for the check of contrast. */
  readonly drawables: ReadonlyArray<Drawable>;
}

/** What a pass over some style modules made. */
export interface Compiled {
  /** Everything the modules made, also what no export holds. */
  readonly store: Store;
  readonly modules: ReadonlyArray<Module>;
}

const isTagged = (cause: unknown): cause is { readonly _tag: string } =>
  Predicate.hasProperty(cause, "_tag") && Predicate.isString(cause._tag);

/** Whether something thrown is a refusal of this package: by tag, as two copies of it may meet. */
export const isRefusal = (cause: unknown): cause is Refusal =>
  isTagged(cause) && Object.hasOwn(codes, cause._tag) && cause instanceof Error;

/** A place in a source file, counted from one. */
export interface Place {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

/**
 * The first place of a stack that is the author's: no frame of this package, of Node or of a
 * dependency. The place is as the stack gives it, which is the running code's.
 */
export const placeOf = (stack: string | undefined): Place | undefined => {
  for (const line of (stack ?? "").split("\n")) {
    const found = /\(?((?:file:\/\/)?\/[^():]+):(\d+):(\d+)\)?\s*$/.exec(line);
    const file = found?.[1] === undefined ? undefined : pathOf(found[1]);

    // This package's own code, as source and as built (in a workspace a style module may import
    // the one while the command runs from the other), and a dependency's.
    if (file === undefined || isOwnPlace(file) || file.includes("node_modules/")) continue;

    return { file, line: Number(found?.[2]), column: Number(found?.[3]) };
  }

  return undefined;
};

// Where a refusal was thrown, in its source: a host whose running code is not its source says.
const places = new WeakMap<object, Place>();

/**
 * What a module threw, as a refusal: the style module's own, or `ModuleThrew`. `place` is where
 * it was thrown in the source, from a host that maps the running code back; without one the
 * stack's own place is taken.
 */
export const thrown = (module: string, cause: unknown, place?: Place, bare = false): Refusal => {
  const at = place ?? placeOf(cause instanceof Error ? cause.stack : undefined);

  if (isRefusal(cause)) {
    if (at !== undefined) places.set(cause, at);

    return cause;
  }

  return new ModuleThrew({
    module,
    thrown: cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause),
    at: at === undefined ? "" : `${at.file}:${at.line}:${at.column}`,
    bare: bare || undefined,
  });
};

// The file a refusal is about: the importer before the module it imports.
const fileOf = (refusal: Refusal): string | undefined => {
  for (const field of ["importer", "module", "file"] as const) {
    if (Predicate.hasProperty(refusal, field) && Predicate.isString(refusal[field])) {
      return refusal[field];
    }
  }

  return undefined;
};

const isThrown = (refusal: Refusal): refusal is Thrown =>
  [
    "InvalidValue",
    "Unreachable",
    "SelfReference",
    "Clash",
    "Ambiguous",
    "TooManyRows",
    "Exposed",
  ].includes(refusal._tag);

// A refusal of the check of contrast, which holds the place of the call that made what it is of.
const placedIn = (refusal: Refusal): Place | undefined =>
  Predicate.hasProperty(refusal, "file") &&
  Predicate.isString(refusal.file) &&
  Predicate.hasProperty(refusal, "line") &&
  Predicate.isNumber(refusal.line) &&
  Predicate.hasProperty(refusal, "column") &&
  Predicate.isNumber(refusal.column)
    ? { file: refusal.file, line: refusal.line, column: refusal.column }
    : undefined;

/** A refusal as a tool prints it. What a style module threw is placed by its stack. */
export const diagnose = (refusal: Refusal): Diagnostic => {
  const place = isThrown(refusal)
    ? (places.get(refusal) ?? placeOf(refusal.stack))
    : placedIn(refusal);

  return {
    code: codes[refusal._tag],
    tag: refusal._tag,
    message: refusal.message,
    file: place?.file ?? fileOf(refusal),
    line: place?.line,
    column: place?.column,
  };
};

const lockKey: unique symbol = Symbol.for("@kutur-kit/strict-css/lock/1");

interface Locked {
  [lockKey]?: Promise<void>;
}

// SAFETY: the slot is this package's own: it is empty or holds the promise `locked` put there.
const realm = globalThis as typeof globalThis & Locked;

// One pass at a time has the realm's store. The slot is shared by every copy of the package, as
// the store is.
const locked = Effect.promise(async () => {
  const before = realm[lockKey] ?? Promise.resolve();
  let release = (): void => undefined;

  realm[lockKey] = new Promise<void>((resolve) => {
    release = resolve;
  });

  await before;

  return release;
});

/**
 * Runs an effect while `store` is the realm's, so the style modules it runs write there. The
 * store that was the realm's is put back however the effect ends.
 */
export const within = <A, E, R>(
  store: Store,
  use: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  Effect.acquireUseRelease(
    Effect.map(locked, (release) => {
      const frames = Error.stackTraceLimit;

      // A refusal is placed by the frame of the style module that made the value. A recipe's
      // rows are made many calls below it, past the ten frames a stack holds by default.
      Error.stackTraceLimit = 200;

      return { release, frames, before: swap(store) };
    }),
    () => use,
    ({ before, frames, release }) =>
      Effect.sync(() => {
        Error.stackTraceLimit = frames;
        swap(before);
        release();
      }),
  );

/** Runs what may throw a refusal, and fails with it. Anything else thrown is a defect. */
export const refusing = <A>(run: () => A): Effect.Effect<A, Refusal> =>
  Effect.suspend(() => {
    try {
      return Effect.succeed(run());
    } catch (cause) {
      return isRefusal(cause) ? Effect.fail(cause) : Effect.die(cause);
    }
  });

/**
 * Compiles style modules into `store`. Every module is run before any export is read, so an
 * export another module adds to is read whole.
 */
export const compile = (
  ids: ReadonlyArray<string>,
  options: {
    readonly store?: Store;
    /**
     * The files whose surfaces this pass answers for, read once its modules ran: a dev server's
     * store holds every module it compiled, and a pass refuses a copy only where one of the two
     * is in a file the module it compiles was made from. Every file where not given.
     */
    readonly reach?: () => ReadonlySet<string>;
  } = {},
): Effect.Effect<Compiled, Refusal, Evaluator> =>
  Effect.gen(function* () {
    const evaluator = yield* Evaluator;
    const store = options.store ?? empty();

    const modules = yield* within(
      store,
      Effect.gen(function* () {
        const ran = yield* Effect.forEach(ids, (id) =>
          Effect.map(evaluator.run(id), (exported) => ({ id, exported })),
        );

        yield* placeSites(evaluator, store);
        yield* copied(evaluator, store, options.reach?.());

        return yield* Effect.forEach(ran, ({ id, exported }) =>
          Effect.gen(function* () {
            const { exports, left } = yield* refusing(() => classify(store, id, exported));

            return {
              id,
              exports,
              left,
              source: yield* evaluator.source(id),
              // Each module's own: an element two modules export is named once, by the module
              // that made it, where the modules are read together (`oneEach`).
              drawables: drawablesOf(id, exported, new WeakSet<object>()),
            };
          }),
        );
      }),
    );

    return { store, modules };
  });

/**
 * The elements of some modules the audit's manifest names: each once, and the callers' overrides
 * of each key laid over its recipes, as the build reads them (`withOverrides`), so the audit reads
 * an element drawn with a recipe and an override by what the two state together.
 */
export const auditDrawablesIn = (
  store: Store,
  modules: ReadonlyArray<{ readonly drawables: ReadonlyArray<Drawable> }>,
): ReadonlyArray<Drawable> => [
  ...drawablesIn(modules),
  ...withOverrides(store, drawablesIn(modules)).filter((each) => each.overrides !== undefined),
];

/** The elements of some modules, each once (`oneEach`). */
export const drawablesIn = (
  modules: ReadonlyArray<{ readonly drawables: ReadonlyArray<Drawable> }>,
): ReadonlyArray<Drawable> => oneEach(modules.flatMap((module) => module.drawables));

// A path from `root`, where it is under it.
const fromRoot = (file: string, root: string): string =>
  root !== "" && file.startsWith(root) ? file.slice(root.length) : file;

/**
 * Each surface as a sentence names it: its label in the file it was written in, from `root`. One
 * with no label, or one whose label another surface of its file has, is named with its line too,
 * in its source.
 */
export const surfacesShown = <D extends Defined>(
  surfaces: ReadonlyArray<D>,
  root: string,
): Effect.Effect<ReadonlyMap<D, string>, never, Evaluator> =>
  Effect.gen(function* () {
    const evaluator = yield* Evaluator;
    const out = new Map<D, string>();

    for (const surface of surfaces) {
      const file = writtenIn(surface);
      const where = file === undefined ? surface.id : fromRoot(file, root);

      const shared = surfaces.some(
        (other) =>
          other.id !== surface.id && other.label === surface.label && writtenIn(other) === file,
      );

      if (surface.label !== undefined && !shared) {
        out.set(surface, `${surface.label} in ${where}`);
        continue;
      }

      // Its line in the file it is named by, or the place it was written in another file: a
      // test table's module is a function written in the test's file.
      const [, placed, row] =
        /^(.+):(\d+):\d+$/.exec((yield* placedFrame(evaluator, surface.site)) ?? "") ?? [];

      const line =
        placed === undefined
          ? ""
          : pathOf(placed) === file
            ? `:${row}`
            : ` at ${fromRoot(pathOf(placed), root)}:${row}`;

      out.set(
        surface,
        surface.label === undefined ? `at ${where}${line}` : `${surface.label} in ${where}${line}`,
      );
    }

    return out;
  });

/**
 * The directory a pass's sentences name files from: the one that holds every module it compiled
 * and every file a surface it made was written in, so a surface in a module no walk compiled by
 * itself (a shared one an entry imports) is named as the others are.
 */
const rootOf = (compiled: Compiled): string =>
  commonRoot([
    ...compiled.modules.map((module) => module.id),
    ...[...compiled.store.definitions.values()].flat().flatMap((made) => writtenIn(made) ?? []),
  ]);

// Fails with the first surface written as another is (`copiesOf`), then the first token group,
// each placed at the one written later, so a build, a dev server and the CLI name the same pair
// the same way.
const copied = (
  evaluator: Evaluator["Service"],
  store: Store,
  reach: ReadonlySet<string> | undefined,
): Effect.Effect<void, Refusal> =>
  Effect.gen(function* () {
    const reaches = (made: Defined): boolean =>
      reach === undefined ||
      (made.module !== undefined && reach.has(made.module)) ||
      reach.has(fileWritten(made));

    const [surface] = copiesOf(surfaceLists(store), packageDirectory, reaches);
    const [group] = copiesOf(store.groupDefinitions.values(), packageDirectory, reaches);
    const [key] = copiesOf(store.keyDefinitions.values(), packageDirectory, reaches);
    const [alike] = statedApart(store, reaches);

    const refusal: Effect.Effect<void, Refusal> =
      surface !== undefined
        ? Effect.flatMap(pairShown(evaluator, surface, "a surface"), (pair) =>
            Effect.fail(new DuplicateSurface({ ...pair, surface: pair.copy })),
          )
        : group !== undefined
          ? Effect.flatMap(pairShown(evaluator, group, "a token group"), (pair) =>
              Effect.fail(
                new DuplicateGroup({
                  ...pair,
                  group: pair.copy,
                  unthemable: unthemable(group.copy.made) ? group.copy.made : undefined,
                }),
              ),
            )
          : key !== undefined
            ? Effect.flatMap(sitesShown(evaluator, key), (pair) =>
                Effect.fail(new DuplicateKey({ ...pair, key: key.copy.id })),
              )
            : alike !== undefined
              ? Effect.flatMap(sitesShown(evaluator, alike), (pair) =>
                  Effect.fail(new OverridesAlike({ ...pair, key: alike.key, apart: alike.apart })),
                )
              : Effect.void;

    return yield* refusal;
  });

// Of each override's text and key, the first two places it was made at with statements apart,
// by where the later was made: an element of that key drawn with either holds the same classes.
// Two keys are read apart, each over its own recipes (round contracts2: a close button's corner
// and a badge's, of one look and two `on`, were refused, as were an app's override and one inside
// a library it imports). Where one of the two is outside what the pass reaches (a library's), the
// refusal is placed at the other, the one its author can change.
const statedApart = (store: Store, reaches: (made: Defined) => boolean): ReadonlyArray<Alike> =>
  [...store.overrideStatements.values()]
    .flatMap((made) =>
      [...new Set(made.map((each) => each.key))].flatMap((key) => {
        const sorted = made.filter((each) => each.key === key).sort(bySite);

        return sorted.flatMap((copy, index) => {
          const first = sorted
            .slice(0, index)
            .find(
              (each) => each.statements !== copy.statements && (reaches(each) || reaches(copy)),
            );

          if (first === undefined) return [];

          const [one, two] = !isOwn(copy) && isOwn(first) ? [copy, first] : [first, copy];

          return [{ first: one, copy: two, labels: false, key, apart: apartIn(one, two) }];
        });
      }),
    )
    .sort((a, b) => bySite(a.copy, b.copy));

// Whether an override was made in the app's own code, not in a dependency's.
const isOwn = (made: Defined): boolean => !fileWritten(made).includes("/node_modules/");

interface Alike extends Copied<Defined> {
  readonly key: string;
  /** The statements the two give apart, as a sentence names them. */
  readonly apart: ReadonlyArray<string>;
}

// How a sentence names each statement an override can give.
const statementNames: ReadonlyMap<string, string> = new Map([
  ["on", "on"],
  ["contrast", "Contrast"],
  ["focus", "Focus"],
  ["halo", "its halo"],
  ["kept", "Forced.keep"],
  ["surface", "the surface it paints"],
]);

// The statements two overrides give apart, by name, in the order of their ids.
const apartIn = (a: OverrideMade, b: OverrideMade): ReadonlyArray<string> => {
  const read = (made: OverrideMade): ReadonlyMap<string, string> =>
    new Map(
      made.slots.flatMap((slot) =>
        slot.statement === undefined ? [] : [[slot.id, JSON.stringify(slot.field.branches)]],
      ),
    );

  const [one, two] = [read(a), read(b)];

  return [...new Set([...one.keys(), ...two.keys()])]
    .filter((id) => one.get(id) !== two.get(id))
    .sort()
    .map((id) => statementNames.get(id) ?? id);
};

// Where a key or an override was made, in its source. A place in a dependency is mapped too, and
// a compiled library's module is named by its compiled file at the line of the module as
// authored, as the build maps it (round contracts2: check named `chip.css.src.js:11:28`, unmapped,
// where the build named `chip.css.js:21:38`, its running code).
const sitePlaced = (evaluator: Evaluator["Service"], made: Defined) => {
  const found = /^((?:file:\/\/)?\/[^():]+):(\d+):(\d+)$/.exec(made.site ?? "");

  if (found?.[1] === undefined) return Effect.undefined;

  const place = { file: pathOf(found[1]), line: Number(found[2]), column: Number(found[3]) };

  return Effect.map(evaluator.placed(place), (at): Place | undefined => ({
    ...at,
    file: at.file.replace(/\.css\.src\.(m?js)$/, ".css.$1"),
  }));
};

// The places of keys and overrides, each read once the module that made it ran: a dev server
// holds the code a module ran only until a file changes, and a place read later through the code
// it then gives names another line (round contracts2: SC125 named a.css.ts:14 for line 8).
const sitePlaces = new WeakMap<Defined, Place>();

const placeSites = (evaluator: Evaluator["Service"], store: Store): Effect.Effect<void> =>
  Effect.forEach(
    [...store.keyDefinitions.values(), ...store.overrideStatements.values()]
      .flat()
      .filter((made) => !sitePlaces.has(made)),
    (made) =>
      Effect.map(sitePlaced(evaluator, made), (at) => {
        if (at !== undefined) sitePlaces.set(made, at);
      }),
    { discard: true },
  );

// Two places of a pair as `file:line`, from the folder that holds both, and the later's place.
const sitesShown = (evaluator: Evaluator["Service"], { first, copy }: Copied<Defined>) =>
  Effect.gen(function* () {
    const placed = (made: Defined) => {
      const known = sitePlaces.get(made);

      return known === undefined ? sitePlaced(evaluator, made) : Effect.succeed(known);
    };

    const [one, two] = [yield* placed(first), yield* placed(copy)];
    const root = commonRoot([one?.file ?? fileWritten(first), two?.file ?? fileWritten(copy)]);

    const shown = (at: Place | undefined, made: Defined): string =>
      at === undefined
        ? (made.site ?? "an unknown place")
        : `${fromRoot(at.file, root)}:${at.line}`;

    return {
      first: shown(one, first),
      copy: shown(two, copy),
      file: two?.file,
      line: two?.line,
      column: two?.column,
    };
  });

// Two definitions of a copy as its sentence names them, and the place of the later one.
const pairShown = (
  evaluator: Evaluator["Service"],
  { first, copy, labels }: Copied<Defined>,
  unlabelled: string,
) =>
  Effect.gen(function* () {
    const files = [first, copy].flatMap((each) => writtenIn(each) ?? []);
    const root = commonRoot([...files, ...[first, copy].flatMap((each) => each.module ?? [])]);

    const shown = yield* Effect.provideService(
      surfacesShown([first, copy], root),
      Evaluator,
      evaluator,
    );

    const place = placeOf(`at\n    at ${copy.site ?? ""}`);
    const at = place === undefined ? undefined : yield* evaluator.placed(place);

    // One place under two labels: each by the module that gave its label, as the place is one.
    const by = (made: Defined): string =>
      `${made.label ?? unlabelled} in ${fromRoot(made.module ?? fileWritten(made), root)}`;

    return {
      copy: labels ? by(copy) : (shown.get(copy) ?? copy.id),
      first: labels ? by(first) : (shown.get(first) ?? first.id),
      at: labels && at !== undefined ? `${fromRoot(at.file, root)}:${at.line}` : undefined,
      file: at?.file,
      line: at?.line,
      column: at?.column,
    };
  });

/**
 * What the build's checks of the whole app refuse of a pass's modules, taken together as one app
 * that draws `schemes`: contrast, the schemes, and what else a reader is owed of an element
 * (`owed.ts`). Each refusal is placed in its source by the host.
 */
export const appRefused = (
  compiled: Compiled,
  schemes: Schemes,
): Effect.Effect<ReadonlyArray<Contrasted | Owed>, never, Evaluator> =>
  Effect.gen(function* () {
    const evaluator = yield* Evaluator;
    const drawables = withOverrides(compiled.store, drawablesIn(compiled.modules));
    const root = rootOf(compiled);
    const definitions = [...compiled.store.definitions.values()].flat();
    const shown = yield* surfacesShown(definitions, root);

    // A surface written alike in two packages is one id: a sentence names each definition.
    const said = new Map<string, Array<string>>();

    for (const made of definitions) {
      // A ground is named by its group, which is its id.
      if (made.kind === "ground" && said.has(made.id)) continue;

      const name = shown.get(made) ?? made.id;
      const held = said.get(made.id) ?? [];

      if (!held.includes(name)) said.set(made.id, [...held, name]);
    }

    const made = appOf(
      compiled.store,
      drawables,
      schemes,
      new Map([...said].map(([id, names]) => [id, names.join(" or ")])),
    );

    // Where each theme was made, as a sentence names it: in its source, as a refusal's place is.
    const themes = new Map(
      yield* Effect.forEach([...made.themes], ([group, list]) =>
        Effect.map(
          Effect.forEach(list, (theme) =>
            Effect.map(placedFrame(evaluator, theme.at), (at) => ({ ...theme, at })),
          ),
          (placed) => [group, placed] as const,
        ),
      ),
    );

    const app = { ...made, themes };

    return yield* placedAll(evaluator, [
      ...check(app, drawables, root),
      ...owed(app, drawables, root),
    ]);
  });

// Each refusal at its place in the source.
const placedAll = (evaluator: Evaluator["Service"], found: ReadonlyArray<Draft>) =>
  Effect.forEach(found, ({ place, make }) =>
    place.file === undefined || place.line === undefined || place.column === undefined
      ? Effect.succeed(make(place))
      : Effect.map(
          evaluator.placed({ file: place.file, line: place.line, column: place.column }),
          make,
        ),
  );

/**
 * Fails with the first refusal of the build's checks that read an element by itself
 * (`elementRefusals`): what `vite dev` and Vitest with the plugin refuse as a module compiles,
 * where the checks of the whole app, which read every module together, do not run.
 */
export const elementsHeld = (compiled: Compiled): Effect.Effect<void, Refusal, Evaluator> =>
  Effect.gen(function* () {
    const evaluator = yield* Evaluator;
    const drawables = drawablesIn(compiled.modules);
    const [first] = yield* placedAll(evaluator, elementRefusals(drawables, rootOf(compiled)));

    return yield* first === undefined ? Effect.void : Effect.fail(first);
  });

// A frame of a stack, `file:line:column`, in its source.
const placedFrame = (
  evaluator: Evaluator["Service"],
  frame: string | undefined,
): Effect.Effect<string | undefined> => {
  const found = /^(?:file:\/\/)?(.+):(\d+):(\d+)$/.exec(frame ?? "");

  if (found === null) return Effect.succeed(frame);

  return Effect.map(
    evaluator.placed({ file: found[1] ?? "", line: Number(found[2]), column: Number(found[3]) }),
    (place) => `${place.file}:${place.line}:${place.column}`,
  );
};

/** Fails with the first refusal of the build's checks of the whole app. */
export const appHeld = (
  compiled: Compiled,
  schemes: Schemes,
): Effect.Effect<void, Refusal, Evaluator> =>
  Effect.flatMap(appRefused(compiled, schemes), ([first]) =>
    first === undefined ? Effect.void : Effect.fail(first),
  );

// The directory every module is in, with its trailing slash: a sentence names a module under it.
const commonRoot = (ids: ReadonlyArray<string>): string => {
  const [first = ""] = ids;
  let root = first.slice(0, first.lastIndexOf("/") + 1);

  while (root !== "" && !ids.every((id) => id.startsWith(root))) {
    root = root.slice(0, root.slice(0, -1).lastIndexOf("/") + 1);
  }

  return root;
};

// A mark's class has no rule of its own: it is in the selectors of the looks that read it.
const isMark = (className: string): boolean => /^M[a-z]+0$/.test(className);

/**
 * The store of what some exports hold: the atoms of their classes, and the dynamic properties
 * their recipes write. A look that only a recipe or another look was made of has no rule here.
 * A class of a module that ran in an earlier pass and does not run again, as a dependency's
 * does, is read from what the realm made before, and so is every token the classes read.
 */
export const drawn = (store: Store, exports: Exports): Store => {
  const atoms = new Map<string, NonNullable<ReturnType<Store["atoms"]["get"]>>>();

  for (const className of new Set(held(exports))) {
    const atom = store.atoms.get(className) ?? made(className);

    if (atom !== undefined) atoms.set(className, atom);
    else if (!isMark(className)) {
      // A defect of the host, not of the app: every class is made by a style module that ran.
      throw new Error(
        `strict-css: the class ${className} is held by an export and was made by no style module of this process.`,
      );
    }
  }

  const out: Store = {
    ...store,
    atoms,
    variables: new Map(store.variables),
    customs: new Map(store.customs),
    dynamics: new Map(store.dynamics),
    keyframes: new Map(store.keyframes),
    rules: new Map(store.rules),
    listed: new Set(
      dynamicsOf(exports).flatMap((property) => store.dynamics.get(property)?.name ?? []),
    ),
  };

  adopt(out);

  return out;
};

/** How a build names what it compiled. */
export type Named =
  | { readonly names: "hash" }
  | {
      readonly names: "short";
      readonly prefix: string;
      readonly avoid: ReadonlyArray<string>;
      /** The names of the build that wrote the stylesheet, for a build run apart from it. */
      readonly from: Short.Names | undefined;
    };

/** A build's output: the stylesheet, and how to write each module. */
export interface Assembled {
  readonly css: string;
  /** The short names, for the names file. `undefined` with hashed names. */
  readonly names: Short.Names | undefined;
  readonly naming: Naming;
  readonly rename: Rename;
  /** What the stylesheet was written from: the classes the exports hold. */
  readonly store: Store;
}

/**
 * Names what a pass made and writes its stylesheet, whose root draws `schemes`: what the build's
 * checks read is what the page draws.
 */
export const assemble = (
  compiled: Compiled,
  named: Named,
  schemes: Schemes,
): Effect.Effect<Assembled, Refusal> =>
  refusing(() => {
    const exports = compiled.modules.flatMap((module) => module.exports);
    const store = drawn(compiled.store, exports);
    const scheme = rootScheme(schemes);

    if (named.names === "hash") {
      return {
        css: render(store, hashed, scheme),
        names: undefined,
        naming: hashed,
        rename: asIs,
        store,
      };
    }

    const names =
      named.from ??
      Short.assign(
        store,
        exports.flatMap(([, node]) => listsOf(node)),
        named,
      );

    const naming = Short.naming(names, hashed);

    return {
      css: render(store, naming, scheme),
      names,
      naming,
      rename: {
        classes: Short.classes(names),
        contract: Short.contracts(names),
        custom: (property) => Short.custom(names, store, property),
      },
      store,
    };
  });

/** A compiled module's text under a build's names. */
export const printed = (
  module: Module,
  assembled: Pick<Assembled, "rename">,
): Effect.Effect<Printed, Refusal> =>
  refusing(() =>
    print(
      module.exports,
      module.left.map(([name]) => name),
      assembled.rename,
      module.id,
      module.source,
    ),
  );

/** The stylesheet of the classes one module's exports hold, with hashed names: what dev serves a module at a time. */
export const sheetOf = (store: Store, exports: Exports): string => render(drawn(store, exports));

/** The same classes, each with what it declares, and the marks the exports hold. */
export const listedOf = (store: Store, exports: Exports): ReadonlyArray<Listed> => [
  ...listed(drawn(store, exports).atoms.values()),
  ...[...new Set(held(exports))].flatMap((className) =>
    isMark(className) ? [{ className, property: "", pseudo: "", override: false }] : [],
  ),
];

// The first export, of the first module, that holds each class.
const origins = (compiled: Compiled): ReadonlyMap<string, Position> => {
  const out = new Map<string, Position>();

  compiled.modules.forEach((module, index) => {
    for (const [name, node] of module.exports) {
      const position = { ...declared(module.source ?? "", name), source: index };

      for (const className of classesOf(node)) {
        if (className !== "" && !out.has(className)) out.set(className, position);
      }
    }
  });

  return out;
};

/**
 * A source map of a stylesheet: each rule points to the export that first holds its class. The
 * stylesheet is one line, so a rule is found by its selector.
 */
export const sheetMap = (
  file: string,
  css: string,
  compiled: Compiled,
  assembled: Pick<Assembled, "naming" | "store">,
  sourceName: (id: string) => string = (id) => id,
): string => {
  const marks: Array<readonly [number, Position]> = [];

  const positions = new Map<string, Position>();

  for (const [className, position] of origins(compiled)) {
    if (assembled.store.atoms.has(className))
      positions.set(assembled.naming.atom(className), position);
  }

  for (const match of css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) {
    const position = positions.get(match[1] ?? "");

    if (position !== undefined) marks.push([match.index, position]);
  }

  return sourceMap(
    file,
    compiled.modules.map((module) => ({ name: sourceName(module.id), content: module.source })),
    [marks],
  );
};

/**
 * What a stylesheet says that no name says: the initial value of each dynamic property, by the
 * name a look reads it under, as a hash of its content. A class is named by its rules and a token
 * by its group's definition, so a changed look or default is a name the names lack; a dynamic
 * property keeps its name when its initial value changes.
 */
export const defaultsOf = (store: Store): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Array.from(
      store.dynamics,
      ([custom, dynamic]) => [`dynamic ${custom}`, contentId(dynamic.encoding)] as const,
    ),
  );

/**
 * The first dynamic property of a build whose initial value is not the one the stylesheet named
 * by a names file was written with.
 */
export const stale = (
  store: Store,
  written: Readonly<Record<string, string>>,
): Effect.Effect<void, NamesMissing> =>
  Effect.suspend(() => {
    const changed = Object.entries(defaultsOf(store)).find(
      ([id, digest]) => Object.hasOwn(written, id) && written[id] !== digest,
    );

    return changed === undefined
      ? Effect.void
      : Effect.fail(new NamesMissing({ missing: changed[0], stale: true }));
  });

/** A names file's text, and reading one back. */
export const namesFile = (names: Short.Names, href: string, store: Store): string =>
  `${JSON.stringify({ version: 2, href, names, defaults: defaultsOf(store) })}\n`;

const isRecord = (value: unknown): value is Readonly<Record<string, string>> =>
  Predicate.isObject(value) && Object.values(value).every((member) => Predicate.isString(member));

export const readNames = (
  file: string,
  text: string,
): Effect.Effect<
  {
    readonly href: string;
    readonly names: Short.Names;
    readonly defaults: Readonly<Record<string, string>>;
  },
  NamesMissing
> =>
  Effect.suspend(() => {
    const refuse = Effect.fail(
      new NamesMissing({ missing: `The build, whose names file ${file} cannot be read,` }),
    );

    let parsed: unknown;

    try {
      parsed = JSON.parse(text);
    } catch {
      return refuse;
    }

    if (
      !Predicate.hasProperty(parsed, "href") ||
      !Predicate.isString(parsed.href) ||
      !Predicate.hasProperty(parsed, "names") ||
      !Predicate.hasProperty(parsed, "defaults") ||
      !isRecord(parsed.defaults)
    ) {
      return refuse;
    }

    const { defaults } = parsed;

    const { names } = parsed;
    const tables = ["keys", "classes", "variables", "dynamics", "keyframes", "rules"] as const;

    if (!Predicate.isObject(names)) return refuse;

    const read: Record<string, Readonly<Record<string, string>>> = {};

    for (const table of tables) {
      const value: unknown = Predicate.hasProperty(names, table) ? names[table] : undefined;

      if (!isRecord(value)) return refuse;

      read[table] = value;
    }

    return Effect.succeed({
      href: parsed.href,
      defaults,
      names: {
        keys: read["keys"] ?? {},
        classes: read["classes"] ?? {},
        variables: read["variables"] ?? {},
        dynamics: read["dynamics"] ?? {},
        keyframes: read["keyframes"] ?? {},
        rules: read["rules"] ?? {},
      },
    });
  });
