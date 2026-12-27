import type { TestProject } from "vitest/node";

import { mkdir } from "node:fs/promises";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, FileSystem, Path, type Layer } from "effect";
import { chromium } from "playwright";

import { type AuditReport, clearReport, configured, writeReport } from "../report.ts";
import { loadServerEntry, serve } from "../serve.ts";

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

// Joins the snapshots the test files kept into the report. Two of one name and variation, from two
// test files, fail it.
const join = Effect.fn(function* (report: AuditReport) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const files = (yield* fileSystem.readDirectory(report.snapshots, { recursive: true }))
    .filter((file) => file.endsWith(".json"))
    .sort();

  yield* writeReport(
    report,
    yield* Effect.forEach(files, (file) => Audit.readSnapshot(path.join(report.snapshots, file))),
  );
  yield* fileSystem.remove(report.snapshots, { recursive: true });
});

// One server and one browser for every test file; each file opens its own pages. Where the run
// keeps a report, the files' audits are joined into it once they are done.
export default async function setup(project: TestProject) {
  const report = await run(configured);

  if (report !== undefined) {
    await run(clearReport(report));
    await mkdir(report.snapshots);
    project.provide("auditReport", report);
  }

  // Built by the gallery's `build` task, which test:browser depends on.
  const gallery = await serve(
    await loadServerEntry(new URL("../../dist/server/fetch.js", import.meta.url)),
    new URL("../../dist/client/", import.meta.url),
    report === undefined ? undefined : reportPort,
  );

  // Chromium redraws only the part of a page that changed, and a curve along the edge of that part
  // gets other pixels than one drawn whole, by a step of 255. What it redraws depends on timing,
  // as of the first paint and hydration, and a kept report's screenshots are compared byte by
  // byte. So it redraws whole tiles here. It ignores a switch it does not know, which
  // screenshots.test.ts would fail on.
  const browser = await chromium.launchServer({ args: ["--disable-partial-raster"] });

  project.provide("galleryUrl", gallery.url);
  project.provide("browserEndpoint", browser.wsEndpoint());

  return async () => {
    await browser.close();
    await gallery.close();

    if (report !== undefined) await run(join(report));
  };
}
