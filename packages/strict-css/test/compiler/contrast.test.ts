// The build's check of contrast (src/internal/contrast.ts), run on a table of style modules as
// one app: each code it refuses with, for a program that fails a reader, beside the program that
// answers it, which it takes.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import { appRefused, compile, diagnose } from "../../src/internal/compiler.ts";
import { both, type Schemes } from "../../src/internal/schemes.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { thrown } from "../thrown.ts";
import { classOf, untyped } from "../untyped.ts";
import { table } from "./table.ts";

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

// A page of white, with near-black text: what most modules below lie on.
const page = () => ({
  ground: Surface.ground("checkGround", { fill: "#ffffff", ink: "#171717" }),
});

describe("text on its own fill (SC112 LowContrast)", () => {
  it.effect("is refused at 4.47:1 and taken at 4.54:1, with no rounding of the ratio", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/card.css.ts": () => ({
          card: Look.make({ color: "#777777", backgroundColor: "#ffffff" }),
        }),
      });

      expect(refused).toEqual([
        "SC112 LowContrast: card.css.ts card, light scheme, at rest: text color #777 (#777777) on backgroundColor #fff (#ffffff) is 4.47:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. Change a color, or say what the color draws with contrast.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/card.css.ts": () => ({
            card: Look.make({ color: "#767676", backgroundColor: "#ffffff" }),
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
          card: Look.make({ color: "#777777", backgroundColor: "#ffffff" }),
        }),
      });

      expect(found?.file).toBe(here);
      expect(found?.line).toBeGreaterThan(0);
    }),
  );

  it.effect("names the recipe's row and the branch under the pointer", () =>
    Effect.gen(function* () {
      const part = Part.make(Part.noFacts);

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/button.css.ts": () => ({
          button: Recipe.make(part, {
            base: Look.make({ color: "#ffffff", backgroundColor: "#0068d6" }),
            variants: {
              tone: {
                accent: Look.empty,
                hot: Look.make({
                  backgroundColor: { rest: "#0068d6", [Cond.hover]: "#3a80de" },
                }),
              },
            },
          }),
        }),
      });

      expect(refused).toEqual([
        'SC112 LowContrast: button.css.ts button { tone: "hot" }, light scheme, under :hover: text color #fff (#ffffff) on backgroundColor #3a80de (#3a80de) is 3.94:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: { tone: "hot" }, dark scheme, under :hover. Change a color, or say what the color draws with contrast.',
      ]);
    }),
  );

  it.effect("holds a mark and large text to 3:1, and a statement says which", () =>
    Effect.gen(function* () {
      const looks = (ink: Css.Value<"color", never>) => () => ({
        mark: Look.make({ color: ink, backgroundColor: "#ffffff", contrast: Contrast.mark }),
        large: Look.make({ color: ink, backgroundColor: "#ffffff", fontSize: "1.5rem" }),
        bold: Look.make({
          color: ink,
          backgroundColor: "#ffffff",
          fontSize: "18.67px",
          fontWeight: 700,
        }),
      });

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/m.css.ts": looks(Css.rgb(149, 149, 149)),
      });

      expect(refused.map((line) => line.slice(0, line.indexOf(" (WCAG")))).toEqual([
        "SC112 LowContrast: m.css.ts mark, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; a mark needs 3:1",
        "SC112 LowContrast: m.css.ts large, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; large text needs 3:1",
        "SC112 LowContrast: m.css.ts bold, light scheme, at rest: text color rgb(149 149 149) (#959595) on backgroundColor #fff (#ffffff) is 2.99:1 at worst rounding; large text needs 3:1",
      ]);

      expect(
        yield* said({ "/app/page.css.ts": page, "/app/m.css.ts": looks(Css.rgb(148, 148, 148)) }),
      ).toEqual([]);
    }),
  );

  it.effect("reads both schemes unless the look pins one", () =>
    Effect.gen(function* () {
      const both = Look.make({
        color: Css.lightDark("#171717", "#555555"),
        backgroundColor: Css.lightDark("#ffffff", "#0a0a0a"),
      });

      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/s.css.ts": () => ({ both }),
      });

      expect(refused).toEqual([
        "SC112 LowContrast: s.css.ts both, dark scheme, at rest: text color light-dark(#171717,#555) (#555555) on backgroundColor light-dark(#fff,#0a0a0a) (#0a0a0a) is 2.65:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, or say what the color draws with contrast.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/s.css.ts": () => ({ light: Look.merge(both, Look.make({ colorScheme: "light" })) }),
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
          text: Look.make({ color: ink.text, backgroundColor: "#ffffff" }),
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

  it.effect(
    "composites an opacity below 1 over what the element lies on, and takes it inactive",
    () =>
      Effect.gen(function* () {
        const dimmed = Look.make({ color: "#171717", backgroundColor: "#ffffff", opacity: 0.3 });

        const refused = yield* said({
          "/app/page.css.ts": page,
          "/app/o.css.ts": () => ({ dimmed }),
        });

        expect(refused[0]).toMatch(
          /^SC112 LowContrast: o\.css\.ts dimmed, light scheme, at rest, on the surface checkGround, #ffffff: text color #171717 \(#b8b8b8\) on backgroundColor #fff \(#ffffff\) is 1\.94:1/,
        );

        expect(
          yield* said({
            "/app/page.css.ts": page,
            "/app/o.css.ts": () => ({
              dimmed: Look.replace(dimmed, Look.make({ opacity: 0.3 })),
              off: Look.merge(dimmed, Look.make({ contrast: Contrast.inactive })),
            }),
          }),
        ).toHaveLength(1);
      }),
  );

  it.effect("reads a placeholder's color over its element's fill", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/i.css.ts": () => ({
          input: Look.make({
            color: "#171717",
            backgroundColor: "#ffffff",
            "::placeholder": { color: "#a9a9a9" },
          }),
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
      name: "dim",
      fill: { rest: "#e0e0e0", [Cond.forcedColors]: Css.system("Canvas") },
      ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
    });

    const muted = Look.make({ color: "#707070" });

    return { ground, dim, muted: on ? Look.merge(muted, Look.make({ on: [ground] })) : muted };
  };

  it.effect("is read over every surface the app makes, where on names none", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/s.css.ts": app(false) })).toEqual([
        "SC112 LowContrast: s.css.ts muted, light scheme, at rest, on the surface dim, #e0e0e0: text color #707070 (#707070) on no fill of its own (#e0e0e0) is 3.75:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface dim, #e0e0e0. Change a color, or say what the color draws with contrast.",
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
        Look.make({
          on: Surface.unknown,
          color: "#ffffff",
          backgroundColor: Css.rgb(0, 0, 0, Css.number(alpha, { min: 0, max: 1 })),
        });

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

describe("two system colors under forced colors, kept as written (SC112, rule 7)", () => {
  const app = (ink: "ButtonText" | "HighlightText") => () => ({
    ...page(),
    chosen: Look.make({
      forcedColorAdjust: "none",
      color: { rest: "#ffffff", [Cond.forcedColors]: Css.system(ink) },
      backgroundColor: { rest: "#0050a8", [Cond.forcedColors]: Css.system("Highlight") },
    }),
  });

  it.effect("are compared by name: a pair forced colors keep apart, or refused", () =>
    Effect.gen(function* () {
      expect(yield* said({ "/app/f.css.ts": app("ButtonText") })).toEqual([
        "SC112 LowContrast: f.css.ts chosen, light scheme, under @media (forced-colors: active), forcedColorAdjust none: text color ButtonText on backgroundColor Highlight is no pair forced colors keep apart. Use HighlightText on Highlight. Change a color, or say what the color draws with contrast.",
      ]);

      expect(yield* said({ "/app/f.css.ts": app("HighlightText") })).toEqual([]);
    }),
  );

  it.effect(
    "are not compared in a cell of the pointer alone, where the palette is the user's",
    () =>
      Effect.gen(function* () {
        expect(
          yield* said({
            "/app/f.css.ts": () => ({
              ...page(),
              hovered: Look.make({
                forcedColorAdjust: "none",
                color: { rest: "#ffffff", [Cond.forcedColors]: Css.system("HighlightText") },
                backgroundColor: {
                  rest: "#0050a8",
                  [Cond.forcedColors]: {
                    rest: Css.system("Highlight"),
                    [Cond.hover]: Css.system("Canvas"),
                  },
                },
              }),
            }),
          }),
        ).toEqual([]);
      }),
  );
});

describe("a fill with no color stated on it (SC113 Unstated)", () => {
  it.effect("is refused, and taken where it says it draws no text", () =>
    Effect.gen(function* () {
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/u.css.ts": () => ({ bar: Look.make({ backgroundColor: "#d0d0d0" }) }),
        }),
      ).toEqual([
        "SC113 Unstated: u.css.ts bar paints backgroundColor #d0d0d0, light scheme, at rest, and in 1 more cell of this row and sets no color, so the build cannot know the text drawn on it. Set color, or say it draws no text with contrast: Contrast.nothing.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/u.css.ts": () => ({
            bar: Look.make({ backgroundColor: "#d0d0d0", contrast: Contrast.nothing }),
          }),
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
            bar: Look.make({ backgroundColor: "#0b1220", color: "inherit" }),
          }),
        }),
      ).toEqual([
        "SC113 Unstated: u.css.ts bar paints backgroundColor #0b1220, light scheme, at rest, and in 1 more cell of this row and sets color to inherit, the color of the element around it, which the build cannot know. Set a color that is no keyword of what is around it, or say it draws no text with contrast: Contrast.nothing.",
      ]);
    }),
  );
});

describe("a value the build cannot know (SC114 Unresolved)", () => {
  const swatch = Part.facts({ vars: { color: "color" } });
  const part = Part.make(swatch);

  it.effect("is refused where a part writes the color when the page runs", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/page.css.ts": page,
        "/app/w.css.ts": () => ({
          swatch: Recipe.make(part, {
            base: Look.make({ backgroundColor: swatch.vars.color, color: "#171717" }),
          }),
        }),
      });

      expect(refused[0]).toMatch(
        /^SC114 Unresolved: w\.css\.ts swatch, light scheme, at rest, on the surface checkGround, #ffffff: text color #171717 on backgroundColor var\(--color\) reads var\(--color\), which the part writes when the page runs, so the build cannot know the ratio\./,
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
                base: Look.make({ backgroundColor: opaque, color: Css.contrastColor(opaque) }),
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
          native: Look.make({ color: "#171717", backgroundColor: Css.system("Field") }),
        }),
      });

      expect(refused[0]).toMatch(
        /^SC114 Unresolved: .* reads the system color Field, which is the user's, so the build cannot know the ratio\./,
      );
    }),
  );
});

describe("a surface (SC115 SurfaceNotOpaque)", () => {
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
              name: "wash",
              fill: {
                rest: Css.mix(ink.tint, 10, "transparent"),
                [Cond.forcedColors]: Css.system("Canvas"),
              },
              ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
            }),
          };
        },
      });

      expect(refused).toEqual([
        "SC115 SurfaceNotOpaque: the surface wash, light scheme, at rest: its fill color-mix(in oklab,checkWash.tint 10%,transparent) has an alpha of 0.1. What lies on a surface is checked over its fill alone: make the fill opaque.",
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
              name: "grey",
              fill: { rest: "#e0e0e0", [Cond.forcedColors]: Css.system("Canvas") },
              ink: { rest: "#808080", [Cond.forcedColors]: Css.system("CanvasText") },
            }),
          };
        },
      });

      expect(refused).toEqual([
        "SC115 SurfaceNotOpaque: the surface grey, light scheme, at rest: its ink #808080 (#808080) is 2.99:1 over its fill #e0e0e0 (#e0e0e0) at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
      ]);
    }),
  );

  it.effect("is refused where an element that is the surface paints another fill", () =>
    Effect.gen(function* () {
      const part = Part.make(Part.noFacts);

      const refused = yield* said({
        "/app/s.css.ts": () => {
          const { ground } = page();

          const raised = Surface.make(ground, {
            name: "raised",
            fill: { rest: "#f4f4f4", [Cond.forcedColors]: Css.system("Canvas") },
            ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
          });

          return {
            ground,
            raised,
            zone: Recipe.make(part, {
              base: raised,
              variants: {
                over: Recipe.flag(Look.make({ backgroundColor: "#dde8f4" })),
              },
            }),
          };
        },
      });

      expect(refused).toEqual([
        "SC115 SurfaceNotOpaque: the surface raised, drawn by s.css.ts zone { over: true }: this element is the surface and paints #dde8f4 or another color in place of the surface's fill or ink. What lies on a surface is read over the surface's fill: draw another fill with another Surface.make.",
      ]);
    }),
  );
});

describe("a theme of what a surface reads", () => {
  const app = (accent: "#0068d6" | "#9ab8de") => () => {
    const palette = Token.vars("checkPalette", {
      bg: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
      fg: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
      accent: "#0068d6",
    });

    const ground = Surface.ground("checkPaletteGround", { fill: palette.bg, ink: palette.fg });

    return {
      palette,
      ground,
      // A region of a dark page: its text is read on its fill, with its own colors.
      dark: Token.theme(palette, {
        bg: { rest: "#0a0a0a", [Cond.forcedColors]: Css.system("Canvas") },
        fg: { rest: "#ededed", [Cond.forcedColors]: Css.system("CanvasText") },
        accent,
      }),
      link: Look.make({ color: palette.accent }),
    };
  };

  it.effect("is read where it lies, jointly with the surface whose fill it themes", () =>
    Effect.gen(function* () {
      const refused = yield* said({ "/app/h.css.ts": app("#0068d6") });

      expect(refused).toHaveLength(1);
      expect(refused[0]).toMatch(
        /^SC112 LowContrast: h\.css\.ts link, light scheme, at rest, under the theme of checkPalette made at .+, on the surface checkPaletteGround, #0a0a0a: text color checkPalette\.accent \(#0068d6\) on no fill of its own \(#0a0a0a\) is 3\.\d\d:1/,
      );

      expect(yield* said({ "/app/h.css.ts": app("#9ab8de") })).toEqual([]);
    }),
  );
});

describe("what a style module refuses of a statement when it runs", () => {
  const ground = () => Surface.ground("runGround", { fill: "#ffffff", ink: "#171717" });

  const answered = {
    fill: { rest: "#f4f4f4", [Cond.forcedColors]: Css.system("Canvas") },
    ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
  } as const;

  it.each([
    [
      "a statement of contrast that is no value of Contrast",
      () => untyped(Look.make)({ contrast: "text" }),
      'InvalidValue Look.make: contrast: "text" is not taken. It takes Contrast.text, Contrast.mark, Contrast.nothing or Contrast.inactive, or those by condition.',
    ],
    [
      "a list of surfaces with a look that is none",
      () => untyped(Look.make)({ on: ["raised"] }),
      'InvalidValue Look.make: on: ["raised"] is not taken. It takes a list of the surfaces the element lies on, each made by Surface.ground or Surface.make, or Surface.unknown alone.',
    ],
    [
      "no surface at all",
      () => untyped(Look.make)({ on: [] }),
      "InvalidValue Look.make: on: [] is not taken. It takes a list of the surfaces the element lies on, each made by Surface.ground or Surface.make, or Surface.unknown alone.",
    ],
    [
      "a theme of a ground, which Surface.make makes a surface of",
      () =>
        untyped(Token.theme)(Surface.ground("runThemed", { fill: "#ffffff", ink: "#171717" }), {
          fill: "#000000",
        }),
      "InvalidValue Token.theme(runThemed): a ground made by Surface.ground is not taken. A ground takes no theme: Surface.make(ground, { name, fill, ink }) makes a surface of it, and the build checks what lies on a surface against its fill.",
    ],
    [
      "two surfaces of one name and other colors",
      () => {
        Surface.make(ground(), { name: "twice", ...answered });
        Surface.make(ground(), {
          name: "twice",
          fill: { rest: "#eeeeee", [Cond.forcedColors]: Css.system("Canvas") },
          ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
        });
      },
      'InvalidValue Surface.make: "twice" is not taken. A surface of this name is made already, with other colors: give each surface a name of its own.',
    ],
    [
      "two variants that state contrast for one row, and no compound",
      () =>
        untyped(Recipe.make)(Part.make(Part.noFacts), {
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
    expect(classOf(Look.make({ display: "grid", contrast: Contrast.nothing }))).toBe(
      classOf(Look.make({ display: "grid" })),
    );
  });

  it("takes a surface's look as a look, and in an override, whose statements make no class", () => {
    const raised = Surface.make(ground(), { name: "kept", ...answered });
    const part = Part.make(Part.noFacts, { tokens: [ground()] });

    expect(Look.isLook(raised)).toBe(true);
    expect(Surface.isSurface(raised)).toBe(true);
    expect(classOf(Part.override(part, raised))).toBe(
      classOf(Part.override(part, Look.omit(raised, ["surface"]))),
    );
  });
});

// What a probe sets beside its color and fill: a filter or a blend mode, and a size and weight.
interface Effected {
  readonly filter?: unknown;
  readonly mixBlendMode?: string;
}

// What a probe of a size's zoom sets beside its color, fill and size.
interface Zoomed {
  readonly fontSize?: string;
  readonly zoom?: number | string;
  readonly fontSizeAdjust?: number;
  readonly scale?: unknown;
  readonly transform?: unknown;
}

interface Sized {
  readonly fontSize: unknown;
  readonly fontWeight?: number | string;
}

// What the first verification of the whole-app check found it passed or refused wrongly. Each
// pair is what Chromium, Firefox and WebKit draw (scratchpad/verify-b1-contrast/drawn.txt).
describe("what changes the colors besides a color and a fill", () => {
  it.effect("reads an opacity with no color over each surface, in the surface's ink", () =>
    Effect.gen(function* () {
      // Drawn #171717 at 0.4 over white: 2.55:1.
      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({ faded: Look.make({ opacity: 0.4 }) }),
        }),
      ).toEqual([
        "SC112 LowContrast: a.css.ts faded, light scheme, at rest, on the surface checkGround, #ffffff, in the surface's ink: text color checkGround.ink (#a2a2a2) on no fill of its own (#ffffff) is 2.52:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface checkGround, #ffffff, in the surface's ink. Change a color, or say what the color draws with contrast.",
      ]);

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/a.css.ts": () => ({ faded: Look.make({ opacity: 0.9 }) }),
        }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses an image with no color stated on it, and takes one that draws no text", () =>
    Effect.gen(function* () {
      const image = Css.linearGradient("90deg", "#ffffff", "#eeeeee");

      const banner = (stated: boolean) => () => ({
        banner: stated
          ? Look.make({ backgroundImage: image, contrast: Contrast.nothing })
          : Look.make({ backgroundImage: image }),
      });

      expect(yield* said({ "/app/page.css.ts": page, "/app/b.css.ts": banner(false) })).toEqual([
        "SC113 Unstated: b.css.ts banner paints backgroundImage linear-gradient(90deg,#fff,#eee), light scheme, at rest, and in 1 more cell of this row and sets no color, so the build cannot know the text drawn on it. Set color, or say it draws no text with contrast: Contrast.nothing.",
      ]);

      expect(yield* said({ "/app/page.css.ts": page, "/app/b.css.ts": banner(true) })).toEqual([]);
    }),
  );

  it.effect("refuses a filter and a blend mode where text is drawn, and takes a shadow", () =>
    Effect.gen(function* () {
      const drawn = (fields: Effected) => () => ({
        // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
        e: untyped(Look.make)({ color: "#171717", backgroundColor: "#ffffff", ...fields }),
      });

      // Drawn: contrast(0.2) at 1.87:1, screen at 1.00:1.
      for (const fields of [
        { filter: Css.filter({ contrast: 0.2 }) },
        { mixBlendMode: "screen" },
      ]) {
        const [found] = yield* said({ "/app/page.css.ts": page, "/app/e.css.ts": drawn(fields) });

        expect(found).toMatch(/^SC114 Unresolved: e\.css\.ts e, at rest: (filter|mixBlendMode) /);
      }

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/e.css.ts": drawn({
            filter: Css.filter({ dropShadow: { blur: "1px", color: "#000000" } }),
          }),
        }),
      ).toEqual([]);
    }),
  );
});

// Round b2 of the verification: each drawn in Chromium, Firefox and WebKit below the ratio, or
// above it where the build refused (scratchpad/verify-b2-contrast drawn.txt).
describe("what draws the fill elsewhere, or not at all", () => {
  it.effect("reads text clipped to its fill over what is under the element", () =>
    Effect.gen(function* () {
      const clipped = (color: string) => () => ({
        // SAFETY: a hex color, which `Look.make` reads again.
        clipped: untyped(Look.make)({ color, backgroundColor: "#000000", backgroundClip: "text" }),
      });

      // White glyphs on the white page: 1.00:1.
      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": clipped("#ffffff"),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: f\.css\.ts clipped, light scheme, at rest, on the surface checkGround, #ffffff: text color #fff \(#ffffff\) on no fill of its own \(#ffffff\) is 1\.00:1/,
      );

      // A transparent color draws the glyphs in the fill: black on white, 21:1.
      expect(
        yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": clipped("transparent") }),
      ).toEqual([]);

      const [mixed] = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": clipped("#ffffff80"),
      });

      expect(mixed).toMatch(
        /^SC114 Unresolved: f\.css\.ts clipped, at rest: text color #ffffff80 over backgroundClip text /,
      );
    }),
  );

  it.effect("reads an element of display: contents with no fill", () =>
    Effect.gen(function* () {
      // The fill is computed and never painted: white text on the white page, 1.00:1.
      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": () => ({
          contents: Look.make({
            display: "contents",
            color: "#ffffff",
            backgroundColor: "#000000",
          }),
        }),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: f\.css\.ts contents, light scheme, at rest, on the surface checkGround, #ffffff: text color #fff \(#ffffff\) on no fill of its own \(#ffffff\) is 1\.00:1/,
      );
    }),
  );

  it.effect("reads a visited fill with the alpha of the fill that is not visited", () =>
    Effect.gen(function* () {
      const link = (rest: string) => () => ({
        // SAFETY: hex colors, which `Look.make` reads again.
        link: untyped(Look.make)({
          color: { rest: "#171717", [Cond.visited]: "#ffffff" },
          backgroundColor: { rest, [Cond.visited]: "#000000" },
        }),
      });

      // Firefox draws the visited link white on the white page: 1.00:1.
      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/f.css.ts": link("transparent"),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: f\.css\.ts link, light scheme, under :visited, on the surface checkGround, #ffffff: text color #fff \(#ffffff\) on backgroundColor transparent \(#ffffff\) is 1\.00:1/,
      );

      expect(yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": link("#ffffff") })).toEqual(
        [],
      );
    }),
  );
});

describe("keyframes that end and fill forwards", () => {
  it.effect("reads the colors of their last frame, where the element stays", () =>
    Effect.gen(function* () {
      const ended = (fill: "forwards" | "none") => () => ({
        // SAFETY: a fill mode, which `Look.make` reads again.
        label: untyped(Look.make)({
          color: "#171717",
          backgroundColor: "#ffffff",
          animationName: Look.keyframes({ to: { color: "transparent" } }),
          animationDuration: "1s",
          animationFillMode: fill,
        }),
      });

      // The label is gone once they end: rgba(0, 0, 0, 0) in every engine.
      const [found] = yield* said({ "/app/page.css.ts": page, "/app/k.css.ts": ended("forwards") });

      expect(found).toMatch(
        /^SC112 LowContrast: k\.css\.ts label, light scheme, at rest, once its keyframes end and fill forwards: text color transparent \(#ffffff\) on backgroundColor #fff \(#ffffff\) is 1\.00:1/,
      );

      // Keyframes that end and leave the element as it is draw it for a moment alone.
      expect(yield* said({ "/app/page.css.ts": page, "/app/k.css.ts": ended("none") })).toEqual([]);
    }),
  );
});

// Round b3 of verification: frames the check did not read, each drawn at 1.16:1 or 1.56:1 in
// Chromium, Firefox and WebKit once the animation is over (scratchpad/verify-b3-contrast
// drawn.txt K1 to K7; verify-b3-rules framesAlternate).
// What a probe of keyframes sets beside its color and fill.
interface Animated {
  readonly animationName: unknown;
  readonly animationDuration: string;
  readonly animationDirection?: string;
  readonly animationIterationCount?: number;
  readonly animationFillMode?: string;
  readonly animationDelay?: string;
  readonly animationPlayState?: string;
}

describe("the frame keyframes hold an element in", () => {
  const held = (fields: Animated) => () => ({
    // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
    label: untyped(Look.make)({ color: "#171717", backgroundColor: "#ffffff", ...fields }),
  });

  const verdict = (found: string | undefined): string =>
    /: (text color .*?) is (\d\.\d\d:1)/
      .exec(found ?? "")
      ?.slice(1)
      .join(" is ") ?? `${found}`;

  it.effect("reads the frame they end on from their direction and count", () =>
    Effect.gen(function* () {
      const frames = Look.keyframes({ from: { color: "#eeeeee" }, to: { color: "#171717" } });

      const ends = (direction: string, count: number) =>
        said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: frames,
            animationDuration: "1s",
            animationDirection: direction,
            animationIterationCount: count,
            animationFillMode: "forwards",
          }),
        });

      // alternate, twice: the second run is backwards and ends on `from`.
      expect(verdict((yield* ends("alternate", 2))[0])).toBe(
        "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1",
      );
      expect(verdict((yield* ends("reverse", 1))[0])).toBe(
        "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1",
      );
      expect(yield* ends("alternate", 3)).toEqual([]);
      expect(yield* ends("alternate-reverse", 2)).toEqual([]);
    }),
  );

  it.effect("reads the frame a fractional count ends on, and refuses one between two frames", () =>
    Effect.gen(function* () {
      const [onFrame] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Look.keyframes({ "60%": { color: "#eeeeee" } }),
          animationDuration: "1s",
          animationIterationCount: 0.6,
          animationFillMode: "forwards",
        }),
      });

      expect(verdict(onFrame)).toBe(
        "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1",
      );

      const between = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Look.keyframes({ to: { color: "#eeeeee" } }),
          animationDuration: "1s",
          animationIterationCount: 0.5,
          animationFillMode: "forwards",
        }),
      });

      expect(between).toEqual([
        'SC114 Unresolved: k.css.ts label, at rest: text color #171717 on backgroundColor #fff, held by its keyframes reads a moment between two frames of "color", at 50% of an iteration, so the build cannot know the ratio. End the keyframes on a frame of their own, or fill none.',
      ]);
    }),
  );

  it.effect("reads the first frame held through a long delay or while paused", () =>
    Effect.gen(function* () {
      const first = (fields: Omit<Animated, "animationName" | "animationDuration">) =>
        said({
          "/app/page.css.ts": page,
          "/app/k.css.ts": held({
            animationName: Look.keyframes({ from: { color: "#eeeeee" } }),
            animationDuration: "1s",
            ...fields,
          }),
        });

      for (const fields of [
        { animationFillMode: "backwards", animationDelay: "3600s" },
        { animationFillMode: "both", animationPlayState: "paused" },
      ]) {
        const [found] = yield* first(fields);

        expect(found).toContain("while its keyframes hold their first frame");
        expect(verdict(found)).toBe(
          "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1",
        );
      }

      // A first frame held for 200ms is a moment of the entrance, as the keyframes run.
      expect(yield* first({ animationFillMode: "both", animationDelay: "200ms" })).toEqual([]);
    }),
  );

  it.effect("reads an opacity and a fill of text in the frame", () =>
    Effect.gen(function* () {
      const [faded] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Look.keyframes({ to: { opacity: 0.2 } }),
          animationDuration: "1s",
          animationFillMode: "forwards",
        }),
      });

      expect(faded).toContain("once its keyframes end and fill forwards");
      // Drawn at 1.56:1 in Chromium and Firefox and 1.53:1 in WebKit; 1.52:1 at worst rounding.
      expect(verdict(faded)).toBe(
        "text color #171717 (#d0d0d0) on backgroundColor #fff (#ffffff) is 1.52:1",
      );

      // The fill of text is drawn over the color, in the frame as on the element.
      const [filled] = yield* said({
        "/app/page.css.ts": page,
        "/app/k.css.ts": held({
          animationName: Look.keyframes({
            to: { WebkitTextFillColor: "#eeeeee", color: "#171717" },
          }),
          animationDuration: "1s",
          animationFillMode: "forwards",
        }),
      });

      expect(verdict(filled)).toBe(
        "text color #eee (#eeeeee) on backgroundColor #fff (#ffffff) is 1.16:1",
      );
    }),
  );
});

describe("an opacity and a size under a theme", () => {
  const faded = (fade: 0.3 | 1, theme: 0.3 | 1) => () => {
    const fx = fade === 1 ? Token.vars("fx10", { fade: 1 }) : Token.vars("fx3", { fade: 0.3 });

    return {
      fx,
      // SAFETY: one of two tokens, and a number of the token's: `Look.make` and `Token.theme`
      // read them again.
      text: untyped(Look.make)({ color: "#171717", backgroundColor: "#ffffff", opacity: fx.fade }),
      themed: untyped(Token.theme)(fx, { fade: theme }),
    };
  };

  it.effect("reads an opacity in each theme of its token", () =>
    Effect.gen(function* () {
      // Faded to 0.3 by the theme: 1.98:1 in Chromium and Firefox, 1.96:1 in WebKit.
      const [found] = yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": faded(1, 0.3) });

      expect(found).toMatch(
        /^SC112 LowContrast: f\.css\.ts text, light scheme, at rest, under the theme of fx10 made at .*: text color #171717 \(#b8b8b8\) on backgroundColor #fff \(#ffffff\) is 1\.94:1/,
      );

      // Faded by its default and opaque under the theme: the theme is not among the failures.
      const [only] = yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": faded(0.3, 1) });

      expect(only).toMatch(
        /^SC112 LowContrast: f\.css\.ts text, light scheme, at rest, on the surface checkGround, #ffffff: .* is 1\.94:1/,
      );
      expect(only).not.toMatch(/theme of fx3/);
    }),
  );

  it.effect("reads text zoomed below its size as the size it is drawn", () =>
    Effect.gen(function* () {
      const sized = (fields: Zoomed) => () => ({
        // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
        small: untyped(Look.make)({
          color: "#848484",
          backgroundColor: "#ffffff",
          fontSize: "24px",
          ...fields,
        }),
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
      ]) {
        const [found] = yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": sized(fields) });

        expect(found).toMatch(/text needs 4\.5:1/);
      }

      // 24px drawn at 24px, and 12px at a zoom of 2, are large.
      expect(
        yield* said({ "/app/page.css.ts": page, "/app/f.css.ts": sized({ zoom: 1 }) }),
      ).toEqual([]);

      for (const fields of [
        { fontSize: "12px", zoom: 2 },
        { scale: 1 },
        { transform: Css.transform({ translate: ["4px", "2px"] }, { rotate: "45deg" }) },
        { fontSize: "12px", transform: Css.transform({ scale: 2 }) },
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

  it.effect("refuses one scheme held with no fill: the surface under it is the page's", () =>
    Effect.gen(function* () {
      // Drawn on a light page: #ededed on white, 1.17:1.
      const [found] = yield* said({
        "/app/page.css.ts": night,
        "/app/c.css.ts": () => ({ night: Look.make({ colorScheme: "dark", color: "#ededed" }) }),
      });

      expect(found).toBe(
        'SC114 Unresolved: c.css.ts night, dark scheme, at rest: colorScheme dark over no fill of its own reads the scheme of what lies under it: it holds the dark scheme for itself and what is inside it, while the surface under it follows the page\'s, so the build cannot know the ratio. Make it a surface of that scheme, Surface.make(ground, { name, fill, ink, scheme: "dark" }), whose fill is read in it.',
      );
    }),
  );

  it.effect("reads what lies on a surface of one scheme in that scheme alone", () =>
    Effect.gen(function* () {
      const region = (fill: string) => () => {
        const { ground } = night();

        // SAFETY: an opaque hex color of a fill, which `Surface.make` reads again.
        const band: Surface.Any = untyped(Surface.make)(ground, {
          name: "band",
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
        /^SC112 LowContrast: page\.css\.ts muted, dark scheme, at rest, on the surface band, #6b6b6b: text color light-dark\(#5c5c5c,#a1a1a1\) \(#a1a1a1\) on no fill of its own \(#6b6b6b\) is 2\.\d\d:1/,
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
            html: Look.merge(Surface.page(ground), Look.make({ colorScheme: "light" })),
            region: Surface.make(ground, {
              name: "region",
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
            html: Look.merge(Surface.page(ground), Look.make({ colorScheme: "dark" })),
            region: Surface.make(ground, {
              name: "region",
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
        "SC115 SurfaceNotOpaque: the surface faintGround, light scheme, at rest: its ink faintGround.ink (#aaaaaa) is 2.32:1 over its fill faintGround.fill (#ffffff) at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
        "SC112 LowContrast: page.css.ts html, light scheme, at rest, on the surface faintGround, #ffffff: text color faintGround.ink (#aaaaaa) on backgroundColor faintGround.fill (#ffffff) is 2.32:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface faintGround, #ffffff. Change a color, or say what the color draws with contrast.",
      ]);

      // An element that paints the ground's fill under an ink of its own lies on the region,
      // whose fill the token is there: #171717 on #0b1220.
      const card = () => {
        const { ground } = night();

        return {
          ground,
          // SAFETY: an opaque hex color of a fill, which `Surface.make` reads again.
          region: untyped(Surface.make)(ground, {
            name: "cardRegion",
            fill: "#0b1220",
            ink: "#e5e7eb",
            scheme: "dark",
          }),
          card: Look.make({ backgroundColor: ground.fill, color: "#171717", colorScheme: "light" }),
        };
      };

      const [found] = yield* said({ "/app/page.css.ts": card });

      expect(found).toMatch(
        /^SC112 LowContrast: page\.css\.ts card, light scheme, at rest, on the surface cardRegion in the dark scheme, #0b1220: text color #171717 \(#171717\) on backgroundColor schemeGround\.fill \(#0b1220\) is 1\.04:1/,
      );
    }),
  );

  it("makes a surface's look hold its scheme, and refuses a word that is none", () => {
    const ground = Surface.ground("schemeWordGround", { fill: "#000000", ink: "#ffffff" });

    const dark = Surface.make(ground, {
      name: "darkWord",
      fill: "#101010",
      ink: "#ffffff",
      scheme: "dark",
    });

    expect(classOf(dark)).toContain(classOf(Look.make({ colorScheme: "dark" })));
    expect(
      thrown(() =>
        untyped(Surface.make)(ground, {
          name: "dimWord",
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
            caption: Look.make({
              on: Surface.unknown,
              color: "#ffffff",
              backgroundColor: "#000000",
            }),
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
            field: Look.make({
              color: "#171717",
              backgroundColor: "#ffffff",
              "::placeholder": { color: { [Cond.minWidth("48rem")]: "#5c5c5c" } },
            }),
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
        const root = Part.make(Part.noFacts, { tokens: [tone] });

        return {
          tone,
          button: Recipe.make(root, {
            base: Look.make({ color: tone.on, backgroundColor: tone.base }),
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
  const heading = (fields: Sized) => () => ({
    // SAFETY: each probe below is a look's fields, which `Look.make` reads again.
    h: untyped(Look.make)({ color: "#848484", backgroundColor: "#ffffff", ...fields }),
  });

  it.effect("takes 3:1 where the least size is 24px: a clamp's floor, points, a keyword", () =>
    Effect.gen(function* () {
      for (const fontSize of [
        Css.clamp("1.5rem", Css.plus("1rem", "2vw"), "3rem"),
        Css.max("1.5rem", Css.plus("2rem", "1vw")),
        "18pt",
        "x-large",
      ]) {
        expect(
          yield* said({ "/app/page.css.ts": page, "/app/i.css.ts": heading({ fontSize }) }),
        ).toEqual([]);
      }
    }),
  );

  it.effect("holds bold text below 14pt, and bolder, to 4.5:1", () =>
    Effect.gen(function* () {
      for (const fields of [
        { fontSize: "18.66px", fontWeight: 700 },
        { fontSize: "1.2rem", fontWeight: "bolder" },
      ]) {
        const [found] = yield* said({ "/app/page.css.ts": page, "/app/i.css.ts": heading(fields) });

        expect(found).toMatch(/is 3\.74:1 at worst rounding; text needs 4\.5:1/);
      }

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/i.css.ts": heading({ fontSize: "14pt", fontWeight: 700 }),
        }),
      ).toEqual([]);
    }),
  );
});

describe("a ring of focus (WCAG 2.2 1.4.11)", () => {
  it.effect("holds an outline drawn by focus to 3:1 over each surface", () =>
    Effect.gen(function* () {
      const ringed = (ring: string) => () => ({
        // SAFETY: a hex color of the ring, which `Look.make` reads again.
        field: untyped(Look.make)({
          color: "#171717",
          backgroundColor: "#ffffff",
          outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
          outlineColor: ring,
        }),
      });

      // Drawn #e5e5e5 on the page: 1.26:1 exactly, 1.25:1 at the worst rounding the build prints.
      const [found] = yield* said({ "/app/page.css.ts": page, "/app/r.css.ts": ringed("#e5e5e5") });

      expect(found).toMatch(
        /^SC112 LowContrast: r\.css\.ts field, light scheme, under :focus-visible, on the surface checkGround, #ffffff: focus outline color #e5e5e5 \(#e5e5e5\) over #ffffff is 1\.25:1 at worst rounding; a focus indicator needs 3:1 .* Change the outline's color, or draw a band of another color around it with boxShadow, apart from both by 3:1\.$/,
      );

      expect(yield* said({ "/app/page.css.ts": page, "/app/r.css.ts": ringed("#0068d6") })).toEqual(
        [],
      );
    }),
  );
  // Forced colors keep a ring of a system color: one of Canvas on the Canvas page changes no
  // pixel on focus in Chromium, Firefox and WebKit (scratchpad/verify-b2-rules f-forced-canvas-ring).
  it.effect("refuses a ring under forced colors of the color of what it lies on", () =>
    Effect.gen(function* () {
      const forcedPage = () => ({
        ground: Surface.ground("forcedRingGround", {
          fill: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
          ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
        }),
      });

      const ringed = (forced: "Canvas" | "Field" | "HighlightText" | "Highlight") => () => ({
        field: Look.make({
          color: "#171717",
          backgroundColor: "#ffffff",
          outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
          outlineWidth: "2px",
          outlineColor: { rest: "#0068d6", [Cond.forcedColors]: Css.system(forced) },
        }),
      });

      // HighlightText is drawn white on the white Canvas of a light palette and black on the
      // black one of a dark palette (scratchpad/verify-b3-rules forcedHighlightText).
      for (const forced of ["Canvas", "Field", "HighlightText"] as const) {
        const [found] = yield* said({
          "/app/page.css.ts": forcedPage,
          "/app/r.css.ts": ringed(forced),
        });

        expect(found).toBe(
          `SC112 LowContrast: r.css.ts field, under :focus-visible and @media (forced-colors: active), on the surface forcedRingGround, Canvas: focus outline color ${forced} over Canvas is 1.00:1 at worst in a palette of the user's that forced colors draw: no ring is seen (WCAG 2.2 2.4.7, 1.4.11). Under forced colors, give the outline a color made for what it lies on: Css.system("CanvasText") over Canvas.`,
        );
      }

      expect(
        yield* said({ "/app/page.css.ts": forcedPage, "/app/r.css.ts": ringed("Highlight") }),
      ).toEqual([]);
    }),
  );

  // Chromium draws the browser's ring in the outline's color: white on the white page changes no
  // pixel on focus (scratchpad/verify-b2-rules f-white-rest).
  it.effect("holds the browser's ring to 3:1 where the row sets its color alone", () =>
    Effect.gen(function* () {
      const colored = (ring: string) => () => ({
        // SAFETY: a hex color of the ring, which `Look.make` reads again.
        field: untyped(Look.make)({
          color: "#171717",
          backgroundColor: "#ffffff",
          outlineColor: ring,
        }),
      });

      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/r.css.ts": colored("#ffffff"),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: r\.css\.ts field, light scheme, under :focus-visible, on the surface checkGround, #ffffff: focus outline color #fff \(#ffffff\) over #ffffff is 1\.00:1/,
      );

      expect(
        yield* said({ "/app/page.css.ts": page, "/app/r.css.ts": colored("#0068d6") }),
      ).toEqual([]);
    }),
  );
});

// Round b3 of verification: rings the check did not read, drawn at 1.16:1 in Chromium, Firefox
// and WebKit (scratchpad/verify-b3-contrast drawn.txt), and a ring of two colors it refused.
describe("a ring of focus, wherever an outline shows it", () => {
  // A light page with a dark surface on it, as the probes had.
  const twoSurfaces = () => {
    const ground = Surface.ground("ringsGround", {
      fill: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
      ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
    });

    const inverse = Surface.make(ground, {
      name: "ringsInverse",
      fill: { rest: "#111111", [Cond.forcedColors]: Css.system("Canvas") },
      ink: { rest: "#ffffff", [Cond.forcedColors]: Css.system("CanvasText") },
    });

    return { ground, inverse };
  };

  const notForced = Cond.not(Cond.forcedColors);

  it.effect("reads a ring whose style is set at rest and whose color or width focus changes", () =>
    Effect.gen(function* () {
      const byColor = (ring: string) => () => ({
        // SAFETY: a hex color of the ring, which `Look.make` reads again.
        field: untyped(Look.make)({
          color: "#171717",
          backgroundColor: "#ffffff",
          outlineStyle: "solid",
          outlineWidth: "2px",
          outlineOffset: "2px",
          outlineColor: {
            rest: "transparent",
            [Cond.and(Cond.focusVisible, notForced)]: ring,
            [Cond.forcedColors]: Css.system("CanvasText"),
          },
        }),
      });

      const byWidth = (ring: string) => () => ({
        // SAFETY: as above.
        field: untyped(Look.make)({
          color: "#171717",
          backgroundColor: "#ffffff",
          outlineStyle: "solid",
          outlineWidth: { rest: "0px", [Cond.focusVisible]: "2px" },
          outlineColor: { rest: ring, [Cond.forcedColors]: Css.system("CanvasText") },
        }),
      });

      // The ring by color alone shows no focus under forced colors either, which SC116 says.
      const contrasted = (modules: Readonly<Record<string, () => object>>) =>
        Effect.map(said(modules), (found) => found.filter((line) => line.startsWith("SC112")));

      for (const made of [byColor, byWidth]) {
        const [found] = yield* contrasted({
          "/app/page.css.ts": page,
          "/app/r.css.ts": made("#eeeeee"),
        });

        expect(found).toMatch(
          /^SC112 LowContrast: r\.css\.ts field, light scheme, under :focus-visible, on the surface checkGround, #ffffff: focus outline color #eee \(#eeeeee\) over #ffffff is 1\.16:1/,
        );

        expect(
          yield* contrasted({ "/app/page.css.ts": page, "/app/r.css.ts": made("#0068d6") }),
        ).toEqual([]);
      }
    }),
  );

  it.effect(
    "reads a ring of currentColor in the text's color, and the inherited one in the surface's ink",
    () =>
      Effect.gen(function* () {
        const button = (ink: string) => () => ({
          // SAFETY: a hex color of the text, which `Look.make` reads again.
          button: untyped(Look.make)({
            color: { rest: ink, [Cond.forcedColors]: Css.system("ButtonText") },
            backgroundColor: { rest: "#111111", [Cond.forcedColors]: Css.system("ButtonFace") },
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineWidth: "2px",
            outlineOffset: "2px",
            outlineColor: "currentColor",
          }),
        });

        const [found] = yield* said({
          "/app/page.css.ts": page,
          "/app/r.css.ts": button("#eeeeee"),
        });

        expect(found).toMatch(
          /^SC112 LowContrast: r\.css\.ts button, light scheme, under :focus-visible, on the surface checkGround, #ffffff: focus outline color currentColor \(#eeeeee\) over #ffffff is 1\.16:1/,
        );

        // #8a8a8a is 5.47:1 on #111 as text, and 3.45:1 on white as a ring.
        expect(
          yield* said({ "/app/page.css.ts": page, "/app/r.css.ts": button("#8a8a8a") }),
        ).toEqual([]);

        // A link that sets no color draws its ring in the ink of each surface it lies on: #171717
        // on white and #fff on #111 both read.
        const link = () => ({
          link: Look.make({
            textDecorationLine: "underline",
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineWidth: "2px",
          }),
        });

        expect(yield* said({ "/app/page.css.ts": twoSurfaces, "/app/l.css.ts": link })).toEqual([]);
      }),
  );

  it.effect("reads a ring on Surface.unknown over black and white", () =>
    Effect.gen(function* () {
      const chip = (ring: string) => () => ({
        // SAFETY: a hex color of the ring, which `Look.make` reads again.
        chip: untyped(Look.make)({
          on: Surface.unknown,
          color: "#ffffff",
          backgroundColor: "#111111",
          outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
          outlineWidth: "2px",
          outlineOffset: "2px",
          outlineColor: { rest: ring, [Cond.forcedColors]: Css.system("CanvasText") },
        }),
      });

      const [found] = yield* said({
        "/app/page.css.ts": twoSurfaces,
        "/app/u.css.ts": chip("#eeeeee"),
      });

      expect(found).toMatch(
        /^SC112 LowContrast: u\.css\.ts chip, light scheme, under :focus-visible, on Surface\.unknown, over white: focus outline color #eee \(#eeeeee\) over #ffffff is 1\.16:1/,
      );

      // A grey of luminance between 0.1 and 0.3 is 3:1 from both: #808080 is 5.31:1 over black
      // and 3.94:1 over white.
      expect(
        yield* said({ "/app/page.css.ts": twoSurfaces, "/app/u.css.ts": chip("#808080") }),
      ).toEqual([]);
    }),
  );

  it.effect("refuses a ring of a color it sets where the app makes no surface", () =>
    Effect.gen(function* () {
      const refused = yield* said({
        "/app/r.css.ts": () => ({
          field: Look.make({
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineColor: "#e5e5e5",
          }),
        }),
      });

      expect(refused).toEqual([
        "SC114 Unresolved: r.css.ts field, light scheme, under :focus-visible: focus outline color #e5e5e5 reads what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's, so the build cannot know the ratio. Give the outline a color the build knows, apart from what it lies on by 3:1.",
      ]);
    }),
  );

  it.effect(
    "takes a ring of two colors apart from each other and from what they lie on (C40)",
    () =>
      Effect.gen(function* () {
        const ringed = (halo: string) => () => ({
          button: Look.make({
            color: "#171717",
            backgroundColor: "#ffffff",
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineWidth: "2px",
            outlineColor: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Highlight") },
            boxShadow: {
              rest: "none",
              // SAFETY: a hex color of the band, which `Css.shadow` reads again.
              [Cond.and(Cond.focusVisible, notForced)]: untyped(Css.shadow)({
                spread: "4px",
                color: halo,
              }),
            },
          }),
        });

        expect(
          yield* said({ "/app/page.css.ts": twoSurfaces, "/app/r.css.ts": ringed("#000000") }),
        ).toEqual([]);

        // A band of #eee is apart from neither the white outline nor the white page.
        const [found] = yield* said({
          "/app/page.css.ts": twoSurfaces,
          "/app/r.css.ts": ringed("#eeeeee"),
        });

        expect(found).toMatch(
          /^SC112 LowContrast: r\.css\.ts button, light scheme, under :focus-visible, on the surface ringsGround, #ffffff: focus outline color #fff \(#ffffff\) over #ffffff is 1\.00:1/,
        );
      }),
  );
});

describe("a surface's own state", () => {
  // A card darker under the pointer: with the pointer on its padding, a caption of #767676 on it
  // is #767676 on #e0e0e0, 3.44:1, in Chromium, Firefox and WebKit (scratchpad/verify-b3-contrast
  // H2).
  const cardPage = (caption: string) => () => {
    const ground = Surface.ground("stateGround", {
      fill: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
      ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
    });

    const card = Surface.make(ground, {
      name: "stateCard",
      fill: {
        rest: "#ffffff",
        [Cond.and(Cond.hover, Cond.not(Cond.forcedColors))]: "#e0e0e0",
        [Cond.forcedColors]: Css.system("Canvas"),
      },
      ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
    });

    return {
      ground,
      card,
      // SAFETY: a hex color of the caption, which `Look.make` reads again.
      caption: untyped(Look.make)({
        on: [card],
        color: {
          rest: caption,
          [Cond.and(Cond.hover, Cond.not(Cond.forcedColors))]: "#333333",
          [Cond.forcedColors]: Css.system("CanvasText"),
        },
      }),
    };
  };

  it.effect("reads what lies on a surface under each state of the surface's element", () =>
    Effect.gen(function* () {
      const [found] = yield* said({ "/app/page.css.ts": cardPage("#767676") });

      expect(found).toMatch(
        /^SC112 LowContrast: page\.css\.ts caption, light scheme, at rest, on the surface stateCard under its own :hover, #e0e0e0: text color #767676 \(#767676\) on no fill of its own \(#e0e0e0\) is 3\.44:1/,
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
          box: Look.make({ color: Css.system(ink), backgroundColor: Css.system("Canvas") }),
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
        header: Look.make({
          color: "#171717",
          backgroundColor: Css.rgb(255, 255, 255, 0.9),
          backdropFilter: filter,
        }),
      });

      expect(
        yield* said({
          "/app/page.css.ts": page,
          "/app/g.css.ts": frosted(Css.filter({ blur: "8px" })),
        }),
      ).toEqual([]);

      const [found] = yield* said({
        "/app/page.css.ts": page,
        "/app/g.css.ts": frosted(Css.filter({ invert: 1 })),
      });

      expect(found).toMatch(/^SC114 Unresolved: g\.css\.ts header, .*over backdropFilter/);
    }),
  );

  // Canvas on Canvas under preserve-parent-color is white on white in Chromium, Firefox and
  // WebKit (scratchpad/verify-b3-contrast PP2): it keeps the colors a look sets, as none does.
  it.effect(
    "reads forcedColorAdjust preserve-parent-color as none for the colors a look sets",
    () =>
      Effect.gen(function* () {
        const kept = (adjust: "none" | "preserve-parent-color") => () => ({
          // SAFETY: a value of forcedColorAdjust, which `Look.make` reads again.
          box: untyped(Look.make)({
            color: { rest: "#171717", [Cond.forcedColors]: Css.system("Canvas") },
            backgroundColor: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
            forcedColorAdjust: adjust,
          }),
        });

        const none = yield* said({ "/app/page.css.ts": page, "/app/p.css.ts": kept("none") });

        const preserved = yield* said({
          "/app/page.css.ts": page,
          "/app/p.css.ts": kept("preserve-parent-color"),
        });

        expect(none[0]).toMatch(/text color Canvas on backgroundColor Canvas is no pair/);
        expect(preserved).toEqual(none);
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
        "SC112 LowContrast: page.css.ts label, dark scheme, at rest, on the surface drawnGround, #000000: text color light-dark(#171717,#333) (#333333) on no fill of its own (#000000) is 1.66:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, or say what the color draws with contrast.",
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
          /^SC112 LowContrast: page\.css\.ts label, light scheme, at rest, on the surface drawnGround, #ffffff: text color light-dark\(#ccc,#ededed\) \(#cccccc\) on no fill of its own \(#ffffff\) is 1\.6\d:1/,
        ),
      ]);
    }),
  );

  it.effect("refuses a colorScheme outside them, and takes one within", () =>
    Effect.gen(function* () {
      const region = (scheme: "light" | "dark" | "light dark") => () => ({
        ...labelled(),
        label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
        // SAFETY: a value of colorScheme, which `Look.make` reads again.
        region: untyped(Look.make)({
          colorScheme: scheme,
          color: "#171717",
          backgroundColor: "#ffffff",
        }),
      });

      expect(yield* said({ "/app/page.css.ts": region("dark") }, ["light"])).toEqual([
        'SC121 SchemeUndrawn: page.css.ts region: colorScheme at rest is "dark": the app draws the light scheme alone (the option schemes is ["light"]), so the page would draw the dark scheme there, which no check of the build read. Remove it, make the region a surface of that scheme, Surface.make(ground, { name, fill, ink, scheme: "dark" }), or add "dark" to the option schemes.',
      ]);

      // `light dark` follows the system, which may ask for the dark scheme.
      expect(yield* said({ "/app/page.css.ts": region("light dark") }, ["light"])).toEqual([
        expect.stringMatching(
          /^SC121 SchemeUndrawn: page\.css\.ts region: colorScheme at rest is "light dark": /,
        ),
      ]);

      expect(yield* said({ "/app/page.css.ts": region("light") }, ["light"])).toEqual([]);
      expect(yield* said({ "/app/page.css.ts": region("dark") }, ["light", "dark"])).toEqual([]);
    }),
  );

  // A scheme held with no fill of its own was refused as held apart from the page's surface: in
  // an app of that scheme alone it is the page's.
  it.effect("takes the app's own scheme held with no fill, which is the page's", () =>
    Effect.gen(function* () {
      const held = () => ({
        ...labelled(),
        label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
        note: Look.make({ colorScheme: "light", color: "#171717" }),
      });

      expect(yield* said({ "/app/page.css.ts": held }, ["light"])).toEqual([]);

      expect(yield* said({ "/app/page.css.ts": held }, ["light", "dark"])).toEqual([
        expect.stringMatching(
          /^SC114 Unresolved: page\.css\.ts note, light scheme, at rest: colorScheme light over no fill of its own/,
        ),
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
          name: "night",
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
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest, on the surface night, #0b1220: text color light-dark\(#171717,#333\) \(#333333\) on no fill of its own \(#0b1220\) is 1\.\d+:1/,
          ),
        ]);
      }),
    );

    // A light app's author reads "dark scheme" and must learn where it comes from: the sentence
    // names the region and the surface's theme (scratchpad/verify-s2-author marketing-build-m2).
    it.effect("names the region a pair on its own fill is read for, and its answers", () =>
      Effect.gen(function* () {
        const filled = region(() =>
          Look.make({
            backgroundColor: Css.lightDark("#ffffff", "#000000"),
            color: Css.lightDark("#171717", "#333333"),
          }),
        );

        expect(yield* said({ "/app/page.css.ts": filled }, ["light"])).toEqual([
          "SC112 LowContrast: page.css.ts label, dark scheme, at rest, where it lies on the surface night: text color light-dark(#171717,#333) (#333333) on backgroundColor light-dark(#fff,#000) (#000000) is 1.66:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change a color, give its dark half with Css.lightDark, theme it on the surface with Surface.make's theme, or say what the color draws with contrast.",
        ]);

        // In an app of both the dark scheme is the app's own, and the sentence is the usual one.
        expect(yield* said({ "/app/page.css.ts": filled }, ["light", "dark"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest: .+ Change a color, or say what the color draws with contrast\.$/,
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

        // It holds the light scheme over a region that may be dark under it.
        const held = region(() => Look.make({ colorScheme: "light", color: "#171717" }));

        expect(yield* said({ "/app/page.css.ts": held }, ["light"])).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts label, light scheme, at rest: colorScheme light over no fill of its own/,
          ),
        ]);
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
              name: "night",
              fill: "#0b1220",
              ink: "#333333",
              scheme: "dark",
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": ink }, ["light"])).toEqual([
          "SC115 SurfaceNotOpaque: the surface night, dark scheme, at rest: its ink #333 (#333333) is 1.48:1 over its fill #0b1220 (#0b1220) at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). Change the ink or the fill.",
        ]);

        // A ring of #1f2937 is 3:1 and more on the page's white, and 1.2:1 on the region.
        const ringed = region(() =>
          Look.make({
            color: Css.lightDark("#171717", "#ededed"),
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineWidth: "2px",
            outlineColor: "#1f2937",
          }),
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
          "SC114 Unresolved: page.css.ts label, dark scheme, on the surface night: color regionRegistered.fg reads the registered token regionRegistered.fg, which is computed where it is set and inherited as computed: its Css.lightDark is resolved in the scheme of the root, or of the element a theme of it is on, which need not be this one, so the build cannot know the ratio. Make its group with Token.vars, whose Css.lightDark follows the element that draws it, or give it one color.",
        ]);

        // The same in an app of both: the root may be light while the region is dark.
        expect(
          yield* said({ "/app/page.css.ts": reading("registered") }, ["light", "dark"]),
        ).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night: /,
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

          return {
            ...labelled(),
            label: Look.make({ color: Css.lightDark("#171717", "#ededed") }),
            card: Look.make({ colorScheme: "dark", backgroundColor: "#000000", color: brand.fg }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": held }, ["light", "dark"])).toEqual([
          expect.stringMatching(
            /^SC114 Unresolved: page\.css\.ts card, dark scheme, under its colorScheme dark: color heldBrand\.fg reads the registered token heldBrand\.fg, /,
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
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night: color throughBrand\.fg reads the registered token throughBrand\.fg, /,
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
            /^SC114 Unresolved: page\.css\.ts label, dark scheme, on the surface night: color elsewhereBrand\.fg reads the registered token elsewhereBrand\.fg, /,
          ),
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, dark scheme, at rest, on the surface night, #0b1220: text color elsewhereBrand\.fg \(#171717\)/,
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
              name: "day",
              fill: "#f8fafc",
              ink: "#0f172a",
              scheme: "light",
            }),
          };
        };

        expect(yield* said({ "/app/page.css.ts": day("#171717") }, ["dark"])).toEqual([]);

        expect(yield* said({ "/app/page.css.ts": day("#cccccc") }, ["dark"])).toEqual([
          expect.stringMatching(
            /^SC112 LowContrast: page\.css\.ts label, light scheme, at rest, on the surface day, #f8fafc: /,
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
          html: Recipe.make(Part.make(Part.noFacts, {}), {
            base: Surface.page(made.ground),
            variants: {
              scheme: Recipe.withDefault(
                {
                  system: Look.empty,
                  light: Look.make({ colorScheme: "light" }),
                  dark: Look.make({ colorScheme: "dark" }),
                },
                "system",
              ),
            },
          }),
          night: Surface.make(made.ground, {
            name: "night",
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
            ? Surface.make(made.ground, { name: "htmlNight", fill: "#000000", ink: "#ededed" })
            : Surface.make(made.ground, {
                name: "htmlNight",
                fill: "#000000",
                ink: "#ededed",
                scheme,
              });

        return {
          ...made,
          label: Look.make({ color: Css.lightDark("#171717", "#333333"), on: [made.ground] }),
          night,
          html: untyped(Recipe.make)(Part.make(Part.noFacts, {}), {
            base: Surface.page(made.ground),
            variants: {
              scheme: untyped(Recipe.withDefault)({ system: Look.empty, dark: night }, "system"),
            },
          }),
        };
      };

      expect(yield* said({ "/app/page.css.ts": surfaced("dark") }, ["light"])).toEqual([
        `SC115 SurfaceNotOpaque: the surface htmlNight, drawn on <html> by page.css.ts html { scheme: "dark" }: <html> draws the page's ground, and what lies on the ground is read over the ground's fill in the app's schemes, while the surface there draws its own fill in the dark scheme, which no check read. Draw the surface on a region inside the page; the page itself draws the dark scheme once the option schemes holds "dark" (the option schemes is ["light"]).`,
      ]);

      // Of both schemes, the label's dark half is read over the ground and refused on its own.
      expect(yield* said({ "/app/page.css.ts": surfaced("dark") }, ["light", "dark"])).toEqual([
        expect.stringMatching(
          /^SC115 SurfaceNotOpaque: the surface htmlNight, drawn on <html> by page\.css\.ts html \{ scheme: "dark" \}: .+ Draw the surface on a region inside the page, and hold the page's dark scheme with a case of colorScheme: "dark"\.$/,
        ),
        expect.stringMatching(/^SC112 LowContrast: page\.css\.ts label, dark scheme, /),
      ]);

      expect(yield* said({ "/app/page.css.ts": surfaced(undefined) }, ["light"])).toEqual([
        expect.stringMatching(
          /^SC115 SurfaceNotOpaque: the surface htmlNight, drawn on <html> by page\.css\.ts html \{ scheme: "dark" \}: .+ its own fill, which no check read\. Draw the surface on a region inside the page\.$/,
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
            key: () =>
              Look.make({ opacity: { rest: 1, [Cond.dark]: 0.9 }, contrast: Contrast.nothing }),
            when: () =>
              Look.make({ opacity: Css.when([[Cond.dark, 0.9]], 1), contrast: Contrast.nothing }),
            token: () => Look.make({ opacity: dim.level, contrast: Contrast.nothing }),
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

        const frames =
          way === "when"
            ? Look.keyframes({
                from: { opacity: Css.when([[Cond.dark, 0.2]], 1) },
                to: { opacity: 1 },
              })
            : Look.keyframes({ from: { opacity: dim.level }, to: { opacity: 1 } });

        return {
          ...made,
          label: Look.make({
            color: Css.lightDark("#171717", "#ededed"),
            animationName: { rest: frames, [Cond.reducedMotion]: "none" },
            animationDuration: "2s",
          }),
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
          `SC121 SchemeUndrawn: page.css.ts label: animationName at rest branches on the system's scheme (Cond.dark), in the frame from of its keyframes, at opacity${through[way][0]}, and the app draws the light scheme alone (the option schemes is ["light"]): the system's setting does not say which scheme the page is drawn in. ${through[way][1]}`,
        ]);
        expect(yield* said({ "/app/page.css.ts": framed(way) }, ["light", "dark"])).toEqual([]);
      }
    }),
  );

  // What a part writes inline is no value the build reads: a scheme there would draw its text in
  // one no check read (#ededed on the page's white, 1.17:1, scratchpad/verify-s1-schemes holes).
  it("refuses a part's facts that write a scheme inline", () => {
    const takes =
      "A part writes no scheme inline: the build reads none it cannot see. Hold a scheme with a surface, Surface.make(ground, { scheme }), or a look's colorScheme.";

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
