// The build's checks of what a reader is owed beside contrast (src/internal/owed.ts), run on a
// table of style modules as one app: each code it refuses with, for a program that fails a
// reader, beside the program that answers it, which it takes.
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
import { table } from "./table.ts";

// What the checks refuse of some modules, each as a tool prints it with no place.
const said = (modules: Readonly<Record<string, () => object>>) =>
  Effect.gen(function* () {
    const compiled = yield* compile(Object.keys(modules));
    const found = yield* appRefused(compiled);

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
        item: Look.make({
          outlineStyle: "none",
          color: "#171717",
          backgroundColor: { rest: "#ffffff", [Cond.focusVisible]: "#e6f0fb" },
        }),
      }));

      expect(refused).toMatch(/^SC116 FocusUnkept: a\.css\.ts item, .*"backgroundColor" alone/);

      // A color that forced colors keep: the user's own.
      expect(
        yield* app(() => ({
          item: Look.make({
            outlineStyle: "none",
            color: { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") },
            backgroundColor: {
              rest: "#ffffff",
              [Cond.forcedColors]: {
                rest: Css.system("Canvas"),
                [Cond.focusVisible]: Css.system("Highlight"),
              },
              [Cond.focusVisible]: "#e6f0fb",
            },
          }),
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
          chip: Look.make({
            forcedColorAdjust: "none",
            color: "#ffffff",
            backgroundColor: "#0068d6",
          }),
        })),
      ).toEqual([
        'SC119 ForcedUnanswered: a.css.ts chip, under @media (forced-colors: active), with forcedColorAdjust none: "backgroundColor" is #0068d6 (#0068d6), which is no system color: this element keeps its own colors under forced colors, so it draws this over the user\'s (WCAG 2.2 1.4.3, 1.4.11). Give it a branch [Cond.forcedColors] with Css.system("…") or currentColor. It fails 1 more time besides.',
      ]);

      expect(
        yield* app(() => ({
          chip: Look.make({
            forcedColorAdjust: "none",
            color: { rest: "#ffffff", [Cond.forcedColors]: Css.system("HighlightText") },
            backgroundColor: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
          }),
        })),
      ).toEqual([]);
    }),
  );

  it.effect(
    "takes a color forced colors replace, a pointer's moment, and an element that draws nothing to read",
    () =>
      Effect.gen(function* () {
        // A fill by state: the pointer's is a moment, a checked one a state the reader stays in.
        const filled = (pointed: boolean) => () => {
          const tone = Token.vars("owedTone", {
            base: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Highlight") },
            on: { rest: "#ffffff", [Cond.forcedColors]: Css.system("HighlightText") },
          });

          return {
            tone,
            button: pointed
              ? Look.make({
                  forcedColorAdjust: "none",
                  color: tone.on,
                  backgroundColor: { rest: tone.base, [Cond.hover]: "#0050a0" },
                })
              : Look.make({
                  forcedColorAdjust: "none",
                  color: tone.on,
                  backgroundColor: { rest: tone.base, [Cond.checked]: "#0050a0" },
                }),
            // With auto, the user's colors are drawn.
            plain: Look.make({ color: "#ffffff", backgroundColor: "#0068d6" }),
            swatch: Look.make({
              forcedColorAdjust: "none",
              backgroundColor: "#0068d6",
              contrast: Contrast.nothing,
            }),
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

  it.effect("refuses keyframes that set a color there, and takes none under forced colors", () =>
    Effect.gen(function* () {
      const pulsing = (answered: boolean) => () => {
        const pulse = Look.keyframes({ "50%": { backgroundColor: "#ffd60a" } });
        const color = { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") } as const;
        const fill = { rest: "#ffffff", [Cond.forcedColors]: Css.system("Canvas") } as const;

        return {
          badge: answered
            ? Look.make({
                forcedColorAdjust: "none",
                color,
                backgroundColor: fill,
                animationName: { rest: pulse, [Cond.forcedColors]: "none" },
                animationDuration: "2s",
              })
            : Look.make({
                forcedColorAdjust: "none",
                color,
                backgroundColor: fill,
                animationName: pulse,
                animationDuration: "2s",
              }),
        };
      };

      const [refused] = yield* app(pulsing(false));

      expect(refused).toMatch(
        /^SC119 ForcedUnanswered: a\.css\.ts badge, .*"animationName" runs keyframes that set "background-color" to #ffd60a/,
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
