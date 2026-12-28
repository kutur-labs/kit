// The Reflow rule (WCAG 1.4.10): a box that makes the page scroll sideways, and a fixed box past
// the viewport.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audit, audited, element, render } from "./fixture.ts";

layer(audited, { buildPerTest: true })("reflow", (it) => {
  it.effect("passes wide content in an inline scroller", () =>
    Effect.gen(function* () {
      render(
        `<div role="region" aria-label="Prices" tabindex="0" style="overflow-x: auto; height: 44px"><div style="width: 2000px; text-align: end">Prices</div></div>`,
      );

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("reports the outermost box that makes the page scroll sideways", () =>
    Effect.gen(function* () {
      render(`<div id="prices" style="width: 2000px"><span>Prices</span></div>`);
      const width = document.documentElement.clientWidth;

      expect(yield* audit()).toEqual([
        {
          rule: "Reflow",
          at: 'div#prices "Prices"',
          message: `div#prices "Prices" reaches ${2000 - width}px past the right edge of a ${width}px wide viewport, so the page scrolls sideways and people who zoom must scroll both ways to read (WCAG 1.4.10). Let it wrap or shrink, or put it in a container with overflow-x: auto that takes the keyboard: tabindex="0", a role and a name.`,
        },
      ]);
    }),
  );

  it.effect("reports the box whose word runs past its end and the page's", () =>
    Effect.gen(function* () {
      render(`<p id="note" style="margin: 0 0 0 auto; inline-size: 1rem">Supercalifragilistic</p>`);
      const width = document.documentElement.clientWidth;
      const range = document.createRange();
      range.selectNodeContents(element("#note"));
      const past = Math.round(range.getBoundingClientRect().right - width);

      expect(past).toBeGreaterThan(1);
      expect(yield* audit()).toEqual([
        {
          rule: "Reflow",
          at: 'p#note "Supercalifragilistic"',
          message: `p#note "Supercalifragilistic" reaches ${past}px past the right edge of a ${width}px wide viewport, so the page scrolls sideways and people who zoom must scroll both ways to read (WCAG 1.4.10). Let it wrap or shrink, or put it in a container with overflow-x: auto that takes the keyboard: tabindex="0", a role and a name.`,
        },
      ]);
    }),
  );

  // The label's text runs past the viewport, but its box hides it: only the wide box scrolls the
  // page.
  it.effect(
    "reports a box that truncates its text past the edge as clipped, not as making the page scroll",
    () =>
      Effect.gen(function* () {
        render(
          `<div id="prices" style="width: 2000px">Prices</div><p id="label" style="margin: 0 0 0 auto; inline-size: 1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">Supercalifragilistic</p>`,
        );
        const width = document.documentElement.clientWidth;
        const range = document.createRange();
        range.selectNodeContents(element("#label"));

        expect(range.getBoundingClientRect().right).toBeGreaterThan(width + 1);
        expect(yield* audit()).toEqual([
          {
            rule: "Reflow",
            at: 'div#prices "Prices"',
            message: `div#prices "Prices" reaches ${2000 - width}px past the right edge of a ${width}px wide viewport, so the page scrolls sideways and people who zoom must scroll both ways to read (WCAG 1.4.10). Let it wrap or shrink, or put it in a container with overflow-x: auto that takes the keyboard: tabindex="0", a role and a name.`,
          },
          {
            rule: "Clipped",
            at: 'p#label "Supercalifragilistic"',
            message:
              'p#label "Supercalifragilistic" ends in an ellipsis, so part of its text cannot be read (WCAG 1.4.10). Let the text wrap instead of truncating it.',
          },
        ]);
      }),
  );
});

layer(audited, { buildPerTest: true })("reflow, fixed boxes", (it) => {
  it.effect(
    "passes a fixed box within the viewport, one wholly outside it, as a closed drawer, and one that scrolls what it holds",
    () =>
      Effect.gen(function* () {
        render(
          `<div role="dialog" aria-label="Confirm" style="position: fixed; top: 0; left: 0; width: 200px">Delete this file?</div><nav aria-label="Drawer" style="position: fixed; top: 0; left: -400px; width: 300px">Menu</nav><div style="position: fixed; inset: 0; overflow-x: auto"><div style="width: calc(100% + 80px); padding: 60px 8px 8px; text-align: end"><button>Prices</button></div></div>`,
        );

        expect(yield* audit()).toEqual([]);
      }),
  );

  it.effect("reports a fixed box that reaches past the viewport, which no scrolling reveals", () =>
    Effect.gen(function* () {
      render(
        `<div role="dialog" id="confirm" aria-label="Confirm" style="position: fixed; top: 0; right: -80px; width: 400px">Delete this file?</div>`,
      );
      const width = document.documentElement.clientWidth;

      expect(yield* audit()).toEqual([
        {
          rule: "Reflow",
          at: 'div#confirm "Confirm"',
          message: `div#confirm "Confirm" reaches 80px past the right edge of a ${width}px wide viewport. It is fixed, so it does not scroll, and what lies past the edge cannot be reached at all (WCAG 1.4.10). Give it max-inline-size: 100% and let its content wrap.`,
        },
      ]);
    }),
  );

  it.effect("reports what reaches past the viewport inside a fixed box that fits it", () =>
    Effect.gen(function* () {
      render(
        `<div id="overlay" style="position: fixed; inset: 0"><div id="panel" style="width: calc(100% + 80px)">Delete this file?</div></div>`,
      );
      const width = document.documentElement.clientWidth;

      expect(yield* audit()).toEqual([
        {
          rule: "Reflow",
          at: 'div#panel "Delete this file?"',
          message: `div#panel "Delete this file?" reaches 80px past the right edge of a ${width}px wide viewport. It lies in div#overlay "Delete this file?", which is fixed, so it does not scroll, and what lies past the edge cannot be reached at all (WCAG 1.4.10). Give it max-inline-size: 100% and let its content wrap.`,
        },
      ]);
    }),
  );
});

const { FixedPastEdge, Scrolls } = Audit.ReflowReason.cases;

layer(audited, { buildPerTest: true })("reflow, as measured", (it) => {
  it.effect("carries the viewport, the side and the reach", () =>
    Effect.gen(function* () {
      render(
        `<div id="prices" style="width: 2000px">Prices</div><div role="dialog" id="confirm" aria-label="Confirm" style="position: fixed; top: 0; right: -80px; width: 400px">Delete this file?</div>`,
      );
      const width = document.documentElement.clientWidth;

      expect(
        (yield* Audit.run())
          .filter(Audit.Finding.guards.Reflow)
          .map(({ viewport, side, reach, reason }) => ({ viewport, side, reach, reason })),
      ).toEqual([
        { viewport: width, side: "right", reach: 2000 - width, reason: Scrolls.make({}) },
        {
          viewport: width,
          side: "right",
          reach: 80,
          reason: FixedPastEdge.make({ fixed: 'div#confirm "Confirm"' }),
        },
      ]);
    }),
  );
});
