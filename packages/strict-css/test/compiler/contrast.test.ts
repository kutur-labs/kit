import type { Loose } from "../../src/internal/value.ts";

// The build's check of contrast (src/internal/contrast.ts), run on a table of style modules as
// one app: each code it refuses with, for a program that fails a reader, beside the program that
// answers it, which it takes.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Focus from "../../src/Focus.ts";
import * as Forced from "../../src/Forced.ts";
import { appRefused, compile, diagnose, sharedTheme, within } from "../../src/internal/compiler.ts";
import { empty } from "../../src/internal/registry.ts";
import { both, type Schemes } from "../../src/internal/schemes.ts";
import { copiesOf, putSurface, surfaceLists, surfacesOf } from "../../src/internal/statement.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import { animated, type Fields, looked, size } from "../animated.ts";
import * as Facts from "../app/facts.ts";
import { thrown } from "../thrown.ts";
import { classOf, untyped } from "../untyped.ts";
import { table } from "./table.ts";

// What a low contrast of overrides joined to a recipe's row says to do.
const overFix =
  "An override is read over every row of the recipes of its key, as its type passes it with every variant: change its color so it reads over each, or give it a fill of its own with Surface.own, so its text is read on that fill.";

const here = new URL(import.meta.url).pathname;

// What the check refuses of some modules, as one app that draws `schemes`, each as a tool prints
// it with no place.
const refusedOf = (modules: Readonly<Record<string, () => object>>, schemes: Schemes = both) =>
  Effect.gen(function* () {
    const compiled = yield* compile(Object.keys(modules));
    const found = yield* appRefused(compiled, schemes);

    return found.map((refusal) => diagnose(refusal));
  }).pipe(Effect.provide(table(modules)));

const said = (modules: Readonly<Record<string, () => object>>, schemes: Schemes = both) =>
  Effect.map(refusedOf(modules, schemes), (found) =>
    found.map((each) => `${each.code} ${each.tag}: ${each.message}`),
  );

// What a compile of the whole app refuses before its checks read it: its one refusal.
const refusedWhole = (modules: Readonly<Record<string, () => object>>) =>
  compile(Object.keys(modules)).pipe(
    Effect.flip,
    Effect.map((refusal) => diagnose(refusal)),
    Effect.provide(table(modules)),
  );

// A page of white, with near-black text: what most modules below lie on.
const page = () => ({
  ground: Surface.ground("checkGround", { fill: "#ffffff", ink: "#171717" }),
});

describe("visible edges and SVG paint", () => {
  it.effect("reads a recipe's pseudo-element border on its element's surface", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/edge.css.ts": () => ({
          edge: Recipe.make(Part.make("app/Edge", Part.noFacts), {
            base: Look.make({
              "::before": {
                content: Css.content([Css.str("")], { alt: "" }),
                borderStyle: "solid",
                borderColor: "#eeeeee",
              },
            }),
          }),
        }),
      });

      expect(failures).toEqual([expect.stringContaining("::before borderBlockStartColor")]);
    }),
  );

  it.effect("checks inherited SVG ink after applying its paint opacity", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/icon.css.ts": () => ({
          faint: Look.make({ fill: "currentColor", fillOpacity: 0.2 }),
          strong: Look.make({ stroke: "currentColor", strokeOpacity: 0.9 }),
        }),
      });

      expect(failures).toEqual([expect.stringContaining("faint")]);
      expect(failures[0]).toContain("needs 3:1");
    }),
  );

  it.effect("fades SVG ink without fading the background behind it", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/icon.css.ts": () => ({
          ground: Surface.ground("darkGround", { fill: "#000000", ink: "#ffffff" }),
          icon: Look.merge(
            Surface.own({ label: "panel", fill: "#ffffff", ink: "#000000" }),
            Look.make({ stroke: "currentColor", strokeOpacity: 0.4 }),
          ),
        }),
      });

      expect(failures).toEqual([expect.stringContaining("stroke #000")]);
      expect(failures[0]).toContain("#999999");
    }),
  );

  it.effect("keeps a decorative exemption on the branch that paints it", () =>
    Effect.gen(function* () {
      const check = (faint: boolean) =>
        said({
          "/app/page.css.ts": page,
          "/app/badge.css.ts": () => {
            const part = Part.make("app/Badge", Part.noFacts);

            const base = Contrast.decorative(Look.make({ stroke: "#eeeeee" }), {
              because: "the caption identifies the badge",
            });

            return {
              badge: Recipe.make(part, { base }),
              active: faint
                ? Part.override(part, Look.make({ stroke: { [Cond.hover]: "#aaaaaa" } }))
                : Part.override(part, Look.make({ stroke: { [Cond.hover]: "#171717" } })),
            };
          },
        });

      expect(yield* check(false)).toEqual([]);
      expect(yield* check(true)).toEqual([expect.stringContaining("under :hover")]);
    }),
  );

  it.effect("holds visible borders and icon paints to 3:1 independently of text", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/marks.css.ts": () => ({
          edge: Look.make({ borderStyle: "solid", borderColor: "#aaaaaa", color: "#000000" }),
          icon: Look.make({ fill: "#aaaaaa" }),
          line: Look.make({ stroke: "#aaaaaa" }),
          hidden: Look.make({ borderWidth: 0, borderStyle: "solid", borderColor: "#aaaaaa" }),
          clear: Look.make({ borderStyle: "solid", borderColor: "transparent" }),
          translucent: Look.make({ stroke: "#00000020" }),
          good: Look.make({ borderStyle: "solid", borderColor: "#949494" }),
        }),
      });

      expect(failures).toHaveLength(4);
      expect(failures).toContainEqual(expect.stringContaining("translucent"));
      expect(failures).toContainEqual(expect.stringContaining("borderBlockStartColor"));
      expect(failures).toContainEqual(expect.stringContaining("fill #aaa"));
      expect(failures).toContainEqual(expect.stringContaining("stroke #aaa"));

      for (const failure of failures) expect(failure).toContain("needs 3:1");
    }),
  );
});

describe("decorations", () => {
  it.effect("exempts only the marked paint, keeping text checks", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/line.css.ts": () => ({
          line: Contrast.decorative(Look.make({ stroke: "#eeeeee" }), {
            because: "the caption identifies the section",
          }),
          label: Contrast.decorative(Look.make({ stroke: "#eeeeee", color: "#bbbbbb" }), {
            because: "the caption identifies the section",
          }),
        }),
      });

      expect(failures).toHaveLength(1);
      expect(failures[0]).toContain("label, light scheme, at rest");
      expect(failures[0]).toContain("text color #bbb");
      expect(failures[0]).not.toContain("stroke");
    }),
  );

  it.effect("checks a recipe's focus ring when a variant moves it off screen", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/panel.css.ts": () => ({
          panel: Recipe.make(Part.make("panel", Part.noFacts), {
            base: Focus.ring({ color: "#000000", width: "2px", gap: "2px" }),
            variants: { away: Recipe.flag(Look.make({ marginInlineStart: "-200px" })) },
          }),
        }),
      });

      expect(failures[0]).toContain("moved off the page by marginInlineStart");
    }),
  );
});

describe("inherited contrast", () => {
  it.effect("combines partial themes on successive ancestors", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/themes.css.ts": () => {
          const tone = Token.vars("tone", { fg: "#000000", bg: "#ffffff" });

          return {
            card: Surface.own({ label: "card", fill: tone.bg, ink: tone.fg }),
            outer: Token.theme(tone, { fg: "#737373" }),
            inner: Token.theme(tone, { bg: "#787878" }),
          };
        },
      });

      expect(failures[0]).toContain("1.07:1");
    }),
  );

  it.effect("inherits a theme's computed ink across a palette change", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/themes.css.ts": () => {
          const tone = Token.vars("tone", { fg: "#000000", other: "#010101", bg: "#ffffff" });
          const alias = Token.vars("alias", { ink: tone.other });

          return {
            card: Surface.own({ label: "card", fill: tone.bg, ink: alias.ink }),
            outer: Token.theme(alias, { ink: tone.fg }),
            inverse: Token.theme(tone, { fg: "#ffffff", other: "#fefefe", bg: "#000000" }),
          };
        },
      });

      expect(failures[0]).toContain("1.00:1");
    }),
  );

  it.effect("checks a recipe's focus outline against the page in each variant", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/page.css.ts": page,
        "/app/control.css.ts": () => ({
          control: Recipe.make(Part.make("control", Part.noFacts), {
            base: Look.empty,
            variants: {
              tone: {
                dark: Focus.ring({ color: "#000000", width: "2px", gap: "2px" }),
                pale: Focus.ring({ color: "#eeeeee", width: "2px", gap: "2px" }),
              },
            },
          }),
        }),
      });

      expect(failures[0]).toContain('tone: "pale"');
      expect(failures[0]).toContain("focus outline color");
    }),
  );
});

describe("text on its own fill (SC112 LowContrast)", () => {
  it.effect("is refused at 4.47:1 and taken at 4.54:1, with no rounding of the ratio", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/card.css.ts": () => ({
          card: Surface.own({ label: "contrast1", fill: "#ffffff", ink: "#777777" }),
        }),
      });

      expect(refused).toEqual([
        "SC112 LowContrast: card.css.ts card, light scheme, at rest: text color #777 (#777777) on backgroundColor #fff (#ffffff) is 4.47:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/card.css.ts": () => ({
            card: Surface.own({ label: "contrast2", fill: "#ffffff", ink: "#767676" }),
          }),
        }),
      ).toEqual([]);
    }),
  );

  it.effect("is placed at the call that made the look", () =>
    Effect.gen(function* () {
      const [found] = yield* refusedOf({
        "/app/page.css.ts": page,
        "/app/card.css.ts": () => ({
          card: Surface.own({ label: "contrast3", fill: "#ffffff", ink: "#777777" }),
        }),
      });

      expect(found?.file).toBe(here);
      expect(found?.line).toBeGreaterThan(0);
    }),
  );

  it.effect("names the recipe's row and the branch under the pointer", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts);

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/button.css.ts": () => ({
          button: Recipe.make(part, {
            base: Surface.own({ label: "contrast4", fill: "#0068d6", ink: "#ffffff" }),
            variants: {
              tone: {
                accent: Look.empty,
                hot: Surface.own({
                  label: "contrastHot",
                  fill: { rest: "#0068d6", [Cond.hover]: "#3a80de" },
                  ink: "#ffffff",
                }),
              },
            },
          }),
        }),
      });

      expect(refused).toEqual([
        'SC112 LowContrast: button.css.ts button { tone: "hot" }, light scheme, under :hover: text color #fff (#ffffff) on backgroundColor #3a80de (#3a80de) is 3.94:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: { tone: "hot" }, dark scheme, under :hover. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.',
      ]);
    }),
  );

  it.effect("holds a mark and large text to 3:1, and a statement says which", () =>
    Effect.gen(function* () {
      // One surface, merged into each: a copy of it would be refused (SC123).
      const looks = (ink: Css.Value<"color", never>) => () => {
        const white = Surface.own({ label: "contrast5", fill: "#ffffff", ink: ink });

        return {
          mark: Look.merge(white, Look.make({ contrast: Contrast.mark })),
          large: Look.merge(white, Contrast.large({ fontSize: size("1.5rem") })),
          bold: Look.merge(white, Contrast.large({ fontSize: size("1.2rem"), fontWeight: 700 })),
          // Round gemini1: a 24px heading of 600 is large at any weight, and was refused.
          semibold: Look.merge(
            white,
            Contrast.large({ fontSize: size("1.5rem"), fontWeight: 600 }),
          ),
        };
      };

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/m.css.ts": looks(Css.rgb(149, 149, 149)),
      });

      expect(refused.map((line) => line.slice(0, line.indexOf(" (WCAG")))).toEqual([
        "SC112 LowContrast: m.css.ts mark, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; a mark needs 3:1",
        "SC112 LowContrast: m.css.ts large, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; large text needs 3:1",
        "SC112 LowContrast: m.css.ts bold, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; large text needs 3:1",
        "SC112 LowContrast: m.css.ts semibold, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; large text needs 3:1",
      ]);

      expect(
        yield* said({ "/app/page.css.ts": page, "/app/m.css.ts": looks(Css.rgb(148, 148, 148)) }),
      ).toEqual([]);
    }),
  );

  it.effect("reads both schemes unless the look pins one", () =>
    Effect.gen(function* () {
      const both = Surface.own({
        label: "contrast8",
        fill: Css.lightDark("#ffffff", "#0a0a0a"),
        ink: Css.lightDark("#171717", "#555555"),
      });

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/s.css.ts": () => ({ both }),
      });

      expect(refused).toEqual([
        "SC112 LowContrast: s.css.ts both, dark scheme, at rest: text color light-dark(#171717,#555) (#555555) on backgroundColor light-dark(#fff,#0a0a0a) (#0a0a0a) is 2.65:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);

      // S3: a scheme is a region's: its fill is opaque, so what lies on it is read in it.
      expect(
        yield* said({
          "/app/s.css.ts": () => {
            const ground = Surface.ground("checkGround", { fill: "#ffffff", ink: "#171717" });

            return {
              ground,
              light: Surface.make(ground, {
                label: "contrastLight",
                fill: Css.lightDark("#ffffff", "#0a0a0a"),
                ink: Css.lightDark("#171717", "#555555"),
                scheme: "light",
              }),
            };
          },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("reads a token under each theme of it the app makes, and the row's own exactly", () =>
    Effect.gen(function* () {
      const app = () => {
        const ink = Token.vars("checkInk", { text: "#171717" });

        return {
          ink,
          text: Surface.own({ label: "contrast9", fill: "#ffffff", ink: ink.text }),
          // A theme elsewhere: an element inside it draws its text in this color.
          faint: Token.theme(ink, { text: "#aaaaaa" }),
        };
      };

      const refused = yield* said({ "/app/page.css.ts": page, "/app/t.css.ts": app });

      expect(refused).toHaveLength(1);
      expect(refused[0]).toMatch(
        /^SC112 LowContrast: t\.css\.ts text, light scheme, at rest, under the theme of checkInk made at .+contrast\.test\.ts:\d+:\d+: text color checkInk\.text \(#aaaaaa\) on backgroundColor #fff \(#ffffff\) is 2\.32:1/,
      );
    }),
  );

  // Round a11y examples: one color of a brand was refused at each of 129 elements that read it,
  // and no line said the brand was where they started.
  it.effect("names the theme most refusals fail under, where two or more do", () =>
    Effect.gen(function* () {
      const app = () => {
        const ink = Token.vars("checkShared", { text: "#171717" });

        return {
          ink,
          text: Surface.own({ label: "shared1", fill: "#ffffff", ink: ink.text }),
          more: Surface.own({ label: "shared2", fill: "#fafafa", ink: ink.text }),
          faint: Token.theme(ink, { text: "#aaaaaa" }),
        };
      };

      const found = yield* Effect.gen(function* () {
        const modules = { "/app/page.css.ts": page, "/app/t.css.ts": app };
        const compiled = yield* compile(Object.keys(modules));

        return yield* appRefused(compiled, both);
      }).pipe(Effect.provide(table({ "/app/page.css.ts": page, "/app/t.css.ts": app })));

      expect(found).toHaveLength(2);
      expect(sharedTheme(found)).toMatch(
        /^2 of the 2 refusals fail under the theme of checkShared made at .+contrast\.test\.ts:\d+:\d+: each reads a color that theme sets, so look at its colors first\.$/,
      );
      // One refusal under a theme is its own line already, and one under none names none.
      expect(sharedTheme(found.slice(0, 1))).toBeUndefined();
      expect(sharedTheme([{ branch: "light scheme, at rest" }, { branch: "dark scheme" }])).toBe(
        undefined,
      );
    }),
  );

  // S4: an opacity between 0 and 1 is read only where the cell states Contrast.inactive, or on a
  // decor: an element faded by it is a disabled one, or holds no text.
  it.effect(
    "refuses an opacity between 0 and 1 in a cell that is not inactive, and takes it inactive",
    () =>
      Effect.gen(function* () {
        const own = Surface.own({ label: "contrast10", fill: "#ffffff", ink: "#171717" });

        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/o.css.ts": () => ({ dimmed: Look.merge(own, Look.make({ opacity: 0.3 })) }),
          }),
        ).toEqual([
          "SC114 Unresolved: o.css.ts dimmed, at rest: an opacity of .3 reads a fade of the text between 0 and 1, which the check takes only on a disabled element, so the build cannot know the ratio. State Contrast.inactive in this cell, or draw the text in a lighter color.",
        ]);

        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/o.css.ts": () => ({
              off: Look.merge(
                own,
                Look.make({
                  opacity: { rest: 1, [Cond.disabled]: 0.3 },
                  contrast: { [Cond.disabled]: Contrast.inactive },
                }),
              ),
              backdrop: Surface.decor({ fill: "#000000", opacity: 0.3 }),
            }),
          }),
        ).toEqual([]);

        // Round keys1 (correct, shown s5): a cell of :disabled is inactive by its condition, and
        // is not asked to state Contrast.inactive again; a cell of another state is.
        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/o.css.ts": () => ({
              off: Look.merge(own, Look.make({ opacity: { rest: 1, [Cond.disabled]: 0.3 } })),
            }),
          }),
        ).toEqual([]);

        const [pressed] = yield* said({
          "/app/page.css.ts": page,
          "/app/o.css.ts": () => ({
            off: Look.merge(own, Look.make({ opacity: { rest: 1, [Cond.active]: 0.3 } })),
          }),
        });

        expect(pressed).toMatch(
          /^SC114 Unresolved: o\.css\.ts off, under :active: an opacity of \.3/,
        );
      }),
  );

  it.effect("reads a placeholder's color over its element's fill", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/i.css.ts": () => ({
          input: Look.merge(
            Surface.own({ label: "contrast11", fill: "#ffffff", ink: "#171717" }),
            Look.make({ "::placeholder": { color: "#a9a9a9" } }),
          ),
        }),
      });

      expect(refused[0]).toMatch(
        /^SC112 LowContrast: i\.css\.ts input, light scheme, at rest: ::placeholder text color #a9a9a9 \(#a9a9a9\) on its element's backgroundColor #fff \(#ffffff\) is 2\.3\d:1/,
      );
    }),
  );
});

describe("text with no fill of its own (SC112 over surfaces)", () => {
  const app = (on: boolean) => () => {
    const { ground } = page();

    const dim = Surface.make(ground, {
      label: "dim",
      fill: "#e0e0e0",
      ink: "#171717",
    });

    const muted = Look.make({ color: "#707070" });

    return { ground, dim, muted: on ? Look.merge(muted, Look.make({ on: [ground] })) : muted };
  };

  it.effect("is read over every surface the app makes, where on names none", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/s.css.ts": app(false) })).toEqual([
        "SC112 LowContrast: s.css.ts muted, light scheme, at rest, on the surface dim in s.css.ts, #e0e0e0: text color #707070 (#707070) on no fill of its own (#e0e0e0) is 3.75:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface dim in s.css.ts, #e0e0e0. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);
    }),
  );

  it.effect("is read over the surfaces on names alone", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/s.css.ts": app(true) })).toEqual([]);
    }),
  );

  it.effect("is read over black and over white on Surface.unknown", () =>
    Effect.gen(function* () {
      const caption = (alpha: number) =>
        Look.merge(
          Surface.own({
            label: "contrast12",
            fill: Css.rgb(0, 0, 0, Css.number(alpha, { min: 0, max: 1 })),
            ink: "#ffffff",
          }),
          Look.make({ on: Surface.unknown }),
        );

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/c.css.ts": () => ({ caption: caption(0.4) }),
      });

      expect(refused[0]).toMatch(
        /^SC112 LowContrast: c\.css\.ts caption, light scheme, at rest, on Surface\.unknown, over white: text color #fff \(#ffffff\) on backgroundColor rgb\(0 0 0\/\.4\) \(#999999\) is 2\.8\d:1/,
      );

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/c.css.ts": () => ({ caption: caption(0.6) }),
        }),
      ).toEqual([]);
    }),
  );
});

describe("a row that keeps its own colors under forced colors (X2)", () => {
  // Forced.keep writes forced-color-adjust: none: the row's colors are drawn as written, over
  // elements that draw the user's.
  const kept = (fill: string, ink: string) => () => ({
    ...page(),
    swatch: Look.merge(
      Forced.keep({ because: "a swatch shows its own color" }),
      // SAFETY: two hex colors, which `Surface.own` reads again.
      untyped(Surface.own)({ label: "contrastKept", fill, ink }),
    ),
  });

  it.effect("reads every cell under forced colors as the page's, over its own opaque fill", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/f.css.ts": kept("#0050a8", "#ffffff") })).toEqual([]);

      const [low] = yield* said({ "/app/f.css.ts": kept("#888888", "#777777") });

      expect(low).toMatch(/^SC112 LowContrast: f\.css\.ts swatch, light scheme, at rest: /);
    }),
  );

  it.effect("refuses text that lets what is under it show: the backdrop there is the user's", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/f.css.ts": kept("transparent", "#171717") })).toEqual([
        expect.stringMatching(
          /^SC114 Unresolved: f\.css\.ts swatch, light scheme, under @media \(forced-colors: active\), forcedColorAdjust none: text color #171717 on backgroundColor transparent reads what lies under it under forced colors: the elements around draw the user's colors, which the build does not know, so the build cannot know the ratio\. Give this kept row an opaque fill of its own, or say why it holds no text with Contrast\.nothing\(\{ because \}\)\.$/,
        ),
      ]);
    }),
  );
});

describe("text under forced colors is a pair (X3)", () => {
  const selected = () =>
    Surface.own({
      label: "contrastSelected",
      fill: "#e6f0fb",
      ink: "#171717",
      forced: Forced.pair("highlight"),
    });

  it.effect("refuses a look of the row that writes the pair's text with no forced name", () =>
    Effect.gen(function* () {
      const [found] = yield* said({
        "/app/f.css.ts": () => ({
          ...page(),
          item: Look.replace(selected(), Look.make({ color: "#0050a8" })),
        }),
      });

      expect(found).toBe(
        "SC112 LowContrast: f.css.ts item, under forced colors: text color of the author's, forced to CanvasText, on Highlight of the surface contrastSelected in f.css.ts is no pair forced colors keep apart: the surface draws HighlightText on Highlight (WCAG 2.2 1.4.3). Leave the surface's ink as it writes it, or give the surface another Forced.pair.",
      );
      expect(yield* said({ "/app/f.css.ts": () => ({ ...page(), item: selected() }) })).toEqual([]);
    }),
  );

  it.effect(
    "refuses an author's text or fill in a pair not drawn on Canvas, and takes currentColor",
    () =>
      Effect.gen(function* () {
        // a1: effect-ui's text in Highlight over Canvas was 1.95:1 to 2.94:1 in Firefox. The re-probe:
        // an author color there is CanvasText on Highlight in Chromium, an author fill white on white
        // in Firefox.
        const mark = (look: () => object) => () => {
          const surface = selected();

          return {
            ...page(),
            surface,
            mark: untyped(Look.merge)(Look.make({ on: [surface] }), look()),
          };
        };

        const [text] = yield* said({
          "/app/f.css.ts": mark(() => Look.make({ color: "#595959" })),
        });

        expect(text).toBe(
          'SC112 LowContrast: f.css.ts mark, under forced colors: text color of the author\'s on Highlight of the surface contrastSelected in f.css.ts is drawn in CanvasText there, which is no pair forced colors keep apart (WCAG 2.2 1.4.3). Leave its color to inherit, or write Forced.as(color, "currentColor").',
        );

        const [filled] = yield* said({
          "/app/f.css.ts": mark(() => Surface.decor({ fill: "#ffffff" })),
        });

        expect(filled).toMatch(/^SC112 LowContrast: f\.css\.ts mark, under forced colors: /);
        expect(
          yield* said({
            "/app/f.css.ts": mark(() => Look.make({ color: Forced.as("#595959", "currentColor") })),
          }),
        ).toEqual([]);
        expect(
          yield* said({ "/app/f.css.ts": mark(() => Look.make({ display: "inline-flex" })) }),
        ).toEqual([]);
      }),
  );
});

describe("a fill with no color stated on it (SC113 Unstated)", () => {
  // S1: a fill is a Surface's, which writes its ink with it, or a decor's, which holds no text.
  // A fill with no color is no program a look can write.
  it.effect("is no program: an own fill takes its ink, and a decor holds no text", () =>
    Effect.gen(function* () {
      expect(thrown(() => untyped(Look.make)({ backgroundColor: "#d0d0d0" }))).toBe(
        'InvalidValue Look.make: the key "backgroundColor" is not taken. It is written by a Surface: Surface.make for a region others lie on, Surface.own for a control\'s fill and label, Surface.decor for a fill that holds no text.',
      );
      expect(
        thrown(() => untyped(Surface.own)({ label: "contrastNoInk", fill: "#d0d0d0" })),
      ).toMatch(/^InvalidValue Surface\.own/);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/u.css.ts": () => ({ bar: Surface.decor({ fill: "#d0d0d0" }) }),
        }),
      ).toEqual([]);
    }),
  );

  // The color is set, to the color of what is around it (scratchpad/verify-b3-author b2-inherit).
  it.effect("says a color of a keyword of what is around it is set, and unknown", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/u.css.ts": () => ({
            // A type error since round gemini1; the build refuses it still, when given by a cast.
            bar: untyped(Surface.own)({ label: "contrast15", fill: "#0b1220", ink: "inherit" }),
          }),
        }),
      ).toEqual([
        "SC113 Unstated: u.css.ts bar paints backgroundColor #0b1220, light scheme, at rest, and in 1 more cell of this row and sets color to inherit, the color of the element around it, which the build cannot know. Set a color that is no keyword of what is around it, or draw it with Surface.decor, which holds no text.",
      ]);
    }),
  );
});

describe("a value the build cannot know (SC114 Unresolved)", () => {
  const swatch = Part.facts({ vars: { color: "color" } });
  const part = Part.make("part", swatch);

  it.effect("is refused where a part writes the color when the page runs", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/w.css.ts": () => ({
          swatch: Recipe.make(part, {
            base: Surface.own({ label: "contrast16", fill: swatch.vars.color, ink: "#171717" }),
          }),
        }),
      });

      expect(refused[0]).toMatch(
        /^SC114 Unresolved: w\.css\.ts swatch, light scheme, at rest, on the surface checkGround in page\.css\.ts, #ffffff: text color #171717 on backgroundColor var\(--color\) reads var\(--color\), which the part writes when the page runs, so the build cannot know the ratio\./,
      );
    }),
  );

  it.effect("is taken as contrast-color() of the same opaque fill", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/w.css.ts": () => {
            const opaque = Css.alpha(swatch.vars.color, 1);

            return {
              swatch: Recipe.make(part, {
                base: Surface.own({
                  label: "contrast17",
                  fill: opaque,
                  ink: Css.contrastColor(opaque),
                }),
              }),
            };
          },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("is refused for text where the app makes no surface", () =>
    Effect.gen(function* () {
      expect(
        yield* said({ "/app/n.css.ts": () => ({ text: Look.make({ color: "#171717" }) }) }),
      ).toEqual([
        "SC114 Unresolved: n.css.ts text, light scheme, at rest: text color #171717 on no fill of its own reads what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's, so the build cannot know the ratio. Make the page's surface, Surface.ground(name, { fill, ink }), and paint it on <html> with Surface.page(ground); or name what it lies on with on: Surface.unknown.",
      ]);
    }),
  );

  it.effect("is refused for a system color outside forced colors", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/n.css.ts": () => ({
          native: Surface.own({ label: "contrast18", fill: Css.system("Field"), ink: "#171717" }),
        }),
      });

      expect(refused[0]).toMatch(
        /^SC114 Unresolved: .* reads the system color Field, which is the user's, so the build cannot know the ratio\./,
      );
    }),
  );
});

describe("a surface (SC115 SurfaceMisdrawn, SC112 LowContrast for its ink)", () => {
  it.effect("is refused where its fill lets what is under it show", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/s.css.ts": () => {
          const { ground } = page();
          const ink = Token.vars("checkWash", { tint: "#0068d6" });

          return {
            ground,
            ink,
            wash: Surface.make(ground, {
              label: "wash",
              fill: Css.mix(ink.tint, 10, "transparent"),
              ink: "#171717",
            }),
          };
        },
      });

      expect(refused).toEqual([
        "SC115 SurfaceMisdrawn: the surface wash in s.css.ts, light scheme, at rest: its fill color-mix(in oklab,checkWash.tint 10%,transparent) has an alpha of 0.1. What lies on a surface is checked over its fill alone: make the fill opaque, or make it a control's own fill with Surface.own.",
      ]);
    }),
  );

  it.effect("is refused where its ink does not read on its fill", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/s.css.ts": () => {
          const { ground } = page();

          return {
            ground,
            grey: Surface.make(ground, {
              label: "grey",
              fill: "#e0e0e0",
              ink: "#808080",
            }),
          };
        },
      });

      expect(refused).toEqual([
        "SC112 LowContrast: the surface grey in s.css.ts, light scheme, at rest: its ink #808080 (#808080) over its fill #e0e0e0 (#e0e0e0) is 2.99:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
      ]);
    }),
  );

  it.effect("is refused where an element that is the surface paints another fill", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts);

      const refused = yield* said({
        "/app/s.css.ts": () => {
          const { ground } = page();

          const raised = Surface.make(ground, {
            label: "raised",
            fill: "#f4f4f4",
            ink: "#171717",
          });

          return {
            ground,
            raised,
            // The types refuse the decor beside the region's ink (test/types/neon.ts): the
            // build holds it too.
            zone: untyped(Recipe.make)(part, {
              base: raised,
              variants: {
                over: Recipe.flag(Surface.decor({ fill: "#dde8f4" })),
              },
            }),
          };
        },
      });

      // The region's ink beside the decor is text on a decor too (round neon C4).
      expect(refused).toEqual([
        "SC115 SurfaceMisdrawn: the surface raised in s.css.ts, drawn by s.css.ts zone { over: true }: this element is the surface and paints #dde8f4 or another color in place of the surface's fill or ink. What lies on a surface is read over the surface's fill: draw another fill with another Surface.make.",
        "SC114 Unresolved: s.css.ts zone { over: true }, where it sets color: text on a Surface.decor reads a fill whose element the decor states holds no text, and of which the check reads no color, so the build cannot know the ratio. Draw a fill that holds text with Surface.own({ fill, ink }), or leave the text and its color out of the decor's element.",
      ]);
    }),
  );
});

describe("a surface's id, from its definition", () => {
  // What a pass's compile fails with, as a tool prints it.
  const failed = (modules: Readonly<Record<string, () => object>>) =>
    compile(Object.keys(modules)).pipe(
      Effect.flip,
      Effect.map((refusal) => diagnose(refusal)),
      Effect.provide(table(modules)),
    );

  // A badge of one label in two modules, each with text that names it in `on`. #767676 reads
  // 4.54:1 on white and 3.91:1 on #eeeeee.
  const badge = (own: Surface.Any & Look.Any) => () => ({
    badge: own,
    note: Look.make({ color: "#767676", on: [own] }),
  });

  it.effect(
    "tells two surfaces of one label in two modules apart, and names each by its module",
    () =>
      Effect.gen(function* () {
        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/a.css.ts": () =>
              badge(Surface.own({ label: "badge", fill: "#ffffff", ink: "#171717" }))(),
            "/app/b.css.ts": () =>
              badge(Surface.own({ label: "badge", fill: "#eeeeee", ink: "#171717" }))(),
          }),
        ).toEqual([
          "SC112 LowContrast: b.css.ts note, light scheme, at rest, on the surface badge in b.css.ts, #eeeeee: text color #767676 (#767676) on no fill of its own (#eeeeee) is 3.91:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface badge in b.css.ts, #eeeeee. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
        ]);
      }),
  );

  it.effect("names two surfaces of one label in one module by their lines", () =>
    Effect.gen(function* () {
      const [found = ""] = yield* said({
        "/app/page.css.ts": page,
        "/app/a.css.ts": () => {
          const white = Surface.own({ label: "badge", fill: "#ffffff", ink: "#171717" });
          const grey = Surface.own({ label: "badge", fill: "#eeeeee", ink: "#171717" });

          return {
            white,
            grey,
            note: Look.make({ color: "#767676", on: [white, grey] }),
          };
        },
      });

      expect(found).toMatch(
        /^SC112 LowContrast: a\.css\.ts note, light scheme, at rest, on the surface badge in a\.css\.ts at \S+contrast\.test\.ts:\d+, #eeeeee: /,
      );
    }),
  );

  it.effect("refuses a surface written as another, whatever its label (SC123)", () =>
    Effect.gen(function* () {
      const found = yield* failed({
        "/app/a.css.ts": () => ({
          card: Surface.own({ label: "card", fill: "#ffffff", ink: "#171717" }),
        }),
        "/app/b.css.ts": () => ({
          panel: Surface.own({ label: "panel", fill: "#ffffff", ink: "#171717" }),
        }),
      });

      expect(`${found.code} ${found.tag}: ${found.message}`).toBe(
        "SC123 DuplicateSurface: The surfaces card in a.css.ts and panel in b.css.ts are written alike: the same fill, ink, states and themes. Keep one, and import it where the other is drawn.",
      );

      // At the one written later, in the source.
      expect(found.file).toBe(here);
      expect(found.line).toBeGreaterThan(0);
    }),
  );

  it.effect(
    "refuses a copy whose conditions are written in another order, and one of no label",
    () =>
      Effect.gen(function* () {
        const found = yield* failed({
          "/app/a.css.ts": () => ({
            card: Surface.make(page().ground, {
              label: "card",
              fill: { rest: "#ffffff", [Cond.valid]: "#f4f4f4", [Cond.invalid]: "#eeeeee" },
              ink: "#171717",
            }),
          }),
          "/app/b.css.ts": () => ({
            panel: Surface.make(page().ground, {
              fill: { rest: "#ffffff", [Cond.invalid]: "#eeeeee", [Cond.valid]: "#f4f4f4" },
              ink: "#171717",
            }),
          }),
        });

        // A branch of two literals, joined in the other order.
        const joined = yield* failed({
          "/app/a.css.ts": () => ({
            card: Surface.own({
              label: "card",
              fill: { rest: "#ffffff", [Cond.and(Cond.hover, Cond.focusVisible)]: "#eeeeee" },
              ink: "#171717",
            }),
          }),
          "/app/b.css.ts": () => ({
            panel: Surface.own({
              label: "panel",
              fill: { rest: "#ffffff", [Cond.and(Cond.focusVisible, Cond.hover)]: "#eeeeee" },
              ink: "#171717",
            }),
          }),
        });

        expect(joined.tag).toBe("DuplicateSurface");

        // A surface of no label is named by its place: here a test's line, as a helper's is.
        expect(found.message).toMatch(
          /^The surfaces card in a\.css\.ts and at b\.css\.ts at \S+contrast\.test\.ts:\d+ are written alike: /,
        );
      }),
  );

  it.effect("takes two surfaces that differ in a state, a theme, a scheme or a forced pair", () =>
    Effect.gen(function* () {
      const plain = { fill: "#ffffff", ink: "#171717" } as const;
      const brand = () => Token.vars("idBrand", { accent: "#0068d6" });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({
            plain: Surface.make(page().ground, { label: "plain", ...plain }),
            hovered: Surface.make(page().ground, {
              label: "hovered",
              fill: { rest: "#ffffff", [Cond.hover]: "#f4f4f4" },
              ink: "#171717",
            }),
            themed: Surface.make(page().ground, {
              label: "themed",
              ...plain,
              theme: Token.theme(brand(), { accent: "#004ea0" }),
            }),
            light: Surface.make(page().ground, { label: "light", ...plain, scheme: "light" }),
            selected: Surface.own({
              label: "selected",
              ...plain,
              forced: Forced.pair("highlight"),
            }),
            own: Surface.own({ label: "own", ...plain }),
          }),
        }),
      ).toEqual([]);
    }),
  );

  it.effect("takes two surfaces of tokens that hold one value today", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => {
            const palette = Token.vars("idPalette", { card: "#ffffff", panel: "#ffffff" });

            return {
              palette,
              card: Surface.own({ label: "card", fill: palette.card, ink: "#171717" }),
              panel: Surface.own({ label: "panel", fill: palette.panel, ink: "#171717" }),
            };
          },
        }),
      ).toEqual([]);
    }),
  );

  // A library's surface has the id its own build gave it in an app's build: a module's path,
  // which differs between the two, is not in it.
  it.effect("gives one definition one id in two passes, whatever its module and label", () =>
    Effect.gen(function* () {
      const idsOf = (module: string, label: "chip" | "pill") =>
        Effect.map(
          compile([module]).pipe(
            Effect.provide(
              table({
                [module]: () => ({
                  chip: Surface.own({ label, fill: "#fafafa", ink: "#171717" }),
                }),
              }),
            ),
          ),
          (compiled) => [...surfacesOf(compiled.store).keys()],
        );

      const library = yield* idsOf("/lib/src/chip.css.ts", "chip");
      const app = yield* idsOf("/app/node_modules/lib/src/chip.css.ts", "pill");

      expect(library).toHaveLength(1);
      expect(app).toEqual(library);
    }),
  );

  it.effect("refuses one place that makes a surface under two labels: a helper's, a loop's", () =>
    Effect.gen(function* () {
      const card = (label: "card" | "panel" | "tile") =>
        Surface.own({ label, fill: "#ffffff", ink: "#171717" });

      const helper = yield* failed({
        "/app/a.css.ts": () => ({ card: card("card") }),
        "/app/b.css.ts": () => ({ panel: card("panel") }),
      });

      expect(`${helper.code} ${helper.tag}: ${helper.message}`).toMatch(
        /^SC123 DuplicateSurface: card in a\.css\.ts and panel in b\.css\.ts are one surface, made at \S*contrast\.test\.ts:\d+ under two labels\. Make it once, under one label, and import it where the other is drawn\.$/,
      );
      expect(helper.file).toBe(here);

      const loop = yield* failed({
        "/app/a.css.ts": () =>
          Object.fromEntries(
            (["tile", "card", "panel"] as const).map((label) => [label, card(label)]),
          ),
      });

      // By label, whatever order the loop made them in.
      expect(loop.message).toMatch(/^card in a\.css\.ts and panel in a\.css\.ts are one surface/);
    }),
  );

  it.effect(
    "takes surfaces that differ only in a placeholder, a contrast, a kind or a ground",
    () =>
      Effect.gen(function* () {
        const plain = { fill: "#ffffff", ink: "#171717" } as const;

        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/a.css.ts": () => {
              // Another ground of the page's fill: a ground is a token group, and one written as
              // the page's would be its copy (SC124).
              const other = Surface.ground("idOtherGround", { fill: "#ffffff", ink: "#111111" });

              return {
                other,
                own: Surface.own({ label: "own", ...plain }),
                held: Surface.own({ label: "held", ...plain, placeholder: "#5c5c5c" }),
                marked: Surface.own({ label: "marked", ...plain, contrast: Contrast.mark }),
                region: Surface.make(page().ground, { label: "region", ...plain }),
                elsewhere: Surface.make(other, { label: "elsewhere", ...plain }),
              };
            },
          }),
        ).toEqual([]);
      }),
  );

  // A dev server imports a module again under a query of its file (`?t=`), which is in the place
  // its stack gives.
  it.effect("holds a module run again under a query of its file as one surface", () =>
    Effect.gen(function* () {
      const store = empty();

      const sites = yield* within(
        store,
        Effect.sync(() => {
          Surface.own({ fill: "#ffffff", ink: "#171717" });

          const [made] = [...store.definitions.values()].flat();

          // Only the synthetic sites belong in this comparison.
          store.definitions.clear();

          for (const query of ["", "?t=1702", "?v=4f2a"]) {
            if (made !== undefined) {
              putSurface({ ...made, stack: `Error: at\n    at /app/a.css.ts${query}:4:9` });
            }
          }

          return [...store.definitions.values()].flat().map((each) => each.site);
        }),
      );

      expect(sites).toEqual(["/app/a.css.ts:4:9"]);
    }),
  );

  it.effect("takes two surfaces that differ in their ink alone", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({
            dark: Surface.own({ label: "dark", fill: "#ffffff", ink: "#171717" }),
          }),
          "/app/b.css.ts": () => ({
            darker: Surface.own({ label: "darker", fill: "#ffffff", ink: "#000000" }),
          }),
        }),
      ).toEqual([]);
    }),
  );

  // A ground is a token group, one name of one content, which `Token.vars` holds: two modules
  // of one package may make it.
  // A ground is a token group: its copy is refused by the rule of groups (SC124), not as a
  // surface.
  it.effect("refuses one ground written in two modules of one package as a token group", () =>
    Effect.gen(function* () {
      const found = yield* failed({
        "/app/a.css.ts": () => ({
          ground: Surface.ground("idSharedGround", { fill: "#ffffff", ink: "#171717" }),
        }),
        "/app/b.css.ts": () => ({
          ground: Surface.ground("idSharedGround", { fill: "#ffffff", ink: "#171717" }),
        }),
      });

      expect(`${found.code} ${found.tag}: ${found.message}`).toBe(
        "SC124 DuplicateGroup: The token groups idSharedGround in a.css.ts and idSharedGround in b.css.ts are written alike: the same constructor, tokens and defaults, and two grounds of one fill and ink draw one page, as two surfaces written alike are one surface. Keep one, and import it where the other is read.",
      );
    }),
  );

  // Under two labels, each with a region made of it: `Surface.make` themes each ground, so the
  // sentence's reason is not that a ground takes no theme (round tokens2).
  it.effect("refuses two grounds of one fill and ink under two labels, with regions of each", () =>
    Effect.gen(function* () {
      const found = yield* failed({
        "/app/a.css.ts": () => {
          const shop = Surface.ground("idShopGround", { fill: "#ffffff", ink: "#171717" });

          return { shop, card: Surface.make(shop, { fill: "#fafafa", ink: "#171717" }) };
        },
        "/app/b.css.ts": () => {
          const docs = Surface.ground("idDocsGround", { fill: "#ffffff", ink: "#171717" });

          return { docs, card: Surface.make(docs, { fill: "#f5f5f5", ink: "#171717" }) };
        },
      });

      expect(`${found.code} ${found.tag}: ${found.message}`).toBe(
        "SC124 DuplicateGroup: The token groups idShopGround in a.css.ts and idDocsGround in b.css.ts are written alike: the same constructor, tokens and defaults, and two grounds of one fill and ink draw one page, as two surfaces written alike are one surface. Keep one, and import it where the other is read.",
      );
    }),
  );

  // Whichever pair a store holds first, the copy written first by place is refused, so a build
  // and a dev server that ran the modules in other orders refuse the same one.
  it.effect("refuses first, of two copies in one pass, the copy written first", () =>
    Effect.gen(function* () {
      const found = yield* failed({
        "/app/a.css.ts": () => ({
          card: Surface.own({ label: "card", fill: "#ffffff", ink: "#171717" }),
        }),
        "/app/b.css.ts": () => ({
          tile: Surface.own({ label: "tile", fill: "#eeeeee", ink: "#171717" }),
        }),
        "/app/c.css.ts": () => ({
          chip: Surface.own({ label: "chip", fill: "#eeeeee", ink: "#171717" }),
        }),
        "/app/d.css.ts": () => ({
          panel: Surface.own({ label: "panel", fill: "#ffffff", ink: "#171717" }),
        }),
      });

      // The test's lines order these four as written: tile's copy, chip, comes before panel.
      expect(found.message).toMatch(/^The surfaces tile in b\.css\.ts and chip in c\.css\.ts /);
    }),
  );

  it.effect("orders two places of one file by their lines as numbers", () =>
    Effect.gen(function* () {
      const store = empty();

      const copies = yield* within(
        store,
        Effect.sync(() => {
          Surface.own({ fill: "#ffffff", ink: "#171717" });

          const [made] = [...store.definitions.values()].flat();

          // Only the synthetic sites belong in this comparison.
          store.definitions.clear();

          for (const line of [10, 9]) {
            if (made !== undefined) {
              putSurface({ ...made, stack: `Error: at\n    at /app/a.css.ts:${line}:3` });
            }
          }

          return copiesOf(
            surfaceLists(store),
            () => undefined,
            () => true,
          );
        }),
      );

      expect(copies.map(({ first, copy }) => [first.site, copy.site])).toEqual([
        ["/app/a.css.ts:9:3", "/app/a.css.ts:10:3"],
      ]);
    }),
  );

  it.effect("takes one definition made again where it is written, as a helper of two modules", () =>
    Effect.gen(function* () {
      const chip = () => Surface.own({ label: "chip", fill: "#ffffff", ink: "#171717" });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({ chip: chip() }),
          "/app/b.css.ts": () => ({ chip: chip() }),
        }),
      ).toEqual([]);
    }),
  );
});

// A token group's id is its label and a hash of its definition as written (scratchpad/design/
// token-ids/SPEC.md): two modules may give one label, and a copy within one package is refused.
describe("a token group's id, from its definition", () => {
  const failed = (modules: Readonly<Record<string, () => object>>) =>
    compile(Object.keys(modules)).pipe(
      Effect.flip,
      Effect.map((refusal) => diagnose(refusal)),
      Effect.provide(table(modules)),
    );

  const printed = (found: { code: string; tag: string; message: string }) =>
    `${found.code} ${found.tag}: ${found.message}`;

  // #767676 reads 4.54:1 on white, #8a8a8a 3.45:1.
  it.effect("reads two groups of one label in two modules apart, each by its own default", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => {
            const text = Token.vars("text", { quiet: "#767676" });

            return { text, note: Look.make({ color: text.quiet }) };
          },
          "/app/b.css.ts": () => {
            const text = Token.vars("text", { quiet: "#8a8a8a" });

            return { text, note: Look.make({ color: text.quiet }) };
          },
        }),
      ).toEqual([
        "SC112 LowContrast: b.css.ts note, light scheme, at rest, on the surface checkGround in page.css.ts, #ffffff: text color text.quiet (#8a8a8a) on no fill of its own (#ffffff) is 3.45:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface checkGround in page.css.ts, #ffffff. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);
    }),
  );

  // A theme of one group of the label sets that group's tokens, and no other's: b's theme of
  // #aaaaaa is of b's group, which no element reads.
  it.effect("themes one group of a label and leaves the other of the label as it is", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => {
            const text = Token.vars("text", { quiet: "#767676" });

            return {
              text,
              note: Look.make({ color: text.quiet }),
              loud: Token.theme(text, { quiet: "#111111" }),
            };
          },
          "/app/b.css.ts": () => {
            const text = Token.vars("text", { quiet: "#757575" });

            return { text, faint: Token.theme(text, { quiet: "#aaaaaa" }) };
          },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses a group written as another under one label: one group (SC124)", () =>
    Effect.gen(function* () {
      const found = yield* failed({
        "/app/a.css.ts": () => ({ ink: Token.vars("ink", { fg: "#171717", bg: "#ffffff" }) }),
        "/app/b.css.ts": () => ({ ink: Token.vars("ink", { bg: "#ffffff", fg: "#171717" }) }),
      });

      expect(printed(found)).toBe(
        "SC124 DuplicateGroup: The token groups ink in a.css.ts and ink in b.css.ts are written alike under one label, so they are one group: a theme of either sets both. Keep one and import it where the other is read, or give one another label to theme the two apart.",
      );
      // At the one written later, in the source.
      expect(found.file).toBe(here);
      expect(found.line).toBeGreaterThan(0);
    }),
  );

  // Two labels of one definition are two knobs: a theme of one leaves the other (round tokens1:
  // `buttonColors` and `linkColors` of one default, themed apart, were refused as a copy). The
  // theme of linkColors to #aaaaaa (2.32:1 on white) reaches no text, as no element reads it;
  // were the two one group, the button's text would fail under it.
  it.effect(
    "takes one definition of Token.vars or Token.local under two labels, themed apart",
    () =>
      Effect.gen(function* () {
        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/button.css.ts": () => {
              const buttonColors = Token.vars("buttonColors", { ink: "#171717" });
              const chipPad = Token.local("chipPad", { inline: "0.5rem" });

              return {
                buttonColors,
                chipPad,
                label: Look.make({ color: buttonColors.ink, paddingInline: chipPad.inline }),
              };
            },
            "/app/link.css.ts": () => {
              const linkColors = Token.vars("linkColors", { ink: "#171717" });
              const tagPad = Token.local("tagPad", { inline: "0.5rem" });

              return {
                linkColors,
                tagPad,
                faint: Token.theme(linkColors, { ink: "#aaaaaa" }),
                wide: Token.theme(tagPad, { inline: "1rem" }),
              };
            },
          }),
        ).toEqual([]);
      }),
  );

  it.effect("takes one place that makes a group of Token.vars under two labels: a helper's", () =>
    Effect.gen(function* () {
      const tone = (label: "warm" | "cool") => Token.vars(label, { base: "#171717" });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => {
            const warm = tone("warm");

            return { warm, note: Look.make({ color: warm.base }) };
          },
          "/app/b.css.ts": () => {
            const cool = tone("cool");

            return { cool, faint: Token.theme(cool, { base: "#aaaaaa" }) };
          },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("allows equal constants under distinct labels and refuses a duplicate label", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/a.css.ts": () => ({ radius: Token.consts("radius", { sm: "4px" }) }),
          "/app/b.css.ts": () => ({ space: Token.consts("space", { sm: "4px" }) }),
        }),
      ).toEqual([]);

      const found = yield* failed({
        "/app/a.css.ts": () => ({ radius: Token.consts("radius", { sm: "4px" }) }),
        "/app/b.css.ts": () => ({ radius: Token.consts("radius", { sm: "4px" }) }),
      });

      expect(printed(found)).toContain("SC124 DuplicateGroup");
    }),
  );

  it.effect("takes one helper's group of one label made by two modules: one group", () =>
    Effect.gen(function* () {
      const tone = () => Token.vars("tone", { base: "#171717" });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({ tone: tone() }),
          "/app/b.css.ts": () => ({ tone: tone() }),
        }),
      ).toEqual([]);
    }),
  );

  // What made a group is part of it, and a default that reads a token is read by the token: two
  // tokens of one value may part under a theme.
  it.effect(
    "takes groups that differ only in their constructor, or in a token their defaults read",
    () =>
      Effect.gen(function* () {
        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/a.css.ts": () => {
              const ink = Token.vars("ink", { fg: "#171717" });
              const paint = Token.vars("paint", { fg: "#171717", bg: "#ffffff" });

              return {
                ink,
                paint,
                own: Token.local("own", { fg: "#171717" }),
                fromInk: Token.vars("tone", { base: ink.fg }),
                fromPaint: Token.vars("tone", { base: paint.fg }),
              };
            },
            "/app/b.css.ts": () => ({ fixed: Token.consts("own", { fg: "#171717" }) }),
          }),
        ).toEqual([]);
      }),
  );
});

describe("a theme of what a surface reads", () => {
  const app = (accent: "#0068d6" | "#9ab8de") => () => {
    const palette = Token.vars("checkPalette", {
      bg: "#ffffff",
      fg: "#171717",
      accent: "#0068d6",
    });

    const ground = Surface.ground("checkPaletteGround", { fill: palette.bg, ink: palette.fg });

    return {
      palette,
      ground,
      // A region of a dark page: its text is read on its fill, with its own colors.
      dark: Token.theme(palette, {
        bg: "#0a0a0a",
        fg: "#ededed",
        accent,
      }),
      link: Look.make({ color: palette.accent }),
    };
  };

  it.effect("rechecks a fixed focus ring when only the surface beneath it changes", () =>
    Effect.gen(function* () {
      const failures = yield* said({
        "/app/ring.css.ts": () => ({
          ...app("#9ab8de")(),
          ring: Focus.ring({ color: "#171717", width: "2px", gap: "2px" }),
        }),
      });

      expect(failures).toEqual([
        expect.stringMatching(
          /under the theme of checkPalette .*focus outline color #171717 .*over #0a0a0a/,
        ),
      ]);
    }),
  );

  it.effect("is read where it lies, jointly with the surface whose fill it themes", () =>
    Effect.gen(function* () {
      const refused = yield* said({ "/app/h.css.ts": app("#0068d6") });

      expect(refused).toHaveLength(1);
      expect(refused[0]).toMatch(
        /^SC112 LowContrast: h\.css\.ts link, light scheme, at rest, under the theme of checkPalette made at .+, on the surface checkPaletteGround in h\.css\.ts, #0a0a0a: text color checkPalette\.accent \(#0068d6\) on no fill of its own \(#0a0a0a\) is 3\.\d\d:1/,
      );

      expect(yield* said({ "/app/h.css.ts": app("#9ab8de") })).toEqual([]);
    }),
  );
});

describe("what a style module refuses of a statement when it runs", () => {
  const ground = () => Surface.ground("runGround", { fill: "#ffffff", ink: "#171717" });

  const answered = {
    fill: "#f4f4f4",
    ink: "#171717",
  } as const;

  it.each([
    [
      "a statement of contrast that is no value of Contrast",
      () => untyped(Look.make)({ contrast: "text" }),
      'InvalidValue Look.make: contrast: "text" is not taken. It takes Contrast.text, Contrast.mark, Contrast.nothing({ because }) or Contrast.inactive, or those by condition.',
    ],
    [
      "a list of surfaces with a look that is none",
      () => untyped(Look.make)({ on: ["raised"] }),
      'InvalidValue Look.make: on: ["raised"] is not taken. It takes a list of the surfaces the element lies on, each made by Surface.ground, Surface.make or Surface.own, or Surface.unknown alone, in a list or not.',
    ],
    [
      "Surface.unknown beside a surface",
      () => untyped(Look.make)({ on: [Surface.unknown, Surface.unknown] }),
      "InvalidValue Look.make: on: [a surface, a surface] is not taken. It takes a list of the surfaces the element lies on, each made by Surface.ground, Surface.make or Surface.own, or Surface.unknown alone, in a list or not.",
    ],
    [
      "no surface at all",
      () => untyped(Look.make)({ on: [] }),
      "InvalidValue Look.make: on: [] is not taken. It takes a list of the surfaces the element lies on, each made by Surface.ground, Surface.make or Surface.own, or Surface.unknown alone, in a list or not.",
    ],
    [
      "a theme of a ground, which Surface.make makes a surface of",
      () =>
        untyped(Token.theme)(Surface.ground("runThemed", { fill: "#ffffff", ink: "#171717" }), {
          fill: "#000000",
        }),
      "InvalidValue Token.theme(runThemed): a ground made by Surface.ground is not taken. A ground takes no theme: Surface.make(ground, { fill, ink }) makes a surface of it, and the build checks what lies on a surface against its fill.",
    ],
    [
      "a label not spelt as a name",
      () => untyped(Surface.own)({ label: "a-b", fill: "#ffffff", ink: "#171717" }),
      'InvalidValue Surface.own: label: "a-b" is not taken. A label is at most 256 letters and digits, a lowercase letter first.',
    ],
    [
      "two variants that state contrast for one row, and no compound",
      () =>
        untyped(Recipe.make)(Part.make("part", Part.noFacts), {
          base: Look.make({ color: "#171717" }),
          variants: {
            on: Recipe.flag(Look.make({ contrast: Contrast.mark })),
            off: Recipe.flag(Look.make({ contrast: Contrast.inactive })),
          },
        }),
      'Ambiguous Recipe.make: contrast: the variant "on" and the variant "off" can both hold and neither says more. One rule owns a key: say what the two draw together in a compound that names the variants of both.',
    ],
  ])("refuses %s", (_, run, sentence) => {
    expect(thrown(run)).toBe(sentence);
  });

  it("takes a statement in no class: a look's classes are its keys' alone", () => {
    const unread = Contrast.nothing({ because: "a grid of marks" });

    expect(classOf(Look.make({ display: "grid", contrast: unread }))).toBe(
      classOf(Look.make({ display: "grid" })),
    );
  });

  it("takes a surface's look as a look, and in an override, whose statements make no class", () => {
    const raised = Surface.make(ground(), { label: "kept", ...answered });
    const part = Part.make("part", Part.noFacts, { tokens: [ground()] });

    expect(Look.isLook(raised)).toBe(true);
    expect(Surface.isSurface(raised)).toBe(true);
    expect(classOf(Part.override(part, raised))).toBe(
      classOf(Part.override(part, Look.omit(raised, ["surface"]))),
    );
  });
});

// What a probe of a size's zoom sets beside its color, fill and size.
interface Zoomed {
  readonly fontSize?: string;
  readonly zoom?: number | string;
  readonly fontSizeAdjust?: number;
  readonly scale?: unknown;
  readonly transform?: unknown;
}

// What the first verification of the whole-app check found it passed or refused wrongly. Each
// pair is what Chromium, Firefox and WebKit draw (scratchpad/verify-b1-contrast/drawn.txt).
describe("what changes the colors besides a color and a fill", () => {
  // S4: drawn #171717 at 0.4 over white is 2.55:1. An opacity between 0 and 1 is read only on a
  // disabled element, or a decor, which holds no text.
  it.effect("refuses an opacity with no color between 0 and 1, and takes 0, 1 and a decor's", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({ faded: Look.make({ opacity: 0.4 }) }),
        }),
      ).toEqual([
        "SC114 Unresolved: a.css.ts faded, at rest: an opacity of .4 reads a fade of the text between 0 and 1, which the check takes only on a disabled element, so the build cannot know the ratio. State Contrast.inactive in this cell, or draw the text in a lighter color.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({
            hidden: Look.make({ opacity: { rest: 1, [Cond.checked]: 0 } }),
            scrim: Surface.decor({ fill: "#000000", opacity: 0.4 }),
          }),
        }),
      ).toEqual([]);
    }),
  );

  // S1: an image is a decor's, which holds no text: no look draws text over one.
  it.effect("takes an image on a decor alone", () =>
    Effect.gen(function* () {
      const image = Css.linearGradient("90deg", "#ffffff", "#eeeeee");

      expect(
        thrown(() => untyped(Look.make)({ color: "#171717", backgroundImage: image })),
      ).toMatch(
        /^InvalidValue Look\.make: the key "backgroundImage" is not taken\. It is written by a Surface/,
      );
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/b.css.ts": () => ({ banner: Surface.decor({ image }) }),
        }),
      ).toEqual([]);
    }),
  );

  // S5: contrast(0.2) draws #171717 on white at 1.87:1, screen at 1.00:1. A look takes neither.
  it("refuses a filter and a blend mode where text is drawn, and takes a shadow", () => {
    expect(thrown(() => untyped(Look.make)({ filter: Css.filter({ contrast: 0.2 }) }))).toMatch(
      /^InvalidValue Look\.make: filter: .* A filter, blend or mask changes the colors of text after they are checked: a look's filter is Css\.filter\(\{ dropShadow \}\)\. Draw it on a Surface\.decor\.$/,
    );
    expect(thrown(() => untyped(Look.make)({ mixBlendMode: "screen" }))).toBe(
      'InvalidValue Look.make: mixBlendMode: "screen" is not taken. A filter, blend or mask changes the colors of text after they are checked: a look\'s mixBlendMode is "normal". Draw it on a Surface.decor.',
    );
    expect(() =>
      Look.make({ filter: Css.filter({ dropShadow: { blur: "1px", color: "#000000" } }) }),
    ).not.toThrow();
    expect(() =>
      Surface.decor({ filter: Css.filter({ contrast: 0.2 }), mixBlend: "screen" }),
    ).not.toThrow();
  });
});

// Round b2 of the verification: each drawn in Chromium, Firefox and WebKit below the ratio, or
// above it where the build refused (scratchpad/verify-b2-contrast drawn.txt).
describe("what draws the fill elsewhere, or not at all", () => {
  // S6: white glyphs clipped to a black fill on the white page were read 1.00:1. Text clipped to a
  // background has no single color: Surface.textFill paints it in one.
  it.effect("refuses text clipped to its fill, and reads one painted by Surface.textFill", () =>
    Effect.gen(function* () {
      expect(thrown(() => untyped(Surface.decor)({ fill: "#000000", clip: "text" }))).toBe(
        'InvalidValue Surface.decor: clip: "text" is not taken. Text clipped to a background has no single color to check: Surface.textFill paints it in one.',
      );

      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": () => ({ clipped: Surface.textFill({ fill: "#ffffff" }) }),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: f\.css\.ts clipped, light scheme, at rest, on the surface checkGround in page\.css\.ts, #ffffff: text color #fff \(#ffffff\) on no fill of its own \(#ffffff\) is 1\.00:1/,
      );
    }),
  );

  // S6: the fill of an element of display: contents is computed and never painted.
  it.effect("refuses a surface drawn on an element of display: contents", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": () => ({
          contents: Look.merge(
            Surface.own({ label: "contrast20", fill: "#000000", ink: "#ffffff" }),
            Look.make({ display: { rest: "block", [Cond.active]: "contents" } }),
          ),
        }),
      });

      expect(refused).toContain(
        "SC114 Unresolved: f.css.ts contents, where display is contents: the fill of its surface contrast20 reads a fill no box paints: display: contents draws no box, so the build cannot know the ratio. Draw the surface on an element that has a box, or leave display: contents out of its cells.",
      );
    }),
  );

  // S14: Firefox draws a visited link's fill over the fill of the link that is not visited.
  it("refuses a visited fill: a look writes the text's color alone under :visited", () => {
    expect(
      thrown(() =>
        untyped(Surface.own)({
          label: "contrastVisited",
          fill: { rest: "transparent", [Cond.visited]: "#000000" },
          ink: "#171717",
        }),
      ),
    ).toMatch(/A browser draws only an opaque color on a visited link/);
    expect(() =>
      Look.make({ color: { rest: "#171717", [Cond.visited]: "#551a8b" } }),
    ).not.toThrow();
  });
});

// Round b3 of verification: frames the check did not read, each drawn at 1.16:1 or 1.56:1 in
// Chromium, Firefox and WebKit once the animation is over (scratchpad/verify-b3-contrast
// drawn.txt K1 to K7; verify-b3-rules framesAlternate). Round c2: two pale stops played once for
// an hour, and a pale stop held for half of each of 1000 runs, were taken where only the stops an
// animation holds were read (scratchpad/verify-c2-sound N3 to N5). Every stop is read now.
// What a probe of keyframes sets beside its color and fill.
interface Animated {
  readonly animationName: Loose;
  readonly animationDuration: Loose;
  readonly animationDirection?: string;
  readonly animationIterationCount?: number | string;
  readonly animationFillMode?: string;
  readonly animationDelay?: Loose;
  readonly animationPlayState?: Loose;
  readonly animationTimingFunction?: Loose;
  readonly animationTimeline?: Loose;
}

describe("the frames keyframes draw an element in", () => {
  const held = (fields: Animated) => () => ({
    // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
    label: untyped(Look.merge)(
      Surface.own({ label: "contrastHeld", fill: "#ffffff", ink: "#171717" }),
      looked({ ...fields }),
    ),
  });

  const verdict = (found: string | undefined): string =>
    /: (text color .*?) is (\d\.\d\d:1)/
      .exec(found ?? "")
      ?.slice(1)
      .join(" is ") ?? `${found}`;

  const pale = "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1";

  it.effect("reads every stop, whatever the fill mode, direction and count", () =>
    Effect.gen(function* () {
      const frames = { from: { color: "#eeeeee" }, to: { color: "#171717" } } as const;

      for (const fields of [
        {
          animationFillMode: "forwards",
          animationDirection: "alternate",
          animationIterationCount: 2,
        },
        { animationFillMode: "none" },
        { animationFillMode: "none", animationIterationCount: 1000 },
        { animationFillMode: "both", animationDirection: "alternate", animationIterationCount: 3 },
        { animationIterationCount: "infinite", animationTimingFunction: Css.steps(1, "jump-end") },
      ]) {
        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: Motion.keyframes(frames),
            animationDuration: "1s",
            ...fields,
          }),
        });

        expect(found).toContain("at the frame of 0% of its keyframes");
        expect(verdict(found)).toBe(pale);
      }

      // A stop at 60%, which a count of 0.6 ends on, and a stop the element's own color fills.
      const [onFrame] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({ "60%": { color: "#eeeeee" } }),
          animationDuration: "1s",
        }),
      });

      expect(onFrame).toContain("at the frame of 60% of its keyframes");
      expect(verdict(onFrame)).toBe(pale);

      // The label is gone at its last stop, played once and filled none: rgba(0, 0, 0, 0).
      const [gone] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({ to: { color: "transparent" } }),
          animationDuration: "1s",
        }),
      });

      expect(gone).toMatch(
        /^SC112 LowContrast: k\.css\.ts label, light scheme, at rest, at the frame of 100% of its keyframes: text color transparent \(#ffffff\) on backgroundColor #fff \(#ffffff\) is 1\.00:1/,
      );

      // A stop of its own color and a fade from 0 are drawn where text is read.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: Motion.keyframes({ from: { opacity: 0 }, to: { color: "#171717" } }),
            animationDuration: "200ms",
          }),
        }),
      ).toEqual([]);
    }),
  );

  // Round c3: black to white over #767676, half a run filled forwards, held the text at
  // rgb(205, 205, 205), 2.86:1, in Chromium, Firefox and WebKit, where both stops pass
  // (scratchpad/verify-c3-measure engine-held.mjs).
  it.effect("refuses a run that fills forwards and ends between two stops", () =>
    Effect.gen(function* () {
      const ended = (fields: Omit<Animated, "animationName" | "animationDuration">) =>
        said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": () => ({
            label: untyped(Look.merge)(
              Surface.own({ label: "contrastEnded", fill: "#767676", ink: "#000000" }),
              looked({
                animationName: Motion.keyframes({
                  from: { color: "#000000" },
                  to: { color: "#ffffff" },
                }),
                animationDuration: "1s",
                ...fields,
              }),
            ),
          }),
        });

      const [half] = yield* ended({ animationIterationCount: 0.5, animationFillMode: "forwards" });

      expect(half).toBe(
        "SC114 Unresolved: k.css.ts label, at rest: text color #000 on backgroundColor #767676, held by its keyframes reads an end between two frames, at 50% of its keyframes, which it holds by its fill, so the build cannot know the ratio. Start it at a stop, with a delay of 0s or more, and run it for 5 seconds or less, or draw it on a Surface.decor.",
      );

      // Backwards in its last run, a count of 1.25 ends at 75%; one that fills none, or ends on
      // a stop, holds no mix.
      const [reversed] = yield* ended({
        animationIterationCount: 1.25,
        animationDirection: "alternate",
        animationFillMode: "both",
      });

      expect(reversed).toContain("at 75% of its keyframes");
      expect(yield* ended({ animationIterationCount: 0.5, animationFillMode: "none" })).toEqual([]);
      expect(
        yield* ended({
          animationIterationCount: 2,
          animationDirection: "alternate",
          animationFillMode: "forwards",
        }),
      ).toEqual([]);
    }),
  );

  it.effect("reads an opacity and a fill of text in a stop", () =>
    Effect.gen(function* () {
      const [faded] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({ "50%": { opacity: 0.1 } }),
          animationDuration: "4s",
          animationIterationCount: "infinite",
        }),
      });

      expect(faded).toContain("at the frame of 50% of its keyframes");

      const [faint] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({ to: { opacity: 0.2 } }),
          animationDuration: "1s",
        }),
      });

      // Drawn at 1.56:1 in Chromium and Firefox and 1.53:1 in WebKit; 1.52:1 at worst rounding.
      expect(verdict(faint)).toBe(
        "text color #171717 (#d0d0d0) on backgroundColor #fff (#ffffff) is 1.52:1",
      );

      // The fill of text is drawn over the color, in the frame as on the element.
      const [filled] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({
            to: { WebkitTextFillColor: "#eeeeee", color: "#171717" },
          }),
          animationDuration: "1s",
        }),
      });

      expect(verdict(filled)).toBe(pale);
    }),
  );

  // Round keys1 P6: a row that sets no color of its own, on a region of #767676, held at #777777
  // by its keyframes, was drawn at 1.01:1 in Chromium, Firefox and WebKit and taken.
  it.effect("reads keyframes of a row with no color, fill or opacity of its own", () =>
    Effect.gen(function* () {
      const onBand = (frames: Fields[string]) => () => {
        const band = Surface.make(
          Surface.ground("contrastBandGround", { fill: "#ffffff", ink: "#000000" }),
          {
            label: "contrastBand",
            fill: "#767676",
            ink: "#000000",
          },
        );

        return {
          band,
          text: untyped(Look.merge)(
            Look.make({ display: "block", on: [band] }),
            animated({
              animationName: frames,
              animationDuration: "100ms",
              animationFillMode: "forwards",
            }),
          ),
        };
      };

      const [grey] = yield* said({
        "/app/k.css.ts": onBand(Motion.keyframes({ to: { color: "#777777" } })),
      });

      expect(grey).toMatch(
        /^SC112 LowContrast: k\.css\.ts text, light scheme, at rest, at the frame of 100% of its keyframes, on the surface contrastBand in k\.css\.ts, #767676: text color #777 \(#777777\) on no fill of its own \(#767676\) is 1\.01:1/,
      );

      // Keyframes of a turn alone draw the text in the colors of what it lies on.
      expect(
        yield* said({
          "/app/k.css.ts": onBand(
            Motion.keyframes({ to: { rotate: "10deg" } }, { reduced: "none" }),
          ),
        }),
      ).toEqual([]);
    }),
  );

  // Round keys1 P1, P1b: #000000 to #ffffff over #767676, each stop 4.5:1 or more, on a scroll
  // or a view timeline, measured 1.23:1 a quarter of the way and 2.86:1 half way in Chromium,
  // Firefox and WebKit.
  it.effect("refuses a scroll or a view timeline, which holds text between two stops", () =>
    Effect.gen(function* () {
      for (const timeline of [Css.scroll(), Css.view()]) {
        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": () => ({
            label: untyped(Look.merge)(
              Surface.own({ label: "contrastScrolled", fill: "#767676", ink: "#000000" }),
              looked({
                animationName: Motion.keyframes({
                  from: { color: "#000000" },
                  to: { color: "#ffffff" },
                }),
                animationDuration: "1s",
                animationTimeline: timeline,
                animationFillMode: "both",
              }),
            ),
          }),
        });

        expect(found).toMatch(
          /^SC114 Unresolved: k\.css\.ts label, at rest: text color #000 on backgroundColor #767676, held by its keyframes reads a timeline of (?:scroll|view)\(.*\), which holds it between two frames for as long as the page is scrolled there, so the build cannot know the ratio\. Run it on the document's clock, with no timeline\.$/,
        );
      }

      // Keyframes that set no key the check reads run on a scroll timeline freely.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: Motion.keyframes({ to: { rotate: "10deg" } }, { reduced: "none" }),
            animationDuration: "1s",
            animationTimeline: Css.scroll(),
          }),
        }),
      ).toEqual([]);
    }),
  );

  // Round keys2 F1: a run paused in a cell holds the frame it was paused at, which may be between
  // two stops for as long as the cell holds; a run that is running there is read as before.
  it.effect("refuses a run paused where it holds text, which holds it between two stops", () =>
    Effect.gen(function* () {
      const tint = () => Motion.keyframes({ from: { color: "#000000" }, to: { color: "#171717" } });

      for (const playState of ["paused", { rest: "running", [Cond.hover]: "paused" }] as const) {
        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: tint(),
            animationDuration: "1s",
            animationPlayState: playState,
          }),
        });

        expect(found).toContain(
          "held by its keyframes reads a play state of paused, which holds it between two frames for as long as it is paused",
        );
      }

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: tint(),
            animationDuration: "1s",
            animationPlayState: "running",
          }),
        }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses a stop that sets a key between two stops of another it reads", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: Motion.keyframes({ from: { opacity: 0 }, "50%": { color: "#171717" } }),
            animationDuration: "1s",
          }),
        }),
      ).toEqual([
        'SC114 Unresolved: k.css.ts label, at rest: text color #171717 on backgroundColor #fff, held by its keyframes reads a moment between two frames of "opacity", at 50% of an iteration, so the build cannot know the ratio. Start it at a stop, with a delay of 0s or more, and run it for 5 seconds or less, or draw it on a Surface.decor.',
      ]);
    }),
  );

  // A run of an hour draws the frames between two stops for minutes: transient only where a run
  // lasts 5 seconds or less (round c2 N3, N4).
  it.effect("refuses a run of more than 5 seconds, through a token too", () =>
    Effect.gen(function* () {
      const run = (lasts: "3600s" | "token") => () => {
        const span = Token.consts("contrastSpan", { long: "6s" });

        return held({
          animationName: Motion.keyframes({ from: { opacity: 0 } }),
          animationDuration: lasts === "token" ? span.long : lasts,
        })();
      };

      for (const lasts of ["3600s", "token"] as const) {
        const found = yield* said({ "/app/page.css.ts": page, "/app/k.css.ts": run(lasts) });

        expect(found.join("\n")).toMatch(
          /held by its keyframes reads the frames between two stops, drawn for (?:3600s|6s), more than 5 seconds/,
        );
      }
    }),
  );

  it.effect("refuses a negative delay, literal or not, which starts it between two stops", () =>
    Effect.gen(function* () {
      const found = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes({ "50%": { color: "#eeeeee" } }),
          animationDuration: "1s",
          animationDelay: "-0.5s",
          animationPlayState: "paused",
        }),
      });

      expect(found.join("\n")).toContain(
        "held by its keyframes reads a negative delay, which starts it between two frames",
      );

      // A decor holds no text: its frame between stops is read by no one.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": () => ({
            label: Look.merge(
              Surface.decor({ fill: "#000000" }),
              animated({
                animationName: Motion.keyframes({ "50%": { opacity: 0.5 } }),
                animationDuration: "1s",
                animationDelay: "-0.5s",
              }),
            ),
          }),
        }),
      ).toEqual([]);

      // Round c2: a token of -500ms and Css.minus were taken, drawn at about 0.5 opacity. A delay
      // is a time literal now, which Motion.animate holds when the module runs.
      for (const delay of [
        Token.consts("contrastBack", { by: "-500ms" }).by,
        Css.minus("0s", "500ms"),
      ]) {
        expect(
          thrown(() =>
            untyped(Motion.animate)(Motion.keyframes({ from: { opacity: 0 } }), {
              duration: "1s",
              delay,
            }),
          ),
        ).toMatch(
          /^InvalidValue Motion\.animate: delay: .* is not taken\. A delay is a time literal/,
        );
      }
    }),
  );

  // Round c3 (verify-c3-measure mutations): a delay and a duration the build cannot evaluate, a
  // custom function's result, were held by no test; nor keyframes of a key that moves started
  // part way by a negative delay, which `readTimeline` reads where no stop sets a key of text.
  it.effect("refuses a delay or a duration it cannot evaluate, and a move started part way", () =>
    Effect.gen(function* () {
      const unread = () => {
        const passes = CustomFunction.make({ t: "time" }, "time", (p) => p.t);

        return held({
          animationName: Motion.keyframes({ from: { opacity: 0 } }),
          animationDuration: CustomFunction.call(passes, { t: "500ms" }),
        })();
      };

      // A delay is a time literal, which Motion.animate holds when the module runs; a duration
      // is the build's to evaluate.
      expect(
        thrown(() =>
          untyped(Motion.animate)(Motion.keyframes({ from: { opacity: 0 } }), {
            duration: "1s",
            delay: CustomFunction.call(
              CustomFunction.make({ t: "time" }, "time", (p) => p.t),
              {
                t: "500ms",
              },
            ),
          }),
        ),
      ).toMatch(
        /^InvalidValue Motion\.animate: delay: .* is not taken\. A delay is a time literal/,
      );

      const lasting = yield* said({ "/app/page.css.ts": page, "/app/k.css.ts": unread });

      expect(lasting.join("\n")).toContain(
        "held by its keyframes reads the frames between two stops, drawn for a duration the build cannot evaluate",
      );

      const moved = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Motion.keyframes(
            { from: { translate: Css.xy(0, "4px") } },
            { reduced: "none" },
          ),
          animationDuration: "1s",
          animationDelay: "-0.5s",
        }),
      });

      expect(moved).toEqual([
        "SC114 Unresolved: k.css.ts label, where it is animated: an animation started part way through by a negative delay reads the frame it holds between two stops, paused or not, which the check does not read, so the build cannot know the ratio. Start it at a stop, with a delay of 0s or more, or draw it on a Surface.decor.",
      ]);
    }),
  );
});

describe("an opacity and a size under a theme", () => {
  // S4: an opacity through a token was read in each theme of it, a theme at a time; a look's
  // opacity is a number now, and a decor's any.
  it("refuses an opacity through a token, and a decor takes one", () => {
    const fx = Token.vars("fx10", { fade: 1 });

    expect(thrown(() => untyped(Look.make)({ color: "#171717", opacity: fx.fade }))).toMatch(
      /^InvalidValue Look\.make: opacity: .* is not taken\. An opacity is a number literal/,
    );
    expect(() => Surface.decor({ fill: "#000000", opacity: fx.fade })).not.toThrow();
  });

  it.effect("reads text zoomed below its size as the size it is drawn", () =>
    Effect.gen(function* () {
      const sized = (fields: Zoomed) => () => ({
        // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
        small: untyped(Look.merge)(
          Surface.own({ label: "contrastZoomed", fill: "#ffffff", ink: "#848484" }),
          Contrast.large({ fontSize: size("24px") }),
          ...(Object.keys(fields).length === 0 ? [] : [untyped(Look.make)(fields)]),
        ),
      });

      // 24px at a zoom of 0.5 is drawn 12px high: 3.74:1 is too little. A scale of 0.5 draws its
      // box 14px high in Chromium and WebKit and 12.5px in Firefox (scratchpad/verify-b3-contrast
      // S1); a transform the build does not read is no factor it knows.
      for (const fields of [
        { zoom: 0.5 },
        { zoom: "50%" },
        { fontSizeAdjust: 0.3 },
        { scale: 0.5 },
        { scale: Css.factors(1, 0.5) },
        { transform: Css.transform({ scale: 0.5 }) },
        { transform: Css.transform({ translateX: "4px" }, { scaleY: 0.5 }) },
        { transform: Css.transform({ matrix: [0.5, 0, 0, 0.5, 0, 0] }) },
        { transform: Css.transform({ skewX: "10deg" }) },
        // Round c1 C3: a turn in depth drew a 24px heading 10.3px high in all three engines.
        { rotate: Css.turned("x", "70deg") },
      ]) {
        const found = yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": sized(fields) });

        expect(found.join("\n")).toMatch(
          /SC114 Unresolved: f\.css\.ts small, .*Contrast\.large reads whether the text is large here/,
        );
        expect(found.join("\n")).toMatch(/text needs 4\.5:1/);
      }

      // 24px drawn at 24px, at a zoom of 2, and turned in the plane are large.
      for (const fields of [
        {},
        { zoom: 1 },
        { zoom: 2 },
        { scale: 1 },
        { transform: Css.transform({ translate: ["4px", "2px"] }, { rotate: "45deg" }) },
        { transform: Css.transform({ scale: 2 }) },
      ]) {
        expect(yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": sized(fields) })).toEqual(
          [],
        );
      }
    }),
  );
});

describe("the scheme an element holds", () => {
  const night = () => {
    const ground = Surface.ground("schemeGround", {
      fill: Css.lightDark("#ffffff", "#0a0a0a"),
      ink: Css.lightDark("#171717", "#ededed"),
    });

    return { ground };
  };

  // S3: one scheme held with no fill was drawn on a light page, #ededed on white at 1.17:1. A
  // scheme is a surface's: the page's, or a region's of an opaque fill.
  it("refuses a scheme a look holds, and takes a region's", () => {
    expect(thrown(() => untyped(Look.make)({ colorScheme: "dark", color: "#ededed" }))).toBe(
      'InvalidValue Look.make: the key "colorScheme" is not taken. It is written by Surface.page or Surface.make with scheme, so the build reads the region in the scheme it draws.',
    );

    const { ground } = night();

    expect(() =>
      Surface.make(ground, {
        label: "nightRegion",
        fill: "#0b1220",
        ink: "#ededed",
        scheme: "dark",
      }),
    ).not.toThrow();
  });

  it.effect("reads what lies on a surface of one scheme in that scheme alone", () =>
    Effect.gen(function* () {
      const region = (fill: string) => () => {
        const { ground } = night();

        // SAFETY: an opaque hex color of a fill, which `Surface.make` reads again.
        const band: Surface.Any = untyped(Surface.make)(ground, {
          label: "band",
          fill,
          ink: Css.lightDark("#171717", "#ededed"),
          scheme: "dark",
        });

        return {
          ground,
          band,
          muted: Look.make({ on: [band], color: Css.lightDark("#5c5c5c", "#a1a1a1") }),
        };
      };

      // The light value of the ink is never drawn on the band: a dark fill is read in dark.
      expect(yield* said({ "/app/page.css.ts": region("#1c1b22") })).toEqual([]);

      const [found] = yield* said({ "/app/page.css.ts": region("#6b6b6b") });

      expect(found).toMatch(
        /^SC112 LowContrast: page\.css\.ts muted, dark scheme, at rest, on the surface band in page\.css\.ts, #6b6b6b: text color light-dark\(#5c5c5c,#a1a1a1\) \(#a1a1a1\) on no fill of its own \(#6b6b6b\) is 2\.\d\d:1/,
      );
    }),
  );

  // `<html>` holds one scheme, and a region is a surface of the other, as the READMEs write
  // them: `<html>` lies on no region (scratchpad/verify-b2-author p1, p8).
  it.effect(
    "reads the page's own look on its ground alone, beside a surface of another scheme",
    () =>
      Effect.gen(function* () {
        const light = () => {
          const { ground } = night();

          return {
            ground,
            html: Surface.page(ground, { scheme: "light" }),
            region: Surface.make(ground, {
              label: "region",
              fill: "#0b1220",
              ink: "#e5e7eb",
              scheme: "dark",
            }),
          };
        };

        const dark = () => {
          const { ground } = night();

          return {
            ground,
            html: Surface.page(ground, { scheme: "dark" }),
            region: Surface.make(ground, {
              label: "region",
              fill: "#f4f4f4",
              ink: "#171717",
              scheme: "light",
            }),
          };
        };

        // Read on the region, the light page was 1.04:1 and the dark one 1.17:1.
        expect(yield* said({ "/app/page.css.ts": light })).toEqual([]);
        expect(yield* said({ "/app/page.css.ts": dark })).toEqual([]);
      }),
  );

  it.effect("still holds the page's ink to its ground, and another element to each surface", () =>
    Effect.gen(function* () {
      const faint = () => {
        const ground = Surface.ground("faintGround", { fill: "#ffffff", ink: "#aaaaaa" });

        return { ground, html: Surface.page(ground) };
      };

      // The ground is held to its own pair, and `<html>` on it.
      expect(yield* said({ "/app/page.css.ts": faint })).toEqual([
        "SC112 LowContrast: the surface faintGround in page.css.ts, light scheme, at rest: its ink faintGround.ink (#aaaaaa) over its fill faintGround.fill (#ffffff) is 2.32:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
        "SC112 LowContrast: page.css.ts html, light scheme, at rest, on the surface faintGround in page.css.ts, #ffffff: text color faintGround.ink (#aaaaaa) on backgroundColor faintGround.fill (#ffffff) is 2.32:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface faintGround in page.css.ts, #ffffff. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);

      // An element that paints the ground's fill under an ink of its own lies on the region,
      // whose fill the token is there: #171717 on #0b1220.
      const card = () => {
        const { ground } = night();

        return {
          ground,
          // SAFETY: an opaque hex color of a fill, which `Surface.make` reads again.
          region: untyped(Surface.make)(ground, {
            label: "cardRegion",
            fill: "#0b1220",
            ink: "#e5e7eb",
            scheme: "dark",
          }),
          card: Surface.own({ label: "contrast27", fill: ground.fill, ink: "#171717" }),
        };
      };

      const [found] = yield* said({ "/app/page.css.ts": card });

      expect(found).toMatch(
        /^SC112 LowContrast: page\.css\.ts card, dark scheme, at rest, on the surface schemeGround in page\.css\.ts, #0a0a0a: .* is 1\.10:1 .*on the surface cardRegion in page\.css\.ts, #0b1220/,
      );
    }),
  );

  it("makes a surface's look hold its scheme, and refuses a word that is none", () => {
    const ground = Surface.ground("schemeWordGround", { fill: "#000000", ink: "#ffffff" });

    const dark = Surface.make(ground, {
      label: "darkWord",
      fill: "#101010",
      ink: "#ffffff",
      scheme: "dark",
    });

    const page = classOf(Surface.page(ground)).split(" ");

    const scheme = classOf(Surface.page(ground, { scheme: "dark" }))
      .split(" ")
      .find((name) => !page.includes(name));

    expect(scheme).toBeDefined();
    expect(classOf(dark)).toContain(scheme);
    expect(
      thrown(() =>
        untyped(Surface.make)(ground, {
          label: "dimWord",
          fill: "#101010",
          ink: "#fff",
          scheme: "dim",
        }),
      ),
    ).toBe(
      'InvalidValue Surface.make: scheme: "dim" is not taken. It takes "light" or "dark": the one scheme the surface draws in.',
    );
  });
});

describe("Surface.unknown", () => {
  it.effect("reads a fill that lets it show over the grey nearest the ink", () =>
    Effect.gen(function* () {
      // Drawn over a #777 photo: 1.01:1. Over black and white alone it read 4.62 and 4.54.
      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/d.css.ts": () => ({ caption: Look.make({ on: Surface.unknown, color: "#767676" }) }),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: d\.css\.ts caption, light scheme, at rest, on Surface\.unknown, over #767676: text color #767676 \(#767676\) on no fill of its own \(#767676\) is 1\.00:1/,
      );

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/d.css.ts": () => ({
            caption: Look.merge(
              Surface.own({ label: "contrast34", fill: "#000000", ink: "#ffffff" }),
              Look.make({ on: Surface.unknown }),
            ),
          }),
        }),
      ).toEqual([]);
    }),
  );
});

describe("a placeholder, forced colors and a caller's override", () => {
  it.effect(
    "refuses a placeholder colored in some cells alone: the engine's grey is elsewhere",
    () =>
      Effect.gen(function* () {
        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/t.css.ts": () => ({
            field: Look.merge(
              Surface.own({ label: "contrast41", fill: "#ffffff", ink: "#171717" }),
              Look.make({ "::placeholder": { color: { [Cond.minWidth("48rem")]: "#5c5c5c" } } }),
            ),
          }),
        });

        expect(found).toBe(
          "SC114 Unresolved: t.css.ts field, light scheme, at rest: ::placeholder text on its element's backgroundColor #fff reads the engine's own grey, which WebKit draws at 2.35:1 on white: no branch of the placeholder's color holds here, so the build cannot know the ratio. Give ::placeholder a color that holds in every cell: a value at rest.",
        );
      }),
  );

  it.effect("reads a theme an exported override makes, for every element that reads it", () =>
    Effect.gen(function* () {
      const themed = (base: string) => () => {
        const tone = Token.vars("overrideTone", { base: "#0068d6", on: "#ffffff" });
        const root = Part.make("root", Part.noFacts, { tokens: [tone] });

        return {
          tone,
          button: Recipe.make(root, {
            base: Surface.own({ label: "contrast48", fill: tone.base, ink: tone.on }),
          }),
          // SAFETY: a hex color of the tone's base, which `Token.theme` reads again.
          pale: Part.override(root, untyped(Token.theme)(tone, { base, on: "#ffffff" })),
        };
      };

      const [found] = yield* said({ "/app/page.css.ts": page, "/app/b.css.ts": themed("#9ec5f0") });

      expect(found).toMatch(
        /^SC112 LowContrast: b\.css\.ts button, light scheme, at rest, under the theme of overrideTone made at .+: text color overrideTone\.on \(#ffffff\) on backgroundColor overrideTone\.base \(#9ec5f0\) is 1\.79:1/,
      );

      expect(yield* said({ "/app/page.css.ts": page, "/app/b.css.ts": themed("#0050a8") })).toEqual(
        [],
      );
    }),
  );
});

describe("large text", () => {
  // S8: large text is a statement, Contrast.large, of a size the check reads.
  const heading = (large: () => Look.Any) => () => ({
    h: untyped(Look.merge)(
      Surface.own({ label: "contrastRow1", fill: "#ffffff", ink: "#848484" }),
      large(),
    ),
  });

  it.effect("takes 3:1 where Contrast.large states a size of at least 24px, or 18.67px bold", () =>
    Effect.gen(function* () {
      for (const large of [
        () => Contrast.large({ fontSize: size("1.5rem") }),
        () => Contrast.large({ fontSize: size("18pt") }),
        () => Contrast.large({ fontSize: size("24px") }),
        () => Contrast.large({ fontSize: size("14pt"), fontWeight: 700 }),
        // Round c2: the statement's own boundary, a fluid size whose least is large, and a
        // quarter turn, which draws the text at its size.
        () => Contrast.large({ fontSize: size("18.67px"), fontWeight: 700 }),
        () => Contrast.large({ fontSize: size("1.17rem"), fontWeight: 700 }),
        () =>
          Contrast.large({
            fontSize: TypeScale.make({ h: Css.fluid("1.5rem", Css.plus("1rem", "3vw"), "3.5rem") })
              .h,
          }),
        () =>
          Look.merge(Contrast.large({ fontSize: size("1.5rem") }), Look.make({ rotate: "90deg" })),
        // Round c3: x-large, 24px at the user's size.
        () => Contrast.large({ fontSize: TypeScale.make({ heading: "x-large" }).heading }),
      ]) {
        expect(yield* said({ "/app/page.css.ts": page, "/app/i.css.ts": heading(large) })).toEqual(
          [],
        );
      }
    }),
  );

  // Round c2: the build's weight of 700 for bold large text was taken out with no test failing.
  it.effect("refuses bold large text whose weight another look draws at 400", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts);

      const found = yield* said({
        "/app/page.css.ts": page,
        "/app/i.css.ts": () => ({
          h: Recipe.make(part, {
            base: Look.merge(
              Surface.own({ label: "contrastBold", fill: "#ffffff", ink: "#848484" }),
              Contrast.large({ fontSize: size("19px"), fontWeight: 700 }),
            ),
            variants: { plain: Recipe.flag(Look.make({ fontWeight: 400 })) },
          }),
        }),
      });

      expect(found.join("\n")).toMatch(
        /SC114 Unresolved: i\.css\.ts h \{ plain: true \}.*Contrast\.large/,
      );
    }),
  );

  it.effect("holds text of no statement to 4.5:1, at any size", () =>
    Effect.gen(function* () {
      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/i.css.ts": heading(() => Look.make({ fontSize: size("3rem"), fontWeight: 700 })),
      });

      expect(found).toMatch(/is 3\.74:1 at worst rounding; text needs 4\.5:1/);
    }),
  );

  it("refuses a size below large, or one the check cannot read, when the module runs", () => {
    const large = untyped(Contrast.large);

    expect(thrown(() => large({ fontSize: size("18.66px"), fontWeight: 700 }))).toMatch(
      /^InvalidValue Contrast\.large: fontSize: a size of a type scale, 18\.66px is not taken\. Contrast\.large needs a text size of at least 24px/,
    );
    expect(thrown(() => large({ fontSize: size("1.4rem") }))).toMatch(
      /^InvalidValue Contrast\.large/,
    );
    expect(thrown(() => large({ fontSize: size("1.2rem"), fontWeight: 600 }))).toMatch(
      /^InvalidValue Contrast\.large: fontSize/,
    );
    expect(thrown(() => large({ fontSize: size("1.5rem"), fontWeight: 5000 }))).toBe(
      "InvalidValue Contrast.large: fontWeight: 5000 is not taken. It takes a weight from 1 to 1000, or is left out.",
    );
    // Round c2: the types refuse a size JavaScript prints another way, and the run did too: a
    // type scale holds every size to it now.
    expect(thrown(() => size("1.50rem"))).toMatch(
      /^InvalidValue TypeScale\.make: value: "1\.50rem"/,
    );
    expect(
      thrown(() =>
        large({
          fontSize: TypeScale.make({ s: Css.fluid("1rem", Css.plus("1rem", "3vw"), "2.5rem") }).s,
        }),
      ),
    ).toMatch(/^InvalidValue Contrast\.large/);
    expect(thrown(() => large({ fontSize: TypeScale.make({ s: "large" }).s }))).toMatch(
      /^InvalidValue Contrast\.large/,
    );
    // Round gemini1: 24px and more is large at any weight.
    expect(() => large({ fontSize: size("2rem"), fontWeight: 600 })).not.toThrow();
  });

  it.effect("refuses the statement where another look draws the text smaller", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts);

      const found = yield* said({
        "/app/page.css.ts": page,
        "/app/i.css.ts": () => ({
          h: Recipe.make(part, {
            base: Look.merge(
              Surface.own({ label: "contrastRow2", fill: "#ffffff", ink: "#848484" }),
              Contrast.large({ fontSize: size("1.5rem") }),
            ),
            variants: { small: Recipe.flag(Look.make({ fontSize: size("1rem") })) },
          }),
        }),
      });

      expect(found.join("\n")).toMatch(/Contrast\.large reads whether the text is large here/);
    }),
  );
});

describe("a ring of focus a Focus constructor draws (F2, F3, F4, F6)", () => {
  // A light page with a dark region on it, and a highlighted item of a list, as the probes had.
  const pages = () => {
    const ground = Surface.ground("ringsGround", { fill: "#ffffff", ink: "#171717" });

    return {
      ground,
      dark: Surface.make(ground, { label: "ringsDark", fill: "#111111", ink: "#ffffff" }),
    };
  };

  const control = (name: string, ring: () => Look.Any) => () => ({
    ...pages(),
    control: untyped(Look.merge)(
      untyped(Surface.own)({ label: name, fill: "#ffffff", ink: "#171717" }),
      ring(),
    ),
  });

  const said_ = (files: Readonly<Record<string, () => object>>) =>
    said({ "/app/r.css.ts": Object.values(files)[0] ?? page });

  it.effect(
    "holds a ring outside the box to 3:1 against every region it may lie on, in each scheme",
    () =>
      Effect.gen(function* () {
        // b1: a ring at 1.23:1 passed; b3: the ring of a style set at rest was not read.
        const [low] = yield* said_({
          a: control("ringsLow", () => Focus.ring({ color: "#e5e5e5", width: "2px", gap: "2px" })),
        });

        expect(low).toMatch(
          /^SC112 LowContrast: r\.css\.ts control, light scheme, under :focus-visible, on the surface ringsGround in r\.css\.ts, #ffffff: focus outline color #e5e5e5 \(#e5e5e5\) over #ffffff is 1\.25:1 at worst rounding; a focus indicator needs 3:1 against what is next to it \(WCAG 2\.2 1\.4\.11\)\. .*Change the ring's color, theme it on that surface, or give it a halo 9:1 from it \(WCAG technique C40\)\.$/,
        );

        // #0068d6 is 5.2:1 on white and 3.4:1 on #111111.
        expect(
          yield* said_({
            a: control("ringsBlue", () =>
              Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" }),
            ),
          }),
        ).toEqual([]);

        // On the dark region it is 2.1:1.
        const [dark] = yield* said_({
          a: control("ringsNavy", () => Focus.ring({ color: "#0050a8", width: "2px", gap: "2px" })),
        });

        expect(dark).toMatch(
          /on the surface ringsDark in r.css.ts, #111111: focus outline color #0050a8/,
        );
      }),
  );

  it.effect("holds a ring of no gap against the element's own fill too", () =>
    Effect.gen(function* () {
      const gapless = (fill: string) => () => ({
        ...pages(),
        control: Look.merge(
          untyped(Surface.own)({ label: "ringsOwn", fill, ink: "#171717" }),
          Look.make({ on: Surface.unknown }),
          Focus.ring({ color: "#0b0b0b", halo: "#ffffff", width: "2px", gap: "0px" }),
        ),
      });

      expect(yield* said_({ a: gapless("#ffffff") })).toEqual([]);

      const own = () => ({
        ...pages(),
        control: Look.merge(
          Surface.own({ label: "ringsOwnFill", fill: "#2f6fd6", ink: "#ffffff" }),
          Focus.ring({ color: "#1f5fc6", width: "2px", gap: "0px" }),
        ),
      });

      const [found] = yield* said_({ a: own });

      expect(found).toMatch(/against its own backgroundColor #2f6fd6/);
    }),
  );

  it.effect(
    "holds a ring inside the box against the element's own fill in each of its states",
    () =>
      Effect.gen(function* () {
        const inside = (hover: string) => () => ({
          ...pages(),
          item: Look.merge(
            // A mark with no text: the ring alone is read.
            untyped(Surface.own)({
              label: "ringsItem",
              fill: { rest: "#ffffff", [Cond.hover]: hover },
              ink: "#171717",
              contrast: Contrast.nothing({ because: "a mark with no text" }),
            }),
            Focus.inside({ color: "#0068d6", width: "2px" }),
          ),
        });

        expect(yield* said_({ a: inside("#f0f0f0") })).toEqual([]);

        const [found] = yield* said_({ a: inside("#0050a8") });

        expect(found).toMatch(
          /^SC112 LowContrast: r\.css\.ts item, light scheme, under :focus-visible and :hover, inside its own backgroundColor #0050a8: focus outline color #0068d6 \(#0068d6\) over #0050a8 is 1\.\d\d:1/,
        );
      }),
  );

  it.effect("refuses a ring whose color is not opaque once evaluated", () =>
    Effect.gen(function* () {
      // b2, b3: a clear ring through a token's theme and a mix toward transparent.
      const clear = () => {
        const ring = Token.vars("ringsClear", { ring: "#0068d6" });

        return {
          ...pages(),
          ring,
          clear: Token.theme(ring, { ring: Css.mix("#0068d6", 0, "transparent") }),
          control: Look.merge(
            Surface.own({ label: "ringsClearRow", fill: "#ffffff", ink: "#171717" }),
            Focus.ring({ color: ring.ring, width: "2px", gap: "2px" }),
          ),
        };
      };

      const [found] = yield* said_({ a: clear });

      expect(found).toMatch(
        /^SC112 LowContrast: r\.css\.ts control, light scheme, under :focus-visible, under the theme of ringsClear .*: focus outline color ringsClear\.ring \(color-mix\(in oklab,#0068d6 0%,transparent\)\) is not opaque: a focus ring's color must be opaque, Chromium draws no ring in a clear one \(WCAG 2\.2 2\.4\.7\)\./,
      );
    }),
  );

  it.effect(
    "refuses a ring of one color on Surface.unknown, and takes one of two colors 9:1 apart",
    () =>
      Effect.gen(function* () {
        const onPhoto = (ring: () => Look.Any) => () => ({
          ...pages(),
          control: untyped(Look.merge)(
            Surface.own({ label: "ringsPhoto", fill: "#ffffff", ink: "#171717" }),
            Look.make({ on: Surface.unknown }),
            ring(),
          ),
        });

        const [one] = yield* said_({
          a: onPhoto(() => Focus.ring({ color: "#767676", width: "2px", gap: "2px" })),
        });

        expect(one).toMatch(
          /^SC114 Unresolved: r\.css\.ts control, light scheme, under :focus-visible, on Surface\.unknown: focus outline color #767676 reads what it lies on, Surface\.unknown: a ring of one color is 3:1 from no color of every backdrop, so the build cannot know the ratio\. Give the ring a halo 9:1 from its color, Focus\.ring\(\{ color, halo, \.\.\. \}\), which is seen over any backdrop \(WCAG technique C40\)\.$/,
        );

        // b3 FR: a ring of two colors was refused; #0b0b0b in #ffffff is 19.6:1.
        expect(
          yield* said_({
            a: onPhoto(() =>
              Focus.ring({ color: "#0b0b0b", halo: "#ffffff", width: "2px", gap: "2px" }),
            ),
          }),
        ).toEqual([]);

        const [near] = yield* said_({
          a: onPhoto(() =>
            Focus.ring({ color: "#0068d6", halo: "#ffffff", width: "2px", gap: "2px" }),
          ),
        });

        expect(near).toMatch(
          /beside its halo #fff is 5\.\d\d:1 at worst rounding; a ring of two colors holds them 9:1 apart/,
        );
      }),
  );

  it.effect(
    "refuses a ring outside the box under forced colors on a surface not drawn on Canvas (F4)",
    () =>
      Effect.gen(function* () {
        // b3: a HighlightText ring on Canvas; the re-probe: an outline outside a highlighted item is
        // drawn in its own forced text, white on the white Canvas. Focus.ring draws CanvasText there.
        const highlighted = (ring: () => Look.Any) => () => {
          const ground = Surface.ground("ringsForcedGround", { fill: "#ffffff", ink: "#171717" });

          const item = Surface.make(ground, {
            label: "ringsHighlighted",
            fill: "#eeeeee",
            ink: "#171717",
            forced: Forced.pair("highlight"),
          });

          return {
            ground,
            item,
            // Its own fill is a pair, as an author's fill inside the item would be drawn white on
            // white in Firefox (X3).
            mark: untyped(Look.merge)(
              Surface.own({
                label: "ringsMark",
                fill: "#ffffff",
                ink: "#171717",
                forced: Forced.pair("highlight"),
              }),
              Look.make({ on: [item] }),
              ring(),
            ),
          };
        };

        const [found] = yield* said_({
          a: highlighted(() => Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" })),
        });

        expect(found).toMatch(
          /^SC112 LowContrast: r\.css\.ts mark, under :focus-visible and @media \(forced-colors: active\), on the surface ringsHighlighted in r\.css\.ts, Highlight: focus outline color CanvasText over Highlight is 1\.85:1 at worst in a palette of the user's that forced colors draw: no ring is seen \(WCAG 2\.2 2\.4\.7, 1\.4\.11\)\. Under forced colors this ring is drawn in CanvasText outside the box: draw it with Focus\.inside, in the text of the pair its element's fill is drawn in\.$/,
        );

        // Inside the box the ring lies on the item's own Highlight: in its pair's text it is seen,
        // and in CanvasText, the default, it is not.
        expect(
          yield* said_({
            a: highlighted(() =>
              Focus.inside({ color: "#0068d6", width: "2px", forced: "HighlightText" }),
            ),
          }),
        ).toEqual([]);

        const [inside] = yield* said_({
          a: highlighted(() => Focus.inside({ color: "#0068d6", width: "2px" })),
        });

        expect(inside).toMatch(
          /^SC112 LowContrast: r\.css\.ts mark, under :focus-visible and @media \(forced-colors: active\), inside its own backgroundColor Highlight: focus outline color CanvasText over Highlight is 1\.85:1/,
        );
      }),
  );

  it.effect("refuses a ring outside the box that the element's own clip or mask cuts (F6)", () =>
    Effect.gen(function* () {
      const clipped = (ring: () => Look.Any) => () => ({
        ...pages(),
        control: untyped(Look.merge)(
          Surface.own({ label: "ringsClipped", fill: "#ffffff", ink: "#171717" }),
          Look.make({ clipPath: Css.inset("0px") }),
          ring(),
        ),
      });

      const [found] = yield* said_({
        a: clipped(() => Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" })),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: r\.css\.ts control, under :focus-visible: focus outline color #0068d6 outside a box clipped by clipPath inset\(0px\) is not drawn: a clip or a mask of the element cuts its own focus ring \(WCAG 2\.2 2\.4\.7\)\. clipPath clips this element's own focus ring: draw it with Focus\.inside, and the clip on a child\.$/,
      );

      // Round c1 F2: an inset clip hid an inside ring in all three engines.
      const [inside] = yield* said_({
        a: clipped(() => Focus.inside({ color: "#0068d6", width: "2px" })),
      });

      expect(inside).toMatch(
        /^SC112 LowContrast: r\.css\.ts control, under :focus-visible: focus outline color #0068d6 inside a box clipped by clipPath inset\(0px\) is not drawn: .* put the clip on a child, or state Focus\.waived\(\{ because \}\)\.$/,
      );

      // A mask alone cuts it too: round c2 found the check of a mask taken out with no test failing.
      const [masked] = yield* said_({
        a: () => ({
          ...pages(),
          control: untyped(Look.merge)(
            Surface.own({ label: "ringsMasked", fill: "#ffffff", ink: "#171717" }),
            Surface.mask({
              because: "a probe of a ring a mask cuts",
              image: Css.linearGradient("right", "#000000", "transparent"),
            }),
            Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" }),
          ),
        }),
      });

      expect(masked).toMatch(
        /outside a box masked by maskImage linear-gradient\(.*\) is not drawn/,
      );

      // Round leftovers1: Surface.scrollFade's mask, which keyframes along the scroll draw, cut the
      // sides of a ring outside the box in Chromium and Firefox and the whole ring in WebKit. It is
      // refused in each cell where the fade runs, and taken under reduced motion, where none does.
      const faded = (ring: () => Look.Any) => () => ({
        ...pages(),
        control: untyped(Look.merge)(
          Surface.own({ label: "ringsFaded", fill: "#ffffff", ink: "#171717" }),
          Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
          ring(),
        ),
      });

      for (const [ring, side] of [
        [() => Focus.ring({ color: "#0068d6", width: "3px", gap: "2px" }), "outside"],
        [() => Focus.inside({ color: "#0068d6", width: "2px" }), "inside"],
      ] as const) {
        const cut = yield* said_({ a: faded(ring) });

        expect(cut).toHaveLength(1);

        for (const found of cut) {
          expect(found).toMatch(
            new RegExp(
              `^SC112 LowContrast: r\\.css\\.ts control, under :focus-visible and @supports:animationTimeline:scroll: focus outline color #0068d6 ${side} a box masked by a mask of Surface\\.scrollFade, along its scroll is not drawn: a clip or a mask of the element cuts its own focus ring \\(WCAG 2\\.2 2\\.4\\.7\\)\\. It fails 1 more time besides: the element, under :dir\\(rtl\\) and :focus-visible and @supports:animationTimeline:scroll\\. A mask cuts the element's own focus ring, outside the box and inside it \\(WebKit clips a mask to the border box\\): draw the ring on a container around it with Focus\\.within, and this element with Focus\\.delegated\\.$`,
            ),
          );
          expect(found).not.toContain("prefers-reduced-motion: reduce");
        }
      }
    }),
  );

  it.effect("rejects a focused box turned edge-on, hidden or translated offscreen", () =>
    Effect.gen(function* () {
      const read = (make: () => Look.Any) =>
        said_({
          a: () => ({
            ...pages(),
            control: untyped(Look.merge)(
              Surface.own({ label: "movingControl", fill: "#ffffff", ink: "#171717" }),
              Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" }),
              make(),
            ),
          }),
        });

      for (const hidden of [
        () => Focus.shown({ rotate: Css.turned("y", "90deg") }),
        () => Look.make({ visibility: { rest: "visible", [Cond.focusVisible]: "hidden" } }),
        () => Focus.shown({ transform: Css.transform({ matrix: [1, 0, 0, 1, -9999, 0] }) }),
        () => Focus.shown({ transform: Css.transform({ translateX: Css.minus("4px", "200px") }) }),
      ])
        expect((yield* read(hidden)).join(" ")).toContain("SC122");

      expect(
        yield* read(() =>
          Focus.shown({ transform: Css.transform({ translateX: Css.plus("4px", "4px") }) }),
        ),
      ).toEqual([]);
      expect(yield* read(() => Focus.shown({ rotate: Css.turned("z", "90deg") }))).toEqual([]);
      expect(yield* read(() => Focus.shown({ rotate: Css.turned("y", "180deg") }))).toEqual([]);
      expect(yield* read(() => Focus.shown({ rotate: Css.turned("x", "45deg") }))).toEqual([]);
    }),
  );

  // Owner's decision 1: what hides or moves an element that takes focus is Focus.shown's, which
  // the build reads in each cell of focus where the element keeps the browser's ring too.
  it.effect("reads what Focus.shown writes of an element that keeps the browser's ring", () =>
    Effect.gen(function* () {
      const kept = (shown: () => Look.Any) => () => ({
        ...pages(),
        control: untyped(Look.merge)(
          Surface.own({ label: "ringsKept", fill: "#ffffff", ink: "#171717" }),
          shown(),
        ),
      });

      const [hidden] = yield* said_({ a: kept(() => Focus.shown({ opacity: 0 })) });

      expect(hidden).toBe(
        "SC122 FocusUnseen: r.css.ts control, under :focus-visible: the element takes focus and keeps the browser's ring, and is of opacity 0, so neither is seen (WCAG 2.2 2.4.7). Draw it where it is seen in each cell of its focus, as a value under Cond.focusVisible does, or take it out of the focus order.",
      );

      for (const [shown, said] of [
        [() => Focus.shown({ scale: { rest: 1, [Cond.active]: 0.25 } }), "scaled by scale .25"],
        [() => Focus.shown({ clipPath: Css.inset("0px") }), "which cuts the browser's ring"],
        [() => Focus.shown({ translate: "-100vw" }), "moved off the page by translate -100vw"],
        [() => Focus.shown({ rotate: Css.turned("x", "90deg") }), "turned by rotate"],
        [() => Focus.shown({ offsetPath: Css.ray("45deg") }), "moved along offsetPath"],
      ] as const) {
        const [found] = yield* said_({ a: kept(shown) });

        expect(found).toMatch(/^SC122 FocusUnseen: r\.css\.ts control, /);
        expect(found).toContain(said);
      }

      const dimmed = yield* said_({
        a: kept(() => Focus.shown({ opacity: { rest: 1, [Cond.aria("disabled", "false")]: 0.3 } })),
      });

      expect(dimmed.some((message) => message.startsWith("SC122 FocusUnseen"))).toBe(true);

      // A press that shrinks a little, a fade shown under focus and a disabled one are seen.
      for (const shown of [
        () => Focus.shown({ scale: { rest: 1, [Cond.active]: 0.98 } }),
        () => Focus.shown({ opacity: { rest: 0, [Cond.focusVisible]: 1 } }),
        () =>
          Look.merge(
            Focus.shown({ opacity: { rest: 1, [Cond.disabled]: 0.5 } }),
            Look.make({ contrast: { [Cond.disabled]: Contrast.inactive } }),
          ),
      ]) {
        expect(yield* said_({ a: kept(shown) })).toEqual([]);
      }
    }),
  );

  // Round keys1 P2, P2b, P2c: a button that keeps the browser's ring, faded to 0, moved off the
  // page or shrunk to 4px by keyframes it held, focused by Tab in Chromium, Firefox and WebKit.
  it.effect("reads the frames keyframes Focus.shown runs hold the element in", () =>
    Effect.gen(function* () {
      const ran = (frames: () => Fields[string], options: Fields) => () => ({
        ...pages(),
        control: untyped(Look.merge)(
          Surface.own({ label: "ringsFramed", fill: "#ffffff", ink: "#171717" }),
          Focus.shown(
            animated({ animationName: frames(), animationDuration: "200ms", ...options }),
          ),
        ),
      });

      const gone = () => Motion.keyframes({ to: { opacity: 0 } });

      const [faded] = yield* said_({ a: ran(gone, { animationFillMode: "forwards" }) });

      expect(faded).toBe(
        "SC122 FocusUnseen: r.css.ts control, under :focus-visible: the element takes focus and keeps the browser's ring, and is of opacity 0, in a frame its keyframes hold it in, so neither is seen (WCAG 2.2 2.4.7). Draw it where it is seen in each cell of its focus, as a value under Cond.focusVisible does, or take it out of the focus order.",
      );

      const away = () =>
        Motion.keyframes({ to: { translate: Css.xy("-300vw", "0px") } }, { reduced: gone() });

      const shrink = () => Motion.keyframes({ to: { scale: 0.05 } }, { reduced: "none" });
      const pulse = () => Motion.keyframes({ "50%": { opacity: 0.5 } });

      for (const [frames, options, found] of [
        [away, { animationFillMode: "forwards" }, "moved off the page by translate -300vw"],
        [shrink, { animationFillMode: "both" }, "scaled by scale .05"],
        [pulse, { animationDuration: "2s", animationIterationCount: "infinite" }, "of opacity .5"],
        [
          () => Motion.keyframes({ from: { opacity: 0 } }),
          { animationFillMode: "backwards", animationDelay: "6s" },
          "of opacity 0",
        ],
        [
          () => Motion.keyframes({ to: { scale: 0.9 } }, { reduced: "none" }),
          {
            animationDuration: "2s",
            animationIterationCount: "infinite",
            animationTimingFunction: Css.cubicBezier(0.5, -1, 0.5, 2),
          },
          "past its stops, played without end",
        ],
        [shrink, { animationTimeline: Css.scroll() }, "a timeline of scroll()"],
        // Round keys2 F1, F2: a fade-in paused, or played 0 times and filling forwards, held a
        // button at opacity 0 in Chromium, Firefox and WebKit: a paused run holds any frame, and
        // a count of 0 ends where it starts.
        [
          () => Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
          { animationPlayState: "paused" },
          "of opacity 0",
        ],
        [
          () => Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
          { animationPlayState: { rest: "running", [Cond.hover]: "paused" } },
          "of opacity 0",
        ],
        [
          () => Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
          { animationIterationCount: 0, animationFillMode: "forwards" },
          "of opacity 0",
        ],
      ] as const) {
        // A paused fade holds its text between two stops too, which SC114 says beside it.
        const said = (yield* said_({ a: ran(frames, options) })).find((each) =>
          each.startsWith("SC122"),
        );

        expect(said, found).toMatch(/^SC122 FocusUnseen: r\.css\.ts control, /);
        expect(said).toContain(found);
      }

      // Round keys2: a pulse to 0.5 draws the button and its ring, faded.
      const [pulsed] = yield* said_({
        a: ran(pulse, { animationDuration: "2s", animationIterationCount: "infinite" }),
      });

      expect(pulsed).toContain(
        "is of opacity .5, in a frame its keyframes hold it in, which fades it and its ring where it is not disabled (WCAG 2.2 2.4.7)",
      );

      // Under reduced motion the answer is read in its place: a fade to 0, held.
      const [calm] = yield* said_({ a: ran(away, { animationFillMode: "forwards" }) });

      expect(calm).toContain("It fails 1 more time besides");

      // An entrance that fills none, a pulse within 0.5 and 1, and one that ends where it began
      // hold the element where it is seen.
      for (const [frames, options] of [
        [() => Motion.keyframes({ from: { opacity: 0, scale: 0.8 } }, { reduced: gone() }), {}],
        [
          () => Motion.keyframes({ from: { opacity: 0 } }),
          { animationFillMode: "backwards", animationDelay: "100ms" },
        ],
        [
          () => Motion.keyframes({ "50%": { scale: 0.9 } }, { reduced: "none" }),
          { animationDuration: "2s", animationIterationCount: "infinite" },
        ],
        [
          gone,
          {
            animationIterationCount: 2,
            animationDirection: "alternate",
            animationFillMode: "forwards",
          },
        ],
        // A fade-out played 0 times ends where it starts, on the element's own opacity.
        [gone, { animationIterationCount: 0, animationFillMode: "forwards" }],
      ] as const) {
        expect(yield* said_({ a: ran(frames, options) })).toEqual([]);
      }
    }),
  );

  it.effect("reads the frames keyframes hold an element in whose ring Focus.ring draws", () =>
    Effect.gen(function* () {
      const [found] = yield* said_({
        a: () => ({
          ...pages(),
          control: untyped(Look.merge)(
            Surface.own({ label: "ringsFramedRing", fill: "#ffffff", ink: "#171717" }),
            Focus.ring({ color: "#1d4ed8", width: "2px", gap: "2px" }),
            Focus.shown(
              animated({
                animationName: Motion.keyframes({ to: { opacity: 0 } }),
                animationDuration: "200ms",
                animationFillMode: "forwards",
              }),
            ),
          ),
        }),
      });

      expect(found).toMatch(
        /^SC122 FocusUnseen: r\.css\.ts control, under :focus-visible: the element takes focus and draws nothing: it is of opacity 0/,
      );
    }),
  );

  it.effect("reads Focus.shown in each row of a recipe, a case that disables it among them", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts, {});

      const button = (faded: 0 | 1) => () => ({
        ...pages(),
        control: Recipe.make(part, {
          base: Surface.own({ label: "ringsRecipe", fill: "#ffffff", ink: "#171717" }),
          variants: {
            state: {
              // SAFETY: a look of one opacity, which the recipe reads as a case.
              gone: Focus.shown({ opacity: faded as 0 }),
              disabled: Look.merge(
                Focus.shown({ opacity: 0.5 }),
                Look.make({ contrast: Contrast.inactive }),
              ),
            },
          },
        }),
      });

      const [found] = yield* said_({ a: button(0) });

      expect(found).toMatch(
        /^SC122 FocusUnseen: r\.css\.ts control \{ state: "gone" \}, under :focus-visible: .* is of opacity 0/,
      );
      expect(yield* said_({ a: button(1) })).toEqual([]);

      // Round keys2: a recipe's rows kept no duration, timeline or timing function of its
      // animations, so a run on a scroll timeline, or of an hour, was read as one of 0s.
      for (const [options, found] of [
        [{ duration: "200ms", timeline: Css.scroll() }, "a timeline of scroll()"],
        [{ duration: "3600s", fill: "none" }, "scaled by scale .2"],
      ] as const) {
        const [refused] = yield* said_({
          a: () => ({
            ...pages(),
            control: Recipe.make(part, {
              base: Look.merge(
                Surface.own({ label: "ringsRecipeRun", fill: "#ffffff", ink: "#171717" }),
                Focus.shown(
                  Motion.animations(
                    untyped(Motion.animate)(
                      Motion.keyframes({ to: { scale: 0.2 } }, { reduced: "none" }),
                      options,
                    ),
                  ),
                ),
              ),
              variants: {},
            }),
          }),
        });

        expect(refused, found).toMatch(/^SC122 FocusUnseen: r\.css\.ts control/);
        expect(refused).toContain(found);
      }
    }),
  );

  it.effect("refuses a ringed element drawn at opacity 0 or hidden where it has focus (F3)", () =>
    Effect.gen(function* () {
      const faded = (look: () => Look.Any) => () => ({
        ...pages(),
        control: untyped(Look.merge)(
          Surface.own({ label: "ringsFaded", fill: "#ffffff", ink: "#171717" }),
          Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" }),
          look(),
        ),
      });

      // Round c1 F3: Tab focused it, and the screenshot did not change in any engine.
      const [found] = yield* said_({ a: faded(() => Look.make({ opacity: 0 })) });

      expect(found).toBe(
        "SC122 FocusUnseen: r.css.ts control, under :focus-visible: the element takes focus and draws nothing: it is of opacity 0, so its focus outline in #0068d6 is not seen (WCAG 2.2 2.4.7). Draw it where it is seen in each cell of its focus, as a value under Cond.focusVisible does, or take it out of the focus order. It fails 1 more time besides: the element, under :focus-visible and @media (forced-colors: active).",
      );
      // A hidden element takes no focus.
      expect(yield* said_({ a: faded(() => Look.make({ visibility: "hidden" })) })).toEqual([]);
      expect(
        yield* said_({
          a: faded(() => Look.make({ opacity: { rest: 0, [Cond.focusVisible]: 1 } })),
        }),
      ).toEqual([]);

      // Round c2 N10, N12, N20, and a decor at 0.05: after Tab, no ring pixel in Chromium,
      // Firefox and WebKit, under forced colors too where the scale is forced's alone.
      for (const [look, said] of [
        [() => Look.make({ scale: 0 }), "scaled by scale 0, 0 together, below 0.5"],
        [
          () => Look.make({ transform: Css.transform({ skewX: "10deg" }) }),
          "scaled by transform skewX(10deg), by a factor the build cannot read",
        ],
        [() => Look.make({ scale: { rest: 1, [Cond.forcedColors]: 0 } }), "scaled by scale 0"],
        [
          () =>
            Look.make({ position: "absolute", insetInlineStart: "-9999px", on: Surface.unknown }),
          "moved off the page by insetInlineStart -9999px",
        ],
        [() => Look.make({ translate: "-100vw" }), "moved off the page by translate -100vw"],
        // Round c3 F4, F9 and the transform's move: focus on the element, and no ring pixel in
        // Chromium, Firefox and WebKit (scratchpad/verify-c3-sound focus-draw.out.txt,
        // verify-c3-measure engine-focus.mjs).
        [() => Look.make({ scale: 0.001 }), "scaled by scale .001, 0.001 together, below 0.5"],
        [() => Look.make({ zoom: 0.25 }), "scaled by zoom .25, 0.25 together, below 0.5"],
        // Round keys2 F3: a zoom, a scale and a transform of 0.5 each drew a button at an
        // eighth, its ring under 0.4px, in Chromium, Firefox and WebKit: the factors multiply.
        [
          () => Look.make({ zoom: 0.7, scale: 0.7, transform: Css.transform({ scale: 0.9 }) }),
          "scaled by zoom .7, scale .7, transform scale(.9), 0.441 together, below 0.5",
        ],
        [
          () => Look.make({ transform: Css.transform({ translateX: "-9999px" }) }),
          "moved off the page by transform translateX(-9999px)",
        ],
        [
          () => Look.make({ transform: Css.transform({ translateY: "-120px" }) }),
          "moved off the page by transform translateY(-120px)",
        ],
        [() => Look.make({ translate: "-100%" }), "moved off the page by translate -100%"],
        [
          () => Look.make({ position: "fixed", insetBlockStart: "200vh", on: Surface.unknown }),
          "fixed to the window and placed past it by insetBlockStart 200vh",
        ],
        [
          () => Look.make({ position: "fixed", insetInlineEnd: "300px", on: Surface.unknown }),
          "fixed to the window and placed past it by insetInlineEnd 300px",
        ],
      ] as const) {
        const refused = yield* said_({ a: faded(look) });

        expect(refused.join("\n")).toContain(`it is ${said}`);
        expect(refused.join("\n")).toContain("SC122 FocusUnseen");
      }

      // Two factors whose product keeps half the size are taken.
      expect(yield* said_({ a: faded(() => Look.make({ zoom: 0.75, scale: 0.75 })) })).toEqual([]);

      // A slider's thumb is a decor that takes focus: at 0.05 its ring is about 1.05:1.
      const [thumb] = yield* said_({
        a: () => ({
          ...pages(),
          control: Look.merge(
            Surface.decor({ fill: "#171717", opacity: 0.05 }),
            Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" }),
          ),
        }),
      });

      expect(thumb).toContain("it is of opacity .05, so its focus outline");

      // Round c2 N11: a ring inside a box of no size whose overflow is hidden.
      const [empty] = yield* said_({
        a: () => ({
          ...pages(),
          control: Look.merge(
            Surface.own({ label: "ringsEmpty", fill: "#ffffff", ink: "#171717" }),
            Focus.inside({ color: "#0068d6", width: "2px" }),
            Look.make({ inlineSize: "0px", blockSize: "0px", overflow: "hidden" }),
          ),
        }),
      });

      expect(empty).toContain("it is of inlineSize 0 whose overflow is hidden, so");

      // A press that shrinks it a little, a nudge, and a dimmed state that is disabled. Round
      // c3: a box centred by a move of half its own size, as a transform too, a corner button
      // and a box fixed to the window's middle or its edge are drawn where they are seen; a zoom
      // of 0 is drawn as 1 in the three engines (verify-c3-measure engine-zoom0.mjs).
      for (const look of [
        () => Look.make({ scale: { rest: 1, [Cond.active]: 0.98 } }),
        () => Look.make({ translate: Css.xy(0, "-2px"), marginInlineStart: "-0.5rem" }),
        () =>
          Look.make({
            position: "fixed",
            insetInlineStart: "50%",
            translate: Css.xy("-50%", 0),
            on: Surface.unknown,
          }),
        () =>
          Look.make({
            position: "absolute",
            insetInlineEnd: "0px",
            translate: Css.xy("50%", "-50%"),
            on: Surface.unknown,
          }),
        () => Look.make({ transform: Css.transform({ translateX: "-50%" }) }),
        () =>
          Look.make({
            position: "fixed",
            insetBlockEnd: "1rem",
            insetInlineEnd: "1rem",
            on: Surface.unknown,
          }),
        () => Look.make({ scale: 0.5, zoom: 0 }),
        () =>
          Look.make({
            opacity: { [Cond.disabled]: 0.5 },
            contrast: { [Cond.disabled]: Contrast.inactive },
          }),
      ]) {
        // A positioned box with no `on` lies over Surface.unknown, where a ring of one color is
        // SC114: that refusal is another check's.
        expect(
          (yield* said_({ a: faded(look) })).filter((each) => !each.startsWith("SC114")),
        ).toEqual([]);
      }
    }),
  );

  it.effect("reads a ring under a theme of its color, which a surface may set", () =>
    Effect.gen(function* () {
      const themed = (light: string) => () => {
        const focus = Token.vars("ringsFocus", { ring: "#0068d6" });
        const ground = Surface.ground("ringsThemeGround", { fill: "#ffffff", ink: "#171717" });

        return {
          ground,
          focus,
          band: Surface.make(ground, {
            label: "ringsBand",
            fill: "#0050a8",
            ink: "#ffffff",
            theme: untyped(Token.theme)(focus, { ring: light }),
          }),
          control: Look.merge(
            Surface.own({ label: "ringsThemed", fill: "#ffffff", ink: "#171717" }),
            Focus.ring({ color: focus.ring, width: "2px", gap: "2px" }),
          ),
        };
      };

      // The accent is 1.41:1 on the band, and the band themes it white.
      expect(yield* said_({ a: themed("#ffffff") })).toEqual([]);

      const [found] = yield* said_({ a: themed("#0068d6") });

      expect(found).toMatch(/on the surface ringsBand/);
    }),
  );
});

describe("a box's shadow that reaches past it (round c3 P1, P2)", () => {
  // A paragraph before a span whose shadow is spread 100vmax in white was one color in Chromium,
  // Firefox and WebKit, and shown under the pointer alone where the shadow is none on hover
  // (scratchpad/verify-c3-sound draw.out.json P1, P2): an inline box paints its shadow over the
  // text of the lines before it.
  it.effect(
    "refuses a shadow in the flow beyond 0.5rem, and takes an edge, a drop and a popup's",
    () =>
      Effect.gen(function* () {
        const with_ = (look: () => object) =>
          said({ "/app/page.css.ts": page, "/app/s.css.ts": () => ({ span: look() }) });

        const [spread] = yield* with_(() =>
          Look.make({ boxShadow: Css.shadow({ spread: "100vmax", color: "#ffffff" }) }),
        );

        expect(spread).toBe(
          "SC114 Unresolved: s.css.ts span, at rest: boxShadow 0 0 0 100vmax #fff reads what the shadow covers past the box, by a length the build cannot read, so the build cannot know the ratio. Keep each layer's offset, spread above 0 and blur within 0.5rem together, or draw the shadow on a box placed with position absolute or fixed, or one that states it lies over the page as a layer (on: Surface.unknown).",
        );

        const [hovered] = yield* with_(() =>
          Look.make({
            boxShadow: {
              rest: Css.shadow({ spread: "2rem", color: "#ffffff" }),
              [Cond.hover]: "none",
            },
          }),
        );

        expect(hovered).toContain(
          "reads what the shadow covers 32px past the box, in the flow, where an inline box's shadow, and a positioned one's, is painted over the text of the lines before it, so",
        );

        const [relative] = yield* with_(() =>
          Look.make({
            position: "relative",
            boxShadow: Css.shadow({ y: "6px", blur: "4px", color: "#00000040" }),
          }),
        );

        expect(relative).toContain("covers 10px past the box");

        // effect-ui's edge, a card's drop, an inset glow, a clear layer, and a popup's far drop on a
        // box placed over what is beside it, which is the page's stacking.
        expect(
          yield* with_(() =>
            Look.make({
              boxShadow: Css.shadows(
                Css.shadow({ spread: "1px", color: "#e5e5e5" }),
                Css.shadow({ y: "1px", blur: "2px", color: "#0000000a" }),
                Css.shadow({ inset: true, y: "40px", color: "#ffffff33" }),
                Css.shadow({ y: "40px", spread: "40px", color: "#0000" }),
              ),
            }),
          ),
        ).toEqual([]);
        expect(
          yield* with_(() =>
            Look.merge(
              Surface.own({ label: "shadowsPopup", fill: "#ffffff", ink: "#171717" }),
              Look.make({
                position: "fixed",
                on: Surface.unknown,
                boxShadow: Css.shadow({
                  y: "24px",
                  blur: "40px",
                  spread: "-8px",
                  color: "#00000040",
                }),
              }),
            ),
          ),
        ).toEqual([]);
      }),
  );
});

describe("a surface's own state", () => {
  // A card darker under the pointer: with the pointer on its padding, a caption of #767676 on it
  // is #767676 on #e0e0e0, 3.44:1, in Chromium, Firefox and WebKit (scratchpad/verify-b3-contrast
  // H2).
  const cardPage = (caption: string) => () => {
    const ground = Surface.ground("stateGround", {
      fill: "#ffffff",
      ink: "#171717",
    });

    const card = Surface.make(ground, {
      label: "stateCard",
      fill: { rest: "#ffffff", [Cond.hover]: "#e0e0e0" },
      ink: "#171717",
    });

    return {
      ground,
      card,
      // SAFETY: a hex color of the caption, which `Look.make` reads again.
      caption: untyped(Look.make)({
        on: [card],
        color: { rest: caption, [Cond.hover]: "#333333" },
      }),
    };
  };

  it.effect("reads what lies on a surface under each state of the surface's element", () =>
    Effect.gen(function* () {
      const [found] = yield* said({ "/app/page.css.ts": cardPage("#767676") });

      expect(found).toMatch(
        /^SC112 LowContrast: page\.css\.ts caption, light scheme, at rest, on the surface stateCard in page\.css\.ts under its own :hover, #e0e0e0: text color #767676 \(#767676\) on no fill of its own \(#e0e0e0\) is 3\.44:1/,
      );

      // #595959 is 5.30:1 on #e0e0e0. The caption under the pointer is #333 on #e0e0e0 alone:
      // the pointer on it is on the card, so #333 on the card's white at rest is never read.
      expect(yield* said({ "/app/page.css.ts": cardPage("#595959") })).toEqual([]);
    }),
  );
});

describe("round b3's minor readings", () => {
  // Drawn at 21:1 in both schemes in Chromium, Firefox and WebKit (scratchpad/verify-b3-contrast
  // X3): a pair of system colors follows the user's colors.
  it.effect(
    "takes a pair of system colors outside forced colors, and refuses one that is none",
    () =>
      Effect.gen(function* () {
        const box = (ink: "CanvasText" | "HighlightText") => () => ({
          box: Surface.own({
            label: "contrast85",
            fill: Css.system("Canvas"),
            ink: Css.system(ink),
          }),
        });

        expect(
          yield* said({ "/app/page.css.ts": page, "/app/x.css.ts": box("CanvasText") }),
        ).toEqual([]);

        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/x.css.ts": box("HighlightText"),
        });

        expect(found).toMatch(
          /^SC114 Unresolved: x\.css\.ts box, light scheme, at rest, .*reads the system color HighlightText, which is the user's/,
        );
      }),
  );

  // A blur of a surface of one color changes none of its colors (scratchpad/verify-b3-contrast
  // G1, G2).
  it.effect("reads a translucent fill under a blur as it reads one with none", () =>
    Effect.gen(function* () {
      const frosted = (filter: Css.Value<"filter", never>) => () => ({
        header: Look.merge(
          Surface.own({ label: "contrast99", fill: Css.rgb(255, 255, 255, 0.9), ink: "#171717" }),
          // SAFETY: a filter of a blur, which `Look.make` reads again.
          untyped(Look.make)({ backdropFilter: filter }),
        ),
      });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/g.css.ts": frosted(Css.filter({ blur: "8px" })),
        }),
      ).toEqual([]);

      // S5: a backdrop filter that changes colors is no look's to write.
      expect(
        thrown(() => untyped(Look.make)({ backdropFilter: Css.filter({ invert: 1 }) })),
      ).toMatch(/A backdrop filter of a look takes blur and dropShadow alone/);
    }),
  );
});

describe("the schemes the app draws (SC121 SchemeUndrawn)", () => {
  // A page of both schemes, and a label whose dark half is 1.66:1 on the dark page.
  const labelled = () => {
    const ground = Surface.ground("drawnGround", {
      fill: Css.lightDark("#ffffff", "#000000"),
      ink: Css.lightDark("#171717", "#ededed"),
    });

    return {
      ground,
      html: Surface.page(ground),
      label: Look.make({ color: Css.lightDark("#171717", "#333333") }),
    };
  };

  it.effect("reads the stated schemes alone: a half no scheme draws is not refused", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/page.css.ts": labelled }, ["light"])).toEqual([]);

      expect(yield* said({ "/app/page.css.ts": labelled }, ["light", "dark"])).toEqual([
        "SC112 LowContrast: page.css.ts label, dark scheme, at rest, on the surface drawnGround in page.css.ts, #000000: text color light-dark(#171717,#333) (#333333) on no fill of its own (#000000) is 1.66:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);
    }),
  );

  it.effect("reads a dark app in dark alone, and its light half where light is stated", () =>
    Effect.gen(function* () {
      const darkOnly = () => ({
        ...labelled(),
        label: Look.make({ color: Css.lightDark("#cccccc", "#ededed") }),
      });

      expect(yield* said({ "/app/page.css.ts": darkOnly }, ["dark"])).toEqual([]);

      expect(yield* said({ "/app/page.css.ts": darkOnly }, ["light", "dark"])).toEqual([
        expect.stringMatching(
          /^SC112 LowContrast: page\.css\.ts label, light scheme, at rest, on the surface drawnGround in page\.css\.ts, #ffffff: text color light-dark\(#ccc,#ededed\) \(#cccccc\) on no fill of its own \(#ffffff\) is 1\.6\d:1/,
        ),
      ]);
    }),
  );

  // S3: a scheme is the page's or a region's. The page's is held to the app's schemes.
  it.effect("refuses the page's scheme outside them, and takes one within", () =>
    Effect.gen(function* () {
      const paged = (scheme: "light" | "dark") => () => {
        const made = labelled();

        return { ...made, html: Surface.page(made.ground, { scheme }) };
      };

      expect(yield* said({ "/app/page.css.ts": paged("dark") }, ["light"])).toEqual([
        expect.stringMatching(
          /^SC121 SchemeUndrawn: page\.css\.ts html: colorScheme at rest is "dark": the app draws the light scheme alone \(the option schemes is \["light"\]\), so the page would draw the dark scheme there, which no check of the build read\. Remove it, or add "dark" to the option schemes\.$/,
        ),
      ]);

      expect(yield* said({ "/app/page.css.ts": paged("light") }, ["light"])).toEqual([]);
      // In an app of both, the page held dark draws the label's dark half, which is read there.
      expect(yield* said({ "/app/page.css.ts": paged("dark") }, ["light", "dark"])).toEqual([
        expect.stringMatching(/^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest/),
      ]);
    }),
  );

  // A region of the other scheme is a surface of it: the page never draws its ground in that
  // scheme, so what lies on the region is read over the region alone.
  describe("a region of the other scheme, a surface that holds it", () => {
    const region = (label: () => object) => () => {
      const made = labelled();

      return {
        ...made,
        label: label(),
        night: Surface.make(made.ground, {
          label: "night",
          fill: "#0b1220",
          ink: "#e5e7eb",
          scheme: "dark",
        }),
      };
    };

    it.effect("is taken in a light app, and what lies on it is read in the dark scheme", () =>
      Effect.gen(function* () {
        const holds = region(() => Look.make({ color: Css.lightDark("#171717", "#ededed") }));

        expect(yield* said({ "/app/page.css.ts": holds }, ["light"])).toEqual([]);

        // #333333 over the region's #0b1220; the ground's #000000 of the dark scheme, 1.66:1,
        // is not read, as the page never draws it.
        const fails = region(() => Look.make({ color: Css.lightDark("#171717", "#333333") }));

        expect(yield* said({ "/app/page.css.ts": fails }, ["light"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest, on the surface night in page\.css\.ts, #0b1220: text color light-dark\(#171717,#333\) \(#333333\) on no fill of its own \(#0b1220\) is 1\.\d+:1/,
          ),
        ]);
      }),
    );

    // A light app's author reads "dark scheme" and must learn where it comes from: the sentence
    // names the region and the surface's theme (scratchpad/verify-s2-author marketing-build-m2).
    it.effect("names the region a pair on its own fill is read for, and its answers", () =>
      Effect.gen(function* () {
        const filled = region(() =>
          Surface.own({
            label: "contrast115",
            fill: Css.lightDark("#ffffff", "#000000"),
            ink: Css.lightDark("#171717", "#333333"),
          }),
        );

        expect(yield* said({ "/app/page.css.ts": filled }, ["light"])).toEqual([
          "SC112 LowContrast: page.css.ts label, dark scheme, at rest, where it lies on the surface night in page.css.ts: text color light-dark(#171717,#333) (#333333) on backgroundColor light-dark(#fff,#000) (#000000) is 1.66:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, give its dark half with Css.lightDark, theme it on the surface with Surface.make's theme, or say what the color draws with contrast.",
        ]);

        // In an app of both the dark scheme is the app's own, and the sentence is the usual one.
        expect(yield* said({ "/app/page.css.ts": filled }, ["light", "dark"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest: .+ Change a color, name what it lies on with on: \[\.\.\.\] where it lies on fewer surfaces, or say what the color draws with contrast\.$/,
          ),
        ]);
      }),
    );

    it.effect("reads an element that lies elsewhere, or holds a scheme, as it says", () =>
      Effect.gen(function* () {
        // It lies on the page alone: never in the region, never dark.
        const grounded = () => {
          const made = region(() => Look.empty)();

          return {
            ...made,
            label: Look.make({
              color: Css.lightDark("#171717", "#333333"),
              on: [made.ground],
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": grounded }, ["light"])).toEqual([]);

        // S3: a scheme held over a region that may be dark under it is no look's to write.
        expect(
          thrown(() => untyped(Look.make)({ colorScheme: "light", color: "#171717" })),
        ).toMatch(/the key "colorScheme" is not taken/);
      }),
    );

    it.effect("reads the region's own pair, and a ring on it, in its scheme", () =>
      Effect.gen(function* () {
        const ink = () => {
          const made = labelled();

          return {
            ...made,
            label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
            night: Surface.make(made.ground, {
              label: "night",
              fill: "#0b1220",
              ink: "#333333",
              scheme: "dark",
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": ink }, ["light"])).toEqual([
          "SC112 LowContrast: the surface night in page.css.ts, dark scheme, at rest: its ink #333 (#333333) over its fill #0b1220 (#0b1220) is 1.48:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
        ]);

        // A ring of #1f2937 is 3:1 and more on the page's white, and 1.2:1 on the region.
        const ringed = region(() =>
          Look.merge(
            Look.make({ color: Css.lightDark("#171717", "#ededed") }),
            Focus.ring({ color: "#1f2937", width: "2px", gap: "2px" }),
          ),
        );

        expect(yield* said({ "/app/page.css.ts": ringed }, ["light"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, under :focus-visible, on the surface night/,
          ),
        ]);
      }),
    );

    // A registered token is computed where it is set: its `light-dark()` at the root is the
    // root's half inside the region. A label of light-dark(#171717, #ededed) was drawn #171717
    // on the region's black, 1.17:1, in Chromium, Firefox and WebKit (scratchpad/verify-s2-schemes
    // region-engines).
    it.effect("refuses a registered token whose light-dark() is resolved at the root", () =>
      Effect.gen(function* () {
        const reading = (made: "registered" | "vars") =>
          region(() => {
            if (made === "vars") {
              const tokens = Token.vars("regionVars", { fg: Css.lightDark("#171717", "#ededed") });

              return Look.make({ color: tokens.fg });
            }

            const tokens = Token.registered("regionRegistered", {
              fg: Css.lightDark("#171717", "#ededed"),
            });

            return Look.make({ color: tokens.fg });
          });

        expect(yield* said({ "/app/page.css.ts": reading("registered") }, ["light"])).toEqual([
          "SC114 Unresolved: page.css.ts label, dark scheme, on the surface night in page.css.ts: color regionRegistered.fg reads the registered token regionRegistered.fg, which is computed where it is set and inherited as computed: its Css.lightDark is resolved in the scheme of the root, or of the element a theme of it is on, which need not be this one, so the build cannot know the ratio. Make its group with Token.vars, whose Css.lightDark follows the element that draws it, or give it one color.",
        ]);

        // The same in an app of both: the root may be light while the region is dark.
        expect(
          yield* said({ "/app/page.css.ts": reading("registered") }, ["light", "dark"]),
        ).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night in page\.css\.ts: /,
          ),
        ]);

        // A token of Token.vars is resolved where it is drawn.
        expect(yield* said({ "/app/page.css.ts": reading("vars") }, ["light"])).toEqual([]);
      }),
    );

    // An element that holds a scheme of its own in an app of both draws the root's half as well.
    it.effect("refuses a registered token of light-dark() under a scheme an element holds", () =>
      Effect.gen(function* () {
        const held = () => {
          const brand = Token.registered("heldBrand", { fg: Css.lightDark("#171717", "#ededed") });

          const made = labelled();

          return {
            ...made,
            label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
            // S3: a scheme of its own is a region's.
            card: Surface.make(made.ground, {
              label: "heldCard",
              fill: "#000000",
              ink: brand.fg,
              scheme: "dark",
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": held }, ["light", "dark"])).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts card, dark scheme, the surface heldCard in page\.css\.ts: .* reads the registered token heldBrand\.fg, /,
          ),
        ]);

        // In an app of the dark scheme alone the root is dark too.
        expect(yield* said({ "/app/page.css.ts": held }, ["dark"])).toEqual([]);
      }),
    );

    it.effect("reads a registered token through what sets it, and where the row lies", () =>
      Effect.gen(function* () {
        const night = region(() => Look.empty);

        // Its default reads a token of light-dark(), which the root resolves as well.
        const through = () => {
          const base = Token.vars("throughBase", { fg: Css.lightDark("#171717", "#ededed") });
          const brand = Token.registered("throughBrand", { fg: base.fg });

          return { ...night(), label: Look.make({ color: brand.fg }) };
        };

        expect(yield* said({ "/app/page.css.ts": through }, ["light"])).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night in page\.css\.ts: color throughBrand\.fg reads the registered token throughBrand\.fg, /,
          ),
        ]);

        // A theme of it sets light-dark() on another element, as on <html>; the row that sets it
        // itself computes it in its own scheme; a row on the ground alone is never in the region.
        const themed = (way: "elsewhere" | "own" | "ground") => () => {
          const made = night();
          const brand = Token.registered(`${way}Brand`, { fg: "#171717" });
          const lit = Token.theme(brand, { fg: Css.lightDark("#171717", "#ededed") });

          return {
            ...made,
            lit,
            label: {
              elsewhere: () => Look.make({ color: brand.fg }),
              own: () => Look.merge(lit, Look.make({ color: brand.fg })),
              ground: () => Look.make({ color: brand.fg, on: [made.ground] }),
            }[way](),
          };
        };

        // Its default of #171717 is read on the region too, 1.04:1.
        expect(yield* said({ "/app/page.css.ts": themed("elsewhere") }, ["light"])).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night in page\.css\.ts: color elsewhereBrand\.fg reads the registered token elsewhereBrand\.fg, /,
          ),
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest, on the surface night in page\.css\.ts, #0b1220: text color elsewhereBrand\.fg \(#171717\)/,
          ),
        ]);
        expect(yield* said({ "/app/page.css.ts": themed("own") }, ["light"])).toEqual([]);
        expect(yield* said({ "/app/page.css.ts": themed("ground") }, ["light"])).toEqual([]);
      }),
    );

    it.effect("is taken in a dark app the other way", () =>
      Effect.gen(function* () {
        const day = (ink: "#171717" | "#cccccc") => () => {
          const made = labelled();

          return {
            ...made,
            label: Look.make({ color: Css.lightDark(ink, "#ededed") }),
            day: Surface.make(made.ground, {
              label: "day",
              fill: "#f8fafc",
              ink: "#0f172a",
              scheme: "light",
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": day("#171717") }, ["dark"])).toEqual([]);

        expect(yield* said({ "/app/page.css.ts": day("#cccccc") }, ["dark"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, light scheme, at rest, on the surface day in page\.css\.ts, #f8fafc: /,
          ),
        ]);
      }),
    );
  });

  // The app's own switcher: `<html>` holds the scheme the user chose, over the system's, beside
  // a region of the dark scheme.
  it.effect("takes a switcher of both schemes, and refuses its dark case in a light app", () =>
    Effect.gen(function* () {
      const switcher = () => {
        const made = labelled();

        return {
          ...made,
          label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
          html: Recipe.make(Part.make("html", Part.noFacts, {}), {
            base: Surface.page(made.ground),
            variants: {
              scheme: Recipe.withDefault(
                {
                  system: Look.empty,
                  light: Surface.page(made.ground, { scheme: "light" }),
                  dark: Surface.page(made.ground, { scheme: "dark" }),
                },
                "system",
              ),
            },
          }),
          night: Surface.make(made.ground, {
            label: "night",
            fill: "#0b1220",
            ink: "#e5e7eb",
            scheme: "dark",
          }),
        };
      };

      expect(yield* said({ "/app/page.css.ts": switcher }, ["light", "dark"])).toEqual([]);

      // The region of the dark scheme is taken; the case of <html> that pins the page dark is not,
      // and its sentence offers no surface, which `<html>` does not draw.
      expect(yield* said({ "/app/page.css.ts": switcher }, ["light"])).toEqual([
        'SC121 SchemeUndrawn: page.css.ts html { scheme: "dark" }: colorScheme at rest is "dark": the app draws the light scheme alone (the option schemes is ["light"]), so the page would draw the dark scheme there, which no check of the build read. Remove it, or add "dark" to the option schemes.',
      ]);
    }),
  );

  // `<html>` draws the ground. A case of it that is a surface drew its fill and scheme there:
  // in a light app a label `on: [ground]` was drawn #333333 on black, 1.66:1, in Chromium,
  // Firefox and WebKit (scratchpad/verify-s2-schemes html-night).
  it.effect("refuses a surface as a case of <html>, of any scheme", () =>
    Effect.gen(function* () {
      const surfaced = (scheme: "dark" | undefined) => () => {
        const made = labelled();

        const night =
          scheme === undefined
            ? Surface.make(made.ground, { label: "htmlNight", fill: "#000000", ink: "#ededed" })
            : Surface.make(made.ground, {
                label: "htmlNight",
                fill: "#000000",
                ink: "#ededed",
                scheme,
              });

        return {
          ...made,
          label: Look.make({ color: Css.lightDark("#171717", "#333333"), on: [made.ground] }),
          night,
          html: untyped(Recipe.make)(Part.make("part", Part.noFacts, {}), {
            base: Surface.page(made.ground),
            variants: {
              scheme: untyped(Recipe.withDefault)({ system: Look.empty, dark: night }, "system"),
            },
          }),
        };
      };

      expect(yield* said({ "/app/page.css.ts": surfaced("dark") }, ["light"])).toEqual([
        `SC115 SurfaceMisdrawn: the surface htmlNight in page.css.ts, drawn on <html> by page.css.ts html { scheme: "dark" }: <html> draws the page's ground, and what lies on the ground is read over the ground's fill in the app's schemes, while the surface there draws its own fill in the dark scheme, which no check read. Draw the surface on a region inside the page; the page itself draws the dark scheme once the option schemes holds "dark" (the option schemes is ["light"]).`,
      ]);

      // Of both schemes, the label's dark half is read over the ground and refused on its own.
      expect(yield* said({ "/app/page.css.ts": surfaced("dark") }, ["light", "dark"])).toEqual([
        expect.stringMatching(
          /^SC115 SurfaceMisdrawn: the surface htmlNight in page\.css\.ts, drawn on <html> by page\.css\.ts html \{ scheme: "dark" \}: .+ Draw the surface on a region inside the page, and hold the page's dark scheme with a case of colorScheme: "dark"\.$/,
        ),
        expect.stringMatching(/^SC112 LowContrast: page\.css\.ts label, dark scheme, /),
      ]);

      expect(yield* said({ "/app/page.css.ts": surfaced(undefined) }, ["light"])).toEqual([
        expect.stringMatching(
          /^SC115 SurfaceMisdrawn: the surface htmlNight in page\.css\.ts, drawn on <html> by page\.css\.ts html \{ scheme: "dark" \}: .+ its own fill, which no check read\. Draw the surface on a region inside the page\.$/,
        ),
      ]);
    }),
  );

  it.effect("refuses a branch on the system's scheme in an app of one, and takes it in both", () =>
    Effect.gen(function* () {
      const branched = (way: "key" | "when" | "token") => () => {
        const made = labelled();
        const dim = Token.vars("drawnDim", { level: { rest: 1, [Cond.dark]: 0.9 } });

        return {
          ...made,
          label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
          image: {
            key: () => Surface.decor({ opacity: { rest: 1, [Cond.dark]: 0.9 } }),
            when: () => Surface.decor({ opacity: Css.when([[Cond.dark, 0.9]], 1) }),
            token: () => Surface.decor({ opacity: dim.level }),
          }[way](),
        };
      };

      expect(yield* said({ "/app/page.css.ts": branched("key") }, ["light"])).toEqual([
        "SC121 SchemeUndrawn: page.css.ts image: opacity under @dark branches on the system's scheme (Cond.dark), and the app draws the light scheme alone (the option schemes is [\"light\"]): the system's setting does not say which scheme the page is drawn in. Write the value with no branch on Cond.dark.",
      ]);

      // The sentence names the token whose default branches, where the value does not.
      const through = {
        when: ["", "Write the value with no branch on Cond.dark."],
        token: [
          ", through drawnDim.level, whose default branches on it",
          "Write the default of drawnDim.level with no branch on Cond.dark, or read another token.",
        ],
      } as const;

      for (const way of ["when", "token"] as const) {
        expect(yield* said({ "/app/page.css.ts": branched(way) }, ["dark"])).toEqual([
          `SC121 SchemeUndrawn: page.css.ts image: opacity at rest branches on the system's scheme (Cond.dark)${through[way][0]}, and the app draws the dark scheme alone (the option schemes is ["dark"]): the system's setting does not say which scheme the page is drawn in. ${through[way][1]}`,
        ]);
        expect(yield* said({ "/app/page.css.ts": branched(way) }, ["light", "dark"])).toEqual([]);
      }

      expect(yield* said({ "/app/page.css.ts": branched("key") }, ["light", "dark"])).toEqual([]);
    }),
  );

  // Keyframes are drawn while they run: a frame that branches on the system's scheme draws the
  // element by the system's setting in an app of one (an opacity of 0.2 on a dark system in
  // Chromium and WebKit, scratchpad/verify-s1-schemes holes).
  it.effect("refuses a branch on the system's scheme in the frames of keyframes a key names", () =>
    Effect.gen(function* () {
      const framed = (way: "when" | "token") => () => {
        const made = labelled();
        const dim = Token.vars("framedDim", { level: { rest: 1, [Cond.dark]: 0.2 } });

        // A frame's opacity is a number literal; a scale through a token or `Css.when` is read.
        const frames =
          way === "when"
            ? Motion.keyframes(
                { from: { scale: Css.when([[Cond.dark, 0.2]], 1) }, to: { scale: 1 } },
                { reduced: "none" },
              )
            : Motion.keyframes(
                { from: { scale: dim.level }, to: { scale: 1 } },
                { reduced: "none" },
              );

        return {
          ...made,
          label: Look.merge(
            Look.make({
              color: Css.lightDark("#171717", "#ededed"),
            }),
            animated({ animationName: frames, animationDuration: "2s" }),
          ),
        };
      };

      // The sentence names the frame, and the token whose default branches, since the value of
      // animationName has no branch on Cond.dark (scratchpad/verify-s2-author kf-token, kf-when).
      const through = {
        when: ["", "Write the frame with no branch on Cond.dark."],
        token: [
          ", through framedDim.level, whose default branches on it",
          "Write the default of framedDim.level with no branch on Cond.dark, or read another token.",
        ],
      } as const;

      for (const way of ["when", "token"] as const) {
        expect(yield* said({ "/app/page.css.ts": framed(way) }, ["light"])).toEqual([
          `SC121 SchemeUndrawn: page.css.ts label: animationName at rest branches on the system's scheme (Cond.dark), in the frame from of its keyframes, at scale${through[way][0]}, and the app draws the light scheme alone (the option schemes is ["light"]): the system's setting does not say which scheme the page is drawn in. ${through[way][1]}`,
        ]);
        expect(yield* said({ "/app/page.css.ts": framed(way) }, ["light", "dark"])).toEqual([]);
      }
    }),
  );

  // What a part writes inline is no value the build reads: a scheme there would draw its text in
  // one no check read (#ededed on the page's white, 1.17:1, scratchpad/verify-s1-schemes holes).
  it("refuses a part's facts that write a scheme inline", () => {
    const takes =
      "A part writes no scheme inline: the build reads none it cannot see. Hold a scheme with a surface: Surface.make(ground, { scheme }), or Surface.page(ground, { scheme }).";

    expect(thrown(() => untyped(Part.facts)({ writes: ["colorScheme"] }))).toBe(
      `InvalidValue Part.facts: "colorScheme" is not taken. ${takes}`,
    );
    expect(thrown(() => untyped(Part.facts)({ sometimes: ["color-scheme"] }))).toBe(
      `InvalidValue Part.facts: "color-scheme" is not taken. ${takes}`,
    );
    // An inline `all: initial` computes color-scheme normal, the light scheme, under a dark root.
    expect(thrown(() => untyped(Part.facts)({ sometimes: ["all"] }))).toBe(
      `InvalidValue Part.facts: "all" is not taken. ${takes} all resets color-scheme with every property.`,
    );
    expect(thrown(() => untyped(Part.facts)({ sometimes: ["transform"] }))).toBe("nothing");
  });
});

// scratchpad/design/a11y-sound/SPEC.md S1 and S15: what the build reads of the surfaces the
// constructors write, each refusal beside the program that answers it.
describe("surfaces made by construction", () => {
  // S1: a control's own fill is no region: what names no `on` is not read over it, and what
  // sets its own color inside it names it.
  it.effect("reads an own fill over every region, and what names it over the own fill", () =>
    Effect.gen(function* () {
      const app = (on: boolean) => () => {
        const { ground } = page();

        const raised = Surface.make(ground, {
          label: "ownRaised",
          fill: "#f4f4f4",
          ink: "#171717",
        });

        const chip = Surface.own({ label: "ownChip", fill: "#9a9a9a", ink: "#000000" });

        const muted = on
          ? Look.make({ on: [chip], color: "#5c5c5c" })
          : Look.make({ color: "#5c5c5c" });

        return { ground, raised, chip, muted };
      };

      // #5c5c5c on the page and on the raised region holds; on the chip's grey it is 2.04:1.
      expect(yield* said({ "/app/page.css.ts": app(false) })).toEqual([]);
      expect((yield* said({ "/app/page.css.ts": app(true) }))[0]).toMatch(
        /^SC112 LowContrast: page\.css\.ts muted, light scheme, at rest, on the surface ownChip in page\.css\.ts, #9a9a9a: text color #5c5c5c/,
      );
    }),
  );

  // S1: a translucent own fill is composited over each region it may lie on: a tint that holds
  // over the page fails over a darker region.
  it.effect("composites a translucent own fill over each region", () =>
    Effect.gen(function* () {
      const app = () => {
        const { ground } = page();

        return {
          ground,
          dark: Surface.make(ground, { label: "ownDark", fill: "#404040", ink: "#ffffff" }),
          ghost: Surface.own({
            label: "ownGhost",
            fill: Css.rgb(255, 255, 255, 0.2),
            ink: "#171717",
          }),
        };
      };

      expect((yield* said({ "/app/page.css.ts": app }))[0]).toMatch(
        /^SC112 LowContrast: page\.css\.ts ghost, light scheme, at rest, on the surface ownDark in page\.css\.ts, #404040: text color #171717 \(#171717\) on backgroundColor rgb\(255 255 255\/\.2\) \(#666666\) is 3\.12:1/,
      );
    }),
  );

  // S1: a positioned box lies over what the build cannot know.
  it.effect("refuses positioned text with no fill of its own, and takes one that names on", () =>
    Effect.gen(function* () {
      const app = (fields: "bare" | "on" | "own") => () => {
        const { ground } = page();

        return {
          ground,
          badge: {
            bare: Look.make({ position: "absolute", color: "#171717" }),
            on: Look.make({ position: "absolute", color: "#171717", on: [ground] }),
            own: Look.merge(
              Surface.own({ label: "ownBadge", fill: "#ffffff", ink: "#171717" }),
              Look.make({ position: "absolute" }),
            ),
          }[fields],
        };
      };

      expect(yield* said({ "/app/page.css.ts": app("bare") })).toEqual([
        "SC114 Unresolved: page.css.ts badge, light scheme, at rest: text color #171717 on no fill of its own reads what lies under a positioned box with no fill of its own: this text lies over it, so the build cannot know the ratio. Give it an opaque fill (Surface.own), or name what it lies on (on: [...]).",
      ]);
      expect(yield* said({ "/app/page.css.ts": app("on") })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app("own") })).toEqual([]);
    }),
  );

  // S1.3, round c1 C5 and F12: what lies in a positioned box, and its ring, lie over whatever
  // is under the box where it is placed.
  it.effect("reads what lies in a positioned box, and its ring, over what the box names", () =>
    Effect.gen(function* () {
      const app =
        (box: "bare" | "on" | "onGround" | "onUnknown" | "own" | "ringed" | "ringedOn") => () => {
          const { ground } = page();
          const banner = Surface.own({ label: "posBanner", fill: "#111111", ink: "#ffffff" });
          const white = Surface.own({ label: "posBox", fill: "#ffffff", ink: "#171717" });

          return {
            ground,
            banner,
            // A static child of the box, drawn #171717 over the white page by default.
            child: Look.make({ color: "#171717" }),
            box: {
              bare: Look.make({ position: "absolute" }),
              on: Look.make({ position: "absolute", on: [banner] }),
              onGround: Look.make({ position: "absolute", on: [ground] }),
              onUnknown: Look.make({ position: "absolute", on: Surface.unknown }),
              own: Look.merge(white, Look.make({ position: "absolute" })),
              ringed: Look.merge(
                white,
                Focus.ring({ color: "#171717", width: "2px", gap: "2px" }),
                Look.make({ position: "absolute" }),
              ),
              ringedOn: Look.merge(
                white,
                Focus.ring({ color: "#171717", width: "2px", gap: "2px" }),
                Look.make({ position: "absolute", on: [ground] }),
              ),
            }[box],
          };
        };

      expect(yield* said({ "/app/page.css.ts": app("bare") })).toEqual([
        "SC114 Unresolved: page.css.ts box, where it is positioned: what lies in a positioned box with no opaque fill of its own reads what lies under the box where it is placed: what lies in it is drawn over that, so the build cannot know the ratio. Give it an opaque fill (Surface.own or Surface.make), or name the regions it lies on (on: [...]).",
      ]);

      // Over Surface.unknown, what lies in it is read over nothing.
      expect(yield* said({ "/app/page.css.ts": app("onUnknown") })).toEqual([
        "SC114 Unresolved: page.css.ts box, where it is positioned: what lies in a positioned box with no opaque fill of its own, on Surface.unknown reads a backdrop no row is read over: what lies in the box is read over the surfaces it lies on, so the build cannot know the ratio. Give it an opaque fill of its own (Surface.own or Surface.make): what lies in it is then drawn over that.",
      ]);

      // A box that names the banner is in it: the banner's statement holds what lies in it.
      expect(yield* said({ "/app/page.css.ts": app("on") })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app("onGround") })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app("own") })).toEqual([]);

      // A positioned ring of one color lies over Surface.unknown; named, it is read over the page.
      expect((yield* said({ "/app/page.css.ts": app("ringed") }))[0]).toMatch(
        /^SC114 Unresolved: page\.css\.ts box, light scheme, under :focus-visible.*focus outline color #171717/,
      );
      expect(yield* said({ "/app/page.css.ts": app("ringedOn") })).toEqual([]);
    }),
  );

  // Round c1 C1, C15, C16: text a pseudo-element draws in its own color was not read.
  it.effect("reads the text of ::before, ::first-letter and ::marker in their own colors", () =>
    Effect.gen(function* () {
      const app = (pseudo: "::before" | "::first-letter" | "::marker", color: string) => () => {
        const { ground } = page();

        return {
          ground,
          note: untyped(Look.make)(
            pseudo === "::before"
              ? {
                  [pseudo]: {
                    content: Css.content([Css.str("New")], { alt: "New" }),
                    color,
                  },
                }
              : { [pseudo]: { color } },
          ),
        };
      };

      for (const pseudo of ["::before", "::first-letter", "::marker"] as const) {
        expect((yield* said({ "/app/page.css.ts": app(pseudo, "#eeeeee") }))[0]).toMatch(
          new RegExp(
            `^SC112 LowContrast: page\\.css\\.ts note, light scheme, at rest, on the surface \\w+ in \\w+\\.css\\.ts, #ffffff: ${pseudo.replaceAll(":", "\\:")} text color #eee`,
          ),
        );
        expect(yield* said({ "/app/page.css.ts": app(pseudo, "#595959") })).toEqual([]);
      }
    }),
  );

  // S12, round c1 C4: a caller's override of a color was not read. An override of a key no
  // recipe of the app has is read as an element of its own, over what an element lies on by
  // default.
  it.effect("reads an override of a key no recipe has as an element of its own", () =>
    Effect.gen(function* () {
      const app = (color: string) => () => {
        const { ground } = page();
        const part = Part.make("app/Chip", Part.noFacts, { allow: ["color"] });

        return { ground, pale: Part.override(part, untyped(Look.make)({ color })) };
      };

      expect((yield* said({ "/app/page.css.ts": app("#eeeeee") }))[0]).toMatch(
        /^SC112 LowContrast: page\.css\.ts pale, light scheme, at rest, on the surface checkGround in page\.css\.ts, #ffffff: text color #eee/,
      );
      expect(yield* said({ "/app/page.css.ts": app("#595959") })).toEqual([]);
    }),
  );

  // S12: an exported override is read over every row of every recipe of its contract's key, as
  // the element it is passed to draws it. Read alone, the fill an override draws holds its own
  // ink and passes; over the recipe's row it lies under the recipe's placeholder too.
  it.effect("reads an exported override over every row of its key's recipes", () =>
    Effect.gen(function* () {
      const app = (key: string, fill: string) => () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts);

        // One key is given to `Part.make` once: a second contract of it is made from the first.
        const other =
          key === "app/Field"
            ? Part.also(field, Part.noFacts)
            : untyped(Part.make)(key, Part.noFacts);

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
            variants: {
              hint: Recipe.withDefault(
                {
                  plain: Look.make({ "::placeholder": { color: "#767676" } }),
                  strong: Look.make({ "::placeholder": { color: "#595959" } }),
                },
                "plain",
              ),
            },
          }),
          pale: Part.override(
            other,
            untyped(Surface.own)({ label: "overPale", fill, ink: "#000000" }),
          ),
        };
      };

      expect(yield* said({ "/app/page.css.ts": app("app/Field", "#eeeeee") })).toEqual([
        'SC112 LowContrast: page.css.ts pale over page.css.ts field { hint: "plain" }, light scheme, at rest: ::placeholder text color #767676 (#767676) on its element\'s backgroundColor #eee (#eeeeee) is 3.91:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: { hint: "plain" }, dark scheme, at rest. An override is read over every row of the recipes of its key, as its type passes it with every variant: change its color so it reads over each, or give it a fill of its own with Surface.own, so its text is read on that fill.',
      ]);

      // Made for a contract of another key, the override is never drawn on the field, and read
      // alone its fill holds its own ink. Over a fill the placeholder reads, it is taken.
      expect(yield* said({ "/app/page.css.ts": app("app/Badge", "#eeeeee") })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app("app/Field", "#ffffff") })).toEqual([]);
    }),
  );

  // `Override.compose(own, given)` joins a wrapper's own override with a caller's made for the
  // contract `Part.narrow` made of it: each passes over the recipe's row, and the two together draw
  // the placeholder on the pale fill. A caller's override made for the wrapped contract is a type
  // error there, and is read alone.
  it.effect("reads an override made for a narrowed contract with the wrapper's own", () =>
    Effect.gen(function* () {
      const app = (fill: string, narrowed: boolean) => () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

        const pale = Part.override(
          field,
          untyped(Surface.own)({ label: "overPale", fill, ink: "#000000" }),
        );

        const hinted = Look.make({ "::placeholder": { color: "#767676" } });

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
          }),
          pale,
          hinted: narrowed
            ? // SAFETY: `pale` sets the fill and the ink, which the types lose of a fill given as a
              // string; `Part.narrow` reads its classes again.
              untyped(Part.override)(untyped(Part.narrow)(field, pale), hinted)
            : Part.override(field, hinted),
        };
      };

      expect(yield* said({ "/app/page.css.ts": app("#eeeeee", true) })).toEqual([
        "SC112 LowContrast: page.css.ts pale with hinted over page.css.ts field, light scheme, at rest: ::placeholder text color #767676 (#767676) on its element's backgroundColor #eee (#eeeeee) is 3.91:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. An override is read over every row of the recipes of its key, as its type passes it with every variant: change its color so it reads over each, or give it a fill of its own with Surface.own, so its text is read on that fill.",
      ]);
      expect(yield* said({ "/app/page.css.ts": app("#eeeeee", false) })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app("#ffffff", true) })).toEqual([]);
    }),
  );

  // Round contracts1: one look made into overrides for two narrowed contracts of one field is one
  // text. Its narrowings were kept as one, and the build read it with both wrappers' own overrides,
  // a set no view composes. Each narrowing is read apart: with its own wrapper's override alone.
  it.effect("reads an override made for two narrowed contracts with each wrapper's own apart", () =>
    Effect.gen(function* () {
      const app = (shared: boolean) => () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

        const pale = Part.override(
          field,
          Surface.own({ label: "overPale", fill: "#eeeeee", ink: "#000000" }),
        );

        const hinted = Part.override(field, Look.make({ "::placeholder": { color: "#767676" } }));
        const raised = Look.make({ fontWeight: 700 });

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
          }),
          pale,
          hinted,
          raisedPale: Part.override(Part.narrow(field, pale), raised),
          // Of a look of its own, the two are two texts: the control.
          raisedHinted: shared
            ? Part.override(Part.narrow(field, hinted), raised)
            : Part.override(Part.narrow(field, hinted), Look.make({ fontWeight: 600 })),
        };
      };

      expect(yield* said({ "/app/page.css.ts": app(true) })).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": app(false) })).toEqual([]);
    }),
  );

  // Round contracts2 (mutation P2): a refusal at a recipe's field of a joined row is placed at the
  // caller's override, at a slot of its classes: its statements (here `on`, written first) are
  // made by the constructor that read them and name no line of the author's.
  it.effect("places a joined refusal at the override's classes, not its statements", () =>
    Effect.gen(function* () {
      const found = yield* refusedOf({
        "/app/page.css.ts": () => {
          const { ground } = page();
          const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

          return {
            ground,
            field: Recipe.make(field, {
              base: Look.merge(
                Surface.own({ label: "placedField", fill: "#ffffff", ink: "#171717" }),
                Look.make({ "::placeholder": { color: "#767676" } }),
              ),
            }),
            pale: Part.override(
              field,
              Look.merge(
                Look.make({ on: [ground] }),
                Surface.own({ label: "placedPale", fill: "#eeeeee", ink: "#000000" }),
              ),
            ),
          };
        },
      });

      const written = readFileSync(here, "utf8").split("\n");
      const line = written.findIndex((each) => each.includes(`label: "placedPale"`)) + 1;

      expect(found.map((each) => [each.code, each.file, each.line])).toEqual([
        ["SC112", here, line],
      ]);
    }),
  );

  // Round contracts2 (mutation J3): one look made for two narrowed contracts, where a wrapper's
  // own override sets only keys both narrowed, reaches one set by both narrowings: it is read,
  // and refused, once.
  it.effect("reads a set of overrides two narrowings reach once", () =>
    Effect.gen(function* () {
      const app = () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

        const pale = Part.override(
          field,
          Surface.own({ label: "oncePale", fill: "#eeeeee", ink: "#000000" }),
        );

        const wide = Part.override(
          field,
          Look.merge(
            Surface.own({ label: "onceWide", fill: "#f5f5f5", ink: "#000000" }),
            Look.make({ zIndex: 1 }),
          ),
        );

        const hint = untyped(Look.make)({ "::placeholder": { color: "#767676" } });

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "onceField", fill: "#ffffff", ink: "#171717" }),
          }),
          pale,
          wide,
          // SAFETY: the types lose the placeholder's color given as a string; `Part.narrow` reads
          // the classes again.
          hintedPale: untyped(Part.override)(untyped(Part.narrow)(field, pale), hint),
          hintedWide: untyped(Part.override)(untyped(Part.narrow)(field, wide), hint),
        };
      };

      const found = (yield* said({ "/app/page.css.ts": app })).map(
        (each) => /^SC112 LowContrast: (.*?), light scheme/.exec(each)?.[1],
      );

      expect(found).toEqual([
        "page.css.ts pale with hintedPale or hintedWide over page.css.ts field",
        "page.css.ts wide with hintedPale or hintedWide over page.css.ts field",
      ]);
    }),
  );

  // Round contracts1: an override of the key that sets a key the contract did not narrow, or a
  // key besides those it narrowed, is no wrapper's own, and is not read with the caller's.
  it.effect("reads a caller's override with the overrides of its narrowed keys alone", () =>
    Effect.gen(function* () {
      const app = (unrelated: Look.Any) => () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

        const tinted = Part.override(field, Look.make({ zIndex: 1 }));

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
          }),
          tinted,
          // The pale fill under the field's placeholder fails only together with the hint.
          unrelated: untyped(Part.override)(field, unrelated),
          hinted: Part.override(
            Part.narrow(field, tinted),
            Look.make({ "::placeholder": { color: "#767676" } }),
          ),
        };
      };

      // A fill alone: no key the contract narrowed (round contracts1 J5, J7).
      expect(
        yield* said({
          "/app/page.css.ts": app(
            Surface.own({ label: "overPale", fill: "#eeeeee", ink: "#000000" }),
          ),
        }),
      ).toEqual([]);

      // A fill and the narrowed key: one key it narrowed, and others (J6).
      expect(
        yield* said({
          "/app/page.css.ts": app(
            Look.merge(
              Surface.own({ label: "overPale", fill: "#eeeeee", ink: "#000000" }),
              Look.make({ zIndex: 2 }),
            ),
          ),
        }),
      ).toEqual([]);
    }),
  );

  // Round contracts1 J5: two overrides of the narrowed keys that set one key in common are no set a
  // view composes (`Override.compose` refuses two that set one key): each is read with the
  // caller's apart. Together, the pale fill of one under the other's grey would read 3.91:1.
  it.effect("reads no two own overrides that set one key in common together", () =>
    Effect.gen(function* () {
      const app = () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts);

        const pale = Part.override(
          field,
          Surface.own({ label: "overPale", fill: "#eeeeee", ink: "#000000" }),
        );

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
          }),
          pale,
          grey: Part.override(field, Look.make({ color: "#767676" })),
          raised: Part.override(Part.narrow(field, pale), Look.make({ fontWeight: 700 })),
        };
      };

      expect(yield* said({ "/app/page.css.ts": app })).toEqual([]);
    }),
  );

  // Round contracts1: a wrapper of a wrapper. The inner one narrows the field by `pale`, the outer
  // one the inner one's contract by `hinted`, made for it; the outer one's caller gives an override
  // made for the outer one's contract. A view composes the three on the field, and the build reads
  // them together.
  it.effect("reads the overrides of a wrapper of a wrapper together", () =>
    Effect.gen(function* () {
      const app = (hint: string) => () => {
        const { ground } = page();
        const field = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });

        const pale = Part.override(
          field,
          Surface.own({ label: "overPale", fill: "#eeeeee", ink: "#000000" }),
        );

        const paleField = Part.narrow(field, pale);

        const hinted = Part.override(
          paleField,
          untyped(Look.make)({ "::placeholder": { color: hint } }),
        );

        return {
          ground,
          field: Recipe.make(field, {
            base: Surface.own({ label: "overField", fill: "#ffffff", ink: "#171717" }),
          }),
          pale,
          hinted,
          // SAFETY: `hinted` sets the placeholder's color, which the types lose of a color given
          // as a string; `Part.narrow` reads its classes again.
          raised: untyped(Part.override)(
            untyped(Part.narrow)(paleField, hinted),
            Look.make({ fontWeight: 700 }),
          ),
        };
      };

      expect(yield* said({ "/app/page.css.ts": app("#767676") })).toEqual([
        `SC112 LowContrast: page.css.ts pale with hinted over page.css.ts field, light scheme, at rest: ::placeholder text color #767676 (#767676) on its element's backgroundColor #eee (#eeeeee) is 3.91:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. ${overFix}`,
        `SC112 LowContrast: page.css.ts pale with hinted with raised over page.css.ts field, light scheme, at rest: ::placeholder text color #767676 (#767676) on its element's backgroundColor #eee (#eeeeee) is 3.91:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. ${overFix}`,
      ]);
      expect(yield* said({ "/app/page.css.ts": app("#595959") })).toEqual([]);
    }),
  );

  // Round contracts1: two overrides of one text that state apart were read as the one made last,
  // with its statements, so `plain` was taken on the white ground where it draws 1.16:1.
  it.effect("refuses two overrides of the same classes that state apart (SC126)", () =>
    Effect.gen(function* () {
      const app = (second: "stated" | "nothing" | "alike", reversed: boolean) => () => {
        const { ground } = page();
        const band = Surface.make(ground, { label: "aliveBand", fill: "#212121", ink: "#ffffff" });
        const label = Part.make("app/Label", Part.noFacts);
        const make = () => Part.override(label, Look.make({ color: "#eeeeee" }));

        const looks = {
          stated: () => Look.make({ on: [band], color: "#eeeeee" }),
          nothing: () =>
            Look.make({ color: "#eeeeee", contrast: Contrast.nothing({ because: "a rule" }) }),
          alike: () => Look.make({ color: "#eeeeee" }),
        };

        const other = () => Part.override(label, looks[second]());

        const [plain, stated] = reversed ? [other(), make()].reverse() : [make(), other()];

        return {
          ground,
          band,
          label: Recipe.make(label, { base: Look.make({ display: "inline-block" }) }),
          plain,
          stated,
        };
      };

      for (const reversed of [false, true]) {
        for (const [second, apart] of [
          ["stated", "on"],
          ["nothing", "Contrast"],
        ] as const) {
          const found = yield* refusedWhole({ "/app/page.css.ts": app(second, reversed) });

          expect([`${found.code} ${found.tag}: ${found.message}`]).toEqual([
            expect.stringMatching(
              new RegExp(
                `^SC126 OverridesAlike: The overrides made at contrast\\.test\\.ts:\\d+ and at contrast\\.test\\.ts:\\d+ for app/Label set the same classes and give ${apart} apart: an element of app/Label drawn with either holds the same classes, so the build and the audit cannot tell which of the two it was drawn with\\. Make them one override that states what holds wherever it is drawn \\(in on, every surface it lies on\\), or tell them apart by a value one of them sets\\.$`,
              ),
            ),
          ]);
        }
      }

      // Two that state the same are one override: the build reads it over the label's row.
      expect((yield* said({ "/app/page.css.ts": app("alike", false) }))[0]).toMatch(
        /^SC112 LowContrast: page\.css\.ts plain or stated over page\.css\.ts label, light scheme/,
      );
    }),
  );

  // Round contracts2: a helper's two calls, and `map` of the curried `Part.override`, make two
  // overrides at one place. The store kept the later alone, so `plain` was read with `stated`'s
  // `on` and drawn #eeeeee on the white ground, 1.16:1.
  it.effect("refuses two overrides made at one place that state apart (SC126)", () =>
    Effect.gen(function* () {
      const app = (made: "helper" | "map" | "alike") => () => {
        const { ground } = page();
        const band = Surface.make(ground, { label: "siteBand", fill: "#212121", ink: "#ffffff" });
        const label = Part.make("app/Label", Part.noFacts);
        const plainLook = Look.make({ color: "#eeeeee" });
        const statedLook = Look.make({ on: [band], color: "#eeeeee" });
        const over = (on: boolean) => Part.override(label, on ? statedLook : plainLook);

        const pairs = {
          helper: () => [over(false), over(true)],
          map: () => [plainLook, statedLook].map(Part.override(label)),
          alike: () => [over(true), over(true)],
        };

        const [plain, stated] = pairs[made]();

        return {
          ground,
          band,
          label: Recipe.make(label, { base: Look.make({ display: "inline-block" }) }),
          plain,
          stated,
        };
      };

      for (const made of ["helper", "map"] as const) {
        const found = yield* refusedWhole({ "/app/page.css.ts": app(made) });

        expect([`${found.code} ${found.tag}: ${found.message}`]).toEqual([
          expect.stringMatching(
            /^SC126 OverridesAlike: Two overrides made at contrast\.test\.ts:\d+ for app\/Label set the same classes and give on apart: /,
          ),
        ]);
      }

      // The same override made twice at one place is one.
      expect(yield* said({ "/app/page.css.ts": app("alike") })).toEqual([]);
    }),
  );

  // Round contracts2: a banner drawn inside a band and a chip with a fill of its own, each
  // restyled with one color: one look, made for two keys with two `on`. Each element of a key
  // holds that key's recipe's classes too, so the build reads each over its own recipes with its
  // own statements, and refused neither apart (SC126 refused the two together).
  it.effect("reads one look made for two keys with each key's statements", () =>
    Effect.gen(function* () {
      const banner = (bannerOn: boolean) => () => {
        const { ground } = page();
        const band = Surface.make(ground, { label: "keysBand", fill: "#212121", ink: "#ffffff" });
        const part = Part.make("app/Banner", Part.noFacts);

        return {
          ground,
          band,
          banner: Recipe.make(part, { base: Look.make({ display: "block" }) }),
          bannerLight: Part.override(
            part,
            bannerOn
              ? Look.make({ on: [band], color: "#eeeeee" })
              : Look.make({ color: "#eeeeee" }),
          ),
        };
      };

      const chip = () => {
        const part = Part.make("app/Chip", Part.noFacts);

        return {
          chip: Recipe.make(part, {
            base: Surface.own({ label: "keysChip", fill: "#212121", ink: "#ffffff" }),
          }),
          chipLight: Part.override(part, Look.make({ color: "#eeeeee" })),
        };
      };

      expect(yield* said({ "/app/page.css.ts": banner(true), "/app/chip.css.ts": chip })).toEqual(
        [],
      );

      // Without its `on` the banner's is read over the ground, and named alone: `chipLight` is an
      // export of the same text another module made for the chip, which no banner is drawn with.
      expect(yield* said({ "/app/page.css.ts": banner(false), "/app/chip.css.ts": chip })).toEqual([
        expect.stringMatching(
          /^SC112 LowContrast: page\.css\.ts bannerLight over page\.css\.ts banner, light scheme, at rest, on the surface checkGround in page\.css\.ts, #ffffff: text color #eee/,
        ),
      ]);
    }),
  );

  // Round contracts1: two features each named their card "app/Card", and the build joined each
  // one's override to the other's recipe. One key given to `Part.make` at two places of a package
  // is refused; `Part.also` makes a second contract of a key from the first.
  it.effect("refuses one key given to Part.make at two places (SC125)", () =>
    Effect.gen(function* () {
      const base = Look.make({ display: "block" });

      const found = yield* refusedWhole({
        "/app/page.css.ts": page,
        "/app/billing.css.ts": () => ({
          billing: Recipe.make(Part.make("app/Card", Part.noFacts), { base }),
        }),
        "/app/profile.css.ts": () => ({
          profile: Recipe.make(Part.make("app/Card", Part.noFacts), { base }),
        }),
      });

      expect([`${found.code} ${found.tag}: ${found.message}`]).toEqual([
        expect.stringMatching(
          /^SC125 DuplicateKey: The contract key "app\/Card" is given to Part\.make at contrast\.test\.ts:\d+ and at contrast\.test\.ts:\d+: two contracts of one key are one component/,
        ),
      ]);

      // One place, run by one module: the one key. `Part.also` writes no key.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/arrow.css.ts": () => {
            const block = Part.make("app/Popover.arrow", Facts.arrow.block, {
              deny: ["display"],
            });

            return {
              block: Recipe.make(block, { base: Look.make({ display: "block" }) }),
              inline: Recipe.make(Part.also(block, Facts.arrow.inline, { deny: ["display"] }), {
                base: Look.make({ display: "block" }),
              }),
            };
          },
        }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses an inactive exemption on an explicitly enabled control", () =>
    Effect.gen(function* () {
      const faint = (enabled: string) =>
        looked({
          color: { rest: "#171717", [enabled]: "#eeeeee" },
          contrast: { [enabled]: Contrast.inactive },
        });

      const messages = yield* said({
        "/app/page.css.ts": page,
        "/app/enabled.css.ts": () => ({
          aria: faint(Cond.aria("disabled", "false")),
          native: faint(Cond.enabled),
        }),
      });

      expect(messages.filter((message) => message.includes("Contrast.inactive"))).toHaveLength(2);
    }),
  );

  // S15: Contrast.inactive at rest exempts an element that is never disabled.
  it.effect("refuses Contrast.inactive at rest, and takes it under a condition or a case", () =>
    Effect.gen(function* () {
      const part = Part.make("part", Part.noFacts);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/i.css.ts": () => ({
            faint: Look.make({ color: "#eeeeee", contrast: Contrast.inactive }),
          }),
        }),
      ).toEqual([
        "SC114 Unresolved: i.css.ts faint, at rest: Contrast.inactive reads whether the element is disabled: at rest it exempts an element that is never disabled, so the build cannot know the ratio. Put Contrast.inactive under Cond.disabled, or in the variant that disables it.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/i.css.ts": () => ({
            faint: Look.make({
              color: { rest: "#171717", [Cond.disabled]: "#eeeeee" },
              contrast: { [Cond.disabled]: Contrast.inactive },
            }),
            button: Recipe.make(part, {
              base: Look.make({ color: "#171717" }),
              variants: {
                off: Recipe.flag(Look.make({ color: "#eeeeee", contrast: Contrast.inactive })),
              },
            }),
          }),
        }),
      ).toEqual([]);
    }),
  );
});

// Round neon (scratchpad/review/neon): programs the build took, each drawn at a ratio no reader
// can read in Chromium, Firefox and WebKit.
describe("what a statement says, held where the row says otherwise", () => {
  it.effect("refuses text on a decor, in a merge and in a recipe's case, and takes a decor", () =>
    Effect.gen(function* () {
      const sentence = (element: string) =>
        `SC114 Unresolved: d.css.ts ${element}, where it sets color: text on a Surface.decor reads a fill whose element the decor states holds no text, and of which the check reads no color, so the build cannot know the ratio. Draw a fill that holds text with Surface.own({ fill, ink }), or leave the text and its color out of the decor's element.`;

      // C4: #dddddd on a decor of #eeeeee drew 1.17:1.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/d.css.ts": () => ({
            merged: untyped(Look.merge)(
              Surface.decor({ fill: "#eeeeee" }),
              Look.make({ color: "#dddddd" }),
            ),
          }),
        }),
      ).toEqual([sentence("merged")]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/d.css.ts": () => ({
            cased: untyped(Recipe.make)(Part.make("part", Part.noFacts), {
              base: Surface.decor({ fill: "#eeeeee" }),
              variants: { tone: { plain: Look.empty, pale: Look.make({ color: "#dddddd" }) } },
            }),
          }),
        }),
      ).toEqual([sentence('cased { tone: "pale" }')]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/d.css.ts": () => ({
            bar: Look.merge(Surface.decor({ fill: "#eeeeee" }), Look.make({ display: "block" })),
          }),
        }),
      ).toEqual([]);
    }),
  );

  it.effect("reads a pseudo-element's inherited color as its element's", () =>
    Effect.gen(function* () {
      const quote = () => Css.content([Css.str("\u201c")], { alt: "" });

      // Round gemini1: each was refused with a sentence of ::placeholder, which they have none of.
      for (const color of ["inherit", "unset", "currentColor"]) {
        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/q.css.ts": () => ({
              quoted: untyped(Look.make)({
                color: "#171717",
                "::before": { content: quote(), color },
                "::marker": { color },
              }),
            }),
          }),
        ).toEqual([]);
      }

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/q.css.ts": () => ({
            quoted: untyped(Look.make)({
              color: "#dddddd",
              "::before": { content: quote(), color: "inherit" },
            }),
          }),
        }),
      ).toEqual([
        expect.stringMatching(
          /^SC112 LowContrast: q\.css\.ts quoted, light scheme, at rest, on the surface checkGround in page\.css\.ts, #ffffff: text color #ddd /,
        ),
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/q.css.ts": () => ({
            quoted: untyped(Look.make)({
              "::before": { content: quote(), color: { rest: "#171717", [Cond.hover]: "inherit" } },
            }),
          }),
        }),
      ).toEqual([
        "SC114 Unresolved: q.css.ts quoted, light scheme, under :hover: ::before text on no fill of its own reads a color it takes from around its element, which the build does not know: neither sets one that holds here, so the build cannot know the ratio. Give ::before or its element a color that holds in every cell.",
      ]);
    }),
  );

  it.effect("reads a table's rows of a fill of their own over each branch", () =>
    Effect.gen(function* () {
      const rows = (even: "#262626" | "#f4f4f5", name: "tableDark" | "tableLight") => () => ({
        row: untyped(Surface.own)({
          label: name,
          fill: { rest: "#ffffff", [Cond.nth(2, 0)]: even },
          ink: "#171717",
        }),
      });

      // Round gemini1: the README drew the rows as a decor, which took #171717 cells on an
      // even row of #262626, 1.18:1.
      const [dark] = yield* said({
        "/app/page.css.ts": page,
        "/app/t.css.ts": rows("#262626", "tableDark"),
      });

      expect(dark).toMatch(
        /^SC112 LowContrast: t\.css\.ts row, light scheme, under :nth-child\(2n\+0\): text color #171717 \(#171717\) on backgroundColor #262626 \(#262626\) is 1\.18:1/,
      );

      expect(
        yield* said({ "/app/page.css.ts": page, "/app/t.css.ts": rows("#f4f4f5", "tableLight") }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses text a pseudo-element draws on a decor, and on a decor it draws", () =>
    Effect.gen(function* () {
      const refused = (look: () => Look.Any) =>
        said({ "/app/page.css.ts": page, "/app/d.css.ts": () => ({ badge: look() }) });

      const on = (fields: Fields) => () =>
        untyped(Look.merge)(Surface.decor({ fill: "#eeeeee" }), untyped(Look.make)(fields));

      const sentence = (where: string) =>
        `SC114 Unresolved: d.css.ts badge, ${where}: text on a Surface.decor reads a fill whose element the decor states holds no text, and of which the check reads no color, so the build cannot know the ratio. Draw a fill that holds text with Surface.own({ fill, ink }), or leave the text and its color out of the decor's element.`;

      const sale = () => Css.content([Css.str("Sale")], { alt: "Sale" });

      // Round gemini1 D1 and D3: #dddddd on a decor of #eeeeee drew 1.17:1 in Chromium, Firefox
      // and WebKit, by ::first-line and by ::before.
      expect(yield* refused(on({ "::first-line": { color: "#dddddd" } }))).toEqual([
        sentence("where it sets ::first-line.color"),
      ]);

      expect(yield* refused(on({ "::before": { content: sale(), color: "#dddddd" } }))).toEqual([
        sentence("where it sets ::before.color"),
      ]);

      expect(yield* refused(on({ "::first-letter": { WebkitTextFillColor: "#dddddd" } }))).toEqual([
        sentence("where it sets ::first-letter.WebkitTextFillColor"),
      ]);

      expect(yield* refused(on({ WebkitTextFillColor: "#dddddd" }))).toEqual([
        sentence("where it sets WebkitTextFillColor"),
      ]);

      expect(yield* refused(on({ "::placeholder": { color: "#dddddd" } }))).toEqual([
        sentence("where it sets ::placeholder.color"),
      ]);

      // Generated text in the color around the decor, which the check reads over another fill.
      expect(yield* refused(on({ "::after": { content: sale() } }))).toEqual([
        sentence("where ::after.content draws text"),
      ]);

      // A pseudo-element's own fill on a decor's row too: the build reads no color of the row.
      expect(
        yield* refused(
          on({
            "::after": Look.merge(
              Surface.own({ label: "decorBadge", fill: "#0058c4", ink: "#ffffff" }),
              Look.make({ content: sale() }),
            ),
          }),
        ),
      ).toEqual([sentence("where it sets ::after.color")]);

      // A decor a pseudo-element draws is a fill of its own there, which the types refuse text
      // on, and the build reads the pseudo-element's text over.
      expect(
        yield* refused(() =>
          Look.make({
            "::after": untyped(Look.merge)(
              Surface.decor({ fill: "#eeeeee" }),
              untyped(Look.make)({ content: sale(), color: "#dddddd" }),
            ),
          }),
        ),
      ).toEqual([
        "SC112 LowContrast: d.css.ts badge, light scheme, at rest: ::after text color #ddd (#dddddd) on its element's backgroundColor #eee (#eeeeee) is 1.17:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.",
      ]);

      // Content of no text, and a pseudo-element's fill of its own, are taken.
      expect(yield* refused(on({ "::after": { content: Css.str(""), display: "block" } }))).toEqual(
        [],
      );

      expect(
        yield* refused(() =>
          Look.make({
            "::after": Look.merge(
              Surface.decor({ fill: "#0058c4" }),
              Look.make({ content: Css.str("") }),
            ),
          }),
        ),
      ).toEqual([]);
    }),
  );

  it.effect("reads what a region's element writes beside the region, and its theme", () =>
    Effect.gen(function* () {
      // C2: a fill of text in white, an opacity of 0.1 and a white ring on a region of white
      // were taken, and drew 1.00:1 to 1.26:1.
      const region = (look: () => Look.Any) => () => ({
        region: untyped(Look.merge)(
          Surface.make(page().ground, { label: "neonRegion", fill: "#ffffff", ink: "#111111" }),
          look(),
        ),
      });

      const redrawn = (key: string) =>
        `SC115 SurfaceMisdrawn: the surface neonRegion in r.css.ts, drawn by r.css.ts region: this element is the surface and sets ${key}: its text is drawn in other colors than the surface's pair, held to 4.5:1 where it is made. Draw the text in an element on the region, or give it a surface of its own with Surface.own.`;

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/r.css.ts": region(() => untyped(Look.make)({ WebkitTextFillColor: "#ffffff" })),
        }),
      ).toEqual([redrawn("WebkitTextFillColor, which draws its text in another color")]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/r.css.ts": region(() => untyped(Look.make)({ opacity: 0.1 })),
        }),
      ).toEqual([redrawn("opacity of .1, which fades its text")]);

      const [ring] = yield* said({
        "/app/page.css.ts": page,
        "/app/r.css.ts": region(() => Focus.ring({ color: "#ffffff", width: "2px", gap: "2px" })),
      });

      // The ground both modules make at one place is named by the first module in path order.
      expect(ring).toMatch(
        /^SC112 LowContrast: r\.css\.ts region, light scheme, under :focus-visible, on the surface checkGround in page\.css\.ts, #ffffff: focus outline color #fff/,
      );

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/r.css.ts": region(() => Focus.ring({ color: "#0068d6", width: "2px", gap: "2px" })),
        }),
      ).toEqual([]);

      // C3: a region's theme of the tokens an own fill inside it reads drew 1.00:1, once taken.
      const [themed] = yield* said({
        "/app/page.css.ts": page,
        "/app/r.css.ts": () => {
          const brand = Token.vars("neonBrand", { fg: "#111111", bg: "#ffffff" });

          return {
            brand,
            region: Surface.make(page().ground, {
              label: "neonThemed",
              fill: "#ffffff",
              ink: "#111111",
              theme: Token.theme(brand, { fg: "#ffffff", bg: "#ffffff" }),
            }),
            child: Surface.own({ label: "neonChild", fill: brand.bg, ink: brand.fg }),
          };
        },
      });

      expect(themed).toMatch(
        /^SC112 LowContrast: r\.css\.ts child, light scheme, at rest, on the surface neonThemed in r\.css\.ts, #ffffff: text color neonBrand\.fg \(#ffffff\) on backgroundColor neonBrand\.bg \(#ffffff\) is 1\.00:1/,
      );
    }),
  );

  it.effect(
    "refuses each key of a region's element that redraws its text, and takes the rest",
    () =>
      Effect.gen(function* () {
        const region = (look: () => Look.Any) => () => ({
          region: untyped(Look.merge)(
            Surface.make(page().ground, { label: "neonKeys", fill: "#ffffff", ink: "#111111" }),
            look(),
          ),
        });

        const refused = (look: () => Look.Any) =>
          said({ "/app/page.css.ts": page, "/app/r.css.ts": region(look) });

        const redrawn = (key: string) =>
          `SC115 SurfaceMisdrawn: the surface neonKeys in r.css.ts, drawn by r.css.ts region: this element is the surface and sets ${key}: its text is drawn in other colors than the surface's pair, held to 4.5:1 where it is made. Draw the text in an element on the region, or give it a surface of its own with Surface.own.`;

        // Each was dropped from the check by a mutation no test caught (round gemini1 mutate.txt).
        expect(
          yield* refused(() => untyped(Look.make)({ "::placeholder": { color: "#ffffff" } })),
        ).toEqual([redrawn("::placeholder.color, which draws its placeholder in another color")]);

        expect(
          yield* refused(() =>
            Motion.animations(
              Motion.animate(
                Motion.keyframes({ from: { color: "#111111" }, to: { color: "#eeeeee" } }),
                { duration: "200ms" },
              ),
            ),
          ),
        ).toEqual([redrawn("animationName to keyframes that recolor its text")]);

        expect(
          yield* refused(() => Look.make({ opacity: { rest: 1, [Cond.checked]: 0.5 } })),
        ).toEqual([redrawn("opacity of .5 under :checked, which fades its text")]);

        // A shadow, a backdrop's blur, a blend of normal, a fade of a disabled cell and a reveal
        // draw the pair or nothing (round gemini1 R1 to R5 were refused).
        const host = Cond.mark("neonKeysHost");

        for (const look of [
          () =>
            Look.make({
              filter: Css.filter({ dropShadow: { y: "2px", blur: "4px", color: "#00000033" } }),
            }),
          () => Look.make({ backdropFilter: Css.filter({ blur: "8px" }) }),
          () => Look.make({ mixBlendMode: "normal" }),
          () => Look.make({ opacity: { rest: 1, [Cond.disabled]: 0.5 } }),
          () =>
            Reveal.onHover(Look.make({ opacity: 0 }), {
              focus: Cond.within(host, Cond.focusWithin),
              touch: "shown",
            }),
        ]) {
          expect(yield* refused(look)).toEqual([]);
        }

        // What recolors is a decor's alone, so no row of a region holds it.
        expect(thrown(() => untyped(Look.make)({ filter: Css.filter({ saturate: 0.2 }) }))).toMatch(
          /a look's filter is Css\.filter\(\{ dropShadow \}\)/,
        );

        expect(
          thrown(() => untyped(Look.make)({ backdropFilter: Css.filter({ saturate: 1.8 }) })),
        ).toMatch(/A backdrop filter of a look takes blur and dropShadow alone/);

        expect(thrown(() => untyped(Look.make)({ mixBlendMode: "difference" }))).toMatch(
          /a look's mixBlendMode is "normal"/,
        );
      }),
  );

  it.effect("reads where a region's keyframes of opacity hold it", () =>
    Effect.gen(function* () {
      const region =
        (frames: Readonly<Record<string, { readonly opacity: number }>>, fill: string) => () => ({
          region: Look.merge(
            Surface.make(page().ground, { label: "neonFaded", fill: "#ffffff", ink: "#111111" }),
            Motion.animations(
              untyped(Motion.animate)(untyped(Motion.keyframes)(frames), {
                duration: "200ms",
                fill,
              }),
            ),
          ),
        });

      const refused = (
        frames: Readonly<Record<string, { readonly opacity: number }>>,
        fill: string,
      ) => said({ "/app/page.css.ts": page, "/app/r.css.ts": region(frames, fill) });

      // Round gemini1 R3: held at 0.12 by its fill, the region's text drew 1.30:1 in Chromium,
      // Firefox and WebKit, and 1.33:1 in Firefox under forced colors.
      const [held] = yield* refused({ from: { opacity: 1 }, to: { opacity: 0.12 } }, "forwards");

      expect(held).toMatch(
        /^SC115 SurfaceMisdrawn: the surface neonFaded in r\.css\.ts, drawn by r\.css\.ts region: this element is the surface and sets animationName to keyframes that hold it at opacity \.12/,
      );

      // A popup that fades in ends at its own opacity, and one that leaves at none.
      expect(yield* refused({ from: { opacity: 0 }, to: { opacity: 1 } }, "both")).toEqual([]);
      expect(yield* refused({ from: { opacity: 1 }, to: { opacity: 0 } }, "forwards")).toEqual([]);
      // A run that fills none passes its frames in a moment.
      expect(yield* refused({ from: { opacity: 1 }, to: { opacity: 0.12 } }, "none")).toEqual([]);
    }),
  );

  it.effect("refuses a visited link over a translucent color, and takes an opaque one", () =>
    Effect.gen(function* () {
      // M3: rgb(0 0 0 / 0.58) beside #005fcc under :visited drew 2.66:1 in Firefox.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({
            link: untyped(Look.make)({
              color: { rest: Css.rgb(0, 0, 0, 0.58), [Cond.visited]: "#005fcc" },
            }),
          }),
        }),
      ).toEqual([
        "SC114 Unresolved: a.css.ts link, under :visited: text color #005fcc on a visited link reads the alpha of rgb(0 0 0/.58), which the link draws where it is not visited, and which the engines draw the visited color with, so the build cannot know the ratio. Make the color of the link where it is not visited opaque.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({
            link: Look.make({ color: { rest: "#595959", [Cond.visited]: "#005fcc" } }),
          }),
        }),
      ).toEqual([]);
    }),
  );

  // C9 and S5: a mask that changes is a scroller's fade, which follows its scroll, so the text
  // under a faded edge scrolls out of it whole; the build takes it over text with no statement.
  it.effect("takes a scroller's fade over its text, with no statement", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/m.css.ts": () => ({
            list: Look.merge(
              Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
              Look.make({ color: "#111111" }),
            ),
            column: Look.merge(
              Surface.scrollFade({ axis: "block", size: "2rem" }),
              Look.make({ color: "#111111" }),
            ),
          }),
        }),
      ).toEqual([]);
    }),
  );

  // Round leftovers1: on a box the reader could not scroll, the end edge stayed faded over its
  // text. The fade writes its overflow, and a merge that writes another is a type error
  // (test/types/scroll-fade.ts); a recipe's case that replaces it is refused here.
  it.effect("refuses a row that holds a scroller's fade and does not scroll", () =>
    Effect.gen(function* () {
      const base = () =>
        Look.merge(
          Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
          Look.make({ color: "#111111" }),
        );

      const hidden = () => ({
        list: Recipe.make(Part.make("list", Part.noFacts), {
          base: base(),
          variants: { fit: { wrap: Look.make({ overflowInline: "hidden" }), scroll: Look.empty } },
        }),
      });

      const scrolled = () => ({
        list: Recipe.make(Part.make("list", Part.noFacts), {
          base: base(),
          variants: { fit: { wrap: Look.make({ overflowInline: "scroll" }), scroll: Look.empty } },
        }),
      });

      expect(yield* said({ "/app/page.css.ts": page, "/app/m.css.ts": hidden })).toEqual([
        'SC114 Unresolved: m.css.ts list { fit: "wrap" }, where overflowInline is hidden: its text under the end edge Surface.scrollFade fades reads a fade the reader cannot scroll out of, as the box does not scroll, so the build cannot know the ratio. Leave overflowInline as Surface.scrollFade writes it, auto, in each row that holds the fade.',
      ]);
      expect(yield* said({ "/app/page.css.ts": page, "/app/m.css.ts": scrolled })).toEqual([]);
    }),
  );
});

it.effect("holds named queries to the capabilities of their marked container", () =>
  Effect.gen(function* () {
    const checkContainer = (containerType: "inline-size" | "size") =>
      said({
        "/app/query.css.ts": () => {
          const mark = Cond.mark("queryBox");

          return {
            frame:
              containerType === "size"
                ? Look.make({ mark, containerType: "size" })
                : Look.make({ mark, containerType: "inline-size" }),
            label: Look.make({
              display: { rest: "block", [Cond.minBlockSize(mark, "10rem")]: "flex" },
            }),
          };
        },
      });

    expect((yield* checkContainer("inline-size")).join(" ")).toContain("ContainerCapability");
    expect(yield* checkContainer("size")).toEqual([]);
  }),
);

it.effect("clamps relative OKLab lightness before checking contrast", () =>
  Effect.gen(function* () {
    const read = (relative: boolean) =>
      said({
        "/app/badge.css.ts": () => {
          const base = { label: "badge", fill: "#707070" } as const;

          return {
            badge: relative
              ? Surface.own({
                  ...base,
                  ink: Css.from("#0000ff", "oklab", { l: (l) => Css.plus(l, 0.8) }),
                })
              : Surface.own({ ...base, ink: "#ffffff" }),
          };
        },
      });

    expect(yield* read(false)).toEqual([]);
    const failures = yield* read(true);
    expect(failures.join(" ")).toContain("SC112 LowContrast");
  }),
);

it.effect("requires a named container to support the query wherever it runs", () =>
  Effect.gen(function* () {
    const read = (mode: "guarded" | "always" | "renamed" | "shared") =>
      said({
        "/app/size.css.ts": () => {
          const mark = Cond.mark("panelBox");
          const wide = Cond.minWidth("60rem");
          const tall = Cond.minBlockSize(mark, "10rem");

          const frame =
            mode === "renamed"
              ? Look.make({ mark, containerType: "size", containerName: Css.ident("custom") })
              : Look.make({ mark, containerType: { rest: "inline-size", [wide]: "size" } });

          const label =
            mode === "guarded"
              ? Look.make({ display: { rest: "block", [Cond.and(wide, tall)]: "flex" } })
              : Look.make({ display: { rest: "block", [tall]: "flex" } });

          if (mode === "shared")
            return { frame, label, second: looked({ mark, containerType: "size" }) };

          return { frame, label };
        },
      });

    expect(yield* read("guarded")).toEqual([]);
    expect((yield* read("shared")).join(" ")).toContain("ContainerCapability");
    expect((yield* read("always")).join(" ")).toContain("ContainerCapability");
    expect((yield* read("renamed")).join(" ")).toContain("ContainerCapability");
  }),
);

it.effect("separates local conditions on a marked container and its descendant", () =>
  Effect.gen(function* () {
    const read = (condition: typeof Cond.disabled | typeof Cond.focusVisible) =>
      said({
        "/app/local.css.ts": () => {
          const mark = Cond.mark("localPanel");
          const tall = Cond.minBlockSize(mark, "10rem");

          return {
            frame: looked({ mark, containerType: { rest: "inline-size", [condition]: "size" } }),
            child: looked({ display: { rest: "block", [Cond.and(condition, tall)]: "flex" } }),
          };
        },
      });

    expect((yield* read(Cond.focusVisible)).join(" ")).toContain("ContainerCapability");
    expect((yield* read(Cond.disabled)).join(" ")).toContain("ContainerCapability");
  }),
);

it.effect("allows a container name override only while the generated name is unused", () =>
  Effect.gen(function* () {
    const read = (overlap: boolean) =>
      said({
        "/app/renamed.css.ts": () => {
          const mark = Cond.mark("card");
          const other = Css.ident("other");
          const frame = { mark, containerType: "inline-size" } as const;
          const query = Cond.and(Cond.dark, Cond.minInlineSize(mark, "20rem"));

          return {
            card: overlap
              ? Look.make({ ...frame, containerName: { [Cond.dark]: other } })
              : Look.make({ ...frame, containerName: { [Cond.not(Cond.dark)]: other } }),
            label: Look.make({ display: { rest: "block", [query]: "flex" } }),
          };
        },
      });

    expect((yield* read(true)).join(" ")).toContain("ContainerCapability");
    expect(yield* read(false)).toEqual([]);
  }),
);
