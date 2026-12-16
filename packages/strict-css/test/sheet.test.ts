// The stylesheet's text: its layers, the tokens at the root, and what `Sheet.css` holds for the
// values it is given.
import * as Predicate from "effect/Predicate";
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Forced from "../src/Forced.ts";
import { customName, groupKey } from "../src/internal/names.ts";
import { empty, swap } from "../src/internal/registry.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const part = Part.make("part", Part.noFacts, {});

// A group's id, as `Token.vars` holds it under its key.
const idOf = (group: Token.Group.Any): string => {
  const id: unknown = Object.entries(group).find(([key]) => key === "~strict-css/Token")?.[1];

  return Predicate.isString(id) ? id : "none";
};

// The custom property a token is written to: of its id, which the token holds under its key.
const customOf = (token: Css.Value<Css.Kind, string>): string => {
  const id: unknown = Object.entries(token).find(([key]) => key === "~strict-css/var")?.[1];

  return Predicate.isString(id) ? customName(id) : "none";
};

// The slot an older copy of the package held its store under, before the store held key
// definitions and the statements of overrides.
const olderSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/registry/6");

interface OlderRealm {
  [olderSlot]?: object;
}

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

  // A group's id is its label and a hash of its definition: what made it is part of it.
  it("takes a group of a label a group made by Token.vars has: two groups, read apart", () => {
    const shared = Token.vars("sheetTestTwice", { a: "#000" });
    const own = Token.local("sheetTestTwice", { a: "#000" });

    expect(customOf(shared.a)).not.toBe(customOf(own.a));
    expect(Sheet.css(Look.make({ color: shared.a }))).toContain(`${customOf(shared.a)}:#000`);
  });

  // A contract allows a theme of a group by four letters hashed from the group's id, and of some
  // 800 groups two share them: the run that makes the second is refused. Which label is the
  // second follows from the hash, so the test makes groups until one is.
  it("refuses two groups whose ids hash to the same letters: a contract would list both", () => {
    const made = new Map<string, string>();
    let refusal = "nothing";

    for (let index = 0; index < 5000 && refusal === "nothing"; index++) {
      const label = `sheetTestTwin${index}`;

      refusal = thrown(() => {
        made.set(groupKey(idOf(untyped(Token.vars)(label, { a: "#000" }))), label);
      });
    }

    const [, letters = "", first = "", second = ""] =
      /the key letters (\w+): the token group (\w+) and the token group (\w+)\./.exec(refusal) ??
      [];

    expect(refusal).toBe(
      `Clash Two contents are named the key letters ${letters}: the token group ${first} and the token group ${second}. The name is a hash of the content, and these two hash alike: change either one, by any detail.`,
    );
    expect(made.get(letters)).toBe(first);
    // The first group is still made, and made again as a module that runs twice makes it.
    expect(thrown(() => untyped(Token.vars)(first, { a: "#000" }))).toBe("nothing");
  });

  // Of two groups of one label whose letters meet, the sentence says the second is another group
  // of that label, and where each was made (round tokens1: it named neither place). Each group
  // has another default, so each is another id under the one label.
  it("names two groups of one label whose ids hash to the same letters by where each was made", () => {
    let refusal = "nothing";
    // A store of its own: a group of another label made by another test may meet one first.
    const before = swap(empty());

    try {
      for (let index = 0; index < 5000 && refusal === "nothing"; index++) {
        const defaults = { a: `#${index.toString(16).padStart(6, "0")}` };

        refusal = thrown(() =>
          index % 2 === 0
            ? untyped(Token.vars)("sheetTestAlike", defaults)
            : untyped(Token.vars)("sheetTestAlike", defaults),
        );
      }
    } finally {
      swap(before);
    }

    expect(refusal).toMatch(
      /^Clash Two contents are named the key letters \w+: the token group sheetTestAlike made in sheet\.test\.ts:\d+ and another token group sheetTestAlike made in sheet\.test\.ts:\d+\. The name is a hash of the content, and these two hash alike: change either one, by any detail\.$/,
    );
  });

  // The store moved to the slot `registry/7` when its shape gained `keyDefinitions` and
  // `overrideStatements`: a store an older copy of the package left in the slot before holds
  // neither, and is not read.
  it("reads no store an older copy left under the slot before, which lacks key definitions", () => {
    // SAFETY: the slot is the package's own, under a name no other code writes, as registry.ts
    // reads it: empty, or a store an older copy made.
    const realm = globalThis as typeof globalThis & OlderRealm;
    const held = realm[olderSlot];

    realm[olderSlot] = {
      atoms: new Map(),
      variables: new Map(),
      groups: new Map(),
      overrideKeys: new Map(),
      overrideNarrowed: new Map(),
    };

    try {
      const group = untyped(Token.vars)("sheetTestOlderStore", { a: "#0a0b0c" });
      const part = Part.make("sheetTestOlderStore", Part.noFacts);

      expect(idOf(group)).toMatch(/^sheetTestOlderStore~\w{8}$/);
      expect(Part.isOverride(Part.override(part, Look.make({ zIndex: 1 })))).toBe(true);
    } finally {
      if (held === undefined) delete realm[olderSlot];
      else realm[olderSlot] = held;
    }
  });

  // Two groups of one label with other tokens are two groups: a contract that lists one and a
  // theme of one read that one's tokens.
  it("takes two groups of one label with other tokens, and themes each apart", () => {
    const first = Token.vars("sheetTestShape", { a: "#000001" });
    const second = Token.vars("sheetTestShape", { b: "#000002" });

    const css = Sheet.css(
      Look.merge(
        Token.theme(first, { a: "#000003" }),
        Token.theme(second, { b: "#000004" }),
        Look.make({ color: first.a, borderColor: second.b }),
      ),
    );

    expect(idOf(first)).not.toBe(idOf(second));
    expect(css).toContain(`${customOf(first.a)}:#000003`);
    expect(css).toContain(`${customOf(second.b)}:#000004`);
    // The same group made again, as a module that runs twice makes it, is one group.
    expect(idOf(Token.vars("sheetTestShape", { a: "#000001" }))).toBe(idOf(first));
  });

  it("takes two groups of one label whose token has two defaults, each with its own", () => {
    const dark = Token.vars("sheetTestDefault", { a: "#000000", b: "1px" });
    const light = Token.vars("sheetTestDefault", { a: "#111111", b: "1px" });
    const css = Sheet.css(Look.make({ color: dark.a, borderColor: light.a }));

    expect(css).toContain(`${customOf(dark.a)}:#000`);
    expect(css).toContain(`${customOf(light.a)}:#111`);
    expect(customOf(dark.b)).not.toBe(customOf(light.b));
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

  it("takes a group of a label a group made by Token.vars has: one is registered, one not", () => {
    const plain = Token.vars("sheetTestRegisteredTwice", { a: "#000" });
    const typed = Token.registered("sheetTestRegisteredTwice", { a: "#000" });
    const css = Sheet.css(Look.make({ color: plain.a, borderColor: typed.a }));

    expect(css).toContain(`@property ${customOf(typed.a)}{syntax:"<color>"`);
    expect(css).not.toContain(`@property ${customOf(plain.a)}`);
  });
});
