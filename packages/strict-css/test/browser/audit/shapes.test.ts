// What the audit reads in pixels of shapes and layouts the plain cases of pixels.test.ts leave
// out: outlines round ovals and circles, auto outlines, boxes laid under the content, fields
// told apart by their fill on one part of a backdrop and their border on another, elliptic
// fields, a skip link that focus brings onto the page, a card's underline at AA, and buttons
// that draw no mark. Each case seeds a page that fails in one place and its sibling that
// passes; backdrops are hard stops, set apart from forced colors.
import { it, layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import * as Pixels from "../../../src/internal/audit/page/pixels.ts";
import { ratio } from "../../../src/internal/color.ts";
import { audit, audited, reasons, render } from "./fixture.ts";

const gray = (byte: number) => [byte / 255, byte / 255, byte / 255, 1] as const;

const { LowContrast, Thin } = Audit.FocusReason.cases;

const tagsOf = (
  found: ReadonlyArray<{ readonly rule: string; readonly reason: { readonly _tag: string } }>,
) => found.map(({ rule, reason }) => `${rule}/${reason._tag}`);

// A page of `html` over an image of two grays, white and #f0f0f0 in stripes, which computed
// styles give no color for.
const pictured = (html: string, css = "") =>
  `<style>${css}</style><div id="picture" class="own-colors" style="background: repeating-linear-gradient(#fff 0 8px, #f0f0f0 8px 16px); padding: 24px">${html}</div>`;

layer(audited, { buildPerTest: true })("pixels, of an outline round a rounded box", (it) => {
  // A button rounded 50%, oval at 120 × 44, round at 44 × 44 or at 24 × 24, focused by a 2px
  // outline of #767676, 4.54:1 on white, over the image, 2px out or on its border. The outline lies outside the box, so it
  // covers more than a 2px perimeter of the box; the pixels the engine smooths along the curve,
  // a large share of a small circle's, count by the share of the outline they show.
  const oval = ({ width, height, offset }: Round, color: string) =>
    pictured(
      `<button id="go" aria-label="Go" style="width: ${width}px; height: ${height}px; min-width: 0; min-height: 0; appearance: none; border: 2px solid #000; border-radius: 50%; background: #fff; padding: 0"></button>`,
      `#go:focus-visible { outline: 2px solid ${color}; outline-offset: ${offset}px; }`,
    );

  interface Round {
    readonly width: number;
    readonly height: number;
    readonly offset: number;
  }

  it.effect.each<Round>([
    { width: 120, height: 44, offset: 2 },
    { width: 44, height: 44, offset: 2 },
    { width: 24, height: 24, offset: 0 },
  ])(
    "pass a 2px gray outline at offset $offset round a button $width × $height rounded 50%, and report a faint one",
    (round) =>
      Effect.gen(function* () {
        const dark = render(oval(round, "#767676"));

        expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

        dark.remove();
        render(oval(round, "#e0e0e0"));

        expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
      }),
  );

  // A button rounded 12px over the image whose focus draws a 2px outline of #767676 inside it,
  // at minus its width: the outline is the 2px perimeter asked, its smoothed corners included.
  const inside = (color: string) =>
    pictured(
      `<button id="go" style="width: 120px; height: 44px; appearance: none; border: 0; border-radius: 12px; background: transparent">Go</button>`,
      `#go:focus-visible { outline: 2px solid ${color}; outline-offset: -2px; }`,
    );

  it.effect("pass a 2px gray outline inside a rounded button, and report a faint one", () =>
    Effect.gen(function* () {
      const gray = render(inside("#767676"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

      gray.remove();
      render(inside("#e0e0e0"));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
    }),
  );

  // A black outline 2px out of a field on a backdrop black on its left half and white on its
  // right: half the outline stands 21:1 from what lies under it, and half 1:1.
  const split = `<style>#name:focus-visible { outline: 2px solid #000; outline-offset: 2px; }</style><div class="own-colors" style="background: linear-gradient(to right, #000 50%, #fff 50%); padding: 20px; width: 400px"><input id="name" aria-label="Name" style="box-sizing: border-box; width: 360px; height: 44px; border: 2px solid #777; background: #777"></div>`;

  it.effect("advise to widen an outline or give it a halo where part of it reaches 3:1", () =>
    Effect.gen(function* () {
      render(split);

      const [found] = yield* Audit.run({ rules: ["Focus"] });

      expect(found?._tag).toBe("Focus");
      expect(found?.message).toMatch(
        /Its largest contrast is 21:1\. Widen the outline, or give it a halo, a band of a color 9:1 from it, so more of it stands 3:1 from what lies under it\.$/,
      );
    }),
  );

  // A 1px outline of #eeeeee over the image at the strict level: too thin, and unseen where it
  // lies, so widening it alone would leave it unseen.
  it.effect("report a faint 1px outline as Thin and SmallChange, and a black one as Thin", () =>
    Effect.gen(function* () {
      const css = (color: string) =>
        `#go:focus-visible { outline: 1px solid ${color}; outline-offset: 2px; }`;

      const button = `<button id="go" style="width: 120px; height: 44px">Go</button>`;
      const faint = render(pictured(button, css("#eee")));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual([
        "Focus/SmallChange",
        "Focus/Thin",
      ]);

      faint.remove();
      render(pictured(button, css("#000")));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        { rule: "Focus", reason: Thin.make({ width: 1, required: 2 }) },
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("outline-style: auto", (it) => {
  // An auto outline in the author's color, which Chromium draws in that color alone, and the
  // engine's own auto ring, which the fixture's outline gives back to the browser.
  const auto = (css: string) =>
    `<style>${css}</style><div class="own-colors"><button id="go" style="width: 120px; height: 44px; background: #fff; color: #000; border: 1px solid #000">Go</button></div>`;

  it.effect("report an auto outline in a faint color, and pass the engine's own auto ring", () =>
    Effect.gen(function* () {
      const faint = render(
        auto("#go:focus-visible { outline: 2px auto #eee; outline-offset: 2px; }"),
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([
        {
          rule: "Focus",
          reason: LowContrast.make({
            by: "outline",
            contrast: ratio(gray(0xee), gray(0xff)),
            required: 3,
            ring: "#eeeeee",
            surface: "#ffffff",
          }),
        },
      ]);

      faint.remove();
      render(auto("#go:focus-visible { outline: revert; }"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // Over the image, the auto outline's color is read over what lies under each CSS px it covers:
  // WebKit run by Playwright draws no auto ring for its pixels to show.
  it.effect("report a faint auto outline over an image, and pass a black one", () =>
    Effect.gen(function* () {
      const css = (color: string) =>
        `#go:focus-visible { outline: 2px auto ${color}; outline-offset: 2px; }`;

      const button = `<button id="go" style="width: 120px; height: 44px">Go</button>`;
      const faint = render(pictured(button, css("#eee")));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);

      faint.remove();
      render(pictured(button, css("#000")));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a box laid under the content", (it) => {
  // A hero: a black block, or a black image, laid under the content out of the flow, and the
  // content over it, which paints no fill of its own. Its ancestors give white; what shows
  // under the button and the field is black.
  const black = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
  )}`;

  const hero = (under: string, content: string) =>
    `<div class="own-colors" style="position: relative; padding: 40px">${under}<div style="position: relative">${content}</div></div>`;

  const block = `<div id="hero" style="position: absolute; inset: 0; background: #000"></div>`;
  const image = `<img id="hero" alt="" src="${black}" style="position: absolute; inset: 0; width: 100%; height: 100%">`;

  const ringed = (color: string) =>
    `<style>#go:focus-visible { outline: 2px solid ${color}; outline-offset: 2px; }</style><button id="go" style="width: 120px; height: 44px; background: #fff; color: #000; border: 2px solid #fff">Go</button>`;

  it.effect.each([
    { name: "block", under: block },
    { name: "image", under: image },
  ])("report a black ring over a black hero $name, and pass a white one", ({ under }) =>
    Effect.gen(function* () {
      const dark = render(hero(under, ringed("#000")));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);

      dark.remove();
      render(hero(under, ringed("#fff")));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  const field = (border: string) =>
    `<input id="name" aria-label="Name" style="box-sizing: border-box; width: 200px; height: 44px; border: 2px solid ${border}; background: transparent; outline: none; color: #fff">`;

  it.effect("report a black-bordered field over a black hero, and pass a white-bordered one", () =>
    Effect.gen(function* () {
      const dark = render(hero(block, field("#000")));

      expect(tagsOf(yield* reasons({ rules: ["Edge"] }))).toEqual(["Edge/Sampled"]);

      dark.remove();
      render(hero(block, field("#fff")));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of an edge told apart in parts", (it) => {
  // A field on a backdrop black on its left half and white on its right: a white fill shows it
  // on the black half, and a black border on the white half.
  const halves = (fill: string, border: string) =>
    `<div class="own-colors" style="background: linear-gradient(to right, #000 50%, #fff 50%); padding: 20px; width: 400px"><input id="name" aria-label="Name" style="box-sizing: border-box; width: 360px; height: 48px; border: 2px solid ${border}; background: ${fill}; outline: none; border-radius: 0; color: #000"></div>`;

  it.effect("pass a white field with a black border over both halves, and report a gray one", () =>
    Effect.gen(function* () {
      const told = render(halves("#fff", "#000"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      told.remove();
      // A fill and a border of #777777: 4.48:1 on white, 4.69:1 on black, so this passes too.
      const gray = render(halves("#777", "#777"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      gray.remove();
      // A white fill and a white border: the field is lost on the white half.
      render(halves("#fff", "#fff"));

      expect(tagsOf(yield* reasons({ rules: ["Edge"] }))).toEqual(["Edge/Sampled"]);
    }),
  );

  // A field 240 × 40 rounded 50%, an ellipse, over the white image: its bands follow each
  // corner's two radii.
  const elliptic = (border: string) =>
    pictured(
      `<input id="name" aria-label="Name" style="box-sizing: border-box; width: 240px; height: 40px; border: 2px solid ${border}; border-radius: 50%; background: transparent; outline: none">`,
    );

  it.effect("pass an elliptic field with a black border, and report a faint one", () =>
    Effect.gen(function* () {
      const dark = render(elliptic("#000"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      dark.remove();
      render(elliptic("#ddd"));

      expect(tagsOf(yield* reasons({ rules: ["Edge"] }))).toEqual(["Edge/Sampled"]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a box focus moves", (it) => {
  // A skip link held off the page by its left offset, which focus brings onto it.
  const skip = (fill: string, ink: string) =>
    `<style>#skip { position: absolute; left: -9999px; top: 8px; padding: 8px; background: ${fill}; color: ${ink}; } #skip:focus-visible { left: 8px; outline: none; }</style><div class="own-colors"><a id="skip" href="#main">Skip to content</a><main id="main" style="height: 200px"></main></div>`;

  it.effect("pass a skip link focus brings onto the page, and report a faint one", () =>
    Effect.gen(function* () {
      const shown = render(skip("#000", "#fff"));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

      shown.remove();
      render(skip("#fff", "#eee"));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of a card at AA", (it) => {
  // A card link 320 × 300 whose focus underlines its short title 2px: WCAG 2.2 AA asks for a
  // change people see by 3:1, with no area, and the audit asks a 1px line 24px long.
  const card = (color: string) =>
    `<style>#card { display: block; width: 320px; height: 300px; color: #000; text-decoration: none; background: linear-gradient(#fff, #fff); } #card:focus-visible { outline: none; } #card:focus-visible h3 { text-decoration: underline 2px ${color}; }</style><div class="own-colors"><a id="card" href="#card"><h3 style="margin: 0">Title</h3><p>Read more about it.</p></a></div>`;

  it.effect("pass a card that underlines its title in black at AA, and report a faint one", () =>
    Effect.gen(function* () {
      const dark = render(card("#000"));

      expect(yield* reasons({ rules: ["Focus"], level: "AA" })).toEqual([]);

      dark.remove();
      render(card("#eee"));

      const found = yield* reasons({ rules: ["Focus"], level: "AA" });

      expect(tagsOf(found)).toEqual(["Focus/SmallChange"]);
      expect(found[0]?.reason).toMatchObject({ area: 0, required: 24 });
    }),
  );
});

layer(audited, { buildPerTest: true })("a button's mark that draws nothing", (it) => {
  const button = (inside: string, style = "") =>
    `<div class="own-colors" style="padding: 20px"><button id="done" aria-label="Done" style="width: 44px; height: 44px; appearance: none; border: 2px solid #000; background: #fff; padding: 0; ${style}">${inside}</button></div>`;

  const noMark = (why: string, advice: string) => [
    {
      rule: "Edge",
      at: 'button#done "Done"',
      message: `button#done "Done" draws no mark: ${why}, so a button without text shows nothing that names it (WCAG 1.4.11). ${advice}`,
    },
  ];

  const unpainted = noMark(
    "hiding what it holds changes no pixel where it shows",
    "Check that its icon loads and paints.",
  );

  it.effect.each([
    { name: "an empty SVG", inside: `<svg width="24" height="24" viewBox="0 0 24 24"></svg>` },
    {
      name: "an empty path",
      inside: `<svg width="24" height="24" viewBox="0 0 24 24"><path d=""/></svg>`,
    },
    {
      name: "a path filled with nothing",
      inside: `<svg width="24" height="24" viewBox="0 0 24 24"><path fill="none" d="M4 4h16v16H4z"/></svg>`,
    },
    { name: "an icon font's empty glyph", inside: `<span class="icon"></span>` },
  ])("report a button that holds $name", ({ inside }) =>
    Effect.gen(function* () {
      render(button(inside));

      expect(yield* audit({ rules: ["Edge"] })).toEqual(unpainted);
    }),
  );

  // A <use> of a symbol paints what computed styles of the button's shapes do not give: pixels
  // show the mark.
  it.effect("pass a button whose SVG draws a dark symbol it uses", () =>
    Effect.gen(function* () {
      render(
        `<svg style="display: none"><symbol id="tick" viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/></symbol></svg>${button(`<svg width="24" height="24"><use href="#tick"/></svg>`)}`,
      );

      expect(yield* audit({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  it.effect("report an empty button whose fill is the page's, and pass a swatch", () =>
    Effect.gen(function* () {
      const empty = render(button(""));

      expect(yield* audit({ rules: ["Edge"] })).toEqual(
        noMark(
          "it holds nothing, and its fill, its only mark, stands 1:1 from what is behind it (#ffffff on #ffffff)",
          'Give it an icon, or, as a swatch whose color names it, a fill 3:1 from what is behind it. Where a person checked a swatch by eye, record that in the option checkedByEye: { "#done": ["mark"] }.',
        ),
      );
      expect(yield* audit({ rules: ["Edge"], checkedByEye: { "#done": ["mark"] } })).toEqual([]);

      empty.remove();
      render(button("", "background: #c00"));

      expect(yield* audit({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  // A button that draws its icon as its own background image, and holds nothing: the icon is
  // read between the button and the page without it.
  const own = (fill: string) =>
    `<div class="own-colors" style="padding: 20px"><button id="done" aria-label="Done" style="width: 44px; height: 44px; appearance: none; border: 0; padding: 0; background: url('data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" fill="${fill}"/></svg>`,
    )}') center / 24px no-repeat"></button></div>`;

  it.effect("pass a dark icon a button draws as its own image, and report a faint one", () =>
    Effect.gen(function* () {
      const dark = render(own("#000"));

      expect(yield* reasons({ rules: ["Edge"] })).toEqual([]);

      dark.remove();
      render(own("#eee"));

      expect(tagsOf(yield* reasons({ rules: ["Edge"] }))).toEqual(["Edge/Sampled"]);
    }),
  );
});

layer(audited, { buildPerTest: true })("pixels, of corners and edges of the viewport", (it) => {
  // A pill 200 × 40 rounded 999px, whose radii the engine scales down to 20px, focused by an
  // inset ring of its shadow over the white image. A 1px ring covers half a 2px perimeter.
  const pill = (width: number) =>
    pictured(
      `<button id="go" style="width: 200px; height: 40px; border: 0; border-radius: 999px; background: linear-gradient(#fff, #fff)">Go</button>`,
      `#go:focus-visible { outline: none; box-shadow: inset 0 0 0 ${width}px #000; }`,
    );

  it.effect("pass a 2px inset ring of a pill, and report a 1px one", () =>
    Effect.gen(function* () {
      const wide = render(pill(2));

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);

      wide.remove();
      render(pill(1));

      expect(tagsOf(yield* reasons({ rules: ["Focus"] }))).toEqual(["Focus/SmallChange"]);
    }),
  );

  // A region taller than the viewport and 4px narrower than it, 2px in from its left edge: its
  // outline, 2px out, lies outside the viewport, and so does the part of the box whose outline
  // that would be. The area asked is of the part whose outline the viewport shows: none.
  it.effect("ask nothing of a region whose outline the viewport does not show", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors" style="background: linear-gradient(#fff, #fff)"><pre id="code" tabindex="0" style="margin: 0 2px; height: 3000px; background: #fff">code</pre></div>`,
      );

      expect(yield* reasons({ rules: ["Focus"] })).toEqual([]);
    }),
  );
});

// A screenshot taken at twice CSS scale, white but for one dark column of device pixels: the
// right half of the CSS px at x = 10 is white, its left half black, as a 1px line off the pixel
// grid that the engine draws whole in one device column and smooths in the other.
it.effect("read the device pixel a line off the grid covers whole, at twice CSS scale", () =>
  Effect.gen(function* () {
    const capture: Pixels.Capture = (rect) => {
      const canvas = document.createElement("canvas");
      canvas.width = rect.width * 2;
      canvas.height = rect.height * 2;
      const context = canvas.getContext("2d");

      if (context === null) return Promise.reject(new Error("no canvas"));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#000";
      context.fillRect(20, 0, 1, canvas.height);
      const [, png = ""] = canvas.toDataURL("image/png").split(",");

      return Promise.resolve(png);
    };

    const white: Pixels.Image = {
      at: () => [1, 1, 1, 1],
      each: () => [
        [1, 1, 1, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
      ],
    };

    const image = yield* Pixels.make("vitest", capture).shoot;

    expect(image.at(10.5, 10.5)).toEqual([1, 1, 1, 1]);
    expect(image.each(10.5, 10.5)).toHaveLength(4);
    expect(Pixels.readAt(image, white, [10.5, 10.5])?.contrast).toBe(21);
    expect(Pixels.readAt(image, white, [12.5, 10.5])?.contrast).toBe(1);
  }),
);
