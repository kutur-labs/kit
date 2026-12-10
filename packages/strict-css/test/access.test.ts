// What a reader is owed, when a style module runs: the programs test/types/access.ts refuses in
// the types are refused here behind a cast, with the sentence an author reads, and the programs
// that answer them are taken.
import { beforeEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import { framed } from "../src/internal/value.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

// S4: a look's opacity is a number; a decor's is any, and is held to what hides the same.
const decor = untyped(Surface.decor);

const inDecor = (said: string): string => said.replace("Look.make", "Surface.decor");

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

  it("refuses an attribute's text with no alt, and any piece but quiet text on the key", () => {
    expect(thrown(() => content([Css.attr("data-label")]))).toBe(
      'InvalidValue Css.content: content with text, an image or a resource and no alt is not taken. Generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none.',
    );
    expect(thrown(() => content([Css.str(""), Css.attr("data-label")]))).toMatch(
      /^InvalidValue Css\.content: content with text/,
    );

    const onKey =
      "is not taken. An image, a resource, the text of an attribute, a counter and a quotation mark are written through Css.content(parts), with { alt } for what a screen reader reads in place of an image, a resource or an attribute's text.";

    expect(thrown(() => make({ "::before": { content: Css.url("/a.svg") } }))).toBe(
      `InvalidValue Look.make: ::before.content: a value of the kind url ${onKey}`,
    );
    expect(
      thrown(() =>
        make({ "::before": { content: Css.linearGradient("right", "#000000", "#ffffff") } }),
      ),
    ).toBe(`InvalidValue Look.make: ::before.content: a value of the kind image ${onKey}`);
    expect(
      thrown(() => make({ "::before": { content: Css.imageSet([Css.url("/a.svg"), "1x"]) } })),
    ).toBe(`InvalidValue Look.make: ::before.content: a value of the kind image ${onKey}`);
    expect(thrown(() => make({ content: Css.attr("data-label") }))).toBe(
      `InvalidValue Look.make: content: a value of the kind string ${onKey}`,
    );
    expect(thrown(() => make({ "::before": { content: Css.counter(Css.ident("step")) } }))).toBe(
      `InvalidValue Look.make: ::before.content: a value of the kind string ${onKey}`,
    );
    expect(thrown(() => make({ "::before": { content: "open-quote" } }))).toBe(
      `InvalidValue Look.make: ::before.content: "open-quote" ${onKey}`,
    );
  });

  it("takes the empty string, content with its alt, a counter, and a marker's own text", () => {
    const looks = [
      Look.make({ "::before": { content: Css.str("") } }),
      Look.make({ "::before": { content: Css.str(" ") } }),
      Look.make({
        "::before": { content: Css.content([Css.counter(Css.ident("step")), Css.str(". ")]) },
      }),
      Look.make({ "::before": { content: Css.content(["open-quote"]) } }),
      Look.make({ "::before": { content: Css.content([Css.attr("data-label")], { alt: "" }) } }),
      Look.make({ "::before": { content: "none" } }),
      Look.make({ "::before": { content: Css.content([Css.str("★ New")], { alt: "" }) } }),
      Look.make({ "::after": { content: Css.content([Css.str("*")], { alt: "required" }) } }),
      Look.make({ "::before": { content: Css.content([Css.counter(Css.ident("step"))]) } }),
      Look.make({ "::marker": { content: Css.str("–") } }),
    ];

    const css = Sheet.css(...looks);

    expect(css).toContain('content:"★ New"/""');
    expect(css).toContain('content:"*"/"required"');
    expect(css).toContain('::marker{content:"–"}');
    expect(css).toContain('content:counter(step) ". "');
    expect(css).toContain('content:attr(data-label)/""');
  });
});

describe("quotation marks", () => {
  const quotes = untyped(Css.quotes);

  it("refuses a mark that says something, which open-quote draws with nothing in its place", () => {
    const said = (mark: string) =>
      `InvalidValue Css.quotes: ${JSON.stringify(mark)} is not taken. It says something, which a screen reader reads at each quotation with nothing in its place: a quotation mark is punctuation, as "«" and "»".`;

    expect(thrown(() => quotes(["Warning: ", "!"]))).toBe(said("Warning: "));
    expect(thrown(() => quotes(["«", "»"], ["(see ", ")"]))).toBe(said("(see "));
    expect(() => Css.quotes(["«\u00a0", "\u00a0»"], ["“", "”"])).not.toThrow();
  });
});

describe("motion under reduced motion", () => {
  it("refuses keyframes that move with no answer, an answer that moves, and another branch's", () => {
    const moving = slide();

    expect(thrown(() => make({ animationName: moving }))).toBe(
      'InvalidValue Look.make: animationName: keyframes that move translate in the branch "rest" is not taken. Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch of its conditions and [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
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

  it("reads keyframes made before the store was emptied, and refuses ones no store holds", () => {
    const moving = slide();

    fresh();

    expect(thrown(() => make({ animationName: moving }))).toMatch(
      /^InvalidValue Look\.make: animationName: keyframes that move translate in the branch "rest"/,
    );
    expect(thrown(() => make({ animationName: framed("forged") }))).toMatch(
      /keyframes that move what keyframes the build does not hold animate in the branch "rest"/,
    );
  });

  it("names the branch that moves, which its answer is of", () => {
    expect(thrown(() => make({ animationName: { rest: "none", [Cond.hover]: slide() } }))).toBe(
      'InvalidValue Look.make: animationName: keyframes that move translate in the branch ":hover" is not taken. Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch of its conditions and [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
    );
  });

  it("refuses keyframes that move in a part of a view transition, and takes a fade", () => {
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessRunHero", {
          group: { animationName: { [Cond.reducedMotion]: "none" } },
          old: { animationName: slide() },
        }),
      ),
    ).toBe(
      'InvalidValue ViewTransition.make: old.animationName: keyframes that move translate in the branch "rest" is not taken. Nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch of its conditions and [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion).',
    );
    expect(() =>
      ViewTransition.make("accessRunAnswered", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
        old: { animationName: { rest: slide(), [Cond.reducedMotion]: fade() } },
      }),
    ).not.toThrow();
    expect(() =>
      ViewTransition.make("accessRunFade", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
        old: { animationName: fade() },
      }),
    ).not.toThrow();
  });

  it("refuses a view transition whose group says nothing under reduced motion", () => {
    const groupMoves =
      'The browser moves the group of a view transition (transform, width, height) under prefers-reduced-motion too, and no engine stops it there: give group: { animationName: { [Cond.reducedMotion]: "none" } }; the old and new snapshots still cross-fade.';

    expect(thrown(() => untyped(ViewTransition.make)("accessRunBare"))).toBe(
      `InvalidValue ViewTransition.make: group: no group is not taken. ${groupMoves}`,
    );
    expect(
      thrown(() =>
        untyped(ViewTransition.exposed)("accessRunSilent", { group: { animationDuration: "1s" } }),
      ),
    ).toBe(
      `InvalidValue ViewTransition.exposed: group: no animationName under prefers-reduced-motion is not taken. ${groupMoves}`,
    );
    // Keyframes that move outside reduced motion alone leave the browser's animation there.
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessRunOutside", {
          group: { animationName: { [Cond.not(Cond.reducedMotion)]: slide() } },
        }),
      ),
    ).toBe(
      `InvalidValue ViewTransition.make: group: no animationName under prefers-reduced-motion is not taken. ${groupMoves}`,
    );
    expect(() => [
      ViewTransition.make("accessRunStill", { group: { animationName: "none" } }),
      ViewTransition.makeClass("accessRunClass", { group: { animationDuration: "1s" } }),
    ]).not.toThrow();
    // A branch of a state holds nowhere in the document's part.
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessRunHover", {
          group: { animationName: { [Cond.hover]: "none" } },
        }),
      ),
    ).toMatch(
      /^InvalidValue ViewTransition\.make: group\.animationName: the branch ":hover" is not taken/,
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
      "is not taken. It is no system color of the user's palette. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user's colors. Write Css.system(\"…\"), currentColor, or a token that answers forced colors.";

    expect(thrown(() => make({ caretColor: { rest: "#ffffff", [forced]: "#000000" } }))).toBe(
      `InvalidValue Look.make: caretColor: #000 in the branch "@forced-colors" ${tail}`,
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
      Surface.decor({ fill: { rest: "#ffffff", [forced]: Css.system("Canvas") } }),
      Look.make({ color: { rest: muted, [forced]: ink } }),
      Look.make({ color: { rest: muted, [forced]: follows.ink } }),
      Look.make({ color: { rest: "#000000", [forced]: "currentColor" } }),
      Surface.decor({ fill: { rest: "#ffffff", [forced]: "transparent" } }),
      Look.make({ color: { rest: "#000000", [Cond.not(forced)]: "#111111" } }),
    ]).not.toThrow();
  });

  const tail =
    "is not taken. It is no system color of the user's palette. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user's colors. Write Css.system(\"…\"), currentColor, or a token that answers forced colors.";

  it("holds every key of a color, and a branch under forced colors and more", () => {
    for (const key of ["WebkitTextFillColor", "textEmphasisColor", "stopColor", "floodColor"]) {
      expect(thrown(() => make({ [key]: { rest: "#000000", [forced]: "#777777" } }))).toBe(
        `InvalidValue Look.make: ${key}: #777 in the branch "@forced-colors" ${tail}`,
      );
    }

    expect(
      thrown(() =>
        make({ scrollbarColor: { rest: "auto", [forced]: Css.seq("#000000", "#ffffff") } }),
      ),
    ).toMatch(
      /^InvalidValue Look\.make: scrollbarColor: a composed color in the branch "@forced-colors"/,
    );
    expect(
      thrown(() =>
        make({ color: { rest: "#000000", [Cond.and(forced, Cond.moreContrast)]: "#ff00aa" } }),
      ),
    ).toBe(
      `InvalidValue Look.make: color: #f0a in the branch "@contrast-more&@forced-colors" ${tail}`,
    );
    expect(() => [
      Look.make({
        scrollbarColor: {
          rest: Css.seq("#000000", "#ffffff"),
          [forced]: Css.seq(Css.system("CanvasText"), Css.system("Canvas")),
        },
      }),
      Look.make({ scrollbarColor: { rest: Css.seq("#000000", "#ffffff"), [forced]: "auto" } }),
    ]).not.toThrow();
  });

  // Chromium and Firefox paint the fill of text in the user's colors under forced colors
  // (test/built/forced.test.ts), so a fill outside a branch under them is the author's to choose.
  it("takes the fill of text outside forced colors, which forced colors replace", () => {
    expect(() => [
      Look.make({ WebkitTextFillColor: "#ffffff" }),
      Look.make({ WebkitTextFillColor: { rest: "#ffffff", [Cond.not(forced)]: "#123456" } }),
    ]).not.toThrow();
  });

  it("refuses a shadow or a gradient under forced colors, and takes none", () => {
    const sentence = (key: string) =>
      `InvalidValue Look.make: ${key}: a value with a color in the branch "@forced-colors" is not taken. Under forced colors its color ignores the user's, or forced colors drop it: write "none" there, or a value with no color.`;

    expect(
      thrown(() =>
        make({
          textShadow: { rest: "none", [forced]: Css.textShadow({ y: "1px", color: "#111111" }) },
        }),
      ),
    ).toBe(sentence("textShadow"));
    expect(
      thrown(() =>
        make({ boxShadow: { rest: "none", [forced]: Css.shadow({ y: "1px", color: "#111111" }) } }),
      ),
    ).toBe(sentence("boxShadow"));
    expect(
      thrown(() =>
        make({
          listStyleImage: {
            rest: "none",
            [forced]: Css.linearGradient("bottom", "#111111", "#222222"),
          },
        }),
      ),
    ).toBe(sentence("listStyleImage"));
    expect(() =>
      Look.make({
        boxShadow: { rest: Css.shadow({ y: "1px", color: "#111111" }), [forced]: "none" },
      }),
    ).not.toThrow();
  });

  it("holds a token's default and Css.when as a look's branch, and takes a system color", () => {
    const vars = untyped(Token.vars);

    expect(
      thrown(() => vars("accessRunHex", { ink: { rest: "#000000", [forced]: "#123456" } })),
    ).toBe(
      `InvalidValue Token.vars: accessRunHex.ink: #123456 in the branch "@forced-colors" ${tail}`,
    );
    expect(
      thrown(() =>
        vars("accessRunMore", {
          ink: {
            rest: "#171717",
            [forced]: Css.system("CanvasText"),
            [Cond.and(forced, Cond.moreContrast)]: "#ff00aa",
          },
        }),
      ),
    ).toBe(
      `InvalidValue Token.vars: accessRunMore.ink: #f0a in the branch "@contrast-more&@forced-colors" ${tail}`,
    );
    expect(thrown(() => make({ color: untyped(Css.when)([[forced, "#000000"]], "#ffffff") }))).toBe(
      'InvalidValue Css.when: a color in the branch "@forced-colors" is not taken. A color under forced colors is the user\'s own: Css.system("…"), currentColor, or a token that answers forced colors. With forced-color-adjust: auto the browser replaces another, and with none it ignores the user\'s colors.',
    );

    const own = Token.vars("accessRunOwn", { canvas: Css.system("Canvas"), ink: "currentColor" });

    // Mark, SelectedItem and AccentColor with their texts keep one color in every palette.
    for (const [key, name] of [
      ["caretColor", "Mark"],
      ["color", "SelectedItemText"],
      ["caretColor", "AccentColor"],
    ] as const) {
      expect(thrown(() => make({ [key]: { rest: "#ffffff", [forced]: Css.system(name) } }))).toBe(
        `InvalidValue Look.make: ${key}: ${name} in the branch "@forced-colors" ${tail}`,
      );
    }

    const unforced = Token.vars("accessRunUnforced", {
      canvas: { rest: Css.system("Canvas"), [Cond.not(forced)]: "#ffffff" },
    });

    // Under forced-color-adjust none, Chromium draws the parent's author colors through a wide
    // keyword, and black on a dark palette's Canvas through `initial`.
    for (const word of ["inherit", "unset", "revert", "initial"]) {
      expect(thrown(() => make({ color: { rest: "#333333", [forced]: word } }))).toBe(
        `InvalidValue Look.make: color: ${word} in the branch "@forced-colors" ${tail}`,
      );
    }

    expect(() => [
      Surface.decor({ fill: { rest: "#ffffff", [forced]: unforced.canvas } }),
      Surface.decor({ fill: { rest: "#ffffff", [forced]: Css.system("Highlight") } }),
      Look.make({ color: { rest: "#000000", [forced]: Css.system("VisitedText") } }),
      Surface.decor({ fill: { rest: "#ffffff", [forced]: own.canvas } }),
      Look.make({ color: { rest: "#000000", [forced]: own.ink } }),
      Look.make({ color: Css.when([[forced, Css.system("CanvasText")]], "#ffffff") }),
    ]).not.toThrow();
  });
});

describe("a color by color scheme", () => {
  it("refuses a value with a color under the system's scheme, and takes one with light-dark()", () => {
    const sentence = (key: string, branch: string) =>
      `InvalidValue Look.make: ${key}: a value with a color in the branch "${branch}" is not taken. A color by color scheme is Css.lightDark(light, dark) inside it, which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.`;

    expect(
      thrown(() =>
        make({
          boxShadow: { rest: "none", [Cond.dark]: Css.shadow({ y: "1px", color: "#ffffff" }) },
        }),
      ),
    ).toBe(sentence("boxShadow", "@dark"));
    expect(
      thrown(() =>
        make({
          maskImage: {
            rest: "none",
            [Cond.not(Cond.dark)]: Css.linearGradient("bottom", "#000000", "#111111"),
          },
        }),
      ),
    ).toBe(sentence("maskImage", "!@dark"));
    expect(
      thrown(() =>
        make({
          filter: {
            rest: "none",
            [Cond.dark]: Css.filter({ dropShadow: { y: "1px", color: "#000000" } }),
          },
        }),
      ),
    ).toBe(sentence("filter", "@dark"));
    expect(() => [
      Look.make({
        boxShadow: Css.shadow({ y: "1px", color: Css.lightDark("#000000", "#ffffff") }),
      }),
      Surface.decor({ filter: { rest: "none", [Cond.dark]: Css.filter({ blur: "1px" }) } }),
    ]).not.toThrow();
  });

  it("refuses a sequence of colors by the system's scheme, as a scrollbar's", () => {
    expect(
      thrown(() =>
        make({ scrollbarColor: { rest: "auto", [Cond.dark]: Css.seq("#ffffff", "#000000") } }),
      ),
    ).toBe(
      `InvalidValue Look.make: scrollbarColor: a color in the branch "@dark" is not taken. A color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.`,
    );
    expect(() =>
      Look.make({ scrollbarColor: Css.seq(Css.lightDark("#000000", "#ffffff"), "transparent") }),
    ).not.toThrow();
  });
});

describe("what keyframes draw", () => {
  const forced = Cond.forcedColors;

  const keyframes = untyped(Look.keyframes);

  const tint = () => Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

  it("holds generated text and a text size in a frame as on the key", () => {
    expect(
      thrown(() => keyframes({ from: { content: Css.str("") }, to: { content: Css.str("New") } })),
    ).toBe(
      'InvalidValue Look.keyframes: to: content: "New" is not taken. Generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none.',
    );
    expect(thrown(() => keyframes({ from: { fontSize: "1rem" }, to: { fontSize: "4vw" } }))).toBe(
      'InvalidValue Look.keyframes: to: fontSize: 4vw is not taken. It keeps its size when the page is zoomed, or shrinks: add a rem or em term, and subtract none, so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw"). In min(), max(), clamp() and random(), add it to each term that can be chosen.',
    );
    expect(() => [
      Look.keyframes({ from: { content: Css.str("") }, to: { content: "none" } }),
      Look.keyframes({ from: { fontSize: "1rem" }, to: { fontSize: Css.plus("1rem", "4vw") } }),
    ]).not.toThrow();
  });

  it("refuses keyframes of a color by the system's scheme, or under forced colors", () => {
    const glow = Look.keyframes({
      from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
      to: { boxShadow: Css.shadow({ spread: "2px", color: "#000000" }) },
    });

    const scheme = (branch: string) =>
      `InvalidValue Look.make: animationName: keyframes of a color in the branch "${branch}" is not taken. Cond.dark follows the system's setting alone, and a region of the page can set another colorScheme. Animate Css.lightDark(light, dark) in keyframes keyed by no scheme, which follows colorScheme.`;

    expect(thrown(() => make({ animationName: { rest: "none", [Cond.dark]: tint() } }))).toBe(
      scheme("@dark"),
    );
    expect(
      thrown(() => make({ animationName: { rest: "none", [Cond.not(Cond.dark)]: tint() } })),
    ).toBe(scheme("!@dark"));
    expect(thrown(() => make({ animationName: { rest: "none", [Cond.dark]: glow } }))).toBe(
      scheme("@dark"),
    );
    expect(
      thrown(() => make({ animationName: { rest: "none", [forced]: Css.list(fade(), tint()) } })),
    ).toBe(
      `InvalidValue Look.make: animationName: keyframes of a color in the branch "@forced-colors" is not taken. Under forced colors they draw their colors over the user's: write "none" there, or keyframes of no color.`,
    );
    expect(() => [
      Look.make({ animationName: { rest: tint(), [forced]: "none" } }),
      Look.make({ animationName: { rest: "none", [Cond.dark]: fade() } }),
    ]).not.toThrow();
  });

  it("takes keyframes of the fill of text, which forced colors replace", () => {
    const fill = () =>
      Look.keyframes({
        from: { WebkitTextFillColor: "#000000" },
        to: { WebkitTextFillColor: "#ffffff" },
      });

    expect(() => Look.make({ animationName: fill() })).not.toThrow();
  });
});

describe("an element shown under the pointer", () => {
  const row = Cond.mark("accessRunRow");
  const pointed = Cond.and(Cond.within(row, Cond.hover), Cond.hoverable);
  const own = Cond.and(Cond.hover, Cond.hoverable);

  // The sentence names what is missing: a focus, a device that cannot hover, or both.
  const answered = (key: string, branch: string, answer: string) =>
    `InvalidValue Look.make: ${key}: the key "${key}", hidden in the branch "${branch}" and shown under :hover alone is not taken. A keyboard and a device that cannot hover never give it: show it too in a branch of the hidden one's conditions and ${answer}.`;

  const refused = (key: string, branch: string, focus: string) =>
    answered(key, branch, `${focus}, and in one of them and [Cond.not(Cond.hoverable)]`);

  const mark = "Cond.within(mark, Cond.focusWithin)";

  it("refuses it shown under hover alone, or not where a device cannot hover", () => {
    expect(thrown(() => make({ opacity: { rest: 0, [pointed]: 1 } }))).toBe(
      refused("opacity", "rest", mark),
    );
    expect(thrown(() => make({ opacity: { rest: 0, [own]: 1 } }))).toBe(
      refused("opacity", "rest", "[Cond.focusWithin]"),
    );
    expect(
      thrown(() =>
        make({ opacity: { rest: 0, [pointed]: 1, [Cond.within(row, Cond.focusWithin)]: 1 } }),
      ),
    ).toBe(answered("opacity", "rest", "[Cond.not(Cond.hoverable)]"));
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
    ).toBe(answered("visibility", "rest", mark));
  });

  it("refuses a hidden element shown under its own hover, which it never takes", () => {
    expect(
      thrown(() =>
        make({
          display: {
            rest: "none",
            [own]: "block",
            [Cond.focusVisible]: "block",
            [Cond.not(Cond.hoverable)]: "block",
          },
        }),
      ),
    ).toBe(
      'InvalidValue Look.make: display: the key "display", hidden in the branch "rest" and shown under its own :hover is not taken. An element hidden so takes no pointer and no focus, so it is never shown. Show it under the pointer on a mark around it, Cond.within(mark, Cond.hover), and under Cond.within(mark, Cond.focusWithin).',
    );
  });

  it("reads every value that hides, in every key that hides, in every branch", () => {
    expect(thrown(() => make({ maxBlockSize: { rest: "0rem", [pointed]: "none" } }))).toBe(
      refused("maxBlockSize", "rest", mark),
    );
    expect(thrown(() => make({ maxBlockSize: { rest: "0px", [pointed]: "none" } }))).toBe(
      refused("maxBlockSize", "rest", mark),
    );
    expect(thrown(() => make({ opacity: { rest: 0.01, [pointed]: 1 } }))).toBe(
      refused("opacity", "rest", mark),
    );
    expect(thrown(() => decor({ opacity: { rest: "0%", [pointed]: 1 } }))).toBe(
      inDecor(refused("opacity", "rest", mark)),
    );
    expect(thrown(() => make({ scale: { rest: 0, [pointed]: 1 } }))).toBe(
      refused("scale", "rest", mark),
    );
    expect(thrown(() => make({ maxInlineSize: { rest: "0px", [pointed]: "none" } }))).toBe(
      refused("maxInlineSize", "rest", mark),
    );
    expect(
      thrown(() => make({ contentVisibility: { rest: "hidden", [pointed]: "visible" } })),
    ).toBe(refused("contentVisibility", "rest", mark));
    expect(
      thrown(() =>
        make({ opacity: { rest: 1, [Cond.minWidth("40rem")]: { rest: 0, [pointed]: 1 } } }),
      ),
    ).toBe(refused("opacity", "@min-width:40rem", mark));
  });

  it("reads a token by its default, a scale of 0 on one axis, and text drawn transparent", () => {
    const nums = Token.consts("accessRunNums", { zero: 0, one: 1, none: "0px", wide: "1px" });
    const follows = Token.consts("accessRunFollows", { zero: nums.zero });

    expect(thrown(() => decor({ opacity: { rest: nums.zero, [pointed]: nums.one } }))).toBe(
      inDecor(refused("opacity", "rest", mark)),
    );
    expect(thrown(() => decor({ opacity: { rest: follows.zero, [pointed]: 1 } }))).toBe(
      inDecor(refused("opacity", "rest", mark)),
    );
    expect(thrown(() => make({ blockSize: { rest: nums.none, [pointed]: "auto" } }))).toBe(
      refused("blockSize", "rest", mark),
    );
    expect(thrown(() => make({ scale: { rest: Css.factors(0, 1), [pointed]: 1 } }))).toBe(
      refused("scale", "rest", mark),
    );
    expect(thrown(() => make({ scale: { rest: Css.factors(1, 0), [pointed]: 1 } }))).toBe(
      refused("scale", "rest", mark),
    );
    expect(thrown(() => make({ color: { rest: "transparent", [pointed]: "#171717" } }))).toBe(
      refused("color", "rest", mark),
    );
    expect(
      thrown(() =>
        make({
          WebkitTextFillColor: {
            rest: "transparent",
            [pointed]: "currentColor",
            [Cond.forcedColors]: "currentColor",
          },
        }),
      ),
    ).toBe(refused("WebkitTextFillColor", "rest", mark));
    expect(() => [
      Surface.decor({ opacity: { rest: nums.one, [pointed]: 0.5 } }),
      Look.make({ blockSize: { rest: nums.wide, [pointed]: "auto" } }),
      Look.make({ scale: { rest: Css.factors(0.5, 1), [pointed]: 1 } }),
      Look.make({ color: { rest: "#171717", [pointed]: "#000000" } }),
    ]).not.toThrow();
  });

  // Every engine draws such text unseen after a keyboard's Tab: its alpha is what hides it.
  it("reads a color of an alpha below 0.1 as hiding the text, and one of 0.1 as not", () => {
    const inks = Token.vars("accessRunInks", {
      clear: "#00000000",
      faded: Css.alpha("#000000", 0),
      solid: "#000000",
    });

    for (const rest of [
      "#0000",
      "#0001",
      "#00000000",
      "#00000019",
      Css.rgb(0, 0, 0, 0),
      Css.hsl(0, 0, 0, 0.05),
      Css.oklch(0.5, 0, 0, 0),
      Css.alpha("#000000", 0),
      Css.alpha("#000000", 0.05),
      Css.alpha(inks.solid, 0),
      inks.clear,
      inks.faded,
    ]) {
      expect(thrown(() => make({ color: { rest, [pointed]: "#000000" } }))).toBe(
        refused("color", "rest", mark),
      );
    }

    expect(
      thrown(() => make({ WebkitTextFillColor: { rest: "#ffffff00", [pointed]: "#ffffff" } })),
    ).toBe(refused("WebkitTextFillColor", "rest", mark));
    expect(() => [
      Look.make({ color: { rest: "#0002", [pointed]: "#000000" } }),
      Look.make({ color: { rest: "#0000001a", [pointed]: "#000000" } }),
      Look.make({ color: { rest: Css.rgb(0, 0, 0, 0.1), [pointed]: "#000000" } }),
      Look.make({ color: { rest: Css.alpha("#000000", 0.1), [pointed]: "#000000" } }),
      Look.make({ color: { rest: Css.lightDark("#000000", "#ffffff"), [pointed]: "#000000" } }),
      // A background drawn clear is no text drawn clear.
      Surface.decor({ fill: { rest: "#0000", [pointed]: "#000000" } }),
    ]).not.toThrow();
  });

  it("reads each value Css.when chooses among, and a token among other pieces", () => {
    const chosen = Token.vars("accessRunChosen", { o: Css.when([[Cond.hoverable, 0]], 1) });
    const nums = Token.vars("accessRunFactor", { zero: 0, half: 0.5 });

    expect(
      thrown(() => decor({ opacity: { rest: Css.when([[Cond.hoverable, 0]], 1), [pointed]: 1 } })),
    ).toBe(inDecor(refused("opacity", "rest", mark)));
    expect(thrown(() => decor({ opacity: { rest: chosen.o, [pointed]: 1 } }))).toBe(
      inDecor(refused("opacity", "rest", mark)),
    );
    expect(
      thrown(() =>
        make({
          color: {
            rest: Css.when([[Cond.minWidth("40rem"), Css.rgb(0, 0, 0, 0)]], "#000000"),
            [pointed]: "#000000",
          },
        }),
      ),
    ).toBe(refused("color", "rest", mark));
    expect(thrown(() => make({ scale: { rest: Css.factors(nums.zero, 1), [pointed]: 1 } }))).toBe(
      refused("scale", "rest", mark),
    );
    expect(() => [
      Surface.decor({ opacity: { rest: Css.when([[Cond.hoverable, 0.5]], 1), [pointed]: 1 } }),
      Look.make({ scale: { rest: Css.factors(nums.half, 1), [pointed]: 1 } }),
    ]).not.toThrow();
  });

  it("takes a mark's hover answered by the element's own focus, but where it takes none", () => {
    expect(() =>
      Look.make({
        opacity: {
          rest: 0,
          [pointed]: 1,
          [Cond.focusVisible]: 1,
          [Cond.not(Cond.hoverable)]: 1,
        },
      }),
    ).not.toThrow();
    expect(
      thrown(() =>
        make({
          visibility: {
            rest: "hidden",
            [pointed]: "visible",
            [Cond.focusVisible]: "visible",
            [Cond.not(Cond.hoverable)]: "visible",
          },
        }),
      ),
    ).toBe(answered("visibility", "rest", mark));
  });

  it("takes branches that can both hold with one value, and refuses them with two", () => {
    expect(() =>
      Look.make({
        opacity: {
          rest: 0,
          [pointed]: 1,
          [Cond.within(row, Cond.focusWithin)]: 1,
          [Cond.not(Cond.hoverable)]: 1,
        },
      }),
    ).not.toThrow();
    expect(
      thrown(() =>
        make({
          opacity: {
            rest: 0,
            [pointed]: 1,
            [Cond.within(row, Cond.focusWithin)]: 0.9,
            [Cond.not(Cond.hoverable)]: 1,
          },
        }),
      ),
    ).toMatch(/^Ambiguous /);
  });

  it("asks a branch hidden where the device can hover for the focus answer alone", () => {
    expect(() =>
      Look.make({
        opacity: {
          rest: 1,
          [Cond.hoverable]: { rest: 0, [Cond.hover]: 1, [Cond.focusWithin]: 1 },
        },
      }),
    ).not.toThrow();
    expect(
      thrown(() => make({ opacity: { rest: 1, [Cond.hoverable]: { rest: 0, [Cond.hover]: 1 } } })),
    ).toBe(answered("opacity", "@hover", "[Cond.focusWithin]"));
  });

  it("refuses answers that do not hold where it is hidden, as in print alone", () => {
    expect(
      thrown(() =>
        make({
          opacity: {
            rest: 0,
            [own]: 1,
            [Cond.and(Cond.focusVisible, Cond.print)]: 1,
            [Cond.and(Cond.not(Cond.hoverable), Cond.print)]: 1,
          },
        }),
      ),
    ).toBe(refused("opacity", "rest", "[Cond.focusWithin]"));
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
      Look.make({
        display: {
          rest: "none",
          [pointed]: "block",
          [Cond.within(row, Cond.focusWithin)]: "block",
          [Cond.not(Cond.hoverable)]: "block",
        },
      }),
      Look.make({
        opacity: {
          rest: 1,
          [Cond.minWidth("40rem")]: {
            rest: 0,
            [pointed]: 1,
            [Cond.within(row, Cond.focusWithin)]: 1,
            [Cond.not(Cond.hoverable)]: 1,
          },
        },
      }),
      Look.make({
        opacity: { rest: 0, [own]: 1, [Cond.focus]: 1, [Cond.not(Cond.hoverable)]: 1 },
      }),
      Look.make({ opacity: { rest: 0.1, [pointed]: 1 } }),
      Look.make({ maxBlockSize: { rest: "none", [pointed]: "20rem" } }),
      Look.make({ opacity: { rest: 1, [own]: 0.5 } }),
    ]).not.toThrow();
  });
});

describe("text that zoom doubles", () => {
  it("refuses a size of the viewport or a container alone, and takes one with a rem term", () => {
    expect(thrown(() => make({ fontSize: "4vw" }))).toBe(
      'InvalidValue Look.make: fontSize: 4vw is not taken. It keeps its size when the page is zoomed, or shrinks: add a rem or em term, and subtract none, so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw"). In min(), max(), clamp() and random(), add it to each term that can be chosen.',
    );
    expect(
      thrown(() => make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "3cqi" } })),
    ).toMatch(/^InvalidValue Look\.make: fontSize: 3cqi is not taken\./);
    expect(() => [
      Look.make({ fontSize: Css.plus("1rem", "1vw") }),
      Look.make({ fontSize: "1.25rem" }),
    ]).not.toThrow();
  });

  it("refuses a calculation, a choice and a token of such lengths alone", () => {
    const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);
    const grows = CustomFunction.make({ s: "length" }, "length", (p) => Css.plus(p.s, "1rem"));

    const calculated =
      'is not taken. It keeps its size when the page is zoomed, or shrinks: add a rem or em term, and subtract none, so zoom doubles it (WCAG 2.2 1.4.4), as Css.plus("1rem", "1vw"). In min(), max(), clamp() and random(), add it to each term that can be chosen.';

    const sizes = Token.consts("accessRunSizes", {
      big: "5vw",
      wide: { rest: "1rem", [Cond.minWidth("40rem")]: "4vw" },
      body: "1rem",
      less: Css.minus("4vw", "0.5rem"),
    });

    for (const size of [
      Css.times("4vw", 1),
      Css.plus("0rem", "4vw"),
      Css.max("4vw", "2vh"),
      Css.clamp("1vw", "4vw", "8vw"),
      Css.round("4vw", "1px"),
      Css.calcMix("4vw", 50, "5vw"),
      Css.random("2vw", "4vw"),
      Css.abs("4vw"),
      Css.when([[Cond.minWidth("40rem"), "4vw"]], "1rem"),
      sizes.big,
      sizes.wide,
      // min(), max(), clamp() and random() can choose the length of the viewport alone: max() in
      // a wide window, where every engine draws Css.max("1rem", "4vw") at 102.4 device pixels at
      // 100%, 200% and 500% zoom in a 2560px one.
      Css.min("1rem", "4vw"),
      Css.max("1rem", "4vw"),
      Css.clamp("0px", "4vw", "3rem"),
      Css.clamp("4vw", "1rem", "3rem"),
      Css.random("4vw", "3rem"),
      // A scaling term subtracted shrinks with zoom: Css.minus("4vw", "0.5rem") draws 4.8 device
      // pixels at 100% in a 320px window and 0 at 200%, and 16px less 1rem is no term.
      Css.minus("4vw", "0.5rem"),
      Css.plus("4vw", "-0.5rem"),
      Css.plus("4vw", Css.times("1rem", -0.5)),
      Css.plus("4vw", Css.over("1rem", -2)),
      Css.minus(Css.plus("4vw", "16px"), "1rem"),
      Css.plus("4vw", Css.times("1rem", Css.siblingIndex)),
      sizes.less,
      // A term that draws 0 whatever zoom is scales nothing.
      Css.plus(Css.times("1rem", 0), "4vw"),
      Css.plus(Css.minus("1rem", "1rem"), "4vw"),
      Css.plus(Css.plus("1rem", "-1rem"), "4vw"),
      Css.times("0.5vw", 8),
      CustomFunction.call(passes, { s: "4vw" }),
    ]) {
      expect(thrown(() => make({ fontSize: size }))).toBe(
        `InvalidValue Look.make: fontSize: a calculation that can be lengths of the viewport or a container alone ${calculated}`,
      );
    }

    // A term below 1 is printed with no leading 0, `.875rem`, and scales.
    const fluid = Token.consts("accessRunFluid", { body: Css.plus("0.5rem", "1vw") });

    expect(() => [
      Look.make({ fontSize: sizes.body }),
      Look.make({ fontSize: Css.plus(sizes.body, "1vw") }),
      Look.make({ fontSize: Css.max("1rem", Css.plus("1rem", "1vw")) }),
      Look.make({ fontSize: Css.minus("2rem", "1vw") }),
      Look.make({ fontSize: Css.plus("1rem", Css.times("1vw", -1)) }),
      Look.make({ fontSize: Css.min("3rem", Css.plus("1rem", "4vw")) }),
      Look.make({ fontSize: Css.plus("1vw", "0.875rem") }),
      Look.make({ fontSize: Css.plus("0.5em", "2vw") }),
      Look.make({ fontSize: fluid.body }),
      Look.make({ fontSize: CustomFunction.call(passes, { s: Css.plus("1rem", "4vw") }) }),
      Look.make({ fontSize: CustomFunction.call(grows, { s: "4vw" }) }),
    ]).not.toThrow();
  });

  it("refuses a theme that gives a token that zooms a size that does not", () => {
    const type = Token.vars("accessRunType", { size: "1rem", fluid: "4vw" });

    expect(thrown(() => untyped(Token.theme)(type, { size: "4vw" }))).toBe(
      'InvalidValue Token.theme: accessRunType.size: a length of the viewport or a container alone is not taken. accessRunType.size scales with page zoom in its default: a text size that reads it would keep its size when the page is zoomed. Add a rem or em term, as Css.plus("1rem", "1vw").',
    );
    expect(() => [
      Token.theme(type, { size: Css.plus("1rem", "1vw") }),
      Token.theme(type, { fluid: "5vw" }),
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

  it("refuses a value under forced colors and more that is no system color", () => {
    const tokens = Token.vars("accessThemedMore", {
      accent: { rest: "#0068d6", [forced]: Css.system("Highlight") },
      muted: "#666666",
    });

    expect(
      thrown(() =>
        theme(tokens, {
          accent: {
            rest: "#ff00aa",
            [forced]: Css.system("Highlight"),
            [Cond.and(forced, Cond.moreContrast)]: "#ff00aa",
          },
        }),
      ),
    ).toMatch(
      /^InvalidValue Token\.theme: accessThemedMore\.accent: #f0a in the branch "@contrast-more&@forced-colors"/,
    );
    expect(
      thrown(() => theme(tokens, { muted: { rest: "#ff00aa", [forced]: "#ffeeff" } })),
    ).toMatch(
      /^InvalidValue Token\.theme: accessThemedMore\.muted: #fef in the branch "@forced-colors"/,
    );
  });
});
