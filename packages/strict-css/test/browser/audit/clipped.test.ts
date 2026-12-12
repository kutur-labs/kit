// The Clipped rule (WCAG 1.4.10, 1.4.12): text a box cuts off, as drawn and once text spacing
// applies.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audit, audited, element, reasons, render } from "./fixture.ts";

layer(audited, { buildPerTest: true })("clipped", (it) => {
  it.effect("passes text that fits, text hidden on purpose and boxes that escape a clip", () =>
    Effect.gen(function* () {
      render(`
      <div style="width: 200px; overflow: hidden">Fits</div>
      <span class="visually-hidden">Read by screen readers</span>
      <div style="height: 0; overflow: hidden">A collapsed panel</div>
      <div style="height: 20px; overflow: hidden"><span style="position: absolute">Positioned past the box</span></div>
    `);

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("reports text that its own box cuts off", () =>
    Effect.gen(function* () {
      render(
        `<div id="name" style="width: 60px; overflow: hidden; white-space: nowrap">Katarzyna Wiśniewska</div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Clipped",
          at: 'div#name "Katarzyna Wiśniewska"',
          message:
            'div#name "Katarzyna Wiśniewska" is cut off by its own box, which hides its overflow, so part of the text cannot be read (WCAG 1.4.10). Let the box grow with its text, or let the text wrap.',
        },
      ]);
    }),
  );

  it.effect("reports text that a box around it cuts off", () =>
    Effect.gen(function* () {
      render(
        `<div id="card" style="height: 30px; overflow: hidden"><p id="bio" style="margin: 0">One<br>Two<br>Three</p></div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Clipped",
          at: 'p#bio "One Two Three"',
          message:
            'p#bio "One Two Three" is cut off by div#card "One Two Three", which hides its overflow, so part of the text cannot be read (WCAG 1.4.10). Let the box grow with its text, or let the text wrap.',
        },
      ]);
    }),
  );

  it.effect("reports text that ends in an ellipsis", () =>
    Effect.gen(function* () {
      render(
        `<div id="name" style="width: 60px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">Katarzyna Wiśniewska</div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Clipped",
          at: 'div#name "Katarzyna Wiśniewska"',
          message:
            'div#name "Katarzyna Wiśniewska" ends in an ellipsis, so part of its text cannot be read (WCAG 1.4.10). Let the text wrap instead of truncating it.',
        },
      ]);
    }),
  );

  it.effect(
    "reports text that fits until WCAG 1.4.12's spacing applies, and removes the spacing",
    () =>
      Effect.gen(function* () {
        render(
          `<div id="badge" style="height: 20px; font-size: 20px; line-height: 20px; overflow: hidden">New</div>`,
        );

        expect(yield* audit()).toEqual([
          {
            rule: "Clipped",
            at: 'div#badge "New"',
            message:
              'div#badge "New" is cut off by its own box once WCAG 1.4.12\'s text spacing applies (line height 1.5, letter spacing 0.12em, word spacing 0.16em), so people who widen the spacing lose text. Size the box with min-height and padding instead of a fixed height.',
          },
        ]);
        expect(getComputedStyle(element("#badge")).lineHeight).toBe("20px");
      }),
  );
});

const { Cut, CutWhenSpaced, Ellipsis } = Audit.ClippedReason.cases;

layer(audited, { buildPerTest: true })("clipped, as measured", (it) => {
  it.effect("carries the box that cuts the text, or the ellipsis", () =>
    Effect.gen(function* () {
      render(`
        <div id="card" style="height: 30px; overflow: hidden"><p id="bio" style="margin: 0">One<br>Two<br>Three</p></div>
        <div id="name" style="width: 60px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">Katarzyna Wiśniewska</div>
        <div id="badge" style="height: 20px; font-size: 20px; line-height: 20px; overflow: hidden">New</div>
      `);

      expect(yield* reasons()).toEqual([
        { rule: "Clipped", reason: Cut.make({ by: 'div#card "One Two Three"' }) },
        { rule: "Clipped", reason: Ellipsis.make({}) },
        { rule: "Clipped", reason: CutWhenSpaced.make({ by: 'div#badge "New"' }) },
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("clipped, by containment and clip paths", (it) => {
  it.effect.each([
    { by: "contain: paint", style: "contain: paint; width: 100px; height: 24px" },
    { by: "clip-path: inset(0)", style: "clip-path: inset(0); width: 100px" },
  ])("reports text that $by cuts off", ({ style }) =>
    Effect.gen(function* () {
      render(
        `<div id="box" style="${style}"><span id="label" style="white-space: nowrap">A long label that runs on past its box</span></div>`,
      );

      expect(yield* reasons({ rules: ["Clipped"] })).toEqual([
        {
          rule: "Clipped",
          reason: Audit.ClippedReason.cases.Cut.make({
            by: 'div#box "A long label that runs on past its box"',
          }),
        },
      ]);
    }),
  );

  it.effect("passes text a box containing its paint holds whole", () =>
    Effect.gen(function* () {
      render(
        `<div style="contain: paint; width: 400px">A short label</div><div style="clip-path: inset(0); width: 400px">Another</div>`,
      );

      expect(yield* audit({ rules: ["Clipped"] })).toEqual([]);
    }),
  );
});
