// The Motion rule (WCAG 2.3.3 at the strict level): what moved under reduced motion, as the
// layer's recorder logged it, and a transition declared on ::details-content.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { afterFrames, audit, element, reducedMotion, render } from "./fixture.ts";

layer(Audit.layerVitest, { buildPerTest: true })("motion", (it) => {
  // A panel that scales into place, as a menu opens.
  const scaleIn = () => {
    render(`<div id="panel" style="transition: scale 150ms; scale: 0.96">Panel</div>`);
    const panel = element("#panel");
    panel.getBoundingClientRect();
    panel.style.scale = "1";
  };

  it.effect.runIf(reducedMotion)("reports movement as a typed finding with its values", () =>
    Effect.gen(function* () {
      scaleIn();

      expect(yield* Audit.run()).toEqual([
        new Audit.Motion({
          at: 'div#panel "Panel"',
          pseudo: null,
          wcag: ["2.3.3"],
          property: "scale",
          from: "0.96",
          to: "1",
          duration: 150,
          reason: Audit.MotionReason.cases.Recorded.make({}),
          message:
            'div#panel "Panel" moved (scale 0.96 → 1, 150ms) under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.',
        }),
      ]);
    }),
  );

  // Each test builds the layer, and with it a recorder and a log of its own.
  it.effect.runIf(reducedMotion)("moves a panel and runs no audit", () =>
    Effect.gen(function* () {
      scaleIn();
      // The recorder logs the transition when it starts, a frame later.
      yield* Effect.promise(() => afterFrames(2));
    }),
  );

  it.effect.runIf(reducedMotion)("does not report the motion of an earlier test", () =>
    Effect.gen(function* () {
      yield* Effect.promise(() => afterFrames(2));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(reducedMotion)("reports movement under reduced motion", () =>
    Effect.gen(function* () {
      scaleIn();

      expect(yield* audit()).toEqual([
        {
          rule: "Motion",
          at: 'div#panel "Panel"',
          message:
            'div#panel "Panel" moved (scale 0.96 → 1, 150ms) under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.',
        },
      ]);
    }),
  );

  it.effect.runIf(reducedMotion)("leaves movement alone at AA", () =>
    Effect.gen(function* () {
      scaleIn();

      expect(yield* audit({ level: "AA" })).toEqual([]);
    }),
  );

  it.effect.runIf(!reducedMotion)("leaves movement alone without reduced motion", () =>
    Effect.gen(function* () {
      scaleIn();

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(reducedMotion)(
    "reports a panel that grows by grid-template-rows, which Chromium reads as 0px at both ends",
    () =>
      Effect.gen(function* () {
        render(
          `<div id="panel" style="display: grid; grid-template-rows: 0fr; transition: grid-template-rows 200ms"><div style="overflow: hidden">Body</div></div>`,
        );
        const panel = element("#panel");
        panel.getBoundingClientRect();
        panel.style.gridTemplateRows = "1fr";

        expect(yield* audit()).toEqual([
          {
            rule: "Motion",
            at: 'div#panel "Body"',
            message:
              'div#panel "Body" moved (grid-template-rows, 200ms) under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.',
          },
        ]);
      }),
  );

  // Chromium starts no transitionrun for it and lists it in no getAnimations(): the box grows
  // over the transition all the same.
  const details = (duration: string) =>
    render(`<style>
      details::details-content { block-size: 0; overflow: clip; transition: block-size ${duration}, content-visibility ${duration} allow-discrete; }
      details[open]::details-content { block-size: auto; }
    </style><details id="more"><summary style="min-block-size: 44px">More</summary>Body</details>`);

  it.effect.runIf(reducedMotion && CSS.supports("selector(::details-content)"))(
    "reports a transition of ::details-content that moves under reduced motion",
    () =>
      Effect.gen(function* () {
        details("250ms");

        expect(yield* Audit.run()).toEqual([
          new Audit.Motion({
            at: 'details#more "More"',
            pseudo: "::details-content",
            wcag: ["2.3.3"],
            property: "block-size",
            from: null,
            to: null,
            duration: 250,
            reason: Audit.MotionReason.cases.DetailsContent.make({}),
            message:
              'details#more "More"::details-content moves (block-size, 250ms) when it opens under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.',
          }),
        ]);
      }),
  );

  it.effect.runIf(reducedMotion)("passes a transition of ::details-content of 0s", () =>
    Effect.gen(function* () {
      details("0s");

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(reducedMotion)(
    "passes the common reset to 0.01ms under reduced motion, which shows no movement",
    () =>
      Effect.gen(function* () {
        // The delays keep both listed when their events arrive, so audit sees their durations.
        render(`<style>
        @keyframes slide { from { translate: -40px; } to { translate: none; } }
        @media (prefers-reduced-motion: reduce) {
          .reset { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      </style><div id="panel" class="reset" style="transition: scale 150ms 100ms; scale: 0.96">Panel</div><div class="reset" style="animation: slide 300ms 100ms">Toast</div>`);
        const panel = element("#panel");
        panel.getBoundingClientRect();
        panel.style.scale = "1";
        yield* Effect.promise(() => afterFrames(2));

        expect(yield* audit()).toEqual([]);
      }),
  );

  it.effect.runIf(reducedMotion)(
    "keeps what moved outside one audit's root for the audit of that root",
    () =>
      Effect.gen(function* () {
        render(
          `<div id="first"><div id="one" style="transition: scale 150ms; scale: 0.96">One</div></div><div id="second"><div id="two" style="transition: scale 150ms; scale: 0.96">Two</div></div>`,
        );
        const [one, two] = [element("#one"), element("#two")];
        one.getBoundingClientRect();
        one.style.scale = "1";
        two.style.scale = "1";

        expect((yield* audit({ root: "#first" })).map(({ at }) => at)).toEqual(['div#one "One"']);
        expect((yield* audit({ root: "#second" })).map(({ at }) => at)).toEqual(['div#two "Two"']);
        expect(yield* audit({ root: "#first" })).toEqual([]);
      }),
  );

  it.effect.runIf(reducedMotion)(
    "passes an animation whose keyframes hold a moving property at one value",
    () =>
      Effect.gen(function* () {
        render(`<style>
        @keyframes appear { from { opacity: 0; translate: 0 4px; } to { opacity: 1; translate: 0 4px; } }
      </style><div style="animation: appear 150ms">Toast</div>`);

        expect(yield* audit()).toEqual([]);
      }),
  );

  it.effect("passes fades and transitions between equal values", () =>
    Effect.gen(function* () {
      render(
        `<div id="panel" style="transition: opacity 150ms, scale 150ms; opacity: 0; scale: 1">Panel</div>`,
      );
      const panel = element("#panel");
      panel.getBoundingClientRect();
      panel.style.opacity = "1";
      panel.style.scale = "1";

      expect(yield* audit()).toEqual([]);
    }),
  );
});
