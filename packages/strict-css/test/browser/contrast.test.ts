import { afterAll, beforeAll, describe, expect, it } from "vitest";
// The build's colors against what each engine paints. Each case is drawn as boxes, one color over
// another over a third, read back from a screenshot, and every engine's pixel must lie inside the
// interval internal/color.ts gives: each composite rounded to 8 bits down and up. The colors are
// effect-ui's tokens, written as its tokens.css.ts writes them, pairs near 4.5:1 made by hand,
// and each function, space and hue method a color of the package is written in. A case an engine
// does not read (`CSS.supports`) is not drawn there.
import { page } from "vitest/browser";

import * as Css from "../../src/Css.ts";
import {
  colorOf,
  hex,
  over,
  painted,
  ratio,
  worst,
  type Env,
  type Painted,
  type Rgba,
} from "../../src/internal/color.ts";
import { appOf, check, drawablesOf } from "../../src/internal/contrast.ts";
import { store } from "../../src/internal/registry.ts";
import { both } from "../../src/internal/schemes.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import { classOf, untyped } from "../untyped.ts";

// effect-ui's palette and the formulas of its colors, with `tone` at its default.
const tokens = new Map([
  ["palette-bg", "light-dark(#ffffff,#0a0a0a)"],
  ["palette-fg", "light-dark(#171717,#ededed)"],
  ["palette-accent", "light-dark(#0068d6,#52a8ff)"],
  ["palette-onAccent", "light-dark(#ffffff,#0a0a0a)"],
  ["palette-danger", "light-dark(#cb2a2f,#ff6166)"],
  ["palette-onDanger", "light-dark(#ffffff,#0a0a0a)"],
  // A grey of hsl a token holds, mixed below in its own space.
  ["probe-grey", "hsl(200 0% 50%)"],
]);

const grey = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab,var(--palette-fg) ${light}%,var(--palette-bg)),color-mix(in oklab,var(--palette-fg) ${dark}%,var(--palette-bg)))`;

const wash = (light: number, dark: number) =>
  `light-dark(color-mix(in oklab,var(--palette-fg) ${light}%,transparent),color-mix(in oklab,var(--palette-fg) ${dark}%,transparent))`;

const tint = (base: string, light: number, dark: number) =>
  `light-dark(color-mix(in oklab,${base} ${light}%,transparent),color-mix(in oklab,${base} ${dark}%,transparent))`;

const raised =
  "light-dark(var(--palette-bg),color-mix(in oklab,var(--palette-fg) 4.5%,var(--palette-bg)))";

const control =
  "light-dark(var(--palette-bg),color-mix(in oklab,var(--palette-fg) 7%,transparent))";

// The hover effect-ui drew toward the label, which put white on the accent at 3.99:1, and the
// one it draws now, away from the page.
const towardLabel = (base: string, on: string) => `color-mix(in oklab,${base} 86%,${on})`;

const toneHover = (base: string) => `color-mix(in oklab,${base} 86%,light-dark(#000000,#ffffff))`;

// A tone as the label of a tinted control: a step away from the page.
const toneInk = (base: string) =>
  `light-dark(color-mix(in oklab,${base} 90%,#000000),color-mix(in oklab,${base} 90%,#ffffff))`;

/** Ink over a fill over what lies under it: the ink and the fill are what is compared. */
interface Pair {
  readonly label: string;
  readonly ink: string;
  readonly fill: string;
  readonly under?: string;
  readonly deeper?: string;
}

const accent = "var(--palette-accent)";

const danger = "var(--palette-danger)";

const fg = "var(--palette-fg)";

const effectUi: ReadonlyArray<Pair> = [
  { label: "fg on bg", ink: fg, fill: "var(--palette-bg)" },
  { label: "fgMuted on bg", ink: grey(62, 66), fill: "var(--palette-bg)" },
  { label: "fgMuted on raised", ink: grey(62, 66), fill: raised },
  { label: "fgMuted on bgSubtle", ink: grey(62, 66), fill: grey(2.5, 5) },
  { label: "fgMuted on bgHover", ink: grey(62, 66), fill: grey(5, 10) },
  { label: "fgMuted on field over raised", ink: grey(62, 66), fill: wash(4, 8), under: raised },
  { label: "fg on field over bgSubtle", ink: fg, fill: wash(4, 8), under: grey(2.5, 5) },
  { label: "fg on control over bg", ink: fg, fill: control, under: "var(--palette-bg)" },
  { label: "accent on bg", ink: accent, fill: "var(--palette-bg)" },
  { label: "onAccent on accent", ink: "var(--palette-onAccent)", fill: accent },
  {
    label: "onAccent on the hover toward the label",
    ink: "var(--palette-onAccent)",
    fill: towardLabel(accent, "var(--palette-onAccent)"),
  },
  {
    label: "onAccent on toneHover",
    ink: "var(--palette-onAccent)",
    fill: toneHover(accent),
  },
  {
    label: "onDanger on toneHover",
    ink: "var(--palette-onDanger)",
    fill: toneHover(danger),
  },
  {
    label: "toneInk of the accent on toneSoftHover over bgSubtle",
    ink: toneInk(accent),
    fill: tint(accent, 14, 17),
    under: grey(2.5, 5),
  },
  {
    label: "accent on toneSoft over bg",
    ink: accent,
    fill: tint(accent, 8, 10),
    under: "var(--palette-bg)",
  },
  {
    label: "accent on toneSoftHover over bgSubtle",
    ink: accent,
    fill: tint(accent, 14, 17),
    under: grey(2.5, 5),
  },
  {
    label: "danger on toneSoftHover over raised",
    ink: danger,
    fill: tint(danger, 14, 17),
    under: raised,
  },
  {
    label: "danger ghost hover over bgSubtle",
    ink: danger,
    fill: tint(danger, 8, 10),
    under: grey(2.5, 5),
  },
  {
    label: "fg on field over control over bgSubtle",
    ink: fg,
    fill: wash(4, 8),
    under: control,
    deeper: grey(2.5, 5),
  },
  {
    label: "fg over scrim over bg",
    ink: fg,
    fill: "light-dark(rgb(0 0 0/.4),rgb(0 0 0/.64))",
    under: "var(--palette-bg)",
  },
];

// Pairs a step either side of 4.5:1 and 3:1.
const nearThreshold: ReadonlyArray<Pair> = [
  { label: "#767676 on white, 4.54", ink: "#767676", fill: "#ffffff" },
  { label: "#777777 on white, 4.48", ink: "#777777", fill: "#ffffff" },
  { label: "#949494 on white, 3.03", ink: "#949494", fill: "#ffffff" },
  { label: "#959595 on white, 2.99", ink: "#959595", fill: "#ffffff" },
  { label: "white on #0071e0", ink: "#ffffff", fill: "#0071e0" },
  { label: "a mix at 4.5", ink: "color-mix(in oklab,#171717 61%,#ffffff)", fill: "#ffffff" },
  { label: "a mix at 4.5 in srgb", ink: "color-mix(in srgb,#171717 66%,#ffffff)", fill: "#ffffff" },
  { label: "translucent ink at 4.5", ink: "rgb(23 23 23/.62)", fill: "#ffffff" },
  {
    label: "translucent ink on translucent fill",
    ink: "rgb(0 0 0/.55)",
    fill: "rgb(0 104 214/.08)",
    under: "#ffffff",
  },
  {
    label: "three layers",
    ink: "rgb(255 255 255/.9)",
    fill: "rgb(0 0 0/.5)",
    under: "rgb(203 42 47/.3)",
    deeper: "#f8f8f8",
  },
  {
    label: "ink over two translucent layers on dark",
    ink: "#ededed",
    fill: "rgb(255 255 255/.12)",
    under: "rgb(82 168 255/.1)",
    deeper: "#0a0a0a",
  },
];

// Each function and space a color is written in, drawn as a fill over white and over black.
const forms: ReadonlyArray<string> = [
  "hsl(210 80% 40%)",
  "hsl(30 100% 50%/.5)",
  "hwb(150 20% 30%)",
  "lab(52 40 -60)",
  "lch(52 60 300)",
  "lch(60 140 40)",
  "oklab(.6 .1 -.12)",
  "oklch(.55 .2 260)",
  "oklch(.7 .3 150)",
  "color(srgb .2 .4 .6)",
  "color(srgb-linear .2 .4 .6)",
  "color(display-p3 .2 .6 .3)",
  "color(display-p3 1 0 0)",
  "color(a98-rgb .3 .5 .7)",
  "color(prophoto-rgb .4 .3 .6)",
  "color(xyz .2 .25 .3)",
  "color(xyz-d50 .2 .25 .3)",
  ...[
    "srgb",
    "srgb-linear",
    "display-p3",
    "lab",
    "oklab",
    "xyz",
    "xyz-d50",
    "a98-rgb",
    "prophoto-rgb",
  ].map((space) => `color-mix(in ${space},#0068d6 40%,#cb2a2f)`),
  ...["hsl", "hwb", "lch", "oklch"].flatMap((space) =>
    ["shorter", "longer", "increasing", "decreasing"].map(
      (way) => `color-mix(in ${space} ${way} hue,#0068d6 40%,#f5a623)`,
    ),
  ),
  "color-mix(in oklch,#808080 50%,#0068d6)",
  // A grey mixed in a space with a hue takes the other color's, though its channels come back
  // through XYZ with an error; a hue below 0 is turned; a channel written none takes the other's.
  "color-mix(in hsl,#fff 50%,#0068d6)",
  "color-mix(in hwb,#fff 50%,#0068d6)",
  "color-mix(in hsl,#000 30%,#cb2a2f)",
  "hsl(-120 50% 50%)",
  "hwb(-60 10% 20%)",
  "color-mix(in oklch,oklch(.6 none 0),#0068d6)",
  // A hue written in the mix's space is kept though it is powerless: a grey of hwb whose
  // whiteness and blackness pass 100%, with its channels as written.
  "color-mix(in hwb,hwb(200 70% 50%) 50%,#0068d6)",
  "color-mix(in hsl,hsl(200 0% 50%) 50%,#0068d6)",
  "color-mix(in oklab,oklab(.6 none none),#0068d6)",
  // And where it comes through a token, light-dark(), a relative color of a color written in
  // the space, or a mix in the space: the engines keep its hue there too.
  "color-mix(in hsl,var(--probe-grey),#0068d6)",
  "color-mix(in hsl,light-dark(hsl(200 0% 50%),hsl(40 0% 60%)),#0068d6)",
  "color-mix(in hsl,hsl(from hsl(200 0% 50%) h s l),#0068d6)",
  "color-mix(in oklch,color-mix(in oklch,oklch(.6 0 200),white),#cb2a2f)",
  "color-mix(in oklab,#0068d6 30%,transparent)",
  "color-mix(in srgb,#0068d6 30%,rgb(203 42 47/.5))",
  "color-mix(in oklab,#0068d6 20%,#cb2a2f 30%)",
  "rgb(from #0068d6 r g calc(b / 2))",
  "hsl(from #cb2a2f calc(h + 40) s l)",
  "hwb(from #30a46c h w calc(b + 10))",
  "lab(from #0068d6 calc(l * 1.2) a b)",
  "lch(from #cb2a2f l c calc(h + 90))",
  "oklab(from #0068d6 l calc(a * 2) b)",
  "oklch(from #0068d6 calc(l * .9) c h)",
  "oklch(from #0068d6 calc(l * 1.1) calc(c * .5) h)",
  "color(from #0068d6 srgb r g b/.5)",
  "alpha(from #171717/.55)",
  "light-dark(#0068d6,#52a8ff)",
  ...[
    "#6c6c6c",
    "#707070",
    "#737373",
    "#767676",
    "#787878",
    "#0068d6",
    "#cb2a2f",
    "#30a46c",
    "#f5a623",
    "#7c66dc",
    "#52a8ff",
    "#ff6166",
  ].map((color) => `contrast-color(${color})`),
];

const named =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(
    " ",
  );

const pairs: ReadonlyArray<Pair> = [
  ...effectUi,
  ...nearThreshold,
  ...forms.flatMap((form) => [
    { label: `${form} over white`, ink: form, fill: "#ffffff" },
    { label: `${form} over black`, ink: form, fill: "#000000" },
  ]),
  ...named.map((name) => ({ label: name, ink: name, fill: "#ffffff" })),
];

const engine = /firefox/i.test(navigator.userAgent)
  ? "firefox"
  : /chrome/i.test(navigator.userAgent)
    ? "chromium"
    : "webkit";

// A token is any color where the engine is asked whether it reads what is around it.
const read = (text: string): boolean =>
  CSS.supports("color", text.replaceAll(/var\(--[\w-]+\)/g, "#000000"));

// --- Reading a screenshot ------------------------------------------------------------------------

interface Picture {
  readonly width: number;
  readonly at: (x: number, y: number) => Rgba;
}

const bytes = async (chunks: ReadonlyArray<Uint8Array>): Promise<Uint8Array> => {
  const stream = new Blob(chunks.map((chunk) => chunk.slice()))
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));

  return new Uint8Array(await new Response(stream).arrayBuffer());
};

// What a PNG holds: its chunks of pixel data, its width and height, and its color type.
const chunksOf = (file: Uint8Array) => {
  const view = new DataView(file.buffer);
  const data: Array<Uint8Array> = [];
  let at = 8;
  let width = 0;
  let height = 0;
  let type = 0;

  while (at < file.length) {
    const length = view.getUint32(at);
    const kind = String.fromCharCode(...file.subarray(at + 4, at + 8));
    const body = file.subarray(at + 8, at + 8 + length);

    if (kind === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      type = body[9] ?? 0;
    }

    if (kind === "IDAT") data.push(body);

    at += 12 + length;
  }

  return { data, width, height, step: type === 6 ? 4 : 3 };
};

// What PNG's filter of a line adds to a byte, from the bytes left of it, above it, and both.
const guessOf = (filter: number, a: number, b: number, c: number): number => {
  const p = a + b - c;
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;

  return [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
};

// A PNG as Playwright writes it: 8 bits a channel, RGB or RGBA, not interlaced.
const decode = async (base64: string): Promise<Picture> => {
  const { data, width, height, step } = chunksOf(
    Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
  );

  const raw = await bytes(data);
  const stride = width * step;
  const pixels = new Uint8Array(height * stride);

  const byteAt = (x: number, y: number): number =>
    x >= 0 && y >= 0 ? (pixels[y * stride + x] ?? 0) : 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)] ?? 0;

    for (let x = 0; x < stride; x += 1) {
      const guess = guessOf(filter, byteAt(x - step, y), byteAt(x, y - 1), byteAt(x - step, y - 1));

      pixels[y * stride + x] = ((raw[y * (stride + 1) + 1 + x] ?? 0) + guess) & 255;
    }
  }

  return {
    width,
    at: (x, y) => {
      const index = y * stride + x * step;

      return [
        (pixels[index] ?? 0) / 255,
        (pixels[index + 1] ?? 0) / 255,
        (pixels[index + 2] ?? 0) / 255,
        1,
      ];
    },
  };
};

// --- Drawing -------------------------------------------------------------------------------------

const size = 12;

const inside = (pixel: Rgba, interval: Painted): boolean =>
  ([0, 1, 2] as const).every(
    (index) =>
      pixel[index] >= interval.low[index] - 1e-9 && pixel[index] <= interval.high[index] + 1e-9,
  );

interface Drawn {
  readonly pair: Pair;
  readonly scheme: "light" | "dark";
  readonly fill: HTMLElement;
  readonly ink: HTMLElement;
}

const root = document.createElement("div");

const style = document.createElement("style");

let picture: Picture;

let drawn: ReadonlyArray<Drawn> = [];

// Text near 4.5:1 as the build's check reads it: a translucent ink on a translucent fill, on the
// white page a ground names (its surface is held by the realm's store, which the check reads). The two looks are drawn with their own classes, the text as a box in
// `currentColor`, and the check is run on them here, in each engine.
Surface.ground("browserGround", { fill: "#ffffff", ink: "#171717" });

const tinted = Css.rgb(0, 104, 214, 0.08);

const near = {
  fails: Surface.own({ label: "contrast1", fill: tinted, ink: Css.rgb(0, 0, 0, 0.53) }),
  passes: Surface.own({ label: "contrast2", fill: tinted, ink: Css.rgb(0, 0, 0, 0.56) }),
};

const checked = document.createElement("style");

// Each look's fill, and its text over the fill, as boxes.
const nearBoxes = Object.fromEntries(
  Object.entries(near).map(([name, look]) => {
    const fill = document.createElement("div");
    const text = document.createElement("div");
    const ink = document.createElement("div");

    fill.className = classOf(look);
    text.className = classOf(look);
    fill.style.cssText = "inline-size:12px;block-size:12px";
    text.style.cssText = "inline-size:12px;block-size:12px";
    ink.style.cssText = "inline-size:12px;block-size:12px;background:currentColor";
    text.append(ink);

    return [name, { fill, ink }] as const;
  }),
);

// A mix in hsl of a mix in hsl, which the engines paint apart, and the box it is drawn in.
const apart = "color-mix(in hsl,color-mix(in hsl,hsl(200 0% 50%),hsl(200 0% 80%)),#0068d6)";

const apartBox = document.createElement("div");

const backOf = (scheme: "light" | "dark"): string => (scheme === "light" ? "#ffffff" : "#0a0a0a");

const boxOf = (css: string): HTMLElement => {
  const box = document.createElement("div");

  box.style.cssText = css;

  return box;
};

// One pair as boxes: the fill beside the ink over the fill, over what lies under them.
const drawnOf = (pair: Pair, scheme: "light" | "dark"): Drawn => {
  const square = `inline-size:${size}px;block-size:${size}px`;
  const row = `display:flex;inline-size:${size * 2}px;block-size:${size}px`;

  const cell = boxOf(
    `color-scheme:${scheme};background:${backOf(scheme)};padding:2px;inline-size:${size * 2}px;block-size:${size}px`,
  );

  const deeper = boxOf(`${row};background:${pair.deeper ?? "transparent"}`);
  const under = boxOf(`${row};background:${pair.under ?? "transparent"}`);
  const fill = boxOf(`${square};background:${pair.fill}`);
  const ink = boxOf(`${square};background:${pair.fill}`);

  cell.className = "x";
  ink.append(boxOf(`${square};background:${pair.ink}`));
  under.append(fill, ink);
  deeper.append(under);
  cell.append(deeper);
  root.append(cell);

  return { pair, scheme, fill, ink };
};

beforeAll(async () => {
  // A screenshot of an element is cut at the viewport: it is made tall enough for every case.
  await page.viewport(1280, 2400);
  style.textContent = `.x{${[...tokens].map(([name, value]) => `--${name}:${value}`).join(";")}}`;
  document.head.append(style);
  root.style.cssText = `display:flex;flex-wrap:wrap;inline-size:${(size * 2 + 4) * 12}px;gap:0;margin:0;padding:0`;
  document.body.style.margin = "0";
  document.body.append(root);

  drawn = (["light", "dark"] as const).flatMap((scheme) =>
    pairs.flatMap((pair) =>
      [pair.ink, pair.fill, pair.under, pair.deeper].every(
        (text) => text === undefined || read(text),
      )
        ? [drawnOf(pair, scheme)]
        : [],
    ),
  );

  apartBox.style.cssText = `inline-size:${size}px;block-size:${size}px;background:${apart}`;
  root.append(apartBox);

  checked.textContent = Sheet.css(near.fails, near.passes);
  document.head.append(checked);

  for (const { fill, ink } of Object.values(nearBoxes)) {
    const cell = boxOf("background:#ffffff;padding:2px;display:flex;gap:2px");

    cell.append(fill, ink.parentElement ?? ink);
    root.append(cell);
  }

  picture = await decode(await page.screenshot({ element: root, save: false }));
});

afterAll(() => {
  root.remove();
  style.remove();
  checked.remove();
});

// Where a box is in the screenshot, at its middle.
const middle = (element: HTMLElement): Rgba => {
  const frame = root.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const scale = picture.width / frame.width;

  return picture.at(
    Math.floor((box.left - frame.left + box.width / 2) * scale),
    Math.floor((box.top - frame.top + box.height / 2) * scale),
  );
};

const envOf = (scheme: "light" | "dark"): Env => ({ scheme, token: (id) => tokens.get(id) });

// What the build says is painted: each layer over the one under it, from the page up.
const layers = (drawn: Drawn) => {
  const env = envOf(drawn.scheme);
  const backdrop = painted(colorOf(backOf(drawn.scheme), env));

  const deeper =
    drawn.pair.deeper === undefined
      ? backdrop
      : over(painted(colorOf(drawn.pair.deeper, env)), backdrop);

  const under =
    drawn.pair.under === undefined ? deeper : over(painted(colorOf(drawn.pair.under, env)), deeper);

  const fill = over(painted(colorOf(drawn.pair.fill, env)), under);

  return { fill, ink: over(painted(colorOf(drawn.pair.ink, env)), fill) };
};

describe(`the colors ${engine} paints`, () => {
  it("are drawn for most of the cases, each one the engine reads", () => {
    // Every engine reads the tokens, the near pairs, the named colors and most forms.
    expect(drawn.length).toBeGreaterThan(
      2 * (effectUi.length + nearThreshold.length + named.length),
    );
  });

  it("lie inside the build's interval, the fill and the ink over it, in both schemes", () => {
    const outside = drawn.flatMap((one) => {
      const built = layers(one);
      const [fill, ink] = [middle(one.fill), middle(one.ink)];

      const said = (what: string, pixel: Rgba, interval: Painted) =>
        inside(pixel, interval)
          ? []
          : [
              `${one.scheme} ${one.pair.label}: ${what} ${hex(pixel)} outside ${hex(interval.low)}..${hex(interval.high)}`,
            ];

      return [...said("fill", fill, built.fill), ...said("ink", ink, built.ink)];
    });

    expect(outside).toEqual([]);
  });

  it("show a ratio no lower than the worst the build reads of them", () => {
    const lower = drawn.flatMap((one) => {
      const built = layers(one);
      const shown = ratio(middle(one.ink), middle(one.fill));
      const least = worst(built.ink, built.fill);

      return shown + 1e-9 >= least
        ? []
        : [`${one.scheme} ${one.pair.label}: ${shown} below ${least}`];
    });

    expect(lower).toEqual([]);
  });

  it("are not known for a mix in hsl of a mix in it, which Firefox paints apart", () => {
    const [r, g, b] = middle(apartBox).map((channel) => Math.round(channel * 255));

    expect(Math.abs((g ?? 0) - (engine === "firefox" ? 0x87 : 0x91))).toBeLessThanOrEqual(1);
    expect([r, b]).toEqual([0x4d, 0xc4]);
    expect(() => colorOf(apart, envOf("light"))).toThrow(
      "a mix in hsl of a mix in it, which the engines paint apart",
    );
  });

  it("are not known in rec2020, whose curve the engines read apart", () => {
    for (const text of [
      "color(rec2020 .3 .6 .4)",
      "color(from #0068d6 rec2020 r g b)",
      "color-mix(in rec2020,#0068d6 40%,#cb2a2f)",
    ]) {
      expect(() => colorOf(text, envOf("light"))).toThrow(
        "the color space rec2020, which the engines paint apart",
      );
    }
  });

  it("put effect-ui's former toned hover below 4.5:1, its colors now and the hand-made pairs on their side of it", () => {
    const at = (label: string) => {
      const one = drawn.find((each) => each.scheme === "light" && each.pair.label === label);

      return one === undefined ? Number.NaN : ratio(middle(one.ink), middle(one.fill));
    };

    expect(at("onAccent on the hover toward the label")).toBeLessThan(4.5);
    expect(at("onAccent on toneHover")).toBeGreaterThanOrEqual(4.5);
    expect(at("toneInk of the accent on toneSoftHover over bgSubtle")).toBeGreaterThanOrEqual(4.5);
    expect(at("#767676 on white, 4.54")).toBeGreaterThanOrEqual(4.5);
    expect(at("#777777 on white, 4.48")).toBeLessThan(4.5);
  });
});

describe(`the build's check of contrast, against what ${engine} paints`, () => {
  // The ratio the engine shows of a look's text on its fill.
  const shown = (name: string): number => {
    const boxes = nearBoxes[name];

    return boxes === undefined ? Number.NaN : ratio(middle(boxes.ink), middle(boxes.fill));
  };

  it("refuses the text this engine draws below 4.5:1, and takes the text it draws above", () => {
    // The looks as a module's exports, which the build reads as JavaScript holds them.
    const drawables = untyped(drawablesOf)("near.css.ts", near, new WeakSet());

    const refused = check(appOf(store(), drawables, both), drawables).map(
      (draft) => draft.make(draft.place).message,
    );

    // The pinned Chromium, Firefox and WebKit each draw the first at 4.31:1 and the second at
    // 4.80:1; the build reads 4.23:1 and 4.62:1 at worst rounding.
    expect(shown("fails")).toBeLessThan(4.5);
    expect(shown("fails")).toBeGreaterThan(4.2);
    expect(shown("passes")).toBeGreaterThanOrEqual(4.5);
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatch(
      /^near\.css\.ts fails, light scheme, at rest, on the surface browserGround, #ffffff: text color rgb\(0 0 0\/\.53\) \(#6d7075\) on backgroundColor rgb\(0 104 214\/\.08\) \(#eaf2fb\) is 4\.23:1 at worst rounding; text needs 4\.5:1/,
    );
  });
});
