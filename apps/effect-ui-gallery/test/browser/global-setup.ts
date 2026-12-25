import type { TestProject } from "vitest/node";

import { mkdir, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Config, Effect, type Layer } from "effect";
import { chromium } from "playwright";

import { loadServerEntry, serve } from "../serve.ts";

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

declare module "vitest" {
  export interface ProvidedContext {
    /** Where the gallery's production build is served, such as `http://127.0.0.1:53124`. */
    galleryUrl: string;
    /** The shared Chromium's endpoint for `chromium.connect`. */
    browserEndpoint: string;
    /** The report the run keeps its audits for, where it keeps one. */
    auditReport?: AuditReport;
  }
}

// The port the build is served at for a report. A snapshot records its page's URL and a diff
// compares it, so on a free port every page of two runs would differ.
const reportPort = 41_737;

// Vitest calls the setup once around every test file: no test is running whose Layers or scope
// an effect of it could run in.
const run = <A, E>(effect: Effect.Effect<A, E, Layer.Success<typeof NodeServices.layer>>) =>
  // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- Vitest's global setup, not a test: it runs once around every test file, on the real clock and with no test's Layers
  Effect.runPromise(Effect.provide(effect, NodeServices.layer));

// The report of a run, when STRICT_CSS_AUDIT_OUT names a directory: CI names audit-out/ here,
// prints the report and uploads the directory. Unset or empty, a run keeps nothing and takes no
// screenshot. turbo.json caches audit-out/ alone as the task's output, so a cached run restores
// the report only there.
export const reportIn = (out: string): AuditReport | undefined =>
  out === ""
    ? undefined
    : {
        snapshots: resolve(out, "snapshots"),
        artifacts: resolve(out, "artifacts"),
        json: resolve(out, "report.json"),
        html: resolve(out, "report.html"),
      };

// Clears what an earlier run kept, so the report holds this run's snapshots and screenshots alone.
// The directory itself stays: STRICT_CSS_AUDIT_OUT may name one that holds more than the report.
const clear = async ({ snapshots, artifacts, json, html }: AuditReport) => {
  for (const kept of [snapshots, artifacts, json, html]) {
    await rm(kept, { recursive: true, force: true });
  }

  await mkdir(snapshots, { recursive: true });
  await mkdir(artifacts, { recursive: true });
};

// Joins the snapshots the test files kept into one report, as JSON and as an HTML document that
// links each run's screenshots where they are, beside it: embedded, the directory CI uploads
// would hold each of them twice, which test/built/report.test.ts holds the document to. Two
// snapshots of one name and variation, from two test files, fail it: the report would pair one
// of them with the other's screenshots.
const write = async ({ snapshots, artifacts, json, html }: AuditReport) => {
  const files = (await readdir(snapshots, { recursive: true }))
    .filter((file) => file.endsWith(".json"))
    .sort();

  await run(
    Effect.gen(function* () {
      const report = Audit.report(
        yield* Effect.forEach(files, (file) => Audit.readSnapshot(join(snapshots, file))),
      );

      yield* Audit.writeReport(json, report);
      yield* Audit.writeHtml(html, report, {
        artifacts,
        title: "Effect UI Gallery — Audit Report",
        embed: false,
      });
    }),
  );

  await rm(snapshots, { recursive: true });
};

// One server and one browser for every test file; each file opens its own pages. Where the run
// keeps a report, the files' audits are joined into it once they are done.
export default async function setup(project: TestProject) {
  const report = reportIn(
    await run(Config.String("STRICT_CSS_AUDIT_OUT").pipe(Config.withDefault(""))),
  );

  if (report !== undefined) {
    await clear(report);
    project.provide("auditReport", report);
  }

  // Built by the gallery's `build` task, which test:browser depends on.
  const gallery = await serve(
    await loadServerEntry(new URL("../../dist/server/fetch.js", import.meta.url)),
    new URL("../../dist/client/", import.meta.url),
    report === undefined ? undefined : reportPort,
  );

  const browser = await chromium.launchServer();

  project.provide("galleryUrl", gallery.url);
  project.provide("browserEndpoint", browser.wsEndpoint());

  return async () => {
    await browser.close();
    await gallery.close();

    if (report !== undefined) await write(report);
  };
}
