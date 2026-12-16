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
import { audit, audited, element, forcedColors, reasons, render } from "./fixture.ts";

const gray = (byte: number) => [byte / 255, byte / 255, byte / 255, 1] as const;

const { Sampled } = Audit.EdgeReason.cases;

const { SmallChange, Thin, Unchanged } = Audit.FocusReason.cases;

const { Unseen } = Audit.UnmeasuredReason.cases;

// A page of `html` over a white gradient, which computed styles give no color for.
const graded = (html: string, css = "") =>
  `<style>${css}</style><div id="graded" class="own-colors" style="background: linear-gradient(#fff, #fff); padding: 20px">${html}</div>`;

const tagsOf = (
  found: ReadonlyArray<{ readonly rule: string; readonly reason: { readonly _tag: string } }>,
) => found.map(({ rule, reason }) => `${rule}/${reason._tag}`);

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
      // AA asks for a 1px line 24px long, shorter than its shorter side, 44px.
      expect(yield* reasons({ rules: ["Focus"], level: "AA" })).toEqual([
        { rule: "Focus", reason: { ...faint, required: 24 } },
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

layer(audited, { buildPerTest: true })("pixels, of an edge's bands and extent", (it) => {
  // A field of a 4px #333333 border, 260 × 40, over white crossed by a black stripe `width` px
  // wide: the stripe covers the top and the bottom of every band, away from the corners. Each
  // band runs about 590 points; #333333 reads 12.6:1 on white and 1.66:1 on black.
  const striped = (width: number) =>
    `<div id="backdrop" class="own-colors" style="width: 260px; padding: 20px; background: linear-gradient(to right, #fff 120px, #000 120px, #000 ${120 + width}px, #fff ${120 + width}px)"><input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 260px; height: 40px; border: 4px solid #333; border-radius: 0; background: transparent; outline: none"></div>`;

  it.effect(
    "pass an edge whose band reads low over 4% of it, and report one that reads low over 22%",
    () =>
      Effect.gen(function* () {
        // 2 × 12 of about 590 points: nine in ten reach 12.6:1.
        const narrow = render(striped(12));

        expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

        narrow.remove();
        // 2 × 65 points: more than a tenth reads 1.66:1.
        render(striped(65));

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

  // A field with no border, drawn at rest by a ring of its shadow, or by an outline, outside its
  // box: the bands start outside them.
  it.effect.each([
    { by: "a shadow's ring", style: (color: string) => `box-shadow: 0 0 0 3px ${color}` },
    {
      by: "an outline",
      style: (color: string) => `outline: 2px solid ${color}; outline-offset: 2px`,
    },
  ])("pass a field drawn at rest by $by outside its box, and report a faint one", ({ style }) =>
    Effect.gen(function* () {
      const field = (color: string) =>
        graded(
          `<input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 0; border-radius: 0; background: transparent; ${style(color)}">`,
          "#name:focus-visible { outline: 2px solid #000; }",
        );

      const dark = render(field("#000"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      dark.remove();
      render(field("#eee"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0xee), gray(0xff)),
            required: 3,
            edge: "#eeeeee",
            backdrop: "#ffffff",
            over: "div#graded",
          }),
        },
      ]);
    }),
  );

  // A hairline field over a gradient: a faint border on a fill of its own, read in pixels.
  // Outside forced colors its fill band is its edge at 1.05:1; under them the exception is off.
  const hairlined = (fill: string) =>
    graded(
      `<input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 1px solid #e5e5e5; border-radius: 0; background: ${fill}; outline: none">`,
    );

  it.effect(
    "pass a hairline field read in pixels by its fill, and report one whose fill is faint",
    () =>
      Effect.gen(function* () {
        const filled = render(hairlined("#f2f2f2"));

        expect(tagsOf(yield* reasons({ rules: ["Edge"], hairline: "#name" }))).toEqual(
          forcedColors ? ["Edge/Sampled"] : [],
        );

        filled.remove();
        render(hairlined("#fcfcfc"));

        expect(tagsOf(yield* reasons({ rules: ["Edge"], hairline: "#name" }))).toEqual([
          "Edge/Sampled",
        ]);
      }),
  );

  // A field whose own opacity, filter or border image changes how its black border shows, on the
  // white page: pixels show it.
  it.effect.each([
    { by: "its own opacity", style: "opacity: 0.12" },
    { by: "its own filter", style: "filter: opacity(0.12)" },
    { by: "a border image", style: "border-image: linear-gradient(#eee, #eee) 1" },
    { by: "a blend that turns it white", style: "mix-blend-mode: lighten" },
  ])("report a field faded by $by, read in pixels over its own paint", ({ style }) =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" style="padding: 20px"><input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 2px solid #000; border-radius: 0; background: #fff; outline: none; ${style}"></div>`,
      );

      const found = yield* Audit.run({ rules: ["Edge"] });

      expect(found.map(({ _tag, reason }) => `${_tag}/${reason._tag}`)).toEqual(["Edge/Sampled"]);
      expect(found[0]?.message).toContain("read in pixels over its own paint");
    }),
  );

  // mix-blend-mode: difference turns the white fill black over the white page, and the black
  // border white: the field shows as a black box, 21:1 against the page.
  it.effect("pass a field a blend shows as a black box on the white page", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" style="padding: 20px"><input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 2px solid #000; border-radius: 0; background: #fff; outline: none; mix-blend-mode: difference"></div>`,
      );

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  it.effect("advise to lighten a dark border on a dark backdrop", () =>
    Effect.gen(function* () {
      render(halves("#333333"));

      const [found] = yield* Audit.run({ rules: ["Edge"] });

      expect(found?.message).toMatch(/\. Lighten its border, or give it a fill/);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a mark's pixels", (it) => {
  // A button on its own white gradient whose 16 × 16 icon is a black band `black` px tall over
  // a #dddddd one: the mark is read where a quarter of its pixels reach.
  const banded = (black: number) =>
    `<div class="own-colors"><button id="close" aria-label="Close" style="width: 44px; height: 44px; padding: 0; border: 0; background: linear-gradient(#fff, #fff)"><svg viewBox="0 0 16 16" width="16" height="16" style="display: block; margin: auto"><rect x="0" y="0" width="16" height="${black}" fill="#000"/><rect x="0" y="${black}" width="16" height="${16 - black}" fill="#ddd"/></svg></button></div>`;

  it.effect("pass a mark black over 31% of it, and report one black over 12%", () =>
    Effect.gen(function* () {
      const third = render(banded(5));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      third.remove();
      render(banded(2));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0xdd), gray(0xff)),
            required: 3,
            edge: "#dddddd",
            backdrop: "#ffffff",
            over: 'button#close "Close"',
          }),
        },
      ]);
    }),
  );

  const icon = (body: string) =>
    `<div class="own-colors" style="padding: 20px"><button id="close" aria-label="Close" style="width: 44px; height: 44px; border: 0; background: #fff"><svg width="20" height="20" aria-hidden="true">${body}</svg></button></div>`;

  const square = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#000"/></svg>',
  )}`;

  const gradient = (from: string, to: string) =>
    `<defs><linearGradient id="fade"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="20" height="20" fill="url(#fade)"/>`;

  it.effect.each([
    { mark: "an SVG image", body: `<image href="${square}" width="20" height="20"/>` },
    { mark: "a gradient fill", body: gradient("#000", "#222") },
  ])("pass a dark mark drawn as $mark, read in pixels", ({ body }) =>
    Effect.gen(function* () {
      render(icon(body));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  it.effect("report a light mark drawn with a gradient fill", () =>
    Effect.gen(function* () {
      render(icon(gradient("#f4f4f4", "#f4f4f4")));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([
        {
          rule: "Edge",
          reason: Sampled.make({
            contrast: ratio(gray(0xf4), gray(0xff)),
            required: 3,
            edge: "#f4f4f4",
            backdrop: "#ffffff",
            over: "rect at #close > svg:nth-child(1) > rect:nth-child(2)",
          }),
        },
      ]);
    }),
  );

  // An icon whose image draws nothing, as one whose URL broke: the button shows no mark, whether
  // its border is faint or it has none. The border is not taken for the mark.
  const empty = `url('data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>',
  )}')`;

  it.effect.each(["0", "2px solid #eeeeee"])(
    "report a mark that draws nothing, border $0",
    (border) =>
      Effect.gen(function* () {
        render(
          `<div class="own-colors" style="padding: 20px"><button id="done" aria-label="Done" style="width: 120px; height: 44px; appearance: none; border: ${border}; background: #fff; padding: 0"><span style="display: block; margin: auto; width: 24px; height: 24px; background: #000; mask: ${empty} center / contain no-repeat"></span></button></div>`,
        );

        expect(yield* audit({ rules: ["Edge"] })).toEqual([
          {
            rule: "Edge",
            at: 'button#done "Done"',
            message:
              'button#done "Done" draws no mark: hiding what it holds changes no pixel where it shows, so a button without text shows nothing that names it (WCAG 1.4.11). Check that its icon loads and paints.',
          },
        ]);
      }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a focus ring's area", (it) => {
  // A field 200 × 40 with a 2px #ffffff border on a black gradient, 2400px down a page that goes
  // on below it, focused with the fixture's 2px outline at 2px in `color`: centred, its whole
  // ring is in the screenshot.
  const far = (color: string) =>
    `<style>#name:focus-visible { outline-color: ${color}; }</style><div class="own-colors"><div style="height: 2400px"></div><div id="dark" style="padding: 20px; background: linear-gradient(#000, #000)"><input id="name" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 2px solid #fff; border-radius: 0; background: #000"></div><div style="height: 2400px"></div></div>`;

  it.effect("pass a ring far down the page, and report a faint one there by its whole ring", () =>
    Effect.gen(function* () {
      const white = render(far("#fff"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

      white.remove();
      render(far("#333"));

      // The ring, 208 × 48 less 204 × 44, reads 1.66:1 on black; a 2px perimeter of the field is
      // 200 × 40 less 196 × 36.
      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        {
          rule: "Focus",
          reason: SmallChange.make({
            area: 0,
            required: 200 * 40 - 196 * 36,
            contrast: ratio(gray(0x33), gray(0)),
            changed: 208 * 48 - 204 * 44,
          }),
        },
      ]);
    }),
  );

  // A focusable code block taller than the viewport, with the fixture's outline on a white
  // gradient: the area asked is of the part the screenshot shows.
  const tall = (color: string) =>
    graded(
      `<pre id="code" tabindex="0" style="margin: 0; height: 1500px; overflow: auto; background: #fff">code</pre>`,
      `#code:focus-visible { outline-color: ${color}; }`,
    );

  it.effect.each(["strict", "AA"] as const)(
    "pass a ring of a region taller than the viewport at %s, and report a faint one",
    (level) =>
      Effect.gen(function* () {
        const dark = render(tall("#000"));

        expect(yield* reasons({ rules: ["Focus"], level })).toEqual([]);

        dark.remove();
        render(tall("#eee"));

        expect(tagsOf(yield* reasons({ rules: ["Focus"], level }))).toEqual(["Focus/SmallChange"]);
      }),
  );

  // A 200 × 44 button over a white gradient whose focus draws a 2px inset ring of its shadow,
  // rounded as an oval, or on its right side alone: the ring covers a 2px perimeter that follows
  // each corner's two radii.
  const inset = (radius: string, color: string) =>
    graded(
      `<button id="go" style="width: 200px; height: 44px; border: 0; border-radius: ${radius}; background: linear-gradient(#fff, #fff)">Go</button>`,
      `#go:focus-visible { outline: none; box-shadow: inset 0 0 0 2px ${color}; }`,
    );

  it.effect.each(["50%", "0 22px 22px 0", "8px"])(
    "pass an inset ring of a box rounded %s, and report a faint one",
    (radius) =>
      Effect.gen(function* () {
        const dark = render(inset(radius, "#000"));

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

        dark.remove();
        render(inset(radius, "#eee"));

        expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
      }),
  );

  // A link underlined on focus: WCAG 2.2 AA asks for a change people see by 3:1, with no area.
  const underlined = (color: string) =>
    `<style>#report { color: #000; text-decoration: none; } #report:focus-visible { outline: none; text-decoration: underline 2px ${color}; }</style><p class="own-colors" style="background: linear-gradient(#fff, #fff)"><a id="report" href="#report">Read the whole report</a></p>`;

  it.effect("pass a link underlined in black on focus at AA, and report a faint underline", () =>
    Effect.gen(function* () {
      const dark = render(underlined("#000"));

      expect(yield* reasons({ rules: ["Focus"], level: "AA" })).toEqual([]);

      dark.remove();
      render(underlined("#eee"));

      expect(tagsOf(yield* reasons({ rules: ["Focus"], level: "AA" }))).toEqual([
        "Focus/SmallChange",
      ]);
    }),
  );

  // A button that rests in a 3px black ring of its shadow and shows focus by an outline 4px out:
  // the ring it draws at rest is no part of the outline.
  const resting = (color: string) =>
    graded(
      `<button id="go" style="background: #fff; border: 0; box-shadow: 0 0 0 3px #000">Go</button>`,
      `#go:focus-visible { outline: 2px solid ${color}; outline-offset: 4px; }`,
    );

  it.effect("report a faint outline beside a ring drawn at rest, and pass a dark one", () =>
    Effect.gen(function* () {
      const faint = render(resting("#eee"));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);

      faint.remove();
      render(resting("#000"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // A black outline 2px out on a black gradient, with a white halo its shadow draws in the gap on
  // focus (technique C40): the halo stands apart from the backdrop where the outline does not.
  const haloed = (halo: string, background = "linear-gradient(#000, #000)") =>
    `<style>#go:focus-visible { outline: 2px solid #000; outline-offset: 2px; box-shadow: 0 0 0 2px ${halo}; }</style><div class="own-colors" style="padding: 20px; background: ${background}"><button id="go" style="width: 100px; height: 44px; border: 2px solid #fff; border-radius: 0; background: #000; color: #fff">Go</button></div>`;

  it.effect(
    "pass a dark outline with a light halo on a dark backdrop, and report it without one",
    () =>
      Effect.gen(function* () {
        const lit = render(haloed("#fff"));

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

        lit.remove();
        render(haloed("#000"));

        expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
      }),
  );

  it.effect("counts a halo on a solid backdrop only when focus adds it", () =>
    Effect.gen(function* () {
      const lit = render(haloed("#fff", "#000"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

      lit.remove();
      render(`<style>#go { box-shadow: 0 0 0 2px #fff; }</style>${haloed("#fff", "#000")}`);

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/LowContrast"]);
    }),
  );

  // A 120 × 44 button rounded 8px, focused by a 1px black outline 1px out, on a light gradient.
  const thin = graded(
    `<button id="go" style="width: 120px; height: 44px; appearance: none; border: 2px solid #000; border-radius: 8px; background: #fff; color: #000">Go</button>`,
    "#go:focus-visible { outline: 1px solid #000; outline-offset: 1px; }",
  );

  it.effect("report a whole 1px outline as Thin alone at the strict level, and pass it at AA", () =>
    Effect.gen(function* () {
      render(thin);

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Thin.make({ width: 1, required: 2 }) },
      ]);
      expect(yield* reasons({ rules: ["Focus"], level: "AA" })).toEqual([]);
    }),
  );

  // A ring of a shadow over a gradient, read as a change of focus.
  const shadowed = (color: string) =>
    graded(
      `<button id="go" style="background: #fff; border: 0">Go</button>`,
      `#go:focus-visible { outline: none; box-shadow: 0 0 0 3px ${color}; }`,
    );

  it.effect("report a faint ring of a shadow over a gradient, and pass a black one", () =>
    Effect.gen(function* () {
      const faint = render(shadowed("#eee"));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);

      faint.remove();
      render(shadowed("#000"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // A change of the red channel alone, by 31 of 255: a change, too faint to see.
  it.effect("count a change of one channel as a change", () =>
    Effect.gen(function* () {
      render(
        `<style>#save { width: 100px; height: 44px; border: 2px solid #000; background: #fff; } #save:focus-visible { outline: none; background: #e0ffff; }</style><div class="own-colors"><button id="save" aria-label="Save"></button></div>`,
      );

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
    }),
  );

  // A field covered by an opaque box: Covered says so, and no Unmeasured asks for a check by eye
  // beside it. No pointer reaches it either, which Target says where Focus does not run, naming
  // the cover: the field is large enough.
  it.effect("report a covered field as Covered, with no Unmeasured, of every rule", () =>
    Effect.gen(function* () {
      render(
        `<div id="backdrop" style="position: relative; background: linear-gradient(#000, #000); padding: 20px; forced-color-adjust: none"><input id="name" aria-label="Name" style="height: 44px; border: 4px solid #333"><div id="cover" style="position: absolute; inset: 0; background: #fff"></div></div>`,
      );

      expect(tagsOf(yield* reasons())).toEqual(["Focus/Covered"]);

      expect(yield* reasons({ rules: ["Target"] })).toEqual([
        {
          rule: "Target",
          reason: Audit.TargetReason.cases.Covered.make({ by: "div#cover" }),
        },
      ]);
    }),
  );

  // A button far down the page with an outline over a gradient, and a box fixed across the
  // middle of the viewport: scrolled to the viewport's edge, as focus scrolls it, nothing
  // covers it, and centred for its screenshot, the fixed box does.
  it.effect("leave an outline a fixed box hides where it is read unmeasured, unless checked", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors"><div style="height: 2400px"></div><div style="padding: 20px; background: linear-gradient(#fff, #fff)"><button id="go" style="width: 100px; height: 44px">Go</button></div><div style="height: 2400px"></div><div style="position: fixed; left: 0; right: 0; top: 30%; height: 40%; background: #fff"></div></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Unmeasured", reason: Unseen.make({}) },
      ]);
      expect(yield* reasons({ rules: ["Focus"], checkedByEye: { "#go": ["focus"] } })).toEqual([]);
    }),
  );
});
