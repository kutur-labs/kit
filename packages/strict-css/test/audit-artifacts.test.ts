import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { Effect, FileSystem, Layer, Path, Schema } from "effect";

import * as Audit from "../src/Audit.ts";
import {
  coverageOf,
  Response,
  ResponseJson,
  statementCoverageOf,
} from "../src/internal/audit/protocol.ts";
import { fileNameOf } from "../src/internal/audit/snapshots.ts";

const viewport = { width: 100, height: 80 };

const page = {
  where: "/terms",
  scheme: "light",
  reducedMotion: false,
  forcedColors: false,
  pointer: "fine",
  width: 100,
  height: 80,
} as const;

const box = { x: 2, y: 58, width: 24, height: 18 };

const crop = { x: 0, y: 50, width: 34, height: 30 };

const full = Uint8Array.of(1, 2, 3);

const detail = Uint8Array.of(4, 5);

const statements = Audit.StatementsRead.cases.Unread.make({ because: "no build" });

const observations = ["terms", "gone"].map((id) => ({
  subject: Audit.Subject.cases.Id.make({ id }),
  finding: new Audit.Focus({
    at: id,
    message: "No ring",
    pseudo: null,
    wcag: [],
    reason: Audit.FocusReason.cases.Unchanged.make({}),
  }),
}));

const encodeResponse = Schema.encodeSync(ResponseJson);

const hosted = (calls: Array<Audit.Box | undefined>) =>
  Layer.merge(
    Layer.succeed(Audit.Statements)({ read: Effect.succeed(statements) }),
    Layer.succeed(Audit.Host)({
      name: "test",
      run: () =>
        Effect.sync(() =>
          encodeResponse(
            Response.cases.Measured.make({
              page,
              viewport,
              observations,
              boxes: [box, null],
              coverage: coverageOf({}, page, statementCoverageOf(statements)),
            }),
          ),
        ),
      screenshot: (rect) =>
        Effect.sync(() => {
          calls.push(rect);

          return rect === undefined ? full : detail;
        }),
    }),
  );

it.effect(
  "only captures the selected screenshots and keeps geometry out of snapshots and reports",
  () =>
    Effect.gen(function* () {
      const calls: Array<Audit.Box | undefined> = [];
      const take = Audit.snapshot("terms").pipe(Effect.provide(hosted(calls)));
      const plain = yield* take;
      expect(calls).toEqual([]);

      for (const capture of ["page", "findings", "both"] as const) {
        calls.length = 0;

        const [taken, bundle] = yield* Effect.all([take, Audit.MemoryArtifacts]).pipe(
          Effect.provide(Audit.layerArtifactsMemory({ capture })),
        );

        const saved = bundle.get(taken.key);
        expect(calls).toEqual(
          { page: [undefined], findings: [crop], both: [undefined, crop] }[capture],
        );
        expect(saved?.pagePng).toEqual(capture === "findings" ? null : full);
        expect(saved?.findingPngs).toEqual(new Map(capture === "page" ? [] : [[0, detail]]));
        expect(saved?.meta.findings).toMatchObject([
          { index: 0, subject: observations[0]?.subject, box },
          { index: 1, subject: observations[1]?.subject, box: null, image: null },
        ]);
        expect(yield* Schema.encodeEffect(Audit.SnapshotJson)(taken)).toBe(
          yield* Schema.encodeEffect(Audit.SnapshotJson)(plain),
        );
        expect(yield* Schema.encodeEffect(Audit.ReportJson)(Audit.report([taken]))).not.toMatch(
          /"(?:viewport|boxes|box|pageImage|findingPngs)":/,
        );
      }
    }),
);

it.effect("round-trips both PNGs and media and rejects unsafe image references", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const paths = yield* Path.Path;
    const root = yield* fs.makeTempDirectoryScoped();
    const directory = paths.join(root, "shots");
    const calls: Array<Audit.Box | undefined> = [];

    const taken = yield* Effect.gen(function* () {
      const current = yield* Audit.snapshot("../terms");
      yield* Audit.attachMedia(current, { video: "video.webm" });
      yield* Audit.attachMedia(current, { trace: "trace.zip" });

      return current;
    }).pipe(
      Effect.provide(
        Layer.merge(hosted(calls), Audit.layerArtifactsFile(directory, { capture: "both" })),
      ),
    );

    const key = taken.key;
    const slug = fileNameOf(key).slice(0, -5);
    const path = paths.join(directory, `${slug}.meta.json`);
    const json = yield* fs.readFileString(path);
    const meta = yield* Schema.decodeEffect(Audit.SnapshotArtifactsJson)(json);
    expect(meta).toEqual({
      version: 1,
      key,
      name: "../terms",
      viewport,
      pageImage: `${slug}.page.png`,
      findings: [
        { index: 0, subject: observations[0]?.subject, box, image: `${slug}.finding-0.png` },
        { index: 1, subject: observations[1]?.subject, box: null, image: null },
      ],
      video: "video.webm",
      trace: "trace.zip",
    });
    expect(calls).toEqual([undefined, crop]);
    const bundle = yield* Audit.readArtifacts(directory);
    const saved = bundle.get(key);
    expect(saved?.meta).toEqual(meta);
    expect([...(saved?.pagePng ?? [])]).toEqual([...full]);
    expect([...(saved?.findingPngs.get(0) ?? [])]).toEqual([...detail]);
    expect(saved?.findingPngs.size).toBe(1);

    const outside = paths.join(root, "outside.png");
    yield* fs.writeFile(outside, full);
    yield* fs.symlink(outside, paths.join(directory, "link.png"));

    for (const pageImage of ["../outside.png", "..\\outside.png", outside, "link.png"]) {
      yield* fs.writeFileString(path, JSON.stringify({ ...meta, pageImage }));
      const error = yield* Effect.flip(Audit.readArtifacts(directory));
      expect(error.reason._tag).toBe("InvalidInvariant");
    }

    yield* fs.writeFileString(path, JSON.stringify({ ...meta, extra: true }));
    expect((yield* Effect.flip(Audit.readArtifacts(directory))).reason._tag).toBe("Undecoded");
  }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect(
  "keeps a separate image for each repeated run in a report, including a failed check",
  () =>
    Effect.gen(function* () {
      const [last, report] = yield* Audit.recorded(
        Effect.gen(function* () {
          yield* Audit.run();
          yield* Effect.flip(Audit.check());

          return yield* Audit.snapshot();
        }),
      );

      yield* Audit.attachMedia(last, { trace: "last.zip" });
      const bundle = yield* Audit.MemoryArtifacts;
      expect(report.snapshots.map(({ name }) => name)).toEqual([
        "/terms (#2)",
        "/terms (#3)",
        "/terms",
      ]);
      expect(report.snapshots.map((snapshot) => bundle.get(snapshot.key)?.meta.name)).toEqual(
        report.snapshots.map(({ name }) => name),
      );
      expect(report.snapshots.map((snapshot) => bundle.get(snapshot.key)?.meta.trace)).toEqual([
        null,
        "last.zip",
        null,
      ]);
    }).pipe(Effect.provide(Layer.merge(hosted([]), Audit.layerArtifactsMemory()))),
);

it.effect("names a run of a recording inside another as its screenshots are named", () =>
  Effect.gen(function* () {
    const [inner] = yield* Audit.recorded(
      Effect.gen(function* () {
        yield* Audit.snapshot("home");
        const [, nested] = yield* Audit.recorded(Audit.snapshot("home"));

        return nested;
      }),
    );

    const bundle = yield* Audit.MemoryArtifacts;

    expect(inner.snapshots.map(({ name }) => name)).toEqual(["home (#2)"]);
    expect(inner.snapshots.map(({ key }) => bundle.get(key)?.meta.name)).toEqual(["home (#2)"]);
  }).pipe(Effect.provide(Layer.merge(hosted([]), Audit.layerArtifactsMemory()))),
);

it.effect("fails with ArtifactsUnsaved where the host cannot take a screenshot", () =>
  Effect.gen(function* () {
    const refusing = Layer.effect(
      Audit.Host,
      Effect.map(Audit.Host, (host) =>
        Audit.Host.of({
          ...host,
          screenshot: () =>
            Effect.fail(
              new Audit.AuditError({
                reason: Audit.AuditErrorReason.cases.HostFailed.make({
                  host: "test",
                  cause: new Error("the page closed"),
                }),
              }),
            ),
        }),
      ),
    ).pipe(Layer.provide(hosted([])));

    const error = yield* Effect.flip(
      Audit.snapshot("terms").pipe(
        Effect.provide([refusing, Audit.layerArtifactsMemory()]),
        Effect.provide(hosted([])),
      ),
    );

    expect(error.reason._tag).toBe("ArtifactsUnsaved");
    expect(error.message).toContain("the page closed");
  }),
);

it.effect(
  "fails with ArtifactsUnsaved, not as the host, where the screenshots cannot be kept",
  () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const paths = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped();
      const taken = paths.join(root, "taken");

      // A file where the directory would be made.
      yield* fs.writeFileString(taken, "");

      const error = yield* Effect.flip(
        Audit.snapshot("terms").pipe(
          Effect.provide(Layer.merge(hosted([]), Audit.layerArtifactsFile(taken))),
        ),
      );

      expect(error).toBeInstanceOf(Audit.AuditError);
      expect(error.reason._tag).toBe("ArtifactsUnsaved");
      expect(error.message).toMatch(
        /^The audit measured the page, and its screenshots were not saved: Unwritable audit artifact at .+\.page\.png: .+\.$/,
      );
    }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect("keeps a run in the directory its path names, and reads it back from there", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const paths = yield* Path.Path;
    const root = yield* fs.makeTempDirectoryScoped();
    const shots = paths.join(root, "shots");
    const elsewhere = paths.join(root, "elsewhere");

    // `via` is a link into `elsewhere`, so `via/../shots` is `elsewhere/shots`: another
    // directory than `shots`, which the path read as text takes it for.
    yield* fs.makeDirectory(paths.join(elsewhere, "inner"), { recursive: true });
    yield* fs.symlink(paths.join(elsewhere, "inner"), paths.join(root, "via"));

    const through = `${root}/via/../shots`;

    const kept = (directory: string) =>
      Effect.gen(function* () {
        const names = (yield* fs.readDirectory(directory)).sort();

        return yield* Effect.forEach(names, (name) =>
          Effect.map(fs.readFile(paths.join(directory, name)), (bytes) => [name, [...bytes]]),
        );
      });

    const recorded = (directory: string, capture: Audit.CaptureMode, video: string) =>
      Effect.gen(function* () {
        const taken = yield* Audit.snapshot("terms");
        yield* Audit.attachMedia(taken, { video });

        return taken;
      }).pipe(
        Effect.provide(Layer.merge(hosted([]), Audit.layerArtifactsFile(directory, { capture }))),
      );

    // With no `shots` yet, a temporary file made where the path reads as text has no directory.
    yield* recorded(through, "both", "first.webm");

    expect(yield* fs.exists(shots)).toBe(false);

    // Another run's, of the same page: a write that took the path for `shots` would replace it.
    yield* recorded(shots, "page", "other.webm");

    const other = yield* kept(shots);
    const taken = yield* recorded(through, "both", "this.webm");
    const slug = fileNameOf(taken.key).slice(0, -5);
    const saved = (yield* Audit.readArtifacts(through)).get(taken.key);

    expect(saved?.meta.video).toBe("this.webm");
    expect([...(saved?.pagePng ?? [])]).toEqual([...full]);
    expect([...(saved?.findingPngs.get(0) ?? [])]).toEqual([...detail]);
    // Its files and no other, a temporary one included, are where the path leads.
    expect((yield* kept(paths.join(elsewhere, "shots"))).map(([name]) => name)).toEqual([
      `${slug}.finding-0.png`,
      `${slug}.meta.json`,
      `${slug}.page.png`,
    ]);
    expect(yield* kept(shots)).toEqual(other);
  }).pipe(Effect.provide(NodeServices.layer)),
);
