// The audit's report of a run that keeps one: where its files are, and how it is written.
import { resolve } from "node:path";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { Config, Effect, FileSystem } from "effect";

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

/**
 * Clears what an earlier run kept, so the report holds this run's snapshots and screenshots alone.
 * The directory itself stays: STRICT_CSS_AUDIT_OUT may name one that holds more than the report.
 */
export const clearReport = Effect.fn("clearReport")(function* (report: AuditReport) {
  const fileSystem = yield* FileSystem.FileSystem;

  for (const kept of [report.snapshots, report.artifacts, report.json, report.html]) {
    yield* fileSystem.remove(kept, { recursive: true, force: true });
  }

  yield* fileSystem.makeDirectory(report.artifacts, { recursive: true });
});

/**
 * Writes the report of some snapshots, as JSON and as an HTML document that links each run's
 * screenshots where they are, beside it: embedded, the directory CI uploads would hold each of
 * them twice, which test/built/report.test.ts holds the document to. Two snapshots of one name
 * and variation fail it before a file is written: the report would pair one of them with the
 * other's screenshots.
 */
export const writeReport = Effect.fn("writeReport")(function* (
  { artifacts, json, html }: AuditReport,
  snapshots: ReadonlyArray<Audit.Snapshot>,
) {
  const report = Audit.report(snapshots);

  yield* Audit.writeReport(json, report);
  yield* Audit.writeHtml(html, report, {
    artifacts,
    title: "Effect UI Gallery — Audit Report",
    embed: false,
  });
});
