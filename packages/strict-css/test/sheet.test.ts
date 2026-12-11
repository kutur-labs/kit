// The stylesheet's text: its layers, the tokens at the root, and what `Sheet.css` holds for the
// values it is given.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Forced from "../src/Forced.ts";
import { groupKey } from "../src/internal/names.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import { said, thrown } from "./thrown.ts";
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
    const first = Look.make({ opacity: { rest: 0.25, [Cond.active]: 1 } });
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

describe("Sheet.classes", () => {
  // A mark's class is on the element that takes the mark, and declares nothing by itself.
  it("lists the class of a mark, with no property", () => {
    const row = Cond.mark("sheetTestRow");
    const marked = Look.make({ mark: row, display: "grid" });
    const names = classOf(marked).split(" ");
    const mark = names.find((name) => name.startsWith("M")) ?? "";
    const display = names.find((name) => name.startsWith("di")) ?? "";

    const known = new Map(Sheet.classes().map((each) => [each.className, each]));

    expect(known.get(display)?.property).toBe("display");
    expect(known.get(mark)).toEqual({ className: mark, property: "", pseudo: "", override: false });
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
      `:where(:root){${custom}:1rem;@media (width>=40rem){${custom}:1.5rem}@media (width>=48rem){${custom}:2rem}}`,
    );
  });

  it("writes the defaults of several tokens under one query in one block of it", () => {
    const palette = Token.vars("sheetTestBlocks", {
      bg: Forced.as("#ffffff", "Canvas"),
      fg: Forced.as("#171717", "CanvasText"),
      gap: { rest: "1rem", [Cond.minWidth("40rem")]: "2rem" },
    });

    const css = Sheet.css(
      Look.merge(
        Surface.own({ label: "sheetTestBlocks", fill: palette.bg, ink: palette.fg }),
        Look.make({ gap: palette.gap }),
      ),
    );

    const [bg, fg, gap] = ["background-color", "color", "gap"].map(
      (key) => new RegExp(`[{;]${key}:var\\((--x\\w+)\\)`).exec(css)?.[1] ?? "none",
    );

    expect(css.match(/@media \(forced-colors:active\)/g)).toHaveLength(1);
    expect(css).toContain(`@media (forced-colors:active){`);
    expect(css).toMatch(
      new RegExp(
        `@media \\(forced-colors:active\\)\\{(${bg}:Canvas;${fg}:CanvasText|${fg}:CanvasText;${bg}:Canvas)\\}`,
      ),
    );
    expect(css).toContain(`@media (width>=40rem){${gap}:2rem}`);
  });

  it("reads a default that reads another token as a fallback, so a theme of that one reaches it", () => {
    const base = Token.vars("sheetTestBase", { ink: "#101010" });
    const derived = Token.vars("sheetTestDerived", { soft: Css.mix(base.ink, 50, "#fff") });
    const css = Sheet.css(Look.make({ color: derived.soft }));

    expect(css).toMatch(/color:var\(--x\w+,color-mix\(in oklab,var\(--x\w+\) 50%,#fff\)\)/);
  });

  it.each([
    [
      "a default under a condition of an element",
      { a: { rest: "#000", [Cond.hover]: "#111" } },
      "InvalidValue Token.vars: sheetTestRefused.a: the branch \":hover\" is not taken. A token's default takes conditions of the page (Cond.reducedMotion, Cond.minWidth, Cond.supports): an element's state has no meaning at the root.",
    ],
    [
      "a default with no rest",
      { a: { [Cond.dark]: "1rem" } },
      "InvalidValue Token.vars: sheetTestRefused.a: branches with no rest is not taken. A default has a value where no condition holds: add rest.",
    ],
    [
      "values of two kinds",
      { a: { rest: "#000", [Cond.dark]: "1rem" } },
      "InvalidValue Token.vars: sheetTestRefused.a: values of the kinds color, length is not taken. The values of a token are of one kind.",
    ],
    [
      "a name that is no identifier",
      { "a-b": "#000" },
      'InvalidValue Token.vars(sheetTestRefused): "a-b" is not taken. A name is at most 256 letters and digits, a lowercase letter first.',
    ],
  ])("refuses %s", (_, defaults, refusal) => {
    const vars = untyped(Token.vars);

    expect(thrown(() => vars("sheetTestRefused", defaults))).toBe(refusal);
  });
});

describe("Token.local", () => {
  it("registers the property as one that does not inherit, and reads the default where the token is read", () => {
    const layers = Token.local("sheetTestLayers", { edge: "#101010" });
    const css = Sheet.css(Look.make({ color: layers.edge }));
    const custom = /color:var\((--x\w+),#101010\)/.exec(css)?.[1] ?? "none";

    expect(css).toContain(`@property ${custom}{syntax:"*";inherits:false}`);
    // A declaration at the root would stay at the root: the default is no rule of its own.
    expect(css).not.toContain(":root");
  });

  it("registers a token that a look sets and no look reads", () => {
    const layers = Token.local("sheetTestSet", { edge: "#101010" });
    const css = Sheet.css(Token.theme(layers, { edge: "#202020" }));
    const custom = /\{(--x\w+):#202020\}/.exec(css)?.[1] ?? "none";

    expect(css).toContain(`@property ${custom}{syntax:"*";inherits:false}`);
  });

  it("registers no token of a group made by Token.vars", () => {
    const ink = Token.vars("sheetTestInherited", { fg: "#101010" });

    expect(Sheet.css(Look.make({ color: ink.fg }))).not.toContain("@property");
  });

  it("refuses a default with branches: it is written where the token is read", () => {
    const local = untyped(Token.local);

    expect(
      said(() => local("sheetTestBranched", { a: { rest: "1rem", [Cond.dark]: "2rem" } })),
    ).toBe(
      "Token.local: sheetTestBranched.a: branches is not taken. A local token's default is a fallback where the token is read, so it takes no branches. Give them to a token it reads.",
    );
  });

  it("refuses a name a group made by Token.vars has: the two are read differently", () => {
    Token.vars("sheetTestTwice", { a: "#000" });

    expect(thrown(() => Token.local("sheetTestTwice", { a: "#000" }))).toBe(
      "Clash Two contents are named the token sheetTestTwice.a: a default of #000 and a default of #000, made by Token.local. Rename one of them.",
    );
  });

  // A contract allows a theme of a group by four letters hashed from the group's name, and of
  // some 800 names two share them. These two were found by scratchpad/r9/collide.mjs; a change
  // to the hash moves the pair, and the first line says so.
  it("refuses two groups whose names hash to the same letters: a contract would list both", () => {
    expect(groupKey("sheetTestTwin197")).toBe(groupKey("sheetTestTwin681"));

    Token.vars("sheetTestTwin197", { a: "#000" });

    expect(thrown(() => Token.vars("sheetTestTwin681", { a: "#000" }))).toBe(
      `Clash Two contents are named the key letters ${groupKey("sheetTestTwin197")}: the token group sheetTestTwin197 and the token group sheetTestTwin681. The name is a hash of the content, and these two hash alike: change either one, by any detail.`,
    );
    // Whichever of Token.vars, Token.local and Token.consts makes the second.
    expect(thrown(() => Token.local("sheetTestTwin681", { a: "#000" }))).toContain(
      "the token group sheetTestTwin197 and the token group sheetTestTwin681",
    );
    expect(thrown(() => Token.consts("sheetTestTwin681", { a: "#000" }))).toContain(
      "the token group sheetTestTwin197 and the token group sheetTestTwin681",
    );
    // The first group is still made, and made again as a module that runs twice makes it.
    expect(thrown(() => Token.vars("sheetTestTwin197", { a: "#000" }))).toBe("nothing");
  });

  // The two share no token, so no token is made twice: the group is. A contract that lists it
  // and a theme of it would each read one group with the tokens of two.
  it("refuses a group made twice under one name with other tokens, and says what each is", () => {
    Token.vars("sheetTestShape", { a: "#000" });

    expect(said(() => Token.vars("sheetTestShape", { b: "#000" }))).toBe(
      "Two contents are named the token group sheetTestShape: a group Token.vars made with the tokens a and a group Token.vars made with the tokens b. Rename one of them.",
    );
    // The same group made again, as a module that runs twice makes it, is one group.
    expect(thrown(() => Token.vars("sheetTestShape", { a: "#000" }))).toBe("nothing");
  });

  it("says of one token made with two defaults what each default is", () => {
    Token.vars("sheetTestDefault", { a: "#000000", b: "1px" });

    expect(said(() => Token.vars("sheetTestDefault", { a: "#111111", b: "1px" }))).toBe(
      "Two contents are named the token sheetTestDefault.a: a default of #000 and a default of #111. Rename one of them.",
    );
  });
});

describe("Token.registered", () => {
  it("registers each token under the syntax of its kind, inherited, and declares its default", () => {
    const sweep = Token.registered("sheetTestSweep", {
      angle: "45deg",
      tint: "#0068d6",
      gap: { rest: "1rem", [Cond.dark]: "2rem" },
      share: 0.5,
      wait: "200ms",
    });

    const css = Sheet.css(
      Look.merge(
        Look.make({
          rotate: sweep.angle,
          color: sweep.tint,
          rowGap: sweep.gap,
          flexGrow: sweep.share,
        }),
        Motion.transitions(Motion.fade("opacity", "1s", "ease", { delay: sweep.wait })),
      ),
    );

    const name = (read: RegExp): string => read.exec(css)?.[1] ?? "none";
    const angle = name(/rotate:var\((--x\w+)\)/);
    const tint = name(/color:var\((--x\w+)\)/);
    const gap = name(/row-gap:var\((--x\w+)\)/);
    const share = name(/flex-grow:var\((--x\w+)\)/);
    const wait = name(/transition-delay:var\((--x\w+)\)/);

    expect(css).toContain(`@property ${angle}{syntax:"<angle>";inherits:true;initial-value:0deg}`);
    expect(css).toContain(
      `@property ${tint}{syntax:"<color>";inherits:true;initial-value:transparent}`,
    );
    expect(css).toContain(
      `@property ${gap}{syntax:"<length-percentage>";inherits:true;initial-value:0px}`,
    );
    expect(css).toContain(`@property ${share}{syntax:"<number>";inherits:true;initial-value:0}`);
    expect(css).toContain(`@property ${wait}{syntax:"<time>";inherits:true;initial-value:0s}`);
    expect(css).toContain(`${tint}:#0068d6`);
    expect(css).toMatch(/@media \(prefers-color-scheme:dark\)\{--x\w+:2rem\}/);
  });

  it("refuses a kind @property has no syntax for", () => {
    expect(
      said(() =>
        untyped(Token.registered)("sheetTestUnregistrable", { face: Css.fontStack("serif") }),
      ),
    ).toBe(
      "Token.registered: sheetTestUnregistrable.face: a value of the kind fontFamily is not taken. A registered token is of a kind @property has a syntax for: color, length, percentage, number, angle, time, resolution.",
    );
  });

  it("refuses a name a group made by Token.vars has: the two are read differently", () => {
    Token.vars("sheetTestRegisteredTwice", { a: "#000" });

    expect(thrown(() => Token.registered("sheetTestRegisteredTwice", { a: "#000" }))).toBe(
      "Clash Two contents are named the token sheetTestRegisteredTwice.a: a default of #000 and a default of #000, made by Token.registered. Rename one of them.",
    );
  });
});
