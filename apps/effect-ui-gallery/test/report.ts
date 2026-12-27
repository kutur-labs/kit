// The audit's report of a run that keeps one: where its files are, and how it is written.
import { resolve } from "node:path";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { Config, Effect, FileSystem, Path } from "effect";

/** Where a run keeps the audit's report. */
export type AuditReport = Readonly<{
  /**
   * Each run's snapshot, in a directory for each test file, until the teardown joins them into
   * the report.
   */
  snapshots: string;
  /** The screenshots of each run, which the HTML report links. */
  artifacts: string;
  json: string;
  html: string;
}>;

/** The report kept in a directory. */
export const reportIn = (directory: string): AuditReport => ({
  snapshots: resolve(directory, "snapshots"),
  artifacts: resolve(directory, "artifacts"),
  json: resolve(directory, "report.json"),
  html: resolve(directory, "report.html"),
});

/**
 * The report of this run, when STRICT_CSS_AUDIT_OUT names a directory: CI names one here, prints
 * the report and uploads the directory. Unset or empty, a run keeps nothing and takes no
 * screenshot. turbo.json caches audit-out/ alone as the suite's output and audit-parts/<part>/ as
 * a part's, so a cached run restores the report only there.
 */
export const configured = Config.String("STRICT_CSS_AUDIT_OUT").pipe(
  Config.withDefault(""),
  Config.map((directory) => (directory === "" ? undefined : reportIn(directory))),
);

const removeReport = Effect.fn(function* (report: AuditReport) {
  const fileSystem = yield* FileSystem.FileSystem;

  for (const kept of [report.json, report.html, report.artifacts, report.snapshots]) {
    yield* fileSystem.remove(kept, { recursive: true, force: true });
  }
});

/**
 * Clears what an earlier run kept, so the report holds this run's snapshots and screenshots alone.
 * The directory itself stays: STRICT_CSS_AUDIT_OUT may name one that holds more than the report.
 */
export const clearReport = Effect.fn("clearReport")(function* (report: AuditReport) {
  const fileSystem = yield* FileSystem.FileSystem;

  yield* removeReport(report);
  yield* fileSystem.makeDirectory(report.artifacts, { recursive: true });
});

/**
 * Writes the report of some snapshots, as JSON and as an HTML document that links each run's
 * screenshots where they are, beside it: embedded, the directory CI uploads would hold each of
 * them twice, which test/built/report.test.ts holds the document to. Two snapshots of one name
 * and variation fail it before the JSON is written: the report would pair one of them with the
 * other's screenshots.
 */
export const writeReport = Effect.fn("writeReport")(function* (
  { artifacts, json, html }: AuditReport,
  snapshots: ReadonlyArray<Audit.Snapshot>,
) {
  const report = Audit.report(snapshots);

  yield* Audit.writeHtml(html, report, {
    artifacts,
    title: "Effect UI Gallery — Audit Report",
    embed: false,
  });
  // Last, since the HTML is refused where a screenshot is missing: where there is a report.json,
  // the rest of the report is there too.
  yield* Audit.writeReport(json, report);
});

/**
 * Puts the report that `write` leaves in the directory it is given in place of the one in `to`.
 * Where `write` fails, `to` stays as it was. Where a move into `to` fails, the earlier report is
 * moved back. Should that fail too, what was not moved back is left in a `.replaced-` directory
 * beside it.
 */
export const replaceReport = Effect.fn("replaceReport")(function* <A, E, R>(
  to: AuditReport,
  write: (report: AuditReport) => Effect.Effect<A, E, R>,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = path.dirname(to.json);

  yield* fileSystem.makeDirectory(directory, { recursive: true });

  // In the directory itself, so each part moves by a rename. Its HTML links the screenshots by
  // where they are from it, which the move leaves as it was.
  const written = reportIn(
    yield* fileSystem.makeTempDirectoryScoped({ directory, prefix: ".report-" }),
  );

  yield* fileSystem.makeDirectory(written.artifacts);

  const result = yield* write(written);

  // The earlier report is moved aside, and not removed, until the new one is in place: the
  // directory holds more than the report, so no one rename replaces it.
  const asideIn = yield* fileSystem.makeTempDirectory({ directory, prefix: ".replaced-" });
  const aside = reportIn(asideIn);
  // Each part moved, the latest first.
  const moved: Array<keyof AuditReport> = [];
  const placed: Array<keyof AuditReport> = [];

  // The JSON first, and back last, as `writeReport` has it.
  const swap = Effect.gen(function* () {
    const earlier = yield* Effect.filter(
      ["json", "html", "artifacts", "snapshots"] as const,
      (part) => fileSystem.exists(to[part]),
    );

    for (const part of earlier) {
      yield* fileSystem.rename(to[part], aside[part]);
      moved.unshift(part);
    }

    for (const part of ["artifacts", "html", "json"] as const) {
      yield* fileSystem.rename(written[part], to[part]);
      placed.unshift(part);
    }
  });

  const restore = Effect.gen(function* () {
    for (const part of placed) {
      yield* fileSystem.remove(to[part], { recursive: true });
    }

    for (const part of moved) {
      yield* fileSystem.rename(aside[part], to[part]);
    }

    yield* fileSystem.remove(asideIn, { recursive: true });
  });

  yield* swap.pipe(Effect.onError(() => Effect.ignore(restore)));
  yield* fileSystem.remove(asideIn, { recursive: true });

  return result;
}, Effect.scoped);
