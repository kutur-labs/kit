// The build's checks of what a reader is owed beside contrast (src/internal/owed.ts), run on a
// table of style modules as one app: each code it refuses with, for a program that fails a
// reader, beside the program that answers it, which it takes. A transition, a focus and colors
// under forced colors are the constructors' (Motion, Focus, Forced): what those refuse is in
// test/types and test/access.test.ts, and what the build reads of them in contrast.test.ts.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import { appRefused, compile, diagnose } from "../../src/internal/compiler.ts";
import { both, type Schemes } from "../../src/internal/schemes.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import { type Fields, animated, looked, scaled, size } from "../animated.ts";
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

describe("an animation that flashes, counted by its stops (SC117 Flashes, M5)", () => {
  // What the sentence says of an animation that can change `n` times in a second.
  const flashes = (element: string, n: number) =>
    `SC117 Flashes: a.css.ts ${element}, at rest: this animation can change ${n} times in a second (more than 3 flashes, WCAG 2.2 2.3.1): slow it, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.`;

  // Keyframes of `stops` stops of a key that moves, played without end at `duration`.
  // SAFETY: keyframes and a duration, which `Look.make` reads again.
  const looped = (frames: Fields, duration: string) =>
    animated({
      animationName: untyped(Motion.keyframes)(frames, { reduced: "none" }),
      animationDuration: duration,
      animationIterationCount: "infinite",
    });

  it.effect("counts each segment between two stops, and the jump back at a cycle's end", () =>
    Effect.gen(function* () {
      // b2 minor: an element jumping off its place, 4 segments and the jump back, 5 times a cycle.
      const jumps = () =>
        ({
          "0%": { translate: "0px" },
          "25%": { translate: "8px" },
          "50%": { translate: "0px" },
          "75%": { translate: "8px" },
          "100%": { translate: "0px" },
        }) as const;

      expect(yield* app(() => ({ jumping: looped(jumps(), "500ms") }))).toEqual([
        flashes("jumping", 10),
      ]);
      expect(yield* app(() => ({ jumping: looped(jumps(), "2s") }))).toEqual([]);
    }),
  );

  it.effect(
    "adds up rows that repeat: an element that animates may lie in another (round c1 M2)",
    () =>
      Effect.gen(function* () {
        // Each blinks 4 times in its busiest second; nested, a parent and a child drew 11 changes.
        const blink = () => ({ "85%": { opacity: 0 } }) as const;

        const blinking = (duration: string, delay: string) =>
          animated({
            animationName: untyped(Motion.keyframes)(blink(), { reduced: "none" }),
            animationDuration: duration,
            animationDelay: delay,
            animationIterationCount: "infinite",
            animationTimingFunction: "step-end",
          });

        const together = (element: string, n: number) =>
          `SC117 Flashes: a.css.ts ${element}, at rest: this animation repeats, and with the app's others can change ${n} times in a second (more than 3 flashes, WCAG 2.2 2.3.1) where one element lies in another or beside it: the build adds up every row that repeats or is staggered, as it does not know which lie together. Slow them, or state flashes: Motion.noFlash({ because }) in the options of their Motion.keyframes.`;

        expect(yield* app(() => ({ parent: blinking("450ms", "0s") }))).toEqual([]);
        expect(
          yield* app(() => ({
            parent: blinking("450ms", "0s"),
            child: blinking("430ms", "100ms"),
          })),
        ).toEqual([together("parent", 10), together("child", 10)]);
      }),
  );

  // Round c2 N15: five black rows of opacity 0 in one box, each shown for 100ms, 200ms apart,
  // flashed five times in the first second in Chromium, Firefox and WebKit.
  it.effect("adds up rows that play once and change after they start", () =>
    Effect.gen(function* () {
      const shown = () => Motion.keyframes({ from: { opacity: 1 }, to: { opacity: 1 } });

      const once = (delay: string) =>
        Look.merge(
          Surface.decor({ fill: "#000000" }),
          Look.merge(
            untyped(Look.make)({
              opacity: 0,
            }),
            animated({
              animationName: shown(),
              animationDuration: "100ms",
              animationDelay: delay,
            }),
          ),
        );

      const found = yield* app(() => ({
        a: once("0ms"),
        b: once("200ms"),
        c: once("400ms"),
        d: once("600ms"),
        e: once("800ms"),
      }));

      expect(found).toHaveLength(4);
      expect(found[0]).toMatch(
        /^SC117 Flashes: a\.css\.ts b, at rest: this animation changes after it starts, and with the app's others can change 10 times in a second/,
      );

      // Two that play once from their start, as two popups appear, are the busiest of them.
      expect(yield* app(() => ({ a: once("0ms"), b: once("0ms") }))).toEqual([]);
    }),
  );

  // Round c2 N22: 50 runs over a scroll blinked 12 times in 300px in three engines, under
  // reduced motion too: a fling runs the timeline in well under a second.
  it.effect("counts an animation a scroll drives as played in one second", () =>
    Effect.gen(function* () {
      const blinking = (count: number) =>
        Look.merge(
          Surface.decor({ fill: "#000000" }),
          animated({
            animationName: Motion.keyframes({ "50%": { opacity: 0 } }),
            animationDuration: "1s",
            animationIterationCount: count,
            animationTimingFunction: Css.steps(1, "jump-end"),
            animationTimeline: Css.scroll("root", "block"),
          }),
        );

      const [found] = yield* app(() => ({ blink: blinking(50) }));

      expect(found).toMatch(
        /^SC117 Flashes: a\.css\.ts blink, at rest: this animation can change 100 times in a second/,
      );
      expect(yield* app(() => ({ blink: blinking(1) }))).toEqual([]);
    }),
  );

  it.effect("counts a key it does not read: a shadow, an image of a decor, a scale to 0", () =>
    Effect.gen(function* () {
      // b1: a shadow, a scale; b3: a scale with one factor 0. b2, a text size reaching 0, is
      // closed by construction: keyframes change no text size (test/access.test.ts).
      const keys = () =>
        ({
          from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
          "50%": { boxShadow: Css.shadow({ spread: "4px", color: "#000000" }) },
          to: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
        }) as const;

      const scaled = () => ({ "50%": { scale: Css.factors(0, 1) } }) as const;

      // 3 changes every 300ms: a window of one second holds 11 of them.
      expect(yield* app(() => ({ glow: looped(keys(), "300ms") }))).toEqual([flashes("glow", 11)]);
      expect(yield* app(() => ({ squash: looped(scaled(), "250ms") }))).toEqual([
        flashes("squash", 12),
      ]);
    }),
  );

  it.effect("counts steps(n) as n, a curve that overshoots as 3, and linear() by its turns", () =>
    Effect.gen(function* () {
      const swing = () => ({ to: { rotate: "90deg" } }) as const;

      // SAFETY: an easing, which `Look.make` reads again.
      const timed = (timing: Css.Value<"easing"> | "linear") => () => ({
        swing: animated({
          animationName: Motion.keyframes(swing(), { reduced: "none" }),
          animationDuration: "1s",
          animationDirection: "alternate",
          animationIterationCount: "infinite",
          animationTimingFunction: timing,
        }),
      });

      expect(yield* app(timed("linear"))).toEqual([]);
      expect(yield* app(timed(Css.steps(9, "jump-end")))).toEqual([flashes("swing", 9)]);
      expect(yield* app(timed(Css.cubicBezier(0.3, -1, 0.7, 2)))).toEqual([]);
      expect(
        yield* app(() => ({
          swing: animated({
            animationName: Motion.keyframes(swing(), { reduced: "none" }),
            animationDuration: "300ms",
            animationDirection: "alternate",
            animationIterationCount: "infinite",
            animationTimingFunction: Css.cubicBezier(0.3, -1, 0.7, 2),
          }),
        })),
      ).toEqual([flashes("swing", 10)]);
      expect(yield* app(timed(Css.linear(0, 1, 0, 1, 0, 1, 0, 1, 0)))).toEqual([
        flashes("swing", 8),
      ]);
    }),
  );

  it.effect("lays the animations of a list and of the row's pseudo-elements on one timeline", () =>
    Effect.gen(function* () {
      const bump = () => ({ "50%": { translate: "4px" } }) as const;

      // b2: each of a list counted alone was 2 changes a cycle at 500ms, 4 a second.
      // Each turns twice a cycle: down and back.
      const list = yield* app(() => ({
        pair: animated({
          animationName: Css.list(
            Motion.keyframes({ "50%": { opacity: 0.5 } }),
            Motion.keyframes({ "50%": { opacity: 0.4 } }),
          ),
          animationDuration: "500ms",
          animationDelay: Css.list("0s", "100ms"),
          animationIterationCount: "infinite",
        }),
      }));

      // Each turns twice a cycle, 4 times a second, apart in time: 8 together.
      expect(list).toEqual([flashes("pair", 8)]);

      const both = yield* app(() => ({
        pair: Look.merge(
          Look.make({
            "::after": Look.merge(
              Look.make({ content: Css.str("") }),
              animated({
                animationName: Motion.keyframes(bump(), { reduced: "none" }),
                animationDuration: "700ms",
                animationDelay: "100ms",
                animationIterationCount: "infinite",
              }),
            ),
          }),
          animated({
            animationName: Motion.keyframes(bump(), { reduced: "none" }),
            animationDuration: "700ms",
            animationIterationCount: "infinite",
          }),
        ),
      }));

      // 3 changes every 700ms each, apart in time: 10 in one second at most together.
      expect(both).toEqual([flashes("pair", 10)]);

      // Alone, either is 4 changes in a second at most.
      expect(yield* app(() => ({ one: looped(bump(), "700ms") }))).toEqual([]);
    }),
  );

  it.effect(
    "refines a color or an opacity by its luminance: a ramp, a cycle of hues and a shimmer are taken",
    () =>
      Effect.gen(function* () {
        // b1 FR: a ramp of greys turns once a cycle; a cycle of hues of one lightness never.
        const ramp = () =>
          Motion.keyframes({
            from: { color: "#202020" },
            "25%": { color: "#404040" },
            "50%": { color: "#606060" },
            "75%": { color: "#808080" },
            to: { color: "#a0a0a0" },
          });

        // b2 FR: a light shimmer, whose darker end is above 0.80; and an opacity of 1 to 0.97.
        const shimmer = () =>
          Motion.keyframes({
            "50%": { color: "#f0f0f0" },
            to: { color: "#ffffff" },
            from: { color: "#ffffff" },
          });

        const faint = () => Motion.keyframes({ "50%": { opacity: 0.97 } });

        // A border's shimmer, written as the group: round c2 found it counted by its stops.
        const edged = () =>
          Motion.keyframes({ from: { borderColor: "#ffffff" }, to: { borderColor: "#f0f0f0" } });

        // SAFETY: still keyframes, which `Look.make` reads again.
        const fast = (frames: Css.Frames<string>, duration = "200ms") =>
          animated({
            animationName: frames,
            animationDuration: duration,
            animationIterationCount: "infinite",
          });

        // At 200ms, 5 runs a second: counted by their stops, each is 10 changes or more, which
        // round c2 found the test at 400ms did not tell from the refinement.
        expect(yield* app(() => ({ ramp: fast(ramp(), "400ms") }))).toEqual([]);
        expect(yield* app(() => ({ shimmer: fast(shimmer()) }))).toEqual([]);
        expect(yield* app(() => ({ faint: fast(faint()) }))).toEqual([]);
        expect(yield* app(() => ({ edged: fast(edged()) }))).toEqual([]);

        // Round c3: the element's own border, read where the frames leave both ends out; and a
        // decor of #f0f0f0 faded to 0 over the white page, 0.871 to 1.000 at 200ms. Each was
        // counted by its stops, 15 and 10 changes.
        const kept = () =>
          Look.merge(
            Surface.decor({ fill: "#ffffff" }),
            Look.merge(
              untyped(Look.make)({
                borderColor: "#ffffff",
              }),
              animated({
                animationName: Motion.keyframes({ "50%": { borderColor: "#f0f0f0" } }),
                animationDuration: "200ms",
                animationIterationCount: "infinite",
              }),
            ),
          );

        const faded = (fill: string, on: boolean) => () => {
          const ground = Surface.ground("owedFadeGround", { fill: "#ffffff", ink: "#171717" });

          const fields = {
            animationName: Motion.keyframes({ "50%": { opacity: 0 } }),
            animationDuration: "200ms",
            animationIterationCount: "infinite",
          };

          return untyped(Look.merge)(
            untyped(Surface.decor)({ fill }),
            on ? looked({ ...fields, on: [ground] }) : looked(fields),
          );
        };

        expect(yield* app(() => ({ kept: kept() }))).toEqual([]);
        expect(yield* app(() => ({ faded: faded("#f0f0f0", true)() }))).toEqual([]);

        // The same fade of a dark decor over the white page turns from 0.008 to 1 and back; and
        // one that names nothing may lie on another decor, as a white scrim over a black one
        // flashed (round c3 L1, L2): its opacity is read by its own number.
        const [dark] = yield* app(() => ({ faded: faded("#171717", true)() }));

        expect(dark).toMatch(
          /^SC117 Flashes: a\.css\.ts faded, at rest: this animation can change 10 times/,
        );

        const [unnamed] = yield* app(() => ({ faded: faded("#f0f0f0", false)() }));

        expect(unnamed).toMatch(
          /^SC117 Flashes: a\.css\.ts faded, at rest: this animation can change 10 times/,
        );
      }),
  );

  it.effect("keeps every change of a saturated red, and of what it cannot read exactly", () =>
    Effect.gen(function* () {
      const red = () =>
        Motion.keyframes({
          from: { color: "#ff0000" },
          "50%": { color: "#ee0000" },
          to: { color: "#ff0000" },
        });

      expect(
        yield* app(() => ({
          alarm: animated({
            animationName: red(),
            animationDuration: "300ms",
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([flashes("alarm", 11)]);

      // b2: visibility hidden for an instant blinks in WebKit; it is counted, and answered by a
      // statement (a stated narrowing).
      const blink = () => ({ "50%": { visibility: "hidden" } }) as const;

      expect(
        yield* app(() => ({
          caret: animated({
            animationName: Motion.keyframes(blink()),
            animationDuration: "300ms",
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([flashes("caret", 11)]);
    }),
  );

  it.effect("takes keyframes stated with Motion.noFlash, and lists the statement", () =>
    Effect.gen(function* () {
      const spokes = () => ({ to: { rotate: "45deg" } }) as const;

      expect(
        yield* app(() => ({
          spinner: animated({
            animationName: Motion.keyframes(spokes(), {
              reduced: "none",
              flashes: Motion.noFlash({
                because: "eight equal spokes turn; no area changes luminance",
              }),
            }),
            animationDuration: "100ms",
            animationTimingFunction: Css.steps(8, "jump-end"),
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([]);
    }),
  );

  it.effect(
    "refuses a repeating animation whose duration the build cannot evaluate, and takes one a scroll drives",
    () =>
      Effect.gen(function* () {
        const bump = () => ({ "50%": { translate: "4px" } }) as const;
        const facts = Part.facts({ vars: { speed: "time" } });

        const refused = yield* app(() => ({
          driven: Recipe.make(Part.make(facts), {
            base: animated({
              animationName: Motion.keyframes(bump(), { reduced: "none" }),
              animationDuration: facts.vars.speed,
              animationIterationCount: "infinite",
            }),
          }),
        }));

        expect(refused).toEqual([
          expect.stringMatching(
            /^SC117 Flashes: a\.css\.ts driven, at rest: "animationDuration" is .*, which the build cannot evaluate, and the animation repeats: its flashes are not counted\. Give it a duration the build reads\.$/,
          ),
        ]);

        expect(
          yield* app(() => ({
            scrolled: animated({
              animationName: Motion.keyframes(bump(), { reduced: "none" }),
              animationDuration: "1ms",
              animationTimeline: Css.scroll(),
            }),
          })),
        ).toEqual([]);
      }),
  );
});

describe("a pattern that moves (SC117 Flashes, owner's answer 7)", () => {
  const refused =
    "SC117 Flashes: a.css.ts stripes, at rest: this row paints a repeating pattern and runs keyframes that move it, which flickers where its stripes pass (WCAG 2.2 2.3.1): stop the pattern moving, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.";

  const slide = () => ({ to: { translate: "16px" } }) as const;

  const three = () =>
    Css.repeatingLinearGradient(
      "90deg",
      ["#000000", "0px"],
      ["#ffffff", "4px"],
      ["#000000", "8px"],
    );

  const two = () => Css.repeatingLinearGradient("90deg", ["#000000", "0px"], ["#ffffff", "8px"]);

  // The keyframes are made in the module, where a statement of them is the app's.
  const stripes =
    (stops: 2 | 3, frames: () => Motion.Keyframes<"translate", never, "none">) => () => ({
      stripes: Look.merge(
        Surface.decor({ image: stops === 3 ? three() : two() }),
        animated({
          animationName: frames(),
          animationDuration: "2s",
          animationIterationCount: "infinite",
        }),
      ),
    });

  it.effect(
    "refuses moving keyframes on a repeating gradient of 3 stops or more, and takes a statement",
    () =>
      Effect.gen(function* () {
        expect(
          yield* app(stripes(3, () => Motion.keyframes(slide(), { reduced: "none" }))),
        ).toEqual([refused]);
        expect(
          yield* app(
            stripes(3, () =>
              Motion.keyframes(slide(), {
                reduced: "none",
                flashes: Motion.noFlash({
                  because: "the stripes move by their own width, which repeats them",
                }),
              }),
            ),
          ),
        ).toEqual([]);
        expect(
          yield* app(stripes(2, () => Motion.keyframes(slide(), { reduced: "none" }))),
        ).toEqual([]);
      }),
  );
});

describe("a text size zoom does not double (SC118 Unzoomable)", () => {
  // S10: a length of the viewport in a text size is Css.fluid's middle term, which zoom to 500%
  // doubles at any width; the style module refuses it anywhere else.
  it.effect("takes a size Css.fluid bounds, through a token too", () =>
    Effect.gen(function* () {
      const refused = yield* app(() => {
        const type = TypeScale.make({
          fluid: Css.fluid("1rem", Css.plus("1rem", "4vw"), "2.5rem"),
          heading: Css.fluid("1.5rem", Css.plus("1rem", "4vw"), "3.5rem"),
          body: Css.times("1rem", 1.25),
        });

        const sizes = Token.vars("owedSizes", { fluid: type.fluid });

        return {
          sizes,
          title: Look.make({ fontSize: sizes.fluid }),
          heading: Look.make({ fontSize: type.heading }),
          body: Look.make({ fontSize: type.body }),
        };
      });

      expect(refused).toEqual([]);
    }),
  );

  // Round c3 Z1 to Z3: in a window 1280px wide, the text was 157 device pixels wide at 100% and
  // at 200%, in Chromium, Firefox and WebKit (scratchpad/verify-c3-sound measure2.out.txt): zoom
  // narrows the window under 64rem, or makes it dense, and the smaller branch is chosen.
  it.effect("refuses a size or a zoom branched by the window's size or density", () =>
    Effect.gen(function* () {
      for (const [look, said] of [
        [
          () =>
            // The types refuse sizes of one unit past 2.5 times; the build every size.
            untyped(Look.make)({
              fontSize: { rest: size("1rem"), [Cond.not(Cond.minWidth("64rem"))]: size("0.25rem") },
            }),
          '"fontSize" branched by a width, a height or a density of the window, or a size of a container, draw the text from 4px to 16px',
        ],
        [
          () =>
            untyped(Look.make)({
              fontSize: { rest: size("1rem"), [Cond.minResolution("2dppx")]: size("0.375rem") },
            }),
          "draw the text from 6px to 16px",
        ],
        [
          () => Look.make({ zoom: { rest: 1, [Cond.not(Cond.minWidth("64rem"))]: 0.25 } }),
          '"zoom" branched by a width',
        ],
        [
          () =>
            Look.make({
              fontSize: { rest: size("1rem"), [Cond.minWidth("40rem")]: size("1.5rem") },
              zoom: { rest: 1, [Cond.minWidth("64rem")]: 2 },
            }),
          '"fontSize" and "zoom" branched by a width, a height or a density of the window, or a size of a container, draw the text from 16px to 48px',
        ],
      ] as const) {
        const [found] = yield* app(() => ({ a: look() }));

        expect(found).toMatch(/^SC118 Unzoomable: a\.css\.ts a, /);
        expect(found).toContain(said);
        expect(found).toContain("zoom moves the window across the condition");
      }

      // Within 2.5 times, zoom to 500% doubles every branch's least (S10); a branch by the
      // print is no condition zoom moves.
      expect(
        yield* app(() => ({
          a: Look.make({
            fontSize: { rest: size("1rem"), [Cond.not(Cond.minWidth("64rem"))]: size("0.5rem") },
          }),
          b: Look.make({
            fontSize: {
              rest: size("1rem"),
              [Cond.minWidth("48rem")]: scaled(Css.fluid("1.25rem", "3vw", "2.5rem")),
            },
          }),
          c: Look.make({ fontSize: { rest: size("1rem"), [Cond.print]: size("3rem") } }),
        })),
      ).toEqual([]);
    }),
  );
});

describe("a size zoom does not double (SC118), as verified", () => {
  it.effect("takes a custom function's size in Css.fluid", () =>
    Effect.gen(function* () {
      const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);

      expect(
        yield* app(() => ({
          a: Look.make({
            fontSize: scaled(Css.fluid("1rem", CustomFunction.call(passes, { s: "5vw" }), "2rem")),
          }),
        })),
      ).toEqual([]);
    }),
  );
});
