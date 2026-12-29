// The Focus rule (WCAG 2.4.7, 1.4.11, 2.4.11, 2.4.13): no change, faint or thin outlines and
// rings, rings on pseudo-elements, a covered element, and an active descendant the app marks; and
// WCAG 2.1.1: a box that scrolls and that the keyboard does not reach.
// What it reads in pixels, a change with no ring or a ring over a gradient, is in
// pixels.test.ts beside these.
import { layer } from "@effect/vitest";
import { Effect, Predicate } from "effect";
import { expect, onTestFinished } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { afterFrames, audit, audited, element, reasons, render } from "./fixture.ts";

layer(audited, { buildPerTest: true })("focus", (it) => {
  it.effect("passes a 2px outline that reaches 3:1", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors"><button>Save</button></div>`);

      expect(yield* audit()).toEqual([]);
    }),
  );

  const unchanged = {
    rule: "Focus",
    at: 'button#save "Save"',
    message:
      'button#save "Save" looks the same under keyboard focus, so keyboard users lose their place (WCAG 2.4.7). Give :focus-visible an outline; a box-shadow vanishes under forced colors.',
  };

  it.effect("reports a control that looks the same under keyboard focus", () =>
    Effect.gen(function* () {
      render(
        `<style>#save:focus-visible { outline: none; }</style><button id="save">Save</button>`,
      );

      expect(yield* audit()).toEqual([unchanged]);
    }),
  );

  // effect/ui/kit's Dialog hides the page behind it so, and takes focus back from it.
  const behind = (hidden: string, modal: string) =>
    `<style>#save:focus-visible { outline: none; }</style><div ${hidden}><button id="save">Save</button></div><div role="dialog" aria-label="Rename" ${modal}><button>Close</button></div>`;

  it.effect.each(["at once", "a frame later"] as const)(
    "passes over a control an open modal hides and takes focus back from %s",
    (when) =>
      Effect.gen(function* () {
        render(behind('aria-hidden="true"', 'aria-modal="true"'));
        const close = element("[aria-modal] button");

        const take = () => {
          if (close instanceof HTMLElement) close.focus();
        };

        element("#save").addEventListener("focus", () => {
          if (when === "at once") take();
          else requestAnimationFrame(take);
        });

        expect(yield* audit()).toEqual([]);
      }),
  );

  const keepingFocus = (id: string, hidden: string) => {
    render(hidden);

    element("[data-behind]").addEventListener("focusin", () => {
      const close = element(id);

      if (close instanceof HTMLElement) close.focus();
    });
  };

  it.effect("passes over a control of a dialog that one opened from it hides", () =>
    Effect.gen(function* () {
      keepingFocus(
        "#inner",
        `<style>#save:focus-visible { outline: none; }</style><div data-behind aria-hidden="true"><div role="dialog" aria-label="Rename" aria-modal="true"><button id="save">Save</button></div></div><div role="dialog" aria-label="Discard" aria-modal="true"><button id="inner">Close</button></div>`,
      );

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("passes over an unavailable day of a grid behind an open modal", () =>
    Effect.gen(function* () {
      keepingFocus(
        "#inner",
        `<style>#day:focus-visible { outline: none; }</style><div data-behind aria-hidden="true"><div role="grid"><div role="row"><div role="gridcell"><button id="day" aria-disabled="true" tabindex="-1">8</button></div></div></div></div><div role="dialog" aria-label="Discard" aria-modal="true"><button id="inner">Close</button></div>`,
      );

      expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  it.effect.each([
    { widget: '<div role="listbox">', role: "option" },
    { widget: '<div role="sizes ListBox">', role: "option" },
    { widget: '<div role="treegrid"><div role="row">', role: "gridcell" },
  ])("reads the ring of an unavailable item out of the tab order in $widget", ({ widget, role }) =>
    Effect.gen(function* () {
      render(
        `<style>#save:focus-visible { outline: none; }</style><div class="own-colors">${widget}<div id="save" role="${role}" tabindex="-1" aria-disabled="true">Large</div></div></div>`,
      );

      expect((yield* audit({ rules: ["Focus"] })).map(({ at }) => at)).toEqual([
        'div#save "Large"',
      ]);
    }),
  );

  it.effect("reports a control behind a modal that drops its focus on the page", () =>
    Effect.gen(function* () {
      render(behind('aria-hidden="true"', 'aria-modal="true"'));
      const save = element("#save");

      save.addEventListener("focus", () => {
        if (save instanceof HTMLElement) save.blur();
      });

      expect(yield* audit({ rules: ["Focus"] })).toEqual([unchanged]);
    }),
  );

  // The question whether focus is taken back leaves the control as it was, unfocused.
  it.effect("reads the ring of a control behind a modal that lets the keyboard out", () =>
    Effect.gen(function* () {
      render(
        `<div aria-hidden="true"><button id="save">Save</button></div><div role="dialog" aria-label="Rename" aria-modal="true"><button id="close">Close</button></div>`,
      );
      const close = element("#close");

      if (close instanceof HTMLElement) close.focus();

      expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
      expect(document.activeElement).toBe(close);
    }),
  );

  it.effect.each([
    ["the page hides with no modal open", 'aria-hidden="true"', ""],
    ["a closed modal leaves hidden", 'aria-hidden="true"', 'aria-modal="true" hidden'],
    ["an open modal does not hide", "", 'aria-modal="true"'],
    ["an open modal hides and leaves to the keyboard", 'aria-hidden="true"', 'aria-modal="true"'],
  ] as const)("reports a control %s", ([, hidden, modal]) =>
    Effect.gen(function* () {
      render(behind(hidden, modal));

      expect(yield* audit({ rules: ["Focus"] })).toEqual([unchanged]);
    }),
  );

  it.effect("reports an outline below 3:1", () =>
    Effect.gen(function* () {
      render(
        `<style>#save:focus-visible { outline-color: #c8c8c8; }</style><div class="own-colors"><button id="save">Save</button></div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Focus",
          at: 'button#save "Save"',
          message:
            'button#save "Save" shows a focus outline of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the outline, or offset it onto a surface it contrasts with.',
        },
      ]);
    }),
  );

  it.effect("reports a 1px outline at the strict level and passes it at AA", () =>
    Effect.gen(function* () {
      render(
        `<style>#save:focus-visible { outline-width: 1px; }</style><button id="save">Save</button>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Focus",
          at: 'button#save "Save"',
          message:
            'button#save "Save" shows a 1px focus outline. The strict level asks for 2px, so the outline reads at a glance (WCAG 2.4.13). Set outline-width: 2px under :focus-visible.',
        },
      ]);
      expect(yield* audit({ level: "AA" })).toEqual([]);
    }),
  );

  it.effect(
    "passes a box-shadow ring of 3:1 beside a transparent outline, which forced colors draw",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save { appearance: none; } #save:focus-visible { outline: 2px solid transparent; box-shadow: 0 0 0 2px #fff, 0 0 0 4px #000; }</style><div class="own-colors"><button id="save">Save</button></div>`,
        );

        expect(yield* audit()).toEqual([]);
      }),
  );

  it.effect("reports a box-shadow ring below 3:1", () =>
    Effect.gen(function* () {
      render(
        `<style>#save { appearance: none; } #save:focus-visible { outline: none; box-shadow: 0 0 0 2px #eee; }</style><div class="own-colors"><button id="save">Save</button></div>`,
      );

      expect(yield* audit({ level: "AA" })).toEqual([
        {
          rule: "Focus",
          at: 'button#save "Save"',
          message:
            'button#save "Save" shows a focus ring of 1.16:1 against what is behind it (#eeeeee on #ffffff). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the ring, and draw it with an outline: a box-shadow vanishes under forced colors.',
        },
      ]);
    }),
  );

  // Read in pixels: #fefefe on #ffffff changes no channel by more than a step.
  it.effect(
    "reports a focus change of fill too faint to show in pixels as unchanged, at both levels",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save { color: #000; background: #fff; } #save:focus-visible { outline: none; background: #fefefe; }</style><div class="own-colors"><button id="save">Save</button></div>`,
        );

        expect(yield* audit()).toEqual([unchanged]);
        expect(yield* audit({ level: "AA" })).toEqual([unchanged]);
      }),
  );

  // A ring that ::after draws 4px around the button: `focused` styles it under keyboard focus,
  // `rest` always.
  const ringAfter = (focused: string, rest = "") =>
    `<style>#save { position: relative; } #save:focus-visible { outline: none; } #save::after { position: absolute; inset: -4px; ${rest} } #save:focus-visible::after { content: ""; ${focused} }</style><div class="own-colors"><button id="save">Save</button></div>`;

  const faintOutline = (shown: string, ratio: string) => ({
    rule: "Focus",
    at: 'button#save "Save"',
    message: `button#save "Save" shows a focus outline of ${ratio}:1 against what is behind it (${shown} on #ffffff). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the outline, or offset it onto a surface it contrasts with.`,
  });

  it.effect.each([
    { ring: "drawn on focus", focused: "outline: 2px solid #000", rest: "" },
    {
      ring: "revealed by opacity",
      focused: "opacity: 1",
      rest: 'content: ""; outline: 2px solid #000; opacity: 0',
    },
    {
      ring: "revealed by display",
      focused: "display: block",
      rest: 'content: ""; outline: 2px solid #000; display: none',
    },
    {
      ring: "faint at rest and strengthened by opacity",
      focused: "opacity: 1",
      rest: 'content: ""; outline: 2px solid #000; opacity: 0.2',
    },
  ])("passes a 2px outline of 3:1 that ::after draws, $ring", ({ focused, rest }) =>
    Effect.gen(function* () {
      render(ringAfter(focused, rest));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.each([
    {
      faint: "in its color",
      focused: "outline: 2px solid #eee",
      rest: "",
      found: ["#eeeeee", "1.16"],
    },
    {
      faint: "by the opacity that reveals it",
      focused: "opacity: 0.2",
      rest: 'content: ""; outline: 2px solid #000; opacity: 0',
      found: ["#cccccc", "1.6"],
    },
  ])(
    "reports an outline below 3:1 that ::after draws, faint $faint",
    ({ focused, rest, found: [shown = "", ratio = ""] }) =>
      Effect.gen(function* () {
        render(ringAfter(focused, rest));

        expect(yield* audit()).toEqual([faintOutline(shown, ratio)]);
      }),
  );

  it.effect.each(["display: none", "opacity: 0", "visibility: hidden", "transform: scale(0)"])(
    "reports a control whose ::after outline %s hides, which draws nothing",
    (hidden) =>
      Effect.gen(function* () {
        render(ringAfter(`outline: 2px solid #000; ${hidden}`));

        expect(yield* audit()).toEqual([unchanged]);
      }),
  );

  // Read in pixels: the fill changes by 1.16:1, which covers no area by 3:1.
  it.effect(
    "reports a faint focus change of fill beside a hidden ::after outline, which is no ring",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save { color: #000; background: #fff; } #save:focus-visible { background: #eee; }</style>${ringAfter("outline: 2px solid #000; display: none")}`,
        );

        const findings = yield* Audit.run();

        expect(findings.map(({ _tag: rule, reason }) => ({ rule, reason: reason._tag }))).toEqual([
          { rule: "Focus", reason: "SmallChange" },
        ]);
      }),
  );

  // A strong ring passes at the strict level, which asks for an outline only of a change it cannot measure.
  it.effect.each([
    { color: "#000", level: "strict", found: [] },
    {
      color: "#eee",
      level: "AA",
      found: [
        {
          rule: "Focus",
          at: 'button#save "Save"',
          message:
            'button#save "Save" shows a focus ring of 1.16:1 against what is behind it (#eeeeee on #ffffff). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). Darken the ring, and draw it with an outline: a box-shadow vanishes under forced colors.',
        },
      ],
    },
  ] as const)(
    "measures a box-shadow ring of $color that ::after draws, at $level",
    ({ color, level, found }) =>
      Effect.gen(function* () {
        render(ringAfter(`box-shadow: 0 0 0 2px ${color}`));

        expect(yield* audit({ level })).toEqual(found);
      }),
  );

  it.effect(
    "reports a control whose focus outline lies on a ::after without content, which draws nothing",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save:focus-visible { outline: none; } #save:focus-visible::after { outline: 2px solid #000; }</style><button id="save">Save</button>`,
        );

        expect(yield* audit()).toEqual([unchanged]);
      }),
  );

  it.effect("reports a control that a fixed header covers once focused", () =>
    Effect.gen(function* () {
      render(
        `<header style="position: fixed; inset: 0 0 auto; height: 120px; background: #fff; z-index: 1">Header</header><button id="save" style="position: absolute; top: 40px">Save</button>`,
      );

      expect(yield* audit({ level: "AA" })).toEqual([
        {
          rule: "Focus",
          at: 'button#save "Save"',
          message:
            'button#save "Save" is covered once it has keyboard focus and is scrolled into view: none of 9 points across it reaches it, so keyboard users cannot see where they are (WCAG 2.4.11). Give sticky headers and footers matching scroll-padding, or move what covers it.',
        },
      ]);
    }),
  );

  // As a widget with aria-activedescendant does: the grid keeps focus, and the app marks the active
  // day once it hears the focus event, in its next frame.
  const grid = `<style>#days:focus-visible { outline: none; } [data-focused] { outline: 2px solid #000; }</style>
    <div role="grid" id="days" tabindex="0" aria-label="Days" aria-activedescendant="day-2">
      <div role="row"><div role="gridcell" id="day-1">1</div><div role="gridcell" id="day-2">2</div></div>
    </div>`;

  it.effect("passes a widget whose app marks its active descendant once it hears focus", () =>
    Effect.gen(function* () {
      render(grid);
      const days = element("#days");
      const day = element("#day-2");

      days.addEventListener("focus", () => {
        requestAnimationFrame(() => day.setAttribute("data-focused", ""));
      });
      days.addEventListener("blur", () => {
        requestAnimationFrame(() => day.removeAttribute("data-focused"));
      });

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("reports a widget whose active descendant shows no focus", () =>
    Effect.gen(function* () {
      render(grid);

      expect(yield* audit()).toEqual([
        {
          rule: "Focus",
          at: 'div#days "Days"',
          message:
            'div#days "Days" looks the same under keyboard focus, so keyboard users lose their place (WCAG 2.4.7). Give :focus-visible an outline; a box-shadow vanishes under forced colors.',
        },
      ]);
    }),
  );
});

const { Covered, LowContrast, Thin, Unchanged, Unseen } = Audit.FocusReason.cases;

layer(audited, { buildPerTest: true })("focus, as measured", (it) => {
  // WebKit computes and draws no box-shadow on a button of native appearance.
  const save = (style: string) =>
    `<style>#save { appearance: none; } #save:focus-visible { ${style} }</style><div class="own-colors"><button id="save">Save</button></div>`;

  it.effect.each([
    { case: "no change", style: "outline: none", reason: Unchanged.make({}) },
    {
      case: "a faint outline",
      style: "outline-color: #c8c8c8",
      reason: LowContrast.make({
        by: "outline",
        contrast: 1.6730922959950039,
        required: 3,
        ring: "#c8c8c8",
        surface: "#ffffff",
      }),
    },
    {
      case: "a faint ring",
      style: "outline: none; box-shadow: 0 0 0 2px #eee",
      reason: LowContrast.make({
        by: "shadow",
        contrast: 1.1602304710270739,
        required: 3,
        ring: "#eeeeee",
        surface: "#ffffff",
      }),
    },
    {
      case: "a thin outline",
      style: "outline-width: 1px",
      reason: Thin.make({ width: 1, required: 2 }),
    },
  ])("carries $case as its reason", ({ style, reason }) =>
    Effect.gen(function* () {
      render(save(style));

      expect(yield* reasons()).toEqual([{ rule: "Focus", reason }]);
    }),
  );

  // Round keys1 P2, P3b, P2c: a button that kept the browser's ring, at an opacity of 0, inside a
  // box at 0, and scaled to 4px wide, was found by no rule.
  it.effect.each([
    { case: "at an opacity of 0", html: `<button id="save" style="opacity: 0">Save</button>` },
    {
      case: "inside a box at an opacity of 0",
      html: `<div style="opacity: 0"><button id="save">Save</button></div>`,
    },
  ])("carries Unseen for a focused button $case", ({ html }) =>
    Effect.gen(function* () {
      // Integer dimensions keep offsetWidth and the rendered width equal across fonts.
      render(
        `<style>#save { width: 80px; height: 44px; }</style><div class="own-colors">${html}</div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Unseen.make({ by: "opacity", opacity: 0, factor: 1 }) },
      ]);
    }),
  );

  it.effect("carries Unseen for a focused button scaled below half its size", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><button id="save" style="scale: 0.05; inline-size: 80px">Save</button></div>`,
      );

      const [found] = yield* reasons({ rules: ["Focus"] });
      const reason = found?.reason;

      expect(reason?._tag).toBe("Unseen");
      expect(reason !== undefined && "factor" in reason ? [reason.by, reason.opacity] : []).toEqual(
        ["scale", 1],
      );
      expect(reason !== undefined && "factor" in reason ? reason.factor : 1).toBeCloseTo(0.05, 2);
    }),
  );

  // A press that shrinks it a little, and a skip link shown under focus, are seen.
  it.effect.each([
    {
      case: "pressed to 0.9 of its size",
      html: `<style>#save:focus-visible { outline: 2px solid #000; }</style><button id="save" style="scale: 0.9">Save</button>`,
    },
    {
      case: "at an opacity of 0 until it has focus",
      html: `<style>#save { opacity: 0; } #save:focus-visible { opacity: 1; outline: 2px solid #000; }</style><button id="save">Save</button>`,
    },
  ])("passes a focused button $case", ({ html }) =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${html}</div>`);

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  it.effect("carries the points a covered element reached", () =>
    Effect.gen(function* () {
      render(
        `<header style="position: fixed; inset: 0 0 auto; height: 120px; background: #fff; z-index: 1">Header</header><button id="save" style="position: absolute; top: 40px">Save</button>`,
      );

      expect(yield* reasons({ level: "AA" })).toEqual([
        { rule: "Focus", reason: Covered.make({ reached: 0, points: 9 }) },
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("focus, beside and around the element", (it) => {
  // A custom checkbox: the input is visually hidden, and the box beside it draws the ring.
  const custom = (ring: string) =>
    `<style>#remember:focus-visible { outline: none; } #remember:focus-visible + .box { ${ring} }</style><label class="own-colors" style="display: inline-flex; gap: 8px; align-items: center; min-height: 44px; padding-inline-end: 8px"><input type="checkbox" class="visually-hidden" id="remember"><span class="box" style="display: block; width: 24px; height: 24px; border: 2px solid #000"></span>Remember me</label>`;

  it.effect("passes a hidden input whose sibling draws the ring", () =>
    Effect.gen(function* () {
      render(custom("outline: 2px solid #000; outline-offset: 2px;"));

      expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // With no label around them, the box after the input is found as a member of the box around
  // the input; so is a box before it, which `:has()` rings.
  it.effect.each([
    {
      case: "after it, with no label around them",
      html: `<style>#remember:focus-visible { outline: none; } #remember:focus-visible + .box { outline: 2px solid #000; outline-offset: 2px; }</style><div class="own-colors" style="display: inline-flex; gap: 8px; align-items: center; min-height: 44px"><input type="checkbox" class="visually-hidden" id="remember" aria-label="Remember me"><span class="box" style="display: block; width: 24px; height: 24px; border: 2px solid #000"></span><span>Remember me</span></div>`,
    },
    {
      case: "before it, by :has()",
      html: `<style>#remember:focus-visible { outline: none; } .field:has(#remember:focus-visible) .box { outline: 2px solid #000; outline-offset: 2px; }</style><div class="own-colors field" style="display: inline-flex; gap: 8px; align-items: center; min-height: 44px"><span class="box" style="display: block; width: 24px; height: 24px; border: 2px solid #000"></span><input type="checkbox" class="visually-hidden" id="remember" aria-label="Remember me"><span>Remember me</span></div>`,
    },
  ])(
    "passes a hidden input whose ring is drawn on a box $case, and finds it uncovered",
    ({ html }) =>
      Effect.gen(function* () {
        render(html);

        expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
      }),
  );

  it.effect("reports a hidden input whose sibling does not change", () =>
    Effect.gen(function* () {
      render(custom(""));

      expect((yield* audit({ rules: ["Focus"] })).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Focus", at: "input#remember" },
      ]);
    }),
  );

  it.effect("reports an outline that a box clipping its overflow hides wholly", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" id="frame" style="overflow: hidden; width: 44px; height: 44px"><button id="close" style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        {
          rule: "Focus",
          reason: Audit.FocusReason.cases.ClippedAway.make({ by: 'div#frame "X"' }),
        },
      ]);
    }),
  );

  it.effect.each([
    { by: "a filter", css: "filter: blur(0)" },
    { by: "an offset path", css: "offset-path: path('M60 60h1')" },
    { by: "content-visibility", css: "content-visibility: auto" },
  ])("reports an outline hidden by a static box that $by makes the button's own", ({ css }) =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" id="frame" style="overflow: hidden; width: 44px; height: 44px; margin: 20px; ${css}"><button style="position: absolute; top: 0; left: 0; width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        {
          rule: "Focus",
          reason: Audit.FocusReason.cases.ClippedAway.make({ by: 'div#frame "X"' }),
        },
      ]);
    }),
  );

  it.effect("reports an outline hidden by the containment of content-visibility: auto", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" id="frame" style="width: 44px; height: 44px; margin: 20px; content-visibility: auto"><button style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        {
          rule: "Focus",
          reason: Audit.FocusReason.cases.ClippedAway.make({ by: 'div#frame "X"' }),
        },
      ]);
      element("#frame").style.contentVisibility = "visible";
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // Its containing block is the window, whatever holds it in the page.
  it.effect("passes the outline of a button on top, whatever box around it clips", () =>
    Effect.gen(function* () {
      render(
        `<div style="overflow: hidden; width: 44px; height: 44px; margin: 20px; filter: blur(0)"><div id="menu" class="own-colors" popover="manual" style="inset: auto; margin: 0; border: 0; padding: 0; overflow: visible"><button style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div></div>`,
      );
      element("#menu").showPopover();

      expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // A box that clips so paints past its edge by its clip margin, where the engine supports it.
  it.effect.each(["overflow: clip", "content-visibility: auto"])(
    "passes an outline inside the clip margin of %s, where it shows",
    (css) =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors" id="frame" style="${css}; overflow-clip-margin: 8px; width: 44px; height: 44px; margin: 20px"><button style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div>`,
        );

        expect(yield* reasons({ rules: ["Focus"] })).toEqual(
          CSS.supports("overflow-clip-margin: 8px")
            ? []
            : [
                {
                  rule: "Focus",
                  reason: Audit.FocusReason.cases.ClippedAway.make({ by: 'div#frame "X"' }),
                },
              ],
        );
      }),
  );

  it.effect("passes an outline the clipping box leaves room for, or draws inside the box", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" style="overflow: hidden; width: 52px; height: 52px; padding: 4px"><button style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div><div class="own-colors" style="overflow: hidden; width: 44px; height: 44px"><button id="inside" style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0; outline-offset: -4px">Y</button></div>`,
      );

      expect(yield* audit({ rules: ["Focus"] })).toEqual([]);
    }),
  );
});

const { Unreachable } = Audit.FocusReason.cases;

const isUnreachable = ({ reason }: { readonly reason: Audit.Finding["reason"] }) =>
  Predicate.isTagged(reason, "Unreachable");

// Chromium and Firefox make most of these boxes a tab stop themselves, and Safari does not: the
// markup is reported in each engine alike.
layer(audited, { buildPerTest: true })("focus, a box that scrolls", (it) => {
  // Text 24px high after a space of 300px, in a box 100px high: 224px are out of view.
  const log = (attributes = "", inside = "", last = "Last", css = "") =>
    `<div id="log" ${attributes} style="height: 100px; overflow-y: auto; ${css}">First<div style="height: 276px">${inside}</div>${last}</div>`;

  const down = [{ rule: "Focus", reason: Unreachable.make({ overflowX: 0, overflowY: 224 }) }];

  const option = (name: string, tabindex: number) =>
    `<div role="option" tabindex="${tabindex}">${name}</div>`;

  const radio = (name: string, tabindex: number) =>
    `<label><input type="radio" name="size" tabindex="${tabindex}">${name}</label>`;

  const active = '<div id="one" role="option">One</div>';

  // A box around the list that a combobox beside it controls.
  const popup = `<input id="field" role="combobox" aria-label="Size" aria-expanded="true" aria-controls="sizes">${log("", `<div id="popup"><div id="sizes" role="listbox" aria-label="Sizes" style="min-height: 24px">${active}</div></div>`)}`;

  // A list, and a field that controls it and names its option.
  const sizes = (role = "listbox") => log(`role="${role}" aria-label="Sizes"`, active);

  const field = (attributes: string, tag = "input") =>
    `<${tag} ${attributes} aria-label="Size" aria-controls="log" aria-activedescendant="one"></${tag}>`;

  // A listbox in a cell of a grid that another cell enters.
  const inCell = (inside: string) =>
    `<div role="grid" aria-label="Sizes"><div role="row"><div role="gridcell" tabindex="0">Size</div><div role="gridcell"><div role="listbox" aria-label="Sizes">${inside}</div></div></div></div>`;

  const editor = (inside: string, attributes = "contenteditable") =>
    `<div id="editor" ${attributes} role="textbox" aria-label="Note">Note${inside}</div>`;

  const island = (inside: string) => `<div contenteditable="false">${inside}</div>`;

  const focusOn = (selector: string) => {
    element(selector).focus();

    expect(document.activeElement).toBe(element(selector));
  };

  it.effect("reports one that the keyboard does not reach, at both levels", () =>
    Effect.gen(function* () {
      render(log());

      const found = [
        {
          rule: "Focus",
          wcag: ["2.1.1"],
          message:
            'div#log "First Last" scrolls 224px vertically, and neither it nor anything in it is a stop for the keyboard, so keyboard users cannot read what it hides (WCAG 2.1.1). Chromium and Firefox may make it a stop themselves; Safari does not. Set tabindex="0" on it, with a role and a name, or let its content fit.',
        },
      ];

      const read = (level: "AA" | "strict") =>
        Audit.run({ level }).pipe(
          Effect.map((findings) =>
            findings.map(({ _tag: rule, wcag, message }) => ({ rule, wcag, message })),
          ),
        );

      expect(yield* read("strict")).toEqual(found);
      expect(yield* read("AA")).toEqual(found);
    }),
  );

  // A form gives each field in place of the member of the DOM that has the field's name.
  const membersOfTheDom = [HTMLElement, Element, Node].flatMap(({ prototype }) =>
    Object.getOwnPropertyNames(prototype),
  );

  const shadowing = membersOfTheDom.map((name) => `<input type="hidden" name="${name}">`).join("");

  const form = (attributes = "") =>
    `<form id="log" ${attributes} style="height: 100px; overflow-y: auto">${shadowing}First<div style="height: 276px"></div>Last</form>`;

  it.effect("reports a form whose fields are named as each member of the DOM", () =>
    Effect.gen(function* () {
      render(form());

      expect(membersOfTheDom).toEqual(
        expect.arrayContaining([
          "childNodes",
          "contains",
          "children",
          "parentElement",
          "getAttribute",
        ]),
      );
      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  it.effect(
    "reads the ring of a button in such a form, and puts back how far the form was scrolled",
    () =>
      Effect.gen(function* () {
        render(
          `<form id="log" style="height: 100px; overflow-y: auto">${shadowing}<button id="save" type="button" style="outline-offset: -2px">Save</button><div style="height: 276px"></div><p id="last">Last</p></form>`,
        );
        element("#last").scrollIntoView();
        const { top } = element("#save").getBoundingClientRect();

        expect(top).toBeLessThan(0);
        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
        expect(element("#save").getBoundingClientRect().top).toBe(top);
        element("#save").style.outline = "none";
        expect((yield* reasons({ rules: ["Focus"] })).map(({ reason }) => reason._tag)).toEqual([
          "Unchanged",
        ]);
      }),
  );

  const tags = Effect.map(reasons({ rules: ["Focus"] }), (found) =>
    found.map(({ reason }) => reason._tag),
  );

  // Over a gradient the ring is read in pixels, with the form focused, blurred and its outline
  // hidden.
  it.effect("reads the ring of such a form, which takes the focus, in pixels", () =>
    Effect.gen(function* () {
      render(
        `<style id="ring"></style><div class="own-colors" style="padding: 20px; background: linear-gradient(#fff, #fff)">${form('tabindex="0"')}</div>`,
      );
      // Playwright takes the screenshot, and asks this of each element around what it takes.
      element('[name="matches"]').remove();

      expect(yield* tags).toEqual([]);
      element("#ring").append("#log:focus-visible { outline-color: #eee; }");
      expect(yield* tags).toEqual(["SmallChange"]);
    }),
  );

  it.effect("reports such a form that a header covers", () =>
    Effect.gen(function* () {
      render(
        `<header style="position: fixed; inset: 0 0 auto; height: 200px; background: #fff">Header</header>${form('tabindex="0"')}`,
      );

      expect(yield* tags).toEqual(["Covered"]);
      element("header").remove();
      expect(yield* tags).toEqual([]);
    }),
  );

  // Vitest's own code in the page reads these off the document as the test runs.
  const membersOfTheHost = new Set(["body", "createElement", "documentElement"]);

  it.effect("reads the document past forms named as each of its members", () =>
    Effect.gen(function* () {
      const names = [Document, Node]
        .flatMap(({ prototype }) => Object.getOwnPropertyNames(prototype))
        .filter((name) => !membersOfTheHost.has(name));

      const fixture = render(
        `<input role="combobox" aria-label="Size" aria-controls="none">${log('role="dialog" aria-label="Terms" tabindex="-1"')}`,
      );

      focusOn("#log");
      const forms = document.createElement("div");

      for (const name of names) {
        const each = document.createElement("form");
        each.name = name;
        forms.append(each);
      }

      fixture.append(forms);

      const read = Effect.map(reasons({ rules: ["Focus"], disabled: "#none" }), (found) =>
        found.filter(isUnreachable),
      );

      expect(names).toEqual(
        expect.arrayContaining(["activeElement", "adoptedStyleSheets", "getElementById"]),
      );
      expect(yield* read).toEqual([]);
      forms.remove();
      element("#log").blur();
      fixture.append(forms);
      expect(yield* read).toEqual(down);
      forms.remove();
    }),
  );

  // Its focused outline is black after a minute, and transparent as it starts.
  it.effect("holds transitions on a page with a form named adoptedStyleSheets", () =>
    Effect.gen(function* () {
      const own = new CSSStyleSheet();
      const before = [...document.adoptedStyleSheets];
      const adopted = [...before, own];
      document.adoptedStyleSheets = adopted;
      onTestFinished(() => {
        document.adoptedStyleSheets = before;
      });
      render(
        `<style>#save { outline: 2px solid transparent; transition: outline-color 60s; } #save:focus-visible { outline-color: #000; }</style><form name="adoptedStyleSheets"></form><div class="own-colors"><button id="save">Save</button></div>`,
      );

      expect(yield* tags).toEqual([]);
      element("form").remove();
      expect([...document.adoptedStyleSheets]).toEqual(adopted);
    }),
  );

  it.effect("reports one that scrolls both ways, by each axis", () =>
    Effect.gen(function* () {
      render(
        `<div id="log" style="width: 100px; height: 100px; overflow: scroll; scrollbar-width: none"><div style="width: 300px; height: 276px; text-align: end">Right</div>Last</div>`,
      );

      const [found, ...others] = yield* audit();

      expect(others).toEqual([]);
      expect(found?.message).toContain(" scrolls 200px vertically and 200px horizontally, and ");
    }),
  );

  it.effect("reports one scrolled to its end, which hides what lies above", () =>
    Effect.gen(function* () {
      render(log());
      const box = element("#log");
      box.scrollTop = box.scrollHeight;

      expect(box.scrollTop).toBe(224);
      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  it.effect.each([
    "direction: rtl",
    "writing-mode: vertical-rl",
    "display: flex; flex-direction: row-reverse",
  ])("reports one of %s, which hides what lies on its left", (css) =>
    Effect.gen(function* () {
      render(
        `<div style="width: 100px; height: 100px; overflow-x: auto; scrollbar-width: none; ${css}"><div style="flex: none; writing-mode: horizontal-tb; direction: ltr; width: 300px">Last</div></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Unreachable.make({ overflowX: 200, overflowY: 0 }) },
      ]);
    }),
  );

  // The DOM gives the box's height as 100px or 101px, and the way to the text is 90 times that.
  it.effect.each(["scale: none", "scale: 2", "transform: perspective(100px) translateZ(50px)"])(
    "reports one of a fractional size and %s that hides a text far below",
    (css) =>
      Effect.gen(function* () {
        render(
          `<div style="height: 100.5px; overflow-y: auto; ${css}"><div style="height: 9000px"></div>Last</div>`,
        );

        expect(yield* tags).toEqual(["Unreachable"]);
      }),
  );

  it.effect.each(["zoom: 1", "zoom: 2", "scale: 1 -2"])(
    "passes one of %s with a text above its start, wherever it is scrolled to",
    (css) =>
      Effect.gen(function* () {
        render(
          `<div id="log" style="position: relative; height: 100px; overflow-y: auto; ${css}"><div style="height: 9100px"></div><div id="above" style="position: absolute; top: -40px">Last</div></div>`,
        );
        const box = element("#log");

        expect(yield* tags).toEqual([]);
        box.scrollTop = box.scrollHeight;
        expect(box.scrollTop).toBe(9000);
        expect(yield* tags).toEqual([]);
        element("#above").style.top = "0";
        expect(yield* tags).toEqual(["Unreachable"]);
      }),
  );

  // A margin paints a text past the edge of its box, and scales with it.
  it.effect.each([
    { margin: "32px", css: "" },
    { margin: "10px", css: "scale: 2; transform-origin: 0 0" },
    { margin: "10px", css: "zoom: 2" },
  ])(
    "reports one that hides a text in an overflow-clip-margin of $margin, $css, where the engine has it",
    ({ margin, css }) =>
      Effect.gen(function* () {
        render(
          `<div style="height: 100px; overflow-y: auto">First<div style="height: 200px"></div><div id="clip" style="height: 0; overflow: clip; overflow-clip-margin: ${margin}; ${css}">Last</div><div style="height: 100px"></div></div>`,
        );

        expect(yield* tags).toEqual(
          CSS.supports("overflow-clip-margin: 32px") ? ["Unreachable"] : [],
        );
        element("#clip").style.setProperty("overflow-clip-margin", "0px");
        expect(yield* tags).toEqual([]);
      }),
  );

  it.effect("says the axis of a log that starts at its end, and no direction", () =>
    Effect.gen(function* () {
      render(
        `<div id="log" style="display: flex; flex-direction: column-reverse; height: 100px; overflow-y: auto"><div>Last</div><div style="flex: none; height: 276px"></div><div>First</div></div>`,
      );

      expect((yield* audit({ rules: ["Focus"] })).map(({ message }) => message)).toEqual([
        expect.stringContaining(" scrolls 224px vertically, and "),
      ]);
    }),
  );

  const picture = (height: number) =>
    `<svg width="24" height="${height}" style="display: block"><rect width="24" height="${height}"/></svg>`;

  // In view at its first line's middle, and past the edge at its end.
  const vertical = `<div style="height: 324px"><div style="writing-mode: vertical-rl; letter-spacing: 24px">Last</div></div>`;

  it.effect.each([
    { hidden: "a picture", html: log("", "", picture(24)) },
    {
      hidden: "a text of display: contents",
      html: log("", "", '<span style="display: contents">Last</span>'),
    },
    {
      hidden: "a text of an inline element with an overflow",
      html: log("", "", '<span style="overflow: hidden">Last</span>'),
    },
    {
      hidden: "a text of an inline element, which no content-visibility hides",
      html: log("", "", '<span style="content-visibility: hidden">Last</span>'),
    },
    {
      hidden: "a text of an inline element, which no content-visibility skips",
      html: log("", "", '<span style="content-visibility: auto">Last</span>'),
    },
    {
      hidden: "the end of a vertical line",
      html: `<div style="height: 100px; overflow-y: auto">${vertical}</div>`,
    },
    {
      hidden: "the end of a picture, at twice its size by a transform",
      html: `<div style="height: 100px; overflow-y: auto; scale: 2">${picture(324)}</div>`,
    },
    {
      hidden: "the end of a picture, at twice its size by a zoom",
      html: `<div style="zoom: 2"><div style="height: 100px; overflow-y: auto">${picture(324)}</div></div>`,
    },
    {
      hidden: "a formula that clips",
      html: log(
        "",
        "",
        '<math style="display: block; height: 24px; overflow: hidden"><mtext>Last</mtext></math>',
      ),
    },
    {
      hidden: "a text in a box that clips, at twice its size",
      html: `<div style="height: 100px; overflow-y: auto; scale: 2"><div style="height: 324px; overflow: hidden"><div style="height: 300px"></div>Last</div></div>`,
    },
    {
      hidden: "a text in a box without a height that clips sideways, at twice its size",
      html: `<div style="height: 100px; overflow-y: auto"><div style="width: 100px; height: 0; overflow-x: clip; scale: 2; transform-origin: 0 0"><div style="height: 138px"></div><div style="margin-left: 60px">Last</div></div></div>`,
    },
    {
      hidden: "a text in a mirrored box that clips within a border",
      html: `<div style="height: 100px; overflow-y: auto"><div style="height: 100px"></div><div style="height: 124px; border-top: 100px solid transparent; overflow: hidden; scale: 1 -1"><div style="height: 100px"></div>Last</div></div>`,
    },
    {
      hidden: "a text above, as the log of a chat",
      html: `<div style="display: flex; flex-direction: column-reverse; height: 100px; overflow-y: auto"><div>Last</div><div style="flex: none; height: 276px"></div><div>First</div></div>`,
    },
    {
      hidden: "a line of wrapped items above",
      html: `<div style="display: flex; flex-wrap: wrap-reverse; height: 100px; overflow-y: auto"><div style="width: 100%">Last</div><div style="width: 100%; height: 276px"></div><div style="width: 100%">First</div></div>`,
    },
    {
      hidden: "a text above, where lines run up",
      html: `<div style="writing-mode: sideways-lr; height: 100px; overflow-y: auto"><div style="writing-mode: horizontal-tb; height: 324px">First</div></div>`,
    },
    {
      hidden: "a text that runs down out of a box that clips sideways",
      html: `<div style="height: 100px; overflow-y: auto">First<div style="height: 20px; overflow-x: clip"><div style="height: 276px"></div>Last</div></div>`,
    },
    {
      hidden: "a text below, and nothing on the side it scrolls to too",
      html: `<div style="width: 100px; height: 100px; overflow: scroll; scrollbar-width: none">First<div style="width: 300px; height: 276px"></div>Last</div>`,
    },
  ])("reports one that hides $hidden", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  const mirrored = (css: string, inside = "") =>
    `<div style="${css}"><div style="width: 100px; height: 100px; overflow: scroll; scrollbar-width: none; ${inside}">First<div style="width: 300px; height: 276px"></div><div style="margin-left: 250px">Last</div></div></div>`;

  // The text past the edges is drawn above the box, or left of it, or in place where the box is
  // mirrored twice.
  it.effect.each([
    { by: "a transform", html: mirrored("", "transform: scaleY(-1)") },
    { by: "a scale", html: mirrored("", "scale: 1 -1") },
    { by: "half a turn", html: mirrored("", "rotate: 180deg") },
    { by: "half a turn about its width", html: mirrored("", "rotate: x 180deg") },
    { by: "half a turn about an axis of its own", html: mirrored("", "rotate: 1 0 0.001 180deg") },
    { by: "a box around it", html: mirrored("scale: 1 -1") },
    { by: "a box around it, and mirrored back", html: mirrored("scale: 1 -1", "scale: 1 -1") },
  ])("reports one mirrored by $by", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Unreachable.make({ overflowX: 200, overflowY: 224 }) },
      ]);
    }),
  );

  // Each makes a static box hold what is positioned in it, which then scrolls with the box.
  it.effect.each([
    "transform: translate(0)",
    "translate: 0px",
    "rotate: 0deg",
    "scale: 1",
    "perspective: 100px",
    "filter: blur(0)",
    "backdrop-filter: blur(0)",
    "transform-style: preserve-3d",
    'offset-path: path("M0 0h1")',
    "contain: layout",
    "contain: paint",
    "will-change: opacity, transform",
  ])("reports one of %s that hides a positioned text", (css) =>
    Effect.gen(function* () {
      render(
        `<div id="log" style="height: 100px; overflow-y: auto">First<div style="height: 300px"></div><div style="position: absolute; top: 280px">Last</div></div>`,
      );
      const box = element("#log");
      box.style.cssText += css;

      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
      box.style.cssText = "height: 100px; overflow-y: auto; will-change: opacity";
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // None of these is a stop: a script alone focuses them, or nothing does.
  it.effect.each([
    { case: "of a negative tabindex", html: log('tabindex="-1"') },
    { case: "whose one button is disabled", html: log("", "<button disabled>Copy</button>") },
    {
      case: "whose one button is out of the tab order",
      html: log("", '<div role="button" tabindex="-1">Copy</div>'),
    },
    {
      case: "whose one button has an empty tabindex, which counts as none",
      html: log("", '<div role="button" tabindex="">Copy</div>'),
    },
    {
      case: "whose one button has a tabindex that is no number",
      html: log("", '<div role="button" tabindex="abc">Copy</div>'),
    },
    { case: "whose one button is inert", html: log("", "<button inert>Copy</button>") },
    {
      case: "whose one button does not scroll with it",
      html: log("", '<button style="position: absolute">Copy</button>'),
    },
    {
      case: "whose one button is placed past an element without a box",
      html: log(
        "",
        '<div style="display: contents; position: relative"><button style="position: absolute">Copy</button></div>',
      ),
    },
    {
      case: "whose one button lies in a popover, which does not scroll with it",
      html: log(
        "",
        '<div id="menu" popover="manual" style="position: absolute"><button>Copy</button></div>',
        "Last",
        "position: relative",
      ),
    },
    {
      case: "with a summary that no details holds",
      html: log("", "<summary>Terms</summary>"),
    },
    {
      case: "with a summary that details holds in another box",
      html: log("", "<details open><div><summary>Terms</summary></div></details>"),
    },
    {
      case: "with a text whose contenteditable is inherited",
      html: log("", '<div contenteditable="inherit">Note</div>'),
    },
    {
      case: "with a text whose contenteditable is no value of it",
      html: log("", '<div contenteditable="yes">Note</div>'),
    },
    {
      case: "with a drawing that contenteditable is on",
      html: log("", '<svg contenteditable="true" width="12" height="12"></svg>'),
    },
    {
      case: "with an editable text in it, in an editor out of the tab order",
      html: editor(log("", "<span contenteditable>Note</span>"), 'contenteditable tabindex="-1"'),
    },
    {
      case: "in an editor out of the tab order, beside a button in a toolbar",
      html: `<div role="toolbar" aria-label="Text"><button>Bold</button>${editor(log(), 'contenteditable tabindex="-1"')}</div>`,
    },
    { case: "that a checkbox controls", html: field('type="checkbox"') + sizes() },
    { case: "that a number field controls", html: field('type="number"') + sizes() },
    { case: "that a password field controls", html: field('type="password"') + sizes() },
    {
      case: "that a text field drawn as a button controls",
      html: field('role="button"') + sizes(),
    },
    {
      case: "that a field controls whose first role is another",
      html: field('tabindex="0" role="group combobox"', "div") + sizes(),
    },
    {
      case: "that is a treegrid a combobox controls",
      html: field('role="combobox"') + sizes("treegrid"),
    },
    {
      case: "that is a list a combobox controls, whose first role is another",
      html: field('role="combobox"') + sizes("list listbox"),
    },
    {
      case: "with a button out of the tab order in a dialog in a toolbar",
      html: `<div role="toolbar" aria-label="Text"><button>Bold</button><div role="dialog" aria-label="Link">${log("", '<button tabindex="-1">Copy</button>')}</div></div>`,
    },
    {
      case: "in a dialog in a listbox that names its active option",
      html: `<div role="listbox" aria-label="Sizes" tabindex="0" aria-activedescendant="one">${active}<div role="dialog" aria-label="Terms">${log()}</div></div>`,
    },
    {
      case: "whose one button is hidden",
      html: log("", '<button style="visibility: hidden">Copy</button>'),
    },
    {
      case: "that a field out of the tab order controls",
      html: `<input tabindex="-1" aria-label="Size" aria-controls="log" aria-activedescendant="one">${log('role="listbox" aria-label="Sizes"', active)}`,
    },
    {
      case: "with the active descendant of a field that controls no list",
      html: `<input aria-label="Size" aria-activedescendant="one">${log('role="listbox" aria-label="Sizes"', active)}`,
    },
    {
      case: "that is a grid beside the tree that controls it and names its active item",
      html: `<div role="tree" tabindex="0" aria-label="Files" aria-controls="log" aria-activedescendant="file"><div id="file" role="treeitem">One</div></div>${log('role="grid" aria-label="Results"')}`,
    },
    {
      case: "in a listbox in a grid that names its active cell",
      html: `<div role="grid" tabindex="0" aria-label="Sizes" aria-activedescendant="cell"><div role="row"><div id="cell" role="gridcell">Size</div><div role="gridcell"><div role="listbox" aria-label="Sizes">${log()}</div></div></div></div>`,
    },
    {
      case: "around a dialog that a combobox opens",
      html: `<input role="combobox" aria-label="Date" aria-haspopup="dialog" aria-expanded="true" aria-controls="picker">${log("", '<div id="picker" role="dialog" aria-label="Date">Today</div>')}`,
    },
    {
      case: "in a dialog in the combobox that opens it",
      html: `<div role="combobox" tabindex="0" aria-label="Date" aria-haspopup="dialog" aria-expanded="true" aria-controls="picker"><div id="picker" role="dialog" aria-label="Date">${log()}</div></div>`,
    },
    {
      case: "with options that the arrows cannot come to, in a grid that they can",
      html: inCell(option("One", -1) + log("", option("Two", -1))),
    },
    {
      case: "with a cell of a grid whose one stop is the option of a listbox in it",
      html: `<div role="grid" aria-label="Sizes"><div role="gridcell"><div role="listbox" aria-label="Sizes">${option("One", 0)}</div></div>${log("", '<div role="gridcell" tabindex="-1">Two</div>')}</div>`,
    },
    {
      case: "with an item of a menu in a toolbar, which is no submenu",
      html: `<div role="toolbar" aria-label="Text"><button>Bold</button><div role="menu" aria-label="Size">${log("", '<div role="menuitem" tabindex="-1">Large</div>')}</div></div>`,
    },
    {
      case: "with options that the arrows cannot come to, in a menu that they can",
      html: `<div role="menu" aria-label="Size"><div role="menuitem" tabindex="0">New</div><div role="listbox" aria-label="Sizes">${log("", option("One", -1))}</div></div>`,
    },
    {
      case: "that an element which is no field controls, with its active descendant",
      html: `<div tabindex="0" aria-controls="log" aria-activedescendant="one">Size</div>${log('role="listbox" aria-label="Sizes"', active)}`,
    },
    {
      case: "with options that the arrows cannot come to",
      html: log('role="listbox" aria-label="Sizes"', option("One", -1) + option("Two", -1)),
    },
    {
      case: "with a native radio that the arrows cannot come to",
      html: `<div role="radiogroup" aria-label="Sizes">${radio("One", -1)}${log("", radio("Two", -1))}</div>`,
    },
    {
      case: "with an option of a list whose one stop is a button",
      html: `<div role="listbox" aria-label="Sizes"><button>Clear</button>${log("", option("One", -1))}</div>`,
    },
    {
      case: "with a button out of the tab order in a list of options",
      html: `<div role="listbox" aria-label="Sizes">${option("One", 0)}${log("", '<div role="button" tabindex="-1">Copy</div>')}</div>`,
    },
    {
      case: "with an option of a list whose one stop is hidden",
      html: `<div role="listbox" aria-label="Sizes"><div role="option" tabindex="0" hidden>One</div>${log("", option("Two", -1))}</div>`,
    },
    {
      case: "with an option of a list whose one stop is inert",
      html: `<div role="listbox" aria-label="Sizes"><div role="option" tabindex="0" inert>One</div>${log("", option("Two", -1))}</div>`,
    },
    {
      case: "with an option of a list whose one stop is disabled",
      html: `<div role="listbox" aria-label="Sizes"><button role="option" disabled>One</button>${log("", option("Two", -1))}</div>`,
    },
    {
      case: "in a dialog that a combobox opens",
      html: `<input role="combobox" aria-label="Date" aria-haspopup="dialog" aria-expanded="true" aria-controls="picker"><div id="picker" role="dialog" aria-label="Date"><button>Today</button>${log()}</div>`,
    },
    {
      case: "in a panel that a list of tabs controls",
      html: `<div role="tablist" tabindex="0" aria-controls="panel" aria-activedescendant="tab"><div id="tab" role="tab">Size</div></div><div id="panel" role="tabpanel">${log()}</div>`,
    },
    {
      case: "beside an open modal that does not hide it",
      html: `${log()}<div role="dialog" aria-modal="true" aria-label="Terms"><button>Close</button></div>`,
    },
  ])("reports one $case", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      for (const menu of document.querySelectorAll<HTMLElement>("#menu")) menu.showPopover();

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual(down);
    }),
  );

  const unreachables = Effect.map(reasons({ rules: ["Focus"] }), (found) =>
    found.filter(isUnreachable),
  );

  // The field drives the list only where a reader can use both.
  it.effect.each([
    { what: "list", state: "hidden", id: "#sizes", attribute: "hidden", value: "" },
    {
      what: "list",
      state: "invisible",
      id: "#sizes",
      attribute: "style",
      value: "visibility: hidden",
    },
    { what: "list", state: "transparent", id: "#sizes", attribute: "style", value: "opacity: 0" },
    {
      what: "list",
      state: "collapsed",
      id: "#sizes",
      attribute: "style",
      value: "height: 0; overflow: hidden",
    },
    {
      what: "list",
      state: "in a collapsed box",
      id: "#popup",
      attribute: "style",
      value: "height: 0; overflow: hidden",
    },
    {
      what: "list",
      state: "clipped away",
      id: "#sizes",
      attribute: "style",
      value: "clip-path: inset(50%)",
    },
    {
      what: "list",
      state: "shown by a search of the page alone",
      id: "#sizes",
      attribute: "hidden",
      value: "until-found",
    },
    { what: "list", state: "inert", id: "#sizes", attribute: "inert", value: "" },
    { what: "list", state: "disabled", id: "#sizes", attribute: "aria-disabled", value: "true" },
    { what: "field", state: "hidden", id: "#field", attribute: "hidden", value: "" },
    { what: "field", state: "inert", id: "#field", attribute: "inert", value: "" },
    { what: "field", state: "disabled", id: "#field", attribute: "disabled", value: "" },
    {
      what: "field",
      state: "said to be disabled",
      id: "#field",
      attribute: "aria-disabled",
      value: "true",
    },
    { what: "field", state: "no combobox", id: "#field", attribute: "role", value: "textbox" },
  ])(
    "passes one around the list of a combobox until the $what is $state",
    ({ id, attribute, value }) =>
      Effect.gen(function* () {
        render(popup);

        expect(yield* unreachables).toEqual([]);
        element(id).setAttribute(attribute, value);
        expect(yield* unreachables).toEqual(down);
      }),
  );

  it.effect.each(["listbox", "ListBox", "picker listbox"])(
    "passes a list of role %s that a combobox controls, until the list is disabled",
    (role) =>
      Effect.gen(function* () {
        render(popup.replace('role="listbox"', `role="${role}"`));

        expect(yield* unreachables).toEqual([]);
        element("#sizes").setAttribute("aria-disabled", "true");
        expect(yield* unreachables).toEqual(down);
      }),
  );

  it.effect("passes the tree that a combobox controls, until it controls none", () =>
    Effect.gen(function* () {
      render(
        field('id="field" role="combobox"') +
          log('role="tree" aria-label="Files"', '<div id="one" role="treeitem">One</div>'),
      );

      expect(yield* unreachables).toEqual([]);
      element("#field").removeAttribute("aria-controls");
      expect(yield* unreachables).toEqual(down);
    }),
  );

  // Firefox and WebKit give the box around the list no height there.
  it.effect("passes one whose driven list lies out of sight in a box that may be skipped", () =>
    Effect.gen(function* () {
      render(
        field('role="combobox"').replace("log", "sizes") +
          log(
            "",
            "",
            `<div style="content-visibility: auto"><div id="sizes" role="listbox" aria-label="Sizes">${active}</div></div>Last`,
          ),
      );

      expect(yield* unreachables).toEqual([]);
      element("#sizes").removeAttribute("role");
      expect(yield* unreachables).toHaveLength(1);
    }),
  );

  it.effect("passes one with the summary of its details, and not with another one", () =>
    Effect.gen(function* () {
      render(
        `<details open id="log" style="height: 100px; overflow-y: auto"><summary id="first">Terms</summary><summary>More</summary><div style="height: 276px"></div>Last</details>`,
      );

      expect(yield* unreachables).toEqual([]);
      element("#first").tabIndex = -1;
      expect(yield* unreachables).toHaveLength(1);
    }),
  );

  it.effect("reports one around the list of a combobox that a modal dialog keeps from use", () =>
    Effect.gen(function* () {
      render(
        `${popup}<div role="dialog" aria-modal="true" aria-label="Terms"><button>Close</button></div>`,
      );

      expect(yield* unreachables).toEqual([]);
      element("#sizes").setAttribute("aria-hidden", "true");
      expect(yield* unreachables).toEqual(down);
    }),
  );

  it.effect("reports one around the list of a combobox that does not scroll with it", () =>
    Effect.gen(function* () {
      render(popup);

      expect(yield* unreachables).toEqual([]);
      element("#sizes").style.position = "fixed";
      expect(yield* unreachables).toEqual(down);
    }),
  );

  it.effect("reports one whose text lies in an open shadow root", () =>
    Effect.gen(function* () {
      render(
        `<div style="height: 100px; overflow-y: auto"><div id="host"><div style="height: 300px">First</div><div>Last</div></div></div>`,
      );
      const host = element("#host");
      const inside = [...host.childNodes];
      host.attachShadow({ mode: "open" }).append(...inside);

      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  it.effect.each([
    { main: "main box", attributes: "" },
    { main: "main box that names no active descendant", attributes: 'aria-activedescendant=""' },
  ])("reports a page's $main after a script has focused it once", ({ attributes }) =>
    Effect.gen(function* () {
      render(
        `<main id="main" tabindex="-1" ${attributes} style="height: 100px; overflow-y: auto"><div style="height: 300px">First</div>Last</main>`,
      );
      focusOn("#main");

      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  it.effect("reports the inner of two, whose stop reaches the outer one too", () =>
    Effect.gen(function* () {
      render(
        `<div id="outer" style="height: 200px; overflow-y: auto"><div style="height: 300px">Above</div>${log()}</div>`,
      );

      expect((yield* audit()).map(({ at }) => at)).toEqual(['div#log "First Last"']);
    }),
  );

  // The body is then a box of its own, which no key scrolls in Safari.
  it.effect.each([
    "html { overflow: hidden; }",
    "html { contain: style; }",
    "html { container-type: inline-size; }",
    "body { contain: layout; }",
    "body { container-type: size; }",
  ])("reports the body of a page with %s, and passes the viewport", (css) =>
    Effect.gen(function* () {
      render(
        `<style id="own">html { height: 100%; } body { height: 100%; overflow-y: auto; }</style><div style="height: 5000px">First</div>Last`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
      element("#own").append(css);
      expect((yield* reasons({ rules: ["Focus"] })).map(({ reason }) => reason._tag)).toEqual([
        "Unreachable",
      ]);
    }),
  );

  // A button in one of these, that a tabindex takes out of the tab order or not. Firefox leaves out
  // what is in a shadow host or a slot whose tabindex is no number.
  it.effect.each<{
    readonly on: string;
    readonly part: "host" | "slot" | "wrapper";
    readonly tabindex: string;
    readonly found: ReadonlyArray<unknown>;
  }>([
    { on: "its shadow host", part: "host", tabindex: "-1", found: down },
    { on: "its shadow host", part: "host", tabindex: "", found: down },
    { on: "its slot", part: "slot", tabindex: "-1", found: down },
    { on: "its slot", part: "slot", tabindex: "none", found: down },
    { on: "its shadow host", part: "host", tabindex: "0", found: [] },
    { on: "a plain box around it", part: "wrapper", tabindex: "-1", found: [] },
  ])(
    "asks whether Tab comes to a button in one, with a tabindex of '$tabindex' on $on",
    ({ part, tabindex, found }) =>
      Effect.gen(function* () {
        render(
          log("", '<div id="host"><div id="wrapper"><button id="copy">Copy</button></div></div>'),
        );
        const host = element("#host");
        const slot = document.createElement("slot");
        host.attachShadow({ mode: "open" }).append(slot);
        const parts = { host, slot, wrapper: element("#wrapper") };

        expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
        parts[part].setAttribute("tabindex", tabindex);
        expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual(found);
      }),
  );

  const options = `<div role="option">One</div><div style="height: 300px"></div><div role="option">Two</div>`;

  it.effect.each([
    { case: "that takes the keyboard", html: log('role="log" aria-label="Log" tabindex="0"') },
    { case: "with a link in it", html: log("", '<a href="#log">Copy</a>') },
    { case: "with an editor in it", html: log("", "<div contenteditable>Note</div>") },
    {
      case: "with an editor in it that says so in capitals",
      html: log("", '<div contenteditable="TRUE">Note</div>'),
    },
    {
      case: "with an editor of plain text in it",
      html: log("", '<div contenteditable="plaintext-only">Note</div>'),
    },
    {
      case: "that is an island in an editor, with an editor in it",
      html: editor(log('contenteditable="false"', "<div contenteditable>Note</div>")),
    },
    {
      case: "with a disclosure in it",
      html: log("", "<details><summary>Terms</summary>All</details>"),
    },
    {
      case: "with a summary that no details holds and that takes the keyboard",
      html: log("", '<summary tabindex="0">Terms</summary>'),
    },
    {
      case: "with a button in a box in it that holds it",
      html: log(
        "",
        '<div style="position: relative"><button style="position: absolute">Copy</button></div>',
      ),
    },
    {
      case: "with an option that the arrows come to from another",
      html: `<div role="listbox" aria-label="Sizes">${option("One", 0)}${log("", option("Two", -1))}</div>`,
    },
    {
      case: "with a native radio that the arrows come to from another",
      html: `<div role="radiogroup" aria-label="Sizes">${radio("One", 0)}${log("", radio("Two", -1))}</div>`,
    },
    {
      case: "with an option of a listbox that takes the keyboard",
      html: `<div role="listbox" aria-label="Sizes" tabindex="0">${log("", option("One", -1))}</div>`,
    },
    {
      case: "with an option that the arrows come to from another, in a cell of a grid",
      html: inCell(option("One", 0) + log("", option("Two", -1))),
    },
    {
      case: "with an item of a menu that opens from another",
      html: `<div role="menu" aria-label="File"><div role="menuitem" tabindex="0">New</div><div role="menu" aria-label="New">${log("", '<div role="menuitem" tabindex="-1">Window</div>')}</div></div>`,
    },
    {
      case: "with an item of a menu that opens from a menubar",
      html: `<div role="menubar" aria-label="File"><div role="menuitem" tabindex="0">New</div><div role="menu" aria-label="New">${log("", '<div role="menuitem" tabindex="-1">Window</div>')}</div></div>`,
    },
    {
      case: "with a button of a toolbar",
      html: `<div role="toolbar" aria-label="Text"><button>Bold</button>${log("", '<button tabindex="-1">Italic</button>')}</div>`,
    },
    {
      case: "with the cells of a treegrid",
      html: `<div role="treegrid" aria-label="Files"><div role="row"><div role="gridcell" tabindex="0">One</div></div>${log("", '<div role="row"><div role="gridcell" tabindex="-1">Two</div></div>')}</div>`,
    },
    { case: "with a frame in it", html: log("", '<iframe title="Map"></iframe>') },
    { case: "with a player in it", html: log("", "<video controls></video>") },
    {
      case: "that a combobox elsewhere controls",
      html: `<input role="combobox" aria-label="Size" aria-expanded="true" aria-controls="sizes"><div id="sizes" role="listbox" aria-label="Sizes" style="height: 100px; overflow-y: auto">${options}</div>`,
    },
    {
      case: "that a field elsewhere controls, with its active descendant",
      html: `<input aria-label="Size" aria-controls="log" aria-activedescendant="one">${log('role="listbox" aria-label="Sizes"', active)}`,
    },
    { case: "around the listbox that a combobox controls", html: popup },
    {
      case: "that a combobox elsewhere owns",
      html: `<input role="combobox" aria-label="Size" aria-owns="log">${sizes()}`,
    },
    { case: "that a field for a search controls", html: field('type="search"') + sizes() },
    { case: "that a field for an email controls", html: field('type="email"') + sizes() },
    { case: "that a field for a phone number controls", html: field('type="tel"') + sizes() },
    { case: "that a field for a URL controls", html: field('type="url"') + sizes() },
    { case: "that a field of no known type controls", html: field('type="size"') + sizes() },
    { case: "that a textarea controls", html: field("", "textarea") + sizes() },
    { case: "that a field of role none controls", html: field('role="none"') + sizes() },
    {
      case: "that an element with the role of a searchbox controls",
      html: field('tabindex="0" role="searchbox"', "div") + sizes(),
    },
    {
      case: "that a combobox controls, after a role that ARIA does not have",
      html: field('tabindex="0" role="picker COMBOBOX"', "div") + sizes("sizes ListBox"),
    },
    {
      case: "that is a grid a combobox controls",
      html: field('role="combobox"') + sizes("grid"),
    },
    {
      case: "in a listbox that takes the keyboard and has no active option yet",
      html: `<div role="listbox" aria-label="Sizes" tabindex="0" aria-activedescendant=""><div style="height: 100px; overflow-y: auto">${options}</div></div>`,
    },
  ])("passes one $case", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
    }),
  );

  // The caret scrolls the box in every engine where a text lies past its edge. Whether it comes to
  // the rest is not asked.
  it.effect.each([
    { case: "that hides a text", html: editor(log()) },
    {
      case: "of plain text that hides a text",
      html: editor(log(), "contenteditable=plaintext-only"),
    },
    {
      case: "that stays in place as the editor scrolls",
      html: editor(log("", "", "Last", "position: fixed")),
    },
    { case: "that hides an island alone", html: editor(log("", "", island("Last"))) },
    {
      case: "that hides an editor out of the tab order, in an island",
      html: editor(log("", "", island('<div contenteditable tabindex="-1">Last</div>'))),
    },
    {
      case: "in a drawing",
      html: editor(
        `<svg width="200" height="100"><foreignObject width="200" height="100">${log()}</foreignObject></svg>`,
      ),
    },
  ])("passes one in an editor $case, until it is no editor", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* unreachables).toEqual([]);
      element("#editor").removeAttribute("contenteditable");
      expect(yield* unreachables).toHaveLength(1);
    }),
  );

  it.effect.each([
    { case: "that is an island in an editor", html: editor(log('contenteditable="false"')) },
    { case: "that lies in an island of an editor", html: editor(island(log())) },
    {
      case: "in an editor out of the tab order, in an island of another",
      html: editor(island(`<div contenteditable tabindex="-1">${log()}</div>`)),
    },
    {
      case: "in a drawing that contenteditable is on",
      html: `<svg contenteditable="true" tabindex="0" width="200" height="100"><foreignObject width="200" height="100">${log()}</foreignObject></svg>`,
    },
  ])("reports one $case", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* unreachables).toEqual(down);
    }),
  );

  it.effect.each([
    { state: "out of the tab order", attribute: "tabindex", value: "-1" },
    { state: "invisible", attribute: "style", value: "visibility: hidden" },
  ])("passes one in an editor, until the editor is $state", ({ attribute, value }) =>
    Effect.gen(function* () {
      render(editor(log("", "", "Last", "visibility: visible")));

      expect(yield* unreachables).toEqual([]);
      element("#editor").setAttribute(attribute, value);
      expect(yield* unreachables).toEqual(down);
    }),
  );

  // The box is in use there, and the editor around the modal is not.
  it.effect.each([
    { state: "in use", attributes: "contenteditable" },
    { state: "inert", attributes: "contenteditable inert" },
  ])("reports one in a native modal in an editor that is $state", ({ attributes }) =>
    Effect.gen(function* () {
      render(editor(`<dialog open aria-label="Terms">${log()}</dialog>`, attributes));
      const dialog = document.querySelector("dialog");

      expect(yield* unreachables).toEqual([]);
      dialog?.close();
      dialog?.showModal();

      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

      expect(yield* unreachables).toEqual(down);
    }),
  );

  it.effect("passes one with a control in an open shadow root in it", () =>
    Effect.gen(function* () {
      render(log("", '<span id="host"></span>'));
      const root = element("#host").attachShadow({ mode: "open" });
      const button = document.createElement("button");
      button.textContent = "Copy";
      root.append(button);

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      button.disabled = true;
      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toHaveLength(1);
    }),
  );

  const native = (attributes = "", inside = "", id = "log") =>
    `<dialog id="${id}" ${attributes} aria-label="Terms" tabindex="-1" style="box-sizing: border-box; height: 100px; padding: 0; border: 0; overflow-y: auto">First<div style="height: 276px">${inside}</div>Last</dialog>`;

  // Opens what the platform itself puts on top of the page.
  const openNative = () => {
    for (const dialog of document.querySelectorAll<HTMLDialogElement>("dialog:not([open])"))
      dialog.showModal();

    for (const popup of document.querySelectorAll<HTMLElement>("[popover]")) popup.showPopover();
  };

  it.effect.each([
    { case: "the popup of a dialog", html: log('role="dialog" aria-label="Terms" tabindex="-1"') },
    { case: "the popup of an alert", html: log('role="alertdialog" tabindex="-1"') },
    { case: "a popover", html: log('popover="manual" tabindex="-1"') },
    { case: "a native dialog", html: native("open") },
    { case: "a native modal dialog", html: native() },
    {
      case: "a listbox around options out of the tab order",
      html: `<div id="sizes" role="listbox" aria-label="Sizes" tabindex="-1">${log("", option("One", -1))}</div>`,
      focused: "#sizes",
    },
    {
      case: "a listbox of which another option",
      html: `<div role="listbox" aria-label="Sizes"><div id="one" role="option" tabindex="-1">One</div>${log("", option("Two", -1))}</div>`,
      focused: "#one",
    },
    {
      case: "a menu that has no active item yet",
      html: log('role="menu" aria-label="Actions" tabindex="-1" aria-activedescendant=""'),
    },
    {
      case: "a menu that names its active item",
      html: log(
        'role="menu" aria-label="Actions" tabindex="-1" aria-activedescendant="cut"',
        '<div id="cut" role="menuitem">Cut</div>',
      ),
    },
    {
      case: "a listbox that names its active option",
      html: log(
        'role="listbox" aria-label="Sizes" tabindex="-1" aria-activedescendant="one"',
        '<div id="one" role="option">One</div>',
      ),
    },
    {
      case: "the overlay around a modal dialog",
      html: log("", '<div id="terms" role="dialog" aria-modal="true" tabindex="-1">Terms</div>'),
      focused: "#terms",
    },
  ])("passes $case while it has the focus", ({ html, focused = "#log" }) =>
    Effect.gen(function* () {
      render(html);
      openNative();
      focusOn(focused);

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      element(focused).blur();
      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual(down);
    }),
  );

  const showModal = (dialog: HTMLDialogElement | null) => {
    dialog?.showModal();
    dialog?.blur();
  };

  // The modal is in use, though the page around it is inert.
  it.effect("reports a native modal in an inert box, and passes it with a stop", () =>
    Effect.gen(function* () {
      render(`<div inert>${native("", '<button id="copy">Copy</button>')}</div>`);
      const dialog = document.querySelector("dialog");
      showModal(dialog);

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      element("#copy").blur();
      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      element("#copy").inert = true;
      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual(down);
      dialog?.setAttribute("inert", "");
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  const hint = '<div id="focused" role="dialog" aria-label="Hint" tabindex="-1">Hint</div>';

  it.effect.each([
    {
      case: "in a dialog, which has the focus elsewhere",
      html: `<div role="dialog" aria-label="Terms"><h2 id="focused" tabindex="-1">Terms</h2>${log()}</div>`,
    },
    { case: "around a dialog that is not modal and has the focus", html: log("", hint) },
    {
      case: "around a modal dialog that has the focus and does not scroll with it",
      html: log(
        "",
        '<div id="focused" role="dialog" aria-modal="true" tabindex="-1" style="position: fixed">Terms</div>',
      ),
    },
    {
      case: "in a dialog, around a box that has the focus and does not scroll with it",
      html: `<div role="dialog" aria-label="Terms">${log("", '<div id="focused" tabindex="-1" style="position: fixed">Terms</div>')}</div>`,
    },
    {
      case: "around a box that has the focus and is called modal, with no role of a dialog",
      html: log("", '<div id="focused" aria-modal="true" tabindex="-1">Terms</div>'),
    },
    {
      case: "in a popover that is shown and not open",
      html: `<div popover style="display: block; position: static"><h2 id="focused" tabindex="-1">Terms</h2>${log()}</div>`,
    },
    {
      case: "that is such a popover",
      html: log(
        "popover",
        '<div id="focused" tabindex="-1">Terms</div>',
        "Last",
        "display: block; box-sizing: border-box; padding: 0; border: 0",
      ),
    },
    {
      case: "that a combobox out of the tab order controls, without an active option,",
      html: `<input id="focused" role="combobox" aria-label="Size" tabindex="-1" aria-controls="log">${log('role="listbox" aria-label="Sizes"', active)}`,
    },
    {
      case: "in a dialog, around another one that has the focus",
      html: `<div role="dialog" aria-label="Terms">${log("", hint)}</div>`,
    },
  ])("reports one $case", ({ html }) =>
    Effect.gen(function* () {
      render(html);
      focusOn("#focused");

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual(down);
    }),
  );

  it.effect.each([
    {
      modal: "modal",
      html: `${log('aria-hidden="true"')}<div id="modal" role="dialog" aria-modal="true" aria-label="Terms"><button>Close</button></div>`,
    },
    {
      modal: "native modal",
      html: `${log()}<dialog id="modal" aria-label="Terms"><button>Close</button></dialog>`,
    },
    {
      modal: "native modal inside it",
      html: native("", '<dialog id="modal" aria-label="More"><button>Close</button></dialog>'),
    },
  ])("passes one behind an open $modal, until it is gone", ({ html }) =>
    Effect.gen(function* () {
      render(html);
      openNative();

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      element("#modal").remove();
      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  // What the browser or a dialog keeps the focus from drives nothing in the dialog.
  it.effect.each([
    { modal: "a native modal", open: "<dialog", close: "</dialog>", page: "" },
    {
      modal: "a modal dialog",
      open: '<div role="dialog" aria-modal="true"',
      close: "</div>",
      page: 'aria-hidden="true"',
    },
  ])("reports a list in $modal that a field behind it controls", ({ open, close, page }) =>
    Effect.gen(function* () {
      render(
        `<div ${page}>${field('role="combobox"')}</div>${open} id="modal" aria-label="Size">${sizes()}${close}`,
      );
      document.querySelector("dialog")?.showModal();

      // Chromium focuses the box itself, which a dialog that has the focus lets pass.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

      expect(yield* unreachables).toEqual(down);
      element("#modal").prepend(element("input"));
      expect(yield* unreachables).toEqual([]);
    }),
  );

  // Nothing takes the focus from a part that the page hides behind a modal dialog.
  it.effect.each([
    {
      case: "that a field with the focus controls",
      html: `<div data-page>${field('id="focused" tabindex="-1"')}</div><div role="dialog" aria-modal="true" aria-label="Size">${sizes()}</div>`,
    },
    {
      case: "with an option of a list of which another has the focus",
      html: `<div role="listbox" aria-label="Sizes"><div data-page><div id="focused" role="option" tabindex="-1">One</div></div>${log("", option("Two", -1))}</div><div role="dialog" aria-modal="true" aria-label="Terms">Terms</div>`,
    },
    {
      case: "that is a dialog which has the focus and holds the modal one",
      html: log(
        'role="dialog" aria-label="Rename"',
        '<div data-page id="focused" tabindex="-1">Rename</div><div role="dialog" aria-modal="true" aria-label="Discard">Discard</div>',
      ),
    },
  ])(
    "passes one $case, until the page hides what has the focus behind a modal dialog",
    ({ html }) =>
      Effect.gen(function* () {
        render(html);
        focusOn("#focused");

        expect(yield* unreachables).toEqual([]);
        element("[data-page]").setAttribute("aria-hidden", "true");
        expect(document.activeElement).toBe(element("#focused"));
        expect(yield* unreachables).toEqual(down);
      }),
  );

  // The native modal is on top of the other, whose page it was opened from.
  it.effect("reports a native modal opened from a page that a modal dialog hides", () =>
    Effect.gen(function* () {
      render(
        `<div aria-hidden="true">${native()}${log()}</div><div role="dialog" aria-modal="true" aria-label="Terms"><button>Close</button></div>`,
      );
      expect(yield* unreachables).toEqual([]);
      showModal(document.querySelector("dialog"));

      expect(yield* unreachables).toEqual(down);
    }),
  );

  it.effect.each([
    { modal: "a modal dialog", attributes: 'role="dialog" aria-modal="true"', found: [] },
    { modal: "a modal alert", attributes: 'role="alertdialog" aria-modal="true"', found: [] },
    { modal: "a box called modal", attributes: 'aria-modal="true"', found: down },
    {
      modal: "a hidden modal dialog",
      attributes: 'role="dialog" aria-modal="true" hidden',
      found: down,
    },
    {
      modal: "an inert modal dialog",
      attributes: 'role="dialog" aria-modal="true" inert',
      found: down,
    },
  ])("asks for a dialog in use before one that is hidden: $modal", ({ attributes, found }) =>
    Effect.gen(function* () {
      render(
        `${log('aria-hidden="true"')}<div id="host"><div ${attributes} aria-label="Terms"><button>Close</button></div></div>`,
      );

      expect(yield* unreachables).toEqual(found);
      const host = element("#host");
      const inside = [...host.children];
      host.attachShadow({ mode: "open" }).append(...inside);
      expect(yield* unreachables).toEqual(found);
    }),
  );

  // Inertness goes down the tree as it is drawn, so through a slot.
  it.effect("reports one in a slot, until the box around the slot is inert", () =>
    Effect.gen(function* () {
      render(`<div id="host">${log()}</div>`);
      const box = document.createElement("div");
      box.append(document.createElement("slot"));
      element("#host").attachShadow({ mode: "open" }).append(box);

      expect(yield* unreachables).toEqual(down);
      box.inert = true;
      expect(yield* unreachables).toEqual([]);
    }),
  );

  const ids = Effect.map(audit({ rules: ["Focus"] }), (findings) => findings.map(({ at }) => at));

  // The order they were opened in tells which is on top, and not their order in the page.
  it.effect.each([
    { order: "in the order of the page", first: 0, second: 1 },
    { order: "against the order of the page", first: 1, second: 0 },
  ])("reports the upper of two native modals opened $order", ({ first, second }) =>
    Effect.gen(function* () {
      render(native("", "", "one") + native("", "", "two"));
      const dialogs = document.querySelectorAll("dialog");
      const lower = dialogs[first] ?? null;
      const upper = dialogs[second] ?? null;
      showModal(lower);
      showModal(upper);

      expect(yield* ids).toEqual([`dialog#${upper?.id} "Terms"`]);
      upper?.close();
      lower?.blur();
      expect(yield* ids).toEqual([`dialog#${lower?.id} "Terms"`]);
    }),
  );

  it.effect(
    "reports each native modal out of the window that holds no other, and not the page",
    () =>
      Effect.gen(function* () {
        render(
          `<style>dialog { left: -9999px; margin: 0; }</style>${log()}${native("", "", "one")}${native("", "<dialog>More</dialog>", "two")}${native("", "", "three")}`,
        );

        for (const dialog of document.querySelectorAll("dialog")) showModal(dialog);

        expect(yield* ids).toEqual(['dialog#one "Terms"', 'dialog#three "Terms"']);
      }),
  );

  it.effect("passes a native modal behind one of a shadow root, until it is gone", () =>
    Effect.gen(function* () {
      render(`${native()}<div id="host"></div>`);
      const lower = document.querySelector("dialog");
      showModal(lower);
      const upper = document.createElement("dialog");
      upper.append(document.createElement("button"));
      element("#host").attachShadow({ mode: "open" }).append(upper);
      upper.showModal();

      expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toEqual([]);
      upper.close();
      lower?.blur();
      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  // Each scrolls, with all its text in view; the same box with a line past its edge is reported.
  it.effect.each([
    { past: "an empty box", html: `<div style="height: 200px"></div>` },
    { past: "its padding", html: `<div style="height: 30px"></div>`, css: "padding-bottom: 90px" },
    {
      past: "a visually hidden text",
      html: `<div style="height: 200px"></div><span class="visually-hidden">Last</span>`,
    },
    {
      past: "a text that a box in it hides",
      html: `<div style="height: 200px"></div><div style="height: 0; overflow: hidden"><span>Last</span></div><div style="height: 100px"></div>`,
    },
    {
      past: "a text that hides itself",
      html: `<div style="height: 200px"></div><div style="height: 0; overflow: hidden">Last</div><div style="height: 100px"></div>`,
    },
    {
      past: "a text at opacity 0",
      html: `<div style="height: 200px"></div><div style="opacity: 0">Last</div>`,
    },
    ...[
      "inset(50% round 4px)",
      "inset(12px 0)",
      "inset(0 100% 0 0)",
      "circle(0)",
      "ellipse(9px 0)",
      "ellipse(closest-side 0)",
      "ellipse(farthest-side 0%)",
      "ellipse(at 0px 0px)",
      "ellipse(at 0 50%)",
      "ellipse(at 100% 12px)",
      "ellipse(at 10px 24px)",
      "ellipse(9px closest-side at 10px 0)",
      "circle(at 10px 0)",
    ].map((path) => ({
      past: `a text that clip-path: ${path} hides`,
      html: `<div style="height: 200px"></div><div style="clip-path: ${path}">Last</div>`,
    })),
    {
      past: "a positioned text that the clip path of a static box hides",
      html: `<div style="height: 200px"></div><div style="clip-path: inset(50%)"><div style="position: absolute">Last</div></div>`,
    },
    {
      past: "a text that the clip path of an inline element hides",
      html: `<div style="height: 200px"></div><span style="clip-path: inset(50%)">Last</span>`,
    },
    {
      past: "a text of visibility: hidden",
      html: `<div style="height: 200px"></div><div style="visibility: hidden">Last</div>`,
    },
    {
      past: "a text that only a search of the page shows",
      html: `<div style="height: 200px"></div><div hidden="until-found">Last</div><div style="height: 50px"></div>`,
    },
    {
      past: "a text of display: contents that only a search of the page shows",
      html: `<div style="height: 200px"></div><div hidden="until-found"><span style="display: contents">Last</span></div><div style="height: 50px"></div>`,
    },
    {
      past: "an empty box, at twice its size,",
      html: `<div style="height: 40px"></div>Second<div style="height: 200px"></div>`,
      css: "scale: 2",
    },
    {
      past: "a text at a scale of 0",
      html: `<div style="height: 200px"></div><div style="height: 24px; overflow: hidden; scale: 0">Last</div>`,
    },
    {
      past: "an empty box, at twice its size by a zoom,",
      html: `<div style="height: 40px"></div>Second<div style="height: 200px"></div>`,
      css: "zoom: 2",
    },
    {
      past: "an empty box, and a text the window holds",
      html: `<div style="height: 200px"></div><div style="position: fixed; top: 130px">Last</div>`,
    },
    {
      past: "an empty box, and a text placed out of its reach",
      html: `<div style="height: 200px"></div><div style="position: absolute; top: -9999px">Last</div>`,
    },
    {
      past: "an empty box, and a text above its start",
      html: `<div style="height: 200px"></div><div style="position: absolute; top: -40px">Last</div>`,
    },
    {
      past: "an empty box, and a text left of its start",
      html: `<div style="width: 300px; height: 200px"></div><div style="position: absolute; left: -150px">Last</div>`,
      css: "width: 100px",
    },
    {
      past: "an empty box, and a text right of its start, written from right to left,",
      html: `<div style="width: 300px; height: 200px"></div><div style="position: absolute; left: 150px">Last</div>`,
      css: "width: 100px; direction: rtl",
    },
  ])("passes one with only $past past its edge", ({ html, css = "" }) =>
    Effect.gen(function* () {
      render(
        `<div id="log" style="position: relative; box-sizing: border-box; height: 100px; overflow-y: auto; ${css}">First${html}</div>`,
      );
      const log = element("#log");

      expect(log.scrollHeight - log.clientHeight).toBeGreaterThan(30);
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
      const last = document.createElement("div");
      last.textContent = "Last";
      last.style.cssText = "position: absolute; top: 110px";
      log.append(last);
      expect((yield* reasons({ rules: ["Focus"] })).map(({ reason }) => reason._tag)).toEqual([
        "Unreachable",
      ]);
    }),
  );

  it.effect.each([
    "inset(0)",
    "inset(11px 0)",
    "inset(11.8px 0)",
    "ellipse(at 10px 12px)",
    "ellipse(closest-side 9px)",
    "ellipse(9px farthest-side at 10px 0)",
    "circle(farthest-side at 10px 0)",
    "circle(at 10px 12px)",
    "circle(9px)",
  ])("reports one that hides a text of which clip-path: %s leaves a part", (path) =>
    Effect.gen(function* () {
      render(log("", "", `<div style="clip-path: ${path}">Last</div>`));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual(down);
    }),
  );

  it.effect(
    "passes one that a clip path around it hides, and reports it as a popover, which is on top",
    () =>
      Effect.gen(function* () {
        render(`<div style="clip-path: inset(50%); scale: 1 -1">${log()}</div>`);

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
        const box = element("#log");
        box.popover = "manual";
        box.showPopover();
        expect((yield* reasons({ rules: ["Focus"] })).filter(isUnreachable)).toHaveLength(1);
      }),
  );

  // What is on top is painted beside the page, and a box without one paints nothing to fade.
  it.effect("reports one on top of a box at opacity 0, until it is at opacity 0 itself", () =>
    Effect.gen(function* () {
      render(
        `<style id="ring"></style>Page<div style="opacity: 0">${log('popover="manual"')}</div>`,
      );
      const box = element("#log");

      expect(yield* unreachables).toEqual([]);
      box.showPopover();
      expect(yield* unreachables).toHaveLength(1);
      box.style.opacity = "0";
      expect(yield* unreachables).toEqual([]);
      box.style.opacity = "";
      // The advice of the finding is no fault either: its ring shows.
      box.tabIndex = 0;
      expect(yield* tags).toEqual([]);
      box.className = "own-colors";
      element("#ring").append(
        "#log:focus-visible { outline: 2px solid #eee; outline-offset: -2px; }",
      );
      expect(yield* tags).toEqual(["LowContrast"]);
    }),
  );

  it.effect("reports one in an element without a box, whose opacity hides nothing", () =>
    Effect.gen(function* () {
      render(`<div id="holder" style="opacity: 0; display: contents">${log()}</div>`);

      expect(yield* unreachables).toEqual(down);
      element("#holder").style.display = "block";
      expect(yield* unreachables).toEqual([]);
    }),
  );

  const skipped = (inside: string) => `<section class="skipped">${inside}</section>`;

  const skipping = "<style>.skipped { content-visibility: auto; }</style>";

  // An engine may leave such a section out while it is out of sight, and each does so in its own way.
  it.effect.each([
    { hides: "a text in such a section", html: log("", "", skipped("Last")) },
    { hides: "a picture in such a section", html: log("", "", skipped(picture(24))) },
    { hides: "a text in a box in it", html: log("", "", skipped("<div><b>Last</b></div>")) },
    {
      hides: "a section far down the page",
      html: `<div style="height: 9000px"></div>${log("", "", skipped("Last"))}`,
    },
    { hides: "its text and lies in such a section", html: skipped(log()) },
    { hides: "its text and is such a section", html: log('class="skipped"') },
  ])("passes one that hides $hides, until content-visibility is not auto", ({ html }) =>
    Effect.gen(function* () {
      render(skipping + html);

      expect(yield* unreachables).toEqual([]);
      element(".skipped").classList.remove("skipped");
      expect(yield* unreachables).toEqual(down);
    }),
  );

  // To lay a section out and let it go again would take its height, and the scroll with it.
  it.effect.each([
    {
      section: "in sight, whose text reaches past its side",
      down: 200,
      html: `<section style="content-visibility: auto"><div style="height: 300px; margin-left: -20px">First</div>Last</section>`,
      scrolled: 224,
      to: 3000,
      fires: ["scroll", "contentvisibilityautostatechange"],
    },
    {
      section: "out of sight, of a height of its own, whose text reaches past its side",
      down: 9000,
      html: `<section style="content-visibility: auto; contain-intrinsic-height: 800px"><div style="height: 300px; margin-left: -20px">First</div>Last</section>`,
      scrolled: 680,
      to: 9000,
      fires: ["scroll", "contentvisibilityautostatechange"],
    },
    {
      section: "past its edge, by an inline style that is important",
      down: 200,
      html: `<div style="height: 800px"></div><section style="content-visibility: auto !important">Last</section>`,
      scrolled: 680,
      to: 3000,
      fires: ["scroll"],
    },
  ])(
    "leaves the page alone with a section $section",
    ({ down: before, html, scrolled, to, fires }) =>
      Effect.gen(function* () {
        render(
          `<div style="height: ${before}px"></div><div id="log" style="height: 100px; overflow-y: auto">${html}</div><div style="height: 5000px"></div>`,
        );
        const box = element("#log");
        const heard: Array<string> = [];

        const hear = ({ type }: Event) => {
          heard.push(type);
        };

        const types = ["scroll", "contentvisibilityautostatechange"];
        onTestFinished(() => {
          for (const type of types) document.removeEventListener(type, hear, true);
        });
        window.scrollTo(0, 60);
        yield* Effect.promise(() => afterFrames(3));
        box.scrollTop = scrolled;
        yield* Effect.promise(() => afterFrames(6));

        for (const type of types) document.addEventListener(type, hear, true);
        const adopted = [...document.adoptedStyleSheets];
        const { scrollHeight } = box;

        expect(box.scrollTop).toBe(scrolled);
        const found = yield* unreachables;
        yield* Effect.promise(() => afterFrames(6));

        expect([box.scrollTop, window.scrollY, box.scrollHeight]).toEqual([
          scrolled,
          60,
          scrollHeight,
        ]);
        expect(heard).toEqual([]);
        expect([...document.adoptedStyleSheets]).toEqual(adopted);
        expect(found).toEqual([]);
        window.scrollTo(0, to);
        yield* Effect.promise(() => afterFrames(6));
        expect(heard).toEqual(expect.arrayContaining(fires));
      }),
  );

  it.effect("reports the outer of two as well where the inner does not scroll with it", () =>
    Effect.gen(function* () {
      render(
        `<div id="outer" style="height: 200px; overflow-y: auto">Above<div style="height: 300px"></div><div id="holder">${log()}</div>Below</div>`,
      );

      expect(yield* unreachables).toHaveLength(1);
      element("#holder").style.position = "fixed";
      expect(yield* unreachables).toHaveLength(2);
    }),
  );

  // `overflow-x: auto` makes the box scroll down too, by the few pixels the font reaches past its
  // line.
  it.effect.each(["1", "0.9"])("passes a heading set at a line-height of %s", (height) =>
    Effect.gen(function* () {
      render(
        `<div id="title" style="overflow-x: auto; font: 64px/${height} sans-serif"><span>Type</span></div>`,
      );
      const title = element("#title");

      expect(title.scrollHeight - title.clientHeight).toBeGreaterThan(0);
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );
});
