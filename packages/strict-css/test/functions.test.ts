// The functions of CSS Values 5 and its neighbours that constructors of `Css` write: the
// declarations they are written as, what the run refuses of them where the types do too, and the
// build's baseline holding each to the engines that read it.
import { afterEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import { holdTo } from "../src/internal/baseline.ts";
import { functionEngines, type Some } from "../src/internal/functions.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { fresh } from "./fresh.ts";
import { functionCases, probe } from "./functions.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

// The declarations of a rule's body: a `;` inside a function ends none.
const split = (body: string): ReadonlyArray<string> => {
  const parts = [""];
  let depth = 0;

  for (const char of body) {
    if (char === "(") depth += 1;

    if (char === ")") depth -= 1;

    if (char === ";" && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }

  return parts;
};

// The declarations of a look, by property.
const declarations = (look: Look.Any): ReadonlyMap<string, string> =>
  new Map(
    [...Sheet.css(look).matchAll(/\{([^{}]*)\}/g)].flatMap(([, body = ""]) =>
      split(body).map((declaration): [string, string] => {
        const colon = declaration.indexOf(":");

        return [declaration.slice(0, colon), declaration.slice(colon + 1)];
      }),
    ),
  );

// The declaration written by hand, as a pattern: `--@` is any token's name.
const handWritten = (declared: string): RegExp =>
  new RegExp(
    `^${declared
      .split("--@")
      .map((part) => part.replaceAll(/[$()*+.?[\\\]^{|}/]/g, String.raw`\$&`))
      .join("--[a-z][\\w-]*")}$`,
  );

describe("a function a constructor writes", () => {
  it.each(functionCases.map((one) => [one.name, one] as const))(
    "%s is written as by hand",
    (_, { look, property, declared }) => {
      expect(declarations(look).get(property)).toMatch(handWritten(declared));
    },
  );

  it("writes the font palette a mix names, and the token a query and inherit() read", () => {
    const css = functionCases
      .filter((one) => one.declared.includes("--@"))
      .map((one) => Sheet.css(one.look))
      .join("");

    expect(css).toMatch(/@font-palette-values --[a-z][\w-]*\{/);
    expect(css).toMatch(/:where\(:root\)\{[^}]*--[a-z][\w-]*:loud[;}]/);
    expect(css).toMatch(/:where\(:root\)\{[^}]*--[a-z][\w-]*:7px[;}]/);
  });
});

// A token in each place of a shape: the name is the stylesheet's writer's, so it is no text of
// the value and a shape made of the text alone would lose it.
const outlined = Token.vars("outlineProbe", { at: "7px", turn: "10deg" });

describe("a shape that reads tokens", () => {
  it("writes the token in every place a length or an angle goes", () => {
    const outline = Css.shape(
      [outlined.at, "0px"],
      [
        { move: { by: [outlined.at, outlined.at] } },
        { line: { to: ["1px", outlined.at] } },
        { hline: { to: outlined.at } },
        { vline: { by: Css.times(outlined.at, 2) } },
        {
          curve: {
            to: [outlined.at, "2px"],
            with: [
              [outlined.at, "3px"],
              ["4px", outlined.at],
            ],
          },
        },
        { curve: { by: ["5px", "5px"], with: [outlined.at, outlined.at] } },
        { smooth: { to: ["6px", "6px"], with: [outlined.at, "6px"] } },
        { arc: { to: [outlined.at, 0], of: [outlined.at, outlined.at], rotate: outlined.turn } },
        { arc: { by: [0, 0], of: outlined.at, sweep: "ccw", size: "small" } },
        "close",
      ],
    );

    expect(declarations(Look.make({ clipPath: outline })).get("clip-path")).toMatch(
      handWritten(
        "shape(from var(--@) 0px,move by var(--@) var(--@),line to 1px var(--@),hline to var(--@),vline by calc(var(--@)*2),curve to var(--@) 2px with var(--@) 3px / 4px var(--@),curve by 5px 5px with var(--@) var(--@),smooth to 6px 6px with var(--@) 6px,arc to var(--@) 0 of var(--@) var(--@) rotate var(--@),arc by 0 0 of var(--@) ccw small,close)",
      ),
    );
  });

  it("refuses a curve of three control points, which no engine reads", () => {
    expect(
      thrown(() =>
        untyped(Css.shape)(
          [0, 0],
          [
            {
              curve: {
                to: [0, 0],
                with: [
                  [0, 0],
                  [0, 0],
                  [0, 0],
                ],
              },
            },
          ],
        ),
      ),
    ).toBe(
      "InvalidValue Css.shape: [[0, 0], [0, 0], [0, 0]] is not taken. A curve has one control point, [x, y], or two, [[x, y], [x, y]].",
    );
  });
});

describe("what the run refuses, as the types do", () => {
  it("an alpha outside 0 to 1, and a color that is no color", () => {
    expect(thrown(() => untyped(Css.alpha)("#102030", 2))).toBe(
      "InvalidValue Css.alpha: 2 is not taken. It takes 0 or more, 1 or less.",
    );
    expect(thrown(() => untyped(Css.contrastColor)("10px"))).toBe(
      'InvalidValue Css.contrastColor: "10px" is not taken. It takes a color.',
    );
  });

  it("a test of if() that is a state of the element, a type of media or the start of a transition", () => {
    expect(thrown(() => untyped(Css.when)([[Cond.hover, "1px"]], "2px"))).toBe(
      'InvalidValue a condition: ":hover" is not taken. if() tests a condition of the page, what the browser reads, or the element\'s own token (Cond.ownToken): a state of the element is a branch of the look.',
    );
    expect(thrown(() => untyped(Css.when)([[Cond.print, "1px"]], "2px"))).toBe(
      'InvalidValue a condition: "@print" is not taken. if() asks of a feature of the page: a type of media is asked by @media.',
    );
    expect(thrown(() => untyped(Css.when)([[Cond.starting, "1px"]], "2px"))).toMatch(
      /^InvalidValue a condition: "@starting-style" is not taken\. if\(\) tests a condition/,
    );
  });

  it("if() with no branch, of a list, or with a value of another kind than the last", () => {
    expect(thrown(() => untyped(Css.when)([], "2px"))).toBe(
      "InvalidValue Css.when: [] is not taken. It takes a list of one branch or more: [condition, value].",
    );
    expect(thrown(() => untyped(Css.when)([[Cond.dark, "1px"]], Css.list("1px", "2px")))).toBe(
      "InvalidValue Css.when: a list is not taken. It takes one value: a list or a sequence is the key's to read.",
    );
    expect(thrown(() => untyped(Css.when)([[Cond.dark, "#000000"]], "2px"))).toBe(
      'InvalidValue Css.when: "#000000" is not taken. It takes a length.',
    );
  });

  it("a query of the element's own token in a branch of a look, which no rule can ask", () => {
    const loud = Cond.ownToken(probe.tone, Css.ident("loud"));

    expect(thrown(() => make({ color: { rest: "#000000", [loud]: "#ffffff" } }))).toBe(
      'InvalidValue a condition: "style(--functionsProbe.tone=loud)" is not taken. It is no condition of Cond: a condition is made by that module.',
    );
    expect(thrown(() => untyped(Cond.ownToken)(probe.width, "#102030"))).toBe(
      'InvalidValue Cond.ownToken: "#102030" is not taken. It takes a length.',
    );
  });

  it("a request of nothing, or of a field it has not, and a hash that is no hash", () => {
    expect(thrown(() => untyped(Css.urlWith)("/a.png", {}))).toBe(
      "InvalidValue Css.urlWith: a request of nothing is not taken. It takes crossOrigin, referrerPolicy or integrity: an address alone is Css.url.",
    );
    expect(thrown(() => untyped(Css.urlWith)("/a.png", { mode: "cors" }))).toBe(
      'InvalidValue Css.urlWith: "mode" is not taken. A request has crossOrigin, referrerPolicy and integrity.',
    );
    expect(thrown(() => untyped(Css.urlWith)("/a.png", { integrity: "md5-AbC" }))).toBe(
      'InvalidValue Css.urlWith: "md5-AbC" is not taken. The integrity is sha256-, sha384- or sha512- and the hash in base64.',
    );
  });

  it("an image fetched by a request where a key takes an address alone", () => {
    expect(
      thrown(() => make({ filter: Css.urlWith("/a.svg", { crossOrigin: "anonymous" }) })),
    ).toBe('InvalidValue filter: an image is not taken. It takes a filter, a url, "none".');
  });

  it("a type of a file that is none", () => {
    expect(thrown(() => untyped(Css.imageSet)([Css.url("/a.png"), "1x", "png"]))).toBe(
      'InvalidValue Css.imageSet: "png" is not taken. The type of a file is a type and a subtype, in lower case: image/avif.',
    );
  });

  it("a size of a basis calc-size() has not, and one of auto where the key takes no auto", () => {
    expect(
      thrown(() => untyped(Css.calcSize)("none", (size: Css.Value<"length", never>) => size)),
    ).toBe(
      'InvalidValue Css.calcSize: "none" is not taken. It takes a length, a size, an autoSize, "auto", "min-content", "max-content", "fit-content", "stretch", "any".',
    );
    expect(
      thrown(() => untyped(Css.calcSize)("any", (size: Css.Value<"length", never>) => size)),
    ).toBe(
      "InvalidValue Css.calcSize: a size of any is not taken. calc-size(any, …) has no size to compute with: compute from a length alone.",
    );
    expect(thrown(() => make({ maxInlineSize: Css.calcSize("auto", (size) => size) }))).toMatch(
      /^InvalidValue maxInlineSize: an autoSize is not taken\./,
    );
    expect(
      thrown(() => make({ paddingInlineStart: Css.calcSize("max-content", (size) => size) })),
    ).toMatch(/^InvalidValue paddingInlineStart: a size is not taken\./);
  });

  it("a command of a shape that ends twice, that is none, and a shape of no command", () => {
    expect(
      thrown(() => untyped(Css.shape)([0, 0], [{ line: { to: [0, 0], by: [0, 0] } }])),
    ).toMatch(
      /^InvalidValue Css\.shape: .* A command ends at a point, \{ to \}, or by an offset, \{ by \}: one of the two\.$/,
    );
    expect(thrown(() => untyped(Css.shape)([0, 0], [{ jump: {} }]))).toMatch(
      /^InvalidValue Css\.shape: .* A command is "close", or one of move, line, hline, vline, curve, smooth, arc\.$/,
    );
    expect(thrown(() => untyped(Css.shape)([0, 0], []))).toBe(
      "InvalidValue Css.shape: [] is not taken. It takes a list of one command or more after the point it starts at.",
    );
  });

  it("one value to pick from, a token that is none, and a share past 100", () => {
    expect(thrown(() => untyped(Css.randomItem)("7px"))).toBe(
      "InvalidValue Css.randomItem: one value is not taken. It takes two values or more to pick from.",
    );
    expect(thrown(() => untyped(Css.inherit)("7px"))).toBe(
      'InvalidValue Css.inherit: "7px" is not taken. It takes a token of Token.vars or Token.local.',
    );
    expect(thrown(() => untyped(Css.paletteMix)("light", 101, "dark"))).toBe(
      "InvalidValue Css.paletteMix: 101 is not taken. The share is a number from 0 to 100.",
    );
    expect(thrown(() => untyped(Css.attrAs)("data-a", "string"))).toBe(
      'InvalidValue Css.attrAs: "string" is not taken. It takes one of length, number, color, angle, time, percentage.',
    );
  });
});

// A call of each constructor that writes a function some engines read, by the function.
const heldCalls: ReadonlyArray<readonly [Some, () => void]> = [
  ["calc-mix()", () => Css.calcMix("1px", 50, "2px")],
  ["calc-size()", () => Css.calcSize("auto", (size) => size)],
  ["cross-fade()", () => Css.crossFade(Css.url("/a.png"), Css.url("/b.png"))],
  ["cross-origin()", () => Css.urlWith("/a.png", { crossOrigin: "anonymous" })],
  ["dynamic-range-limit-mix()", () => Css.dynamicRangeLimitMix("standard", 50, "no-limit")],
  ["filter()", () => Css.filterImage(Css.url("/a.png"), Css.filter({ blur: "1px" }))],
  ["if()", () => Css.when([[Cond.dark, "1px"]], "2px")],
  ["inherit()", () => Css.inherit(probe.width)],
  ["integrity()", () => Css.urlWith("/a.png", { integrity: "sha384-AbC" })],
  ["paint()", () => Css.paint("checker")],
  ["palette-mix()", () => Css.paletteMix("light", 50, "dark")],
  ["random()", () => Css.random(1, 2)],
  ["random-item()", () => Css.randomItem(1, 2)],
  ["referrer-policy()", () => Css.urlWith("/a.png", { referrerPolicy: "origin" })],
  ["superellipse()", () => Css.superellipse(2)],
];

describe("the build's baseline", () => {
  afterEach(() => {
    holdTo(0);
  });

  it("is asked of a call of every function some engines read", () => {
    expect(heldCalls.map(([fn]) => fn)).toEqual(Object.keys(functionEngines));
  });

  it.each(heldCalls)("holds %s to the engines that read it", (fn, call) => {
    const engines = functionEngines[fn];
    const count = engines.split(/, | and /).length;

    holdTo(count);

    expect(thrown(call)).toBe("nothing");

    holdTo(count + 1);

    expect(thrown(call)).toMatch(
      new RegExp(
        `^InvalidValue Css\\.\\w+: ${fn.replace("()", String.raw`\(\)`)} is not taken\\. ${engines} alone reads? it`,
      ),
    );
  });

  it("refuses a function fewer engines read, with the engines that do", () => {
    holdTo(2);

    expect(thrown(() => Css.randomItem("7px", "9px"))).toBe(
      "InvalidValue Css.randomItem: random-item() is not taken. WebKit alone reads it, and this build takes what 2 of the 3 engines read: the option engines.",
    );
    expect(thrown(() => Css.paint("checker"))).toMatch(/^InvalidValue Css\.paint: paint\(\) /);
    expect(
      thrown(() => Css.urlWith("/a.png", { crossOrigin: "anonymous", integrity: "sha384-AbC" })),
    ).toMatch(/^InvalidValue Css\.urlWith: integrity\(\) is not taken\. Chromium alone reads it/);
    expect(thrown(() => Css.when([[Cond.dark, "1px"]], "2px"))).toBe("nothing");
    expect(thrown(() => Css.urlWith("/a.png", { crossOrigin: "anonymous" }))).toBe("nothing");

    holdTo(3);

    expect(thrown(() => Css.when([[Cond.dark, "1px"]], "2px"))).toBe(
      "InvalidValue Css.when: if() is not taken. Chromium and WebKit alone read it, and this build takes what 3 of the 3 engines read: the option engines.",
    );
    expect(thrown(() => Css.alpha("#102030", 0.5))).toBe("nothing");
  });

  it("refuses a feature of the page in if() as a branch is refused", () => {
    holdTo(2);

    expect(
      thrown(() => Css.when([[Cond.viewportSegments("horizontal", 2), "1px"]], "2px")),
    ).toMatch(
      /^InvalidValue a condition: "@horizontal-viewport-segments=2" is not taken\. Chromium alone/,
    );
  });
});

describe("what the run refuses of the values a value chooses among, as the types do", () => {
  it("holds each value of if(), random-item() and a fallback to the key's range", () => {
    expect(thrown(() => make({ zIndex: Css.when([[Cond.dark, 1]], 0.4) }))).toBe(
      "InvalidValue zIndex: 0.4 is not taken. It takes a whole number.",
    );
    expect(thrown(() => make({ paddingInlineStart: Css.randomItem("-2px", "1px") }))).toBe(
      'InvalidValue paddingInlineStart: "-2px" is not taken. It takes 0 or more.',
    );
    expect(thrown(() => make({ paddingInlineStart: Css.inherit(probe.width, "-1px") }))).toBe(
      'InvalidValue paddingInlineStart: "-1px" is not taken. It takes 0 or more.',
    );
    expect(thrown(() => make({ fontWeight: Css.attrAs("data-weight", "number", 2000) }))).toBe(
      "InvalidValue fontWeight: 2000 is not taken. It takes 1 or more, 1000 or less.",
    );
    expect(
      thrown(() => make({ color: untyped(Css.when)([[Cond.dark, "#12345"]], "#000000") })),
    ).toMatch(/^InvalidValue Css\.when: "#12345" is not taken\./);
    expect(thrown(() => make({ zIndex: Css.when([[Cond.dark, 1]], 2) }))).toBe("nothing");
  });

  it("refuses a calculation of percentages where the key's lengths are none", () => {
    for (const made of [
      () => make({ borderBlockStartWidth: Css.random("1%", "9%") }),
      () => make({ outlineOffset: Css.max("5%", "5px") }),
      () => make({ columnWidth: Css.calcMix("1%", 50, "9%") }),
      () => make({ tabSize: Css.plus("1px", Css.times("5%", 2)) }),
    ]) {
      expect(thrown(made)).toMatch(
        /^InvalidValue \w+: a length that may be a percentage is not taken\. It takes a length that is no percentage\.$/,
      );
    }

    expect(thrown(() => make({ inlineSize: Css.random("1%", "9%") }))).toBe("nothing");
    expect(thrown(() => make({ borderBlockStartWidth: Css.max("5px", "1rem") }))).toBe("nothing");
  });

  it("reads a bare 0 in a calculation as a number, as the types do", () => {
    expect(thrown(() => untyped(Css.random)(0, "9px"))).toBe(
      'InvalidValue Css.random: "9px" is not taken. It takes a number.',
    );
    expect(thrown(() => untyped(Css.max)(0, "1px"))).toBe(
      'InvalidValue Css.max: "1px" is not taken. It takes a number.',
    );
    expect(declarations(Look.make({ opacity: Css.random(0, 1) })).get("opacity")).toBe(
      "random(0,1)",
    );
    expect(declarations(Look.make({ inlineSize: Css.max("1px", 0) })).get("inline-size")).toBe(
      "max(1px,0)",
    );
  });
});

describe("what the run refuses of a test of if(), as the types do", () => {
  const own = Token.vars("functionsOwn", { n: 1, tone: Css.ident("loud") });
  const when = untyped(Css.when);

  it("holds a test spelt by hand to the token it names and the token's kind", () => {
    expect(thrown(() => when([["style(--functionsOwn.n=zz)", "1px"]], "2px"))).toBe(
      'InvalidValue a condition: "style(--functionsOwn.n=zz)" is not taken. The token functionsOwn.n is of the kind number: the value is one of that kind.',
    );
    expect(thrown(() => when([["style(--nope.n=2)", "1px"]], "2px"))).toBe(
      'InvalidValue a condition: "style(--nope.n=2)" is not taken. No token nope.n was made: Cond.ownToken takes a token of Token.vars or Token.local.',
    );
    expect(thrown(() => when([[Cond.ownToken(own.n, 2), "1px"]], "2px"))).toBe("nothing");
  });

  it("reads a token a module of an earlier pass made, with a store of its own", () => {
    fresh();

    expect(thrown(() => Css.when([[Cond.ownToken(own.n, 2), "1px"]], "2px"))).toBe("nothing");
    expect(thrown(() => when([["style(--functionsOwn.n=zz)", "1px"]], "2px"))).toMatch(
      /The token functionsOwn\.n is of the kind number/,
    );
  });

  it("asks the element's own token alone, and refuses a test that never holds", () => {
    const loud = untyped(Cond.ownToken)(own.tone, Css.ident("loud"));

    expect(thrown(() => when([[Cond.and(loud, Cond.dark), "1px"]], "2px"))).toMatch(
      /The element's own token is a test alone: Css\.when in a branch's value asks it with another condition, and the values swapped ask its negation\.$/,
    );
    expect(thrown(() => when([[untyped(Cond.not)(loud), "1px"]], "2px"))).toMatch(
      /The element's own token is a test alone/,
    );
    expect(
      thrown(() => when([[untyped(Cond.and)(Cond.dark, Cond.not(Cond.dark)), "1px"]], "2px")),
    ).toBe(
      'InvalidValue a condition: "@dark&!@dark" is not taken. This conjunction never holds: it has "@dark" and its negation.',
    );
    expect(
      thrown(() =>
        when(
          [[untyped(Cond.and)(Cond.minWidth("20rem"), Cond.not(Cond.minWidth("10rem"))), "1px"]],
          "2px",
        ),
      ),
    ).toMatch(/This conjunction never holds/);
  });
});

describe("what the run refuses of the new constructors' text, as the types do", () => {
  it("a hash that is no base64, a name of an attribute and a type of a file the pattern refuses", () => {
    for (const hash of [
      "sha256-",
      "sha256-!!",
      "sha256-AA AA",
      "sha256-AAAA===",
      "sha256-AA sha384-BB",
    ]) {
      expect(thrown(() => untyped(Css.urlWith)("/a.png", { integrity: hash }))).toMatch(
        /The integrity is sha256-, sha384- or sha512- and the hash in base64\.$/,
      );
    }

    for (const name of ["-x", "data_x"]) {
      expect(thrown(() => untyped(Css.attrAs)(name, "length"))).toMatch(
        /It takes the name of an attribute, in lower-case letters, digits and hyphens\.$/,
      );
    }

    for (const type of ["image/", "/png", "image/png;q=1", "1image/png", "image/*", "*/*"]) {
      expect(thrown(() => untyped(Css.imageSet)([Css.url("/a.png"), "1x", type]))).toMatch(
        /The type of a file is a type and a subtype, in lower case: image\/avif\.$/,
      );
    }
  });

  it("a command of two keys, a share above 100, and a between that is no text", () => {
    expect(
      thrown(() => untyped(Css.shape)([0, 0], [{ move: { to: [0, 0] }, line: { to: [0, 0] } }])),
    ).toMatch(/A command is "close", or one of move, line, hline, vline, curve, smooth, arc\.$/);
    expect(thrown(() => untyped(Css.calcMix)("1px", 100.0000001, "2px"))).toBe(
      "InvalidValue Css.calcMix: 100.0000001 is not taken. The share is a number from 0 to 100.",
    );
    expect(thrown(() => untyped(Css.counter)(Css.ident("item"), { between: 3 }))).toBe(
      'InvalidValue Css.counter: 3 is not taken. What is between the counters is text: { between: "." }.',
    );
  });

  it("a hex color of five digits and a number with an exponent, as a key refuses them", () => {
    expect(
      [
        () => untyped(Css.alpha)("#12345", 0.5),
        () => untyped(Css.contrastColor)("#ggg"),
        () => untyped(Css.image)("#12345"),
        () => untyped(Css.random)("1e3px", "1px"),
        () => untyped(Css.randomItem)("1px", "1e3px"),
        () => untyped(Css.progress)("1e3px", "0px", "9px"),
        () => untyped(Css.calcMix)("1px", 50, "1e3px"),
        () => untyped(Css.max)("1e3px", "1px"),
        () => untyped(Css.when)([[Cond.dark, "1e3px"]], "2px"),
      ].map((made) => thrown(made)),
    ).toEqual([
      'InvalidValue Css.alpha: "#12345" is not taken. It takes a color.',
      'InvalidValue Css.contrastColor: "#ggg" is not taken. It takes a color.',
      'InvalidValue Css.image: "#12345" is not taken. It takes a color.',
      'InvalidValue Css.random: "1e3px" is not taken. It takes a number, a length, a time, an angle.',
      'InvalidValue Css.randomItem: "1e3px" is not taken. It takes a length.',
      'InvalidValue Css.progress: "1e3px" is not taken. It takes a number, a length, a time, an angle.',
      'InvalidValue Css.calcMix: "1e3px" is not taken. It takes a length.',
      'InvalidValue Css.max: "1e3px" is not taken. It takes a number, a length, a time, an angle.',
      'InvalidValue Css.when: "1e3px" is not taken. It takes a length.',
    ]);
  });

  it("a composed value Cond.supports asks of with no name", () => {
    expect(
      thrown(() =>
        untyped(Cond.supports)(
          "blockSize",
          Css.calcSize("auto", (size) => size),
        ),
      ),
    ).toBe(
      "InvalidValue Cond.supports(blockSize): a autoSize with no name is not taken. A value that is no keyword is named: { as: name }, in letters, digits and hyphens.",
    );
  });
});

describe("a function held by the key it is set on", () => {
  afterEach(() => {
    holdTo(0);
  });

  it("refuses at every baseline a function no engine reads in the key", () => {
    expect(thrown(() => make({ columnHeight: Css.calcMix("7px", 50, "9px") }))).toBe(
      "InvalidValue columnHeight: calc-mix() is not taken. No engine reads it here: WebKit reads it, and Chromium reads the key.",
    );
    expect(thrown(() => make({ rowRuleWidth: Css.randomItem("7px", "8px") }))).toMatch(
      /^InvalidValue rowRuleWidth: random-item\(\) is not taken\. No engine reads it here/,
    );
  });

  it("holds a function to what each engine read of it in the key", () => {
    expect(thrown(() => make({ overflowClipMargin: Css.random("1px", "9px") }))).toBe(
      "InvalidValue overflowClipMargin: random() is not taken. No engine reads it in this key.",
    );
    expect(thrown(() => make({ overflowClipMargin: Css.max("1px", "9px") }))).toBe("nothing");

    holdTo(2);

    expect(thrown(() => make({ overflowClipMargin: Css.max("1px", "9px") }))).toMatch(
      /^InvalidValue overflowClipMargin: calc\(\) is not taken\. Firefox alone reads it/,
    );
    expect(thrown(() => make({ gridColumnStart: Css.progress(3, 0, 10) }))).toBe("nothing");

    holdTo(3);

    expect(thrown(() => make({ gridColumnStart: Css.progress("5px", "0px", "20px") }))).toMatch(
      /^InvalidValue gridColumnStart: progress\(\) of lengths is not taken\. Firefox and WebKit alone read it/,
    );
  });

  it("holds a shape to the engines that read it in the key", () => {
    const outline = Css.shape([0, 0], [{ line: { to: ["60px", 0] } }, "close"]);

    holdTo(3);

    expect(thrown(() => make({ clipPath: outline }))).toBe("nothing");
    expect(thrown(() => make({ shapeOutside: outline }))).toMatch(
      /^InvalidValue shapeOutside: shape\(\) is not taken\. Chromium and WebKit alone read it/,
    );

    holdTo(2);

    expect(thrown(() => make({ shapeOutside: outline }))).toBe("nothing");
  });

  it("takes no shape but a rectangle where object-view-box reads one", () => {
    expect(
      thrown(() => make({ objectViewBox: Css.shape([0, 0], [{ line: { to: ["1px", 0] } }]) })),
    ).toMatch(/^InvalidValue objectViewBox: a clip is not taken\. It takes a rect, "none"\.$/);
    expect(thrown(() => make({ objectViewBox: Css.path("M0 0 L7 7") }))).toMatch(
      /^InvalidValue objectViewBox: a path is not taken\./,
    );
    expect(thrown(() => make({ objectViewBox: Css.inset("1px") }))).toBe("nothing");
  });
});

describe("a custom function's call given to another's argument", () => {
  afterEach(() => {
    holdTo(0);
  });

  it("holds the function's result to the key the call is set on", () => {
    const below = CustomFunction.make({}, "length", () => "-2px");

    expect(thrown(() => make({ paddingInlineStart: CustomFunction.call(below, {}) }))).toBe(
      'InvalidValue paddingInlineStart: "-2px" is not taken. It takes 0 or more.',
    );
    expect(thrown(() => make({ marginInlineStart: CustomFunction.call(below, {}) }))).toBe(
      "nothing",
    );
  });

  it("is held to the one engine that computes it", () => {
    const double = CustomFunction.make({ size: "length" }, "length", (given) =>
      Css.times(given.size, 2),
    );

    holdTo(2);

    expect(thrown(() => CustomFunction.call(double, { size: "1px" }))).toBe("nothing");
    expect(
      thrown(() =>
        CustomFunction.call(double, { size: CustomFunction.call(double, { size: "1px" }) }),
      ),
    ).toBe(
      "InvalidValue CustomFunction.call: argument: a call is not taken. WebKit alone reads it, and this build takes what 2 of the 3 engines read: the option engines.",
    );

    holdTo(1);

    expect(
      thrown(() =>
        CustomFunction.call(double, { size: CustomFunction.call(double, { size: "1px" }) }),
      ),
    ).toBe("nothing");
  });
});
