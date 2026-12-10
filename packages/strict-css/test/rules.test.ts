// The rules a value names: `@font-face`, `@counter-style`, `@position-try`, `@page` and a view
// transition's. Each is in the stylesheet where a class reads its value and nowhere else, under
// a name of its content, and under a short one in an app's build. test/browser/rules.test.ts
// reads what each does in the three engines; test/messages/errs.ts holds the refusals in the
// types to their sentences.
import { beforeEach, describe, expect, it } from "vitest";

import answers from "../scripts/engines.json" with { type: "json" };
import * as Cond from "../src/Cond.ts";
import * as CounterStyle from "../src/CounterStyle.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import * as FontFace from "../src/FontFace.ts";
import * as FontFeatures from "../src/FontFeatures.ts";
import * as FontPalette from "../src/FontPalette.ts";
import { holdTo } from "../src/internal/baseline.ts";
import { hashed, render } from "../src/internal/emit.ts";
import { readBy } from "../src/internal/forms.ts";
import { runningBy } from "../src/internal/makers.ts";
import { store, withdraw } from "../src/internal/registry.ts";
import * as Short from "../src/internal/short.ts";
import * as Look from "../src/Look.ts";
import * as Page from "../src/Page.ts";
import * as PositionTry from "../src/PositionTry.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { fresh } from "./fresh.ts";
import { said, thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

// The stylesheet's rules after the classes' layer, one a line.
const rulesOf = (css: string): ReadonlyArray<string> => {
  const rules: Array<string> = [];
  let depth = 0;
  let start = 0;

  // Each rule at the top of the stylesheet, by its braces, less the layer of the classes: a
  // margin box is a rule inside its page's, and a part under reduced motion one inside a query.
  for (let at = 0; at < css.length; at += 1) {
    if (css[at] === "{") depth += 1;

    if (css[at] === "}" && --depth === 0) {
      rules.push(css.slice(start, at + 1));
      start = at + 1;
    }
  }

  return rules.filter((rule) => !rule.startsWith("@layer"));
};

// A hashed name of a rule, by its letter: read out of the class's own declaration.
const nameIn = (css: string, property: string): string =>
  new RegExp(`${property}:([\\w-]+)`).exec(css)?.[1] ?? "";

beforeEach(fresh);

describe("FontFace", () => {
  const face = (weight: number) =>
    FontFace.make({
      sources: [FontFace.source(Css.url(`/inter-${weight}.woff2`), { format: "woff2" })],
      weight: Css.number(weight, { min: 1, max: 1000 }),
    });

  it("writes a rule a face under one family name, which the look's font-family reads", () => {
    const inter = FontFace.family(
      FontFace.make({
        sources: [
          FontFace.local("Inter"),
          FontFace.source(Css.url("/inter.woff2"), { format: "woff2" }),
        ],
        weight: [100, 900],
        stretch: ["75%", "125%"],
        display: "swap",
        unicodeRange: ["U+0000-00FF", "U+0131", "U+4??"],
      }),
      FontFace.make({
        sources: [FontFace.source(Css.url("/inter-italic.woff2"))],
        weight: 400,
        style: ["-12deg", "0deg"],
        sizeAdjust: "90%",
        ascentOverride: "95%",
      }),
    );

    const css = Sheet.css(Look.make({ fontFamily: Css.fontStack(inter, "system-ui") }));
    const name = nameIn(css, "font-family");

    expect(name).toMatch(/^f[\da-z]{6}$/);
    expect(css).toContain(`font-family:${name},system-ui}`);
    expect(rulesOf(css)).toEqual([
      `@font-face{font-family:${name};src:local("Inter"),url("/inter.woff2") format("woff2");font-weight:100 900;font-stretch:75% 125%;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+4??}`,
      `@font-face{font-family:${name};src:url("/inter-italic.woff2");font-weight:400;font-style:oblique -12deg 0deg;size-adjust:90%;ascent-override:95%}`,
    ]);
  });

  it("writes no rule for a family no look reads, and one rule set for a family two looks read", () => {
    const read = FontFace.family(face(400));

    FontFace.family(face(700));
    Look.make({ fontFamily: read });
    Look.make({ "::before": { fontFamily: Css.fontStack(read, "serif") } });

    const css = Sheet.css();

    expect(css.match(/@font-face/g)).toHaveLength(1);
    expect(css).toContain("/inter-400.woff2");
    expect(css).not.toContain("/inter-700.woff2");
  });

  it("names a family by its faces: the same faces are one family, and others another", () => {
    const draw = (family: FontFace.Family) =>
      nameIn(Sheet.css(Look.make({ fontFamily: family })), "font-family");

    expect(draw(FontFace.family(face(400)))).toBe(draw(FontFace.family(face(400))));
    expect(draw(FontFace.family(face(400)))).not.toBe(draw(FontFace.family(face(500))));
  });

  it("takes every form of a descriptor an engine keeps: keywords, ranges in either order, one-sided slants", () => {
    const face = (options: Omit<FontFace.Options, "sources">): string => {
      const make = untyped(FontFace.make);

      return rulesOf(
        Sheet.css(
          Look.make({
            fontFamily: FontFace.family(make({ sources: [FontFace.local("Inter")], ...options })),
          }),
        ),
      ).join("");
    };

    expect(face({ weight: "bold" })).toContain(";font-weight:bold}");
    expect(face({ weight: [900, 100] })).toContain(";font-weight:900 100}");
    expect(face({ weight: 400.5 })).toContain(";font-weight:400.5}");
    expect(face({ style: "oblique" })).toContain(";font-style:oblique}");
    expect(face({ style: Css.oblique("10deg") })).toContain(";font-style:oblique 10deg}");
    expect(face({ style: ["10deg", "-10deg"] })).toContain(";font-style:oblique 10deg -10deg}");
    expect(face({ stretch: "condensed" })).toContain(";font-stretch:condensed}");
    expect(face({ stretch: ["125%", "75%"] })).toContain(";font-stretch:125% 75%}");
    expect(face({ ascentOverride: "normal", lineGapOverride: "0%" })).toContain(
      ";ascent-override:normal;line-gap-override:0%}",
    );
    expect(face({ unicodeRange: ["u+26", "U+10????", "U+0-10FFFF"] })).toContain(
      ";unicode-range:u+26,U+10????,U+0-10FFFF}",
    );
    expect(
      face({ featureSettings: Css.list(Css.feature("liga", 0), Css.feature("ss01")) }),
    ).toContain(';font-feature-settings:"liga" 0,"ss01"}');
    expect(face({ variationSettings: Css.axis("wght", 625) })).toContain(
      ';font-variation-settings:"wght" 625}',
    );
    expect(face({ languageOverride: Css.str("TRK") })).toContain(';font-language-override:"TRK"}');
    expect(
      rulesOf(
        Sheet.css(
          Look.make({
            fontFamily: FontFace.family(
              FontFace.make({
                sources: [
                  FontFace.source(Css.url("/a.woff2"), {
                    format: "woff2",
                    tech: ["variations", "color-COLRv1"],
                  }),
                ],
              }),
            ),
          }),
        ),
      ).join(""),
    ).toContain('src:url("/a.woff2") format("woff2") tech(variations,color-COLRv1)');
  });

  it("holds a form fewer engines keep to the build's engines", () => {
    const make = untyped(FontFace.make);
    const sources = [FontFace.local("Inter")];

    holdTo(2);

    try {
      expect(said(() => make({ sources, weight: "auto" }))).toBe(
        "FontFace.make: weight: font-weight: auto is not taken. Chromium alone reads it, and this build takes what 2 of the 3 engines read: the option engines.",
      );
      expect(said(() => make({ sources, weight: ["bold", 900] }))).toMatch(
        /Firefox alone reads it/,
      );
      expect(said(() => make({ sources, variationSettings: Css.axis("wght", 1) }))).toBe("nothing");
      expect(said(() => make({ sources, languageOverride: "normal" }))).toMatch(
        /Firefox alone reads it/,
      );
      expect(said(() => untyped(Page.make)({ blank: { margins: { top: "1mm" } } }))).toMatch(
        /^Page\.make: blank: selector: :blank is not taken\. Firefox alone reads it/,
      );
      expect(
        said(() => untyped(Page.make)({ boxes: { "top-center": { color: "#000000" } } })),
      ).toMatch(/Chromium alone reads it/);
      expect(said(() => untyped(Page.make)({ size: ["10vw", "20vh"] }))).toBe("nothing");
      expect(
        said(() =>
          untyped(CounterStyle.make)({ system: "cyclic", symbols: ["a"], speakAs: "spell-out" }),
        ),
      ).toMatch(/Chromium alone reads it/);
    } finally {
      holdTo(0);
    }

    holdTo(3);

    try {
      expect(said(() => untyped(Page.make)({ size: ["10vw", "20vh"] }))).toMatch(
        /Chromium and WebKit alone read it, and this build takes what 3 of the 3 engines read/,
      );
      expect(
        said(() =>
          untyped(ViewTransition.make)("rulesHeld", {
            navigation: "auto",
            group: { animationName: { [Cond.reducedMotion]: "none" } },
          }),
        ),
      ).toMatch(/Chromium and WebKit alone read it/);
    } finally {
      holdTo(0);
    }
  });

  // Each margin box, each keyword of `speak-as` and each margin safety is a form the step asked
  // of its own (scripts/engines.json, `descriptors`), and the refusal names the one written.
  it("holds each margin box and each keyword to the form of its own", () => {
    holdTo(2);

    try {
      expect(
        said(() => untyped(Page.make)({ boxes: { "bottom-right": { color: "#000000" } } })),
      ).toBe(
        "Page.make: boxes: box: bottom-right is not taken. Chromium alone reads it, and this build takes what 2 of the 3 engines read: the option engines.",
      );
      expect(said(() => untyped(Page.make)({ marginSafety: "add" }))).toMatch(
        /^Page\.make: marginSafety: page-margin-safety: add is not taken\. Chromium alone/,
      );
      expect(
        said(() =>
          untyped(CounterStyle.make)({ system: "cyclic", symbols: ["a"], speakAs: "numbers" }),
        ),
      ).toBe("nothing");
    } finally {
      holdTo(0);
    }

    holdTo(3);

    try {
      expect(
        said(() =>
          untyped(CounterStyle.make)({ system: "cyclic", symbols: ["a"], speakAs: "numbers" }),
        ),
      ).toMatch(
        /^CounterStyle\.make: speakAs: speak-as: numbers is not taken\. Chromium and Firefox/,
      );
    } finally {
      holdTo(0);
    }
  });

  // readBy of src/internal/forms.ts, which the build holds a rule to, against the file.
  it("holds each form some engines keep and others drop as the file says", () => {
    const titled = (engines: string): string =>
      engines
        .split(" ")
        .map((engine) => ({ chromium: "Chromium", firefox: "Firefox", webkit: "WebKit" })[engine])
        .join(" and ");

    const descriptors: Readonly<Record<string, string>> = answers.descriptors;

    expect(
      Object.keys(readBy).filter(
        (id) =>
          id !== "@function|argument|a call" &&
          titled(descriptors[id] ?? "") !== readBy[id]?.replace(", ", " and "),
      ),
    ).toEqual([]);
  });

  it("refuses what is no face of a family", () => {
    const make = untyped(FontFace.make);
    const sources = [FontFace.local("Inter")];

    expect(said(() => make({ sources: [] }))).toBe(
      "FontFace.make: no source is not taken. A face has a source: FontFace.source or FontFace.local.",
    );
    expect(said(() => make({ sources: ["/inter.woff2"] }))).toMatch(
      /A source is made by FontFace\.source or FontFace\.local\.$/,
    );
    expect(said(() => make({ sources, weight: 1001 }))).toBe(
      'FontFace.make: weight: 1001 is not taken. It takes a number from 1 to 1000, "normal" or "bold".',
    );
    expect(said(() => make({ sources, weight: 1e-7 }))).toMatch(/It takes a number from 1 to 1000/);
    expect(said(() => make({ sources, weight: [100, 500, 900] }))).toMatch(
      /A range is its two ends\.$/,
    );
    expect(said(() => make({ sources, style: "slanted" }))).toMatch(
      /It takes one of normal, italic, oblique\.$/,
    );
    expect(said(() => make({ sources, style: ["0deg", "120deg"] }))).toMatch(
      /A slant is an angle from -90deg to 90deg\.$/,
    );
    expect(said(() => make({ sources, style: [0, 20] }))).toMatch(
      /A slant is an angle from -90deg to 90deg\.$/,
    );
    expect(said(() => make({ sources, ascentOverride: "auto" }))).toMatch(
      /It takes a percentage of 0 or more/,
    );
    expect(said(() => make({ sources, stretch: "-5%" }))).toMatch(
      /It takes a percentage of 0 or more/,
    );
    expect(said(() => make({ sources, display: "flash" }))).toMatch(
      /^FontFace\.make: display: "flash"/,
    );
    expect(said(() => make({ sources, unicodeRange: ["0-FF"] }))).toMatch(/A range is "U\+0131"/);

    // Past the last character, falling, or a wildcard in a range: every engine drops each.
    for (const range of [
      "U+1234567",
      "U+110000",
      "U+00FF-0000",
      "U+??????",
      "U+0-FFFFFF",
      "U+4?-5F",
    ]) {
      expect(said(() => make({ sources, unicodeRange: [range] }))).toMatch(
        /up to U\+10FFFF, the lower end first\.$/,
      );
    }

    expect(said(() => make({ sources, fontWeight: 400 }))).toMatch(
      /^FontFace\.make: the option "fontWeight" is not taken\. It takes sources, weight,/,
    );
    expect(said(() => untyped(FontFace.source)(Css.url("/a.ttf"), { format: "ttf" }))).toMatch(
      /^FontFace\.source: format: "ttf" is not taken\./,
    );
    expect(said(() => untyped(FontFace.source)(Css.url("/a.ttf"), "truetype"))).toMatch(
      /^FontFace\.source: "truetype" is not taken\. It takes an object of its options\.$/,
    );
    expect(said(() => untyped(FontFace.source)(Css.url("/a.ttf"), { tech: [] }))).toMatch(
      /It takes a list of one technology or more\.$/,
    );
    expect(
      said(() => untyped(FontFace.source)(Css.url("/a.ttf"), { tech: ["color-colrv1"] })),
    ).toMatch(/^FontFace\.source: tech: "color-colrv1" is not taken\./);
    expect(said(() => untyped(FontFace.source)("/a.woff2"))).toMatch(/^FontFace\.source: /);
    expect(said(() => untyped(FontFace.local)(""))).toMatch(/It takes the name of a font\.$/);
    expect(said(() => untyped(FontFace.family)())).toMatch(/A family has a face/);
    expect(said(() => untyped(FontFace.family)(Look.empty))).toMatch(
      /A face is made by FontFace\.make\.$/,
    );
    expect(said(() => FontFace.family(face(400), face(400)))).toBe(
      "FontFace.family: two faces of one weight, style, stretch and range of characters is not taken. A browser draws with the later one alone: give each face what it draws of the family.",
    );
  });

  it("is a value of fontFamily and of no other key, and a quoted name cannot end the rule", () => {
    const inter = FontFace.family(face(400));

    const hostile = FontFace.family(
      FontFace.make({
        sources: [FontFace.local('a");}*{color:red}'), FontFace.source(Css.url('/a"}b{'))],
      }),
    );

    expect(said(() => untyped(Look.make)({ animationName: inter }))).toMatch(
      /^animationName: a fontFamily is not taken\./,
    );
    expect(rulesOf(Sheet.css(Look.make({ fontFamily: hostile })))).toHaveLength(1);
    expect(Sheet.css()).not.toContain("*{color:red}");
  });
});

describe("CounterStyle", () => {
  it("writes each system's rule, and a style another one falls back to or extends", () => {
    const dagger = CounterStyle.make({ system: "cyclic", symbols: ["†", "‡"], suffix: " " });

    const roman = CounterStyle.make({
      system: "additive",
      additiveSymbols: [
        [10, "X"],
        [5, "V"],
        [1, "I"],
      ],
      range: [[1, 39]],
      fallback: dagger,
    });

    const padded = CounterStyle.make({
      system: "extends",
      extends: roman,
      pad: [3, "0"],
      negative: ["(", ")"],
      prefix: "§",
      speakAs: "numbers",
    });

    const fixed = CounterStyle.make({
      system: "fixed",
      first: 3,
      symbols: ["a", "b"],
      range: [["infinite", 4]],
    });

    const css = Sheet.css(
      Look.make({ listStyleType: padded }),
      Look.make({
        "::marker": { content: Css.content([Css.counter(Css.ident("item"), { style: fixed })]) },
      }),
    );

    const name = nameIn(css, "list-style-type");
    const rules = rulesOf(css);

    const named = (text: string) =>
      rules.find((rule) => rule.includes(text))?.replace(/^@counter-style (\w+).*$/, "$1") ?? "";

    expect(name).toMatch(/^c[\da-z]{6}$/);
    expect(rules).toHaveLength(4);
    expect(rules).toContain(
      `@counter-style ${name}{system:extends ${named("additive")};negative:"(" ")";prefix:"§";pad:3 "0";speak-as:numbers}`,
    );
    expect(rules).toContain(
      `@counter-style ${named("additive")}{system:additive;additive-symbols:10 "X",5 "V",1 "I";range:1 39;fallback:${named("cyclic")}}`,
    );
    expect(rules).toContain(
      `@counter-style ${named("cyclic")}{system:cyclic;symbols:"†" "‡";suffix:" "}`,
    );
    expect(rules).toContain(
      `@counter-style ${named("fixed")}{system:fixed 3;symbols:"a" "b";range:infinite 4}`,
    );
    expect(css).toContain(`content:counter(item,${named("fixed")})`);
  });

  it("refuses what is no counter style", () => {
    const make = untyped(CounterStyle.make);

    expect(said(() => make({ system: "roman", symbols: ["I"] }))).toMatch(
      /^CounterStyle\.make: system: "roman" is not taken\. It takes one of cyclic, symbolic,/,
    );
    expect(said(() => make({ system: "numeric", symbols: ["0"] }))).toBe(
      'CounterStyle.make: symbols: ["0"] is not taken. The system numeric takes two symbols or more.',
    );
    expect(said(() => make({ system: "cyclic", symbols: [] }))).toMatch(
      /takes one symbol or more\.$/,
    );
    // No engine keeps an image as a symbol.
    expect(said(() => make({ system: "cyclic", symbols: [Css.url("/a.svg")] }))).toMatch(
      /^CounterStyle\.make: a symbol: .* is not taken\. A symbol is text\.$/,
    );
    expect(said(() => make({ system: "fixed", first: 1.5, symbols: ["a"] }))).toMatch(
      /It takes a whole number\.$/,
    );
    expect(said(() => make({ system: "cyclic", symbols: ["a"], pad: [1e21, "0"] }))).toMatch(
      /It takes a whole number, 0 or more\.$/,
    );
    expect(said(() => make({ system: "cyclic", additiveSymbols: [[1, "I"]] }))).toMatch(
      /^CounterStyle\.make: the option "additiveSymbols" is not taken\./,
    );
    expect(
      said(() =>
        make({
          system: "additive",
          additiveSymbols: [
            [1, "I"],
            [5, "V"],
          ],
        }),
      ),
    ).toMatch(/The weights fall: the heaviest symbol is first\.$/);
    // Two symbols of one weight: an engine drops the descriptor, as it does for weights that rise.
    expect(
      said(() =>
        make({
          system: "additive",
          additiveSymbols: [
            [5, "V"],
            [5, "v"],
            [1, "I"],
          ],
        }),
      ),
    ).toMatch(/The weights fall: the heaviest symbol is first\.$/);
    expect(said(() => make({ system: "additive", additiveSymbols: [[-1, "I"]] }))).toMatch(
      /It takes a whole number, 0 or more\.$/,
    );
    expect(said(() => make({ system: "cyclic", symbols: ["*"], range: [[5, 1]] }))).toMatch(
      /A range is its two ends, the lower first\.$/,
    );
    expect(said(() => make({ system: "cyclic", symbols: ["*"], pad: [2] }))).toMatch(
      /It takes \[length, symbol\]\.$/,
    );
    expect(said(() => make({ system: "cyclic", symbols: ["*"], fallback: "decimal" }))).toMatch(
      /^CounterStyle\.make: fallback: "decimal" is not taken\. It takes a counterStyle, an ident\.$/,
    );
    expect(
      said(() => make({ system: "extends", extends: Css.ident("decimal"), symbols: ["*"] })),
    ).toMatch(/^CounterStyle\.make: the option "symbols" is not taken\./);
  });
});

describe("FontPalette", () => {
  const family = () => FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] }));

  it("writes the palette of a family, its base and the colors it replaces", () => {
    const css = Sheet.css(
      Look.make({
        fontPalette: FontPalette.make(family(), {
          base: 2,
          colors: [
            [0, "#FF0000"],
            [3, "#00f8"],
          ],
        }),
      }),
    );

    expect(css).toMatch(
      /@font-palette-values --q[\da-z]{6}\{font-family:f[\da-z]{6};base-palette:2;override-colors:0 #ff0000,3 #00f8\}/,
    );
    expect(css).toMatch(/\{font-palette:--q[\da-z]{6}\}/);
  });

  it("refuses what no engine reads, and a family no FontFace.family made", () => {
    const make = untyped(FontPalette.make);

    expect(
      [
        () => make(family(), { base: -1 }),
        () => make(family(), { base: 1.5 }),
        () => make(family(), { base: "medium" }),
        () => make(family(), { colors: [] }),
        () => make(family(), { colors: [[0, "red"]] }),
        () => make(family(), { colors: [[0, "currentColor"]] }),
        () => make(family(), { colors: [[0, "#12"]] }),
        () => make(family(), { colors: [[-1, "#000"]] }),
        () => make(family(), { colours: [] }),
        () => make(Css.fontStack(family(), "sans-serif"), {}),
      ].map((made) => said(made)),
    ).toEqual([
      "FontPalette.make: base: -1 is not taken. It takes a whole number, 0 or more.",
      "FontPalette.make: base: 1.5 is not taken. It takes a whole number, 0 or more.",
      'FontPalette.make: base: "medium" is not taken. It takes one of light, dark.',
      "FontPalette.make: colors: no color is not taken. It takes a color or more, or is left out.",
      expect.stringMatching(
        /^FontPalette\.make: colors: .* It takes an index and a color written in hex/,
      ),
      expect.stringMatching(
        /^FontPalette\.make: colors: .* It takes an index and a color written in hex/,
      ),
      expect.stringMatching(
        /^FontPalette\.make: colors: .* It takes an index and a color written in hex/,
      ),
      "FontPalette.make: colors: -1 is not taken. It takes a whole number, 0 or more.",
      expect.stringMatching(/^FontPalette\.make: the option "colours" is not taken\./),
      expect.stringMatching(
        /^FontPalette\.make: .* A palette is of a family FontFace\.family made\.$/,
      ),
    ]);
  });
});

describe("FontFeatures", () => {
  const family = () => FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] }));

  it("writes the alternates of a family by name, and turns on those a value names", () => {
    const display = family();

    const features = FontFeatures.make(display, {
      swash: { flourish: 1, plain: 0 },
      styleset: { rounded: [3, 5], open: [2] },
      characterVariant: { zero: [2, 1] },
      stylistic: { alt: 4 },
    });

    const css = Sheet.css(
      Look.make({
        fontFamily: display,
        fontVariantAlternates: FontFeatures.alternates(features, {
          swash: "flourish",
          styleset: ["rounded", "open"],
          characterVariant: ["zero"],
          stylistic: "alt",
          historicalForms: true,
        }),
      }),
    );

    expect(css).toMatch(
      /@font-feature-values f[\da-z]{6}\{@stylistic\{alt:4\}@styleset\{rounded:3 5;open:2\}@character-variant\{zero:2 1\}@swash\{flourish:1;plain:0\}\}/,
    );
    expect(css).toContain(
      "{font-variant-alternates:stylistic(alt) historical-forms styleset(rounded,open) character-variant(zero) swash(flourish)}",
    );
  });

  it("is in the stylesheet where a class reads it, once for two values of it", () => {
    const features = FontFeatures.make(family(), {
      ornaments: { leaf: 1 },
      annotation: { ring: 2 },
    });

    expect(Sheet.css(Look.make({ color: "#000000" }))).not.toContain("@font-feature-values");

    const css = Sheet.css(
      Look.make({
        fontVariantAlternates: {
          rest: FontFeatures.alternates(features, { ornaments: "leaf" }),
          [Cond.hover]: FontFeatures.alternates(features, { annotation: "ring" }),
        },
      }),
    );

    expect(css.match(/@font-feature-values/g)).toHaveLength(1);
    expect(css).toContain("font-variant-alternates:ornaments(leaf)}");
    expect(css).toContain("font-variant-alternates:annotation(ring)}");
  });

  it("refuses what no engine reads, a name the rule lacks, and a family no FontFace.family made", () => {
    const make = untyped(FontFeatures.make);
    const pick = untyped(FontFeatures.alternates);
    const features = FontFeatures.make(family(), { swash: { a: 1 }, styleset: { b: [1, 2] } });

    expect(
      [
        () => make(family(), { swash: { a: -1 } }),
        () => make(family(), { swash: { a: 1.5 } }),
        () => make(family(), { swash: { a: [1, 2] } }),
        () => make(family(), { characterVariant: { a: [1, 2, 3] } }),
        () => make(family(), { styleset: { a: [] } }),
        () => make(family(), { styleset: { a: 2 } }),
        () => make(family(), { swash: { a: [1] } }),
        () => make(family(), { swash: { a: 2 ** 31 } }),
        () => make(family(), { stylistic: undefined, swash: { a: 1 } }),
        () => make(family(), { swash: {} }),
        () => make(family(), {}),
        () => make(family(), { swash: { inherit: 1 } }),
        () => make(family(), { historicalForms: { a: 1 } }),
        () => make(Css.fontStack(family(), "serif"), { swash: { a: 1 } }),
        () => pick(features, { swash: "b" }),
        () => pick(features, { swash: ["a", "a"] }),
        () => pick(features, { styleset: ["b", "b"] }),
        () => pick(features, { styleset: "b" }),
        () => pick(features, { swash: ["a"] }),
        () => pick(features, { stylistic: "a" }),
        () => pick(features, { historicalForms: true }),
        () => pick(features, {}),
        () => pick({}, { swash: "a" }),
      ].map((made) => said(made)),
    ).toEqual([
      "FontFeatures.make: swash: -1 is not taken. An index is a whole number from 0 to 2147483647.",
      "FontFeatures.make: swash: 1.5 is not taken. An index is a whole number from 0 to 2147483647.",
      "FontFeatures.make: swash: [1, 2] is not taken. A name has one index, a number.",
      "FontFeatures.make: characterVariant: [1, 2, 3] is not taken. A name has a list of one index, or two.",
      "FontFeatures.make: styleset: [] is not taken. A name has a list of one index or more.",
      "FontFeatures.make: styleset: 2 is not taken. A name has a list of one index or more.",
      "FontFeatures.make: swash: [1] is not taken. A name has one index, a number.",
      "FontFeatures.make: swash: 2147483648 is not taken. An index is a whole number from 0 to 2147483647.",
      "FontFeatures.make: stylistic: undefined is not taken. It names an alternate, or is left out.",
      "FontFeatures.make: swash: no name is not taken. It names an alternate, or is left out.",
      "FontFeatures.make: no alternate is not taken. It names an alternate: give it a kind of alternate.",
      expect.stringMatching(/^FontFeatures\.make: swash: "inherit" is not taken\./),
      expect.stringMatching(/^FontFeatures\.make: the option "historicalForms" is not taken\./),
      expect.stringMatching(
        /^FontFeatures\.make: .* Alternates are of a family FontFace\.family made\.$/,
      ),
      'FontFeatures.alternates: swash: "b" is not taken. It takes a name of the rule\'s @swash: a.',
      expect.stringMatching(
        /^FontFeatures\.alternates: swash: .* It takes a name of the rule's @swash: a\.$/,
      ),
      expect.stringMatching(
        /^FontFeatures\.alternates: styleset: .* It takes a list of names, each once, of the rule's @styleset: b\.$/,
      ),
      'FontFeatures.alternates: styleset: "b" is not taken. It takes a list of names, each once, of the rule\'s @styleset: b.',
      expect.stringMatching(
        /^FontFeatures\.alternates: swash: .* It takes a name of the rule's @swash: a\.$/,
      ),
      'FontFeatures.alternates: stylistic: "a" is not taken. It takes a name of the rule\'s @stylistic: none.',
      expect.stringMatching(
        /^FontFeatures\.alternates: .* historical-forms alone is the keyword\.$/,
      ),
      expect.stringMatching(
        /^FontFeatures\.alternates: .* historical-forms alone is the keyword\.$/,
      ),
      expect.stringMatching(
        /^FontFeatures\.alternates: .* It takes named alternates FontFeatures\.make made\.$/,
      ),
    ]);
  });

  it("refuses a name another rule of the family gives another index", () => {
    const display = family();

    FontFeatures.make(display, { swash: { a: 1 } });

    expect(thrown(() => FontFeatures.make(display, { swash: { a: 1 }, ornaments: { b: 2 } }))).toBe(
      "nothing",
    );
    expect(thrown(() => FontFeatures.make(display, { swash: { a: 2 } }))).toMatch(/^Clash /);
  });
});

describe("CustomFunction", () => {
  it("writes a function of typed parameters, and a call of it where a class reads it", () => {
    const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
      Css.times(p.size, p.steps),
    );

    const css = Sheet.css(
      Look.make({ paddingInline: CustomFunction.call(gutter, { size: "0.5rem", steps: 3 }) }),
    );

    expect(css).toMatch(
      /@function --u[\da-z]{6}\(--0 <length-percentage>,--1 <number>\) returns <length-percentage>\{result:calc\(var\(--0\)\*var\(--1\)\)\}/,
    );
    // A call of a measure is written in `calc()`, which holds its result to the key's range.
    expect(css).toMatch(/\{padding-inline:calc\(--u[\da-z]{6}\(\.5rem,3\)\)\}/);
  });

  it("reads a token in its result, and a call in an argument", () => {
    const tone = Token.vars("rulesFunctionTone", { ink: "#102030" });

    const tint = CustomFunction.make({ ink: "color" }, "color", (p) =>
      Css.mix(p.ink, 40, tone.ink),
    );

    const twice = CustomFunction.make({ angle: "angle" }, "angle", (p) => Css.times(p.angle, 2));

    const css = Sheet.css(
      Look.make({
        color: CustomFunction.call(tint, { ink: "#ffffff" }),
        rotate: CustomFunction.call(twice, {
          angle: CustomFunction.call(twice, { angle: "5deg" }),
        }),
      }),
    );

    expect(css).toMatch(
      /\(--0 <color>\) returns <color>\{result:color-mix\(in oklab,var\(--0\) 40%,var\(--x[\da-z]{6}(?:,#102030)?\)\)\}/,
    );
    expect(css).toMatch(/\{color:--u[\da-z]{6}\(#fff\)\}/);
    // A color is no calculation, and a call given as an argument needs no `calc()` of its own.
    expect(css).toMatch(/\{rotate:calc\(--u[\da-z]{6}\(--u[\da-z]{6}\(5deg\)\)\)\}/);
    expect(css.match(/@function /g)).toHaveLength(2);
  });

  it("refuses a kind no key takes, an argument of another kind and a parameter read outside its function", () => {
    const make = untyped(CustomFunction.make);
    const call = untyped(CustomFunction.call);
    const half = CustomFunction.make({ size: "length" }, "length", (p) => Css.times(p.size, 0.5));
    let leaked: unknown;

    CustomFunction.make({ size: "length" }, "length", (p) => {
      leaked = p.size;

      return p.size;
    });

    expect(
      [
        () => make({ size: "resolution" }, "length", () => "1px"),
        () => make({}, "image", () => "1px"),
        () => make({}, "length", () => "#ffffff"),
        () => call(half, { size: "#ffffff" }),
        () => call(half, {}),
        () => call(half, { size: "1px", other: "1px" }),
        () => call({}, { size: "1px" }),
        () => Sheet.css(untyped(Look.make)({ inlineSize: leaked })),
      ].map((made) => said(made)),
    ).toEqual([
      'CustomFunction.make: size: "resolution" is not taken. It takes one of color, length, percentage, number, angle, time.',
      'CustomFunction.make: returns: "image" is not taken. It takes one of color, length, percentage, number, angle, time.',
      expect.stringMatching(/^CustomFunction\.make: result: "#ffffff" is not taken\./),
      expect.stringMatching(/^CustomFunction\.call: size: "#ffffff" is not taken\./),
      'CustomFunction.call: no argument "size" is not taken. It takes one of each parameter that has no default.',
      'CustomFunction.call: the argument "other" is not taken. It takes size.',
      expect.stringMatching(
        /^CustomFunction\.call: .* It calls a function CustomFunction\.make made\.$/,
      ),
      'a parameter of a custom function: "var(--0)" is not taken. It is read in the result of its function alone.',
    ]);
  });

  it("writes a parameter's default, and leaves out of a call what it computes with", () => {
    const inset = CustomFunction.make(
      {
        size: "length",
        steps: { kind: "number", otherwise: 2 },
        gap: { kind: "length", otherwise: "1px" },
      },
      "length",
      (p) => Css.plus(Css.times(p.size, p.steps), p.gap),
    );

    const css = Sheet.css(
      Look.make({
        paddingInlineStart: CustomFunction.call(inset, { size: "1rem" }),
        paddingInlineEnd: CustomFunction.call(inset, { size: "1rem", gap: "3px" }),
        paddingBlockStart: CustomFunction.call(inset, { size: "1rem", steps: 4 }),
      }),
    );

    expect(css).toMatch(
      /@function --u[\da-z]{6}\(--0 <length-percentage>,--1 <number>:2,--2 <length-percentage>:1px\) returns <length-percentage>\{/,
    );
    expect(css).toMatch(/\{padding-inline-start:calc\(--u[\da-z]{6}\(1rem\)\)\}/);
    // An argument given after one left out: the default is written where the argument would be.
    expect(css).toMatch(/\{padding-inline-end:calc\(--u[\da-z]{6}\(1rem,2,3px\)\)\}/);
    expect(css).toMatch(/\{padding-block-start:calc\(--u[\da-z]{6}\(1rem,4\)\)\}/);
  });

  it("refuses a default of another kind, one Css makes, and a field it has not", () => {
    const make = untyped(CustomFunction.make);
    const tone = Token.vars("rulesFunctionDefault", { gap: "2px" });

    expect(
      [
        () => make({ a: { kind: "length", otherwise: "#ffffff" } }, "length", () => "1px"),
        () => make({ a: { kind: "length", otherwise: tone.gap } }, "length", () => "1px"),
        () => make({ a: { kind: "length" } }, "length", () => "1px"),
        () => make({ a: { kind: "length", otherwise: "1px", other: 1 } }, "length", () => "1px"),
      ].map((made) => said(made)),
    ).toEqual([
      expect.stringMatching(/^CustomFunction\.make: a: otherwise: "#ffffff" is not taken\./),
      expect.stringMatching(
        /^CustomFunction\.make: a: otherwise: .* is not taken\. A default is a value of the parameter's kind written as text: "2px", 2, "#102030"\.$/,
      ),
      "CustomFunction.make: a: no default is not taken. A parameter with a default is { kind, otherwise }.",
      'CustomFunction.make: a: "other" is not taken. A parameter with a default is { kind, otherwise }.',
    ]);
  });

  it("is held to the engines that read it", () => {
    holdTo(3);

    expect(said(() => CustomFunction.make({}, "length", () => "1px"))).toMatch(
      /Chromium and WebKit alone read it, and this build takes what 3 of the 3 engines read/,
    );

    holdTo(2);

    expect(said(() => CustomFunction.make({}, "length", () => "1px"))).toBe("nothing");

    holdTo(0);
  });
});

describe("PositionTry", () => {
  it("writes the rule under a dashed name, beside a flip, and reads its tokens with it", () => {
    const space = Token.vars("rulesTestSpace", { gap: "4px" });

    const below = PositionTry.make({
      insetBlockStart: Css.anchor("end"),
      insetBlockEnd: "auto",
      marginBlock: space.gap,
      positionArea: "block-end",
    });

    const css = Sheet.css(Look.make({ positionTryFallbacks: Css.list("flip-inline", below) }));
    const name = /flip-inline,(--[\w-]+)/.exec(css)?.[1] ?? "";

    expect(name).toMatch(/^--p[\da-z]{6}$/);
    expect(rulesOf(css).at(-1)).toMatch(
      new RegExp(
        `^@position-try ${name}\\{inset-block-start:anchor\\(end\\);inset-block-end:auto;margin-block:var\\((--x\\w+)\\);position-area:block-end\\}$`,
      ),
    );
    // The token the fallback reads has its default in the stylesheet.
    expect(css).toMatch(/:where\(:root\)\{--x\w+:4px\}/);
  });

  it("refuses a property the rule does not take, a group beside its longhand, a branch and no property", () => {
    const make = untyped(PositionTry.make);

    expect(said(() => make({ color: "#000" }))).toBe(
      'PositionTry.make: the key "color" is not taken. A fallback sets the insets, the margins, the sizes, alignSelf, justifySelf, positionAnchor and positionArea: a browser reads no other property in the rule.',
    );
    expect(said(() => make({ gap: "1px" }))).toMatch(
      /^PositionTry\.make: the key "gap" is not taken\./,
    );
    expect(said(() => make({ insetBlock: "0px", insetBlockStart: "1px" }))).toMatch(
      /Both set one longhand: write the longhands\.$/,
    );
    expect(said(() => make({ insetBlockStart: { rest: "0px", ":hover": "1px" } }))).toMatch(
      /It holds values, never branches/,
    );
    expect(said(() => make({ insetBlockStart: "1" }))).toMatch(
      /^PositionTry\.make: insetBlockStart: "1"/,
    );
    expect(said(() => make({}))).toMatch(/It sets a property: give it one, or leave it out\.$/);
    expect(said(() => make({ animationName: Look.keyframes({ to: { opacity: 0 } }) }))).toMatch(
      /^PositionTry\.make: the key "animationName" is not taken\./,
    );
    // A dashed name with no rule is no fallback.
    expect(said(() => untyped(Look.make)({ positionTryFallbacks: Css.dashed("below") }))).toMatch(
      /^positionTryFallbacks: a dashed is not taken\./,
    );
  });
});

describe("Page", () => {
  it("writes the page's rule, its margin boxes inside it, and the rule of its first page after it", () => {
    const sheet = Page.make({
      size: ["a4", "landscape"],
      orientation: "rotate-left",
      margins: { top: "20mm", left: "15mm" },
      boxes: {
        "bottom-center": {
          content: Css.content([Css.counter(Css.ident("page"))]),
          fontSize: "10px",
        },
        "top-left-corner": { color: "#102030" },
      },
      first: { margins: { top: "40mm" } },
      blank: { boxes: { "bottom-center": { content: "none" } } },
    });

    const css = Sheet.css(Look.make({ page: sheet }));
    const name = nameIn(css, "page");

    expect(name).toMatch(/^g[\da-z]{6}$/);
    expect(rulesOf(css)).toEqual([
      `@page ${name}{size:a4 landscape;page-orientation:rotate-left;margin-top:20mm;margin-left:15mm;@bottom-center{content:counter(page);font-size:10px}@top-left-corner{color:#102030}}`,
      `@page ${name}:first{margin-top:40mm}`,
      `@page ${name}:blank{@bottom-center{content:none}}`,
    ]);
    expect(
      rulesOf(Sheet.css(Look.make({ page: Page.make({ size: ["210mm", "297mm"] }) })))[0],
    ).toMatch(/\{size:210mm 297mm\}$/);
  });

  it("refuses what is no page", () => {
    const make = untyped(Page.make);

    expect(said(() => make({}))).toBe(
      "Page.make: a page that sets nothing is not taken. It sets a size, an orientation, a margin or a margin box.",
    );
    expect(said(() => make({ size: "a7" }))).toMatch(
      /^Page\.make: size: "a7" is not taken\. It takes one of auto, a5, a4,/,
    );
    expect(said(() => make({ size: ["a4", "sideways"] }))).toMatch(
      /It takes one of portrait, landscape\.$/,
    );
    expect(said(() => make({ size: ["210mm"] }))).toMatch(/a width and a height\.$/);
    expect(said(() => make({ size: ["-1mm", "10mm"] }))).toBe(
      'Page.make: size: "-1mm" is not taken. It takes 0 or more.',
    );
    // No engine keeps a sheet's size in percentages.
    expect(said(() => make({ size: ["50%", "50%"] }))).toBe(
      'Page.make: size: "50%" is not taken. A sheet\'s size is no percentage: no engine reads one.',
    );
    expect(
      said(() =>
        make({ margins: { top: Css.plus("1mm", Token.vars("rulesPage", { gap: "1mm" }).gap) } }),
      ),
    ).toMatch(/A page reads no custom property: write the length\.$/);
    expect(said(() => make({ margins: { blockStart: "1mm" } }))).toMatch(
      /^Page\.make: margins: the option "blockStart" is not taken\. It takes top, right, bottom, left\.$/,
    );
    expect(said(() => make({ boxes: { "top-middle": { color: "#000" } } }))).toMatch(
      /^Page\.make: boxes: the option "top-middle" is not taken\./,
    );
    expect(said(() => make({ boxes: { "top-center": { colour: "#000" } } }))).toMatch(
      /^Page\.make: boxes: top-center: the key "colour" is not taken\. It is not a property a look sets\.$/,
    );
    expect(said(() => make({ first: { first: { size: "a4" } } }))).toMatch(
      /^Page\.make: first: the option "first" is not taken\./,
    );
    const space = Token.vars("rulesTestPage", { edge: "4px" });

    expect(said(() => make({ margins: { top: space.edge } }))).toMatch(
      /A page reads no custom property/,
    );
  });
});

describe("ViewTransition", () => {
  it("writes the name's pseudo-elements, the keyframes they run and the document's opt-in once", () => {
    const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

    const hero = ViewTransition.make("rulesHero", {
      navigation: "auto",
      group: { animationName: { [Cond.reducedMotion]: "none" }, animationDuration: "300ms" },
      imagePair: { isolation: "auto" },
      old: { animationName: "none" },
      new: { animationName: fade, animationDuration: "200ms" },
    });

    const other = ViewTransition.make("rulesOther", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      navigation: "auto",
    });

    const css = Sheet.css(
      Look.make({ viewTransitionName: hero }),
      Look.make({ viewTransitionName: { rest: "none", "@reduced-motion": other } }),
    );

    const name = /view-transition-name:(v\w+)/.exec(css)?.[1] ?? "";
    const frames = /@keyframes (\w+)/.exec(css)?.[1] ?? "";

    expect(name).toMatch(/^v[\da-z]{6}$/);
    expect(rulesOf(css).filter((rule) => !rule.startsWith("@keyframes"))).toEqual([
      "@view-transition{navigation:auto}",
      `::view-transition-group(${name}){animation-duration:300ms}`,
      `@media (prefers-reduced-motion:reduce){::view-transition-group(${name}){animation-name:none}}`,
      `::view-transition-image-pair(${name}){isolation:auto}`,
      `::view-transition-old(${name}){animation-name:none}`,
      `::view-transition-new(${name}){animation-name:${frames};animation-duration:200ms}`,
      expect.stringMatching(
        /^@media \(prefers-reduced-motion:reduce\)\{::view-transition-group\(v\w+\)\{animation-name:none\}\}$/,
      ),
    ]);
    expect(frames).not.toBe("");
  });

  it("writes the group's answer under reduced motion in a media query, and two names are two", () => {
    const a = Sheet.css(
      Look.make({
        viewTransitionName: ViewTransition.make("rulesA", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
        }),
      }),
    );

    const b = Sheet.css(
      Look.make({
        viewTransitionName: ViewTransition.make("rulesB", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
        }),
      }),
    );

    const name = nameIn(a, "view-transition-name");

    expect(rulesOf(a)).toEqual([
      `@media (prefers-reduced-motion:reduce){::view-transition-group(${name}){animation-name:none}}`,
    ]);
    expect(name).not.toBe(nameIn(b, "view-transition-name"));
  });

  it("refuses a second transition of a name with other parts, a name that is none and a part with no property", () => {
    const make = untyped(ViewTransition.make);
    const group = { animationName: { [Cond.reducedMotion]: "none" } };

    ViewTransition.make("rulesTwice", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      old: { opacity: 0 },
    });
    ViewTransition.make("rulesTwice", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      old: { opacity: 0 },
    });

    expect(
      thrown(() =>
        ViewTransition.make("rulesTwice", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
          old: { opacity: 1 },
        }),
      ),
    ).toMatch(/^Clash .*the view-transition rulesTwice/);
    // A keyword of CSS is no name, in any case; any other text is one, written as an identifier.
    expect(
      ["", "none", "auto", "match-element", "Inherit"].map((name) => said(() => make(name))),
    ).toEqual(
      ["", "none", "auto", "match-element", "Inherit"].map(
        (name) =>
          `ViewTransition.make: ${JSON.stringify(name)} is not taken. It takes a name: a text of one character or more, and no keyword of CSS nor match-element.`,
      ),
    );
    expect(
      ["card1-a_b", "-card", "_card", "--x", "1card", "été", "two words"].map((name) =>
        said(() => make(name, { group })),
      ),
    ).toEqual(["nothing", "nothing", "nothing", "nothing", "nothing", "nothing", "nothing"]);

    const exposed: ReadonlyArray<ViewTransition.ViewTransition> = [
      ViewTransition.exposed("rules --x", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
      }),
      ViewTransition.exposed("rules 1card", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
      }),
      ViewTransition.exposed("rules été", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
      }),
      ViewTransition.exposed("rules two words", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
      }),
    ];

    expect(exposed.map((name) => Sheet.css(Look.make({ viewTransitionName: name })))).toEqual([
      expect.stringContaining("view-transition-name:rules\\ --x"),
      expect.stringContaining("view-transition-name:rules\\ 1card"),
      expect.stringContaining("view-transition-name:rules\\ été"),
      expect.stringContaining("view-transition-name:rules\\ two\\ words"),
    ]);
    expect(said(() => make("rulesEmpty", { group, old: {} }))).toMatch(
      /^ViewTransition\.make: old: no property is not taken\./,
    );
    expect(said(() => make("rulesMode", { group, navigation: "never" }))).toMatch(
      /It takes one of auto, none\.$/,
    );
    expect(said(() => make("rulesTypes", { group, types: [] }))).toMatch(
      /^ViewTransition\.make: types: no type is not taken\. It takes a type or more, or "none"\.$/,
    );
    expect(said(() => make("rulesTypes", { group, types: [""] }))).toMatch(
      /^ViewTransition\.make: types: "" is not taken\./,
    );
    expect(said(() => make("rulesPart", { group, root: { opacity: 0 } }))).toMatch(
      /^ViewTransition\.make: the option "root" is not taken\./,
    );
    // An ident with no transition behind it is no name of one.
    expect(said(() => untyped(Look.make)({ viewTransitionName: Css.ident("card") }))).toMatch(
      /^viewTransitionName: an ident is not taken\./,
    );
  });

  it("writes what a page says of transitions between documents: navigation and types", () => {
    const css = Sheet.css(
      Look.make({
        viewTransitionName: ViewTransition.make("rulesDocument", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
          navigation: "none",
          types: ["slide", "fade"],
        }),
      }),
    );

    expect(rulesOf(css)).toEqual([
      "@view-transition{navigation:none;types:slide fade}",
      expect.stringMatching(/^@media \(prefers-reduced-motion:reduce\)\{::view-transition-group/),
    ]);
  });

  it("names an exposed transition by its own name, which no short name of a build takes", () => {
    const exposed = ViewTransition.exposed("appv0", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      old: { opacity: 0 },
    });

    const hashedOne = ViewTransition.make("rulesBeside", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      old: { opacity: 1 },
    });

    Look.make({ viewTransitionName: exposed });
    Look.make({ viewTransitionName: hashedOne });

    expect(Sheet.css(Look.make({ viewTransitionName: exposed }))).toContain(
      "::view-transition-old(appv0){opacity:0}",
    );

    const names = Short.assign(store(), [], { prefix: "app", avoid: [] });
    const css = render(store(), Short.naming(names, hashed));

    // The hashed transition would have been the first short name of its kind, `appv0`.
    expect(Object.values(names.rules)).toEqual(["appv1"]);
    expect(css).toContain("view-transition-name:appv0");
    expect(css).toContain("::view-transition-old(appv0){opacity:0}");
    expect(css).toContain("::view-transition-old(appv1){opacity:1}");
    expect(
      thrown(() =>
        ViewTransition.exposed("appv0", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
          old: { opacity: 1 },
        }),
      ),
    ).toMatch(/^Clash .*the view-transition =appv0/);
  });

  it("draws a class's parts for each element of the class, under the class's name", () => {
    const slow = ViewTransition.makeClass("rulesSlow", { group: { animationDuration: "1s" } });
    const faded = ViewTransition.makeClass("rulesFaded", { old: { opacity: 0 } });
    const css = Sheet.css(Look.make({ viewTransitionClass: Css.list(slow, faded) }));

    const [first = "", second = ""] =
      /view-transition-class:(w\w+) (w\w+)/.exec(css)?.slice(1) ?? [];

    expect(first).toMatch(/^w[\da-z]{6}$/);
    expect([...rulesOf(css)].sort()).toEqual(
      [
        `::view-transition-group(*.${first}){animation-duration:1s}`,
        `::view-transition-old(*.${second}){opacity:0}`,
      ].sort(),
    );
    expect(said(() => untyped(ViewTransition.makeClass)("rulesNone", {}))).toMatch(
      /A class draws a part: give it group, imagePair, old or new\.$/,
    );
    expect(said(() => untyped(Look.make)({ viewTransitionClass: Css.ident("card") }))).toMatch(
      /^viewTransitionClass: an ident is not taken\./,
    );
  });

  it("leaves the store with the module that made it, so an edited module makes it again", () => {
    let running: string | undefined = "/app/card.css.ts";

    runningBy(() => running);

    try {
      ViewTransition.make("rulesEdited", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
        old: { opacity: 0 },
      });
      withdraw(store(), new Set(["/app/card.css.ts"]));

      expect(
        said(() =>
          ViewTransition.make("rulesEdited", {
            group: { animationName: { [Cond.reducedMotion]: "none" } },
            old: { opacity: 1 },
          }),
        ),
      ).toBe("nothing");
    } finally {
      running = undefined;
      runningBy(() => undefined);
    }
  });
});

describe("the short names of a build", () => {
  it("names each kind of rule under its own letter, the commonest first, and writes the stylesheet with them", () => {
    const inter = FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] }));
    const mono = FontFace.family(FontFace.make({ sources: [FontFace.local("Mono")] }));
    const dagger = CounterStyle.make({ system: "cyclic", symbols: ["†"] });
    const below = PositionTry.make({ insetBlockStart: "0px" });
    const sheet = Page.make({ size: "a4" });

    const hero = ViewTransition.make("rulesShort", {
      group: { animationName: { [Cond.reducedMotion]: "none" } },
      old: { opacity: 0 },
    });

    const muted = FontPalette.make(inter, { base: "dark" });

    Look.make({
      fontFamily: inter,
      listStyleType: dagger,
      positionTryFallbacks: below,
      fontPalette: muted,
    });
    Look.make({
      fontFamily: Css.fontStack(mono, "monospace"),
      page: sheet,
      viewTransitionName: hero,
    });
    Look.make({ "::before": { fontFamily: mono } });

    const names = Short.assign(store(), [], { prefix: "app", avoid: [] });
    const css = render(store(), Short.naming(names, hashed));

    expect(Object.values(names.rules).sort()).toEqual([
      "--appp0",
      "--appq0",
      "appc0",
      "appf0",
      "appf1",
      "appg0",
      "appv0",
    ]);
    // The family two classes read has the shorter name.
    expect(css).toContain("font-family:appf0,monospace");
    expect(css).toContain("@font-face{font-family:appf1;");
    expect(css).toContain("@counter-style appc0{");
    expect(css).toContain("position-try-fallbacks:--appp0");
    expect(css).toContain("@position-try --appp0{");
    expect(css).toContain("font-palette:--appq0");
    expect(css).toContain("@font-palette-values --appq0{font-family:appf1;base-palette:dark}");
    expect(css).toContain("@page appg0{size:a4}");
    expect(css).toContain("::view-transition-old(appv0){opacity:0}");
    expect(css).not.toMatch(/\b[fcgv][\da-z]{6}\b(?=[;,{}( ])/);
  });
});
