// A run as a whole: settling, scope, and what a run leaves behind.
import { layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import * as Audit from "../../../src/Audit.ts";
import { afterFrames, audit, audited, element, render, unread } from "./fixture.ts";

layer(audited, { buildPerTest: true })("settling", (it) => {
  const faint = `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #c8c8c8"></button></div>`;

  it.effect("waits until no element carries data-starting-style or data-ending-style", () =>
    Effect.gen(function* () {
      render(
        `<div id="panel" data-starting-style>${faint}</div><div id="leaving" data-ending-style></div>`,
      );

      void afterFrames(5).then(() => {
        element("#panel").removeAttribute("data-starting-style");
      });

      void afterFrames(10).then(() => {
        element("#terms").style.borderColor = "#000";
        element("#leaving").removeAttribute("data-ending-style");
      });

      expect(yield* audit({ settling: ["data-starting-style", "data-ending-style"] })).toEqual([]);
    }),
  );

  it.effect("waits for a results panel to expand after its first resize observation", () =>
    Effect.gen(function* () {
      render(
        `<div id="results" style="height:0;overflow:hidden;transition:height 100ms"><button>Result</button></div>`,
      );
      const results = element("#results");
      const button = element("#results button");

      const observer = new ResizeObserver(() => {
        results.style.height = button.offsetHeight + "px";
      });

      observer.observe(button);

      try {
        expect(yield* audit({ rules: ["Target"] })).toEqual([]);
        expect(results.offsetHeight).toBeGreaterThanOrEqual(button.offsetHeight);
      } finally {
        observer.disconnect();
      }
    }),
  );

  it.effect("waits for finite animations and not for infinite ones", () =>
    Effect.gen(function* () {
      render(`<style>
      @keyframes darken { from { border-color: #c8c8c8; } to { border-color: #000; } }
      @keyframes pulse { from { opacity: 1; } to { opacity: 0.5; } }
    </style>${faint}<div style="animation: pulse 1s infinite">Loading</div>`);
      element("#terms").style.animation = "darken 300ms forwards";

      expect(yield* audit()).toEqual([]);
    }),
  );

  // Round keys1: Firefox reported an animation on a scroll timeline as running, and every run
  // failed with NotSettled.
  it.effect("does not wait for an animation on a scroll or a view timeline", () =>
    Effect.gen(function* () {
      render(`<style>
      @keyframes ink { from { color: #000; } to { color: #222; } }
      .scrolled { animation: ink 1s linear both; animation-timeline: scroll(); }
      .viewed { animation: ink 1s linear both; animation-timeline: view(); }
    </style><p class="scrolled">Scrolled</p><p class="viewed">Viewed</p>`);

      expect(yield* audit({ rules: ["Motion"] })).toEqual([]);
    }),
  );

  // effect/ui/kit keeps data-starting-style on a closed panel with `hiddenUntilFound`, as the
  // look a find-in-page reveal starts from.
  it.effect("does not wait for a panel that is hidden until found", () =>
    Effect.gen(function* () {
      render(
        `<p>Question</p><div id="answer" hidden="until-found" data-starting-style>${faint}</div>`,
      );

      expect(yield* audit({ settling: ["data-starting-style", "data-ending-style"] })).toEqual([]);
    }),
  );

  it.effect(
    "fails with NotSettled when an element still carries a settling attribute after 5s",
    () =>
      Effect.gen(function* () {
        render(`<div id="panel" data-ending-style>Panel</div>`);

        const error = yield* Effect.flip(
          Audit.run({ settling: ["data-starting-style", "data-ending-style"] }),
        );

        expect(error.reason).toEqual(
          Audit.AuditErrorReason.cases.NotSettled.make({
            at: 'div#panel "Panel"',
            by: "marked",
            attribute: "data-ending-style",
          }),
        );
        expect(error.message).toBe(
          'div#panel "Panel" still carried data-ending-style after 5s, so the audit cannot measure the page at rest. Let finite animations and transitions end, or exclude the element.',
        );
      }),
    10_000,
  );

  it.effect("does not wait for an attribute settling does not name", () =>
    Effect.gen(function* () {
      render(
        `<div id="panel" data-ending-style><div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #c8c8c8; background: #fff"></button></div></div>`,
      );

      expect((yield* audit()).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Edge", at: 'button#terms "Terms"' },
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("scope", (it) => {
  const faint = (id: string) =>
    `<div class="own-colors"><button role="checkbox" aria-checked="false" id="${id}" aria-label="${id}" style="border: 2px solid #c8c8c8; background: #fff"></button></div>`;

  it.effect("checks root and the panels its controls name, wherever they are", () =>
    Effect.gen(function* () {
      render(
        `<div id="app"><button aria-controls="menu" aria-expanded="true">Menu</button></div><div id="menu">${faint("inside")}</div>${faint("outside")}`,
      );

      expect((yield* audit({ root: "#app" })).map(({ at }) => at)).toEqual([
        'button#inside "inside"',
      ]);
    }),
  );

  it.effect("skips excluded subtrees, which still cover what lies under them", () =>
    Effect.gen(function* () {
      render(
        `<div id="payment" data-ending-style style="position: fixed; inset: 0 0 auto; height: 120px; background: #fff; z-index: 1">${faint("card")}</div><button id="save" style="position: absolute; top: 40px">Save</button>`,
      );

      expect(
        yield* audit({
          exclude: "#payment",
          level: "AA",
          settling: ["data-starting-style", "data-ending-style"],
        }),
      ).toEqual([expect.objectContaining({ rule: "Focus", at: 'button#save "Save"' })]);
    }),
  );

  // How effect/ui/kit hides the input it adds to a NumberField or an OTPField for the form.
  const clippedAway =
    "position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0";

  const formValue = (attributes: string, style: string) =>
    `<div class="own-colors"><input id="amount" name="amount" value="3" ${attributes} style="${style}"></div>`;

  it.effect("skips an input clipped to a pixel that neither Tab nor a screen reader reaches", () =>
    Effect.gen(function* () {
      render(formValue('tabindex="-1" aria-hidden="true"', clippedAway));

      expect(yield* audit()).toEqual([]);
    }),
  );

  // Each of the three alone leaves an input that someone sees, tabs to or hears of.
  it.effect.each([
    { name: "out of the tab order alone", attributes: 'tabindex="-1"', style: clippedAway },
    {
      name: "hidden from screen readers alone",
      attributes: 'aria-hidden="true"',
      style: clippedAway,
    },
    {
      name: "that shows, whatever its attributes",
      attributes: 'tabindex="-1" aria-hidden="true"',
      style: "border: 1px solid #c8c8c8; background: #fff",
    },
  ])("checks an input $name", ({ attributes, style }) =>
    Effect.gen(function* () {
      render(formValue(attributes, style));

      expect((yield* audit()).map(({ rule, at }) => `${rule} ${at}`)).toContain(
        "Edge input#amount",
      );
    }),
  );

  it.effect("fails with RootNotFound when root matches nothing", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(Audit.run({ root: "#missing" }));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.RootNotFound.make({ root: "#missing" }),
      );
      expect(error.message).toBe(
        'No element matches the root "#missing". Pass the selector of an element on the page, or leave root out to check the whole body.',
      );
    }),
  );
});

layer(audited, { buildPerTest: true })("what a run leaves behind", (it) => {
  it.effect("keeps focus events from the page and restores focus, scroll and stylesheets", () =>
    Effect.gen(function* () {
      render(`
      <input id="name" aria-label="Name" style="height: 44px; border: 1px solid #767676">
      <div id="scroller" style="height: 100px; overflow: auto; padding: 6px; scroll-padding: 6px"><div style="height: 1000px"></div><button>Far</button></div>
      <div style="height: 3000px"></div>
    `);
      const scroller = element("#scroller");
      yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).click());
      scroller.scrollTop = 120;
      window.scrollTo({ top: 200, behavior: "instant" });
      const sheets = [...document.adoptedStyleSheets];
      const heard: Array<string> = [];

      for (const type of ["focus", "blur", "focusin", "focusout"]) {
        document.addEventListener(type, () => heard.push(type), true);
      }

      expect(yield* audit()).toEqual([]);
      expect({
        heard,
        focused: document.activeElement?.id,
        scrollerTop: scroller.scrollTop,
        pageTop: scrollY,
        sheets: document.adoptedStyleSheets,
      }).toEqual({ heard: [], focused: "name", scrollerTop: 120, pageTop: 200, sheets });
    }),
  );
});

layer(audited, { buildPerTest: true })("the still phase", (it) => {
  // A frame callback that notes a button focused when it runs.
  const watchFrames = () => {
    const seen: Array<string> = [];
    const state = { on: true };

    const watch = () => {
      const active = document.activeElement;

      if (active instanceof HTMLButtonElement) seen.push(active.id);

      if (state.on) requestAnimationFrame(watch);
    };

    requestAnimationFrame(watch);

    return {
      seen,
      stop: () => {
        state.on = false;
      },
    };
  };

  // More elements than one scheduler budget of operations: each is focused, read and blurred.
  it.effect(
    "runs in one task: no frame sees an element it focused",
    () =>
      Effect.gen(function* () {
        render(
          Array.from(
            { length: 3000 },
            (_, index) => `<button id="b${index}">${index}</button>`,
          ).join(""),
        );
        yield* Effect.promise(() => afterFrames(1));
        const frames = watchFrames();

        expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
        yield* Effect.promise(() => afterFrames(1));
        frames.stop();

        expect(frames.seen).toEqual([]);
      }),
    60_000,
  );

  it.effect("the watch sees a button focused across a frame", () =>
    Effect.gen(function* () {
      render(`<button id="held">Held</button>`);
      const frames = watchFrames();
      element("#held").focus();
      yield* Effect.promise(() => afterFrames(2));
      frames.stop();
      element("#held").blur();

      expect(frames.seen).toContain("held");
    }),
  );
});

layer(audited, { buildPerTest: true })("options the audit cannot use", (it) => {
  const reasonOf = (options: Audit.Options) =>
    Effect.map(Effect.flip(Audit.run(options)), (error) => error.reason);

  it.effect.each([
    { option: "root", options: { root: "##seeded" }, value: '"##seeded"' },
    { option: "exclude", options: { exclude: "##cut" }, value: '"##cut"' },
    { option: "hairline", options: { hairline: "input[" }, value: '"input["' },
    {
      option: "inline.sometimes",
      options: { inline: { sometimes: { "[role=": ["display"] as const } } },
      value: '"[role="',
    },
  ])(
    "fails with InvalidOption for a selector of $option that does not parse",
    ({ option, options, value }) =>
      Effect.gen(function* () {
        render("<p>Text</p>");

        expect(yield* reasonOf(options)).toEqual(
          Audit.AuditErrorReason.cases.InvalidOption.make({
            option,
            value,
            expected: "a selector this browser parses",
          }),
        );
      }),
  );

  it.effect("fails with InvalidOption for a selector where settling takes an attribute name", () =>
    Effect.gen(function* () {
      render("<p>Text</p>");
      const error = yield* Effect.flip(Audit.run({ settling: ["[data-entering]"] }));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.InvalidOption.make({
          option: "settling",
          value: '["[data-entering]"]',
          expected: "a list of attribute names, such as data-entering, with no brackets",
        }),
      );
      expect(error.message).toBe(
        'The option settling is ["[data-entering]"], where the audit expects a list of attribute names, such as data-entering, with no brackets.',
      );
    }),
  );

  it.effect("fails with InvalidOption, not a defect, for a rule the types refuse", () =>
    Effect.gen(function* () {
      render("<p>Text</p>");
      // Options read from data, which the types cannot see.
      const options: Audit.Options = {};
      Reflect.set(options, "rules", ["Unmeasured"]);

      expect(yield* reasonOf(options)).toEqual(
        Audit.AuditErrorReason.cases.InvalidOption.make({
          option: "rules",
          value: '["Unmeasured"]',
          expected:
            "one or more rule names: Edge, Focus, Target, Reflow, Clipped, Motion, State, Inline, Statement, Nesting, Flashes. Unmeasured findings come of Edge, Focus, Nesting and Flashes",
        }),
      );
    }),
  );

  // A page with two undersized buttons: an empty list of rules would run none and pass it.
  it.effect.each([
    {
      option: "rules",
      value: "[]",
      expected:
        "one or more rule names: Edge, Focus, Target, Reflow, Clipped, Motion, State, Inline, Statement, Nesting, Flashes. Unmeasured findings come of Edge, Focus, Nesting and Flashes",
      set: (options: Audit.Options) => Reflect.set(options, "rules", []),
    },
    {
      option: "checkedByEye",
      value: '{"#a":[]}',
      expected: '{ [selector]: one or more of "edge", "mark", "focus", "text" and "flashes" }',
      set: (options: Audit.Options) => Reflect.set(options, "checkedByEye", { "#a": [] }),
    },
  ])("fails with InvalidOption for an empty list of $option", ({ option, value, expected, set }) =>
    Effect.gen(function* () {
      render(
        `<button id="a" style="min-width: 0; min-height: 0; width: 12px; height: 12px"></button><button style="min-width: 0; min-height: 0; width: 12px; height: 12px"></button>`,
      );
      const options: Audit.Options = {};
      set(options);

      expect(yield* reasonOf(options)).toEqual(
        Audit.AuditErrorReason.cases.InvalidOption.make({ option, value, expected }),
      );
    }),
  );

  it.effect("fails with MatchesNothing for a selector of the call's exclude", () =>
    Effect.gen(function* () {
      render(`<p id="cut">Text</p>`);

      expect(yield* reasonOf({ exclude: "#cut, #cutt" })).toEqual(
        Audit.AuditErrorReason.cases.MatchesNothing.make({ option: "exclude", selector: "#cutt" }),
      );
      expect(yield* audit({ exclude: "#cut" })).toEqual([]);
    }),
  );

  it.effect("fails with MatchesNothing for a key of the call's checkedByEye", () =>
    Effect.gen(function* () {
      render(`<p id="hero">Text</p>`);

      expect(yield* reasonOf({ checkedByEye: { "#hreo": ["edge"] } })).toEqual(
        Audit.AuditErrorReason.cases.MatchesNothing.make({
          option: "checkedByEye",
          selector: "#hreo",
        }),
      );
      expect(yield* audit({ checkedByEye: { "#hero": ["edge"] } })).toEqual([]);
    }),
  );

  it.effect.each([
    { page: "an empty root", html: `<div id="app"></div>`, options: { root: "#app" } },
    {
      page: "a root whose content does not display",
      html: `<div id="app"><p style="display: none">Text</p></div>`,
      options: { root: "#app" },
    },
    {
      page: "a root whose content is all excluded",
      html: `<div id="app"><div id="content"><button>Save</button> Text</div></div>`,
      options: { root: "#app", exclude: "#content" },
    },
  ])("fails with NothingRendered for $page", ({ html, options }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* reasonOf(options)).toEqual(
        Audit.AuditErrorReason.cases.NothingRendered.make({ root: "#app" }),
      );
    }),
  );

  it.effect("fails with NothingRendered for a body that holds no element", () =>
    Effect.gen(function* () {
      // The body as a test that forgot to mount leaves it: what the runner put there is set
      // aside for the run, and put back.
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const held = document.createDocumentFragment();
          held.append(...document.body.childNodes);

          return held;
        }),
        (held) =>
          Effect.sync(() => {
            document.body.append(held);
          }),
      );

      expect(yield* reasonOf({})).toEqual(
        Audit.AuditErrorReason.cases.NothingRendered.make({ root: "body" }),
      );
    }),
  );

  it.effect("passes an app drawn in a shadow root as a fixed layer", () =>
    Effect.gen(function* () {
      const shadow = render(`<div id="app"></div>`)
        .querySelector("#app")
        ?.attachShadow({ mode: "open" });

      if (shadow !== undefined) {
        // oxlint-disable-next-line kit/no-unsafe-html -- mounts the static HTML test fixture
        shadow.innerHTML = `<div style="position: fixed; inset: 0"><p>Shadow</p></div>`;
      }

      expect(yield* audit({ root: "#app" })).toEqual([]);
    }),
  );

  it.effect("passes a root that is a field, which draws itself", () =>
    Effect.gen(function* () {
      render(`<input id="field" aria-label="Name" style="height: 44px">`);

      expect(yield* audit({ root: "#field" })).toEqual([]);
    }),
  );
});

// Defaults whose exclude names what this page lacks: one preset serves every page.
layer(
  Layer.mergeAll(Audit.layerVitest(page, { defaults: [{ exclude: "#payment-frame" }] }), unread),
  {
    buildPerTest: true,
  },
)("an exclude of Defaults", (it) => {
  it.effect("may match nothing", () =>
    Effect.gen(function* () {
      render("<p>Text</p>");

      expect(yield* audit()).toEqual([]);
    }),
  );
});
