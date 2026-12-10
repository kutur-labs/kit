// The build's checks of what a reader is owed beside contrast (src/internal/owed.ts), run on a
// table of style modules as one app: each code it refuses with, for a program that fails a
// reader, beside the program that answers it, which it takes. A transition, a focus and colors
// under forced colors are the constructors' (Motion, Focus, Forced): what those refuse is in
// test/types and test/access.test.ts, and what the build reads of them in contrast.test.ts.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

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
    `SC117 Flashes: a.css.ts ${element}, at rest: this animation can change ${n} times in a second (more than 3 flashes, WCAG 2.2 2.3.1): slow it, or state Motion.noFlash({ because }) on its keyframes.`;

  // Keyframes of `stops` stops of a key that moves, played without end at `duration`.
  // SAFETY: keyframes and a duration, which `Look.make` reads again.
  const looped = (frames: Css.Frames<string>, duration: string) =>
    untyped(Look.make)({
      animationName: untyped(Motion.keyframes)(frames, { reduced: "none" }),
      animationDuration: duration,
      animationIterationCount: "infinite",
    });

  it.effect("counts each segment between two stops, and the jump back at a cycle's end", () =>
    Effect.gen(function* () {
      // b2 minor: an element jumping off its place, 4 segments and the jump back, 5 times a cycle.
      const jumps = () =>
        Look.keyframes({
          "0%": { translate: "0px" },
          "25%": { translate: "8px" },
          "50%": { translate: "0px" },
          "75%": { translate: "8px" },
          "100%": { translate: "0px" },
        });

      expect(yield* app(() => ({ jumping: looped(jumps(), "500ms") }))).toEqual([
        flashes("jumping", 10),
      ]);
      expect(yield* app(() => ({ jumping: looped(jumps(), "2s") }))).toEqual([]);
    }),
  );

  it.effect(
    "counts a key it does not read: a shadow, an image of a decor, a scale to 0, a text size to 0",
    () =>
      Effect.gen(function* () {
        // b1: a shadow, a scale; b2: a text size reaching 0; b3: a scale with one factor 0.
        const keys = () =>
          Look.keyframes({
            from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
            "50%": { boxShadow: Css.shadow({ spread: "4px", color: "#000000" }) },
            to: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
          });

        const scaled = () => Look.keyframes({ "50%": { scale: Css.factors(0, 1) } });
        const sized = () => Look.keyframes({ "50%": { fontSize: "0px" } });

        // 3 changes every 300ms: a window of one second holds 11 of them.
        expect(yield* app(() => ({ glow: looped(keys(), "300ms") }))).toEqual([
          flashes("glow", 11),
        ]);
        expect(yield* app(() => ({ squash: looped(scaled(), "250ms") }))).toEqual([
          flashes("squash", 12),
        ]);
        expect(yield* app(() => ({ shrink: looped(sized(), "250ms") }))).toEqual([
          flashes("shrink", 12),
        ]);
      }),
  );

  it.effect("counts steps(n) as n, a curve that overshoots as 3, and linear() by its turns", () =>
    Effect.gen(function* () {
      const swing = () => Look.keyframes({ to: { rotate: "90deg" } });

      // SAFETY: an easing, which `Look.make` reads again.
      const timed = (timing: Css.Value<"easing"> | "linear") => () => ({
        swing: untyped(Look.make)({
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
          swing: Look.make({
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
      const bump = () => Look.keyframes({ "50%": { translate: "4px" } });

      // b2: each of a list counted alone was 2 changes a cycle at 500ms, 4 a second.
      // Each turns twice a cycle: down and back.
      const list = yield* app(() => ({
        pair: Look.make({
          animationName: Css.list(
            Look.keyframes({ "50%": { opacity: 0.5 } }),
            Look.keyframes({ "50%": { opacity: 0.4 } }),
          ),
          animationDuration: "500ms",
          animationDelay: Css.list("0s", "100ms"),
          animationIterationCount: "infinite",
        }),
      }));

      // Each turns twice a cycle, 4 times a second, apart in time: 8 together.
      expect(list).toEqual([flashes("pair", 8)]);

      const both = yield* app(() => ({
        pair: Look.make({
          animationName: Motion.keyframes(bump(), { reduced: "none" }),
          animationDuration: "700ms",
          animationIterationCount: "infinite",
          "::after": {
            content: Css.str(""),
            animationName: Motion.keyframes(bump(), { reduced: "none" }),
            animationDuration: "700ms",
            animationDelay: "100ms",
            animationIterationCount: "infinite",
          },
        }),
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
          Look.keyframes({
            from: { color: "#202020" },
            "25%": { color: "#404040" },
            "50%": { color: "#606060" },
            "75%": { color: "#808080" },
            to: { color: "#a0a0a0" },
          });

        // b2 FR: a light shimmer, whose darker end is above 0.80; and an opacity of 1 to 0.97.
        const shimmer = () =>
          Look.keyframes({
            "50%": { color: "#f0f0f0" },
            to: { color: "#ffffff" },
            from: { color: "#ffffff" },
          });

        const faint = () => Look.keyframes({ "50%": { opacity: 0.97 } });

        // SAFETY: still keyframes, which `Look.make` reads again.
        const fast = (frames: Css.Frames<string>) =>
          untyped(Look.make)({
            animationName: frames,
            animationDuration: "400ms",
            animationIterationCount: "infinite",
          });

        expect(yield* app(() => ({ ramp: fast(ramp()) }))).toEqual([]);
        expect(yield* app(() => ({ shimmer: fast(shimmer()) }))).toEqual([]);
        expect(yield* app(() => ({ faint: fast(faint()) }))).toEqual([]);
      }),
  );

  it.effect("keeps every change of a saturated red, and of what it cannot read exactly", () =>
    Effect.gen(function* () {
      const red = () =>
        Look.keyframes({
          from: { color: "#ff0000" },
          "50%": { color: "#ee0000" },
          to: { color: "#ff0000" },
        });

      expect(
        yield* app(() => ({
          alarm: Look.make({
            animationName: red(),
            animationDuration: "300ms",
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([flashes("alarm", 11)]);

      // b2: visibility hidden for an instant blinks in WebKit; it is counted, and answered by a
      // statement (a stated narrowing).
      const blink = () => Look.keyframes({ "50%": { visibility: "hidden" } });

      expect(
        yield* app(() => ({
          caret: Look.make({
            animationName: blink(),
            animationDuration: "300ms",
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([flashes("caret", 11)]);
    }),
  );

  it.effect("takes keyframes stated with Motion.noFlash, and lists the statement", () =>
    Effect.gen(function* () {
      const spokes = () => Look.keyframes({ to: { rotate: "45deg" } });

      expect(
        yield* app(() => ({
          spinner: Look.make({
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
        const bump = () => Look.keyframes({ "50%": { translate: "4px" } });
        const facts = Part.facts({ vars: { speed: "time" } });

        const refused = yield* app(() => ({
          driven: Recipe.make(Part.make(facts), {
            base: Look.make({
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
            scrolled: Look.make({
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
    "SC117 Flashes: a.css.ts stripes, at rest: this row paints a repeating pattern and runs keyframes that move it, which flickers where its stripes pass (WCAG 2.2 2.3.1): stop the pattern moving, or state Motion.noFlash({ because }) on its keyframes.";

  const slide = () => Look.keyframes({ to: { translate: "16px" } });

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
        Look.make({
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

describe("a size zoom does not double (SC118), as verified", () => {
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
          animationName: Motion.keyframes(
            Look.keyframes({ to: { fontSize: Css.plus("0.5rem", "5vw") } }),
            { reduced: "none" },
          ),
          animationDuration: "1ms",
          animationFillMode: "forwards",
        }),
      }));

      expect(framed).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, at rest: "animationName" runs keyframes whose "fontSize" calc\(\.5rem \+ 5vw\) is /,
      );
    }),
  );
});
