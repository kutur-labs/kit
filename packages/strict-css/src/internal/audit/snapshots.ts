// The audit's artifacts kept on disk, and the snapshots a test holds a page to. Files and paths
// are Effect's services, so the module loads in a browser's page as the rest of the audit does
// and a Node program provides them.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import {
  AuditReportError,
  AuditReportErrorReason,
  Report,
  ReportJson,
  Snapshot,
  SnapshotJson,
  validateReport,
  validateSnapshot,
} from "./snapshot.ts";

// A field this version does not know is refused: an artifact of a later version would otherwise
// be read as less than it says.
export const strict = { onExcessProperty: "error", errors: "all" } as const;

const failed = (reason: AuditReportErrorReason) => new AuditReportError({ reason });

export const undecoded = (path: string) => (error: Schema.SchemaError) =>
  failed(AuditReportErrorReason.cases.Undecoded.make({ path, issue: error.message }));

export const unwritable = (path: string) => (error: { readonly message: string }) =>
  failed(AuditReportErrorReason.cases.Unwritable.make({ path, issue: error.message }));

const decodeKey = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.String));

// JSON.parse keeps only the last value. Read keys before decoding, skipping entire quoted
// strings so braces and escaped quotes inside values cannot change the object stack.
const duplicateKey = (json: string): string | undefined => {
  const objects: Array<Set<string>> = [];

  for (const [token, quoted, colon] of json.matchAll(/[{}]|("(?:[^"\\]|\\.)*")(\s*:)?/g)) {
    if (token === "{") objects.push(new Set());
    else if (token === "}") objects.pop();
    else if (colon !== undefined) {
      const keys = objects.at(-1);
      const key = decodeKey(quoted);

      if (keys === undefined || Option.isNone(key)) continue;

      if (keys.has(key.value)) return key.value;
      keys.add(key.value);
    }
  }

  return undefined;
};

// Text read from a file, less a text that repeats a key.
const unduplicated = (path: string, json: string): Effect.Effect<string, AuditReportError> => {
  const duplicate = duplicateKey(json);

  return duplicate === undefined
    ? Effect.succeed(json)
    : Effect.fail(
        failed(
          AuditReportErrorReason.cases.Undecoded.make({
            path,
            issue: `Duplicate JSON key ${JSON.stringify(duplicate)}.`,
          }),
        ),
      );
};

export const readArtifactText = Effect.fnUntraced(function* (path: string) {
  const fileSystem = yield* FileSystem.FileSystem;

  const json = yield* fileSystem
    .readFileString(path)
    .pipe(
      Effect.mapError((error) =>
        failed(
          Predicate.isTagged(error.reason, "NotFound")
            ? AuditReportErrorReason.cases.Missing.make({ path })
            : AuditReportErrorReason.cases.Unreadable.make({ path, issue: error.message }),
        ),
      ),
    );

  return yield* unduplicated(path, json);
});

// A file of a directory, by the directory's path as it was given. `Path.join` normalizes the
// whole path as text and takes `link/../shots` for `shots`, which past a link is another
// directory: what is written, listed and read of one directory goes by this one path.
export const fileIn = (paths: Path.Path, directory: string, name: string): string =>
  `${directory}${directory.endsWith(paths.sep) ? "" : paths.sep}${name}`;

// A directory by the path the file system names it by, with no link and no `..` in it. Node's
// `realpath` is not asked for the whole path: in some versions, 26.5 among them, it resolves
// the path as text first, and so follows `link/../shots` to `shots`. It is asked a part at a
// time, of paths that hold no `..`, and the parent of a path with no link in it is the parent
// its text names.
export const physical = Effect.fnUntraced(function* (directory: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;
  const { root } = paths.parse(directory);
  const from = yield* fileSystem.realPath(root === "" ? "." : root);

  return yield* Effect.reduce(
    directory.slice(root.length).split(paths.sep === "/" ? "/" : /[\\/]/),
    () => from,
    (real, part) => {
      if (part === "" || part === ".") return Effect.succeed(real);

      return part === ".."
        ? Effect.succeed(paths.dirname(real))
        : fileSystem.realPath(paths.join(real, part));
    },
  );
});

// The text goes to a file of its own directory beside the artifact, which a rename puts in place: a reader finds
// the artifact whole, as the last write left it or as this one does, and a write that fails
// leaves it as it was.
export const writeArtifact = Effect.fnUntraced(function* (path: string, data: string | Uint8Array) {
  const fileSystem = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;
  const directory = paths.dirname(path);
  const name = paths.basename(path);

  return yield* fileSystem.makeDirectory(directory, { recursive: true }).pipe(
    // The directory the system made, by its own path, so the temporary file is beside the
    // artifact and not where the path given reads as text.
    Effect.andThen(physical(directory)),
    Effect.flatMap((home) =>
      // The system names the directory, so two writes at once never share a temporary file.
      Effect.flatMap(
        fileSystem.makeTempDirectoryScoped({ directory: home, prefix: ".audit-" }),
        (own) => {
          const temporary = paths.join(own, name);

          return Effect.andThen(
            Predicate.isString(data)
              ? fileSystem.writeFileString(temporary, `${data}\n`)
              : fileSystem.writeFile(temporary, data),
            fileSystem.rename(temporary, paths.join(home, name)),
          );
        },
      ),
    ),
    Effect.scoped,
    Effect.mapError(unwritable(path)),
  );
});

const decodeSnapshot = Schema.decodeUnknownEffect(SnapshotJson, strict);

const decodeReport = Schema.decodeUnknownEffect(ReportJson, strict);

const decodeEither = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Union([Snapshot, Report])),
  strict,
);

const encodeSnapshot = Schema.encodeEffect(SnapshotJson);

const encodeReport = Schema.encodeEffect(ReportJson);

// A snapshot from the text kept at a path, and the text a snapshot is kept as: one decoder and
// one encoder for every place snapshots are kept, so a file reads the same through each.
const snapshotOf =
  (path: string) =>
  (json: string): Effect.Effect<Snapshot, AuditReportError> =>
    Effect.mapError(decodeSnapshot(json), undecoded(path)).pipe(Effect.flatMap(validateSnapshot));

const textOf = (path: string, snapshot: Snapshot): Effect.Effect<string, AuditReportError> =>
  validateSnapshot(snapshot).pipe(
    Effect.flatMap((valid) => Effect.mapError(encodeSnapshot(valid), unwritable(path))),
  );

/**
 * The snapshot a file keeps. Fails with `Missing` where there is no file, `Undecoded` where its
 * text is no snapshot of this version, a field it does not know among the reasons, and
 * `InvalidInvariant` where what it records cannot have been measured.
 */
export const readSnapshot = (
  path: string,
): Effect.Effect<Snapshot, AuditReportError, FileSystem.FileSystem> =>
  Effect.flatMap(readArtifactText(path), snapshotOf(path));

/**
 * Writes a snapshot as JSON, the same bytes for the same snapshot, in a directory it makes where
 * there is none. The file is replaced whole or left as it was.
 */
export const writeSnapshot = (
  path: string,
  snapshot: Snapshot,
): Effect.Effect<void, AuditReportError, FileSystem.FileSystem | Path.Path> =>
  Effect.flatMap(textOf(path, snapshot), (json) => writeArtifact(path, json));

/** The report a file keeps, read as `readSnapshot` reads a snapshot. */
export const readReport = (
  path: string,
): Effect.Effect<Report, AuditReportError, FileSystem.FileSystem> =>
  readArtifactText(path).pipe(
    Effect.flatMap((json) => Effect.mapError(decodeReport(json), undecoded(path))),
    Effect.flatMap(validateReport),
  );

/** Writes a report as `writeSnapshot` writes a snapshot. */
export const writeReport = (
  path: string,
  report: Report,
): Effect.Effect<void, AuditReportError, FileSystem.FileSystem | Path.Path> =>
  validateReport(report).pipe(
    Effect.flatMap((valid) => Effect.mapError(encodeReport(valid), unwritable(path))),
    Effect.flatMap((json) => writeArtifact(path, json)),
  );

/** The snapshot or the report a file keeps, whichever it is. */
export const readReportable = (
  path: string,
): Effect.Effect<Snapshot | Report, AuditReportError, FileSystem.FileSystem> =>
  readArtifactText(path).pipe(
    Effect.flatMap((json) => Effect.mapError(decodeEither(json), undecoded(path))),
    Effect.flatMap((kept): Effect.Effect<Snapshot | Report, AuditReportError> =>
      kept instanceof Snapshot ? validateSnapshot(kept) : validateReport(kept),
    ),
  );

// FNV-1a over the key's UTF-16 units. Written out, so a file a repository keeps has the same
// name under every version of effect.
const hashOf = (key: string): string => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
};

const words = (key: string): string =>
  key
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .slice(0, 64)
    .replaceAll(/^-+|-+$/g, "");

/**
 * The file a snapshot is kept in, by its key: the key's letters and digits to read it by, and a
 * hash of the whole key to tell apart two keys that read alike. No separator, dot or other
 * character of the key is in it, so no key names a file outside the directory.
 */
export const fileNameOf = (key: string): string =>
  `${words(key) || "snapshot"}-${hashOf(key)}.json`;

/**
 * The snapshots a test holds its pages to. `read` gives the one kept under a key, `write` keeps
 * one under its own, and `update` says whether a run records what it measures in place of
 * holding the page to what is kept.
 */
export class Snapshots extends Context.Service<
  Snapshots,
  {
    readonly update: boolean;
    readonly fileOf?: (key: string) => string;
    readonly read: (key: string) => Effect.Effect<Option.Option<Snapshot>, AuditReportError>;
    readonly write: (snapshot: Snapshot) => Effect.Effect<void, AuditReportError>;
  }
>()("@kutur-kit/strict-css/Audit/Snapshots") {}

/** What each layer of `Snapshots` takes. `update` is false where it is left out. */
export interface SnapshotsOptions {
  readonly update?: boolean | undefined;
}

// Snapshots kept as files, one a key, wherever the files are read and written from. A file under
// one key's name that keeps another's snapshot is refused, and a file that is not there is no
// snapshot kept.
const keptAs = (
  files: {
    readonly fileOf: (key: string) => string;
    readonly read: (path: string) => Effect.Effect<Snapshot, AuditReportError>;
    readonly write: (path: string, snapshot: Snapshot) => Effect.Effect<void, AuditReportError>;
  },
  options: SnapshotsOptions | undefined,
) =>
  Snapshots.of({
    fileOf: files.fileOf,
    update: options?.update === true,
    read: (key) => {
      const path = files.fileOf(key);

      return files.read(path).pipe(
        Effect.flatMap((snapshot) =>
          snapshot.key === key
            ? Effect.succeedSome(snapshot)
            : Effect.fail(
                failed(
                  AuditReportErrorReason.cases.InvalidInvariant.make({
                    issue: `${path} keeps the snapshot ${snapshot.key}, and was read for ${key}.`,
                  }),
                ),
              ),
        ),
        Effect.catchIf(
          (error) => Predicate.isTagged(error.reason, "Missing"),
          () => Effect.succeed(Option.none<Snapshot>()),
        ),
      );
    },
    write: (snapshot) => files.write(files.fileOf(snapshot.key), snapshot),
  });

/** Snapshots kept as files of a directory, one a key, named by `fileNameOf`. */
export const layerSnapshotsFile = (
  directory: string,
  options?: SnapshotsOptions,
): Layer.Layer<Snapshots, never, FileSystem.FileSystem | Path.Path> =>
  Layer.effect(
    Snapshots,
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const paths = yield* Path.Path;

      return keptAs(
        {
          fileOf: (key) => paths.join(directory, fileNameOf(key)),
          read: (path) =>
            Effect.provideService(readSnapshot(path), FileSystem.FileSystem, fileSystem),
          write: (path, snapshot) =>
            writeSnapshot(path, snapshot).pipe(
              Effect.provideService(FileSystem.FileSystem, fileSystem),
              Effect.provideService(Path.Path, paths),
            ),
        },
        options,
      );
    }),
  );

/**
 * What `layerSnapshotsVitest` calls on Vitest's `commands`, from `vitest/browser`: a file of the
 * project read and written as text, by a path relative to the project's root.
 *
 * @since 0.3.0
 * @category snapshots
 */
export interface VitestCommands {
  readonly readFile: (path: string, encoding: "utf8" | "base64") => Promise<string>;
  readonly writeFile: (path: string, content: string, encoding: "utf8" | "base64") => Promise<void>;
}

// A file that is not there. Vitest's client rethrows a command's error with its name, message
// and stack alone, so Node's `ENOENT` arrives as the start of the message; the code is read too,
// on the error or on its cause, for commands that keep it.
const absent = (cause: unknown): boolean => {
  if (Predicate.hasProperty(cause, "code") && cause.code === "ENOENT") return true;

  if (Predicate.hasProperty(cause, "cause") && absent(cause.cause)) return true;

  return cause instanceof Error && cause.message.startsWith("ENOENT:");
};

const issueOf = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

/**
 * Snapshots kept as files of a directory from a test in Vitest browser mode, which has no file
 * system of its own: Vitest's server reads and writes them. `directory` is relative to the
 * project's root, and each file has the name and the bytes `layerSnapshotsFile` gives it, so
 * one directory serves both. A write replaces the file in one call, with no rename.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const layerSnapshotsVitest = (
  commands: VitestCommands,
  directory: string,
  options?: SnapshotsOptions,
): Layer.Layer<Snapshots> =>
  Layer.succeed(Snapshots)(
    keptAs(
      {
        fileOf: (key) =>
          directory === ""
            ? fileNameOf(key)
            : `${directory.replace(/\/+$/, "")}/${fileNameOf(key)}`,
        read: (path) =>
          Effect.tryPromise({
            try: () => commands.readFile(path, "utf8"),
            catch: (cause) =>
              failed(
                absent(cause)
                  ? AuditReportErrorReason.cases.Missing.make({ path })
                  : AuditReportErrorReason.cases.Unreadable.make({ path, issue: issueOf(cause) }),
              ),
          }).pipe(
            Effect.flatMap((json) => unduplicated(path, json)),
            Effect.flatMap(snapshotOf(path)),
          ),
        write: (path, snapshot) =>
          Effect.flatMap(textOf(path, snapshot), (json) =>
            Effect.tryPromise({
              // The line feed `writeArtifact` ends a file with.
              try: () => commands.writeFile(path, `${json}\n`, "utf8"),
              catch: (cause) => unwritable(path)({ message: issueOf(cause) }),
            }),
          ),
      },
      options,
    ),
  );

/**
 * Snapshots held in memory, starting from `kept`: for a test of what holds a page to them. The
 * layer fails to build with `InvalidInvariant` where two of `kept` have one key.
 */
export const layerSnapshotsMemory = (
  kept: Iterable<Snapshot> = [],
  options?: SnapshotsOptions,
): Layer.Layer<Snapshots, AuditReportError> =>
  Layer.effect(
    Snapshots,
    Effect.suspend(() => {
      const held = new Map<string, Snapshot>();

      for (const snapshot of kept) {
        if (held.has(snapshot.key)) {
          return Effect.fail(
            failed(
              AuditReportErrorReason.cases.InvalidInvariant.make({
                issue: `Duplicate audit snapshot ${snapshot.key}.`,
              }),
            ),
          );
        }

        held.set(snapshot.key, snapshot);
      }

      return Effect.succeed(
        Snapshots.of({
          update: options?.update === true,
          read: (key) => Effect.sync(() => Option.fromUndefinedOr(held.get(key))),
          write: (snapshot) =>
            Effect.map(validateSnapshot(snapshot), (valid) => {
              held.set(valid.key, valid);
            }),
        }),
      );
    }),
  );
