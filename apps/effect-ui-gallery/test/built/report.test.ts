// The audit's report of a run that keeps one: `pnpm test:browser` runs this once the browser's
// tests wrote it. Its HTML links each screenshot in the directory beside it. Held in the
// document, the directory CI uploads would keep each of them twice.
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Config, Effect, Predicate } from "effect";

import { reportIn } from "../browser/global-setup.ts";

describe("the audit's report", () => {
  it.effect(
    "links the page image of every snapshot, and no image but a file of the run's screenshots",
    ({ skip }) =>
      Effect.gen(function* () {
        const report = reportIn(
          yield* Config.String("STRICT_CSS_AUDIT_OUT").pipe(Config.withDefault("")),
        );

        if (report === undefined) return skip("STRICT_CSS_AUDIT_OUT names no directory");

        const { snapshots } = yield* Audit.readReport(report.json);
        const captures = yield* Audit.readArtifacts(report.artifacts);

        const images = new Set(
          Array.from(
            readFileSync(report.html, "utf8").matchAll(/<img src="([^"]*)"/g),
            ([, source = ""]) => source,
          ),
        );

        const directory = `${relative(dirname(report.html), report.artifacts)}/`;

        // The report is of the run: a test that read an empty one would hold it to nothing.
        expect(snapshots.length).toBeGreaterThan(0);

        // Each snapshot's page, by the file its capture names: a document that linked other
        // images, or one image for every page, would leave these out.
        expect(
          snapshots.flatMap(({ key }) => {
            const file = captures.get(key)?.meta.pageImage;

            return Predicate.isString(file) && images.has(`${directory}${file}`) ? [] : [key];
          }),
        ).toEqual([]);

        // The first image that is elsewhere, by its start: one held in the document is megabytes.
        expect(
          [...images].find((source) => !source.startsWith(directory))?.slice(0, 80),
        ).toBeUndefined();

        // And each is a file where the document says it is.
        expect(
          [...images].filter(
            (source) => !existsSync(resolve(dirname(report.html), decodeURIComponent(source))),
          ),
        ).toEqual([]);
      }).pipe(Effect.provide(NodeServices.layer)),
  );
});
