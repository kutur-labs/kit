// The Flashes rule (WCAG 2.3.1): boxes that change together, summed over a field of 341×256 CSS
// px. Each box here flips between black and white; what differs is how fast, how large, and
// how many flip at once. Colors are kept under forced colors, so every variation reads the same.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audited, render } from "./fixture.ts";

const keyframes = `<style>
  @keyframes audit-flip { 0%, 49.9% { background-color: #000000 } 50%, 100% { background-color: #ffffff } }
  .flip { animation: audit-flip var(--period) linear infinite; forced-color-adjust: none }
</style>`;

const box = (id: string, size: string, period: string) =>
  `<div id="${id}" class="flip" style="--period: ${period}; ${size}"></div>`;

const flashing = Audit.run({ rules: ["Flashes"] }).pipe(
  Effect.map((findings) =>
    findings.flatMap((finding) =>
      Audit.Finding.guards.Flashes(finding)
        ? [
            {
              at: finding.at,
              changes: finding.reason.changes,
              area: finding.reason.area,
              elements: finding.reason.elements,
            },
          ]
        : [],
    ),
  ),
);

layer(audited, { buildPerTest: true })("flashes", (it) => {
  it.effect("passes a large box that flips once a second, and a small one that flips fast", () =>
    Effect.gen(function* () {
      render(
        `${keyframes}${box("slow", "width: 320px; height: 240px", "2s")}${box("small", "width: 40px; height: 40px", "100ms")}`,
      );

      expect(yield* flashing).toEqual([]);
    }),
  );

  it.effect("reports a large box that flips ten times a second", () =>
    Effect.gen(function* () {
      render(`${keyframes}${box("strobe", "width: 320px; height: 240px", "100ms")}`);

      expect(yield* flashing).toEqual([
        { at: "div#strobe", changes: 20, area: 320 * 240, elements: ["div#strobe"] },
      ]);
    }),
  );

  it.effect("passes one of three boxes that flip together, each under a quarter of a field", () =>
    Effect.gen(function* () {
      render(`${keyframes}${box("one", "width: 100px; height: 100px", "100ms")}`);

      expect(yield* flashing).toEqual([]);
    }),
  );

  it.effect("reports three boxes that flip together, over a quarter of a field in all", () =>
    Effect.gen(function* () {
      render(
        `${keyframes}<div style="display: flex">${["one", "two", "three"].map((id) => box(id, "width: 100px; height: 100px", "100ms")).join("")}</div>`,
      );

      expect(yield* flashing).toEqual([
        {
          at: "div#one",
          changes: 20,
          area: 30_000,
          elements: ["div#one", "div#two", "div#three"],
        },
      ]);
    }),
  );

  it.effect("puts every animation back as it found it", () =>
    Effect.gen(function* () {
      render(`${keyframes}${box("strobe", "width: 320px; height: 240px", "100ms")}`);
      const [animation] = document.getAnimations();
      const before = animation?.playState;

      yield* flashing;

      expect(animation?.playState).toBe(before);
      expect(before).toBe("running");
    }),
  );
});
