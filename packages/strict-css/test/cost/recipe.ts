// One large recipe: 8 variants of 6 cases, 6 compounds of 6 looks, its props and what it draws
// for two of them. test/cost.test.ts counts what the checker instantiates for this file.
import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

const part = Part.make(Part.noFacts, {});

export const big = Recipe.make(part, {
  base: Look.make({ display: "flex", position: "relative" }),
  variants: {
    v0: Recipe.withDefault(
      {
        c0: Look.make({ color: { rest: "#000", [Cond.hover]: "#010" } }),
        c1: Look.make({ color: { rest: "#010", [Cond.hover]: "#020" } }),
        c2: Look.make({ color: { rest: "#020", [Cond.hover]: "#030" } }),
        c3: Look.make({ color: { rest: "#030", [Cond.hover]: "#040" } }),
        c4: Look.make({ color: { rest: "#040", [Cond.hover]: "#050" } }),
        c5: Look.make({ color: { rest: "#050", [Cond.hover]: "#000" } }),
      },
      "c0",
    ),
    v1: Recipe.withDefault(
      {
        c0: Look.make({ backgroundColor: { rest: "#101", [Cond.hover]: "#111" } }),
        c1: Look.make({ backgroundColor: { rest: "#111", [Cond.hover]: "#121" } }),
        c2: Look.make({ backgroundColor: { rest: "#121", [Cond.hover]: "#131" } }),
        c3: Look.make({ backgroundColor: { rest: "#131", [Cond.hover]: "#141" } }),
        c4: Look.make({ backgroundColor: { rest: "#141", [Cond.hover]: "#151" } }),
        c5: Look.make({ backgroundColor: { rest: "#151", [Cond.hover]: "#101" } }),
      },
      "c0",
    ),
    v2: Recipe.withDefault(
      {
        c0: Look.make({ inlineSize: { rest: "21px", [Cond.hover]: "22px" } }),
        c1: Look.make({ inlineSize: { rest: "22px", [Cond.hover]: "23px" } }),
        c2: Look.make({ inlineSize: { rest: "23px", [Cond.hover]: "24px" } }),
        c3: Look.make({ inlineSize: { rest: "24px", [Cond.hover]: "25px" } }),
        c4: Look.make({ inlineSize: { rest: "25px", [Cond.hover]: "26px" } }),
        c5: Look.make({ inlineSize: { rest: "26px", [Cond.hover]: "21px" } }),
      },
      "c0",
    ),
    v3: Recipe.withDefault(
      {
        c0: Look.make({ blockSize: { rest: "31px", [Cond.hover]: "32px" } }),
        c1: Look.make({ blockSize: { rest: "32px", [Cond.hover]: "33px" } }),
        c2: Look.make({ blockSize: { rest: "33px", [Cond.hover]: "34px" } }),
        c3: Look.make({ blockSize: { rest: "34px", [Cond.hover]: "35px" } }),
        c4: Look.make({ blockSize: { rest: "35px", [Cond.hover]: "36px" } }),
        c5: Look.make({ blockSize: { rest: "36px", [Cond.hover]: "31px" } }),
      },
      "c0",
    ),
    v4: Recipe.withDefault(
      {
        c0: Look.make({ paddingInline: { rest: "41px", [Cond.hover]: "42px" } }),
        c1: Look.make({ paddingInline: { rest: "42px", [Cond.hover]: "43px" } }),
        c2: Look.make({ paddingInline: { rest: "43px", [Cond.hover]: "44px" } }),
        c3: Look.make({ paddingInline: { rest: "44px", [Cond.hover]: "45px" } }),
        c4: Look.make({ paddingInline: { rest: "45px", [Cond.hover]: "46px" } }),
        c5: Look.make({ paddingInline: { rest: "46px", [Cond.hover]: "41px" } }),
      },
      "c0",
    ),
    v5: Recipe.withDefault(
      {
        c0: Look.make({ paddingBlock: { rest: "51px", [Cond.hover]: "52px" } }),
        c1: Look.make({ paddingBlock: { rest: "52px", [Cond.hover]: "53px" } }),
        c2: Look.make({ paddingBlock: { rest: "53px", [Cond.hover]: "54px" } }),
        c3: Look.make({ paddingBlock: { rest: "54px", [Cond.hover]: "55px" } }),
        c4: Look.make({ paddingBlock: { rest: "55px", [Cond.hover]: "56px" } }),
        c5: Look.make({ paddingBlock: { rest: "56px", [Cond.hover]: "51px" } }),
      },
      "c0",
    ),
    v6: Recipe.withDefault(
      {
        c0: Look.make({ opacity: { rest: 0.61, [Cond.hover]: 0.62 } }),
        c1: Look.make({ opacity: { rest: 0.62, [Cond.hover]: 0.63 } }),
        c2: Look.make({ opacity: { rest: 0.63, [Cond.hover]: 0.64 } }),
        c3: Look.make({ opacity: { rest: 0.64, [Cond.hover]: 0.65 } }),
        c4: Look.make({ opacity: { rest: 0.65, [Cond.hover]: 0.66 } }),
        c5: Look.make({ opacity: { rest: 0.66, [Cond.hover]: 0.61 } }),
      },
      "c0",
    ),
    v7: Recipe.withDefault(
      {
        c0: Look.make({ zIndex: { rest: 70, [Cond.hover]: 71 } }),
        c1: Look.make({ zIndex: { rest: 71, [Cond.hover]: 72 } }),
        c2: Look.make({ zIndex: { rest: 72, [Cond.hover]: 73 } }),
        c3: Look.make({ zIndex: { rest: 73, [Cond.hover]: 74 } }),
        c4: Look.make({ zIndex: { rest: 74, [Cond.hover]: 75 } }),
        c5: Look.make({ zIndex: { rest: 75, [Cond.hover]: 70 } }),
      },
      "c0",
    ),
  },
  compound: {
    k0: {
      when: { v0: "c1" },
      by: "v1",
      looks: {
        c0: Look.make({ color: "#909", rowGap: "1px" }),
        c1: Look.make({ color: "#919", rowGap: "2px" }),
        c2: Look.make({ color: "#929", rowGap: "3px" }),
        c3: Look.make({ color: "#939", rowGap: "4px" }),
        c4: Look.make({ color: "#949", rowGap: "5px" }),
        c5: Look.make({ color: "#959", rowGap: "6px" }),
      },
    },
    k1: {
      when: { v1: "c1" },
      by: "v2",
      looks: {
        c0: Look.make({ backgroundColor: "#909", columnGap: "11px" }),
        c1: Look.make({ backgroundColor: "#919", columnGap: "12px" }),
        c2: Look.make({ backgroundColor: "#929", columnGap: "13px" }),
        c3: Look.make({ backgroundColor: "#939", columnGap: "14px" }),
        c4: Look.make({ backgroundColor: "#949", columnGap: "15px" }),
        c5: Look.make({ backgroundColor: "#959", columnGap: "16px" }),
      },
    },
    k2: {
      when: { v2: "c1" },
      by: "v3",
      looks: {
        c0: Look.make({ inlineSize: "91px", minInlineSize: "21px" }),
        c1: Look.make({ inlineSize: "92px", minInlineSize: "22px" }),
        c2: Look.make({ inlineSize: "93px", minInlineSize: "23px" }),
        c3: Look.make({ inlineSize: "94px", minInlineSize: "24px" }),
        c4: Look.make({ inlineSize: "95px", minInlineSize: "25px" }),
        c5: Look.make({ inlineSize: "96px", minInlineSize: "26px" }),
      },
    },
    k3: {
      when: { v3: "c1" },
      by: "v4",
      looks: {
        c0: Look.make({ blockSize: "91px", minBlockSize: "31px" }),
        c1: Look.make({ blockSize: "92px", minBlockSize: "32px" }),
        c2: Look.make({ blockSize: "93px", minBlockSize: "33px" }),
        c3: Look.make({ blockSize: "94px", minBlockSize: "34px" }),
        c4: Look.make({ blockSize: "95px", minBlockSize: "35px" }),
        c5: Look.make({ blockSize: "96px", minBlockSize: "36px" }),
      },
    },
    k4: {
      when: { v4: "c1" },
      by: "v5",
      looks: {
        c0: Look.make({ paddingInline: "91px", maxInlineSize: "41px" }),
        c1: Look.make({ paddingInline: "92px", maxInlineSize: "42px" }),
        c2: Look.make({ paddingInline: "93px", maxInlineSize: "43px" }),
        c3: Look.make({ paddingInline: "94px", maxInlineSize: "44px" }),
        c4: Look.make({ paddingInline: "95px", maxInlineSize: "45px" }),
        c5: Look.make({ paddingInline: "96px", maxInlineSize: "46px" }),
      },
    },
    k5: {
      when: { v5: "c1" },
      by: "v6",
      looks: {
        c0: Look.make({ paddingBlock: "91px", maxBlockSize: "51px" }),
        c1: Look.make({ paddingBlock: "92px", maxBlockSize: "52px" }),
        c2: Look.make({ paddingBlock: "93px", maxBlockSize: "53px" }),
        c3: Look.make({ paddingBlock: "94px", maxBlockSize: "54px" }),
        c4: Look.make({ paddingBlock: "95px", maxBlockSize: "55px" }),
        c5: Look.make({ paddingBlock: "96px", maxBlockSize: "56px" }),
      },
    },
  },
});

export type BigProps = Recipe.Props<typeof big>;

export type BigDrawn = Recipe.Drawn<typeof big, { v0: "c1"; v1: "c2" }>;

declare const drawn: BigDrawn;

/** Three fields of what is drawn, read so that the checker resolves each. */
export const read = [drawn.color, drawn.backgroundColor, drawn.inlineSize] as const;
