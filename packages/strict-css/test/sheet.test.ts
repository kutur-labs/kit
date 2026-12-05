// The stylesheet's text: its layers, the tokens at the root, and what `Sheet.css` holds for the
// values it is given.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const part = Part.make(Part.noFacts, {});

describe("Sheet.css", () => {
  it("declares the recipes' layer before the overrides', whatever was made first", () => {
    const over = Part.override(part, Look.make({ color: "#0000f1" }));
    const look = Look.make({ color: "#0000f2" });
    const css = Sheet.css(over, look);

    expect(css.startsWith("@layer sc,so;@layer sc{")).toBe(true);
    expect(css.indexOf("@layer so{")).toBeGreaterThan(css.indexOf("color:#0000f2"));
    expect(Sheet.css(look, over)).toBe(css);
  });

  it("has the rules of every row of a recipe it is given, and of nothing else", () => {
    const recipe = Recipe.make(part, {
      base: Look.make({ display: "grid" }),
      variants: { on: Recipe.flag(Look.make({ color: "#0000f3" })) },
    });

    Look.make({ color: "#0000f4" });

    expect(Sheet.css(recipe)).toMatch(
      /^@layer sc\{\.co\w+\{color:#0000f3\}\.di\w+\{display:grid\}\}$/,
    );
    expect(Sheet.css()).toContain("color:#0000f4");
  });

  it("writes one rule for the classes that declare the same where no branch holds", () => {
    const first = Look.make({ opacity: { rest: 0.25, [Cond.hover]: 1 } });
    const second = Look.make({ opacity: { rest: 0.25, [Cond.focusVisible]: 1 } });

    expect(Sheet.css(first, second)).toMatch(/\.op\w+,\.op\w+\{opacity:\.25\}/);
  });

  it("says in atoms() which classes are an override's", () => {
    const over = Part.override(part, Look.make({ color: "#0000f5" }));

    expect(Sheet.classes().find((atom) => atom.className === classOf(over))).toEqual({
      className: classOf(over),
      property: "color",
      pseudo: "",
      override: true,
    });
  });
});

describe("Token.vars", () => {
  it("declares a default at the root, with its values under queries of the page after it", () => {
    const scale = Token.vars("sheetTestScale", {
      gap: { rest: "1rem", [Cond.minWidth("48rem")]: "2rem", [Cond.minWidth("40rem")]: "1.5rem" },
    });

    const css = Sheet.css(Look.make({ gap: scale.gap }));
    const custom = /gap:var\((--x\w+)\)/.exec(css)?.[1] ?? "none";

    expect(css).toContain(
      `:root{${custom}:1rem;@media (min-width:40rem){${custom}:1.5rem}@media (min-width:48rem){${custom}:2rem}}`,
    );
  });

  it("reads a default that reads another token as a fallback, so a theme of that one reaches it", () => {
    const base = Token.vars("sheetTestBase", { ink: "#101010" });
    const derived = Token.vars("sheetTestDerived", { soft: Css.mix(base.ink, 50, "#fff") });
    const css = Sheet.css(Look.make({ color: derived.soft }));

    expect(css).toMatch(/color:var\(--x\w+,color-mix\(in oklab,var\(--x\w+\) 50%,#fff\)\)/);
  });

  it.each([
    ["a default under a condition of an element", { a: { rest: "#000", [Cond.hover]: "#111" } }],
    ["a default with no rest", { a: { [Cond.dark]: "#111" } }],
    ["values of two kinds", { a: { rest: "#000", [Cond.dark]: "1rem" } }],
    ["a name that is no identifier", { "a-b": "#000" }],
  ])("refuses %s", (_, defaults) => {
    const vars = untyped(Token.vars);

    expect(thrown(() => vars("sheetTestRefused", defaults))).toContain("InvalidValue Token.vars");
  });
});
