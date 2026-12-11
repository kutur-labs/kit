// The Focus rule (WCAG 2.4.7, 1.4.11, 2.4.11, 2.4.13): no change, faint or thin outlines and
// rings, rings on pseudo-elements, a covered element, and an active descendant the app marks.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audit, audited, element, reasons, render } from "./fixture.ts";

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

  it.effect(
    "reports a focus style without an outline or ring at the strict level, which cannot judge it, and passes it at AA",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save { background: #fff; } #save:focus-visible { outline: none; background: #fefefe; }</style><div class="own-colors"><button id="save">Save</button></div>`,
        );

        expect(yield* audit()).toEqual([
          {
            rule: "Focus",
            at: 'button#save "Save"',
            message:
              'button#save "Save" changes under keyboard focus, but with neither an outline nor a box-shadow ring, so the audit cannot tell whether the change shows: a faint shift in background or color leaves keyboard users lost (WCAG 2.4.7, 1.4.11). Give :focus-visible an outline of 3:1.',
          },
        ]);
        expect(yield* audit({ level: "AA" })).toEqual([]);
      }),
  );

  it.effect("reports a focus outline over a gradient as one it cannot measure", () =>
    Effect.gen(function* () {
      render(
        `<style>#save { background: #222; color: #fff; border: 1px solid #fff; }</style><div id="backdrop" style="forced-color-adjust: none; background: linear-gradient(#111, #1a1a1a); padding: 30px"><button id="save">Save</button></div>`,
      );

      expect(yield* audit({ level: "AA" })).toEqual([
        {
          rule: "Unmeasured",
          at: 'button#save "Save"',
          message:
            'button#save "Save" cannot be measured: its focus outline lies over the background image or gradient of div#backdrop "Save", which the audit does not read (WCAG 1.4.11). Check by eye that the focus outline reaches 3:1 against every part of it, then record that in the option checkedByEye: { "#save": ["focus outline"] }.',
        },
      ]);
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

  it.effect(
    "reports at the strict level a focus change of background beside a hidden ::after outline, which is no ring",
    () =>
      Effect.gen(function* () {
        render(
          `<style>#save:focus-visible { background: #eee; }</style>${ringAfter("outline: 2px solid #000; display: none")}`,
        );

        expect(yield* audit()).toEqual([
          {
            rule: "Focus",
            at: 'button#save "Save"',
            message:
              'button#save "Save" changes under keyboard focus, but with neither an outline nor a box-shadow ring, so the audit cannot tell whether the change shows: a faint shift in background or color leaves keyboard users lost (WCAG 2.4.7, 1.4.11). Give :focus-visible an outline of 3:1.',
          },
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

const { Covered, LowContrast, Thin, Unchanged, Unjudged } = Audit.FocusReason.cases;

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
    {
      case: "a change it cannot judge",
      style: "outline: none; background: #fefefe",
      reason: Unjudged.make({}),
    },
  ])("carries $case as its reason", ({ style, reason }) =>
    Effect.gen(function* () {
      render(save(style));

      expect(yield* reasons()).toEqual([{ rule: "Focus", reason }]);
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

  // `overflow: clip` paints past its box by its clip margin, where the engine supports it.
  it.effect("passes an outline inside the clip margin of overflow: clip, where it shows", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" id="frame" style="overflow: clip; overflow-clip-margin: 8px; width: 44px; height: 44px; margin: 20px"><button style="width: 44px; height: 44px; border: 2px solid #000; background: #fff; color: #000; padding: 0">X</button></div>`,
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
