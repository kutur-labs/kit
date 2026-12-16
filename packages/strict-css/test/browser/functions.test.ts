// Runs in Chromium, Firefox and WebKit: each function a constructor of `Css` writes, as the
// engine computes the look's rule against the declaration written by hand (test/functions.ts),
// inline. An engine reads a case where the case says it does and nowhere else, so a case of a
// function an engine starts or stops reading fails here.
import { describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import { readBy } from "../../src/internal/forms.ts";
import * as Look from "../../src/Look.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import { functionCases, type Engine } from "../functions.ts";
import { classOf } from "../untyped.ts";
import { webkitGtk } from "./platform.ts";

// SAFETY: the three instances of vitest.browser.config.ts are these engines.
const engine = server.browser as Engine;

// The declaration of a property in a stylesheet: a `;` inside a function ends none.
const declarationOf = (css: string, property: string): string =>
  new RegExp(`[{;]${property}:((?:[^;()}]|\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\))+)`).exec(
    css,
  )?.[1] ?? "";

// The declaration written by hand, with the name the stylesheet's writer gave the case's token.
const handWritten = (declared: string, written: string): string =>
  declared.replace("--@", /--[a-z][\w-]*/.exec(written)?.[0] ?? "--@");

// An element alone in a parent of its own: `sibling-index()` reads its place.
const boxOf = (className: string, style = ""): HTMLElement => {
  const parent = document.createElement("div");
  const box = document.createElement("div");

  box.className = className;
  box.style.cssText = style;
  box.textContent = "Text";
  box.dataset["size"] = "11px";
  box.dataset["tint"] = "#302010";
  parent.append(box);
  document.body.append(parent);

  return box;
};

describe(`what ${engine} reads of a function`, () => {
  it.each(functionCases.map((one) => [one.name, one] as const))(
    "%s: read where the case says, and computed as the declaration by hand is",
    (name, { property, look, declared, engines }) => {
      const css = Sheet.css(look);
      const text = handWritten(declared, declarationOf(css, property));

      const supported = engines.includes(engine) || (webkitGtk && name === "paint()");
      expect(CSS.supports(property, text)).toBe(supported);

      if (!supported) return;

      const sheet = document.createElement("style");

      sheet.textContent = css;
      document.head.append(sheet);

      const drawn = boxOf(classOf(look));
      const inline = boxOf("", `${property}:${text}`);
      const bare = boxOf("");

      try {
        const computed = getComputedStyle(drawn).getPropertyValue(property);

        expect(computed).toBe(getComputedStyle(inline).getPropertyValue(property));
        expect(computed).not.toBe(getComputedStyle(bare).getPropertyValue(property));
      } finally {
        sheet.remove();

        for (const box of [drawn, inline, bare]) box.parentElement?.remove();
      }
    },
  );
});

// A call given to another's argument: `CustomFunction.call` is held to the engines that compute
// it, `readBy` of src/internal/forms.ts, which this holds to each engine.
describe(`what ${engine} computes of a custom function's call given to another's argument`, () => {
  it("computes it where the build's table says, and nowhere else", () => {
    const double = CustomFunction.make({ size: "length" }, "length", (given) =>
      Css.times(given.size, 2),
    );

    const look = Look.make({
      inlineSize: CustomFunction.call(double, {
        size: CustomFunction.call(double, { size: "1px" }),
      }),
    });

    const sheet = document.createElement("style");

    sheet.textContent = Sheet.css(look);
    document.head.append(sheet);

    const drawn = boxOf(classOf(look));

    try {
      const engines = (readBy["@function|argument|a call"] ?? "").toLowerCase().split(/, | and /);

      expect(getComputedStyle(drawn).inlineSize === "4px").toBe(engines.includes(engine));
    } finally {
      sheet.remove();
      drawn.parentElement?.remove();
    }
  });
});

// A bare 0 after a length is a number in a calculation, and `Css` refuses it there
// (test/functions.test.ts): the declaration it would write is read by no engine, and the one
// with its unit is.
describe(`what ${engine} reads of a calculation with a bare 0 after a length`, () => {
  it.each([
    ["max(1px,0)", "max(1px,0px)"],
    ["calc(1px + 0)", "calc(1px + 0px)"],
    ["clamp(0px,1px,0)", "clamp(0px,1px,0px)"],
  ])("reads no %s, and reads %s", (bare, unit) => {
    expect([CSS.supports("width", bare), CSS.supports("width", unit)]).toEqual([false, true]);
  });

  it("reads no calc-size(auto,size + 0)", () => {
    expect(CSS.supports("block-size", "calc-size(auto,size + 0)")).toBe(false);
  });
});

// A default of a custom function JavaScript prints with an exponent is read where `@function` is
// (test/functions.test.ts writes it).
describe(`what ${engine} keeps of a custom function with a default of 1e+21`, () => {
  it("keeps the rule where it reads @function, and the declaration computes the default", () => {
    const layer = CustomFunction.make(
      { above: { kind: "number", otherwise: 1e21 } },
      "number",
      (given) => given.above,
    );

    const look = Surface.decor({ opacity: Css.min(CustomFunction.call(layer, {}), 0.5) });
    const sheet = document.createElement("style");

    sheet.textContent = Sheet.css(look);
    document.head.append(sheet);

    const drawn = boxOf(classOf(look));

    try {
      const engines = (readBy["@function|parameter|<number>"] ?? "")
        .toLowerCase()
        .split(/, | and /);

      expect(getComputedStyle(drawn).opacity === "0.5").toBe(engines.includes(engine));
    } finally {
      sheet.remove();
      drawn.parentElement?.remove();
    }
  });
});
