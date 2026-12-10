// The lists a browser reads side by side: the animations of an element, its transitions, the
// layers of its background and of its mask. Each is `Css.list` (and `Css.props` for the
// properties of a transition), and a look holds the lists of one set to one count.
// test/messages/errs.ts holds the same programs to their sentences in the types.
import { beforeEach, describe, expect, it } from "vitest";

import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
import { fresh } from "./fresh.ts";
import { said } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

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
  const fade = () => Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

  // Keyframes of a color move nothing, so they need no answer under reduced motion.
  const tint = () => Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

  it("draws two keyframes, each with its own duration and delay, and one easing for both", () => {
    const look = Look.make({
      animationName: Css.list(fade(), tint()),
      animationDuration: Css.list("200ms", "400ms"),
      animationDelay: Css.list("0s", "-100ms"),
      animationTimingFunction: "ease-out",
    });

    expect(declared(look)).toEqual([
      "animation-delay:0s,-100ms",
      "animation-duration:200ms,400ms",
      "animation-name:@1,@0",
      "animation-timing-function:ease-out",
    ]);
    // Both keyframes are written, and the look sets what each animates.
    expect(Sheet.css(look).match(/@keyframes/g)).toHaveLength(2);
  });

  it("refuses two keyframes with three durations, and one keyframes with two", () => {
    expect(
      said(() =>
        make({
          animationName: Css.list(fade(), tint()),
          animationDuration: Css.list("1s", "2s", "3s"),
        }),
      ),
    ).toBe(
      "Look.make: lists of animationDuration 3, animationName 2 is not taken. A browser reads these lists side by side: each has as many values as animationName, or is one value for every one of them.",
    );
    expect(
      said(() => make({ animationName: fade(), animationDuration: Css.list("1s", "2s") })),
    ).toMatch(/^Look\.make: lists of animationDuration 2, animationName 1 is not taken\./);
  });

  it("refuses lists of two looks that are not of one count, merged and replaced", () => {
    const two = Look.make({ animationName: Css.list(fade(), tint()) });
    const three = Look.make({ animationIterationCount: Css.list(1, 2, "infinite") });
    const merge = untyped(Look.merge);
    const replace = untyped(Look.replace);

    expect(said(() => merge(two, three))).toMatch(
      /^Look\.merge: lists of animationIterationCount 3, animationName 2 is not taken\./,
    );
    expect(
      said(() =>
        replace(
          Look.make({ animationName: Css.list(fade(), tint()), animationDelay: "1s" }),
          Look.make({ animationDelay: Css.list("1s", "2s", "3s") }),
        ),
      ),
    ).toMatch(/^Look\.replace: lists of animationDelay 3, animationName 2 is not taken\./);
  });

  it("holds each branch of a field: a list in one state and one value in another", () => {
    const look = Look.make({
      transitionProperty: Css.props("color", "scale"),
      transitionDuration: { rest: Css.list("0s", "100ms"), "@reduced-motion": "0s" },
    });

    expect(declared(look)).toContain("transition-property:color,scale");
    expect(
      said(() =>
        make({
          transitionProperty: Css.props("color", "scale"),
          transitionDuration: { rest: "0s", "@reduced-motion": Css.list("0s", "0s", "0s") },
        }),
      ),
    ).toMatch(/^Look\.make: lists of transitionDuration 3, transitionProperty 2 is not taken\./);
  });

  it("refuses keyframes in a list of another key, and a list where a key takes one value", () => {
    expect(said(() => make({ animationDuration: Css.list(fade(), "1s") }))).toBe(
      "animationDuration: keyframes is not taken. Keyframes are a value of animationName.",
    );
    expect(said(() => make({ animationRangeStart: Css.list("10%", "20%") }))).toMatch(
      /^animationRangeStart: a list is not taken\./,
    );
  });
});

describe("a value for each layer", () => {
  it("draws two background layers, each with its size, and one repeat for both", () => {
    const look = Look.make({
      backgroundImage: Css.list(
        Css.url("/a.png"),
        Css.linearGradient("180deg", "#000000", "#ffffff"),
      ),
      backgroundSize: Css.list("cover", Css.xy("10px", "20px")),
      backgroundRepeat: "no-repeat",
    });

    expect(declared(look)).toEqual([
      'background-image:url("/a.png"),linear-gradient(180deg,#000,#fff)',
      "background-repeat:no-repeat",
      "background-size:cover,10px 20px",
    ]);
  });

  it("refuses a size for a layer the background does not have, and a size below 0 in the list", () => {
    expect(
      said(() => make({ maskImage: Css.url("/m.svg"), maskSize: Css.list("cover", "contain") })),
    ).toMatch(/^Look\.make: lists of maskImage 1, maskSize 2 is not taken\./);
    expect(said(() => make({ backgroundSize: Css.list("10px", "-5px") }))).toBe(
      'backgroundSize: "-5px" is not taken. It takes 0 or more.',
    );
  });
});

describe("other lists", () => {
  it("draws a filter's reference beside its functions, with a space between", () => {
    expect(
      declared(Look.make({ filter: Css.list(Css.url("#grain"), Css.filter({ blur: "2px" })) })),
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
