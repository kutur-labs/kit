// The build's check of contrast (src/internal/contrast.ts), run on a table of style modules as
// one app: each code it refuses with, for a program that fails a reader, beside the program that
// answers it, which it takes.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import { appRefused, compile, diagnose } from "../../src/internal/compiler.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { thrown } from "../thrown.ts";
import { classOf, untyped } from "../untyped.ts";
import { table } from "./table.ts";

const here = new URL(import.meta.url).pathname;

// What the check refuses of some modules, each as a tool prints it with no place.
const refusedOf = (modules: Readonly<Record<string, () => object>>) =>
  Effect.gen(function* () {
    const compiled = yield* compile(Object.keys(modules));
    const found = yield* appRefused(compiled);

    return found.map((refusal) => diagnose(refusal));
  }).pipe(Effect.provide(table(modules)));

const said = (modules: Readonly<Record<string, () => object>>) =>
  Effect.map(refusedOf(modules), (found) =>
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
        /^SC112 LowContrast: i\.css\.ts input, light scheme, at rest: ::placeholder text color #a9a9a9 \(#a9a9a9\) on nothing \(#ffffff\) is 2\.3\d:1/,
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
        "SC112 LowContrast: s.css.ts muted, light scheme, at rest, on the surface dim, #e0e0e0: text color #707070 (#707070) on nothing (#e0e0e0) is 3.75:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest, on the surface dim, #e0e0e0. Change a color, or say what the color draws with contrast.",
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
        "SC113 Unstated: u.css.ts bar paints backgroundColor #d0d0d0, light scheme, at rest, and in 1 more cells and rows (1 rows) and sets no color, so the build cannot know the text drawn on it. Set color, or say it draws no text with contrast: Contrast.nothing.",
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
        "SC114 Unresolved: n.css.ts text, light scheme, at rest: text color #171717 on nothing reads what lies under it: the app makes no surface for it to lie on, and the page's fill is the browser's, so the build cannot know the ratio. Write the color as Css.contrastColor of the same opaque fill, or name what it lies on with on: Surface.unknown and a fill that holds over any color.",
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
        "SC115 SurfaceNotOpaque: the surface grey, light scheme, at rest: its ink #808080 (#808080) is 2.99:1 over its fill #e0e0e0 (#e0e0e0) at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3).",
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
        /^SC112 LowContrast: h\.css\.ts link, light scheme, at rest, under the theme of checkPalette made at .+, on the surface checkPaletteGround, #0a0a0a: text color checkPalette\.accent \(#0068d6\) on nothing \(#0a0a0a\) is 3\.\d\d:1/,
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
