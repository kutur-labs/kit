// The audit's report of a run that keeps one: `pnpm test:browser` runs this once the browser's
// tests wrote it, and CI once test/join.ts joined the reports of the suite's parts. Its HTML links
// each screenshot in the directory beside it. Held in the document, the directory CI uploads would
// keep each of them twice.
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Predicate } from "effect";

import { audits } from "../browser/pages.ts";
import { configured } from "../report.ts";

describe("the audit's report", () => {
  // CI holds the two parts of the suite to `audits`. An audit that a test takes and the list lacks
  // would be missed by no one where a part lost it.
  it.effect("holds the audits that test/browser/pages.ts lists, and no other", ({ skip }) =>
    Effect.gen(function* () {
      const report = yield* configured;

      if (report === undefined) return skip("STRICT_CSS_AUDIT_OUT names no directory");

      const { snapshots } = yield* Audit.readReport(report.json);

      expect(
        snapshots.map(({ name, page }) => `${name} (${Audit.variationOf(page)})`).sort(),
      ).toEqual(audits.map(({ name, variation }) => `${name} (${variation})`).sort());
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect(
    "links each snapshot's page image in its own part, and no image but a file of the run's screenshots",
    ({ skip }) =>
      Effect.gen(function* () {
        const report = yield* configured;

        if (report === undefined) return skip("STRICT_CSS_AUDIT_OUT names no directory");

        const { snapshots } = yield* Audit.readReport(report.json);
        const captures = yield* Audit.readArtifacts(report.artifacts);

        const html = readFileSync(report.html, "utf8");

        const images = new Set(
          Array.from(html.matchAll(/<img src="([^"]*)"/g), ([, source = ""]) => source),
        );

        const directory = `${relative(dirname(report.html), report.artifacts)}/`;

        // Each snapshot's part of the document, in the report's order, from its section's start
        // to the next one's: its page image is the one in the frame its findings are boxed on.
        const sections = html.split(/<section class="panel page" id="s\d+"/).slice(1);

        const framed = (section: string | undefined) =>
          Array.from(
            (section ?? "").matchAll(/<div class="frame"[^>]*><img src="([^"]*)"/g),
            ([, source = ""]) => source,
          );

        expect(sections).toHaveLength(snapshots.length);

        // Each snapshot's page, by the file its own capture names and in its own part: a
        // document that linked other images, one image for every page, or two pages' images
        // under each other's headings would be listed here.
        expect(
          snapshots.flatMap(({ key }, index) => {
            const file = captures.get(key)?.meta.pageImage;
            const shown = framed(sections[index]);

            return Predicate.isString(file) &&
              shown.length === 1 &&
              shown[0] === `${directory}${file}`
              ? []
              : [{ key, file, shown }];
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
