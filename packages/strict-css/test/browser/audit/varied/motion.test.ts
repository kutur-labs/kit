// The Motion rule (WCAG 2.3.3 at the strict level): what moved under reduced motion, as the
// layer's recorder logged it, and a transition declared on ::details-content.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { describe, expect } from "vitest";
import { server } from "vitest/browser";

import * as Audit from "../../../../src/Audit.ts";
import { afterFrames, audit, audited, element, reducedMotion, render } from "../fixture.ts";

layer(audited, { buildPerTest: true })("motion", (it) => {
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

  // A script's animation fires no event the recorder logs: the rule reads it while it runs.
  it.effect.runIf(reducedMotion)(
    "reports a script's animation that moves, and not one that fades",
    () =>
      Effect.gen(function* () {
        render(`<div id="slide">Slide</div><div id="fade">Fade</div>`);
        element("#slide").animate([{ translate: "0px" }, { translate: "200px" }], {
          duration: 1000,
          iterations: Number.POSITIVE_INFINITY,
        });
        element("#fade").animate([{ opacity: 1 }, { opacity: 0.5 }], {
          duration: 1000,
          iterations: Number.POSITIVE_INFINITY,
        });

        const found = (yield* Audit.run({ rules: ["Motion"] })).flatMap((finding) =>
          Audit.Finding.guards.Motion(finding)
            ? [{ at: finding.at, property: finding.property, reason: finding.reason }]
            : [],
        );

        expect(found).toEqual([
          {
            at: 'div#slide "Slide"',
            property: "translate",
            reason: Audit.MotionReason.cases.Scripted.make({}),
          },
        ]);
      }),
  );

  // Each test builds the layer, and with it a recorder and a log of its own.
  it.effect.runIf(reducedMotion)(
    "reports an element that took the place of a removed one, and a remounted one once",
    () =>
      Effect.gen(function* () {
        const durations = Effect.map(Audit.run({ rules: ["Motion"] }), (findings) =>
          findings.flatMap((finding) =>
            Audit.Finding.guards.Motion(finding) ? [finding.duration] : [],
          ),
        );

        // Long enough that a busy machine sees each still running when its event arrives: the
        // recorder logs no animation that ended by then.
        const css = `<style>@keyframes slide { from { transform: translateX(20px) } } button { animation: slide 400ms } button + button { animation-duration: 600ms }</style>`;
        render(`${css}<div id="list"><button>One</button><button>Two</button></div>`);
        yield* Effect.promise(() => afterFrames(8));
        // The second is now the first of its siblings, as the removed one was when it moved.
        element("#list button").remove();
        expect(yield* durations).toEqual([400, 600]);

        render(`${css}<div id="again"><button>One</button></div>`);
        yield* Effect.promise(() => afterFrames(8));
        element("#again button").replaceWith(element("#again button").cloneNode(true));
        yield* Effect.promise(() => afterFrames(8));
        expect(yield* durations).toEqual([400]);
      }),
  );

  it.effect.runIf(reducedMotion)("moves a panel and runs no audit", () =>
    Effect.gen(function* () {
      scaleIn();
      // The recorder logs the transition when it starts, a frame later.
      yield* Effect.promise(() => afterFrames(2));
    }),
  );

  it.effect.runIf(reducedMotion)("does not report the motion of an earlier test", () =>
    Effect.gen(function* () {
      render("<p>Still</p>");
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

  // Firefox and WebKit read the ends as written.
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
            message: `div#panel "Body" moved (grid-template-rows${server.browser === "chromium" ? "" : " 0fr → 1fr"}, 200ms) under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.`,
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

describe.runIf(reducedMotion)("under reduced motion", () => {
  layer(audited, { buildPerTest: true })("motion, of shadows and filters", (it) => {
    // A box whose `property` goes from `from` to `to` over 300ms.
    const changed = (property: string, from: string, to: string) => {
      render(
        `<div id="glow" style="transition: ${property} 300ms; ${property}: ${from}">Glow</div>`,
      );
      const glow = element("#glow");
      glow.getBoundingClientRect();
      glow.style.setProperty(property, to);
    };

    const moved = Effect.map(audit({ rules: ["Motion"] }), (findings) =>
      findings.map(({ rule, at }) => ({ rule, at })),
    );

    // WCAG 2.3.3's motion animation leaves out changes of color and blurring.
    it.effect.each([
      {
        change: "a shadow's color",
        property: "box-shadow",
        from: "0 0 0 2px #fff",
        to: "0 0 0 2px #00f",
      },
      { change: "a shadow's blur", property: "box-shadow", from: "0 0 0 #000", to: "0 0 8px #000" },
      { change: "a blur", property: "filter", from: "blur(0px)", to: "blur(4px)" },
      {
        change: "a text shadow's color",
        property: "text-shadow",
        from: "1px 1px #fff",
        to: "1px 1px #000",
      },
    ])("passes $change", ({ property, from, to }) =>
      Effect.gen(function* () {
        changed(property, from, to);
        yield* Effect.promise(() => afterFrames(3));

        expect(yield* moved).toEqual([]);
      }),
    );

    it.effect.each([
      {
        change: "a shadow's offset",
        property: "box-shadow",
        from: "0 0 0 #000",
        to: "0 8px 0 #000",
      },
      {
        change: "a shadow's spread",
        property: "box-shadow",
        from: "0 0 0 0 #000",
        to: "0 0 0 6px #000",
      },
      {
        change: "a drop shadow's offset",
        property: "filter",
        from: "drop-shadow(0px 0px 0px #000)",
        to: "drop-shadow(0px 8px 0px #000)",
      },
    ])("reports $change", ({ property, from, to }) =>
      Effect.gen(function* () {
        changed(property, from, to);
        yield* Effect.promise(() => afterFrames(3));

        expect(yield* moved).toEqual([{ rule: "Motion", at: 'div#glow "Glow"' }]);
      }),
    );
  });
});
