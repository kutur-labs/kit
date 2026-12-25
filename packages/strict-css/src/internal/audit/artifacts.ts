import type { AuditError } from "./error.ts";
import type { Snapshot } from "./snapshot.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { Box, Subject, Viewport } from "./protocol.ts";
import { AuditReportError, AuditReportErrorReason } from "./snapshot.ts";
import {
  fileNameOf,
  readArtifactText,
  strict,
  undecoded,
  unwritable,
  writeArtifact,
} from "./snapshots.ts";

/**
 * What an artifacts layer captures of each run: the viewport (`page`), a crop of each finding
 * (`findings`), or `both`.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const CaptureMode = Schema.Literals(["page", "findings", "both"]);

/**
 * @since 0.3.0
 * @category artifacts
 */
export type CaptureMode = typeof CaptureMode.Type;

/**
 * What was captured of one finding: its place among the snapshot's observations, its subject, its
 * box in the viewport where it has one, and the file of its crop where one was taken.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const FindingArtifact: Schema.Struct<{
  readonly index: Schema.Int;
  readonly subject: typeof Subject;
  readonly box: Schema.NullOr<typeof Box>;
  readonly image: Schema.NullOr<Schema.String>;
}> = Schema.Struct({
  index: Schema.Int,
  subject: Subject,
  box: Schema.NullOr(Box),
  image: Schema.NullOr(Schema.String),
});

/**
 * @since 0.3.0
 * @category artifacts
 */
export type FindingArtifact = typeof FindingArtifact.Type;

/**
 * A recording of the run a snapshot was taken in, by where it was saved: a path or an http or
 * https address.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const MediaAttachment = Schema.Struct({
  video: Schema.optional(Schema.String),
  trace: Schema.optional(Schema.String),
});

/**
 * @since 0.3.0
 * @category artifacts
 */
export type MediaAttachment = typeof MediaAttachment.Type;

/**
 * What was captured of one snapshot, as a file beside its images keeps it: the snapshot's key and
 * name, the viewport, the file of the viewport's screenshot, each finding's capture, and the
 * recordings attached.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const SnapshotArtifacts: Schema.Struct<{
  readonly version: Schema.Literal<1>;
  readonly key: Schema.String;
  readonly name: Schema.String;
  readonly viewport: typeof Viewport;
  readonly pageImage: Schema.NullOr<Schema.String>;
  readonly findings: Schema.$Array<typeof FindingArtifact>;
  readonly video: Schema.NullOr<Schema.String>;
  readonly trace: Schema.NullOr<Schema.String>;
}> = Schema.Struct({
  version: Schema.Literal(1),
  key: Schema.String,
  name: Schema.String,
  viewport: Viewport,
  pageImage: Schema.NullOr(Schema.String),
  findings: Schema.Array(FindingArtifact),
  video: Schema.NullOr(Schema.String),
  trace: Schema.NullOr(Schema.String),
});

/**
 * @since 0.3.0
 * @category artifacts
 */
export type SnapshotArtifacts = typeof SnapshotArtifacts.Type;

/**
 * `SnapshotArtifacts` as the text of its `.meta.json` file.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const SnapshotArtifactsJson: Schema.fromJsonString<typeof SnapshotArtifacts> =
  Schema.fromJsonString(SnapshotArtifacts, { space: 2 });

/**
 * One snapshot's captures with their images read: the PNG of the viewport, and the PNG of each
 * finding's crop by the finding's index.
 *
 * @since 0.3.0
 * @category artifacts
 */
export interface LoadedSnapshotArtifacts {
  readonly meta: SnapshotArtifacts;
  readonly pagePng: Uint8Array | null;
  readonly findingPngs: ReadonlyMap<number, Uint8Array>;
}

/**
 * The captures of some snapshots, each under its snapshot's `key`: what `MemoryArtifacts` holds
 * and `readArtifacts` gives, and what `formatHtml` shows.
 *
 * @since 0.3.0
 * @category artifacts
 */
export type ArtifactBundle = ReadonlyMap<string, LoadedSnapshotArtifacts>;

interface CaptureInput {
  readonly snapshot: Snapshot;
  readonly viewport: typeof Viewport.Type;
  readonly boxes: ReadonlyArray<Box | null>;
  readonly screenshot?: ((rect?: Box) => Effect.Effect<Uint8Array, AuditError>) | undefined;
}

// Where a run's captures go. Internal: the two layers below are its only constructors.
export interface ArtifactsSink {
  readonly capture: CaptureMode;
  readonly save: (
    input: CaptureInput,
  ) => Effect.Effect<SnapshotArtifacts, AuditError | AuditReportError>;
  readonly attach?: (
    snapshot: Snapshot,
    media: MediaAttachment,
  ) => Effect.Effect<void, AuditReportError>;
}

export const Artifacts = Context.Reference<ArtifactsSink | undefined>(
  "@kutur-kit/strict-css/Audit/Artifacts",
  {
    defaultValue: () => undefined,
  },
);

/**
 * What an artifacts layer takes. `capture` is `both` where it is left out.
 *
 * @since 0.3.0
 * @category artifacts
 */
export interface ArtifactsOptions {
  readonly capture?: CaptureMode | undefined;
}

const invalid = (issue: string) =>
  new AuditReportError({ reason: AuditReportErrorReason.cases.InvalidInvariant.make({ issue }) });

const slugOf = (key: string) => fileNameOf(key).slice(0, -".json".length);

const crop = (box: Box, viewport: typeof Viewport.Type): Box | null => {
  const x = Math.max(0, Math.floor(box.x) - 8);
  const y = Math.max(0, Math.floor(box.y) - 8);
  const width = Math.min(viewport.width, Math.ceil(box.x + box.width) + 8) - x;
  const height = Math.min(viewport.height, Math.ceil(box.y + box.height) + 8) - y;

  return box.width > 0 && box.height > 0 && width > 0 && height > 0
    ? { x, y, width, height }
    : null;
};

const captureImages = Effect.fnUntraced(function* (
  mode: CaptureMode,
  { snapshot, viewport, boxes, screenshot }: CaptureInput,
) {
  const { key } = snapshot;
  const slug = slugOf(key);
  const pagePng = mode === "findings" || screenshot === undefined ? null : yield* screenshot();
  const findingPngs = new Map<number, Uint8Array>();
  const findings: Array<FindingArtifact> = [];

  for (const [index, { subject }] of snapshot.observations.entries()) {
    const box = boxes[index] ?? null;
    const rect = box === null || mode === "page" ? null : crop(box, viewport);
    const png = rect === null || screenshot === undefined ? null : yield* screenshot(rect);

    if (png !== null) findingPngs.set(index, png);
    findings.push({
      index,
      subject,
      box,
      image: png === null ? null : `${slug}.finding-${index}.png`,
    });
  }

  const meta: SnapshotArtifacts = {
    version: 1,
    key,
    name: snapshot.name,
    viewport,
    pageImage: pagePng === null ? null : `${slug}.page.png`,
    findings,
    video: null,
    trace: null,
  };

  return { meta, pagePng, findingPngs };
});

const attached = (meta: SnapshotArtifacts, media: MediaAttachment): SnapshotArtifacts => ({
  ...meta,
  video: media.video ?? meta.video,
  trace: media.trace ?? meta.trace,
});

// A repeated run keeps its original name for callers and gets a numbered name in the report.
// Either snapshot can be passed to attachMedia after the recording ends.
const recordedAs = new WeakMap<Snapshot, Snapshot>();

export const saveArtifacts = (
  sink: ArtifactsSink,
  original: Snapshot,
  input: CaptureInput,
): ReturnType<ArtifactsSink["save"]> =>
  Effect.map(sink.save(input), (meta) => {
    if (original !== input.snapshot) recordedAs.set(original, input.snapshot);

    return meta;
  });

/**
 * Records where a video or a trace of a snapshot's run was saved, beside the snapshot's captures.
 * A field left out keeps what was attached before. Does nothing where no artifacts layer is
 * provided, and fails with `AuditReportError` where the layer holds no capture of the snapshot.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const attachMedia = Effect.fn("Audit.attachMedia")(function* (
  snapshot: Snapshot,
  media: MediaAttachment,
) {
  const sink = yield* Artifacts;
  yield* sink?.attach?.(recordedAs.get(snapshot) ?? snapshot, media) ?? Effect.void;
});

/**
 * The captures `layerArtifactsMemory` holds, which a test reads as they are taken.
 *
 * @since 0.3.0
 * @category artifacts
 */
export class MemoryArtifacts extends Context.Service<MemoryArtifacts, ArtifactBundle>()(
  "@kutur-kit/strict-css/Audit/MemoryArtifacts",
) {}

/**
 * Captures held in memory. Each build of the layer holds a bundle of its own, which
 * `yield* Audit.MemoryArtifacts` gives.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const layerArtifactsMemory = ({
  capture = "both",
}: ArtifactsOptions = {}): Layer.Layer<MemoryArtifacts> =>
  Layer.syncContext(() => {
    const held = new Map<string, LoadedSnapshotArtifacts>();

    const sink: ArtifactsSink = {
      capture,
      save: (input) =>
        Effect.map(captureImages(capture, input), (saved) => {
          held.set(saved.meta.key, saved);

          return saved.meta;
        }),
      attach: (snapshot, media) =>
        Effect.suspend(() => {
          const { key } = snapshot;
          const saved = held.get(key);

          if (saved === undefined) return Effect.fail(invalid(`No captured snapshot ${key}.`));
          held.set(key, { ...saved, meta: attached(saved.meta, media) });

          return Effect.void;
        }),
    };

    return Context.make(MemoryArtifacts, held).pipe(Context.add(Artifacts, sink));
  });

const encode = Schema.encodeEffect(SnapshotArtifactsJson);

const decode = Schema.decodeUnknownEffect(SnapshotArtifactsJson, strict);

const readMeta = (path: string) =>
  readArtifactText(path).pipe(
    Effect.flatMap((json) => Effect.mapError(decode(json), undecoded(path))),
  );

const writeMeta = (path: string, meta: SnapshotArtifacts) =>
  encode(meta).pipe(
    Effect.mapError(unwritable(path)),
    Effect.flatMap((json) => writeArtifact(path, json)),
  );

/**
 * Captures kept as files of a directory, made where there is none: for each snapshot a
 * `.meta.json`, a `.page.png` and a `.finding-N.png` for each crop, named as
 * `layerSnapshotsFile` names the snapshot's file.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const layerArtifactsFile = (
  directory: string,
  { capture = "both" }: ArtifactsOptions = {},
): Layer.Layer<never, never, FileSystem.FileSystem | Path.Path> =>
  Layer.effect(
    Artifacts,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const paths = yield* Path.Path;
      const pathOf = (key: string) => paths.join(directory, `${slugOf(key)}.meta.json`);

      const provide = <A, E>(effect: Effect.Effect<A, E, FileSystem.FileSystem | Path.Path>) =>
        effect.pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, paths),
        );

      return Artifacts.of({
        capture,
        save: (input) =>
          Effect.gen(function* () {
            const { meta, pagePng, findingPngs } = yield* captureImages(capture, input);
            yield* meta.pageImage === null || pagePng === null
              ? Effect.void
              : writeArtifact(paths.join(directory, meta.pageImage), pagePng);

            for (const [index, png] of findingPngs) {
              const image = meta.findings[index]?.image;
              yield* image === undefined || image === null
                ? Effect.fail(invalid(`Missing filename for finding ${index}.`))
                : writeArtifact(paths.join(directory, image), png);
            }

            yield* writeMeta(pathOf(meta.key), meta);

            return meta;
          }).pipe(provide),
        attach: (snapshot, media) =>
          Effect.gen(function* () {
            const { key } = snapshot;
            const path = pathOf(key);
            const meta = yield* readMeta(path);
            yield* meta.key !== key
              ? Effect.fail(invalid(`${path} holds a different snapshot.`))
              : writeMeta(path, attached(meta, media));
          }).pipe(provide),
      });
    }),
  );

const unreadable = (path: string) => (error: { readonly message: string }) =>
  new AuditReportError({
    reason: AuditReportErrorReason.cases.Unreadable.make({ path, issue: error.message }),
  });

/**
 * The captures a directory of `layerArtifactsFile` keeps. Only regular files listed directly in
 * the directory can supply images. Fails with `AuditReportError` where the directory or a file
 * of it cannot be read, a `.meta.json` does not decode, or two keep one key.
 *
 * @since 0.3.0
 * @category artifacts
 */
export const readArtifacts: (
  directory: string,
) => Effect.Effect<ArtifactBundle, AuditReportError, FileSystem.FileSystem | Path.Path> = Effect.fn(
  "Audit.readArtifacts",
)(function* (directory: string) {
  const fs = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;

  const entries = yield* fs
    .readDirectoryEntries(directory)
    .pipe(Effect.mapError(unreadable(directory)));

  const files = new Set(entries.filter(({ type }) => type === "File").map(({ name }) => name));

  // A file of the directory that was listed. `paths.join` would normalize the whole path as
  // text and take `link/../shots` for `shots`, which past a link is another directory: the
  // files would be listed in one and read in the other.
  const within = (name: string) =>
    `${directory}${directory.endsWith(paths.sep) ? "" : paths.sep}${name}`;

  const readPng = (name: string | null) => {
    if (name === null) return Effect.succeed(null);

    if (!/^[\w.-]+\.png$/.test(name) || !files.has(name))
      return Effect.fail(
        invalid(`Expected a PNG file in ${directory}, got ${JSON.stringify(name)}.`),
      );
    const path = within(name);

    return fs.readFile(path).pipe(Effect.mapError(unreadable(path)));
  };

  const bundle = new Map<string, LoadedSnapshotArtifacts>();

  for (const name of [...files].filter((file) => file.endsWith(".meta.json")).sort()) {
    const meta = yield* readMeta(within(name));
    yield* bundle.has(meta.key)
      ? Effect.fail(invalid(`Duplicate artifact key ${meta.key}.`))
      : Effect.void;
    const pagePng = yield* readPng(meta.pageImage);
    const findingPngs = new Map<number, Uint8Array>();

    for (const [index, finding] of meta.findings.entries()) {
      yield* finding.index !== index
        ? Effect.fail(invalid(`Expected finding ${index} in ${name}.`))
        : Effect.void;
      const png = yield* readPng(finding.image);

      if (png !== null) findingPngs.set(index, png);
    }

    bundle.set(meta.key, { meta, pagePng, findingPngs });
  }

  return bundle;
});
