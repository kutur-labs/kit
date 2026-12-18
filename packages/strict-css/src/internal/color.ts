// The colors a build reads: CSS text of a color, with its tokens, evaluated to sRGB as the pinned
// engines compute it, composited, and held to WCAG 2.2's contrast ratio. The conversions are CSS
// Color 4's. An engine paints in 8 bits a channel and rounds as its painter does, so a painted
// color is an interval: each composite is taken rounded down and rounded up, and a ratio is the
// worst the interval holds. test/browser/contrast.test.ts holds every engine's pixel inside it.
//
// No view and no style module loads this module (test/boundary.test.ts).

import * as Data from "effect/Data";

/** A color as `[r, g, b, alpha]`, sRGB from 0 to 1 and not yet clipped to its gamut. */
export type Rgba = readonly [number, number, number, number];

/** What a color is read in: the scheme `light-dark()` picks, and what a token holds there. */
export interface Env {
  readonly scheme: "light" | "dark";
  /** A token's value as CSS text, by its id (`palette.fg`), or `undefined` where none is known. */
  readonly token: (id: string) => string | undefined;
  /** What `currentColor` is where the color is read, or `undefined` where nothing says. */
  readonly current?: Rgba | undefined;
}

/** Why a color cannot be known at build: a value the page gives, a system color, an image. */
export class Unknown extends Data.TaggedError("Unknown")<{ readonly reason: string }> {
  override get message(): string {
    return this.reason;
  }
}

const unknown = (reason: string): never => {
  throw new Unknown({ reason });
};

// --- Spaces ------------------------------------------------------------------------------------

type V3 = readonly [number, number, number];

type M3 = readonly [V3, V3, V3];

const each = (v: V3, f: (c: number) => number): V3 => [f(v[0]), f(v[1]), f(v[2])];

const apply = (m: M3, v: V3): V3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];

const inverse = (m: M3): M3 => {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;

  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
};

const srgbToXyz: M3 = [
  [506752 / 1228815, 87881 / 245763, 12673 / 70218],
  [87098 / 409605, 175762 / 245763, 12673 / 175545],
  [7918 / 409605, 87881 / 737289, 1001167 / 1053270],
];

const p3ToXyz: M3 = [
  [608311 / 1250200, 189793 / 714400, 198249 / 1000160],
  [35783 / 156275, 247089 / 357200, 198249 / 2500400],
  [0, 32229 / 714400, 5220557 / 5000800],
];

const a98ToXyz: M3 = [
  [573536 / 994567, 263643 / 1420810, 187206 / 994567],
  [591459 / 1989134, 6239551 / 9945670, 374412 / 4972835],
  [53769 / 1989134, 351524 / 4972835, 4929758 / 4972835],
];

const rec2020ToXyz: M3 = [
  [63426534 / 99577255, 20160776 / 139408157, 47086771 / 278816314],
  [26158966 / 99577255, 472592308 / 697040785, 8267143 / 139408157],
  [0, 19567812 / 697040785, 295819943 / 278816314],
];

// ProPhoto is of the D50 white.
const prophotoToXyzD50: M3 = [
  [0.7977666449006423, 0.13518129740053308, 0.0313477341283922],
  [0.2880748288194013, 0.711835234241873, 0.00008993693872564],
  [0, 0, 0.8251046025104602],
];

const d50ToD65: M3 = [
  [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
  [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
  [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];

const xyzToLms: M3 = [
  [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
  [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
  [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
];

const lmsToOklab: M3 = [
  [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
  [1.9779985324311684, -2.42859224204858, 0.450593709617411],
  [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
];

const xyzToSrgb = inverse(srgbToXyz);

const d65ToD50 = inverse(d50ToD65);

const lmsToXyz = inverse(xyzToLms);

const oklabToLms = inverse(lmsToOklab);

const signed = (c: number, f: (x: number) => number): number => Math.sign(c) * f(Math.abs(c));

export const srgbLinear = (c: number): number =>
  signed(c, (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));

const srgbGamma = (c: number): number =>
  signed(c, (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));

const rec2020Alpha = 1.09929682680944;

const rec2020Beta = 0.018053968510807;

/** A space of `color()`: its channels to linear light, and linear light to XYZ of D65. */
interface RgbSpace {
  readonly toLinear: (c: number) => number;
  readonly fromLinear: (c: number) => number;
  readonly toXyz: (v: V3) => V3;
  readonly fromXyz: (v: V3) => V3;
}

const linear = (c: number): number => c;

const byMatrix = (m: M3): Pick<RgbSpace, "toXyz" | "fromXyz"> => {
  const back = inverse(m);

  return { toXyz: (v) => apply(m, v), fromXyz: (v) => apply(back, v) };
};

const xyzSpace: RgbSpace = {
  toLinear: linear,
  fromLinear: linear,
  toXyz: (v) => v,
  fromXyz: (v) => v,
};

const prophotoFromXyz = inverse(prophotoToXyzD50);

const rgbSpaces = new Map<string, RgbSpace>([
  ["srgb", { toLinear: srgbLinear, fromLinear: srgbGamma, ...byMatrix(srgbToXyz) }],
  ["srgb-linear", { toLinear: linear, fromLinear: linear, ...byMatrix(srgbToXyz) }],
  ["display-p3", { toLinear: srgbLinear, fromLinear: srgbGamma, ...byMatrix(p3ToXyz) }],
  [
    "a98-rgb",
    {
      toLinear: (c) => signed(c, (x) => x ** (563 / 256)),
      fromLinear: (c) => signed(c, (x) => x ** (256 / 563)),
      ...byMatrix(a98ToXyz),
    },
  ],
  [
    "prophoto-rgb",
    {
      toLinear: (c) => signed(c, (x) => (x <= 16 / 512 ? x / 16 : x ** 1.8)),
      fromLinear: (c) => signed(c, (x) => (x >= 1 / 512 ? x ** (1 / 1.8) : 16 * x)),
      toXyz: (v) => apply(d50ToD65, apply(prophotoToXyzD50, v)),
      fromXyz: (v) => apply(prophotoFromXyz, apply(d65ToD50, v)),
    },
  ],
  [
    "rec2020",
    {
      toLinear: (c) =>
        signed(c, (x) =>
          x < rec2020Beta * 4.5 ? x / 4.5 : ((x + rec2020Alpha - 1) / rec2020Alpha) ** (1 / 0.45),
        ),
      fromLinear: (c) =>
        signed(c, (x) =>
          x > rec2020Beta ? rec2020Alpha * x ** 0.45 - (rec2020Alpha - 1) : 4.5 * x,
        ),
      ...byMatrix(rec2020ToXyz),
    },
  ],
  ["xyz", xyzSpace],
  ["xyz-d65", xyzSpace],
  [
    "xyz-d50",
    {
      toLinear: linear,
      fromLinear: linear,
      toXyz: (v) => apply(d50ToD65, v),
      fromXyz: (v) => apply(d65ToD50, v),
    },
  ],
]);

const d50White: V3 = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];

const epsilon = 216 / 24389;

const kappa = 24389 / 27;

const labToXyz = ([l, a, b]: V3): V3 => {
  const fy = (l + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const xyz: V3 = [
    fx ** 3 > epsilon ? fx ** 3 : (116 * fx - 16) / kappa,
    l > kappa * epsilon ? ((l + 16) / 116) ** 3 : l / kappa,
    fz ** 3 > epsilon ? fz ** 3 : (116 * fz - 16) / kappa,
  ];

  return apply(d50ToD65, [xyz[0] * d50White[0], xyz[1] * d50White[1], xyz[2] * d50White[2]]);
};

const labOf = (x: number): number => (x > epsilon ? Math.cbrt(x) : (kappa * x + 16) / 116);

const xyzToLab = (xyz: V3): V3 => {
  const d50 = apply(d65ToD50, xyz);
  const [fx, fy, fz] = [labOf(d50[0] / d50White[0]), labOf(d50[1]), labOf(d50[2] / d50White[2])];

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};

const oklabToXyz = (lab: V3): V3 =>
  apply(
    lmsToXyz,
    each(apply(oklabToLms, lab), (c) => c ** 3),
  );

const xyzToOklab = (xyz: V3): V3 => apply(lmsToOklab, each(apply(xyzToLms, xyz), Math.cbrt));

const radians = Math.PI / 180;

const toPolar = ([l, a, b]: V3): V3 => [
  l,
  Math.hypot(a, b),
  (((Math.atan2(b, a) / radians) % 360) + 360) % 360,
];

const fromPolar = ([l, c, h]: V3): V3 => [l, c * Math.cos(h * radians), c * Math.sin(h * radians)];

// A hue below 0 or past 360 is the same hue turned whole times: `hsl(-120 50% 50%)` is 240.
const turned = (h: number): number => ((h % 360) + 360) % 360;

const hslToSrgb = ([hue, s, l]: V3): V3 => {
  const h = turned(hue);
  const sat = s / 100;
  const light = l / 100;

  const f = (n: number): number => {
    const k = (n + h / 30) % 12;

    return light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };

  return [f(0), f(8), f(4)];
};

const hueOf = ([r, g, b]: V3, max: number, d: number): number => {
  if (d === 0) return 0;

  if (max === r) return 60 * ((g - b) / d + (g < b ? 6 : 0));

  return 60 * (max === g ? (b - r) / d + 2 : (r - g) / d + 4);
};

// Channels this close are a grey: a white or a black read through XYZ comes back with an error
// this small, and its hue would be noise. The engines read a grey's hue as missing.
const grey = 1e-6;

const srgbToHsl = (rgb: V3): V3 => {
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  const light = (min + max) / 2;
  const spread = max - min;
  const d = spread < grey ? 0 : spread;

  const sat =
    d === 0 || light === 0 || light === 1 ? 0 : (max - light) / Math.min(light, 1 - light);

  return [hueOf(rgb, max, d), sat * 100, light * 100];
};

const hwbToSrgb = ([h, w, b]: V3): V3 => {
  const white = w / 100;
  const black = b / 100;

  if (white + black >= 1) {
    const grey = white / (white + black);

    return [grey, grey, grey];
  }

  return each(hslToSrgb([h, 100, 50]), (c) => c * (1 - white - black) + white);
};

const srgbToHwb = (rgb: V3): V3 => {
  const [hue] = srgbToHsl(rgb);

  return [hue, Math.min(...rgb) * 100, (1 - Math.max(...rgb)) * 100];
};

/** A color space by name, as `color-mix()` and a relative color read it: to and from XYZ D65. */
interface Space {
  readonly toXyz: (v: V3) => V3;
  readonly fromXyz: (v: V3) => V3;
  /** The index of the hue among the channels, or -1. */
  readonly hue: number;
  /** Whether the hue of these channels has no meaning: a grey. */
  readonly powerless: (v: V3) => boolean;
}

const viaSrgb = (to: (v: V3) => V3, from: (v: V3) => V3): Pick<Space, "toXyz" | "fromXyz"> => ({
  toXyz: (v) => apply(srgbToXyz, each(to(v), srgbLinear)),
  fromXyz: (v) => from(each(apply(xyzToSrgb, v), srgbGamma)),
});

// A hue whose chroma is this small is no hue: the engines read it as missing in a mix.
const achromatic = 1e-6;

const never = (): boolean => false;

const spaces = new Map<string, Space>([
  ...[...rgbSpaces].map(([name, space]): readonly [string, Space] => [
    name,
    {
      toXyz: (v) => space.toXyz(each(v, space.toLinear)),
      fromXyz: (v) => each(space.fromXyz(v), space.fromLinear),
      hue: -1,
      powerless: never,
    },
  ]),
  ["hsl", { ...viaSrgb(hslToSrgb, srgbToHsl), hue: 0, powerless: (v) => v[1] <= achromatic }],
  [
    "hwb",
    {
      ...viaSrgb(hwbToSrgb, srgbToHwb),
      hue: 0,
      powerless: (v) => v[1] + v[2] >= 100 - grey * 100,
    },
  ],
  ["lab", { toXyz: labToXyz, fromXyz: xyzToLab, hue: -1, powerless: never }],
  [
    "lch",
    {
      toXyz: (v) => labToXyz(fromPolar(v)),
      fromXyz: (v) => toPolar(xyzToLab(v)),
      hue: 2,
      powerless: (v) => v[1] <= achromatic * 100,
    },
  ],
  ["oklab", { toXyz: oklabToXyz, fromXyz: xyzToOklab, hue: -1, powerless: never }],
  [
    "oklch",
    {
      toXyz: (v) => oklabToXyz(fromPolar(v)),
      fromXyz: (v) => toPolar(xyzToOklab(v)),
      hue: 2,
      powerless: (v) => v[1] <= achromatic,
    },
  ],
]);

const spaceOf = (name: string): Space => spaces.get(name) ?? unknown(`the color space ${name}`);

const toSrgb = (space: Space, v: V3): V3 => each(apply(xyzToSrgb, space.toXyz(v)), srgbGamma);

const fromSrgb = (space: Space, rgb: V3): V3 =>
  space.fromXyz(apply(srgbToXyz, each(rgb, srgbLinear)));

// --- Text --------------------------------------------------------------------------------------

type Token =
  | { readonly t: "fn"; readonly v: string }
  | { readonly t: "id"; readonly v: string }
  | { readonly t: "num"; readonly v: number; readonly unit: string }
  | { readonly t: "hash"; readonly v: string }
  | { readonly t: "op"; readonly v: string };

// The token at the start of a text, and how long it is.
const tokenAt = (rest: string): readonly [Token, number] => {
  const hash = /^#[0-9a-fA-F]+/.exec(rest);
  const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(%|[a-zA-Z]+)?/.exec(rest);
  const ident = /^-?-?[a-zA-Z_][\w.-]*\(?/.exec(rest);

  if (hash !== null) return [{ t: "hash", v: hash[0].slice(1) }, hash[0].length];

  // A minus before a letter is a word's: `-webkit-…`.
  if (number !== null && !/^-[a-zA-Z_-]/.test(rest)) {
    const unit = number[1] ?? "";

    return [
      { t: "num", v: Number(number[0].slice(0, number[0].length - unit.length)), unit },
      number[0].length,
    ];
  }

  if (ident !== null) {
    return ident[0].endsWith("(")
      ? [{ t: "fn", v: ident[0].slice(0, -1).toLowerCase() }, ident[0].length]
      : [{ t: "id", v: ident[0] }, ident[0].length];
  }

  // A bracket of a calculation is a function with no name.
  return rest.startsWith("(") ? [{ t: "fn", v: "" }, 1] : [{ t: "op", v: rest.slice(0, 1) }, 1];
};

const tokenize = (text: string): ReadonlyArray<Token> => {
  const out: Array<Token> = [];
  let at = 0;

  while (at < text.length) {
    if (/\s/.test(text.charAt(at))) {
      at += 1;
    } else {
      const [token, length] = tokenAt(text.slice(at));

      out.push(token);
      at += length;
    }
  }

  return out;
};

/** A value as a tree: a word, a hex color, a number, a function of arguments, an operator. */
export type Node =
  | { readonly k: "id"; readonly v: string }
  | { readonly k: "hash"; readonly v: string }
  | { readonly k: "num"; readonly v: number; readonly unit: string }
  | { readonly k: "fn"; readonly name: string; readonly args: ReadonlyArray<ReadonlyArray<Node>> }
  | { readonly k: "op"; readonly v: string };

const nodeOf = (token: Token, tokens: ReadonlyArray<Token>, at: { i: number }): Node => {
  switch (token.t) {
    case "fn":
      return { k: "fn", name: token.v, args: listOf(tokens, at) };
    case "num":
      return { k: "num", v: token.v, unit: token.unit };
    case "op":
      return { k: "op", v: token.v };
    case "hash":
      return { k: "hash", v: token.v };
    case "id":
      return { k: "id", v: token.v };
  }
};

// The arguments of a function, by its commas, up to the bracket that closes it.
function listOf(tokens: ReadonlyArray<Token>, at: { i: number }): Array<Array<Node>> {
  const groups: Array<Array<Node>> = [[]];

  for (let token = tokens[at.i]; token !== undefined; token = tokens[at.i]) {
    at.i += 1;

    if (token.t === "op" && token.v === ")") return groups;

    if (token.t === "op" && token.v === ",") groups.push([]);
    else groups.at(-1)?.push(nodeOf(token, tokens, at));
  }

  return groups;
}

/** One value of CSS text. */
export const parse = (text: string): Node => {
  const [group, ...more] = listOf(tokenize(text), { i: 0 });
  const [one, ...others] = group ?? [];

  if (one === undefined || others.length > 0 || more.length > 0) {
    return unknown(`"${text}" is not one value`);
  }

  return one;
};

// --- Values ------------------------------------------------------------------------------------

// The 148 colors CSS names, as the engines compute them. test/browser/contrast.test.ts holds
// each to every engine.
const namedText =
  "aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32";

const named = new Map(
  namedText.split(" ").map((pair): readonly [string, string] => {
    const [name = "", hex = ""] = pair.split(":");

    return [name, hex];
  }),
);

/** Whether a word is one of CSS's 148 named colors. */
export const isNamedColor = (word: string): boolean => named.has(word.toLowerCase());

/** The system colors: the user's own under forced colors, unknown at build anywhere else. */
const systemNames = new Set([
  "canvas",
  "canvastext",
  "highlight",
  "highlighttext",
  "buttonborder",
  "buttonface",
  "buttontext",
  "field",
  "fieldtext",
  "graytext",
  "linktext",
  "mark",
  "marktext",
  "accentcolor",
  "accentcolortext",
  "selecteditem",
  "selecteditemtext",
  "visitedtext",
  "activetext",
]);

const hexOf = (digits: string): Rgba => {
  const full = digits.length <= 4 ? digits.replaceAll(/./g, "$&$&") : digits;
  const at = (index: number): number => Number.parseInt(full.slice(index, index + 2), 16) / 255;

  return [at(0), at(2), at(4), full.length === 8 ? at(6) : 1];
};

// What a channel keyword of a relative color is: its value in the origin, by name.
type Scope = ReadonlyMap<string, number>;

const none: Scope = new Map();

const turns = new Map([
  ["deg", 1],
  ["grad", 0.9],
  ["rad", 180 / Math.PI],
  ["turn", 360],
]);

// A number written out: a percentage of `percent`, a number, or an angle in degrees.
const literal = (node: Extract<Node, { k: "num" }>, percent: number): number => {
  if (node.unit === "%") return (node.v / 100) * percent;

  return node.unit === "" ? node.v : node.v * (turns.get(node.unit) ?? unknown(node.unit));
};

// A number of a channel: `percent` is what 100% is.
function number(node: Node | undefined, env: Env, scope: Scope, percent: number): number {
  if (node === undefined) return unknown("a channel is missing");

  if (node.k === "num") return literal(node, percent);

  if (node.k === "id") {
    return node.v === "none" ? 0 : (scope.get(node.v) ?? unknown(`the channel ${node.v}`));
  }

  if (node.k === "fn" && (node.name === "calc" || node.name === "")) {
    return calc(node.args[0] ?? [], env, scope, percent);
  }

  if (node.k === "fn" && node.name === "var") {
    return number(parse(tokenText(node, env)), env, scope, percent);
  }

  return unknown(`the number ${JSON.stringify(node)}`);
}

// A product so far with one more factor: none so far is `NaN`.
const times = (product: number, value: number, divide: boolean): number => {
  if (Number.isNaN(product)) return value;

  return divide ? product / value : product * value;
};

// A calculation of numbers: products first, then sums, left to right.
function calc(nodes: ReadonlyArray<Node>, env: Env, scope: Scope, percent: number): number {
  const sums: Array<number> = [];
  let product = Number.NaN;
  let divide = false;
  let sign = 1;

  for (const node of nodes) {
    if (node.k === "op" && (node.v === "+" || node.v === "-")) {
      sums.push(sign * product);
      sign = node.v === "-" ? -1 : 1;
      product = Number.NaN;
    } else if (node.k === "op") {
      divide = node.v === "/";
    } else {
      product = times(product, number(node, env, scope, percent), divide);
    }
  }

  return [...sums, sign * product].reduce((a, b) => a + b, 0);
}

function tokenText(node: Extract<Node, { k: "fn" }>, env: Env): string {
  const [[name, ...fallback] = []] = node.args;

  if (name?.k !== "id") return unknown("var() with no name");

  if (fallback.length > 0) {
    return unknown(`the fallback of ${name.v}, which the build does not read`);
  }

  return env.token(name.v.replace(/^--/, "")) ?? unknown(`the token ${name.v}, not known here`);
}

// The channels of a color function, and its alpha after `/`.
const split = (nodes: ReadonlyArray<Node>) => {
  const slash = nodes.findIndex((node) => node.k === "op" && node.v === "/");

  return slash === -1
    ? { channels: nodes, alpha: undefined }
    : { channels: nodes.slice(0, slash), alpha: nodes[slash + 1] };
};

/** How a color function reads its channels: its space, their names, and what 100% of each is. */
interface Channelled {
  readonly space: string;
  readonly names: readonly [string, string, string];
  readonly percent: V3;
  readonly hue: number;
  readonly scale: number;
}

const byte: Channelled = {
  space: "srgb",
  names: ["r", "g", "b"],
  percent: [255, 255, 255],
  hue: -1,
  scale: 255,
};

const hsl: Channelled = {
  space: "hsl",
  names: ["h", "s", "l"],
  percent: [1, 100, 100],
  hue: 0,
  scale: 1,
};

const functions = new Map<string, Channelled>([
  ["rgb", byte],
  ["rgba", byte],
  ["hsl", hsl],
  ["hsla", hsl],
  ["hwb", { space: "hwb", names: ["h", "w", "b"], percent: [1, 100, 100], hue: 0, scale: 1 }],
  ["lab", { space: "lab", names: ["l", "a", "b"], percent: [100, 125, 125], hue: -1, scale: 1 }],
  ["lch", { space: "lch", names: ["l", "c", "h"], percent: [100, 150, 1], hue: 2, scale: 1 }],
  ["oklab", { space: "oklab", names: ["l", "a", "b"], percent: [1, 0.4, 0.4], hue: -1, scale: 1 }],
  ["oklch", { space: "oklch", names: ["l", "c", "h"], percent: [1, 0.4, 1], hue: 2, scale: 1 }],
]);

const nothing: Node = { k: "op", v: "" };

// The channels of an origin color by their names in a space, and its alpha.
const scopeOf = (
  origin: Node | undefined,
  env: Env,
  space: Space,
  names: ReadonlyArray<string>,
  scale: number,
): Scope => {
  const color = evaluate(origin ?? nothing, env);
  const values = fromSrgb(space, [color[0], color[1], color[2]]);

  return new Map([
    ...names.map((name, index): readonly [string, number] => [name, (values[index] ?? 0) * scale]),
    ["alpha", color[3]],
  ]);
};

const unit = (a: number): number => Math.min(1, Math.max(0, a));

// CSS Color 4 clamps Lab and OKLab lightness before conversion, including
// relative values and the inputs to interpolation in the same color space.
const channel = (own: Channelled, index: 0 | 1 | 2, value: number) => {
  const max = own.percent[index];

  return index === 0 && own.names[0] === "l"
    ? Math.max(0, Math.min(max, value))
    : value / own.scale;
};

// A color function's channels in its own space, then the color in sRGB. The legacy form with
// commas has each channel an argument.
const channelled = (own: Channelled, args: ReadonlyArray<ReadonlyArray<Node>>, env: Env): Rgba => {
  const space = spaceOf(own.space);

  const { channels, alpha } =
    args.length > 1
      ? { channels: args.flatMap((arg) => arg.slice(0, 1)), alpha: args[3]?.[0] }
      : split(args[0] ?? []);

  const relative = channels[0]?.k === "id" && channels[0].v === "from";
  const read = relative ? channels.slice(2) : channels;
  const scope = relative ? scopeOf(channels[1], env, space, own.names, own.scale) : none;

  const at = (index: 0 | 1 | 2): number => {
    const node = read[index];

    return channel(own, index, number(node, env, scope, own.percent[index]));
  };

  const v: V3 = [at(0), at(1), at(2)];
  const a = alpha === undefined ? (scope.get("alpha") ?? 1) : number(alpha, env, scope, 1);

  // A chroma below 0 is 0.
  return [...toSrgb(space, own.hue === 2 ? [v[0], Math.max(0, v[1]), v[2]] : v), unit(a)];
};

// `color(space c1 c2 c3 / alpha)`, and its relative form.
const inSpace = (nodes: ReadonlyArray<Node>, env: Env): Rgba => {
  const { channels, alpha } = split(nodes);
  const relative = channels[0]?.k === "id" && channels[0].v === "from";
  const [name] = relative ? channels.slice(2) : channels;
  const read = relative ? channels.slice(3) : channels.slice(1);

  if (name?.k !== "id") return unknown("color() with no space");

  const space = spaceOf(name.v);
  const names = name.v.startsWith("xyz") ? ["x", "y", "z"] : ["r", "g", "b"];
  const scope = relative ? scopeOf(channels[1], env, space, names, 1) : none;

  const v: V3 = [
    number(read[0], env, scope, 1),
    number(read[1], env, scope, 1),
    number(read[2], env, scope, 1),
  ];

  const a = alpha === undefined ? (scope.get("alpha") ?? 1) : number(alpha, env, scope, 1);

  return [...toSrgb(space, v), unit(a)];
};

interface Written {
  readonly v: V3;
  readonly missing: ReadonlySet<number>;
}

// A color of a mix written in the mix's own space: its channels as written, and those written
// `none`. Read through sRGB, a grey's hue would be the noise of the round trip, where the
// engines keep the hue written beside a chroma of `none`. A hue written so is kept though it is
// powerless: `hwb(200 70% 50%)` mixes in hwb with its hue 200 and its whiteness and blackness as
// written, in Chromium, Firefox and WebKit. A hue is missing in a mix only where it is written
// `none` or the color is converted into the space (CSS Color 4, "powerless components"). The
// engines keep a color written so where it comes through `var()`, `light-dark()`, a relative
// color of the space whose origin is written in it, and a mix in the same space.
const writtenIn = (nodes: ReadonlyArray<Node>, space: string, env: Env): Written | undefined => {
  const color = nodes.find((node) => node.k !== "num");

  if (color?.k !== "fn") return undefined;

  if (color.name === "var") return writtenIn([parse(tokenText(color, env))], space, env);

  if (color.name === "light-dark") {
    return writtenIn((env.scheme === "light" ? color.args[0] : color.args[1]) ?? [], space, env);
  }

  if (color.name === "color-mix") {
    const mix = mixOf(color.args, env);

    if (mix.name !== space) return undefined;

    // Firefox takes a mix in hsl or hwb to sRGB, as such a color is serialized, and reads its
    // hue as a grey's: `color-mix(in hsl,color-mix(in hsl,hsl(200 0% 50%),hsl(200 0% 80%)),
    // #0068d6)` is #4d87c4 there and #4d91c4 in Chromium and WebKit.
    if (space === "hsl" || space === "hwb") {
      return unknown(`a mix in ${space} of a mix in it, which the engines paint apart`);
    }

    return { v: mix.v, missing: new Set() };
  }

  const own = functions.get(color.name);

  if (own === undefined || own.space !== space || color.args.length > 1) return undefined;

  return channelsIn(color.args[0] ?? [], own, space, env);
};

// The channels of a color function of the space as they are written, and of a relative one of
// it whose origin is written in the space.
const channelsIn = (
  nodes: ReadonlyArray<Node>,
  own: Channelled,
  space: string,
  env: Env,
): Written | undefined => {
  const { channels } = split(nodes);
  const relative = channels[0]?.k === "id" && channels[0].v === "from";
  const read = relative ? channels.slice(2) : channels;

  // A relative color reads its origin's channels as the origin is written in the space, and
  // one whose origin is converted into it is read through sRGB.
  const origin = relative ? writtenIn(channels.slice(1, 2), space, env) : undefined;

  if (relative && origin === undefined) return undefined;

  const scope: Scope =
    origin === undefined
      ? none
      : new Map([
          ...own.names.map((name, index): readonly [string, number] => [
            name,
            (origin.v[index] ?? 0) * own.scale,
          ]),
          ["alpha", evaluate(channels[1] ?? nothing, env)[3]],
        ]);

  const missing = new Set(
    read
      .slice(0, 3)
      .flatMap((node, index) => (node.k === "id" && node.v === "none" ? [index] : [])),
  );

  const at = (index: 0 | 1 | 2): number =>
    channel(own, index, number(read[index], env, scope, own.percent[index]));

  return { v: [at(0), at(1), at(2)], missing };
};

// One color of a mix and its share, or `undefined` where none is written.
const partOf = (nodes: ReadonlyArray<Node>, env: Env) => {
  const color = nodes.find((node) => node.k !== "num") ?? unknown("color-mix() with no color");
  const share = nodes.find((node) => node.k === "num");

  return { color: evaluate(color, env), share: share?.k === "num" ? share.v : undefined };
};

// The two hues of a mix as its method takes them: `[x, y]`, one of them turned by 360.
const huesOf = (x: number, y: number, way: string): readonly [number, number] => {
  const d = y - x;

  switch (way) {
    case "longer":
      if (d > 0 && d < 180) return [x + 360, y];

      return d > -180 && d <= 0 ? [x, y + 360] : [x, y];
    case "increasing":
      return d < 0 ? [x, y + 360] : [x, y];
    case "decreasing":
      return d > 0 ? [x + 360, y] : [x, y];
    default:
      if (d > 180) return [x + 360, y];

      return d < -180 ? [x, y + 360] : [x, y];
  }
};

// Two colors' channels in a space with a hue, the hue of a grey converted into the space, or a
// hue written `none`, taken from the other. A color written in the space keeps its hue.
const withHues = (
  space: Space,
  x: V3,
  y: V3,
  way: string,
  missing: readonly [ReadonlySet<number>, ReadonlySet<number>],
  written: readonly [boolean, boolean],
): readonly [V3, V3] => {
  const h = space.hue;

  const [xGrey, yGrey] = [
    (!written[0] && space.powerless(x)) || missing[0].has(h),
    (!written[1] && space.powerless(y)) || missing[1].has(h),
  ];

  const xHue = xGrey && !yGrey ? (y[h] ?? 0) : (x[h] ?? 0);
  const yHue = yGrey && !xGrey ? (x[h] ?? 0) : (y[h] ?? 0);
  const [a, b] = huesOf(xHue, yHue, way);
  const put = (v: V3, hue: number): V3 => [h === 0 ? hue : v[0], v[1], h === 2 ? hue : v[2]];

  return [put(x, a), put(y, b)];
};

/** A mix in its own space: the space and its name, the channels there and the alpha. */
interface Mixed {
  readonly space: Space;
  readonly name: string;
  readonly v: V3;
  readonly alpha: number;
}

// `color-mix(in space [hue], a p, b q)`: premultiplied, the hue interpolated as its method says.
function mixOf(args: ReadonlyArray<ReadonlyArray<Node>>, env: Env): Mixed {
  const [head = [], first = [], second = []] = args;
  const words = head.flatMap((node) => (node.k === "id" ? [node.v] : []));
  const space = spaceOf(words[1] ?? "oklab");
  const x = partOf(first, env);
  const y = partOf(second, env);
  const p = x.share ?? (y.share === undefined ? 50 : 100 - y.share);
  const sum = p + (y.share ?? 100 - p);

  if (sum === 0) return unknown("color-mix() of shares that sum to 0");

  const [w1, w2] = [p / sum, 1 - p / sum];
  const alpha = x.color[3] * w1 + y.color[3] * w2;
  const own = (c: Rgba): V3 => fromSrgb(space, [c[0], c[1], c[2]]);

  const [wx, wy] = [
    writtenIn(first, words[1] ?? "oklab", env),
    writtenIn(second, words[1] ?? "oklab", env),
  ];

  const missing = [wx?.missing ?? new Set<number>(), wy?.missing ?? new Set<number>()] as const;

  // A channel written `none` in the mix's own space takes the other color's (CSS Color 4,
  // "missing components").
  const [ox, oy] = [wx?.v ?? own(x.color), wy?.v ?? own(y.color)];

  const fill = (v: V3, from: V3, gone: ReadonlySet<number>): V3 => [
    gone.has(0) ? from[0] : v[0],
    gone.has(1) ? from[1] : v[1],
    gone.has(2) ? from[2] : v[2],
  ];

  const [fx, fy] = [fill(ox, oy, missing[0]), fill(oy, ox, missing[1])];

  const [cx, cy] =
    space.hue >= 0
      ? withHues(space, fx, fy, words[2] ?? "shorter", missing, [
          wx !== undefined,
          wy !== undefined,
        ])
      : [fx, fy];

  const channel = (index: 0 | 1 | 2): number => {
    if (index === space.hue) return cx[index] * w1 + cy[index] * w2;

    return alpha === 0 ? 0 : (cx[index] * x.color[3] * w1 + cy[index] * y.color[3] * w2) / alpha;
  };

  return {
    space,
    name: words[1] ?? "oklab",
    v: [channel(0), channel(1), channel(2)],
    alpha: alpha * Math.min(1, sum / 100),
  };
}

const mixed = (args: ReadonlyArray<ReadonlyArray<Node>>, env: Env): Rgba => {
  const mix = mixOf(args, env);

  return [...toSrgb(mix.space, mix.v), mix.alpha];
};

/** WCAG 2.2's relative luminance of an opaque sRGB color. */
export const luminance = (c: Rgba): number =>
  0.2126 * srgbLinear(c[0]) + 0.7152 * srgbLinear(c[1]) + 0.0722 * srgbLinear(c[2]);

/** WCAG 2.2's contrast ratio of two opaque colors, unrounded: 4.499 is below 4.5. */
export const ratio = (a: Rgba, b: Rgba): number => {
  const [x, y] = [luminance(a), luminance(b)];

  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const white: Rgba = [1, 1, 1, 1];

const black: Rgba = [0, 0, 0, 1];

// A word: `transparent`, `currentColor`, a name of CSS. A system color is the user's.
const wordOf = (word: string, env: Env): Rgba => {
  const lower = word.toLowerCase();
  const hex = named.get(lower);

  if (lower === "transparent") return [0, 0, 0, 0];

  if (lower === "currentcolor") {
    return env.current ?? unknown("currentColor, where no color is set");
  }

  if (hex !== undefined) return hexOf(hex);

  return unknown(
    systemNames.has(lower) ? `the system color ${word}, which is the user's` : `the word ${word}`,
  );
};

// `alpha(from c / a)`: the color with another alpha.
const alphaOf = (nodes: ReadonlyArray<Node>, env: Env): Rgba => {
  const { channels, alpha } = split(nodes);
  const origin = evaluate(channels[1] ?? nothing, env);

  const a =
    alpha === undefined ? origin[3] : number(alpha, env, new Map([["alpha", origin[3]]]), 1);

  return [origin[0], origin[1], origin[2], unit(a)];
};

// Every engine picks white or black, whichever has the greater WCAG ratio, and white where both
// are one.
const contrastOf = (node: Node, env: Env): Rgba => {
  const of = clip(evaluate(node, env));

  return ratio(white, of) >= ratio(black, of) ? white : black;
};

const called = (node: Extract<Node, { k: "fn" }>, env: Env): Rgba => {
  const { args } = node;

  switch (node.name) {
    case "var":
      return evaluate(parse(tokenText(node, env)), env);
    case "light-dark":
      return evaluate((env.scheme === "light" ? args[0] : args[1])?.[0] ?? nothing, env);
    case "color-mix":
      return mixed(args, env);
    case "color":
      return inSpace(args[0] ?? [], env);
    case "alpha":
      return alphaOf(args[0] ?? [], env);
    case "contrast-color":
      return contrastOf(args[0]?.[0] ?? nothing, env);
    default:
      return channelled(
        functions.get(node.name) ?? unknown(`the function ${node.name}()`),
        args,
        env,
      );
  }
};

/** A color, unclipped, from its node. */
export function evaluate(node: Node, env: Env): Rgba {
  switch (node.k) {
    case "hash":
      return hexOf(node.v);
    case "id":
      return wordOf(node.v, env);
    case "fn":
      return called(node, env);
    case "num":
    case "op":
      return unknown(`no color: ${JSON.stringify(node)}`);
  }
}

/** A color clipped to the sRGB gamut, a channel at a time, as the engines paint it. */
export const clip = (c: Rgba): Rgba => [unit(c[0]), unit(c[1]), unit(c[2]), unit(c[3])];

/** A color from CSS text, clipped. */
export const colorOf = (text: string, env: Env): Rgba => clip(evaluate(parse(text), env));

// --- What is painted ---------------------------------------------------------------------------

/**
 * A painted color as an interval: each channel and the alpha between a least and a most, as the
 * engines may round them to 8 bits.
 */
export interface Painted {
  readonly low: Rgba;
  readonly high: Rgba;
}

const down = (c: number): number => Math.floor(c * 255 + 1e-9) / 255;

const up = (c: number): number => Math.ceil(c * 255 - 1e-9) / 255;

/** A color as the engines may paint it: each channel and its alpha in 8 bits, down or up. */
export const painted = (c: Rgba): Painted => {
  const clipped = clip(c);

  return {
    low: [down(clipped[0]), down(clipped[1]), down(clipped[2]), down(clipped[3])],
    high: [up(clipped[0]), up(clipped[1]), up(clipped[2]), up(clipped[3])],
  };
};

/**
 * A color over an opaque backdrop, source-over in sRGB: each channel is the least and the most
 * of its corners, since it is linear in the color, the backdrop and the alpha alone. An engine
 * may keep the color premultiplied by its alpha in 8 bits (Firefox does), so that product is
 * taken down and up too. The result is rounded to 8 bits down and up.
 */
export const over = (top: Painted, under: Painted): Painted => {
  if (top.low[3] === 1) return top;

  if (top.high[3] === 0 && under.low[3] === 1) return under;

  // For a fixed alpha both rounded bounds increase with the foreground and backdrop
  // channels. Only the two alpha endpoints need comparing for each bound.
  const channel = (index: 0 | 1 | 2): readonly [number, number] => {
    const low = (a: number) => down(top.low[index] * a) + under.low[index] * (1 - a);
    const high = (a: number) => up(top.high[index] * a) + under.high[index] * (1 - a);

    return [
      down(Math.min(low(top.low[3]), low(top.high[3]))),
      up(Math.max(high(top.low[3]), high(top.high[3]))),
    ];
  };

  const [r, g, b] = [channel(0), channel(1), channel(2)];

  return { low: [r[0], g[0], b[0], 1], high: [r[1], g[1], b[1], 1] };
};

/**
 * The least WCAG ratio two painted colors can show: their luminances are intervals, and the
 * ratio is least where they come nearest.
 */
export const worst = (a: Painted, b: Painted): number => {
  const [aLow, aHigh] = [luminance(a.low), luminance(a.high)];
  const [bLow, bHigh] = [luminance(b.low), luminance(b.high)];

  if (aLow <= bHigh && bLow <= aHigh) return 1;

  return aLow > bHigh ? (aLow + 0.05) / (bHigh + 0.05) : (bLow + 0.05) / (aHigh + 0.05);
};

/** A color as hex, for a sentence: `#387fde`. */
export const hex = (c: Rgba): string =>
  `#${[c[0], c[1], c[2]]
    .map((v) =>
      Math.round(unit(v) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
