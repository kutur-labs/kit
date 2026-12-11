// The Edge rule (WCAG 1.4.11): control edges, hairline fields, rings, marks, and an edge over an
// image, which it reports as Unmeasured.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { describe, expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audit, audited, forcedColors, reasons, render } from "./fixture.ts";

layer(audited, { buildPerTest: true })("edge", (it) => {
  it.effect("passes a checkbox whose border reaches 3:1", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #949494; background: #fff"></button></div>`,
      );

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("reports a checkbox whose border stays below 3:1", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #c8c8c8; background: #fff"></button></div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Edge",
          at: 'button#terms "Terms"',
          message:
            'button#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
        },
      ]);
    }),
  );

  it.effect("measures a visually hidden input through its label", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><input type="file" id="upload" class="visually-hidden"><label for="upload" style="display: inline-block; padding: 12px; border: 1px dashed #c8c8c8">Drop a file</label></div>`,
      );

      expect(yield* audit()).toEqual([
        {
          rule: "Edge",
          at: 'label "Drop a file"',
          message:
            'label "Drop a file" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
        },
      ]);
    }),
  );

  it.effect(
    "measures a control that overflows its parent against what lies behind the parent",
    () =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors" style="padding: 16px 0"><div style="display: flex; align-items: center; height: 4px; background: #222"><div role="slider" aria-label="Volume" aria-valuenow="50" style="width: 16px; height: 16px; box-sizing: border-box; border: 1px solid #000; border-radius: 50%; background: #fff"></div></div></div>`,
        );

        expect(yield* audit({ level: "AA" })).toEqual([]);
      }),
  );

  // A text field drawn as many design systems draw them: a hairline and a fill at rest.
  const field = (fill: string) =>
    `<div class="own-colors"><input id="name" aria-label="Name" style="height: 44px; border: 1px solid #e5e5e5; background: ${fill}"></div>`;

  it.effect("reports a field with a faint edge that hairline does not name", () =>
    Effect.gen(function* () {
      render(field("#f2f2f2"));

      expect(yield* audit()).toEqual([
        {
          rule: "Edge",
          at: 'input#name "Name"',
          message:
            'input#name "Name" has an edge of 1.25:1 against what is behind it (#e5e5e5 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border. A field that rests at a faint edge with a fill of its own is named by the hairline option.',
        },
      ]);
    }),
  );

  it.effect.runIf(!forcedColors)(
    "passes a field that hairline names while a fill of its own marks it",
    () =>
      Effect.gen(function* () {
        render(field("#f2f2f2"));

        expect(yield* audit({ hairline: "input" })).toEqual([]);
      }),
  );

  describe.runIf(!forcedColors)("a field that hairline names", () => {
    it.effect.each([
      { fill: "transparent", shown: "#ffffff", ratio: "1" },
      { fill: "#fcfcfc", shown: "#fcfcfc", ratio: "1.02" },
    ])(
      "reports a field that hairline names but $fill fills too faintly to see",
      ({ fill, shown, ratio }) =>
        Effect.gen(function* () {
          render(field(fill));

          expect(yield* audit({ hairline: "input" })).toEqual([
            {
              rule: "Edge",
              at: 'input#name "Name"',
              message: `input#name "Name" has an edge of 1.25:1 and a fill of ${ratio}:1 against what is behind it (${shown} on #ffffff). It matches hairline, which lets a field rest at a faint edge only while a fill of its own, at least 1.05:1, marks it (WCAG 1.4.11). Darken its fill, or its border to 3:1.`,
            },
          ]);
        }),
    );
  });

  it.effect.runIf(forcedColors)(
    "asks a field that hairline names for a 3:1 edge under forced colors, which drop its fill",
    () =>
      Effect.gen(function* () {
        render(field("#f2f2f2"));

        expect((yield* audit({ hairline: "input" })).map(({ rule, at }) => ({ rule, at }))).toEqual(
          [{ rule: "Edge", at: 'input#name "Name"' }],
        );
      }),
  );

  // A field that holds a chip beside its input: the box is the field, the input draws nothing.
  const framed = (fill: string) =>
    `<style>#tags:focus-within { outline: 2px solid #000; outline-offset: 2px; } #name:focus-visible { outline: none; }</style><div class="own-colors"><div id="tags" style="display: flex; align-items: center; gap: 4px; height: 44px; border: 1px solid #e5e5e5; background: ${fill}"><span>poem</span><input id="name" aria-label="Name" style="flex: 1; height: 44px; border: 0; background: transparent"></div></div>`;

  it.effect.runIf(!forcedColors)(
    "measures an input that a box hairline names frames as that box, focus ring included",
    () =>
      Effect.gen(function* () {
        render(framed("#f2f2f2"));

        expect(yield* audit({ hairline: "input, #tags" })).toEqual([]);
      }),
  );

  it.effect.runIf(!forcedColors)("reports the frame of such an input that fills too faintly", () =>
    Effect.gen(function* () {
      render(framed("transparent"));

      expect(
        (yield* audit({ hairline: "input, #tags" })).map(({ rule, at }) => ({ rule, at })),
      ).toEqual([{ rule: "Edge", at: 'div#tags "poem"' }]);
    }),
  );

  it.effect.runIf(!forcedColors)(
    "reports a borderless input when hairline names no frame around it",
    () =>
      Effect.gen(function* () {
        render(framed("#f2f2f2"));

        expect((yield* audit({ hairline: "input" })).map(({ rule, at }) => ({ rule, at }))).toEqual(
          [{ rule: "Edge", at: 'input#name "Name"' }],
        );
      }),
  );

  it.effect(
    "passes a control by its most contrasting part: a dark fill inside a light border, or an underline",
    () =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors"><button role="checkbox" aria-checked="true" id="terms" aria-label="Terms" style="border: 2px solid #fff; background: #333"></button><input id="name" aria-label="Name" style="height: 44px; border: 0; border-bottom: 2px solid #555; background: transparent"></div>`,
        );

        expect(yield* audit()).toEqual([]);
      }),
  );

  // A field whose edge at rest is an outline inside its box, which gives way to the focus ring.
  const outlined = (color: string) =>
    `<style>#name { height: 44px; border: 0; outline: 1px solid ${color}; outline-offset: -1px; background: #fff; } #name:focus-visible { outline: 2px solid #000; outline-offset: 2px; }</style><div class="own-colors"><input id="name" aria-label="Name"></div>`;

  it.effect("passes a field whose outline at rest reaches 3:1", () =>
    Effect.gen(function* () {
      render(outlined("#555"));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("reports a field whose outline at rest stays below 3:1", () =>
    Effect.gen(function* () {
      render(outlined("#c8c8c8"));

      expect(yield* audit()).toEqual([
        {
          rule: "Edge",
          at: 'input#name "Name"',
          message:
            'input#name "Name" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border. A field that rests at a faint edge with a fill of its own is named by the hairline option.',
        },
      ]);
    }),
  );

  // A box whose edge is a ring of its shadow, as a look of shadows draws a hairline.
  const ringed = (color: string) =>
    `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 0; background: #fff; box-shadow: 0 0 0 1px ${color}, 0 1px 1px #0002"></button></div>`;

  it.effect.runIf(!forcedColors)("passes a box whose shadow's ring reaches 3:1", () =>
    Effect.gen(function* () {
      render(ringed("#8f8f8f"));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(!forcedColors)("reports a box whose shadow's ring stays below 3:1", () =>
    Effect.gen(function* () {
      render(ringed("#c8c8c8"));

      expect(yield* audit()).toEqual([
        {
          rule: "Edge",
          at: 'button#terms "Terms"',
          message:
            'button#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
        },
      ]);
    }),
  );

  // A faint box with a black tick, which `svg` and `path` style.
  const ticked = (svg: string, path: string) =>
    `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 0; background: #f4f4f4"><svg viewBox="0 0 16 16" width="16" height="16" style="${svg}"><path d="M2 8 6 12 14 4" pathLength="1" stroke="#000" fill="none" stroke-width="2" style="${path}"/></svg></button></div>`;

  it.effect.each([
    { shown: "a dash", path: "stroke-dasharray: 1; stroke-dashoffset: 0" },
    { shown: "a fill under a stroke of no width", path: "stroke-width: 0; fill: #000" },
  ])("passes a faint box by a tick that shows by $shown", ({ path }) =>
    Effect.gen(function* () {
      render(ticked("", path));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.each([
    { hidden: "the SVG's opacity", svg: "opacity: 0", path: "" },
    { hidden: "the path's opacity", svg: "", path: "opacity: 0" },
    { hidden: "an opacity of 0.01", svg: "", path: "opacity: 0.01" },
    { hidden: "its stroke-opacity", svg: "", path: "stroke-opacity: 0" },
    {
      hidden: "the fill-opacity of its fill",
      svg: "",
      path: "stroke: none; fill: #000; fill-opacity: 0",
    },
    {
      hidden: "a dash offset of its length",
      svg: "",
      path: "stroke-dasharray: 1; stroke-dashoffset: 1",
    },
    { hidden: "a scale of 0", svg: "", path: "transform: scale(0)" },
  ])(
    "reports a faint box whose tick $hidden hides or fades, however dark the tick",
    ({ svg, path }) =>
      Effect.gen(function* () {
        render(ticked(svg, path));

        expect(yield* audit()).toEqual([
          {
            rule: "Edge",
            at: 'button#terms "Terms"',
            message:
              'button#terms "Terms" has an edge of 1.09:1 against what is behind it (#f4f4f4 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
          },
        ]);
      }),
  );

  it.effect("reports a control over a gradient as one it cannot measure", () =>
    Effect.gen(function* () {
      render(
        `<div id="backdrop" style="forced-color-adjust: none; background: linear-gradient(#111, #222); padding: 20px"><input id="name" aria-label="Name" style="height: 44px; border: 1px solid #333; background: transparent; color: #fff"></div>`,
      );

      // Its focus outline lies over the gradient too.
      expect(yield* audit()).toEqual([
        {
          rule: "Unmeasured",
          at: 'input#name "Name"',
          message:
            'input#name "Name" cannot be measured: its focus outline lies over the background image or gradient of div#backdrop, which the audit does not read (WCAG 1.4.11). Check by eye that the focus outline reaches 3:1 against every part of it, then record that in the option checkedByEye: { "#name": ["focus outline"] }.',
        },
        {
          rule: "Unmeasured",
          at: 'input#name "Name"',
          message:
            'input#name "Name" cannot be measured: its edge lies over the background image or gradient of div#backdrop, which the audit does not read (WCAG 1.4.11). Check by eye that the edge reaches 3:1 against every part of it, then record that in the option checkedByEye: { "#name": ["edge"] }.',
        },
      ]);
    }),
  );

  // A button without text whose mark `path` draws.
  const iconButton = (path: string) =>
    `<div class="own-colors"><button id="close" aria-label="Close" style="border: 0; background: #fff"><svg viewBox="0 0 16 16" width="16" height="16">${path}</svg></button></div>`;

  const faintMark = {
    rule: "Edge",
    at: 'button#close "Close"',
    message:
      'button#close "Close" draws its mark at 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A button without text is known by its mark, which needs 3:1 (WCAG 1.4.11). Darken the mark.',
  };

  // The line's fill, black unless set, covers nothing.
  it.effect("measures a button without text by its mark", () =>
    Effect.gen(function* () {
      render(iconButton(`<path d="M2 2 14 14" stroke="#c8c8c8" stroke-width="2"/>`));

      expect(yield* audit()).toEqual([faintMark]);
    }),
  );

  it.effect.each([
    { fill: "#000", found: [] },
    { fill: "#c8c8c8", found: [faintMark] },
  ])(
    "measures an icon filled with $fill under a stroke of no width by its fill",
    ({ fill, found }) =>
      Effect.gen(function* () {
        render(
          iconButton(
            `<path d="M4 4h8v8H4z" stroke="currentColor" fill="${fill}" stroke-width="0"/>`,
          ),
        );

        expect(yield* audit()).toEqual(found);
      }),
  );

  // A halo: the stroke blends into the button, and the fill inside it draws the mark.
  it.effect("measures an icon by its fill when its stroke matches the button", () =>
    Effect.gen(function* () {
      render(
        iconButton(`<path d="M4 4h8v8H4z" style="stroke: #fff; fill: #000" stroke-width="2"/>`),
      );

      expect(yield* audit()).toEqual([]);
    }),
  );
});

const { FaintFill, LowContrast } = Audit.EdgeReason.cases;

layer(audited, { buildPerTest: true })("edge, as measured", (it) => {
  it.effect.runIf(!forcedColors)(
    "carries the contrast, the colors and the part that drew the edge",
    () =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 0; background: #fff; box-shadow: 0 0 0 1px #c8c8c8"></button><button id="close" aria-label="Close" style="border: 0; background: #fff"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 2 14 14" stroke="#c8c8c8" stroke-width="2"/></svg></button></div>`,
        );

        const low = {
          contrast: 1.6730922959950039,
          required: 3,
          edge: "#c8c8c8",
          surface: "#ffffff",
        } as const;

        expect(yield* reasons()).toEqual([
          { rule: "Edge", reason: LowContrast.make({ ...low, by: "shadow" }) },
          { rule: "Edge", reason: LowContrast.make({ ...low, by: "mark" }) },
        ]);
      }),
  );

  it.effect.runIf(!forcedColors)(
    "carries both ratios of a hairline field whose fill is faint",
    () =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors"><input id="name" aria-label="Name" style="height: 44px; border: 1px solid #e5e5e5; background: #fcfcfc"></div>`,
        );

        expect(yield* reasons({ hairline: "input" })).toEqual([
          {
            rule: "Edge",
            reason: FaintFill.make({
              edgeContrast: 1.259690935041431,
              fillContrast: 1.0259463889772262,
              required: 1.05,
              fill: "#fcfcfc",
              surface: "#ffffff",
            }),
          },
        ]);
      }),
  );

  it.effect("names what lies over an image and the element that draws it", () =>
    Effect.gen(function* () {
      render(
        `<div id="backdrop" style="forced-color-adjust: none; background: linear-gradient(#111, #222); padding: 20px"><input id="name" aria-label="Name" style="height: 44px; border: 1px solid #333; background: transparent; color: #fff"></div>`,
      );

      expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([
        new Audit.Unmeasured({
          at: 'input#name "Name"',
          pseudo: null,
          wcag: ["1.4.11"],
          what: "edge",
          backdrop: "div#backdrop",
          reason: Audit.UnmeasuredReason.cases.OverImage.make({}),
          message:
            'input#name "Name" cannot be measured: its edge lies over the background image or gradient of div#backdrop, which the audit does not read (WCAG 1.4.11). Check by eye that the edge reaches 3:1 against every part of it, then record that in the option checkedByEye: { "#name": ["edge"] }.',
        }),
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("edge, of widgets drawn with a role", (it) => {
  const atOf = Effect.map(audit({ rules: ["Edge"] }), (findings) =>
    findings.map(({ rule, at }) => ({ rule, at })),
  );

  it.effect.each([
    {
      widget: "a text box",
      html: `<div role="textbox" contenteditable="true" id="note" aria-label="Note" style="border: 1px solid BORDER; min-height: 44px; width: 200px"></div>`,
      at: 'div#note "Note"',
    },
    {
      widget: "a combobox",
      html: `<div role="combobox" tabindex="0" aria-expanded="false" id="fruit" aria-label="Fruit" style="border: 1px solid BORDER; height: 44px; width: 200px"></div>`,
      at: 'div#fruit "Fruit"',
    },
    {
      widget: "a spin button",
      html: `<div role="spinbutton" tabindex="0" aria-valuenow="1" id="count" aria-label="Count" style="border: 1px solid BORDER; height: 44px; width: 80px"></div>`,
      at: 'div#count "Count"',
    },
  ])("measures $widget as it does a field", ({ html, at }) =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${html.replace("BORDER", "#eee")}</div>`);
      expect(yield* atOf).toEqual([{ rule: "Edge", at }]);
    }),
  );

  it.effect("passes the same widgets at a 3:1 edge", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><div role="textbox" contenteditable="true" aria-label="Note" style="border: 1px solid #767676; min-height: 44px; width: 200px"></div><div role="combobox" tabindex="0" aria-expanded="false" aria-label="Fruit" style="border: 1px solid #767676; height: 44px; width: 200px"></div><div role="spinbutton" tabindex="0" aria-valuenow="1" aria-label="Count" style="border: 1px solid #767676; height: 44px; width: 80px"></div></div>`,
      );

      expect(yield* atOf).toEqual([]);
    }),
  );

  // A listbox shows its options' text, which tells it apart, as a native select's list does;
  // its edge is no part of what identifies it (WCAG 1.4.11).
  it.effect("passes a listbox of a faint edge, which its options identify", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><div role="listbox" tabindex="0" aria-label="Fruit" style="border: 1px solid #eee; width: 200px"><div role="option" aria-selected="true" style="min-height: 44px">Apple</div><div role="option" aria-selected="false" style="min-height: 44px">Pear</div></div></div>`,
      );

      expect(yield* atOf).toEqual([]);
    }),
  );

  // aria-disabled disables nothing on a box with no role, nor does a `disabled` attribute.
  it.effect.each([
    { wrapper: '<div aria-disabled="true">', disabled: false },
    { wrapper: "<div disabled>", disabled: false },
    { wrapper: '<div role="group" aria-disabled="true">', disabled: true },
  ])("measures a field inside $wrapper unless that disables it", ({ wrapper, disabled }) =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors">${wrapper}<input id="name" aria-label="Name" style="border: 1px solid #eee; background: #fff; color: #000; height: 44px"></div></div>`,
      );

      expect(yield* atOf).toEqual(disabled ? [] : [{ rule: "Edge", at: 'input#name "Name"' }]);
    }),
  );

  const icon = (mark: string) =>
    `<div class="own-colors"><button id="close" aria-label="Close" style="width: 44px; height: 44px; border: 0; background: transparent; padding: 14px">${mark}</button></div>`;

  it.effect("measures a mark drawn by a box inside a button without text", () =>
    Effect.gen(function* () {
      render(
        icon(`<span style="display: block; width: 16px; height: 16px; background: #eee"></span>`),
      );
      expect(yield* atOf).toEqual([{ rule: "Edge", at: 'button#close "Close"' }]);
    }),
  );

  it.effect("passes a mark drawn by a dark box, or by a glyph ::before writes", () =>
    Effect.gen(function* () {
      render(
        icon(`<span style="display: block; width: 16px; height: 16px; background: #000"></span>`),
      );
      render(
        `<style>#glyph::before { content: "×"; color: #000; }</style><div class="own-colors"><button id="glyph" aria-label="Dismiss" style="width: 44px; height: 44px; border: 0; background: transparent"></button></div>`,
      );
      expect(yield* atOf).toEqual([]);
    }),
  );

  it.effect(
    "reports a mark drawn as an image as one it cannot measure, unless checked by eye",
    () =>
      Effect.gen(function* () {
        render(
          icon(
            `<span id="mask" style="display: block; width: 16px; height: 16px; background: #000; mask-image: linear-gradient(#000, transparent)"></span>`,
          ),
        );

        expect(yield* reasons({ rules: ["Edge"] })).toEqual([
          { rule: "Unmeasured", reason: Audit.UnmeasuredReason.cases.ImageMark.make({}) },
        ]);
        expect(yield* audit({ rules: ["Edge"], checkedByEye: { "#close": ["mark"] } })).toEqual([]);
        // A check of another part leaves the mark's finding.
        expect(
          (yield* audit({ rules: ["Edge"], checkedByEye: { "#close": ["edge"] } })).length,
        ).toBe(1);
      }),
  );

  it.effect("reports a field filled by its own gradient as one it cannot measure", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><input id="name" aria-label="Name" style="height: 44px; border: 0; background: linear-gradient(#000, #000); color: #fff"></div>`,
      );

      expect(yield* audit({ rules: ["Edge"] })).toEqual([
        {
          rule: "Unmeasured",
          at: 'input#name "Name"',
          message:
            'input#name "Name" cannot be measured: its edge lies over the background image or gradient of its own box, which the audit does not read (WCAG 1.4.11). Check by eye that the edge reaches 3:1 against every part of it, then record that in the option checkedByEye: { "#name": ["edge"] }.',
        },
      ]);
    }),
  );

  it.effect("passes a faint field in an inert subtree, which takes no input", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" inert><input aria-label="Name" style="height: 44px; border: 1px solid #eee"></div>`,
      );

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect("passes a faint control the disabled option marks, and reports it without", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><div role="checkbox" aria-checked="false" id="terms" aria-label="Terms" tabindex="0" data-disabled style="width: 44px; height: 44px; border: 2px solid #eee"></div></div>`,
      );

      expect((yield* audit({ rules: ["Edge"] })).map(({ at }) => at)).toEqual([
        'div#terms "Terms"',
      ]);
      expect(yield* audit({ rules: ["Edge"], disabled: "[data-disabled]" })).toEqual([]);
    }),
  );
});
