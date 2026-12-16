// The declarations a look writes for properties with grammars of several values, and what the
// constructors that write them refuse.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";
import { cases } from "./values.ts";

// The declarations of a look, by property.
const declarations = (look: Look.Any): ReadonlyMap<string, string> =>
  new Map(
    [...Sheet.css(look).matchAll(/\{([^{}]*)\}/g)].flatMap(([, body = ""]) =>
      body.split(";").map((declaration): [string, string] => {
        const colon = declaration.indexOf(":");

        return [declaration.slice(0, colon), declaration.slice(colon + 1)];
      }),
    ),
  );

// The rules of a look, less each class's hashed name and the layer every rule is in: a query,
// a selector and the declarations.
const rules = (look: Look.Any): ReadonlyArray<string> =>
  [
    ...Sheet.css(look)
      .replaceAll(/\.[a-zA-Z]+\d\w{5}/g, "")
      .replace(/^@layer sc\{/, "")
      .matchAll(/(?:(@media [^{]+)\{)?([^{}@]*)\{([^{}]+)\}/g),
  ]
    .map(([, at = "", selector = "", body = ""]) => `${at}|${selector}|${body}`)
    .sort();

describe("a property with a grammar of several values", () => {
  it.each(cases.map((one) => [one.property, one] as const))(
    "%s is written as its constructors say",
    (property, { look, declared }) => {
      expect(declarations(look).get(property)).toBe(declared);
    },
  );

  it("has twenty properties or more, each once", () => {
    const properties = cases.map((one) => one.property);

    expect(properties.length).toBeGreaterThanOrEqual(20);
    expect(new Set(properties).size).toBe(properties.length);
  });
});

describe("a counter that counts down", () => {
  // Chromium and WebKit do not read `reversed()` yet, so no browser test holds it.
  it("is written as reversed(name), alone and beside its start", () => {
    const down = Css.reversed(Css.ident("down"));

    expect(declarations(Look.make({ counterReset: down })).get("counter-reset")).toBe(
      "reversed(down)",
    );
    expect(
      declarations(Look.make({ counterReset: Css.list(Css.seq(down, 10)) })).get("counter-reset"),
    ).toBe("reversed(down) 10");
  });
});

describe("Css.list and Css.seq refuse", () => {
  const make = untyped(Look.make);

  it("a list where the key takes one value", () => {
    expect(thrown(() => make({ columnCount: Css.list(2, 3) }))).toBe(
      'InvalidValue columnCount: a list is not taken. It takes a number, "auto".',
    );
  });

  it("a list with a value the key does not take", () => {
    const fade = Motion.keyframes({ from: { opacity: 0 } });

    expect(
      thrown(() =>
        Motion.animations(
          untyped(Motion.animate)(fade, {
            duration: "1s",
            direction: untyped(Css.list)("normal", "sideways"),
          }),
        ),
      ),
    ).toBe(
      'InvalidValue Motion.animate: direction: "sideways" is not taken. It takes "normal", "reverse", "alternate", "alternate-reverse".',
    );
  });

  it("a sequence the key does not have", () => {
    expect(thrown(() => make({ containIntrinsicBlockSize: Css.seq("300px", "auto") }))).toBe(
      'InvalidValue containIntrinsicBlockSize: a sequence of "300px", "auto" is not taken. It takes one of these sequences: [auto] [<length> | none].',
    );
  });

  it("a list of more values than the key takes", () => {
    expect(thrown(() => make({ scale: Css.seq(1, 2, 3, 4) }))).toBe(
      'InvalidValue scale: a seq is not taken. It takes a number, a factors, a percentage, "none".',
    );
  });

  it("no value, and what is no value", () => {
    expect(thrown(() => untyped(Css.list)())).toBe(
      "InvalidValue Css.list: no value is not taken. It takes one value or more.",
    );
    expect(thrown(() => untyped(Css.seq)("auto", { length: 1 }))).toBe(
      "InvalidValue Css.seq: an object with the keys length is not taken. It takes values: text, numbers and what the constructors of Css make.",
    );
  });
});

describe("the constructors of composed values refuse", () => {
  it.each([
    ["a name that is a keyword", () => untyped(Css.ident)("inherit")],
    ["a dashed name written with its dashes", () => untyped(Css.dashed)("--tip")],
    ["an address that is empty", () => untyped(Css.url)("")],
    ["a ratio below 0", () => untyped(Css.ratio)(-16, 9)],
    ["a saturation above 100", () => untyped(Css.hsl)(210, 180, 50)],
    ["a color space that is none", () => untyped(Css.inSpace)("cmyk", [0, 0, 0])],
    ["a channel the space lacks", () => untyped(Css.from)("#000000", "oklch", { r: () => 1 })],
    ["a clamp of two kinds", () => untyped(Css.clamp)("1rem", "1s", "3rem")],
    ["a side of an anchor that is none", () => untyped(Css.anchor)("middle")],
    ["a side with its offset beside a length", () => Css.position(["right", "8px"], "4px")],
    ["an easing of one point", () => untyped(Css.linear)(0)],
    ["no step", () => untyped(Css.steps)(0)],
    ["one step with jump-none", () => untyped(Css.steps)(1, "jump-none")],
    [
      "a transform of two functions in one step",
      () => untyped(Css.transform)({ scale: 1, rotate: "1deg" }),
    ],
    ["a matrix of four numbers", () => untyped(Css.transform)({ matrix: [1, 0, 0, 1] })],
    ["an axis that is none", () => untyped(Css.turned)("w", "45deg")],
    ["a track where a line's names go", () => Css.subgrid(Css.tracks(["1fr"]))],
    ["areas of rows of two lengths", () => untyped(Css.areas)(["a", "b"], ["c"])],
    ["a polygon of two corners", () => untyped(Css.polygon)(["0px", "0px"], ["1px", "1px"])],
    ["a path that starts with no move", () => untyped(Css.path)("L10 10")],
    ["a tag of three letters", () => untyped(Css.feature)("lig", 1)],
    ["a slant past a right angle", () => untyped(Css.oblique)("120deg")],
    ["a pair of quotes of one mark", () => untyped(Css.quotes)(["«"])],
    [
      "a cursor with no keyword to fall back on",
      () => untyped(Css.cursor)(Css.url("/a.png"), "hand"),
    ],
    ["an attribute's name in capitals", () => untyped(Css.attr)("dataLabel")],
    ["a range that is none", () => untyped(Css.range)("middle")],
  ] as const)("%s", (_, make) => {
    expect(thrown(make)).toMatch(/^InvalidValue Css\.\w+: .+ is not taken\. /);
  });
});

describe("the conditions of an element and of the page", () => {
  it("are the selectors and the queries CSS has for them", () => {
    const look = Look.make({
      color: {
        rest: "#000000",
        [Cond.nth(2, 1)]: "#111111",
        [Cond.and(Cond.userInvalid, Cond.not(Cond.nth(2, 1)))]: "#222222",
      },
      opacity: { rest: 1, [Cond.portrait]: 0.5, [Cond.not(Cond.portrait)]: 0.75 },
      rowGap: { rest: "1px", [Cond.minHeight("40rem")]: "2px" },
      "::first-letter": { color: "#333333" },
      "::marker": { color: "#444444" },
    });

    expect(rules(look)).toEqual([
      "@media (height>=40rem)||row-gap:2px",
      "@media (orientation:portrait)||opacity:.5",
      "@media not (orientation:portrait)||opacity:.75",
      "|::first-letter|color:#333",
      "|::marker|color:#444",
      "|:where(:not(:nth-child(2n+1)):user-invalid)|color:#222",
      "|:where(:nth-child(2n+1))|color:#111",
      "||color:#000",
      "||opacity:1",
      "||row-gap:1px",
    ]);
  });

  it("refuse a step that is no whole number", () => {
    expect(thrown(() => untyped(Cond.nth)(1.5, 0))).toBe(
      "InvalidValue Cond.nth-child: 1.5 is not taken. A step and an offset are whole numbers.",
    );
  });
});

// Round c2: the types took two terms and the run a third, which the sum dropped.
describe("a sum of two terms", () => {
  it("refuses a third term, which the types refuse too", () => {
    expect(thrown(() => untyped(Css.plus)("1rem", "4vw", "1px"))).toBe(
      "InvalidValue Css.plus: 3 terms is not taken. It takes two terms: Css.plus(a, Css.plus(b, c)) adds three.",
    );
    expect(
      Sheet.css(Look.make({ paddingInline: Css.plus("1rem", Css.plus("4vw", "1px")) })),
    ).toContain("calc(1rem + (4vw + 1px))");
  });
});

// Round a11y examples: a hue was turned into [0, 360) where it was a number, and an angle was
// written as given. Engines read a hue outside the range alike; the check reads one inside it.
describe("a hue", () => {
  it.each([
    ["a number below 0", Css.hsl(-120, 50, 50), "hsl(240 50% 50%)"],
    ["a number past 360", Css.hsl(480, 50, 50), "hsl(120 50% 50%)"],
    // 480.7 % 360 is 120.69999999999999: rounded to six decimals, as an angle is.
    ["a fraction past 360", Css.hsl(480.7, 50, 50), "hsl(120.7 50% 50%)"],
    ["degrees below 0", Css.hsl("-120deg", 50, 50), "hsl(240 50% 50%)"],
    ["turns", Css.oklch(0.5, 0.1, "1.25turn"), "oklch(.5 .1 90)"],
    ["gradians", Css.lch(50, 30, "-100grad"), "lch(50 30 270)"],
    ["radians", Css.hwb("3.141592653589793rad", 10, 10), "hwb(180 10% 10%)"],
    // 2.5 * 180 / π is 143.2394487827058: six decimals, so no digit of the float's error.
    ["radians of a long fraction", Css.hsl("2.5rad", 50, 50), "hsl(143.239449 50% 50%)"],
  ])(
    "written as %s is turned into degrees in [0, 360)",
    (_, color: Css.Value<"color", never>, written) => {
      expect(declarations(Look.make({ color })).get("color")).toBe(written);
    },
  );

  // Round clash1: an angle was turned before its spelling was read, so ".5turn" was taken where
  // `rotate` refuses it. The types refuse each too (test/messages/errs.ts).
  it.each([".5turn", "1.0deg", "01deg", "1.deg", "+1deg", "0.50turn"])(
    "written as %s, no number as JavaScript prints it, is refused",
    (hue) => {
      expect(thrown(() => untyped(Css.hsl)(hue, 50, 50))).toContain(
        `InvalidValue Css.hsl: "${hue}" is not taken. ${hue} is not a number as JavaScript prints it`,
      );
    },
  );

  // A hue a dynamic property gives is a fact the color reads: a recipe lists it under `dynamic`.
  const turn = Token.dynamic("valuesTestTurn", { unit: "deg", initial: 0 });
  const part = Part.make("part", Part.noFacts);

  it.each([
    ["alone", Look.make({ color: Css.hsl(turn, 50, 50) })],
    ["beside an alpha", Look.make({ color: Css.hsl(turn, 50, 50, 0.9) })],
  ])("given by a dynamic property is read by the color, %s", (_, look) => {
    expect(thrown(() => untyped(Recipe.make)(part, { base: look }))).toContain(
      "a look that reads the dynamic valuesTestTurn is not taken",
    );
    expect(thrown(() => untyped(Recipe.make)(part, { base: look, dynamic: [turn] }))).toBe(
      "nothing",
    );
  });

  // A calculation stood bare among the channels, `hsl(90deg*5 50% 50%)`, which no engine reads.
  it("given by a calculation is written as calc(), as an alpha is", () => {
    const turn = Css.hsl(Css.times("90deg", 5), 50, 50);
    const faded = Css.rgb(0, 0, 0, Css.times(0.25, 2));

    expect(declarations(Look.make({ color: turn })).get("color")).toBe(
      "hsl(calc(90deg*5) 50% 50%)",
    );
    expect(declarations(Look.make({ color: faded })).get("color")).toBe("rgb(0 0 0/calc(.25*2))");
  });
});
