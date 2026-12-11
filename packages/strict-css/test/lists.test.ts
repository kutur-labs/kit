// The lists a browser reads side by side: the animations of an element, its transitions, the
// layers of its background and of its mask. Each is `Css.list` (and `Css.props` for the
// properties of a transition), and a look holds the lists of one set to one count.
// test/messages/errs.ts holds the same programs to their sentences in the types.
import { beforeEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Focus from "../src/Focus.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import { fresh } from "./fresh.ts";
import { said } from "./thrown.ts";
import { maskOf, untyped } from "./untyped.ts";

// The declarations a look draws, in the order of their properties, with the names of its
// keyframes as `@name`.
const declared = (look: Look.Any): ReadonlyArray<string> => {
  const css = Sheet.css(look);
  const frames = [...css.matchAll(/@keyframes (\w+)/g)].map(([, name]) => name ?? "");

  return [...css.matchAll(/\{([a-z-]+:[^{}]+)\}/g)]
    .flatMap(([, declaration = ""]) =>
      // What the keyframes themselves declare is none of the look's.
      /^(?:opacity|color):/.test(declaration)
        ? []
        : [frames.reduce((text, name, index) => text.replaceAll(name, `@${index}`), declaration)],
    )
    .sort();
};

beforeEach(fresh);

describe("the lists of one element's animations", () => {
  const fade = () => Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

  // Keyframes of a color move nothing, so they need no answer under reduced motion.
  const tint = () => Motion.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

  // Owner's decision 1: a look's animations are one list, each keyframes with how it runs, so no
  // look names keyframes another times: Motion.animations writes every key of each, side by side.
  it("draws two keyframes, each with its own duration and delay", () => {
    const look = Motion.animations(
      Motion.animate(fade(), { duration: "200ms", easing: "ease-out" }),
      Motion.animate(tint(), { duration: "400ms", delay: "100ms", easing: "ease-out" }),
    );

    expect(declared(look)).toEqual([
      "animation-delay:0s,100ms",
      "animation-direction:normal",
      "animation-duration:200ms,400ms",
      "animation-fill-mode:none",
      "animation-iteration-count:1",
      "animation-name:@1,@0",
      "animation-timing-function:ease-out",
    ]);
    // Both keyframes are written, and the look sets what each animates.
    expect(Sheet.css(look).match(/@keyframes/g)).toHaveLength(2);
  });

  it("refuses two looks of animations merged, and takes one replacing another", () => {
    const two = Motion.animations(
      Motion.animate(fade(), { duration: "1s" }),
      Motion.animate(tint(), { duration: "1s" }),
    );

    const one = Motion.animations(Motion.animate(fade(), { duration: "2s" }));

    expect(said(() => untyped(Look.merge)(two, one))).toMatch(/^Look\.merge: /);
    expect(declared(Look.replace(two, one))).toContain("animation-duration:2s");
  });

  it("takes a value by condition of one animation, and refuses one in a list of several", () => {
    const look = Motion.animations(
      Motion.animate(fade(), { duration: { rest: "100ms", "@reduced-motion": "0s" } }),
    );

    expect(declared(look)).toContain("animation-duration:100ms");
    expect(
      said(() =>
        untyped(Motion.animations)(
          Motion.animate(fade(), { duration: "1s" }),
          Motion.animate(tint(), { duration: { rest: "0s", "@reduced-motion": "0s" } }),
        ),
      ),
    ).toMatch(
      /^Motion\.animations: an object with the keys rest, @reduced-motion is not taken\. A value by condition is one animation's/,
    );
  });

  // Round keys1: the types took an empty list under a condition, and the run refused it.
  it("runs none for an empty list under a condition, as Motion.animations.none does", () => {
    const css = Sheet.css(
      Motion.animations({
        rest: [Motion.animate(fade(), { duration: "200ms" })],
        [Cond.open]: [],
      }),
    );

    expect(css).toMatch(/:where\(:open\)\{animation-name:none\}/);
    expect(css).toContain("animation-duration:200ms");
    expect(() =>
      Motion.animations({ rest: [], [Cond.open]: [Motion.animate(fade(), { duration: "1s" })] }),
    ).not.toThrow();
  });

  // Round keys2: keyframes with an answer under reduced motion beside an empty list, or a list of
  // keyframes with none, under a condition were refused as an ambiguous branch of reduced motion
  // and of the condition, in 16 shapes; the types took each.
  it("nests the answer under reduced motion in each branch of lists by condition", () => {
    const pop = Motion.keyframes({ from: { opacity: 0, scale: 0.9 } }, { reduced: fade() });

    for (const other of [
      [],
      [Motion.animate("none", { duration: "0s" })],
      [Motion.animate(fade(), { duration: "1s" })],
    ]) {
      const css = Sheet.css(
        Motion.animations({
          rest: [Motion.animate(pop, { duration: "200ms" })],
          [Cond.open]: other,
        }),
      );

      expect(css).toContain("prefers-reduced-motion");
      expect(css).toMatch(/:where\(:open\)\{animation-name:(?:none|\S+)/);
    }

    const css = Sheet.css(
      Motion.animations({ rest: [Motion.animate(pop, { duration: "200ms" })], [Cond.open]: [] }),
    );

    // Under :open no animation runs, in either preference.
    expect(css.match(/:open\)\{animation-name:none/g)?.length).toBe(2);

    // As test/types/focus.ts writes it on an element that takes focus.
    expect(() =>
      Focus.shown(
        Motion.animations({
          rest: [Motion.animate(pop, { duration: "200ms" })],
          [Cond.open]: [Motion.animate("none", { duration: "0s" })],
        }),
      ),
    ).not.toThrow();
  });

  // Round keys2: one animation at rest and two under `:open` was refused, the lists of each
  // branch read side by side with the other's.
  it("reads each branch's lists side by side within the branch", () => {
    const tint = () => Motion.keyframes({ to: { color: "#171717" } });

    const css = Sheet.css(
      Motion.animations({
        rest: [Motion.animate(fade(), { duration: "200ms" })],
        [Cond.open]: [
          Motion.animate(fade(), { duration: "200ms" }),
          Motion.animate(tint(), { duration: "1s" }),
        ],
      }),
    );

    expect(css).toMatch(/:open\)\{[^}]*animation-duration:200ms,1s/);
    expect(
      said(() =>
        // The types refuse lists of two lengths too.
        untyped(Surface.mask)({
          because: "a probe of a mask's lists",
          image: { rest: Css.list(Css.url("/a.png"), Css.url("/b.png")), [Cond.open]: "none" },
          size: { rest: "cover", [Cond.open]: Css.list("cover", "contain") },
        }),
      ),
    ).toMatch(
      /^Surface\.mask: lists of maskImage \(1\), maskSize \(2\) under :open is not taken\./,
    );
  });

  it("refuses keyframes in an option of another key, and a list where a key takes one value", () => {
    const animate = untyped(Motion.animate);

    expect(
      said(() => Motion.animations(animate(fade(), { duration: Css.list(fade(), "1s") }))),
    ).toBe(
      "Motion.animate: duration: keyframes is not taken. Keyframes are a value of animationName.",
    );
    expect(
      said(() =>
        Motion.animations(animate(fade(), { duration: "1s", rangeStart: Css.list("10%", "20%") })),
      ),
    ).toMatch(/^Motion\.animate: rangeStart: a list is not taken\./);
  });
});

describe("a value for each layer", () => {
  it("draws two background layers, each with its size, and one repeat for both", () => {
    const look = Surface.decor({
      image: Css.list(Css.url("/a.png"), Css.linearGradient("180deg", "#000000", "#ffffff")),
      size: Css.list("cover", Css.xy("10px", "20px")),
      repeat: "no-repeat",
    });

    expect(declared(look)).toEqual([
      'background-image:url("/a.png"),linear-gradient(180deg,#000,#fff)',
      "background-repeat:no-repeat",
      "background-size:cover,10px 20px",
    ]);
  });

  it("refuses a size for a layer the background does not have, and a size below 0 in the list", () => {
    expect(
      said(() =>
        untyped(Surface.mask)({
          because: "a probe of a mask's lists",
          image: Css.url("/m.svg"),
          size: Css.list("cover", "contain"),
        }),
      ),
    ).toMatch(/^Surface\.mask: lists of maskImage \(1\), maskSize \(2\) is not taken\./);
    expect(said(() => maskOf("maskSize", Css.list("10px", "-5px")))).toBe(
      'maskSize: "-5px" is not taken. It takes 0 or more.',
    );
  });
});

describe("other lists", () => {
  it("draws a filter's reference beside its functions, with a space between", () => {
    expect(
      declared(Surface.decor({ filter: Css.list(Css.url("#grain"), Css.filter({ blur: "2px" })) })),
    ).toEqual(['filter:url("#grain") blur(2px)']);
  });

  it("draws several fallbacks of a position", () => {
    expect(
      declared(
        Look.make({ positionTryFallbacks: Css.list("flip-block", "flip-inline", "flip-start") }),
      ),
    ).toEqual(["position-try-fallbacks:flip-block,flip-inline,flip-start"]);
  });

  it("draws a cursor from several images, each with its point or none", () => {
    expect(
      declared(
        Look.make({
          cursor: Css.cursor([Css.url("/hand.svg"), [Css.url("/hand.png"), 4, 8]], "pointer"),
        }),
      ),
    ).toEqual(['cursor:url("/hand.svg"),url("/hand.png") 4 8,pointer']);
  });

  it("refuses a cursor with no image, a point of one number and a keyword that is none", () => {
    const cursor = untyped(Css.cursor);

    expect(said(() => cursor([], "pointer"))).toMatch(/^Css\.cursor: .*one image or more/);
    expect(said(() => cursor([[Css.url("/a.png"), 4]], "pointer"))).toMatch(
      /An image has no point, or one/,
    );
    expect(said(() => cursor([Css.url("/a.png")], "hand"))).toMatch(/^Css\.cursor: "hand"/);
  });
});
