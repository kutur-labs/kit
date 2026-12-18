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

// A box that holds no text, of the page's white, whose colors and fades are counted for flashes
// and read for no contrast: the keyframes below change the color of text to grey and red.
const textless = (look: Look.Any): Look.Any =>
  untyped(Look.merge)(Surface.decor({ fill: "#ffffff" }), look);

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

  // Round keys1 (correct, case o): a spinner beside three items that fade up 60ms apart was refused
  // at 8, adding the spinner's turns where motion is welcome to the fades that play under reduced
  // motion in place of the rise, and a jump back to a frame no stop sets. Round keys2: four, six
  // items alone, and a spinner beside six, were refused at 8 and 12: each item held at its first
  // frame by a backwards fill was counted as jumping into it at its delay, and a spinner's full
  // turn as jumping back.
  it.effect(
    "adds up rows in one preference of motion, and no jump to the element's own values",
    () =>
      Effect.gen(function* () {
        const listed = (count: number, fill: "backwards" | "none", spinners: number) => () => {
          const fade = Motion.keyframes({ from: { opacity: 0 } });

          const rise = Motion.keyframes(
            { from: { opacity: 0, translate: Css.xy(0, "0.5rem") } },
            { reduced: fade },
          );

          const spin = Motion.keyframes({ to: { rotate: "360deg" } }, { reduced: "none" });

          const spinning: Motion.Animation = Motion.animate(spin, {
            duration: "1s",
            iterations: "infinite",
            easing: "linear",
          });

          // SAFETY: options of a run, which `Motion.animate` reads again: the fill and the delay
          // vary by item.
          const rising = (index: number): Motion.Animation =>
            untyped(Motion.animate)(rise, {
              duration: "200ms",
              easing: "ease-out",
              fill,
              delay: `${index * 50}ms`,
            });

          const rows: ReadonlyArray<readonly [string, Look.Any]> = [
            ...Array.from(
              { length: spinners },
              (_, index) => [`spinner${index}`, Motion.animations(spinning)] as const,
            ),
            ...Array.from(
              { length: count },
              (_, index) => [`item${index}`, Motion.animations(rising(index))] as const,
            ),
          ];

          return Object.fromEntries(rows);
        };

        expect(yield* app(listed(3, "backwards", 1))).toEqual([]);
        expect(yield* app(listed(4, "backwards", 0))).toEqual([]);
        expect(yield* app(listed(6, "backwards", 0))).toEqual([]);
        expect(yield* app(listed(6, "backwards", 1))).toEqual([]);

        // Items that fill none are drawn through their delay and jump into their first frame
        // where they start: six beside a spinner change 12 times where motion is welcome.
        const [found] = yield* app(listed(6, "none", 1));

        expect(found).toMatch(
          /^SC117 Flashes: a\.css\.ts \w+, at rest: this animation .* can change \d+ times/,
        );

        // Under reduced motion, the fades play: the sentence names their keyframes.
        const [calm] = yield* app(listed(9, "backwards", 0));

        expect(calm).toMatch(/^SC117 Flashes: a\.css\.ts \w+, under @reduced-motion: /);
        expect(calm).toContain(
          "in the options of the keyframes they play under reduced motion, the reduced answers of their Motion.keyframes.",
        );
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
      // Each cycle starts and ends on the element's own scale: 2 changes every 250ms, and no
      // jump between two cycles.
      expect(yield* app(() => ({ squash: looped(scaled(), "250ms") }))).toEqual([
        flashes("squash", 8),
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
        pair: textless(
          animated({
            animationName: Css.list(
              Motion.keyframes({ "50%": { opacity: 0.5 } }),
              Motion.keyframes({ "50%": { opacity: 0.4 } }),
            ),
            animationDuration: "500ms",
            animationDelay: Css.list("0s", "100ms"),
            animationIterationCount: "infinite",
          }),
        ),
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
                animationDuration: "500ms",
                animationDelay: "100ms",
                animationIterationCount: "infinite",
              }),
            ),
          }),
          animated({
            animationName: Motion.keyframes(bump(), { reduced: "none" }),
            animationDuration: "500ms",
            animationIterationCount: "infinite",
          }),
        ),
      }));

      // 2 changes every 500ms each, apart in time: 8 in one second at most together. A cycle
      // starts and ends on the element's own value, so no jump joins two.
      expect(both).toEqual([flashes("pair", 8)]);

      // Alone, either is 4 changes in a second at most.
      expect(yield* app(() => ({ one: looped(bump(), "500ms") }))).toEqual([]);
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
        expect(yield* app(() => ({ ramp: textless(fast(ramp(), "400ms")) }))).toEqual([]);
        expect(yield* app(() => ({ shimmer: textless(fast(shimmer())) }))).toEqual([]);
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
          // Another ink than owedGround's: a ground written as that one would be its copy (SC124).
          const ground = Surface.ground("owedFadeGround", { fill: "#ffffff", ink: "#111111" });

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
          alarm: textless(
            animated({
              animationName: red(),
              animationDuration: "300ms",
              animationIterationCount: "infinite",
            }),
          ),
        })),
      ).toEqual([flashes("alarm", 11)]);

      // b2: visibility hidden for an instant blinks in WebKit; it is counted, and answered by a
      // statement (a stated narrowing).
      const blink = () => ({ "50%": { visibility: "hidden" } }) as const;

      expect(
        yield* app(() => ({
          caret: animated({
            animationName: Motion.keyframes(blink()),
            animationDuration: "250ms",
            animationIterationCount: "infinite",
          }),
        })),
      ).toEqual([flashes("caret", 8)]);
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

  it.effect("holds keyframes stated with Motion.noFlash apart from the same frames unstated", () =>
    Effect.gen(function* () {
      const spokes = () => ({ to: { rotate: "45deg" } }) as const;

      const spinner = (options: Fields) =>
        animated({
          animationName: untyped(Motion.keyframes)(spokes(), { reduced: "none", ...options }),
          animationDuration: "100ms",
          animationTimingFunction: Css.steps(8, "jump-end"),
          animationIterationCount: "infinite",
        });

      // Round gemini1: a stated twin that no element runs answered for this blinker.
      expect(
        yield* app(() => ({
          stated: Motion.keyframes(spokes(), {
            reduced: "none",
            flashes: Motion.noFlash({ because: "eight equal spokes turn" }),
          }),
          spinner: spinner({}),
        })),
      ).toEqual([flashes("spinner", 90)]);
    }),
  );

  it.effect(
    "refuses a repeating animation whose duration the build cannot evaluate, and takes one a scroll drives",
    () =>
      Effect.gen(function* () {
        const bump = () => ({ "50%": { translate: "4px" } }) as const;
        const facts = Part.facts({ vars: { speed: "time" } });

        const refused = yield* app(() => ({
          driven: Recipe.make(Part.make("driven", facts), {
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
          // The types refuse factors written as numbers past 2.5 times too (round keys2).
          () => untyped(Look.make)({ zoom: { rest: 1, [Cond.not(Cond.minWidth("64rem"))]: 0.25 } }),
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

describe("a factor of the text zoom does not double (SC118), round keys1", () => {
  const wide = Cond.minWidth("60rem");

  // P4: scale(0.2) in a window under 60rem drew text at 0.4 and 1.0 times its size at 200% and
  // 500% zoom in Chromium, Firefox and WebKit.
  it.effect("reads a transform branched by the window, and refuses one it does not read", () =>
    Effect.gen(function* () {
      const [shrunk] = yield* app(() => ({
        a: Look.make({
          fontSize: size("1rem"),
          transform: { rest: Css.transform({ scale: 0.2 }), [wide]: "none" },
        }),
      }));

      expect(shrunk).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, .*"fontSize" and "transform" branched by a width, a height or a density of the window, or a size of a container, draw the text from 3\.2px to 16px/,
      );

      const [skewed] = yield* app(() => ({
        a: Look.make({ transform: { rest: Css.transform({ skewX: "20deg" }), [wide]: "none" } }),
      }));

      expect(skewed).toContain('"transform" branched by a width');
      expect(skewed).toContain("scale the text by a factor the build does not read");

      // A move, a turn and a scale within 2.5 times keep the text that zoom doubles.
      expect(
        yield* app(() => ({
          a: Look.make({
            transform: {
              rest: Css.transform({ translateX: "4px" }, { rotate: "10deg" }, { scale: 0.5 }),
              [wide]: "none",
            },
          }),
        })),
      ).toEqual([]);
    }),
  );

  // Round keys1 (correct, branch.txt): medium beside xxx-large, 16px and 48px, was taken by the
  // types and the build; em, % and a fluid's largest bound were refused by the build alone.
  it.effect(
    "reads size keywords and a fluid size's bounds, and refuses a share of the size around",
    () =>
      Effect.gen(function* () {
        const around = "is a share of the size around (an em, a percentage, or inherit)";

        // Round keys2 Z3: 1rem or 2.4rem around 1em or 2.4em, each within 2.5 times, drew text at
        // 0.34 of its size at 200% zoom in Chromium and WebKit: an em or a percentage branched by
        // the window is refused, within 2.5 times or not, and so is inherit beside a size.
        for (const [rest, wider, said] of [
          ["medium", "xxx-large", "draw the text from 16px to 48px"],
          // Small is 13px at least (Chromium's table): 34px is more than 2.5 times that.
          ["small", "34px", "draw the text from 13px to 34px"],
          ["1em", "3em", around],
          ["1em", "2.4em", around],
          ["100%", "120%", around],
          ["1rem", "1.2em", around],
        ] as const) {
          const [found] = yield* app(() => {
            const scale: Readonly<Record<string, TypeScale.Size>> = untyped(TypeScale.make)({
              rest,
              wider,
            });

            return {
              a: untyped(Look.make)({ fontSize: { rest: scale["rest"], [wide]: scale["wider"] } }),
            };
          });

          expect(found, rest).toContain(said);
        }

        const [fluid] = yield* app(() => ({
          a: untyped(Look.make)({
            fontSize: {
              rest: size("1.5rem"),
              [wide]: scaled(Css.fluid("2rem", Css.plus("1rem", "3vw"), "4.5rem")),
            },
          }),
        }));

        expect(fluid).toContain("draw the text from 24px to 72px");

        const [inherited] = yield* app(() => ({
          a: untyped(Look.make)({ fontSize: { rest: "inherit", [wide]: size("5.76rem") } }),
        }));

        expect(inherited).toContain(around);

        expect(
          yield* app(() => {
            const scale = TypeScale.make({ rest: "medium", wider: "x-large" });

            return { a: Look.make({ fontSize: { rest: scale.rest, [wide]: scale.wider } }) };
          }),
        ).toEqual([]);
      }),
  );

  // P5: keyframes held at a scale of 0.2 under 60rem, and none above, drew text at 0.4 times its
  // size at 200% zoom in three engines.
  it.effect("reads the frames animations branched by the window hold the text in", () =>
    Effect.gen(function* () {
      const small = () => Motion.keyframes({ to: { scale: 0.2 } }, { reduced: "none" });

      const branched =
        (
          fill: string,
          more: { readonly playState?: "paused"; readonly iterations?: 0 } = {},
          made = small,
        ) =>
        () => ({
          a: Look.merge(
            Look.make({ fontSize: size("1rem") }),
            untyped(Motion.animations)({
              rest: [untyped(Motion.animate)(made(), { duration: "10ms", fill, ...more })],
              [wide]: [Motion.animate("none", { duration: "0s" })],
            }),
          ),
        });

      const [held] = yield* app(branched("forwards"));

      expect(held).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, .*"fontSize" and the keyframes of animations branched by a width, .* draw the text from 3\.2px to 16px/,
      );

      // Round keys2 Z1, Z2: keyframes from a scale of 0.2, paused or played 0 times and filling
      // forwards, drew text at 0.4 times its size at 200% zoom in three engines.
      const grow = () =>
        Motion.keyframes({ from: { scale: 0.2 }, to: { scale: 1 } }, { reduced: "none" });

      for (const [fill, more] of [
        ["none", { playState: "paused" }],
        ["forwards", { iterations: 0 }],
      ] as const) {
        const [found] = yield* app(branched(fill, more, grow));

        expect(found, JSON.stringify(more)).toMatch(/draw the text from 3\.2px to 16px/);
      }

      // One that fills none passes its frames in a moment; one by no such condition scales every
      // branch alike.
      expect(yield* app(branched("none"))).toEqual([]);
      expect(yield* app(branched("none", {}, grow))).toEqual([]);

      expect(
        yield* app(() => ({
          a: Look.merge(
            Look.make({ fontSize: { rest: size("1rem"), [wide]: size("1.25rem") } }),
            animated({
              animationName: small(),
              animationDuration: "10ms",
              animationFillMode: "forwards",
            }),
          ),
        })),
      ).toEqual([]);
    }),
  );
});

// Round keys2 Z4: text turned 84deg about y in a window under 60rem, and not above, was drawn at a
// tenth of its width at 200% and 500% zoom in Chromium, Firefox and WebKit.
describe("a turn branched by the window (SC118), round keys2", () => {
  const wide = Cond.minWidth("60rem");

  it.effect("refuses a turn out of the plane, and takes one in it", () =>
    Effect.gen(function* () {
      const [turned] = yield* app(() => ({
        a: untyped(Look.make)({
          fontSize: size("1rem"),
          rotate: { rest: Css.turned("y", "84deg"), [wide]: "none" },
        }),
      }));

      expect(turned).toMatch(
        /^SC118 Unzoomable: a\.css\.ts a, .*"fontSize" and "rotate" branched by a width, .* by a factor the build does not read/,
      );

      expect(
        yield* app(() => ({
          a: Look.make({ fontSize: size("1rem"), rotate: { rest: "45deg", [wide]: "none" } }),
          b: untyped(Look.make)({
            fontSize: size("1rem"),
            rotate: { rest: Css.turned("z", "45deg"), [wide]: "none" },
          }),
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

it.effect(
  "uses the actual size of fixed mixed-unit clamps and the magnitude of a mirrored scale",
  () =>
    Effect.gen(function* () {
      const read = (end: Css.Value<"length", "~zoom:scaled">) =>
        app(() => {
          const sizes = TypeScale.make({ small: "1rem", large: end });

          return {
            a: Look.make({
              fontSize: { rest: sizes.small, [Cond.minWidth("40rem")]: sizes.large },
            }),
          };
        });

      expect(yield* read(Css.clamp("1rem", "24px", "32px"))).toEqual([]);
      expect((yield* read(Css.clamp("16px", "10rem", "20rem"))).join(" ")).toContain("SC118");
      expect(
        yield* app(() => {
          const sizes = TypeScale.make({ small: "1rem", large: "1.25rem" });

          return {
            a: Look.make({
              fontSize: { rest: sizes.small, [Cond.minWidth("40rem")]: sizes.large },
              scale: Css.factors(-1, 1),
            }),
          };
        }),
      ).toEqual([]);
    }),
);
