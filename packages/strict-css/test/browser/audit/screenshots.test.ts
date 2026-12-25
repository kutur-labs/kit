// A report's diff as HTML, with the screenshots a browser took: the formatter leaves out a page's
// two images where their files are the same bytes, which holds of real captures only if a page
// that did not change is captured to the same file twice.
import { layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import * as Audit from "../../../src/Audit.ts";
import { element, render } from "./fixture.ts";

// Statements read, as an app's are: a page whose statements were not read compares with nothing.
const served = Layer.mergeAll(Audit.layerVitest(page), Audit.layerStatementsServer());

const targets = { rules: ["Target"] } as const satisfies Audit.Options;

// One side of the diff: both pages as they are drawn now, with what was captured of each.
const side = (between: () => void) =>
  Effect.gen(function* () {
    const still = yield* Audit.snapshot("still", targets);

    between();

    const drawn = yield* Audit.snapshot("drawn", targets);

    return { report: Audit.report([still, drawn]), bundle: yield* Audit.MemoryArtifacts };
  }).pipe(Effect.provide(Audit.layerArtifactsMemory()));

layer(served, { buildPerTest: true })("a report's diff as HTML, of real captures", (it) => {
  it.effect(
    "leaves out the images of a page captured twice unchanged, and shows a page drawn anew",
    () =>
      Effect.gen(function* () {
        render(`<p id="state" style="margin: 0; padding: 24px">Saved</p>`);

        const before = yield* side(() => undefined);

        // No finding of either side: the page's text alone changes, under the second name.
        const after = yield* side(() => {
          element("#state").textContent = "Sent to four people";
        });

        const diff = Audit.diff(before.report, after.report);
        const artifacts = { before: before.bundle, after: after.bundle };

        expect(diff.summary).toMatchObject({ added: 0, removed: 0, changed: 0, unchanged: 0 });
        expect(diff.comparable).toBe(true);
        expect(
          Audit.diffScreenshots(diff, artifacts).pages.map(({ label, status }) => [
            label.split(" · ")[0],
            status,
          ]),
        ).toEqual([
          ["drawn", "Differs"],
          ["still", "Identical"],
        ]);

        const html = Audit.formatHtml(diff, { artifacts });
        const document = new DOMParser().parseFromString(html, "text/html");

        expect(
          [...document.querySelectorAll("[data-section]")].map((section) => [
            section.querySelector("h2")?.textContent?.split(" · ")[0],
            [...section.querySelectorAll(".sec .chip")].map((chip) => chip.textContent),
            [...section.querySelectorAll(".inspector .note")].map((note) => note.textContent),
            section.querySelectorAll(".shot img").length,
          ]),
        ).toEqual([
          ["drawn", ["▣ screenshot files differ"], [], 2],
          ["still", [], ["Screenshot files identical on both sides, not shown"], 0],
        ]);

        // The two images the document holds are the browser's own, and each decodes.
        const images = [...document.querySelectorAll<HTMLImageElement>(".shot img")];

        for (const image of images) {
          const drawn = new Image();

          drawn.src = image.src;
          yield* Effect.promise(() => drawn.decode());
          expect([drawn.naturalWidth, drawn.naturalHeight]).toEqual([innerWidth, innerHeight]);
        }

        expect(images[0]?.src).not.toBe(images[1]?.src);
      }),
  );
});
