// The Vitest host and what a test meets of it: typed findings, AuditFailed, Defaults, the
// motion recorder's lifetime and the refusals of a run that cannot know what moved.

import { it, layer } from "@effect/vitest";
import { Effect, Exit, Layer, Predicate, Scope } from "effect";
import { describe, expect } from "vitest";
import { page, server } from "vitest/browser";

import * as Audit from "../../../../src/Audit.ts";
import { channel } from "../../../../src/internal/audit/page/recorder.ts";
import {
  afterFrames,
  audit,
  audited,
  element,
  forcedColors,
  reducedMotion,
  render,
  unread,
} from "../fixture.ts";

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

it.effect("distinguishes a scrollable region from page overflow", () =>
  Effect.gen(function* () {
    render('<div id="region" style="overflow:auto"><div style="width:150vw">Table</div></div>');
    const contained = yield* Audit.layout;
    expect(contained.overflowX).toBe(0);

    element("#region").style.overflow = "visible";
    const exposed = yield* Audit.layout;
    expect(exposed.overflowX).toBeGreaterThan(0);
  }).pipe(Effect.provide(Audit.layerVitest(page))),
);

// `tabs` and `toggleGroup` return `GroupOptions`, whose type does not say whether the group is
// driven, so the types leave this refusal to the run. The groups have a fault or no root, which the
// check finds at rest: the missing driver has to be reported before it.
it.effect("checks a group at rest and refuses to drive it", () =>
  Effect.gen(function* () {
    render(
      '<div id="bar" style="display: flex; gap: 8px"><button>A</button><button>B</button></div>',
    );
    const group = { root: "#bar", items: "button", axis: "row", gap: 8 } as const;
    yield* Audit.checkGroup(group);

    const faulty = { ...group, gap: 2 };
    const measured = yield* Effect.flip(Audit.checkGroup(faulty));
    expect(measured._tag).toBe("GeometryFailed");

    const missing = { ...group, root: "#missing" };
    const unfound = yield* Effect.flip(Audit.checkGroup(missing));
    expect(unfound.message).toContain("Expected one #missing, found 0");

    const driven: ReadonlyArray<Audit.GroupOptions> = [
      { ...faulty, states: "all" },
      { ...faulty, states: "all", pointer: "touch", clickOutcome: "press" },
      { ...missing, states: "all" },
      { ...faulty, sequence: [{ hover: "#bar > button" }] },
    ];

    for (const options of driven) {
      const refused = yield* Effect.flip(Audit.checkGroup(options));

      expect(Predicate.isTagged(refused, "AuditError") && refused.reason._tag).toBe(
        "InvalidOption",
      );
      expect(refused.message).toContain("requires Audit.Driver from Audit.layerPlaywright(page)");
    }
  }).pipe(Effect.provide(Audit.layerVitest(page))),
);

// `checkControls` takes its groups as `GroupOptions`, so its type refuses no driven one. The fault
// of the driven group must not hide the missing driver.
it.effect("refuses to drive a declared group of checkControls", () =>
  Effect.gen(function* () {
    render(
      '<div id="bar" style="display: flex; gap: 8px"><button>A</button><button>B</button></div>',
    );
    const group = { root: "#bar", items: "button", axis: "row", gap: 8 } as const;
    yield* Audit.checkControls({ root: "body", groups: [group] });

    const driven: Audit.GroupOptions = {
      ...group,
      gap: 2,
      sequence: [{ hover: "#bar > button" }],
    };

    const refused = yield* Effect.flip(
      Audit.checkControls({ root: "body", groups: [group, driven] }),
    );

    expect(Predicate.isTagged(refused, "AuditError") && refused.reason._tag).toBe("InvalidOption");
    expect(refused.message).toContain("requires Audit.Driver from Audit.layerPlaywright(page)");
  }).pipe(Effect.provide(Audit.layerVitest(page))),
);

it.effect("checks where an action leaves the focus", () =>
  Effect.gen(function* () {
    render('<h2 id="title" tabindex="-1">Members</h2><button id="remove">Remove Ada</button>');
    const button = element("#remove");
    button.focus();
    yield* Audit.checkFocusKept(Effect.sync(() => element("#title").focus()));

    button.focus();
    const lost = yield* Effect.flip(Audit.checkFocusKept(Effect.sync(() => button.remove())));
    expect(lost.message).toBe(
      'KeyboardNavigation (keyboard) button#remove "Remove Ada": the focus is on nothing after the action. This element was last seen with it and is no longer on the page',
    );
  }).pipe(Effect.provide(Audit.layerVitest(page))),
);

layer(audited, { buildPerTest: true })("findings", (it) => {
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
      expect(findings.filter(Audit.Finding.guards.Target)).toEqual([]);
      expect(findings.filter(Audit.Finding.isAnyOf(["Edge", "Target"]))).toEqual([edge]);
    }),
  );

  it.effect("fail check with AuditFailed carrying the findings run gives", () =>
    Effect.gen(function* () {
      render(faint);
      const found = yield* Audit.run();
      const failed = yield* Effect.flip(Audit.check());

      expect(failed).toBeInstanceOf(Audit.AuditFailed);
      const because = "the seeded pages draw with no style module of a build";

      // Where the test was, as it reruns, and what the browser emulated, read in the page.
      const page = {
        where: `test/browser/audit/varied/host.test.ts, Vitest instance ${server.config.name}`,
        scheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        forcedColors: matchMedia("(forced-colors: active)").matches,
        pointer: matchMedia("(pointer: coarse)").matches ? "coarse" : "fine",
        width: window.innerWidth,
        height: window.innerHeight,
      } as const;

      expect(failed).toEqual(new Audit.AuditFailed({ findings: found, unchecked: because, page }));

      // The page, every message, and what was left unchecked, so a reader sees it.
      const emulated = [
        page.scheme,
        ...(page.reducedMotion ? ["reduced motion"] : []),
        ...(page.forcedColors ? ["forced colors"] : []),
        `${page.pointer} pointer`,
        `${page.width}×${page.height}px`,
      ].join(", ");

      expect(failed.message).toBe(
        [
          `${page.where} (${emulated}):`,
          ...found.map(({ message }) => message),
          `The build's statements were not checked: ${because}`,
        ].join("\n"),
      );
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
layer(Layer.mergeAll(Audit.layerVitest(page, { defaults: [{ hairline: "input" }] }), unread), {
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

// A preset, and an app's own defaults that exclude a faint checkbox: both hold when the host is
// given both, beside a host given each alone.
const preset: Audit.Options = { hairline: "input" };

const own: Audit.Options = { exclude: "#outside" };

const both = `${field}<div id="outside">${faint}</div>`;

const atOf = Effect.map(audit({ rules: ["Edge"] }), (findings) => findings.map(({ at }) => at));

const hosted = (defaults: ReadonlyArray<Audit.Options>) =>
  Layer.mergeAll(Audit.layerVitest(page, { defaults }), unread);

layer(hosted([preset, own]), { buildPerTest: true })("Defaults given together", (it) => {
  it.effect.runIf(!forcedColors)("hold the preset and the app's own", () =>
    Effect.gen(function* () {
      render(both);

      expect(yield* atOf).toEqual([]);
    }),
  );

  it.effect.runIf(!forcedColors)("are replaced for one effect by Effect.provideService", () =>
    Effect.gen(function* () {
      render(both);

      expect(yield* atOf.pipe(Effect.provideService(Audit.Defaults, own))).toEqual([
        'input#name "Name"',
      ]);
    }),
  );
});

layer(hosted([preset]), { buildPerTest: true })("the preset alone", (it) => {
  it.effect.runIf(!forcedColors)("leaves the checkbox the app excludes", () =>
    Effect.gen(function* () {
      render(both);

      expect(yield* atOf).toEqual(['button#terms "Terms"']);
    }),
  );
});

layer(hosted([own]), { buildPerTest: true })("the app's own alone", (it) => {
  it.effect.runIf(!forcedColors)("leaves the field the preset names", () =>
    Effect.gen(function* () {
      render(both);

      expect(yield* atOf).toEqual(['input#name "Name"']);
    }),
  );
});

layer(audited, { buildPerTest: true })("without Defaults", (it) => {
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

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(audited)));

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
      }).pipe(Effect.provide(audited));

      expect(findings.map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Motion", at: 'div#panel "Panel"' },
      ]);
    }),
  );

  it.effect("fails a run after the layer's scope closed with notRunning", () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const host = yield* Layer.buildWithScope(audited, scope);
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

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(audited)));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.MotionUnrecorded.make({ by: "documentReplaced", at: null }),
      );
    }),
  );

  it.effect("keeps running for the host that serves the page when a second host is refused", () =>
    Effect.gen(function* () {
      const outer = yield* Scope.make();
      const host = yield* Layer.buildWithScope(audited, outer);

      // A second layer, as a nested scope: refused, and its close leaves the first's recorder
      // running.
      const second = yield* Effect.scoped(
        Layer.buildWithScope(Audit.layerVitest(page), yield* Effect.scope),
      ).pipe(Effect.flip);

      yield* scaleIn;
      const findings = yield* audit().pipe(Effect.provideContext(host));
      yield* Scope.close(outer, Exit.void);

      expect(second.reason).toEqual(
        Audit.AuditErrorReason.cases.SecondHost.make({ host: "vitest" }),
      );
      expect(findings.map(({ rule }) => rule)).toEqual(["Motion"]);
    }),
  );
});

// Two hosts merged, as two READMEs' examples pasted together give: the second would replace
// the first's defaults, a preset among them, so it is refused.
describe("two hosts for one page", () => {
  it.effect(
    "fail with SecondHost, merged or nested, and a host serves again once the first closed",
    () =>
      Effect.gen(function* () {
        const merged = Layer.mergeAll(
          Audit.layerVitest(page, { defaults: [{ exclude: "#a" }] }),
          Audit.layerVitest(page, { defaults: [{ exclude: "#b" }] }),
          unread,
        );

        const refused = yield* Effect.scoped(Layer.build(merged)).pipe(Effect.flip);

        expect(refused.reason).toEqual(
          Audit.AuditErrorReason.cases.SecondHost.make({ host: "vitest" }),
        );
        expect(refused.message).toBe(
          "A second Vitest host layer was built for a page another host layer already serves. One host serves a page: build one layer, and give it every option all runs share in one list, defaults: [preset, own].",
        );

        // The refused pair released what it held: one host serves the page now.
        render(faint);
        const findings = yield* audit({ rules: ["Edge"] }).pipe(Effect.provide(audited));

        expect(findings.map(({ rule }) => rule)).toEqual(["Edge"]);
      }),
  );
});

// A host whose screenshots answer bytes that are no image: the run fails, and says so in one
// sentence of its own.
describe("screenshots", () => {
  it.effect("fail a run that needs pixels with PixelsFailed when the image does not decode", () =>
    Effect.gen(function* () {
      render(
        `<div style="background: linear-gradient(#000, #000); padding: 20px; forced-color-adjust: none"><input id="name" aria-label="Name" style="height: 44px; border: 4px solid #333"></div>`,
      );

      const garbage: Audit.VitestPage = { screenshot: () => Promise.resolve(btoa("no image")) };

      const error = yield* Audit.run({ rules: ["Edge"] }).pipe(
        Effect.provide(Layer.mergeAll(Audit.layerVitest(garbage), unread)),
        Effect.flip,
      );

      expect(Audit.AuditErrorReason.guards.PixelsFailed(error.reason)).toBe(true);
      expect(error.message).toMatch(
        /^The page could not read its pixels through the Vitest host: [^\n]*[^.]\. The audit reads them where computed styles give no color, as over an image or a gradient, and to see what focus changes\.$/,
      );
    }),
  );

  // A host whose screenshot is an image smaller than the viewport it was asked for: a point of
  // the viewport would read a pixel of another place.
  it.effect("fail a run that needs pixels with PixelsFailed when the image is too small", () =>
    Effect.gen(function* () {
      render(
        `<div style="background: linear-gradient(#000, #000); padding: 20px; forced-color-adjust: none"><input id="name" aria-label="Name" style="height: 44px; border: 4px solid #333"></div>`,
      );

      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const [, png = ""] = canvas.toDataURL("image/png").split(",");
      const small: Audit.VitestPage = { screenshot: () => Promise.resolve(png) };

      const error = yield* Audit.run({ rules: ["Edge"] }).pipe(
        Effect.provide(Layer.mergeAll(Audit.layerVitest(small), unread)),
        Effect.flip,
      );

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.PixelsFailed.make({
          host: "vitest",
          issue: `the screenshot of ${Math.floor(visualViewport?.width ?? 0)}×${Math.floor(visualViewport?.height ?? 0)} CSS px measures 1×1`,
        }),
      );
    }),
  );
});
