// A part's contract in every build: what a caller's override may set, what a look may read, and
// what no look sets because the part writes it inline. The types reject each refused line; these
// are the same lines behind a cast.

import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Style from "../src/Style.ts";
import * as Token from "../src/Token.ts";
import { built, helper } from "./h.ts";
import { thrown } from "./thrown.ts";

// SAFETY: a look the contract's types refuse, handed over as a cast does.
const smuggled = <K extends string, S extends string>(look: Look.Look<K, S>) =>
  look as Look.Look<K, S> & Look.Look<never>;

// SAFETY: a list a constructor's types refuse, handed over as a cast does.
const behindCast = <T>(written: T) => written as never;

const tone = Token.vars("partTestTone", { base: "#111111" });

const other = Token.vars("partTestOther", { base: "#111111" });

const facts = Part.facts({
  states: { open: true, side: ["top", "bottom"] },
  writes: ["position", "insetInlineStart"],
  vars: { anchorWidth: "length" },
});

const looks = {
  color: Look.make({ color: "#222222" }),
  shadow: Look.make({ boxShadow: "none" }),
  start: Look.make({ paddingInlineStart: "1rem" }),
  inline: Look.make({ paddingInline: "1rem" }),
  block: Look.make({ paddingBlock: "1rem" }),
  radius: Look.make({ borderRadius: "1rem" }),
  tone: Token.theme(tone, { base: "#333333" }),
  other: Token.theme(other, { base: "#333333" }),
  before: Look.pseudo("::before", { opacity: 0 }),
  after: Look.pseudo("::after", { opacity: 0 }),
  animated: Look.make({ animationName: Look.keyframes({ from: { opacity: 0 } }) }),
  mark: Cond.mark("partTestRow").look,
  opens: Look.make({ opacity: [1, Cond.state("open")(0)] }),
  closes: Look.make({ opacity: [1, Cond.state("closed")(0)] }),
  top: Look.make({ opacity: [1, Cond.state("side", "top")(0)] }),
  left: Look.make({ opacity: [1, Cond.state("side", "left")(0)] }),
  anchored: Look.make({ inlineSize: facts.vars.anchorWidth }),
  placed: Look.make({ position: "fixed" }),
  inset: Look.make({ insetInline: 0 }),
};

type Name = keyof typeof looks;

// Whether a contract takes a look as a caller's override, and as one of the component's own.
const taken = <S extends string, W extends Part.PropName, A extends string>(
  h: Html.H<never>,
  contract: Part.Part<S, W, A>,
  name: Name,
  as: "caller" | "own",
): boolean => {
  const look = smuggled(looks[name]);

  try {
    built(
      h.div.pipe(as === "caller" ? Style.part(contract, [], look) : Style.part(contract, [look])),
    );

    return true;
  } catch {
    return false;
  }
};

describe("a contract that denies", () => {
  const contract = Part.deny(
    Part.plain,
    ["boxShadow", "paddingInlineStart"],
    ["--partTestTone", "::before"],
  );

  it.effect("refuses a caller the denied properties, and a group that sets one", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const caller = (name: Name) => taken(h, contract, name, "caller");

      expect(caller("shadow")).toBe(false);
      expect(caller("start")).toBe(false);
      expect(caller("inline")).toBe(false);
      expect(caller("color")).toBe(true);
      expect(caller("block")).toBe(true);
      expect(caller("mark")).toBe(true);
    }),
  );

  it.effect("takes the token groups and pseudo-elements it lists and no other", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const caller = (name: Name) => taken(h, contract, name, "caller");

      expect(caller("tone")).toBe(true);
      expect(caller("other")).toBe(false);
      expect(caller("before")).toBe(true);
      expect(caller("after")).toBe(false);
    }),
  );

  it.effect("never takes a caller's keyframes, and takes the component's own", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(taken(h, contract, "animated", "caller")).toBe(false);
      expect(taken(h, contract, "animated", "own")).toBe(true);
      expect(taken(h, contract, "shadow", "own")).toBe(true);
    }),
  );

  it.effect("throws Denied, naming the token", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(thrown(() => h.div.pipe(Style.part(contract, [], smuggled(looks.shadow))))).toBe(
        "StyleViolation Denied",
      );
    }),
  );
});

describe("a contract that allows", () => {
  const contract = Part.allow(Part.plain, [
    "color",
    "paddingInlineStart",
    "paddingInlineEnd",
    "borderRadius",
    "--partTestTone",
  ]);

  it.effect("takes the keys it lists, a group whose longhands it lists, and nothing else", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const caller = (name: Name) => taken(h, contract, name, "caller");

      expect(caller("color")).toBe(true);
      expect(caller("start")).toBe(true);
      expect(caller("inline")).toBe(true);
      expect(caller("radius")).toBe(true);
      expect(caller("tone")).toBe(true);
      expect(caller("mark")).toBe(true);
      expect(caller("block")).toBe(false);
      expect(caller("shadow")).toBe(false);
      expect(caller("other")).toBe(false);
      expect(caller("before")).toBe(false);
      expect(caller("animated")).toBe(false);
    }),
  );
});

describe("a contract that allows one longhand of a group", () => {
  const contract = Part.allow(Part.plain, ["paddingInlineStart"]);

  it.effect("takes the longhand and refuses the group, which would set the other one too", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(taken(h, contract, "start", "caller")).toBe(true);
      expect(taken(h, contract, "inline", "caller")).toBe(false);
    }),
  );
});

describe("a part's facts", () => {
  const contract = Part.deny(facts, []);

  it.effect("let a look read a state, a state's value and a variable the part has", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      for (const as of ["caller", "own"] as const) {
        expect(taken(h, contract, "opens", as), as).toBe(true);
        expect(taken(h, contract, "top", as), as).toBe(true);
        expect(taken(h, contract, "anchored", as), as).toBe(true);
        expect(taken(h, contract, "closes", as), as).toBe(false);
        expect(taken(h, contract, "left", as), as).toBe(false);
      }
    }),
  );

  it.effect("refuse every look a property the part writes inline, and a group that holds one", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      for (const as of ["caller", "own"] as const) {
        expect(taken(h, contract, "placed", as), as).toBe(false);
        expect(taken(h, contract, "inset", as), as).toBe(false);
        expect(taken(h, contract, "block", as), as).toBe(true);
      }
    }),
  );

  it("refuse a contract that allows what the part writes, or an animation", () => {
    expect(() => Part.allow(facts, behindCast(["position"]))).toThrow(/writes position inline/);
    expect(() => Part.allow(facts, behindCast(["insetInline"]))).toThrow(
      /writes insetInlineStart inline/,
    );
    expect(() => Part.allow(Part.plain, behindCast(["animationName"]))).toThrow(
      /allows no animationName/,
    );
    expect(thrown(() => Part.allow(Part.plain, behindCast(["colour"])))).toBe(
      "InvalidValue Part.allow",
    );
  });

  it("refuse a contract made of what is no facts, and facts that name no state or longhand", () => {
    expect(() => Part.deny(behindCast({ vars: {} }), [])).toThrow(/made of facts/);
    expect(() => Part.deny(behindCast(Part.deny(Part.plain, [])), [])).toThrow(/made of facts/);
    expect(thrown(() => Part.facts({ states: { 'open"]': true } }))).toBe(
      "InvalidValue Part.facts",
    );
    expect(() => Part.facts({ writes: behindCast(["paddingInline"]) })).toThrow(
      /A part writes longhands/,
    );
  });

  it.effect("read a variable's value as kit's own custom property", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const doubled = Look.make({ maxInlineSize: Css.times(facts.vars.anchorWidth, 2) });

      expect(built(h.div.pipe(Style.part(contract, [doubled]))).attrs["class"]).toMatch(/^wx\d/);
    }),
  );
});
