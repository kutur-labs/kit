// What the audit reads in pixels, through Vitest's screenshots, where computed styles give no
// color: an edge, a mark or a focus ring over an image, a gradient or a translucent layer, a
// mark drawn as an image, and what focus changes where it draws neither an outline nor a ring.
// Each case seeds a page that fails in one place and its sibling that passes. Backdrops are hard
// stops, so every engine paints the colors exactly, and are set apart from forced colors.
// Text on an image is in statements.test.ts, which reads the build's drawings.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { ratio } from "../../../src/internal/color.ts";
import { audit, audited, element, reasons, render } from "./fixture.ts";

const gray = (byte: number) => [byte / 255, byte / 255, byte / 255, 1] as const;

const { Sampled } = Audit.EdgeReason.cases;

const { SmallChange, Unchanged } = Audit.FocusReason.cases;

// A field of a 4px border over a backdrop black on its left half and white on its right, far
// down a page that scrolls, so the run scrolls it into view to read it.
const halves = (border: string) =>
  `<div style="forced-color-adjust: none"><div style="height: 1600px"></div><div id="backdrop" style="background: linear-gradient(to right, #000 50%, #fff 50%); padding: 20px; width: 400px"><input id="name" aria-label="Name" style="box-sizing: border-box; width: 300px; height: 48px; border: 4px solid ${border}; background: transparent; outline: none; border-radius: 0"></div><div style="height: 1600px"></div></div>`;

layer(audited, { buildPerTest: true })("pixels, of an edge", (it) => {
  it.effect("read the seeded colors of an edge far down the page, in place", () =>
    Effect.gen(function* () {
      render(halves("#333333"));

      // #333333 on the black half: more than a tenth of the border reads it.
      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0x33), gray(0)),
            required: 3,
            edge: "#333333",
            backdrop: "#000000",
            over: "div#backdrop",
          }),
        },
      ]);
    }),
  );

  it.effect("pass an edge that reaches 3:1 over both halves, and leave the scroll as it was", () =>
    Effect.gen(function* () {
      render(halves("#777777"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
      expect(document.scrollingElement?.scrollTop).toBe(0);
    }),
  );

  // A field filled by its own gradient, on the white page: its fill is its edge.
  const ownGradient = (fill: string) =>
    `<div class="own-colors"><input id="name" aria-label="Name" style="height: 44px; border: 0; background: linear-gradient(${fill}, ${fill}); color: #fff"></div>`;

  it.effect("report a field filled by its own faint gradient, and pass a dark one", () =>
    Effect.gen(function* () {
      render(ownGradient("#f4f4f4"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0xf4), gray(0xff)),
            required: 3,
            edge: "#f4f4f4",
            backdrop: "#ffffff",
            over: 'input#name "Name"',
          }),
        },
      ]);

      element("#name").style.background = "linear-gradient(#000, #000)";

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  // A translucent layer, out of the flow, over a black block that is no ancestor of it: 60% white
  // over black shows #999999, where its ancestors' fills give white.
  const layered = (border: string) =>
    `<div style="position: relative; forced-color-adjust: none"><div style="height: 120px; background: #000"></div><div id="layer" style="position: absolute; inset: 20px; background: rgba(255, 255, 255, 0.6)"><input id="name" aria-label="Name" style="box-sizing: border-box; width: 200px; height: 44px; border: 4px solid ${border}; background: transparent; outline: none"></div></div>`;

  it.effect(
    "report a field on a translucent layer by what shows through it, and pass one that reaches 3:1 there",
    () =>
      Effect.gen(function* () {
        // #777777 reads 4.48:1 on white, and 1.57:1 on what the layer shows.
        render(layered("#777777"));

        expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([
          new Audit.Edge({
            at: 'input#name "Name"',
            pseudo: null,
            wcag: ["1.4.11"],
            part: "control",
            reason: Sampled.make({
              contrast: ratio(gray(0x77), gray(0x99)),
              required: 3,
              edge: "#777777",
              backdrop: "#999999",
              over: "div#layer",
            }),
            message:
              'input#name "Name" has an edge of 1.57:1 against what is behind it, read in pixels over div#layer (#777777 on #999999 where it reads least). A control\'s edge needs 3:1 so people can find it along all of it (WCAG 1.4.11). Darken its border, or give it a fill that stands apart from every part of what lies behind it.',
          }),
        ]);

        element("#name").style.borderColor = "#000";

        expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([]);
      }),
  );

  // The field lies under an opaque box drawn over it: hiding it changes no pixel.
  it.effect("report an edge they do not show as unseen, unless checked by eye", () =>
    Effect.gen(function* () {
      render(
        `<div id="backdrop" style="position: relative; background: linear-gradient(#000, #000); padding: 20px; forced-color-adjust: none"><input id="name" aria-label="Name" style="height: 44px; border: 4px solid #333"><div style="position: absolute; inset: 0; background: #fff"></div></div>`,
      );

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        { rule: "Unmeasured", reason: Audit.UnmeasuredReason.cases.Unseen.make({}) },
      ]);
      expect(yield* audit({ rules: ["Edge"], checkedByEye: { "#name": ["edge"] } })).toEqual([]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a mark", (it) => {
  // A button without text, its mark a box filled through a mask image, on a white button.
  const masked = (fill: string) =>
    `<div class="own-colors"><button id="close" aria-label="Close" style="width: 44px; height: 44px; border: 0; background: #fff"><span id="mask" style="display: block; margin: auto; width: 16px; height: 16px; background: ${fill}; mask-image: linear-gradient(#000, #000)"></span></button></div>`;

  it.effect("report a mark drawn as an image by what it shows, and pass a dark one", () =>
    Effect.gen(function* () {
      render(masked("#dddddd"));

      expect(yield* audit({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          at: 'button#close "Close"',
          message:
            'button#close "Close" draws its mark at 1.35:1 against what is behind it, read in pixels over span#mask (#dddddd on #ffffff, which a quarter of its pixels reach). A button without text is known by its mark, which needs 3:1 (WCAG 1.4.11). Darken the mark.',
        },
      ]);

      element("#mask").style.background = "#000";

      expect(yield* audit({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  // A mark drawn on the button's own gradient, black.
  const onGradient = (fill: string) =>
    `<div class="own-colors"><button id="close" aria-label="Close" style="width: 44px; height: 44px; padding: 0; border: 0; background: linear-gradient(#000, #000)"><svg viewBox="0 0 16 16" width="16" height="16" style="display: block; margin: auto"><rect x="4" y="4" width="8" height="8" fill="${fill}"/></svg></button></div>`;

  it.effect("report a mark faint on its button's own gradient, and pass a light one", () =>
    Effect.gen(function* () {
      render(onGradient("#222222"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0x22), gray(0)),
            required: 3,
            edge: "#222222",
            backdrop: "#000000",
            over: 'button#close "Close"',
          }),
        },
      ]);

      element("#close").querySelector("rect")?.setAttribute("fill", "#fff");

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of focus", (it) => {
  // A 100×44 button with a #777777 border, centred on a backdrop black on its left half and white
  // on its right, focused with the fixture's 2px outline at 2px.
  const ringed = (outline: string) =>
    `<style>#save:focus-visible { outline-color: ${outline}; }</style><div id="backdrop" style="display: flex; justify-content: center; width: 200px; padding: 30px 0; background: linear-gradient(to right, #000 50%, #fff 50%); forced-color-adjust: none"><button id="save" aria-label="Save" style="box-sizing: border-box; width: 100px; height: 44px; border: 2px solid #777; background: transparent"></button></div>`;

  // The outline's ring: 108×52 less 104×48, half of it over each half.
  const ring = 108 * 52 - 104 * 48;

  it.effect(
    "report a ring over a gradient by the area it changes by 3:1, and pass one that reaches it all round",
    () =>
      Effect.gen(function* () {
        const faint = render(ringed("#000"));

        // A 2px perimeter of the 100×44 button: 100 × 44 less 96 × 40.
        expect(yield* reasons({ rules: ["Focus"] })).toEqual([
          {
            rule: "Focus",
            reason: SmallChange.make({
              area: ring / 2,
              required: 560,
              contrast: 21,
              changed: ring / 2,
            }),
          },
        ]);

        faint.remove();
        render(ringed("#777"));

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
      }),
  );

  // A button in a transparent layer out of the flow, and a black bar 2px tall where its outline's
  // top edge lies: `moving` moves the bar away while focus is within the layer, as a stack of
  // toasts spreads.
  const barred = (moving: boolean) =>
    `<style>#bar { top: 36px; } ${moving ? "#wrap:focus-within #bar { top: 150px; }" : ""}</style><div id="wrap" style="position: relative; height: 200px; background: #fff; forced-color-adjust: none"><div id="bar" style="position: absolute; left: 0; width: 200px; height: 2px; background: #000"></div><div id="layer" style="position: absolute; top: 40px; left: 20px"><button id="save" aria-label="Save" style="display: block; box-sizing: border-box; width: 100px; height: 44px; border: 2px solid #000; border-radius: 0; background: #fff"></button></div></div>`;

  it.effect(
    "read an outline against what lies under it while focused: report one over a bar, pass one the bar moves away from",
    () =>
      Effect.gen(function* () {
        const still = render(barred(false));

        // The top edge, 108 × 2, lies on the black bar: the rest of the ring reads 21:1.
        expect(yield* reasons({ rules: ["Focus"] })).toEqual([
          {
            rule: "Focus",
            reason: SmallChange.make({
              area: ring - 108 * 2,
              required: 560,
              contrast: 21,
              changed: ring - 108 * 2,
            }),
          },
        ]);

        still.remove();
        render(barred(true));

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
      }),
  );

  // A text-less button whose focus changes its fill alone.
  const filled = (fill: string) =>
    `<style>#save { width: 100px; height: 44px; border: 2px solid #000; background: #fff; } #save:focus-visible { outline: none; background: ${fill}; }</style><div class="own-colors"><button id="save" aria-label="Save"></button></div>`;

  it.effect("report a faint change of fill at both levels, and pass a strong one", () =>
    Effect.gen(function* () {
      const page = render(filled("#eeeeee"));

      // The fill inside the 2px border changes, 96 × 40, by 1.16:1.
      const faint = SmallChange.make({
        area: 0,
        required: 560,
        contrast: ratio(gray(0xff), gray(0xee)),
        changed: 96 * 40,
      });

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([{ rule: "Focus", reason: faint }]);
      // AA asks for a 1px perimeter of it, 100 × 44 less 98 × 42.
      expect(yield* reasons({ rules: ["Focus"], level: "AA" })).toEqual([
        { rule: "Focus", reason: { ...faint, required: 284 } },
      ]);

      page.remove();
      render(filled("#000"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  it.effect("report as unchanged a change of style that shows no pixel", () =>
    Effect.gen(function* () {
      render(
        `<style>#save:focus-visible { outline: none; text-decoration: underline transparent; }</style><div class="own-colors"><button id="save">Save</button></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Unchanged.make({}) },
      ]);
    }),
  );

  // A grid whose app marks its active cell once it hears focus, in its next frame, by its fill.
  const grid = (fill: string) =>
    `<style>#days:focus-visible { outline: none; } [role=gridcell] { width: 40px; height: 40px; } [data-focused] { background: ${fill}; }</style>
    <div class="own-colors"><div role="grid" id="days" tabindex="0" aria-label="Days" aria-activedescendant="day-2" style="width: 80px">
      <div role="row" style="display: flex"><div role="gridcell" id="day-1"></div><div role="gridcell" id="day-2"></div></div>
    </div></div>`;

  const marking = () => {
    const days = element("#days");
    const day = element("#day-2");

    days.addEventListener("focus", () => {
      requestAnimationFrame(() => day.setAttribute("data-focused", ""));
    });
    days.addEventListener("blur", () => {
      requestAnimationFrame(() => day.removeAttribute("data-focused"));
    });
  };

  it.effect(
    "read what an app draws once it hears focus: report a faint cell, pass a dark one",
    () =>
      Effect.gen(function* () {
        const faint = render(grid("#f8f8f8"));
        marking();

        // The cell, 40 × 40, changes by 1.06:1; the grid is 80 × 40.
        expect(yield* reasons({ rules: ["Focus"] })).toEqual([
          {
            rule: "Focus",
            reason: SmallChange.make({
              area: 0,
              required: 80 * 40 - 76 * 36,
              contrast: ratio(gray(0xff), gray(0xf8)),
              changed: 40 * 40,
            }),
          },
        ]);

        faint.remove();
        render(grid("#000"));
        marking();

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
      }),
  );
});
