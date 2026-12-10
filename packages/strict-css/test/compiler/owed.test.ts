// The build's checks of what a reader is owed beside contrast (src/internal/owed.ts), run on a
// table of style modules as one app: each code it refuses with, for a program that fails a
// reader, beside the program that answers it, which it takes.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import { appRefused, compile, diagnose } from "../../src/internal/compiler.ts";
import { both, type Schemes } from "../../src/internal/schemes.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { untyped } from "../untyped.ts";
import { table } from "./table.ts";

// What the checks refuse of some modules, as one app that draws `schemes`, each as a tool prints
// it with no place.
const said = (modules: Readonly<Record<string, () => object>>, schemes: Schemes = both) =>
  Effect.gen(function* () {
    const compiled = yield* compile(Object.keys(modules));
    const found = yield* appRefused(compiled, schemes);

    return found.map((refusal) => {
      const each = diagnose(refusal);

      return `${each.code} ${each.tag}: ${each.message}`;
    });
  }).pipe(Effect.provide(table(modules)));

// The page every module below lies on, so that the check of contrast takes their text.
const page = () => ({
  ground: Surface.ground("owedGround", { fill: "#ffffff", ink: "#171717" }),
});

const app = (looks: () => object) => said({ "/app/page.css.ts": page, "/app/a.css.ts": looks });

describe("a transition that moves under reduced motion (SC120 Unstilled)", () => {
  it.effect("is refused where the duration of a key that moves is not 0s there", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({
          pop: Look.make({
            transitionProperty: Css.props("opacity", "scale"),
            transitionDuration: "200ms",
          }),
        })),
      ).toEqual([
        'SC120 Unstilled: a.css.ts pop, under @reduced-motion: "transitionProperty" moves "scale" (its 2nd property) and "transitionDuration" is 200ms there. No engine stops a transition under prefers-reduced-motion: give "transitionDuration" a branch [Cond.reducedMotion] that is 0s at that place, or name only keys that move nothing (opacity, colors, visibility) in "transitionProperty".',
      ]);

      // The fade keeps its time; the scale snaps.
      expect(
        yield* app(() => ({
          pop: Look.make({
            transitionProperty: Css.props("opacity", "scale"),
            transitionDuration: { rest: "200ms", [Cond.reducedMotion]: Css.list("200ms", "0s") },
          }),
        })),
      ).toEqual([]);
    }),
  );

  it.effect("takes a transition of keys that move nothing", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({
          fade: Look.make({
            transitionProperty: Css.props("opacity", "backgroundColor", "visibility"),
            transitionDuration: "200ms",
          }),
        })),
      ).toEqual([]);
    }),
  );

  it.effect("reads a duration with no property as a transition of all", () =>
    Effect.gen(function* () {
      expect(yield* app(() => ({ quick: Look.make({ transitionDuration: "100ms" }) }))).toEqual([
        'SC120 Unstilled: a.css.ts quick, under @reduced-motion: "transitionDuration" is 100ms with no "transitionProperty", which is then all. No engine stops a transition under prefers-reduced-motion: give "transitionDuration" a branch [Cond.reducedMotion] that is 0s at that place, or name only keys that move nothing (opacity, colors, visibility) in "transitionProperty".',
      ]);
    }),
  );

  it.effect("reads a row put together of two looks, and a token's default in the cell", () =>
    Effect.gen(function* () {
      const part = Part.make(Part.noFacts);

      const refused = yield* app(() => ({
        panel: Recipe.make(part, {
          base: Look.make({ transitionProperty: Css.props("translate") }),
          variants: {
            speed: {
              slow: Look.make({ transitionDuration: "400ms" }),
              fast: Look.make({ transitionDuration: "150ms" }),
            },
          },
        }),
      }));

      expect(refused).toHaveLength(1);
      expect(refused[0]).toMatch(
        /^SC120 Unstilled: a\.css\.ts panel \{ speed: "slow" \}, under @reduced-motion: "transitionProperty" moves "translate" .* It fails 1 more time besides, in 1 more row\.$/,
      );

      expect(
        yield* app(() => {
          const moves = Token.consts("owedMoves", {
            fast: { rest: "150ms", [Cond.reducedMotion]: "0s" },
          });

          return {
            moves,
            panel: Recipe.make(part, {
              base: Look.make({ transitionProperty: Css.props("translate") }),
              variants: {
                speed: {
                  slow: Look.make({ transitionDuration: Css.times(moves.fast, 2) }),
                  fast: Look.make({ transitionDuration: moves.fast }),
                },
              },
            }),
          };
        }),
      ).toEqual([]);
    }),
  );

  it.effect("reads a pseudo-element's transition: the height of a details' content", () =>
    Effect.gen(function* () {
      const details = (answered: boolean) => () => ({
        details: answered
          ? Look.make({
              "::details-content": {
                transitionProperty: Css.props("blockSize", "contentVisibility"),
                transitionDuration: {
                  rest: "300ms",
                  [Cond.reducedMotion]: Css.list("0s", "300ms"),
                },
              },
            })
          : Look.make({
              "::details-content": {
                transitionProperty: Css.props("blockSize", "contentVisibility"),
                transitionDuration: "300ms",
              },
            }),
      });

      expect(yield* app(details(false))).toEqual([
        'SC120 Unstilled: a.css.ts details, ::details-content, under @reduced-motion: "transitionProperty" moves "blockSize" (its 1st property) and "transitionDuration" is 300ms there. No engine stops a transition under prefers-reduced-motion: give "transitionDuration" a branch [Cond.reducedMotion] that is 0s at that place, or name only keys that move nothing (opacity, colors, visibility) in "transitionProperty".',
      ]);

      expect(yield* app(details(true))).toEqual([]);
    }),
  );
});

describe("a focus shown only in what forced colors drop (SC116 FocusUnkept)", () => {
  const ring = Css.shadow({ spread: "2px", color: "#0068d6" });

  it.effect("is refused where a shadow alone shows the focus, and taken with an outline", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({
          ringed: Look.make({
            outlineStyle: "none",
            boxShadow: { rest: "none", [Cond.focusVisible]: ring },
          }),
        })),
      ).toEqual([
        'SC116 FocusUnkept: a.css.ts ringed, under forced colors: it shows the keyboard\'s focus in "boxShadow" alone, which forced colors drop or replace in both states: there the focus is not seen (WCAG 2.2 2.4.7). Draw it with an outline as well, outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" }, which forced colors keep.',
      ]);

      expect(
        yield* app(() => ({
          ringed: Look.make({
            outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
            outlineWidth: "2px",
            outlineColor: { rest: "transparent", [Cond.forcedColors]: Css.system("Highlight") },
            boxShadow: { rest: "none", [Cond.focusVisible]: ring },
          }),
        })),
      ).toEqual([]);
    }),
  );

  it.effect("refuses a focus shown by a fill, and takes one in a system color", () =>
    Effect.gen(function* () {
      const [refused] = yield* app(() => ({
        item: Look.merge(
          Surface.own({
            name: "owed1",
            fill: { rest: "#ffffff", [Cond.focusVisible]: "#e6f0fb" },
            ink: "#171717",
          }),
          Look.make({ outlineStyle: "none" }),
        ),
      }));

      expect(refused).toMatch(/^SC116 FocusUnkept: a\.css\.ts item, .*"backgroundColor" alone/);

      // A color that forced colors keep: the user's own.
      expect(
        yield* app(() => ({
          item: Look.merge(
            Surface.own({
              name: "owed2",
              fill: {
                rest: "#ffffff",
                [Cond.forcedColors]: {
                  rest: Css.system("Canvas"),
                  [Cond.focusVisible]: Css.system("Highlight"),
                },
                [Cond.focusVisible]: "#e6f0fb",
              },
              ink: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
            }),
            Look.make({ outlineStyle: "none" }),
          ),
        })),
      ).toEqual([]);
    }),
  );

  it.effect(
    "reads a state shown while focused as no focus indicator, and a theme drawn alone as nothing",
    () =>
      Effect.gen(function* () {
        const made = () =>
          Token.vars("owedLayers", { ring: Css.shadow({ spread: "0px", color: "transparent" }) });

        expect(
          yield* app(() => {
            const layers = made();

            return {
              layers,
              // Pressed and focused: what the press draws, and no focus indicator.
              pressed: Look.make({
                scale: { [Cond.active]: { rest: 0.98, [Cond.focusVisible]: "none" } },
              }),
              // A theme of a token no key of the look reads draws nothing.
              inset: Token.theme(layers, { ring: { [Cond.focusVisible]: ring } }),
            };
          }),
        ).toEqual([]);

        expect(
          yield* app(() => {
            const layers = made();

            return {
              layers,
              ringed: Look.merge(
                Token.theme(layers, { ring: { [Cond.focusVisible]: ring } }),
                Look.make({ outlineStyle: "none", boxShadow: layers.ring }),
              ),
            };
          }),
        ).toEqual([
          expect.stringMatching(
            /^SC116 FocusUnkept: a\.css\.ts ringed, .*"the token owedLayers\.ring" alone/,
          ),
        ]);
      }),
  );
});

describe("own colors under forced colors (SC119 ForcedUnanswered)", () => {
  it.effect("refuses an author's color where the element keeps its own colors", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({
          chip: Look.merge(
            Surface.own({ name: "owed3", fill: "#0068d6", ink: "#ffffff" }),
            Look.make({ forcedColorAdjust: "none" }),
          ),
        })),
      ).toEqual([
        'SC119 ForcedUnanswered: a.css.ts chip, under @media (forced-colors: active), with forcedColorAdjust none: "backgroundColor" is #0068d6 (#0068d6), which is no system color: this element keeps its own colors under forced colors, so it draws this over the user\'s (WCAG 2.2 1.4.3, 1.4.11). Give it a branch [Cond.forcedColors] with Css.system("…") or currentColor. It fails 1 more time besides.',
      ]);

      expect(
        yield* app(() => ({
          chip: Look.merge(
            Surface.own({
              name: "owed4",
              fill: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
              ink: { rest: "#ffffff", [Cond.forcedColors]: Css.system("HighlightText") },
            }),
            Look.make({ forcedColorAdjust: "none" }),
          ),
        })),
      ).toEqual([]);
    }),
  );

  it.effect(
    "takes a color forced colors replace, a pointer's moment answered, and an element that draws nothing to read",
    () =>
      Effect.gen(function* () {
        // A fill by state: the pointer's is a moment, a checked one a state the reader stays in.
        // The pointer's moment answers forced colors as a state does (a color of the author's
        // there is refused, below).
        const filled = (pointed: boolean) => () => {
          const tone = Token.vars("owedTone", {
            base: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
            on: { rest: "#ffffff", [Cond.forcedColors]: Css.system("HighlightText") },
          });

          return {
            tone,
            button: pointed
              ? Look.merge(
                  Surface.own({
                    name: "owed5",
                    fill: {
                      rest: tone.base,
                      [Cond.hover]: "#0050a0",
                      [Cond.and(Cond.forcedColors, Cond.hover)]: Css.system("Highlight"),
                    },
                    ink: tone.on,
                  }),
                  Look.make({ forcedColorAdjust: "none" }),
                )
              : Look.merge(
                  Surface.own({
                    name: "owed6",
                    fill: { rest: tone.base, [Cond.checked]: "#0050a0" },
                    ink: tone.on,
                  }),
                  Look.make({ forcedColorAdjust: "none" }),
                ),
            // With auto, the user's colors are drawn.
            plain: Surface.own({ name: "owed7", fill: "#0068d6", ink: "#ffffff" }),
            swatch: Look.merge(
              Surface.decor({ fill: "#0068d6" }),
              Look.make({ forcedColorAdjust: "none" }),
            ),
          };
        };

        expect(yield* app(filled(true))).toEqual([]);
        // The check of contrast refuses the pair besides (SC114): it is read here by its own code.
        const checked = yield* app(filled(false));

        expect(checked.filter((line) => line.startsWith("SC119"))).toEqual([
          expect.stringMatching(
            /^SC119 ForcedUnanswered: a\.css\.ts button, under :checked and @media \(forced-colors: active\), with forcedColorAdjust none: "backgroundColor" is #0050a0/,
          ),
        ]);
      }),
  );

  it.effect("refuses a color of the author's on a pointer's moment", () =>
    Effect.gen(function* () {
      const found = yield* app(() => ({
        chip: Look.merge(
          Surface.own({
            name: "owed8",
            fill: { rest: "#000000", [Cond.forcedColors]: Css.system("Canvas") },
            ink: {
              rest: "#ffffff",
              [Cond.and(Cond.forcedColors, Cond.not(Cond.hover))]: Css.system("CanvasText"),
              [Cond.hover]: "#dddddd",
            },
          }),
          Look.make({ forcedColorAdjust: "none" }),
        ),
      }));

      // Drawn under forced colors on hover: #ddd on the user's white Canvas, 1.36:1.
      expect(found).toEqual([
        expect.stringMatching(
          /^SC114 Unresolved: a\.css\.ts chip, light scheme, under :hover and @media \(forced-colors: active\), forcedColorAdjust none: text color #ddd on backgroundColor Canvas reads the system color Canvas/,
        ),
        expect.stringMatching(
          /^SC119 ForcedUnanswered: a\.css\.ts chip, under :hover and @media \(forced-colors: active\), with forcedColorAdjust none: "color" is #ddd/,
        ),
      ]);
    }),
  );

  it.effect("refuses keyframes that set a color there, and takes none under forced colors", () =>
    Effect.gen(function* () {
      const pulsing = (answered: boolean) => () => {
        const pulse = Look.keyframes({ "50%": { color: "#ffd60a" } });
        const color = { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") } as const;
        const fill = { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") } as const;

        const own = Surface.own({ name: "pulseBadge", fill, ink: color });

        return {
          badge: answered
            ? Look.merge(
                own,
                Look.make({
                  forcedColorAdjust: "none",
                  animationName: { rest: pulse, [Cond.forcedColors]: "none" },
                  animationDuration: "2s",
                }),
              )
            : Look.merge(
                own,
                Look.make({
                  forcedColorAdjust: "none",
                  animationName: pulse,
                  animationDuration: "2s",
                }),
              ),
        };
      };

      const [refused] = yield* app(pulsing(false));

      expect(refused).toMatch(
        /^SC119 ForcedUnanswered: a\.css\.ts badge, .*"animationName" runs keyframes that set "color" to #ffd60a/,
      );

      expect(yield* app(pulsing(true))).toEqual([]);
    }),
  );
});

describe("an animation that flashes (SC117 Flashes)", () => {
  const blink = (fast: boolean) => () => {
    const breathe = Look.keyframes({ "50%": { opacity: 0.4 } });

    return {
      spinner: fast
        ? Look.make({
            animationName: breathe,
            animationDuration: "200ms",
            animationIterationCount: "infinite",
          })
        : Look.make({
            animationName: breathe,
            animationDuration: "1.6s",
            animationIterationCount: "infinite",
          }),
    };
  };

  it.effect("is refused past 3 flashes a second, and taken below", () =>
    Effect.gen(function* () {
      expect(yield* app(blink(true))).toEqual([
        'SC117 Flashes: a.css.ts spinner, at rest: "animationName" changes "opacity" 2 times a cycle of 200ms, which is 5 flashes in one second: a page flashes 3 times a second at most (WCAG 2.2 2.3.1). Make the cycle slower, or give the keyframes fewer stops.',
      ]);

      expect(yield* app(blink(false))).toEqual([]);
    }),
  );

  // White to black and back in the dark scheme, and white throughout in the light one.
  it.effect("counts the changes of a color in the schemes the app draws alone", () =>
    Effect.gen(function* () {
      const night = () => {
        const dark = Look.keyframes({
          "50%": { color: Css.lightDark("#ffffff", "#000000") },
        });

        return {
          // Drawn white on a grey that holds no text: the frames change its color alone.
          tile: Look.merge(
            Surface.decor({ fill: "#808080" }),
            Look.make({
              color: "#ffffff",
              animationName: dark,
              animationDuration: "200ms",
              animationIterationCount: "infinite",
            }),
          ),
        };
      };

      const modules = { "/app/page.css.ts": page, "/app/a.css.ts": night };

      expect(yield* said(modules, ["light"])).toEqual([]);

      expect(yield* said(modules, ["light", "dark"])).toEqual([
        expect.stringMatching(
          /^SC117 Flashes: a\.css\.ts tile, at rest: "animationName" changes "color" 2 times a cycle of 200ms, which is 5 flashes in one second/,
        ),
      ]);
    }),
  );

  // A region of the dark scheme in a light app draws the dark half there: counted where the
  // element may lie on it, and not where it lies on the page alone.
  it.effect("counts the changes of a color in a region of the other scheme", () =>
    Effect.gen(function* () {
      const tile = (on: "anywhere" | "page") => () => {
        const ground = Surface.ground("flashGround", { fill: "#ffffff", ink: "#171717" });

        const dark = Look.keyframes({
          "50%": { color: Css.lightDark("#ffffff", "#000000") },
        });

        const drawn = {
          animationName: dark,
          animationDuration: "200ms",
          animationIterationCount: "infinite",
        } as const;

        return {
          ground,
          night: Surface.make(ground, {
            name: "flashNight",
            fill: "#000000",
            ink: "#ededed",
            scheme: "dark",
          }),
          tile: Look.merge(
            Surface.decor({ fill: "#808080" }),
            on === "page"
              ? Look.make({ ...drawn, color: "#ffffff", on: [ground] })
              : Look.make({ ...drawn, color: "#ffffff" }),
          ),
        };
      };

      expect(yield* said({ "/app/a.css.ts": tile("page") }, ["light"])).toEqual([]);

      expect(yield* said({ "/app/a.css.ts": tile("anywhere") }, ["light"])).toEqual([
        expect.stringMatching(
          /^SC117 Flashes: a\.css\.ts tile, at rest: "animationName" changes "color" 2 times a cycle of 200ms/,
        ),
      ]);
    }),
  );

  it.effect(
    "counts the way back of an alternating animation, and once a cycle that ends where it started",
    () =>
      Effect.gen(function* () {
        const flicker = (fast: boolean) => () => {
          const on = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

          return {
            flicker: fast
              ? Look.make({
                  animationName: on,
                  animationDuration: "100ms",
                  animationIterationCount: "infinite",
                  animationDirection: "alternate",
                })
              : Look.make({
                  animationName: on,
                  animationDuration: "400ms",
                  animationIterationCount: "infinite",
                  animationDirection: "alternate",
                }),
          };
        };

        expect(yield* app(flicker(true))).toEqual([
          expect.stringMatching(
            /^SC117 Flashes: a\.css\.ts flicker, .*changes "opacity" 1 time a cycle of 100ms, played back and forth, which is 5 flashes/,
          ),
        ]);

        expect(yield* app(flicker(false))).toEqual([]);
      }),
  );

  it.effect("takes a fade of many stops in one direction, played once", () =>
    Effect.gen(function* () {
      const steps = Look.keyframes({
        from: { opacity: 0 },
        "25%": { opacity: 0.25 },
        "50%": { opacity: 0.5 },
        "75%": { opacity: 0.75 },
        to: { opacity: 1 },
      });

      expect(
        yield* app(() => ({
          shown: Look.make({ animationName: steps, animationDuration: "100ms" }),
        })),
      ).toEqual([]);
    }),
  );
});

describe("a text size zoom does not double (SC118 Unzoomable)", () => {
  it.effect("refuses a size whose viewport term outweighs what zoom scales", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({ heading: Look.make({ fontSize: Css.plus("1rem", "4vw") }) })),
      ).toEqual([
        'SC118 Unzoomable: a.css.ts heading, at rest: "fontSize" calc(1rem + 4vw) is 64.6px in a window 1216px wide and reaches 128.6px at most under zoom up to 500%: text reaches twice its size by zoom (WCAG 2.2 1.4.4). Give it more of a rem term beside the viewport\'s, or a cap that is no less than twice the size.',
      ]);

      expect(
        yield* app(() => ({ heading: Look.make({ fontSize: Css.plus("2rem", "1vw") }) })),
      ).toEqual([]);
    }),
  );

  it.effect("reads a token's size, and a size of no viewport term as zoom scales it", () =>
    Effect.gen(function* () {
      const refused = yield* app(() => {
        const sizes = Token.vars("owedSizes", { fluid: Css.plus("1rem", "4vw") });

        return {
          sizes,
          title: Look.make({ fontSize: sizes.fluid }),
          body: Look.make({ fontSize: Css.times("1rem", 1.25) }),
        };
      });

      expect(refused).toEqual([
        expect.stringMatching(
          /^SC118 Unzoomable: a\.css\.ts title, at rest: "fontSize" owedSizes\.fluid is 64\.6px/,
        ),
      ]);
    }),
  );
});

// What the first verification of these checks found they passed or refused wrongly. Each is
// drawn in Chromium, Firefox and WebKit by scratchpad/verify-b1-rules/draw.ts.
describe("a focus forced colors lose (SC116), as verified", () => {
  const fv = Cond.focusVisible;
  const ring = Css.shadow({ spread: "2px", color: "#0068d6" });

  it.effect.each([
    [
      "a ring keyed by not(forcedColors)",
      {
        outlineStyle: "none",
        boxShadow: { rest: "none", [Cond.and(Cond.not(Cond.forcedColors), fv)]: ring },
      },
    ],
    [
      "an outline's width by focus with its style none",
      {
        outlineStyle: "none",
        outlineWidth: { rest: "0px", [fv]: "2px" },
        boxShadow: { rest: "none", [fv]: ring },
      },
    ],
    [
      "an outline's color by focus with its style none",
      {
        outlineStyle: "none",
        outlineColor: { rest: "transparent", [fv]: Css.system("Highlight") },
        boxShadow: { rest: "none", [fv]: ring },
      },
    ],
    [
      "an outline's offset by focus with its style none",
      {
        outlineStyle: "none",
        outlineOffset: { rest: "0px", [fv]: "2px" },
        boxShadow: { rest: "none", [fv]: ring },
      },
    ],
    [
      "an outline's style by focus at a width of 0",
      {
        outlineStyle: { rest: "none", [fv]: "solid" },
        outlineWidth: "0px",
        boxShadow: { rest: "none", [fv]: ring },
      },
    ],
    [
      "an outline by focus under print alone",
      { outlineStyle: { rest: "none", [Cond.and(Cond.print, fv)]: "solid" }, outlineWidth: "2px" },
    ],
    [
      "an outline by focus outside the dark scheme alone",
      {
        outlineStyle: { rest: "none", [Cond.and(Cond.not(Cond.dark), fv)]: "solid" },
        outlineWidth: "2px",
      },
    ],
  ])("refuses %s, whose focused pixels are the unfocused ones there", ([, fields]) =>
    Effect.gen(function* () {
      // SAFETY: each probe is a look's fields, which `Look.make` reads again.
      const [found] = yield* app(() => ({ a: untyped(Look.make)(fields) }));

      expect(found).toMatch(/^SC116 FocusUnkept: a\.css\.ts a, under forced colors: it /);
    }),
  );

  // Round b2: a focus under forced colors alone changes no pixel where they are off, and a ring
  // of a color of alpha 0 is no ring in Chromium (scratchpad/verify-b2-rules draw2).
  it.effect("refuses a focus shown under forced colors alone", () =>
    Effect.gen(function* () {
      const [found] = yield* app(() => ({
        a: Look.merge(
          Surface.own({ name: "owed11", fill: "#ffffff", ink: "#171717" }),
          Look.make({
            outlineStyle: { rest: "none", [Cond.and(Cond.forcedColors, fv)]: "solid" },
            outlineWidth: "2px",
          }),
        ),
      }));

      expect(found).toBe(
        "SC116 FocusUnkept: a.css.ts a, where forced colors are off: it removes the browser's focus ring and shows the keyboard's focus in \"outlineStyle\" only under forced colors: where they are off the focus is not seen (WCAG 2.2 2.4.7). Show it under [Cond.focusVisible] alone.",
      );
    }),
  );

  // Forced colors draw an outline of alpha 0 in the user's color: the browser's ring of
  // `transparent`, `#0000` and a solid one of `transparent` were Highlight in Chromium and black
  // in Firefox under a forced light palette (scratchpad/fix-b3/clearforced.mjs). So the browser's
  // ring keeps the focus there, whatever the outline's color.
  it.effect("reads the browser's ring of a clear color as kept under forced colors", () =>
    Effect.gen(function* () {
      for (const clear of ["#0000", "#0068d600", "transparent"]) {
        const found = yield* app(() => ({
          // SAFETY: a hex color of the outline, which `Look.make` reads again.
          a: untyped(Look.make)({
            outlineColor: clear,
            boxShadow: { rest: "none", [fv]: ring },
          }),
        }));

        expect(found).toEqual([]);
      }
    }),
  );

  // Each branch of focus draws nothing on a screen either: the sentence says it is seen nowhere
  // (scratchpad/verify-b3-rules solidWidth0).
  it.effect("says where a focus whose branches draw nothing is not seen", () =>
    Effect.gen(function* () {
      const [found] = yield* app(() => ({
        a: Look.merge(
          Surface.own({ name: "owed13", fill: "#ffffff", ink: "#171717" }),
          Look.make({ outlineStyle: { rest: "none", [fv]: "solid" }, outlineWidth: "0px" }),
        ),
      }));

      expect(found).toBe(
        'SC116 FocusUnkept: a.css.ts a, where forced colors are on or off: it shows the keyboard\'s focus in "outlineStyle" in branches that draw nothing, where forced colors are on or off: an outline of no style, no width or a clear color, a border of no style, a shadow of none or of a clear color, or a pseudo-element with no content: there the focus is not seen (WCAG 2.2 2.4.7). Draw it with an outline as well, outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" }, which forced colors keep.',
      );
    }),
  );

  // What the quiet case of the recipe below sets.
  interface Quiet {
    readonly cursor?: string;
    readonly outlineStyle?: unknown;
    readonly outlineWidth?: string;
  }

  // A recipe whose base removes the ring and whose one case alone draws the focus: its row of the
  // other case kept `outline-style: none` and no `:focus-visible` rule (scratchpad/verify-b3-author
  // b1-quiet-case).
  it.effect(
    "refuses a row that removes the ring and shows no focus where other rows show one",
    () =>
      Effect.gen(function* () {
        const pill = (quiet: Quiet) => () => ({
          pill: Recipe.make(Part.make(Part.noFacts), {
            base: Look.merge(
              Surface.own({ name: "owed15", fill: "#ffffff", ink: "#171717" }),
              Look.make({ outlineStyle: "none" }),
            ),
            variants: {
              look: {
                ringed: Look.make({
                  outlineStyle: { rest: "none", [fv]: "solid" },
                  outlineWidth: "2px",
                }),
                // SAFETY: a look's fields, which `Look.make` reads again.
                quiet: untyped(Look.make)(quiet),
              },
            },
          }),
        });

        expect(yield* app(pill({ cursor: "default" }))).toEqual([
          'SC116 FocusUnkept: a.css.ts pill { look: "quiet" }, where forced colors are off: it removes the browser\'s focus ring and shows no focus, which other rows of the recipe show: drawn with these props the focused element is not seen (WCAG 2.2 2.4.7). Show the focus in the base, or in every case of the variant.',
        ]);

        expect(
          yield* app(pill({ outlineStyle: { rest: "none", [fv]: "dotted" }, outlineWidth: "2px" })),
        ).toEqual([]);
      }),
  );

  // An outline drawn at rest and by focus alike under forced colors shows no focus there: an
  // author's color by focus is replaced in both states, solid black in Firefox's forced palettes
  // (scratchpad/verify-b3-rules forcedColorOnly).
  it.effect(
    "refuses a focus shown in an outline's author color alone, which forced colors replace",
    () =>
      Effect.gen(function* () {
        const [found] = yield* app(() => ({
          a: Look.merge(
            Surface.own({ name: "owed17", fill: "#ffffff", ink: "#171717" }),
            Look.make({
              outlineStyle: "solid",
              outlineWidth: "2px",
              outlineColor: { rest: "transparent", [fv]: "#0068d6" },
            }),
          ),
        }));

        expect(found).toBe(
          'SC116 FocusUnkept: a.css.ts a, under forced colors: it shows the keyboard\'s focus in "outlineColor" alone, which forced colors drop or replace in both states, or in a line whose style is none or whose width is 0 there: there the focus is not seen (WCAG 2.2 2.4.7). Draw it with an outline as well, outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" }, which forced colors keep.',
        );

        // The style drawn by focus alone is kept.
        expect(
          yield* app(() => ({
            a: Look.merge(
              Surface.own({ name: "owed19", fill: "#ffffff", ink: "#171717" }),
              Look.make({
                outlineStyle: { rest: "none", [fv]: "solid" },
                outlineWidth: "2px",
                outlineColor: "#0068d6",
              }),
            ),
          })),
        ).toEqual([]);
      }),
  );

  it.effect("takes an outline drawn by focus beside the ring", () =>
    Effect.gen(function* () {
      expect(
        yield* app(() => ({
          a: Look.make({
            outlineStyle: { rest: "none", [fv]: "solid" },
            outlineWidth: "2px",
            outlineColor: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
            boxShadow: { rest: "none", [fv]: ring },
          }),
        })),
      ).toEqual([]);
    }),
  );
});

// One stop of keyframes at the middle of a cycle.
interface Blinked {
  readonly "50%": unknown;
}

describe("a flash (SC117), as verified", () => {
  const blinking = (frames: Blinked) => () => ({
    a: Look.merge(
      Surface.decor({ fill: "#000000" }),
      Look.make({
        // SAFETY: one stop of a key, which `Look.keyframes` reads again.
        animationName: { rest: untyped(Look.keyframes)(frames), [Cond.reducedMotion]: "none" },
        animationDuration: "200ms",
        animationIterationCount: "infinite",
      }),
    ),
  });

  it.effect.each([
    [
      "a shadow",
      { "50%": { boxShadow: Css.shadow({ spread: "200px", inset: true, color: "#ffffff" }) } },
    ],
    ["a scale to 0", { "50%": { scale: 0 } }],
    // Round b3 (scratchpad/verify-b3-rules scaleAxis0): a scale of 0 on one axis.
    ["a scale to 0 on one axis", { "50%": { scale: Css.factors(0, 1) } }],
    ["a transform to 0 on one axis", { "50%": { transform: Css.transform({ scale: [1, 0] }) } }],
  ] as const)("counts %s that blinks 10 times a second", ([, frames]) =>
    Effect.gen(function* () {
      const [found] = yield* app(blinking(frames));

      expect(found).toMatch(
        /^SC117 Flashes: a\.css\.ts a, at rest: "animationName" changes "[a-z-]+" 2 times a cycle of 200ms, which is 5 flashes in one second/,
      );
    }),
  );

  // Round b2 (scratchpad/verify-b2-rules draw2): text whose size reaches 0 vanishes 5 times a
  // second, and two animations of a list together vanish 4 times a second.
  it.effect("counts a text size that reaches 0", () =>
    Effect.gen(function* () {
      const [found] = yield* app(blinking({ "50%": { fontSize: "0px" } }));

      expect(found).toMatch(
        /^SC117 Flashes: a\.css\.ts a, at rest: "animationName" changes "font-size" 2 times a cycle of 200ms, which is 5 flashes in one second/,
      );
    }),
  );

  it.effect("counts the animations of a list together", () =>
    Effect.gen(function* () {
      const listed = (delay: string) => () => ({
        // SAFETY: a list of keyframes and of times, which `Look.make` reads again.
        a: Look.merge(
          Surface.decor({ fill: "#000000" }),
          untyped(Look.make)({
            animationName: {
              rest: Css.list(
                Look.keyframes({ "50%": { opacity: 0 } }),
                Look.keyframes({ "50%": { scale: 0 } }),
              ),
              [Cond.reducedMotion]: Css.list("none", "none"),
            },
            animationDuration: "500ms",
            animationDelay: Css.list("0ms", delay),
            animationIterationCount: "infinite",
          }),
        ),
      });

      const [found] = yield* app(listed("250ms"));

      expect(found).toMatch(
        /^SC117 Flashes: a\.css\.ts a, at rest: "animationName" runs 2 animations that together change what is drawn 8 times in one second, which is 4 flashes/,
      );

      // Each alone flashes twice a second, and played in step they flash twice together.
      expect(yield* app(listed("0ms"))).toEqual([]);
    }),
  );

  it.effect("takes a light shimmer, a faint fade and visibility hidden for an instant", () =>
    Effect.gen(function* () {
      // WCAG 2.2: a flash is a change where the darker state is below 0.80 relative luminance;
      // drawn between 0.871 and 1.000. An opacity of 0.97 to 1 changes no pair of states by 10%.
      for (const frames of [
        { "50%": { color: "#f0f0f0" } },
        { "50%": { opacity: 0.97 } },
        { "50%": { visibility: "hidden" } },
      ]) {
        const shimmer = () => ({
          a: Look.merge(
            Surface.decor({ fill: "#ffffff" }),
            Look.make({
              color: "#ffffff",
              // SAFETY: one stop of a key, which `Look.keyframes` reads again.
              animationName: {
                rest: untyped(Look.keyframes)(frames),
                [Cond.reducedMotion]: "none",
              },
              animationDuration: "200ms",
              animationIterationCount: "infinite",
            }),
          ),
        });

        expect(yield* app(shimmer)).toEqual([]);
      }

      // Visibility held hidden between two stops hides the element: WebKit, Chromium and Firefox.
      const [held] = yield* app(
        // SAFETY: two stops of a key, which `Look.keyframes` reads again.
        untyped(blinking)({ "25%": { visibility: "hidden" }, "50%": { visibility: "hidden" } }),
      );

      expect(held).toMatch(
        /^SC117 Flashes: a\.css\.ts a, at rest: "animationName" changes "visibility"/,
      );
    }),
  );

  it.effect("takes a ramp of greys and a cycle of hues of one lightness", () =>
    Effect.gen(function* () {
      const greys = [
        "#000000",
        "#202020",
        "#404040",
        "#606060",
        "#808080",
        "#a0a0a0",
        "#c0c0c0",
        "#e0e0e0",
        "#ffffff",
      ];

      const hues = [0, 45, 90, 135, 180, 225, 270, 315].map((hue) => Css.oklch(0.7, 0.1, hue));

      const cycled = (colors: ReadonlyArray<unknown>, alternate: boolean) => () => ({
        // SAFETY: stops of one color each and a timing, which `Look.make` reads again.
        a: untyped(Look.make)({
          animationName: {
            rest: untyped(Look.keyframes)(
              Object.fromEntries(
                colors.map((color, index) => [
                  `${Math.round((index / (colors.length - 1)) * 1000) / 10}%`,
                  { color },
                ]),
              ),
            ),
            [Cond.reducedMotion]: "none",
          },
          animationDuration: alternate ? "1s" : "1.2s",
          animationIterationCount: "infinite",
          animationDirection: alternate ? "alternate" : "normal",
          contrast: Contrast.nothing,
        }),
      });

      // Drawn: the ramp's luminance turns once a second; the hues' never by 10%.
      expect(yield* app(cycled(greys, true))).toEqual([]);
      expect(yield* app(cycled(hues, false))).toEqual([]);
    }),
  );
});

describe("a size zoom does not double, and colors under forced colors (SC118, SC119), as verified", () => {
  it.effect("refuses a size of the viewport through a custom function or set by keyframes", () =>
    Effect.gen(function* () {
      const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);

      const [called] = yield* app(() => ({
        a: Look.make({ fontSize: CustomFunction.call(passes, { s: Css.plus("0.5rem", "5vw") }) }),
      }));

      expect(called).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, at rest: "fontSize" .+ reads a length of the viewport through what the build cannot evaluate \(a custom function's result\)/,
      );

      // Drawn 72, 80 and 104 device pixels at zoom 1, 2 and 5 in a 1280px window.
      const [framed] = yield* app(() => ({
        a: Look.make({
          animationName: {
            rest: Look.keyframes({ to: { fontSize: Css.plus("0.5rem", "5vw") } }),
            [Cond.reducedMotion]: "none",
          },
          animationDuration: "1ms",
          animationFillMode: "forwards",
        }),
      }));

      expect(framed).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, at rest: "animationName" runs keyframes whose "fontSize" calc\(\.5rem \+ 5vw\) is /,
      );
    }),
  );

  it.effect("refuses a gradient keyframes draw under none, and takes a transparent line", () =>
    Effect.gen(function* () {
      const kept = {
        forcedColorAdjust: "none",
        color: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
      } as const;

      const paper = Surface.own({
        name: "keptPaper",
        fill: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
        ink: kept.color,
      });

      // A fill's keys are a Surface's, which no keyframes write (S1, S7): a text's shadow is a
      // color keyframes draw over the user's.
      const [found] = yield* app(() => ({
        a: Look.merge(
          paper,
          Look.make({
            forcedColorAdjust: kept.forcedColorAdjust,
            animationName: {
              rest: Look.keyframes({
                to: { textShadow: Css.textShadow({ y: "1px", color: "#000000" }) },
              }),
              [Cond.reducedMotion]: "none",
            },
            animationDuration: "1ms",
            animationFillMode: "forwards",
          }),
        ),
      }));

      expect(found).toMatch(
        /^SC119 ForcedUnanswered: a\.css\.ts a, under @media \(forced-colors: active\), with forcedColorAdjust none: "animationName" runs keyframes that set "text-shadow" to /,
      );

      // Text keyframes leave transparent: the label is gone in every engine, in every scheme.
      const gone = yield* app(() => ({
        a: Look.merge(
          Surface.own({
            name: "keptLabel",
            fill: { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") },
            ink: kept.color,
          }),
          Look.make({
            forcedColorAdjust: "none",
            animationName: Look.keyframes({ to: { color: "transparent" } }),
            animationDuration: "1ms",
            animationFillMode: "forwards",
          }),
        ),
      }));

      // The check of contrast refuses it too, once the keyframes end (SC114).
      expect(gone.find((line) => line.startsWith("SC119"))).toMatch(
        /^SC119 ForcedUnanswered: a\.css\.ts a, under @media \(forced-colors: active\), with forcedColorAdjust none: "animationName" runs keyframes that set "color" to transparent/,
      );

      // Drawn under forced colors with none: rgba(0, 0, 0, 0), nothing over the user's colors.
      expect(
        yield* app(() => ({
          a: Look.merge(
            paper,
            Look.make({
              forcedColorAdjust: kept.forcedColorAdjust,
              borderBlockEndStyle: "solid",
              borderBlockEndWidth: "1px",
              borderBlockEndColor: "transparent",
              outlineColor: "transparent",
            }),
          ),
        })),
      ).toEqual([]);
    }),
  );
});
