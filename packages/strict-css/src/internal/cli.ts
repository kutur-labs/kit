// The command line: the compiler with no bundler.
//
//   strict-css build dist            a library: compile dist/**/*.css.js in place, keep each as
//                                    it was authored beside it (*.css.src.js), and write
//                                    dist/strict.css and dist/strict-css.json
//   strict-css extract src --out f   the stylesheet of some style modules, as a file
//   strict-css check src             run style modules and report what a build would refuse
//   strict-css audit report f        print a snapshot or a report the audit kept as a file, as
//                                    text, Markdown, JSON or an HTML document
//   strict-css audit diff a b        print what changed between two, and fail where a policy
//                                    refuses the change; with both sides' screenshots, also
//                                    which screenshot files differ

import type { Store } from "./store.ts";

import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { type ArtifactBundle, readArtifacts } from "./audit/artifacts.ts";
import {
  ContextAxis,
  type DiffFailureReason,
  type DiffPolicy,
  diffReports,
  diffSnapshots,
  evaluatePageDiff,
  evaluateReportDiff,
  type PageDiff,
  type ReportDiff,
} from "./audit/diff.ts";
import {
  formatMarkdown,
  formatRefusals,
  formatText,
  type Reportable,
  ReportableJson,
} from "./audit/format.ts";
import { formatHtml } from "./audit/html.ts";
import { diffScreenshots, type ScreenshotDiff } from "./audit/screenshots.ts";
import { AuditReportError, AuditReportErrorReason, Report, Snapshot } from "./audit/snapshot.ts";
import { readReportable } from "./audit/snapshots.ts";
import { holdTo } from "./baseline.ts";
import {
  assemble,
  compile,
  appRefused,
  appHeld,
  diagnose,
  isRefusal,
  printed,
  sharedTheme,
  Evaluator,
  type Compiled,
} from "./compiler.ts";
import { ManifestInvalid, PathRefused, printed as line, type Refusal } from "./errors.ts";
import { authorFrame } from "./frames.ts";
import {
  decodeManifest,
  encodeManifest,
  manifestName,
  sheetName,
  sourceOf,
  styleModule,
} from "./manifest.ts";
import { empty } from "./registry.ts";
import { both, type Schemes } from "./schemes.ts";
import { statementsOf } from "./statement.ts";

// "1 style module", "2 style modules".
const modulesText = (count: number): string => `${count} style module${count === 1 ? "" : "s"}`;

// Every style module under some files and directories, sorted, as absolute paths. A directory
// named node_modules and a directory behind a link are not entered: a package's own modules are
// what is asked for, and a link may lead back to where the walk began.
const found = (
  paths: ReadonlyArray<string>,
  matching: RegExp,
): Effect.Effect<ReadonlyArray<string>, PathRefused, FileSystem.FileSystem | Path.Path> =>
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
      (given) =>
        // A path that is not there is the author's to read as a sentence, not as a stack.
        Effect.mapError(
          Effect.flatMap(fs.realPath(path.resolve(given)), (whole) =>
            Effect.map(fs.stat(whole), (info) => [whole, info.type] as const),
          ),
          () => new PathRefused({ path: given, issue: "missing" }),
        ).pipe(
          // The real path, as the run reports a module by: `/tmp` on macOS is `/private/tmp`, and
          // a module's place and its name in a sentence were one in each (round a11y examples).
          Effect.flatMap(([whole, type]) =>
            type === "Directory"
              ? below(whole)
              : Effect.sync(() => {
                  out.add(whole);
                }),
          ),
        ),
      { discard: true },
    );

    // A directory with no style module is a path written wrong more often than an app with no
    // style: "0 style modules, nothing refused" would pass a check that checked nothing.
    return out.size === 0
      ? yield* new PathRefused({ path: paths.join(" "), issue: "empty" })
      : [...out].sort();
  });

// Every style module of the compiled library a module is of, as its manifest lists them, from
// the first folder above the module that holds one; the module alone where none does, or where
// the manifest is not one this package reads (a build refuses that with its sentence).
const libraryModules = (
  file: string,
): Effect.Effect<ReadonlyArray<string>, never, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const listed = (directory: string): Effect.Effect<ReadonlyArray<string>> => {
      const manifest = path.join(directory, manifestName);

      const top =
        path.dirname(directory) === directory || path.basename(directory) === "node_modules";

      const read = fs.readFileString(manifest).pipe(
        Effect.flatMap((text) => decodeManifest(manifest, text)),
        Effect.map((decoded) => decoded.modules.map((module) => path.join(directory, module))),
        Effect.orElseSucceed((): ReadonlyArray<string> => [file]),
      );

      return Effect.flatMap(
        Effect.orElseSucceed(fs.exists(manifest), () => false),
        (found) => (found ? read : top ? Effect.succeed([file]) : listed(path.dirname(directory))),
      );
    };

    return yield* listed(path.dirname(file));
  });

// Compiles every style module of each compiled library the modules run so far imported, into
// `store`, until no library module is left, with what each refused in `refused`.
const librariesCompiled = (
  store: Store,
  done: Set<string>,
  refused: Set<string>,
  modules: Array<Compiled["modules"][number]>,
): Effect.Effect<void, never, Evaluator | FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const evaluator = yield* Evaluator;
    const listed = yield* Effect.forEach(evaluator.imported(), libraryModules);
    const next = [...new Set(listed.flat())].filter((id) => !done.has(id));

    for (const id of next) {
      done.add(id);

      const result = yield* Effect.result(compile([id], { store }));

      if (Result.isFailure(result)) refused.add(line(diagnose(result.failure)));
      else modules.push(...result.success.modules);
    }

    return next.length === 0 ? undefined : yield* librariesCompiled(store, done, refused, modules);
  });

/** Prints a refusal as one line and ends the process with 1. Any other failure is left as it is. */
export const reported = <E, R>(
  run: Effect.Effect<void, E | Refusal | PathRefused, R>,
): Effect.Effect<void, Exclude<E, Refusal | PathRefused>, R> =>
  Effect.catchIf(
    run,
    (error): error is Refusal | PathRefused => isRefusal(error) || error instanceof PathRefused,
    (refused) =>
      Effect.andThen(
        Console.error(
          refused instanceof PathRefused
            ? `strict-css: ${refused.message}`
            : line(diagnose(refused)),
        ),
        failed,
      ),
  );

const failed = Effect.sync(() => {
  process.exitCode = 1;
});

const compiledFrom = (
  paths: ReadonlyArray<string>,
  matching: RegExp,
): Effect.Effect<Compiled, Refusal | PathRefused, Evaluator | FileSystem.FileSystem | Path.Path> =>
  Effect.flatMap(found(paths, matching), (ids) => compile(ids));

const paths = Argument.String("paths").pipe(
  Argument.withDescription("Style modules, or directories that hold them"),
  Argument.variadic({ min: 1 }),
);

// The baseline of the run: see the plugin's option of the same name.
const engines = Flag.ChoiceWithValue("engines", [
  ["1", 1],
  ["2", 2],
  ["3", 3],
]).pipe(
  Flag.withDescription(
    "Refuse a key or a keyword fewer than this many of Chromium, Firefox and WebKit read",
  ),
  Flag.withDefault(0),
);

// The schemes the app draws: see the plugin's option of the same name.
const schemes = Flag.ChoiceWithValue("schemes", [
  ["light", ["light"]],
  ["dark", ["dark"]],
  ["light,dark", both],
] as const satisfies ReadonlyArray<readonly [string, Schemes]>).pipe(
  Flag.withDescription(
    "The schemes the app draws: light, dark, or light,dark (the default). The stylesheet's root states them, and the checks read them alone",
  ),
  Flag.withDefault<Schemes>(both),
);

const build = Command.make(
  "build",
  {
    directory: Argument.String("directory").pipe(
      Argument.withDescription("A library's build output, such as dist"),
    ),
    engines,
    schemes,
  },
  ({ directory, engines: least, schemes: drawn }) =>
    Effect.gen(function* () {
      holdTo(least);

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

      yield* appHeld(compiled, drawn);

      const assembled = yield* assemble(compiled, { names: "hash" }, drawn);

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
        `strict-css: compiled ${modulesText(compiled.modules.length)} in ${directory}; wrote ${sheetName} (${assembled.css.length} bytes) and ${manifestName}`,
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
    engines,
    schemes,
  },
  (given) =>
    Effect.gen(function* () {
      holdTo(given.engines);

      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const compiled = yield* compiledFrom(given.paths, styleModule);

      yield* appHeld(compiled, given.schemes);

      const { css } = yield* assemble(compiled, { names: "hash" }, given.schemes);

      // The directory of the file is made where it is not there: `--out static/app.css` in a
      // project with no `static` was a `PlatformError` and its stack.
      yield* Effect.orDie(fs.makeDirectory(path.dirname(given.out), { recursive: true }));
      yield* Effect.orDie(fs.writeFileString(given.out, css));
      yield* Console.log(
        `strict-css: wrote ${given.out} (${css.length} bytes) from ${modulesText(compiled.modules.length)}`,
      );
    }),
).pipe(Command.withDescription("Write the stylesheet of some style modules, with hashed names"));

const check = Command.make("check", { paths, engines, schemes }, (given) =>
  Effect.gen(function* () {
    holdTo(given.engines);

    const ids = yield* found(given.paths, styleModule);
    const refused = new Set<string>();
    const store = empty();
    const modules: Array<Compiled["modules"][number]> = [];

    // A module at a time, so that each module's refusal is reported and not the first alone. A
    // module that imports a refused one is refused with the same line, which is said once. One
    // store for all of them: one name with two contents in two modules is refused in it.
    for (const id of ids) {
      const result = yield* Effect.result(compile([id], { store }));

      if (Result.isFailure(result)) refused.add(line(diagnose(result.failure)));
      else modules.push(...result.success.modules);
    }

    // Every style module of each compiled library the app's style modules imported, as a build
    // compiles a library's with the app's: an app's override of a library's contract is read over
    // the library's recipes (round contracts1: check read it alone, over the page, where the
    // build joined it). A build reaches a library's modules through the views too, which check
    // does not run, so it reads all of each library's (round contracts2: the recipe was in a
    // module only the view imported, and check took an override the build refused). A module
    // Node ran already is read by its exports, and nothing in it is made again.
    yield* librariesCompiled(store, new Set(ids), refused, modules);

    // Contrast is read of the whole app, once every module of it ran.
    const unread = refused.size === 0 ? yield* appRefused({ store, modules }, given.schemes) : [];

    for (const refusal of unread) refused.add(line(diagnose(refusal)));

    // One color of a theme is refused at every element that reads it: a line first names it.
    const shared = sharedTheme(unread);

    return yield* refused.size > 0
      ? Effect.andThen(
          Effect.forEach(
            [...(shared === undefined ? [] : [`strict-css: ${shared}`]), ...refused],
            (each) => Console.error(each),
            { discard: true },
          ),
          failed,
        )
      : Effect.andThen(
          assemble({ store, modules }, { names: "hash" }, given.schemes),
          Effect.andThen(
            Console.log(`strict-css: ${modulesText(ids.length)}, nothing refused`),
            // The statements an author made in place of a check: the report lists each.
            Effect.forEach(
              statementsOf(store),
              (statement) =>
                Console.log(
                  `strict-css: ${statement.by} at ${authorFrame(statement.stack) ?? "an unknown place"}: ${statement.because}`,
                ),
              { discard: true },
            ),
          ),
        );
  }),
).pipe(Command.withDescription("Run style modules and report what a build would refuse"));

const encodeJson = Schema.encodeSync(ReportableJson);

// The formats that print an artifact and nothing more. The HTML is not among them: it also takes
// screenshots, as one bundle for a report and as two sides for a diff, so each command calls
// `formatHtml` where it knows which of the two it holds.
const printers: Readonly<Record<"text" | "markdown" | "json", (value: Reportable) => string>> = {
  text: formatText,
  markdown: formatMarkdown,
  json: encodeJson,
};

type Format = keyof typeof printers | "html";

const format = Flag.Literals("format", [...Struct.keys(printers), "html"]).pipe(
  Flag.withDescription("How to print it: text (the default), markdown, json or html"),
  Flag.withDefault<Format>("text"),
);

const screenshots = (name: string, of: string, readBy = "which --format html shows") =>
  Flag.String(name).pipe(
    Flag.withDescription(`The directory of the screenshots a run kept of ${of}, ${readBy}`),
    Flag.optional,
  );

// A side of a diff's screenshots, which text and Markdown read with the other side's.
const sideScreenshots = (name: string, of: string, other: string) =>
  screenshots(
    name,
    of,
    `which --format html shows. Given with --${other}, --format text and markdown say which screenshot files differ`,
  );

const flagRefused = (issue: string) =>
  new AuditReportError({ reason: AuditReportErrorReason.cases.InvalidInvariant.make({ issue }) });

// The screenshots of the directory a flag names. Only the HTML shows a report's, so another
// format given one is refused: printed without them, it would look as if the run kept none.
const capturedFrom = (as: Format, flag: string, directory: Option.Option<string>) =>
  Option.match(directory, {
    onNone: () => Effect.undefined,
    onSome: (named) =>
      as === "html"
        ? readArtifacts(named)
        : Effect.fail(
            flagRefused(`--${flag} is read by --format html alone, and --format is ${as}.`),
          ),
  });

interface Sides {
  readonly before: ArtifactBundle | undefined;
  readonly after: ArtifactBundle | undefined;
}

// The screenshots of a diff's two sides. The HTML shows either side's. Text and Markdown say
// which files differ between the two, so they take both directories or neither: one alone would
// print as if nothing had been compared. JSON is the diff alone.
const sidesFrom = (
  as: Format,
  before: Option.Option<string>,
  after: Option.Option<string>,
): Effect.Effect<Sides, AuditReportError, FileSystem.FileSystem | Path.Path> => {
  const flags = [
    ["before-artifacts", before],
    ["after-artifacts", after],
  ] as const;

  const [given] = flags.flatMap(([flag, named]) => (Option.isSome(named) ? [flag] : []));
  const [absent] = flags.flatMap(([flag, named]) => (Option.isNone(named) ? [flag] : []));

  if (given !== undefined && as === "json")
    return Effect.fail(
      flagRefused(`--${given} is read by --format html, text and markdown, and --format is json.`),
    );

  if (given !== undefined && absent !== undefined && as !== "html")
    return Effect.fail(
      flagRefused(
        `--${given} is given without --${absent}, and --format ${as} compares the screenshots of both sides.`,
      ),
    );

  const read = Option.match({ onNone: () => Effect.undefined, onSome: readArtifacts });

  return Effect.all({ before: read(before), after: read(after) });
};

// An artifact that is not there or is no artifact is said in a sentence, as a path is.
const artifactReported = <A, R>(
  run: Effect.Effect<A, AuditReportError, R>,
): Effect.Effect<A | void, never, R> =>
  Effect.catch(run, (error) =>
    Effect.andThen(Console.error(`strict-css: ${error.message}`), failed),
  );

const artifact = (name: string) =>
  Argument.String(name).pipe(
    Argument.withDescription("A snapshot or a report the audit wrote, as JSON"),
  );

const auditReport = Command.make(
  "report",
  { file: artifact("file"), format, artifacts: screenshots("artifacts", "the file's snapshots") },
  (given) =>
    artifactReported(
      Effect.gen(function* () {
        const read = yield* readReportable(given.file);

        const artifacts = yield* capturedFrom(given.format, "artifacts", given.artifacts);

        yield* Console.log(
          given.format === "html" ? formatHtml(read, { artifacts }) : printers[given.format](read),
        );
      }),
    ),
).pipe(Command.withDescription("Print a snapshot or a report of the audit"));

// Every reason a policy lets through by its tag, but `Removed`, which a diff of two files never
// raises: it is refused of a snapshot a test keeps alone.
const allowable = {
  Added: true,
  Worsened: true,
  Differs: true,
  Ambiguous: true,
  Unmeasured: true,
  Unidentified: true,
  HostChanged: true,
  OptionChanged: true,
  CoverageChanged: true,
  StatementsChanged: true,
  PageAdded: true,
  PageRemoved: true,
} satisfies Readonly<Record<Exclude<NonNullable<DiffPolicy["allow"]>[number], "Removed">, true>>;

// Two snapshots or two reports compared, with what the policy refuses; nothing of one of each.
const compared = (
  before: Snapshot | Report,
  after: Snapshot | Report,
  policy: DiffPolicy,
): readonly [PageDiff | ReportDiff, ReadonlyArray<DiffFailureReason>] | undefined => {
  if (before instanceof Snapshot && after instanceof Snapshot) {
    const diff = diffSnapshots(before, after);

    return [diff, evaluatePageDiff(diff, policy)];
  }

  if (before instanceof Report && after instanceof Report) {
    const diff = diffReports(before, after);

    return [diff, evaluateReportDiff(diff, policy)];
  }

  return undefined;
};

const kindOf = (read: Snapshot | Report): string =>
  read instanceof Snapshot ? "a snapshot" : "a report";

// A diff's HTML takes the sides that were given, and one of them at least.
const sidesGiven = ({ before, after }: Sides) => {
  if (after !== undefined) return { before, after };

  return before === undefined ? undefined : { before };
};

// The diff as asked. Text and Markdown given both sides' screenshots print the comparison of
// their files after the diff, which a caller of the library prints with the same expression.
const diffPrinted = (diff: PageDiff | ReportDiff, as: Format, sides: Sides): string => {
  if (as === "html") return formatHtml(diff, { artifacts: sidesGiven(sides) });

  if (as === "json") return printers.json(diff);

  const { before, after } = sides;

  const printed: ReadonlyArray<PageDiff | ReportDiff | ScreenshotDiff> =
    before === undefined || after === undefined
      ? [diff]
      : [diff, diffScreenshots(diff, { before, after })];

  return printed.map(as === "text" ? formatText : formatMarkdown).join("\n\n");
};

// The diff on the output, and what refuses it on the error output. A screenshot file that
// differs refuses nothing.
const shown = (
  [diff, reasons]: NonNullable<ReturnType<typeof compared>>,
  as: Format,
  sides: Sides,
): Effect.Effect<void> =>
  Effect.andThen(
    Console.log(diffPrinted(diff, as, sides)),
    reasons.length === 0
      ? Effect.void
      : Effect.andThen(Console.error(formatRefusals(diff, reasons)), failed),
  );

const auditDiff = Command.make(
  "diff",
  {
    before: artifact("before"),
    after: artifact("after"),
    format,
    beforeArtifacts: sideScreenshots(
      "before-artifacts",
      "the first file's snapshots",
      "after-artifacts",
    ),
    afterArtifacts: sideScreenshots(
      "after-artifacts",
      "the second file's snapshots",
      "before-artifacts",
    ),
    allow: Flag.Literals("allow", Struct.keys(allowable)).pipe(
      Flag.withDescription("A reason to let through, by its tag, such as Added; may repeat"),
      Flag.atLeast(0),
    ),
    allowContext: Flag.Literals("allow-context", ContextAxis.literals).pipe(
      Flag.withDescription(
        "An axis of the context that may differ, such as scheme or width; may repeat",
      ),
      Flag.atLeast(0),
    ),
    allowUncheckedStatements: Flag.Boolean("allow-unchecked-statements").pipe(
      Flag.withDescription(
        "Let two sides stand that both left the build's statements unread for one reason",
      ),
      Flag.withDefault(false),
    ),
  },
  (given) =>
    artifactReported(
      Effect.gen(function* () {
        const before = yield* readReportable(given.before);
        const after = yield* readReportable(given.after);

        const sides = yield* sidesFrom(given.format, given.beforeArtifacts, given.afterArtifacts);

        const found = compared(before, after, {
          allow: given.allow,
          allowContextChanges: given.allowContext,
          allowUncheckedStatements: given.allowUncheckedStatements,
        });

        return yield* found === undefined
          ? Effect.andThen(
              Console.error(
                `strict-css: ${given.before} is ${kindOf(before)} and ${given.after} is ${kindOf(after)}. A diff is of two snapshots or of two reports.`,
              ),
              failed,
            )
          : shown(found, given.format, sides);
      }),
    ),
).pipe(
  Command.withDescription(
    "Print what changed between two snapshots or two reports, and fail where the change is refused",
  ),
);

const audit = Command.make("audit").pipe(
  Command.withDescription("Print the snapshots, reports and diffs the audit keeps as files"),
  Command.withSubcommands([auditReport, auditDiff]),
);

/** The `strict-css` command. */
export const command = Command.make("strict-css").pipe(
  Command.withDescription(
    "Compile @kutur-kit/strict-css style modules with no bundler, and read what its audit kept",
  ),
  Command.withSubcommands([build, extract, check, audit]),
);
