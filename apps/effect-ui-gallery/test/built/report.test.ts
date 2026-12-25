// The audit's report of a run that keeps one: `pnpm test:browser` runs this once the browser's
// tests wrote it. Its HTML links each screenshot in the directory beside it. Held in the
// document, the directory CI uploads would keep each of them twice.
import { readFileSync } from "node:fs";
import { dirname, relative } from "node:path";

import { describe, expect, it } from "@effect/vitest";
import { Config, Effect } from "effect";

import { reportIn } from "../browser/global-setup.ts";

describe("the audit's report", () => {
  it.effect("links every image in the directory of the run's screenshots", ({ skip }) =>
    Effect.gen(function* () {
      const report = reportIn(
        yield* Config.String("STRICT_CSS_AUDIT_OUT").pipe(Config.withDefault("")),
      );

      if (report === undefined) return skip("STRICT_CSS_AUDIT_OUT names no directory");

      const images = Array.from(
        readFileSync(report.html, "utf8").matchAll(/<img src="([^"]*)"/g),
        ([, source = ""]) => source,
      );

      const directory = `${relative(dirname(report.html), report.artifacts)}/`;

      // Every snapshot has a screenshot of its page, so a document with no image linked none.
      expect(images.length).toBeGreaterThan(0);
      // The first image that is elsewhere, by its start: one held in the document is megabytes.
      expect(images.find((source) => !source.startsWith(directory))?.slice(0, 80)).toBeUndefined();
    }),
  );
});
