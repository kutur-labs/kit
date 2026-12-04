// The command line: the compiler with no bundler.
//
//   strict-css build dist            a library: compile dist/**/*.css.js in place, keep each as
//                                    it was authored beside it (*.css.src.js), and write
//                                    dist/strict.css and dist/strict-css.json
//   strict-css extract src --out f   the stylesheet of some style modules, as a file
//   strict-css check src             run style modules and report what a build would refuse

import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import {
  assemble,
  compile,
  diagnose,
  isRefusal,
  printed,
  type Compiled,
  type Evaluator,
} from "./compiler.ts";
import { ManifestInvalid, printed as line, type Refusal } from "./errors.ts";
import { encodeManifest, manifestName, sheetName, sourceOf } from "./manifest.ts";

/** A style module by its file name. */
export const styleModule = /\.css\.[cm]?[jt]s$/;

// Every style module under some files and directories, sorted, as absolute paths. A directory
// named node_modules and a directory behind a link are not entered: a package's own modules are
// what is asked for, and a link may lead back to where the walk began.
const found = (
  paths: ReadonlyArray<string>,
  matching: RegExp,
): Effect.Effect<ReadonlyArray<string>, never, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const out = new Set<string>();

    const isLink = (file: string) => Effect.isSuccess(fs.readLink(file));

    const entry = (directory: string, name: string): Effect.Effect<void> => {
      const whole = path.join(directory, name);

      return Effect.flatMap(Effect.orDie(fs.stat(whole)), (info) => {
        if (info.type !== "Directory") {
          return Effect.sync(() => {
            if (matching.test(name)) out.add(whole);
          });
        }

        return name === "node_modules"
          ? Effect.void
          : Effect.flatMap(isLink(whole), (linked) => (linked ? Effect.void : below(whole)));
      });
    };

    const below = (directory: string): Effect.Effect<void> =>
      Effect.flatMap(Effect.orDie(fs.readDirectory(directory)), (names) =>
        Effect.forEach(names, (name) => entry(directory, name), { discard: true }),
      );

    yield* Effect.forEach(
      paths,
      (given) => {
        const whole = path.resolve(given);

        return Effect.flatMap(Effect.orDie(fs.stat(whole)), (info) =>
          info.type === "Directory"
            ? below(whole)
            : Effect.sync(() => {
                out.add(whole);
              }),
        );
      },
      { discard: true },
    );

    return [...out].sort();
  });

/** Prints a refusal as one line and ends the process with 1. Any other failure is left as it is. */
export const reported = <E, R>(
  run: Effect.Effect<void, E | Refusal, R>,
): Effect.Effect<void, Exclude<E, Refusal>, R> =>
  Effect.catchIf(run, isRefusal, (refusal) =>
    Effect.andThen(
      Console.error(line(diagnose(refusal))),
      Effect.sync(() => {
        process.exitCode = 1;
      }),
    ),
  );

const compiledFrom = (
  paths: ReadonlyArray<string>,
  matching: RegExp,
): Effect.Effect<Compiled, Refusal, Evaluator | FileSystem.FileSystem | Path.Path> =>
  Effect.flatMap(found(paths, matching), (ids) => compile(ids));

const paths = Argument.variadic(
  Argument.String("paths").pipe(
    Argument.withDescription("Style modules, or directories that hold them"),
  ),
);

const build = Command.make(
  "build",
  {
    directory: Argument.String("directory").pipe(
      Argument.withDescription("A library's build output, such as dist"),
    ),
  },
  ({ directory }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = path.resolve(directory);
      const manifest = path.join(root, manifestName);

      // A compiled module holds text alone: run again, its looks could not be told from data.
      const compiledAlready = yield* Effect.orDie(fs.exists(manifest));

      yield* compiledAlready
        ? Effect.fail(
            new ManifestInvalid({
              file: manifest,
              issue:
                "the directory is compiled already, and a compiled module cannot be compiled again",
            }),
          )
        : Effect.void;

      const compiled = yield* compiledFrom([root], /\.css\.m?js$/);
      const assembled = yield* assemble(compiled, { names: "hash" });

      for (const module of compiled.modules) {
        const { code } = yield* printed(module, assembled);

        // The module as it was authored stays beside the compiled one: an app's plugin runs it.
        yield* Effect.orDie(fs.copyFile(module.id, sourceOf(module.id)));
        yield* Effect.orDie(fs.writeFileString(module.id, code));
        // The map beside it described the module before it was compiled.
        yield* Effect.orDie(fs.remove(`${module.id}.map`, { force: true }));
      }

      yield* Effect.orDie(fs.writeFileString(path.join(root, sheetName), assembled.css));

      yield* Effect.orDie(
        fs.writeFileString(
          manifest,
          encodeManifest(
            compiled.modules.map((module) =>
              path.relative(root, module.id).split(path.sep).join("/"),
            ),
          ),
        ),
      );

      yield* Console.log(
        `strict-css: compiled ${compiled.modules.length} style modules in ${directory}; wrote ${sheetName} (${assembled.css.length} bytes) and ${manifestName}`,
      );
    }),
).pipe(
  Command.withDescription(
    "Compile a library's style modules in place and write its stylesheet and manifest",
  ),
);

const extract = Command.make(
  "extract",
  {
    paths,
    out: Flag.String("out").pipe(Flag.withDescription("The stylesheet's file")),
  },
  (given) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const compiled = yield* compiledFrom(given.paths, styleModule);
      const { css } = yield* assemble(compiled, { names: "hash" });

      yield* Effect.orDie(fs.writeFileString(given.out, css));
      yield* Console.log(
        `strict-css: wrote ${given.out} (${css.length} bytes) from ${compiled.modules.length} style modules`,
      );
    }),
).pipe(Command.withDescription("Write the stylesheet of some style modules, with hashed names"));

const check = Command.make("check", { paths }, (given) =>
  Effect.gen(function* () {
    const compiled = yield* compiledFrom(given.paths, styleModule);

    yield* assemble(compiled, { names: "hash" });
    yield* Console.log(`strict-css: ${compiled.modules.length} style modules, nothing refused`);
  }),
).pipe(Command.withDescription("Run style modules and report what a build would refuse"));

/** The `strict-css` command. */
export const command = Command.make("strict-css").pipe(
  Command.withDescription("Compile @kutur-kit/strict-css style modules with no bundler"),
  Command.withSubcommands([build, extract, check]),
);
