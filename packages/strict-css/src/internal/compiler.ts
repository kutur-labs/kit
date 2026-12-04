// The compiler. It runs style modules whole, reads what each exports, and writes two things: the
// modules a bundle holds (their exports as literals) and the stylesheet. The Vite plugin, the CLI
// and the tests run this one program; what differs between them is how a module is run, which is
// the `Evaluator` service.

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { hashed, render, type Naming } from "./emit.ts";
import {
  codes,
  ModuleThrew,
  NamesMissing,
  type Diagnostic,
  type Refusal,
  type Thrown,
} from "./errors.ts";
import { adopt, empty, swap, type Store } from "./registry.ts";
import {
  asIs,
  classify,
  declared,
  looksOf,
  print,
  sourceMap,
  type Exports,
  type Holder,
  type Position,
  type Printed,
  type Rename,
} from "./serialize.ts";
import * as Short from "./short.ts";
import { Ref } from "./value.ts";

/** Runs a style module, as the host does: Vite's module runner, Node's `import()`, a table. */
export class Evaluator extends Context.Service<
  Evaluator,
  {
    /** The module's exports, after it and every module it imports ran. */
    readonly run: (id: string) => Effect.Effect<Holder, Refusal>;
    /** The module's own text, for source maps. `undefined` where there is none to read. */
    readonly source: (id: string) => Effect.Effect<string | undefined>;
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
}

/** What a pass over some style modules made. */
export interface Compiled {
  readonly store: Store;
  readonly modules: ReadonlyArray<Module>;
}

const isTagged = (cause: unknown): cause is { readonly _tag: string } =>
  Predicate.hasProperty(cause, "_tag") && Predicate.isString(cause._tag);

/** Whether something thrown is a refusal of this package: by tag, as two copies of it may meet. */
export const isRefusal = (cause: unknown): cause is Refusal =>
  isTagged(cause) && Object.hasOwn(codes, cause._tag) && cause instanceof Error;

// The package's own code, as source and as built: in a workspace a style module may import the
// one while the command runs from the other.
const root = new URL("../..", import.meta.url).pathname;

const own = [`${root}src/`, `${root}dist/`, "node:", "node_modules/"];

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
    const file = found?.[1]?.replace(/^file:\/\//, "");

    if (file === undefined || own.some((part) => file.includes(part))) continue;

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
export const thrown = (module: string, cause: unknown, place?: Place): Refusal => {
  const at = place ?? placeOf(cause instanceof Error ? cause.stack : undefined);

  if (isRefusal(cause)) {
    if (at !== undefined) places.set(cause, at);

    return cause;
  }

  return new ModuleThrew({
    module,
    thrown: cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause),
    at: at === undefined ? "" : `${at.file}:${at.line}:${at.column}`,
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
  ["InvalidValue", "Unreachable", "SelfReference", "Clash"].includes(refusal._tag);

/** A refusal as a tool prints it. What a style module threw is placed by its stack. */
export const diagnose = (refusal: Refusal): Diagnostic => {
  const place = isThrown(refusal) ? (places.get(refusal) ?? placeOf(refusal.stack)) : undefined;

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
    Effect.map(locked, (release) => ({ release, before: swap(store) })),
    () => use,
    ({ before, release }) =>
      Effect.sync(() => {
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
  options: { readonly store?: Store } = {},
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

        // A token of a module that ran in an earlier pass and does not run again, as a
        // dependency's does, is read from what the realm made before.
        adopt(store);

        return yield* Effect.forEach(ran, ({ id, exported }) =>
          Effect.gen(function* () {
            const { exports, left } = yield* refusing(() => classify(store, id, exported));

            return { id, exports, left, source: yield* evaluator.source(id) };
          }),
        );
      }),
    );

    return { store, modules };
  });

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
}

// What the classes read is in the store with them. A token made in an earlier pass, by a module
// that did not run again, would be read with no default: a defect of the host, not of the app.
const whole = (store: Store): void => {
  const check = Ref.$match({
    Var: ({ id }) => store.variables.has(id),
    Frames: ({ id }) => store.keyframes.has(id),
    Dynamic: () => true,
    Fact: () => true,
    Mark: () => true,
  });

  for (const atom of store.atoms.values()) {
    for (const piece of [atom.property, ...atom.steps.map((step) => step.value)].flat()) {
      if (!Predicate.isString(piece) && !check(piece)) {
        throw new Error(
          `strict-css: the class ${atom.className} reads ${JSON.stringify(piece)}, which this pass did not make. The module that makes it ran in an earlier pass.`,
        );
      }
    }
  }
};

/** Names what a pass made and writes its stylesheet. */
export const assemble = (compiled: Compiled, named: Named): Effect.Effect<Assembled, Refusal> =>
  refusing(() => {
    whole(compiled.store);

    if (named.names === "hash") {
      return { css: render(compiled.store), names: undefined, naming: hashed, rename: asIs };
    }

    const names =
      named.from ??
      Short.assign(
        compiled.store,
        compiled.modules.flatMap((module) => looksOf(module.exports)),
        named,
      );

    const naming = Short.naming(names, hashed);

    return {
      css: render(compiled.store, naming),
      names,
      naming,
      rename: {
        look: (text) => Short.look(names, text),
        part: (text) => Short.part(names, text),
        dynamic: (text) => Short.dynamic(names, compiled.store, text),
      },
    };
  });

/** A compiled module's text under a build's names. */
export const printed = (
  module: Module,
  assembled: Pick<Assembled, "rename">,
): Effect.Effect<Printed, Refusal> =>
  refusing(() => print(module.exports, assembled.rename, module.id, module.source));

/** The stylesheet of the classes one module's exports hold, with hashed names: what dev serves a module at a time. */
export const sheetOf = (store: Store, exports: Exports): string => {
  const held = new Set(looksOf(exports).flatMap((look) => look.split(" ")));

  return render({
    ...store,
    atoms: new Map([...store.atoms.entries()].filter(([className]) => held.has(className))),
  });
};

// The first export, of the first module, that holds each class.
const origins = (compiled: Compiled): ReadonlyMap<string, Position> => {
  const out = new Map<string, Position>();

  const held = compiled.modules.flatMap((module, index) =>
    module.exports.flatMap(([name, node]) => {
      const position = { ...declared(module.source ?? "", name), source: index };

      return looksOf([[name, node]])
        .flatMap((look) => look.split(" "))
        .map((token) => [token, position] as const);
    }),
  );

  for (const [token, position] of held) if (!out.has(token)) out.set(token, position);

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
  assembled: Pick<Assembled, "naming">,
  sourceName: (id: string) => string = (id) => id,
): string => {
  const marks: Array<readonly [number, Position]> = [];

  for (const [className, position] of origins(compiled)) {
    if (!compiled.store.atoms.has(className)) continue;

    const selector = new RegExp(String.raw`\.${assembled.naming.atom(className)}(?![\w-])`, "g");

    for (const found of css.matchAll(selector)) marks.push([found.index, position]);
  }

  return sourceMap(
    file,
    compiled.modules.map((module) => ({ name: sourceName(module.id), content: module.source })),
    [marks.sort(([a], [b]) => a - b)],
  );
};

/** A names file's text, and reading one back. */
export const namesFile = (names: Short.Names, href: string): string =>
  `${JSON.stringify({ version: 1, href, names })}\n`;

const isRecord = (value: unknown): value is Readonly<Record<string, string>> =>
  Predicate.isObject(value) && Object.values(value).every((member) => Predicate.isString(member));

export const readNames = (
  file: string,
  text: string,
): Effect.Effect<{ readonly href: string; readonly names: Short.Names }, NamesMissing> =>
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
      !Predicate.hasProperty(parsed, "names")
    ) {
      return refuse;
    }

    const { names } = parsed;
    const tables = ["keys", "classes", "facts", "variables", "dynamics", "keyframes"] as const;

    if (!Predicate.isObject(names)) return refuse;

    const read: Record<string, Readonly<Record<string, string>>> = {};

    for (const table of tables) {
      const value: unknown = Predicate.hasProperty(names, table) ? names[table] : undefined;

      if (!isRecord(value)) return refuse;

      read[table] = value;
    }

    return Effect.succeed({
      href: parsed.href,
      names: {
        keys: read["keys"] ?? {},
        classes: read["classes"] ?? {},
        facts: read["facts"] ?? {},
        variables: read["variables"] ?? {},
        dynamics: read["dynamics"] ?? {},
        keyframes: read["keyframes"] ?? {},
      },
    });
  });
