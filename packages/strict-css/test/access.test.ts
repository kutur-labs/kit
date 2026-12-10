// What a reader is owed, when a style module runs: the programs test/types/access.ts refuses in
// the types are refused here behind a cast, with the sentence an author reads, and the programs
// that answer them are taken.
import { beforeEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

const content = untyped(Css.content);

beforeEach(fresh);

const slide = () => Look.keyframes({ from: { translate: "0px" }, to: { translate: "8px" } });

const fade = () => Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

describe("generated content", () => {
  it("refuses text at the key, and content of text, an image or a resource with no alt", () => {
    expect(thrown(() => make({ "::before": { content: Css.str("★ New") } }))).toBe(
      'InvalidValue Look.make: ::before.content: "★ New" is not taken. Generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none.',
    );

    const refused =
      'InvalidValue Css.content: content with text, an image or a resource and no alt is not taken. Generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none.';

    expect(thrown(() => content([Css.str("★ New")]))).toBe(refused);
    expect(thrown(() => content([Css.url("/star.svg")]))).toBe(refused);
    expect(thrown(() => content([Css.str("x")], {}))).toBe(refused);
  });

  it("takes the empty string, content with its alt, a counter, and a marker's own text", () => {
    const looks = [
      Look.make({ "::before": { content: Css.str("") } }),
      Look.make({ "::before": { content: Css.content([Css.str("★ New")], { alt: "" }) } }),
      Look.make({ "::after": { content: Css.content([Css.str("*")], { alt: "required" }) } }),
      Look.make({ "::before": { content: Css.content([Css.counter(Css.ident("step"))]) } }),
      Look.make({ "::marker": { content: Css.str("–") } }),
    ];

    const css = Sheet.css(...looks);

    expect(css).toContain('content:"★ New"/""');
    expect(css).toContain('content:"*"/"required"');
    expect(css).toContain('::marker{content:"–"}');
  });
});

describe("motion under reduced motion", () => {
  it("refuses keyframes that move with no answer, an answer that moves, and another branch's", () => {
    const moving = slide();

    expect(thrown(() => make({ animationName: moving }))).toBe(
      'InvalidValue Look.make: animationName: keyframes that move translate in the branch "rest" is not taken. Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
    );
    expect(
      thrown(() => make({ animationName: { rest: moving, [Cond.reducedMotion]: moving } })),
    ).toMatch(
      /^InvalidValue Look\.make: animationName: keyframes that move translate in the branch "rest"/,
    );
    expect(
      thrown(() =>
        make({
          animationName: {
            rest: moving,
            [Cond.and(Cond.hover, Cond.reducedMotion)]: "none",
          },
        }),
      ),
    ).toMatch(/in the branch "rest" is not taken/);
    expect(thrown(() => make({ animationName: Css.list(fade(), moving) }))).toMatch(
      /keyframes that move translate in the branch "rest"/,
    );
    expect(thrown(() => make({ "::before": { animationName: moving } }))).toMatch(
      /^InvalidValue Look\.make: ::before\.animationName: keyframes that move translate/,
    );
  });

  it("takes an answer that fades or stops, a branch that excludes reduced motion, and colors", () => {
    const moving = slide();
    const tint = Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

    expect(() => [
      Look.make({ animationName: { rest: moving, [Cond.reducedMotion]: fade() } }),
      Look.make({ animationName: { [Cond.not(Cond.reducedMotion)]: moving } }),
      Look.make({ animationName: { rest: moving, [Cond.reducedMotion]: "none" } }),
      Look.make({
        animationName: {
          rest: Css.list(fade(), moving),
          [Cond.reducedMotion]: Css.list(fade(), "none"),
        },
      }),
      Look.make({ animationName: Css.list(fade(), tint) }),
      Look.make({
        animationName: {
          rest: "none",
          [Cond.hover]: { rest: moving, [Cond.reducedMotion]: "none" },
        },
      }),
    ]).not.toThrow();
  });

  it("refuses smooth scrolling with no answer, and takes one keyed or answered", () => {
    expect(thrown(() => make({ scrollBehavior: "smooth" }))).toBe(
      'InvalidValue Look.make: scrollBehavior: "smooth" in the branch "rest" is not taken. It is "smooth" under prefers-reduced-motion too: no engine scrolls at once there. Key it with Cond.not(Cond.reducedMotion), or give [Cond.reducedMotion]: "auto".',
    );
    expect(
      thrown(() => make({ scrollBehavior: { rest: "smooth", [Cond.reducedMotion]: "smooth" } })),
    ).toMatch(/"smooth" in the branch "rest" is not taken/);
    expect(() => [
      Look.make({ scrollBehavior: { [Cond.not(Cond.reducedMotion)]: "smooth" } }),
      Look.make({ scrollBehavior: { rest: "smooth", [Cond.reducedMotion]: "auto" } }),
    ]).not.toThrow();
  });
});

describe("colors under forced colors", () => {
  const forced = Cond.forcedColors;

  const tokens = () =>
    Token.vars("accessRun", {
      ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
      muted: "#666666",
    });

  it("refuses a color, a token that does not answer, and transparent where it is no fill", () => {
    const { muted } = tokens();

    const tail =
      'is not taken. It is no system color. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user\'s colors. Write Css.system("…"), currentColor, or a token that answers forced colors.';

    expect(thrown(() => make({ backgroundColor: { rest: "#ffffff", [forced]: "#000000" } }))).toBe(
      `InvalidValue Look.make: backgroundColor: #000 in the branch "@forced-colors" ${tail}`,
    );
    expect(thrown(() => make({ color: { rest: "#000000", [forced]: muted } }))).toBe(
      `InvalidValue Look.make: color: accessRun.muted in the branch "@forced-colors" ${tail}`,
    );
    expect(thrown(() => make({ outlineColor: { rest: "#000000", [forced]: "transparent" } }))).toBe(
      `InvalidValue Look.make: outlineColor: transparent in the branch "@forced-colors" ${tail}`,
    );
    expect(
      thrown(() =>
        make({
          color: {
            rest: "#000000",
            [forced]: { rest: Css.system("CanvasText"), [Cond.hover]: "#111111" },
          },
        }),
      ),
    ).toBe(`InvalidValue Look.make: color: #111 in the branch ":hover&@forced-colors" ${tail}`);
  });

  it("takes a system color, currentColor, transparent fill, and a token that answers", () => {
    const { ink, muted } = tokens();
    const follows = Token.vars("accessFollows", { ink });

    expect(() => [
      Look.make({ backgroundColor: { rest: "#ffffff", [forced]: Css.system("Canvas") } }),
      Look.make({ color: { rest: muted, [forced]: ink } }),
      Look.make({ color: { rest: muted, [forced]: follows.ink } }),
      Look.make({ color: { rest: "#000000", [forced]: "currentColor" } }),
      Look.make({ backgroundColor: { rest: "#ffffff", [forced]: "transparent" } }),
      Look.make({ color: { rest: "#000000", [Cond.not(forced)]: "#111111" } }),
    ]).not.toThrow();
  });
});

describe("an element shown under the pointer", () => {
  const row = Cond.mark("accessRunRow");
  const pointed = Cond.and(Cond.within(row, Cond.hover), Cond.hoverable);

  const refused =
    "is not taken. A keyboard never shows it, and a device that cannot hover never does. Give it the same value under a focus condition of the same element ([Cond.focusWithin]) and under [Cond.not(Cond.hoverable)].";

  it("refuses it shown under hover alone, or not where a device cannot hover", () => {
    expect(thrown(() => make({ opacity: { rest: 0, [pointed]: 1 } }))).toBe(
      `InvalidValue Look.make: opacity: the key "opacity" shown under :hover alone ${refused}`,
    );
    expect(
      thrown(() =>
        make({ opacity: { rest: 0, [pointed]: 1, [Cond.within(row, Cond.focusWithin)]: 1 } }),
      ),
    ).toBe(
      `InvalidValue Look.make: opacity: the key "opacity" shown under :hover alone ${refused}`,
    );
    expect(
      thrown(() =>
        make({
          visibility: {
            rest: "hidden",
            [pointed]: "visible",
            [Cond.focusWithin]: "visible",
            [Cond.not(Cond.hoverable)]: "visible",
          },
        }),
      ),
    ).toBe(
      `InvalidValue Look.make: visibility: the key "visibility" shown under :hover alone ${refused}`,
    );
  });

  it("takes it shown under focus and where a device cannot hover, and a dim under hover", () => {
    expect(() => [
      Look.make({
        opacity: {
          rest: 0,
          [pointed]: 1,
          [Cond.within(row, Cond.focusWithin)]: 1,
          [Cond.not(Cond.hoverable)]: 1,
        },
      }),
      Look.make({ opacity: { rest: 1, [Cond.and(Cond.hover, Cond.hoverable)]: 0.5 } }),
    ]).not.toThrow();
  });
});

describe("text that zoom doubles", () => {
  it("refuses a size of the viewport or a container alone, and takes one with a rem term", () => {
    expect(thrown(() => make({ fontSize: "4vw" }))).toBe(
      'InvalidValue Look.make: fontSize: 4vw is not taken. It keeps its size when the page is zoomed: add a rem or em term so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw").',
    );
    expect(
      thrown(() => make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "3cqi" } })),
    ).toMatch(/^InvalidValue Look\.make: fontSize: 3cqi is not taken\./);
    expect(() => [
      Look.make({ fontSize: Css.plus("1rem", "1vw") }),
      Look.make({ fontSize: "1.25rem" }),
    ]).not.toThrow();
  });
});

describe("a theme of a token that answers forced colors", () => {
  const forced = Cond.forcedColors;
  const theme = untyped(Token.theme);

  it("refuses a value with no answer there, and a token with none", () => {
    const tokens = Token.vars("accessThemed", {
      accent: { rest: "#0068d6", [forced]: Css.system("Highlight") },
      muted: "#666666",
    });

    const refused =
      "InvalidValue Token.theme: accessThemed.accent: a value with no answer to forced colors is not taken. accessThemed.accent answers forced colors in its default: an element under this theme with forced-color-adjust: none draws the theme's value in place of the user's colors. Give it a branch [Cond.forcedColors] with a system color, or a token that answers forced colors.";

    expect(thrown(() => theme(tokens, { accent: "#ff00aa" }))).toBe(refused);
    expect(thrown(() => theme(tokens, { accent: tokens.muted }))).toBe(refused);
    expect(
      thrown(() =>
        theme(tokens, { accent: { rest: "#ff00aa", [Cond.hover]: Css.system("Highlight") } }),
      ),
    ).toBe(refused);
  });

  it("takes a value that answers, a token that does, and any value of a token that does not", () => {
    const tokens = Token.vars("accessThemedToo", {
      accent: { rest: "#0068d6", [forced]: Css.system("Highlight") },
      muted: "#666666",
    });

    const follows = Token.vars("accessThemedFollows", { accent: tokens.accent });

    expect(() => [
      Token.theme(tokens, { accent: { rest: "#ff00aa", [forced]: Css.system("Highlight") } }),
      Token.theme(tokens, { accent: follows.accent }),
      Token.theme(tokens, { accent: Css.system("Highlight") }),
      Token.theme(tokens, { muted: "#ff00aa" }),
    ]).not.toThrow();
  });
});
