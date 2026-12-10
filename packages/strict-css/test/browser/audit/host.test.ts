// The Vitest host and what a test meets of it: typed findings, AuditFailed, Defaults, the
// motion recorder's lifetime and the refusals of a run that cannot know what moved.

import { it, layer } from "@effect/vitest";
import { Effect, Exit, Layer, Scope } from "effect";
import { describe, expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { channel } from "../../../src/internal/audit/page/recorder.ts";
import { afterFrames, audit, element, forcedColors, reducedMotion, render } from "./fixture.ts";

const faint = `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #c8c8c8; background: #fff"></button></div>`;

const field = `<div class="own-colors"><input id="name" aria-label="Name" style="height: 44px; border: 1px solid #e5e5e5; background: #f2f2f2"></div>`;

// A panel that scales into place; the recorder logs it a frame later.
const scaleIn = Effect.gen(function* () {
  render(`<div id="panel" style="transition: scale 150ms; scale: 0.96">Panel</div>`);
  const panel = element("#panel");
  panel.getBoundingClientRect();
  panel.style.scale = "1";
  yield* Effect.promise(() => afterFrames(2));
});

layer(Audit.layerVitest, { buildPerTest: true })("findings", (it) => {
  it.effect("are instances of their classes, with the measures beside the message", () =>
    Effect.gen(function* () {
      render(faint);
      const findings = yield* Audit.run();
      const [edge] = findings;

      expect(findings).toHaveLength(1);
      expect(edge).toBeInstanceOf(Audit.Edge);
      expect(edge).toEqual(
        new Audit.Edge({
          at: 'button#terms "Terms"',
          pseudo: null,
          wcag: ["1.4.11"],
          part: "control",
          reason: Audit.EdgeReason.cases.LowContrast.make({
            contrast: 1.6730922959950039,
            required: 3,
            edge: "#c8c8c8",
            surface: "#ffffff",
            by: "border",
          }),
          message:
            'button#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
        }),
      );
      expect(findings.filter(Audit.is(["Target"]))).toEqual([]);
    }),
  );

  it.effect("fail check with AuditFailed carrying the findings run gives", () =>
    Effect.gen(function* () {
      render(faint);
      const found = yield* Audit.run();
      const failed = yield* Effect.flip(Audit.check());

      expect(failed).toBeInstanceOf(Audit.AuditFailed);
      expect(failed).toEqual(new Audit.AuditFailed({ findings: found }));
      expect(failed.message).toBe(found.map(({ message }) => message).join("\n"));
    }),
  );

  it.effect("let check pass where there are none", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors"><button>Save</button></div>`);

      expect(yield* Effect.exit(Audit.check())).toEqual(Exit.void);
    }),
  );

  it.effect("are the same for two runs at once as for two in turn", () =>
    Effect.gen(function* () {
      render(
        `${faint}<button id="add" style="width: 16px; height: 16px; min-width: 0; min-height: 0; margin: 24px; padding: 0; border: 0">+</button>`,
      );
      const inTurn = [yield* audit(), yield* audit()];
      const atOnce = yield* Effect.all([audit(), audit()], { concurrency: 2 });

      expect(inTurn[0]).toHaveLength(2);
      expect(atOnce).toEqual(inTurn);
    }),
  );
});

// A field that rests at a hairline on a fill of its own, as a preset names it.
layer(Layer.mergeAll(Audit.layerVitest, Audit.layerDefaults({ hairline: "input" })), {
  buildPerTest: true,
})("Defaults", (it) => {
  // Forced colors drop a field's fill, so there `hairline` asks for a 3:1 edge.
  it.effect.runIf(!forcedColors)("start every run, and a call's options merge over them", () =>
    Effect.gen(function* () {
      render(field);

      expect(yield* audit()).toEqual([]);
      // `root` is the call's; the preset's `hairline` stays.
      expect(yield* audit({ root: "#name" })).toEqual([]);
    }),
  );
});

layer(Audit.layerVitest, { buildPerTest: true })("without Defaults", (it) => {
  it.effect("the same field is held to a 3:1 edge", () =>
    Effect.gen(function* () {
      render(field);

      expect((yield* audit()).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Edge", at: 'input#name "Name"' },
      ]);
    }),
  );
});

describe.runIf(reducedMotion)("the motion recorder", () => {
  it.effect("is refused when the layer is built after a transition ran", () =>
    Effect.gen(function* () {
      yield* scaleIn;

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(Audit.layerVitest)));

      expect(error.reason).toEqual(
        // The first element in scope drawn before the recorder: the fixture around the panel.
        Audit.AuditErrorReason.cases.MotionUnrecorded.make({
          by: "startedLate",
          at: 'div "Panel"',
        }),
      );
    }),
  );

  it.effect("finds the transition when the layer is built before it", () =>
    Effect.gen(function* () {
      const findings = yield* Effect.gen(function* () {
        yield* scaleIn;

        return yield* audit();
      }).pipe(Effect.provide(Audit.layerVitest));

      expect(findings.map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Motion", at: 'div#panel "Panel"' },
      ]);
    }),
  );

  it.effect("fails a run after the layer's scope closed with notRunning", () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const host = yield* Layer.buildWithScope(Audit.layerVitest, scope);
      yield* Scope.close(scope, Exit.void);
      render(faint);

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provideContext(host)));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.MotionUnrecorded.make({ by: "notRunning", at: null }),
      );
    }),
  );

  it.effect("fails a run with documentReplaced when its listeners are gone", () =>
    Effect.gen(function* () {
      // As document.open() leaves it: the recorder hears nothing on the window.
      const deaf = (event: Event) => {
        event.stopImmediatePropagation();
      };

      yield* Effect.acquireRelease(
        Effect.sync(() => {
          window.addEventListener(channel, deaf, true);
        }),
        () =>
          Effect.sync(() => {
            window.removeEventListener(channel, deaf, true);
          }),
      );
      render(faint);

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(Audit.layerVitest)));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.MotionUnrecorded.make({ by: "documentReplaced", at: null }),
      );
    }),
  );

  it.effect("is shared by two layers in one page, and runs while either holds it", () =>
    Effect.gen(function* () {
      const outer = yield* Scope.make();
      const host = yield* Layer.buildWithScope(Audit.layerVitest, outer);

      // A second layer, as a nested scope: its close leaves the outer one's recorder running.
      yield* Effect.scoped(Layer.buildWithScope(Audit.layerVitest, yield* Effect.scope));
      yield* scaleIn;
      const findings = yield* audit().pipe(Effect.provideContext(host));
      yield* Scope.close(outer, Exit.void);

      expect(findings.map(({ rule }) => rule)).toEqual(["Motion"]);
    }),
  );
});
