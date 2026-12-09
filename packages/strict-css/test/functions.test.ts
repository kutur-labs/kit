// The functions of CSS Values 5 and its neighbours that constructors of `Css` write: the
// declarations they are written as, what the run refuses of them where the types do too, and the
// build's baseline holding each to the engines that read it.
import { afterEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { holdTo } from "../src/internal/baseline.ts";
import { functionEngines, type Some } from "../src/internal/functions.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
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
      thrown(() => untyped(Css.calcSize)("any", (size: Css.Value<"length", never>) => size)),
    ).toBe(
      'InvalidValue Css.calcSize: "any" is not taken. It takes one of auto, min-content, max-content, fit-content, stretch.',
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
      thrown(() => untyped(Css.trace)([0, 0], [{ line: { to: [0, 0], by: [0, 0] } }])),
    ).toMatch(
      /^InvalidValue Css\.trace: .* A command ends at a point, \{ to \}, or by an offset, \{ by \}: one of the two\.$/,
    );
    expect(thrown(() => untyped(Css.trace)([0, 0], [{ jump: {} }]))).toMatch(
      /^InvalidValue Css\.trace: .* A command is "close", or one of move, line, hline, vline, curve, smooth, arc\.$/,
    );
    expect(thrown(() => untyped(Css.trace)([0, 0], []))).toBe(
      "InvalidValue Css.trace: [] is not taken. It takes a list of one command or more after the point it starts at.",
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
