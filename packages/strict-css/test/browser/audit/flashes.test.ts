// The Flashes rule (WCAG 2.3.1): boxes that change together, summed over a field of 341×256 CSS
// px. Each box here flips between black and white; what differs is how fast, how large, and
// how many flip at once. Colors are kept under forced colors, so every variation reads the same.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audited, element, render } from "./fixture.ts";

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

  it.effect("reports a box whose wrapper's opacity blinks it ten times a second", () =>
    Effect.gen(function* () {
      render(`<style>
        @keyframes audit-blink { 0%, 49.9% { opacity: 1 } 50%, 100% { opacity: 0 } }
      </style><div class="own-colors"><div id="wrapper" style="width: 320px; animation: audit-blink 100ms linear infinite"><div style="width: 320px; height: 240px; background: #000"></div></div></div>`);

      expect(yield* flashing).toEqual([
        { at: "div#wrapper", changes: 20, area: 320 * 240, elements: ["div#wrapper"] },
      ]);
    }),
  );

  // WCAG's red flash: #ff0000 and #cc0000 differ by less than a general flash's 10% of
  // luminance darkened from below 0.8, and are a saturated red each.
  it.effect("reports a red flash, by a script's animation", () =>
    Effect.gen(function* () {
      render(
        `<div id="red" style="width: 320px; height: 240px; background: #ff0000; forced-color-adjust: none"></div>`,
      );
      const red = { background: "#ff0000" };
      const darker = { background: "#cc0000" };
      element("#red").animate(
        [red, { ...red, offset: 0.499 }, { ...darker, offset: 0.5 }, darker],
        { duration: 200, iterations: Number.POSITIVE_INFINITY },
      );

      // The field read is where the box lies, which the case does not hold to.
      const reasons = (yield* Audit.run({ rules: ["Flashes"] })).flatMap((finding) =>
        Audit.Finding.guards.Flashes(finding)
          ? [{ ...finding.reason, field: { ...finding.reason.field, x: 0, y: 0 } }]
          : [],
      );

      expect(reasons).toEqual([
        Audit.FlashesReason.cases.Red.make({
          changes: 10,
          area: 320 * 240,
          field: { x: 0, y: 0, width: 341, height: 256 },
          elements: ["div#red"],
        }),
      ]);
    }),
  );

  it.effect("leaves boxes that change through a filter or a gradient unmeasured", () =>
    Effect.gen(function* () {
      render(`<style>
        @keyframes audit-invert { 0%, 49.9% { filter: invert(0) } 50%, 100% { filter: invert(1) } }
        @keyframes audit-fade { 0%, 49.9% { opacity: 1 } 50%, 100% { opacity: 0 } }
      </style>
      <div id="inverted" style="width: 320px; height: 240px; background: #000; animation: audit-invert 200ms linear infinite; forced-color-adjust: none"></div>
      <div id="graded" style="width: 320px; height: 240px; background-image: linear-gradient(#000, #000); animation: audit-fade 200ms linear infinite; forced-color-adjust: none"></div>`);

      const findings = yield* Audit.run({ rules: ["Flashes"] });

      expect(findings.map(({ _tag: rule, at, reason }) => ({ rule, at, reason }))).toEqual([
        {
          rule: "Unmeasured",
          at: "div#inverted",
          reason: Audit.UnmeasuredReason.cases.Filtered.make({ changes: 10 }),
        },
        {
          rule: "Unmeasured",
          at: "div#graded",
          reason: Audit.UnmeasuredReason.cases.OverImage.make({ changes: 10 }),
        },
      ]);
      expect(
        yield* Audit.run({
          rules: ["Flashes"],
          checkedByEye: { "#inverted": ["flashes"], "#graded": ["flashes"] },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("names boxes with no id or text by a selector that finds them", () =>
    Effect.gen(function* () {
      render(
        `${keyframes}<div id="row" style="display: flex">${["a", "b", "c", "d"].map(() => `<span class="flip" style="--period: 100ms; width: 100px; height: 100px"></span>`).join("")}</div>`,
      );

      const [finding] = yield* flashing;

      expect(finding?.elements).toEqual(
        [1, 2, 3, 4].map((place) => `span at #row > span:nth-child(${place})`),
      );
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
