// What a reader is owed, when a style module runs: the programs test/types/access.ts refuses in
// the types are refused here behind a cast, with the sentence an author reads, and the programs
// that answer them are taken.
import { beforeEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Contrast from "../src/Contrast.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import * as Focus from "../src/Focus.ts";
import * as Forced from "../src/Forced.ts";
import { over, painted, worst } from "../src/internal/color.ts";
import { forcedPalettes, leastForced } from "../src/internal/contrast.ts";
import { store } from "../src/internal/registry.ts";
import { statementsOf } from "../src/internal/statement.ts";
import { forcedSystemColors, framed } from "../src/internal/value.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Reveal from "../src/Reveal.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import * as TypeScale from "../src/TypeScale.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { type Fields, size } from "./animated.ts";
import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";
import { maskOf, untyped } from "./untyped.ts";

const make = untyped(Look.make);

// S4: a look's opacity is a number; a decor's is any, and is held to what hides the same.
const decor = untyped(Surface.decor);

const content = untyped(Css.content);

beforeEach(fresh);

const slide = () => ({ from: { translate: "0px" }, to: { translate: "8px" } }) as const;

const fade = () => Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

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

describe("a ring's width", () => {
  // Round c1: the run refused 0.5px with a sentence that said more than 0px; the types and the
  // run now hold one rule.
  it("takes 1px or more, written in decimals, and a gap of 0px or more", () => {
    const ring = untyped(Focus.ring);

    // Round c2: "01px" was taken by the run alone, and "1.0px" here alone among the keys.
    for (const width of ["0.5px", ".5px", "1e1px", "0px", "01px", "1.0px"]) {
      expect(thrown(() => ring({ color: "#0068d6", width, gap: "2px" }))).toBe(
        `InvalidValue Focus.ring: width: ${JSON.stringify(width)} is not taken. It takes a length in pixels of 1px or more, written in decimals as JavaScript prints the number: 1px, 1.5px.`,
      );
    }

    expect(thrown(() => ring({ color: "#0068d6", width: "2px", gap: "1e1px" }))).toBe(
      'InvalidValue Focus.ring: gap: "1e1px" is not taken. It takes a length in pixels of 0px or more, written in decimals as JavaScript prints the number: 0px, 1.5px.',
    );
    expect(() => Focus.ring({ color: "#0068d6", width: "1.5px", gap: "0px" })).not.toThrow();
  });
});

describe("motion under reduced motion", () => {
  // Round c2: two items of one key were taken, and the later drawn by its place in the list.
  it("refuses a key named twice in one list of transitions", () => {
    const twice =
      'InvalidValue Motion.transitions: the key "opacity" named twice is not taken. A list names each key once: of two items of one key, the later would be drawn by its place in the list.';

    expect(
      thrown(() =>
        Motion.transitions(Motion.fade("opacity", "150ms"), Motion.fade("opacity", "50ms")),
      ),
    ).toBe(twice);
    expect(
      thrown(() =>
        Motion.transitions(
          Motion.fade(Css.props("opacity", "color"), "150ms"),
          Motion.fade("opacity", "50ms"),
        ),
      ),
    ).toBe(twice);
  });

  // Round c3: a hover card's open delay could not be written, and the refusal of
  // transitionDelay named Motion.transitions, which took none.
  it("writes a delay of an item, and refuses a negative one", () => {
    const opens = Motion.transitions(
      Motion.fade("opacity", "150ms", "ease-out", { delay: "500ms" }),
      Motion.move("scale", Motion.calmed("150ms")),
    );

    expect(Sheet.css(opens)).toContain("{transition-delay:500ms,0s}");
    expect(Sheet.css(Motion.transitions(Motion.fade("opacity", "150ms")))).not.toContain(
      "transition-delay",
    );
    expect(
      thrown(() => untyped(Motion.fade)("opacity", "150ms", "ease", { delay: "-100ms" })),
    ).toBe(
      'InvalidValue Motion.fade: options: the delay "-100ms" is not taken. It takes { delay }: a time of 0s or more, as a key of a time takes it. A negative delay starts it part way, between its ends.',
    );
  });

  it("holds a theme of a calm token to a calm duration, and writes its own reduced branch", () => {
    const calm = Token.vars("accessRunCalm", { fast: Motion.calmed("150ms") });

    expect(thrown(() => untyped(Token.theme)(calm, { fast: "900ms" }))).toBe(
      'InvalidValue Token.theme: accessRunCalm.fast: "900ms" is not taken. accessRunCalm.fast is 0s under reduced motion in its default, Motion.calmed: a theme of it is "0s" or Motion.calmed(t), so a transition that reads it stops there too.',
    );

    const themed = Token.theme(calm, { fast: Motion.calmed("900ms") });

    expect(Sheet.css(themed)).toMatch(
      /\{--\w+:900ms\}@media \(prefers-reduced-motion:reduce\)\{\.\w+\{--\w+:0s\}\}/,
    );
  });

  const constructed = (key: string) =>
    `InvalidValue Look.make: the key ${JSON.stringify(key)} is not taken. It is written by Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill })), so the build knows every stop it plays and when it starts.`;

  // Owner's decision 1: keyframes are made by Motion.keyframes and run by Motion.animate alone, so
  // the build knows every stop an element is held at and when each run starts.
  it("refuses a key of an animation a look writes, under a pseudo-element too", () => {
    const answered = Motion.keyframes(slide(), { reduced: "none" });

    expect(thrown(() => make({ animationName: answered }))).toBe(constructed("animationName"));
    expect(thrown(() => make({ animationDuration: "1s" }))).toBe(constructed("animationDuration"));
    expect(thrown(() => make({ animationDelay: "1s" }))).toBe(constructed("animationDelay"));
    expect(thrown(() => make({ "::before": { animationName: answered } }))).toBe(
      constructed("animationName").replace("Look.make:", "Look.make: ::before:"),
    );
    expect(() =>
      Look.make({ "::before": Motion.animations(Motion.animate(answered, { duration: "1s" })) }),
    ).not.toThrow();
  });

  it("refuses keyframes that move with no answer, and an answer that moves", () => {
    expect(thrown(() => untyped(Motion.keyframes)(slide()))).toBe(
      'InvalidValue Motion.keyframes: keyframes that move translate is not taken. They need { reduced }: still keyframes or "none", which no engine draws in their place by itself.',
    );
    expect(thrown(() => untyped(Motion.keyframes)(slide(), {}))).toBe(
      'InvalidValue Motion.keyframes: keyframes that move translate is not taken. They need { reduced }: still keyframes or "none", which no engine draws in their place by itself.',
    );
    expect(
      thrown(() =>
        untyped(Motion.keyframes)(slide(), {
          reduced: Motion.keyframes(slide(), { reduced: "none" }),
        }),
      ),
    ).toMatch(
      /^InvalidValue Motion\.keyframes: reduced: .* is not taken\. Under reduced motion keyframes move nothing/,
    );
    expect(thrown(() => untyped(Motion.keyframes)("none", { reduced: "none" }))).toBe(
      'InvalidValue Motion.keyframes: "none" is not taken. It takes a record of stops, "from", "to" or a percentage, each with a value of each key it sets.',
    );
  });

  it("refuses keyframes no constructor made, an animation of no duration, and an option that is none", () => {
    const animate = untyped(Motion.animate);

    expect(thrown(() => animate("slide", { duration: "1s" }))).toBe(
      'InvalidValue Motion.animate: "slide" is not taken. It runs keyframes Motion.keyframes made, or "none".',
    );
    expect(thrown(() => animate(framed("forged"), { duration: "1s" }))).not.toBe("");
    expect(thrown(() => animate(fade(), {}))).toBe(
      "InvalidValue Motion.animate: options: an object of no key is not taken. It takes { duration }: an animation of no duration runs no frame.",
    );
    expect(thrown(() => animate(fade(), { duration: "1s", speed: 2 }))).toBe(
      'InvalidValue Motion.animate: options: the option "speed" is not taken. It takes duration, delay, easing, iterations, direction, fill, playState, timeline, rangeStart and rangeEnd.',
    );

    // Round keys2 C1, F4: a frame composed with the element's own value draws neither.
    expect(thrown(() => animate(fade(), { duration: "1s", composition: "add" }))).toBe(
      'InvalidValue Motion.animate: options: the option "composition" is not taken. Composition is no option of an animation: a frame added to or accumulated with the element\'s own value draws a value neither states, which the build does not read. Write the value the frame draws.',
    );

    // Round keys2: an option the key it writes does not take was taken by a bare Motion.animate,
    // and refused only once Motion.animations wrote it.
    for (const options of [
      { duration: "200ms", fill: "auto" },
      { duration: "200ms", direction: "sideways" },
      { duration: "200ms", easing: "bounce" },
      { duration: "-1s" },
      { duration: 0 },
      { duration: "200ms", playState: "stop" },
      { duration: "200ms", timeline: "scroll()" },
    ]) {
      expect(
        thrown(() => animate(fade(), options)),
        JSON.stringify(options),
      ).toMatch(/^InvalidValue Motion\.animate: \w+/);
    }

    expect(thrown(() => animate(fade(), { duration: "200ms", fill: "forwards" }))).toBe("nothing");
  });

  // Round keys2 (two mutations went unseen): CSS takes no unitless time, so a delay of 0 is
  // refused as a delay is; and Focus.shown given a look takes one of animations alone.
  it("refuses a delay of 0 with no unit, and a look of no animations given to Focus.shown", () => {
    expect(thrown(() => untyped(Motion.animate)(fade(), { duration: "1s", delay: 0 }))).toMatch(
      /^InvalidValue Motion\.animate: delay: 0 is not taken\. A delay is a time literal/,
    );
    expect(thrown(() => Motion.animate(fade(), { duration: "1s", delay: "0s" }))).toBe("nothing");

    for (const [look, said] of [
      [() => Look.make({ opacity: 0 }), 'a look of the key "opacity"'],
      [() => Look.empty, "a look of no animation"],
    ] as const) {
      expect(thrown(() => untyped(Focus.shown)(look()))).toBe(
        `InvalidValue Focus.shown: ${said} is not taken. It takes a look of Motion.animations(...) alone, or fields of opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys.`,
      );
    }

    expect(
      thrown(() => Focus.shown(Motion.animations(Motion.animate(fade(), { duration: "200ms" })))),
    ).toBe("nothing");
  });

  // S7 by construction: a delay through a token or a calculation started the run at a moment the
  // build did not know (round c2 N3). A negative literal delay and half a run are known: the build
  // reads the frame each holds, and refuses it on text (test/compiler/contrast.test.ts).
  it("refuses a delay that is no literal, and a count below 0 or no number", () => {
    const animate = untyped(Motion.animate);

    expect(thrown(() => animate(fade(), { duration: "1s", delay: Css.minus("0s", "1s") }))).toBe(
      "InvalidValue Motion.animate: delay: a value Css made is not taken. A delay is a time literal, 0s or 120ms, so the build knows the frame the run starts at: a token or a calculation starts it at a moment the build does not know.",
    );
    expect(
      thrown(() => animate(fade(), { duration: "1s", delay: { rest: "0s", [Cond.hover]: "1s" } })),
    ).toMatch(/^InvalidValue Motion\.animate: delay: .* is not taken\./);

    for (const count of [-1, "2"]) {
      expect(thrown(() => animate(fade(), { duration: "1s", iterations: count }))).toBe(
        `InvalidValue Motion.animate: iterations: ${JSON.stringify(count)} is not taken. A count is a number literal of 0 or more, or "infinite", so the build knows the frame the run ends at.`,
      );
    }

    expect(() => [
      Motion.animate(fade(), { duration: "1s", delay: "0s", iterations: 0 }),
      Motion.animate(fade(), { duration: "1s", delay: "-250ms", iterations: 0.5 }),
      Motion.animate(fade(), { duration: "1s", delay: "250ms", iterations: "infinite" }),
    ]).not.toThrow();
  });

  it("refuses an answer to reduced motion written by hand, and animations by forced colors", () => {
    const run = Motion.animate(Motion.keyframes(slide(), { reduced: "none" }), { duration: "1s" });
    const still = Motion.animate(fade(), { duration: "1s" });

    expect(
      thrown(() => untyped(Motion.animations)({ rest: [run], [Cond.reducedMotion]: [still] })),
    ).toBe(
      'InvalidValue Motion.animations: the branch "@reduced-motion" is not taken. Each item says what it draws under reduced motion: a list branches by the element\'s conditions alone.',
    );
    expect(
      thrown(() => untyped(Motion.animations)({ rest: [still], [Cond.forcedColors]: [run] })),
    ).toMatch(/^InvalidValue Motion\.animations: animationName: /);
  });

  it("writes keyframes with their answer under reduced motion, and every key of a run", () => {
    const moving = slide();
    const still = fade();

    const look = Motion.animations(
      Motion.animate(Motion.keyframes(moving, { reduced: still }), {
        duration: "200ms",
        delay: "50ms",
        iterations: 2,
      }),
    );

    const css = Sheet.css(look);
    const [first, second] = [...css.matchAll(/@keyframes (\w+)/g)].map(([, name]) => name);

    expect(css).toMatch(
      /animation-name:(\w+)\}@media \(prefers-reduced-motion:reduce\)\{\.\w+\{animation-name:(\w+)\}\}/,
    );
    expect(first).not.toBe(second);

    for (const declared of [
      "animation-duration:200ms",
      "animation-delay:50ms",
      "animation-iteration-count:2",
      "animation-timing-function:ease",
      "animation-direction:normal",
      "animation-fill-mode:none",
    ]) {
      expect(css).toContain(declared);
    }

    // A list of two, and none: a look of animations replaces another's whole.
    expect(
      Sheet.css(
        Motion.animations(
          Motion.animate(still, { duration: "1s" }),
          Motion.animate(Motion.keyframes(moving, { reduced: "none" }), { duration: "2s" }),
        ),
      ),
    ).toMatch(/animation-duration:1s,2s/);
    // Motion.animations.none replaces a look's animations whole.
    expect(() => Look.replace(look, Motion.animations.none)).not.toThrow();
  });

  it("refuses keyframes that move in a part of a view transition, an answer by hand, and takes one with its answer", () => {
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessRunHero", { old: { animationName: framed("forged") } }),
      ),
    ).toBe(
      'InvalidValue ViewTransition.make: old.animationName: keyframes that move what keyframes the build does not hold animate in the branch "rest" is not taken. No engine stops them under prefers-reduced-motion: make them with Motion.keyframes(frames, { reduced }) and give what plays there, still keyframes or "none".',
    );
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessRunHand", {
          old: {
            animationName: {
              rest: Motion.keyframes(slide(), { reduced: "none" }),
              [Cond.reducedMotion]: fade(),
            },
          },
        }),
      ),
    ).toBe(
      "InvalidValue ViewTransition.make: old.animationName: a value by Cond.reducedMotion is not taken. The answer is the value's: Motion.keyframes(frames, { reduced }).",
    );
    expect(() => [
      ViewTransition.make("accessRunAnswered", {
        old: { animationName: Motion.keyframes(slide(), { reduced: fade() }) },
      }),
      ViewTransition.make("accessRunFade", { old: { animationName: fade() } }),
      // M4: a transition asks nothing of its group: the stylesheet stops every group.
      ViewTransition.make("accessRunBare"),
      ViewTransition.make("accessRunGroup", { group: { animationDuration: "300ms" } }),
    ]).not.toThrow();
  });

  it("refuses smooth scrolling written by hand, and takes Motion.smoothScroll", () => {
    const smoothly =
      'InvalidValue Look.make: scrollBehavior: "smooth" is not taken. Smooth scrolling is written by Motion.smoothScroll, which stops it under reduced motion.';

    expect(thrown(() => make({ scrollBehavior: "smooth" }))).toBe(smoothly);
    expect(
      thrown(() => make({ scrollBehavior: { [Cond.not(Cond.reducedMotion)]: "smooth" } })),
    ).toBe(smoothly);
    expect(
      Sheet.css(Look.merge(Motion.smoothScroll, Look.make({ overflowBlock: "auto" }))),
    ).toMatch(
      /\{scroll-behavior:auto\}@media not \(prefers-reduced-motion:reduce\)\{\.\w+\{scroll-behavior:smooth\}\}/,
    );
  });

  it("refuses a transition written by hand, of a key that moves with no calm duration, and of all", () => {
    const transitioned =
      "It is written by Motion.transitions, with Motion.fade for keys that move nothing and Motion.move for keys that move, with a duration of 0s under reduced motion, and a delay in their options: { delay }.";

    // a1 P24: a translate of 300ms; a2: a duration alone, which is every key.
    expect(
      thrown(() => make({ transitionProperty: "translate", transitionDuration: "300ms" })),
    ).toBe(`InvalidValue Look.make: the key "transitionProperty" is not taken. ${transitioned}`);
    expect(thrown(() => make({ transitionDuration: "300ms" }))).toBe(
      `InvalidValue Look.make: the key "transitionDuration" is not taken. ${transitioned}`,
    );
    // a3: `::details-content` moved under reduced motion.
    expect(thrown(() => make({ "::details-content": { transitionDuration: "300ms" } }))).toBe(
      `InvalidValue Look.make: ::details-content: the key "transitionDuration" is not taken. ${transitioned}`,
    );
    expect(thrown(() => untyped(Motion.move)("translate", "300ms"))).toBe(
      'InvalidValue Motion.move: duration: "300ms" is not taken. A transition of a key that moves needs a duration of 0s under reduced motion: no engine stops it there. Write Motion.calmed(t), or a token whose default is one.',
    );
    // b3: 1ms is a duration, and moves: the answer is exactly 0s.
    expect(thrown(() => untyped(Motion.move)("scale", "1ms"))).toMatch(
      /^InvalidValue Motion\.move: duration: "1ms"/,
    );
    expect(thrown(() => untyped(Motion.fade)("scale", "150ms"))).toBe(
      'InvalidValue Motion.fade: props: "scale" is not taken. A fade takes keys that move nothing (opacity, colors, visibility, display, overlay): write Motion.move for the others.',
    );
    expect(thrown(() => untyped(Motion.move)("all", "0s"))).toMatch(
      /^InvalidValue Motion\.move: props: "all" is not taken/,
    );
    expect(
      thrown(() =>
        untyped(Motion.transitions)({
          rest: [Motion.fade("opacity", "100ms")],
          [Cond.reducedMotion]: [Motion.fade("opacity", "0s")],
        }),
      ),
    ).toMatch(/^InvalidValue Motion\.transitions: the branch "@reduced-motion" is not taken\./);
  });

  it("writes a move's duration as 0s under reduced motion, and a fade's as it is", () => {
    const look = Motion.transitions(
      Motion.fade("opacity", "150ms"),
      Motion.move("scale", Motion.calmed("150ms"), Css.cubicBezier(0.2, 0, 0, 1)),
    );

    const css = Sheet.css(look);

    expect(css).toContain("{transition-property:opacity,scale}");
    expect(css).toContain("{transition-duration:150ms,150ms}");
    expect(css).toContain("{transition-timing-function:ease,cubic-bezier(.2,0,0,1)}");
    expect(css).toMatch(
      /@media \(prefers-reduced-motion:reduce\)\{\.\w+\{transition-duration:150ms,0s\}\}/,
    );

    const calm = Token.consts("accessCalm", { fast: Motion.calmed("120ms") });

    expect(() => Motion.transitions(Motion.move("translate", calm.fast))).not.toThrow();
    expect(() => [
      Look.make({
        "::details-content": Motion.transitions(Motion.move("blockSize", Motion.calmed("200ms"))),
      }),
      Motion.transitions({
        rest: [Motion.fade("backgroundColor", "0s"), Motion.move("scale", Motion.calmed("100ms"))],
        [Cond.hover]: [Motion.fade("backgroundColor", "100ms"), Motion.move("scale", "0s")],
      }),
      Motion.transitions(Motion.discrete(Css.props("display", "overlay"), "100ms")),
    ]).not.toThrow();
  });
});

it("keeps a decorative border in the same class as the original shorthand", () => {
  const edge = Look.make({ borderColor: "#eeeeee", borderStyle: "solid" });
  const separator = Contrast.decorative(edge, { because: "headings separate the sections" });

  expect(Sheet.css(separator)).toBe(Sheet.css(edge));
});

describe("colors under forced colors", () => {
  const forced = Cond.forcedColors;

  const byHand = (where: string, value: string, branch: string) =>
    `InvalidValue ${where}: ${value} in the branch "${branch}" is not taken. A color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser.`;

  it("refuses a branch of forced colors by hand, alone, nested, joined or negated", () => {
    expect(
      thrown(() => make({ color: { rest: "#171717", [forced]: Css.system("CanvasText") } })),
    ).toBe(byHand("Look.make: color", "CanvasText", "@forced-colors"));
    expect(
      thrown(() =>
        make({ borderColor: { rest: "#ccc", [Cond.hover]: { rest: "#999", [forced]: "#000" } } }),
      ),
    ).toBe(byHand("Look.make: borderColor", '"#000"', ":hover&@forced-colors"));
    expect(
      thrown(() =>
        make({ borderColor: { rest: "#ccc", [Cond.and(forced, Cond.moreContrast)]: "#000" } }),
      ),
    ).toBe(byHand("Look.make: borderColor", '"#000"', "@contrast-more&@forced-colors"));
    expect(thrown(() => make({ borderColor: { rest: "#ccc", [Cond.not(forced)]: "#999" } }))).toBe(
      byHand("Look.make: borderColor", '"#999"', "!@forced-colors"),
    );
    // a3: a wide keyword; a2: Mark, which keeps one color in every palette; a1: a key the check
    // did not list, the fill of text and the emphasis of text.
    expect(thrown(() => make({ borderColor: { rest: "#ccc", [forced]: "inherit" } }))).toBe(
      byHand("Look.make: borderColor", '"inherit"', "@forced-colors"),
    );
    expect(
      thrown(() => make({ textEmphasisColor: { rest: "#ccc", [forced]: Css.system("Mark") } })),
    ).toBe(byHand("Look.make: textEmphasisColor", "Mark", "@forced-colors"));
    expect(
      thrown(() => make({ WebkitTextFillColor: { rest: "#171717", [forced]: "currentColor" } })),
    ).toBe(byHand("Look.make: WebkitTextFillColor", '"currentColor"', "@forced-colors"));
  });

  it("refuses one in a key that carries a color, a token's default, a theme's value and Css.when", () => {
    expect(
      thrown(() =>
        make({
          boxShadow: { rest: Css.shadow({ spread: "1px", color: "#ccc" }), [forced]: "none" },
        }),
      ),
    ).toBe(byHand("Look.make: boxShadow", '"none"', "@forced-colors"));
    expect(
      thrown(() =>
        untyped(Token.vars)("accessRunDefault", { ink: { rest: "#171717", [forced]: "#000000" } }),
      ),
    ).toBe(byHand("Token.vars: accessRunDefault.ink", '"#000000"', "@forced-colors"));

    const inks = Token.vars("accessRunInks", { ink: "#171717" });

    expect(
      thrown(() =>
        untyped(Token.theme)(inks, {
          ink: { rest: "#222222", [forced]: Css.system("CanvasText") },
        }),
      ),
    ).toBe(byHand("Token.theme: accessRunInks.ink", "CanvasText", "@forced-colors"));
    expect(thrown(() => untyped(Css.when)([[forced, Css.system("CanvasText")]], "#171717"))).toBe(
      'InvalidValue Css.when: a color in the branch "@forced-colors" is not taken. A color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user\'s palette sets, or left to the browser.',
    );
    // A key that carries no color keeps a branch of forced colors.
    expect(() => [
      Look.make({ visibility: { rest: "visible", [forced]: "hidden" } }),
      Look.make({ borderStyle: { rest: "none", [forced]: "solid" } }),
    ]).not.toThrow();
  });

  it("writes Forced.as as the value and its own rule under forced colors, in a branch too", () => {
    const look = Look.make({
      borderColor: {
        rest: Forced.as("#cccccc", "GrayText"),
        [Cond.hover]: Forced.as("#999999", "Highlight"),
      },
    });

    const css = Sheet.css(look).replaceAll(/\.\w+/g, "&");

    expect(css).toContain("&{border-color:#ccc}");
    expect(css).toContain("&:where(:hover){border-color:#999}");
    expect(css).toContain(
      "@media (forced-colors:active){&{border-color:GrayText}&:where(:hover){border-color:Highlight}}",
    );

    const tokens = Token.vars("accessRunLines", { line: Forced.as("#cccccc", "GrayText") });

    expect(Sheet.css(Look.make({ borderColor: tokens.line }))).toMatch(
      /@media \(forced-colors:active\)\{--[\w-]+:GrayText\}/,
    );
  });

  it("takes currentColor alone in a key of text, and none of the names the palette keeps", () => {
    expect(thrown(() => make({ color: Forced.as("#171717", "CanvasText") }))).toBe(
      'InvalidValue Look.make: color: Forced.as(…, "CanvasText") is not taken. Text under forced colors is a surface\'s Forced.pair: on a key of text, Forced.as takes currentColor alone.',
    );
    expect(thrown(() => untyped(Forced.as)("#cccccc", "Mark"))).toMatch(
      /^InvalidValue Forced\.as: "Mark" is not taken\. It takes one of the 13 system colors/,
    );
    expect(() => Look.make({ color: Forced.as("#595959", "currentColor") })).not.toThrow();
  });

  it("refuses forcedColorAdjust, which Forced.keep writes with its reason, and a keep with none", () => {
    expect(thrown(() => make({ forcedColorAdjust: "none" }))).toBe(
      'InvalidValue Look.make: the key "forcedColorAdjust" is not taken. It is written by Forced.keep({ because }): the build then checks this row\'s own colors under forced colors, over any backdrop.',
    );
    // b3: preserve-parent-color was read as auto.
    expect(thrown(() => make({ forcedColorAdjust: "preserve-parent-color" }))).toMatch(
      /^InvalidValue Look\.make: the key "forcedColorAdjust" is not taken\./,
    );
    expect(thrown(() => untyped(Forced.keep)({ because: " " }))).toMatch(
      /^InvalidValue Forced\.keep: .* is not taken\. It takes \{ because \}/,
    );
    expect(Sheet.css(Forced.keep({ because: "a swatch shows the theme's own accent" }))).toMatch(
      /\{forced-color-adjust:none\}/,
    );
  });

  it("writes a surface's pair under forced colors, by condition too", () => {
    const pair = Surface.own({
      label: "accessRunPair",
      fill: { rest: "#0068d6", [Cond.hover]: "#0050a8" },
      ink: "#ffffff",
      forced: { rest: Forced.pair("highlight"), [Cond.disabled]: Forced.pair("inactive") },
    });

    const css = Sheet.css(pair).replaceAll(/\.\w+/g, "&");

    expect(css).toContain("@media (forced-colors:active){");
    expect(css).toContain("&{background-color:Highlight}");
    expect(css).toContain("&:where(:hover){background-color:Highlight}");
    expect(css).toContain("&:where(:disabled){background-color:Canvas}");
    expect(css).toContain("&{color:HighlightText;forced-color-adjust:none}");
    expect(css).toContain("&:where(:disabled){color:GrayText;forced-color-adjust:auto}");
    expect(thrown(() => untyped(Forced.pair)("mark"))).toMatch(
      /^InvalidValue Forced\.pair: "mark" is not taken/,
    );
  });

  // Round c1: an option clear at rest and filled while highlighted drew every option in
  // Highlight under forced colors, so the highlighted one was not seen.
  it("refuses a pair at rest for a fill clear at rest, and takes it by the fill's conditions", () => {
    const highlighted = Cond.aria("selected", "true");
    const own = untyped(Surface.own);

    // Round c2: Css.alpha of 0 drew every option in Highlight, as the literals did.
    for (const rest of ["transparent", "#0068d600", "#0000", Css.alpha("#000000", 0)]) {
      expect(
        thrown(() =>
          own({
            label: "accessRunOption",
            fill: { rest, [highlighted]: "#0068d6" },
            ink: "#171717",
            forced: Forced.pair("highlight"),
          }),
        ),
      ).toMatch(
        /^InvalidValue Surface\.own: forced: Forced\.pair\("highlight"\) at rest is not taken\. A fill clear at rest and painted under a condition marks a state/,
      );
    }

    expect(() =>
      Surface.own({
        label: "accessRunOption",
        fill: { rest: "transparent", [highlighted]: "#0068d6" },
        ink: "#171717",
        forced: { rest: Forced.pair("canvas"), [highlighted]: Forced.pair("highlight") },
      }),
    ).not.toThrow();
  });
});

describe("a color by color scheme", () => {
  it("refuses a value with a color under the system's scheme, and takes one with light-dark()", () => {
    const sentence = (key: string, branch: string) =>
      `InvalidValue ${key.startsWith("mask") ? "Surface.mask" : "Look.make"}: ${key}: a value with a color in the branch "${branch}" is not taken. A color by color scheme is Css.lightDark(light, dark) inside it, which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.`;

    expect(
      thrown(() =>
        make({
          boxShadow: { rest: "none", [Cond.dark]: Css.shadow({ y: "1px", color: "#ffffff" }) },
        }),
      ),
    ).toBe(sentence("boxShadow", "@dark"));
    expect(
      thrown(() =>
        maskOf("maskImage", {
          rest: "none",
          [Cond.not(Cond.dark)]: Css.linearGradient("bottom", "#000000", "#111111"),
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

  const keyframes = untyped(Motion.keyframes);

  const tint = () => Motion.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

  it("holds generated text in a frame as on the key, and refuses a text size", () => {
    expect(
      thrown(() => keyframes({ from: { content: Css.str("") }, to: { content: Css.str("New") } })),
    ).toBe(
      'InvalidValue Motion.keyframes: to: content: "New" is not taken. Generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none.',
    );
    // S7: a text size is a state's, which the check reads; keyframes change none, even one of a
    // type scale (b2: a size reaching 0 in a frame).
    expect(
      thrown(() => keyframes({ from: { fontSize: size("1rem") }, to: { fontSize: size("2rem") } })),
    ).toBe(
      'InvalidValue Motion.keyframes: the key "fontSize" is not taken. Keyframes change no text size: the check reads the sizes an element is drawn in. Change it by a condition, with a size of a type scale in each branch.',
    );
    expect(() => [
      Motion.keyframes(
        { from: { content: Css.str("") }, to: { content: "none" } },
        { reduced: "none" },
      ),
    ]).not.toThrow();
  });

  it("refuses keyframes of a color by the system's scheme, or under forced colors", () => {
    const glow = {
      from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
      to: { boxShadow: Css.shadow({ spread: "2px", color: "#000000" }) },
    } as const;

    const scheme = (branch: string) =>
      `InvalidValue Motion.animations: animationName: keyframes of a color in the branch "${branch}" is not taken. Cond.dark follows the system's setting alone, and a region of the page can set another colorScheme. Animate Css.lightDark(light, dark) in keyframes keyed by no scheme, which follows colorScheme.`;

    // Animations by condition, each a run of 1s: the branches are the look's.
    const by = (branches: Fields) =>
      untyped(Motion.animations)(
        Object.fromEntries(
          Object.entries(branches).map(([branch, frames]) => [
            branch,
            [untyped(Motion.animate)(frames, { duration: "1s" })],
          ]),
        ),
      );

    expect(thrown(() => by({ rest: "none", [Cond.dark]: tint() }))).toBe(scheme("@dark"));
    expect(thrown(() => by({ rest: "none", [Cond.not(Cond.dark)]: tint() }))).toBe(
      scheme("!@dark"),
    );
    expect(
      thrown(() => by({ rest: "none", [Cond.dark]: Motion.keyframes(glow, { reduced: "none" }) })),
    ).toBe(scheme("@dark"));
    // X1: animationName takes no branch of forced colors, keyframes of a color or none.
    expect(thrown(() => by({ rest: tint(), [forced]: "none" }))).toMatch(
      /^InvalidValue Motion\.animations: animationName: "none" in the branch "@forced-colors" is not taken\. A color under Cond\.forcedColors is written by Forced\.as/,
    );
    expect(() => by({ rest: "none", [Cond.dark]: fade() })).not.toThrow();
  });

  it("takes keyframes of the fill of text, which forced colors replace", () => {
    const fill = () =>
      Motion.keyframes({
        from: { WebkitTextFillColor: "#000000" },
        to: { WebkitTextFillColor: "#ffffff" },
      });

    expect(() => Motion.animations(Motion.animate(fill(), { duration: "1s" }))).not.toThrow();
  });
});

// Round c2 N1, N2: 1.5em of a line-through, or 0.3em of a stroke, in the ground's color left no
// glyph pixel in Chromium, Firefox and WebKit. The contrast check reads neither color.
describe("a line or a stroke over the glyphs", () => {
  it("refuses a decoration thicker than 0.15em and a stroke of text, in a look and a frame", () => {
    const thick =
      "A decoration thicker than 0.15em or 2px can cover the glyphs it runs through, in a color the contrast check does not read: a look's textDecorationThickness is auto, from-font, or a length of at most 0.15em or 2px.";

    expect(thrown(() => make({ textDecorationThickness: "1.5em" }))).toBe(
      `InvalidValue Look.make: textDecorationThickness: "1.5em" is not taken. ${thick}`,
    );
    expect(thrown(() => make({ textDecorationThickness: "3px" }))).toBe(
      `InvalidValue Look.make: textDecorationThickness: "3px" is not taken. ${thick}`,
    );
    expect(thrown(() => make({ textDecorationThickness: "0.1rem" }))).toBe(
      `InvalidValue Look.make: textDecorationThickness: "0.1rem" is not taken. ${thick}`,
    );
    expect(
      thrown(() => untyped(Motion.keyframes)({ to: { textDecorationThickness: "0.16em" } })),
    ).toBe(
      `InvalidValue Motion.keyframes: to: textDecorationThickness: "0.16em" is not taken. ${thick}`,
    );
    expect(thrown(() => make({ WebkitTextStrokeWidth: "0.3em" }))).toBe(
      'InvalidValue Look.make: WebkitTextStrokeWidth: "0.3em" is not taken. A text stroke paints over the glyphs in a color the contrast check does not read: a look writes no stroke of text, WebkitTextStrokeWidth 0 alone.',
    );
  });

  // Round c3: a link's underline of 1px, thickened to 2px under the pointer, as Tailwind's
  // decoration-1 and decoration-2 write it, and no line or stroke in any unit, were refused.
  it("takes a line of the font's thickness or of at most 0.15em or 2px, and no stroke", () => {
    expect(() => [
      Look.make({ textDecorationLine: "line-through", textDecorationThickness: "from-font" }),
      Look.make({ textDecorationThickness: "0.15em" }),
      Look.make({ textDecorationThickness: "auto" }),
      Look.make({ textDecorationThickness: { rest: "1px", [Cond.hover]: "2px" } }),
      Look.make({ textDecorationThickness: "0.5px" }),
      Look.make({ textDecorationThickness: "0px" }),
      Look.make({ WebkitTextStrokeWidth: "0em" }),
      Look.make({ WebkitTextStrokeWidth: "0rem" }),
    ]).not.toThrow();
  });
});

describe("an element shown under the pointer", () => {
  const row = Cond.mark("accessRunRow");
  const pointed = Cond.and(Cond.within(row, Cond.hover), Cond.hoverable);
  const own = Cond.and(Cond.hover, Cond.hoverable);
  // The branch as the field holds it: its literals in order.
  const held = "@hover&~within(accessRunRow:hover)";

  const revealed = (key: string, branch: string, at = key) =>
    `InvalidValue Look.make: ${at}: the key "${key}", branched by the pointer in the branch "${branch}" is not taken. A key that can hide what the element draws is not branched by the pointer: hiding by the pointer is written by Reveal.onHover(look, { focus, touch }), which shows the element under focus and where the device cannot hover too. Under the pointer a look changes colors, an icon's opaque paint, border colors and styles, a border's width of 8px or 0.5rem at most, corners, shadows, glyphs, letter spacing of 0.1em or 2px at most, decoration, the cursor, the stacking order, a turn in the plane, a scale of 0.5 to 2 and a move of 8px or 0.5rem at most.`;

  it("refuses an element hidden by a branch of the pointer, answered by hand or not", () => {
    expect(thrown(() => make({ opacity: { rest: 0, [pointed]: 1 } }))).toBe(
      revealed("opacity", held),
    );
    // Answered by hand, as rule 13 took it: hiding by the pointer is the constructor's alone.
    expect(
      thrown(() =>
        make({
          opacity: {
            rest: 0,
            [pointed]: 1,
            [Cond.within(row, Cond.focusWithin)]: 1,
            [Cond.not(Cond.hoverable)]: 1,
          },
        }),
      ),
    ).toBe(revealed("opacity", held));
    // Round c1's hand-written reveals: a focus of another mark, the element's own focus, and a
    // hide by visibility revealed on the element's own focus, which it cannot take.
    const other = Cond.mark("accessRunOther");

    expect(
      thrown(() =>
        untyped(Look.make)({
          opacity: {
            [Cond.hoverable]: {
              [Cond.not(Cond.within(row, Cond.hover))]: {
                [Cond.not(Cond.within(other, Cond.focusWithin))]: 0,
              },
            },
          },
        }),
      ),
    ).toMatch(/^InvalidValue Look\.make: opacity: the key "opacity", branched by the pointer/);
    expect(
      thrown(() =>
        untyped(Look.make)({
          visibility: {
            [Cond.hoverable]: {
              [Cond.not(Cond.hover)]: { [Cond.not(Cond.focusWithin)]: "hidden" },
            },
          },
        }),
      ),
    ).toMatch(
      /^InvalidValue Look\.make: visibility: the key "visibility", branched by the pointer/,
    );
    // Hidden under the pointer is hiding by it too.
    expect(thrown(() => make({ opacity: { rest: 1, [own]: 0 } }))).toBe(revealed("opacity", own));
  });

  it("refuses every key that can hide, whatever its values: a clip, a transform, a size, generated text", () => {
    expect(thrown(() => make({ clipPath: { rest: Css.inset("50%"), [pointed]: "none" } }))).toBe(
      revealed("clipPath", held),
    );
    expect(thrown(() => make({ translate: { rest: "-9999px", [pointed]: "0px" } }))).toBe(
      revealed("translate", held),
    );
    expect(thrown(() => make({ translate: { rest: Css.xy("-9px", 0), [pointed]: "0px" } }))).toBe(
      revealed("translate", held),
    );
    expect(thrown(() => make({ fill: { rest: "transparent", [pointed]: "#171717" } }))).toBe(
      revealed("fill", held),
    );
    expect(thrown(() => make({ stroke: { rest: "#17171700", [pointed]: "#171717" } }))).toBe(
      revealed("stroke", held),
    );
    expect(thrown(() => make({ scale: { rest: 1, [pointed]: 0.49 } }))).toBe(
      revealed("scale", held),
    );
    expect(thrown(() => make({ textIndent: { rest: "-9999px", [pointed]: "0px" } }))).toBe(
      revealed("textIndent", held),
    );
    expect(thrown(() => make({ fontSize: { rest: size("1px"), [pointed]: size("1rem") } }))).toBe(
      revealed("fontSize", held),
    );
    expect(thrown(() => make({ maxBlockSize: { rest: "none", [pointed]: "20rem" } }))).toBe(
      revealed("maxBlockSize", held),
    );
    expect(thrown(() => make({ scale: { rest: 0.4, [pointed]: 1 } }))).toBe(
      revealed("scale", held),
    );
    expect(thrown(() => make({ scale: { rest: Css.factors(1, 1), [pointed]: 1.05 } }))).toBe(
      revealed("scale", held),
    );

    // Round c3: an icon's paint clear at rest through Css.alpha or a mix toward transparent,
    // one that lets what is under it show, a move of 0.5em of 10rem text (80px), a turn about
    // an axis, a border past 8px and letters spaced past 0.1em.
    for (const [key, look] of [
      ["fill", { rest: Css.alpha("#000000", 0), [pointed]: "#000000" }],
      ["fill", { rest: "#171717", [pointed]: Css.mix("#171717", 0, "transparent") }],
      ["stroke", { rest: "#171717", [pointed]: "#0058c480" }],
      ["translate", { rest: 0, [pointed]: Css.xy("0.5em", "0.5em") }],
      ["rotate", { rest: "none", [pointed]: Css.turned("x", "90deg") }],
      ["borderBlockEndWidth", { rest: "1px", [pointed]: "12px" }],
      ["letterSpacing", { rest: "normal", [pointed]: "-0.5em" }],
    ] as const) {
      expect(thrown(() => untyped(Look.make)({ [key]: look }))).toBe(revealed(key, held));
    }

    expect(
      thrown(() =>
        make({
          "::after": {
            content: { rest: "none", [pointed]: Css.content([Css.str("New")], { alt: "New" }) },
          },
        }),
      ),
    ).toBe(revealed("content", held, "::after.content"));
  });

  it("refuses a theme of a token that is no color or shadow branched by the pointer", () => {
    const nums = Token.vars("accessRunPointed", { one: 1 });
    const inks = Token.vars("accessRunPointedInk", { ink: "#171717" });

    expect(thrown(() => untyped(Token.theme)(nums, { one: { rest: 0, [pointed]: 1 } }))).toMatch(
      /^InvalidValue Token\.theme: accessRunPointed\.one: a value of the kind number, branched by the pointer/,
    );
    expect(() =>
      Token.theme(inks, { ink: { rest: "#171717", [pointed]: "#000000" } }),
    ).not.toThrow();
  });

  it("takes what hides nothing: a color, a decoration, the cursor, a grow, and a decor's opacity", () => {
    expect(() => [
      Look.make({ color: { rest: "#171717", [pointed]: "#000000" } }),
      Look.make({ textDecorationLine: { rest: "underline", [pointed]: "none" } }),
      Look.make({ cursor: { rest: "default", [pointed]: "pointer" } }),
      Look.make({ scale: { rest: 1, [own]: 1.05 } }),
      decor({ opacity: { rest: 0.5, [pointed]: 1 } }),
    ]).not.toThrow();
  });

  // The sheet prints a number below 1 with no leading zero, `.95`, which the run's test of a
  // factor read as no number until round c2.
  it("takes a grow below 1, a press under a hover, a lift and a nudge, and an icon's paint", () => {
    expect(() => [
      Look.make({ scale: { rest: 1, [own]: 0.95 } }),
      Look.make({ scale: { rest: 1, [pointed]: 0.5 } }),
      Look.make({ scale: { rest: 0.75, [pointed]: 1 } }),
      Look.make({ scale: { rest: 1, [Cond.hover]: { rest: 1.02, [Cond.active]: 0.98 } } }),
      Look.make({ translate: { rest: "0px", [pointed]: "-2px" } }),
      Look.make({ translate: { rest: Css.xy(0, "0px"), [pointed]: Css.xy(0, "-0.5rem") } }),
      Look.make({ fill: { rest: "#171717", [pointed]: "#0058c4" } }),
      Look.make({ stroke: { rest: "#171717", [pointed]: "#0058c4" } }),
      Look.make({
        textShadow: {
          rest: "none",
          [pointed]: Css.textShadow({ x: 0, y: "1px", color: "#d4d4d4" }),
        },
      }),
      Look.make({ borderBlockEndStyle: { rest: "none", [pointed]: "solid" } }),
      // Each side's style: a mutation that drops one was caught by no test (round c3).
      Look.make({ borderBlockStartStyle: { rest: "none", [pointed]: "solid" } }),
      Look.make({ borderInlineStartStyle: { rest: "none", [pointed]: "solid" } }),
      Look.make({ borderInlineEndStyle: { rest: "none", [pointed]: "solid" } }),
      Look.make({ borderStartStartRadius: { rest: "0px", [pointed]: "4px" } }),
    ]).not.toThrow();
  });

  // Round c3: a stack of avatars raised under the pointer, a gear that turns, a tab whose rule
  // thickens, letters spaced a little, a grow written as a percentage, and an icon whose paint
  // is a theme's token, which the README says is taken and the run refused.
  it("takes a stacking order, a turn, a border's width, a spacing and a token's paint", () => {
    const ink = Token.vars("accessRunPointerInk", { fg: "#171717", accent: "#0058c4" });

    expect(() => [
      Look.make({ zIndex: { rest: 0, [pointed]: 1 } }),
      Look.make({ rotate: { rest: "0deg", [pointed]: "90deg" } }),
      Look.make({ borderBlockEndWidth: { rest: "1px", [pointed]: "2px" } }),
      Look.make({ letterSpacing: { rest: "normal", [pointed]: "0.05em" } }),
      Look.make({ scale: { rest: "100%", [pointed]: "105%" } }),
      Look.make({ fill: { rest: ink.fg, [pointed]: ink.accent } }),
      Look.make({ fill: { rest: "#171717", [pointed]: Css.alpha("#0058c4", 1) } }),
    ]).not.toThrow();
  });

  // An icon or an image shown by the pointer alone is content shown by hover (round c2): a decor
  // is drawn in every branch, and `Reveal.onHover` writes the rest.
  it("refuses a decor shown by the pointer alone, and takes one drawn in every branch", () => {
    expect(thrown(() => decor({ opacity: { rest: 0, [pointed]: 1 } }))).toMatch(
      /^InvalidValue Surface\.decor: opacity: .* is not taken\. A decor branched by the pointer is drawn in every branch/,
    );
    expect(
      thrown(() =>
        untyped(Surface.decor)({ image: { rest: "none", [pointed]: Css.url("/edit.svg") } }),
      ),
    ).toMatch(/^InvalidValue Surface\.decor: image: /);
    expect(() =>
      Surface.decor({ image: Css.url("/edit.svg"), opacity: { rest: 0.5, [pointed]: 1 } }),
    ).not.toThrow();

    // Round c3: a fill clear at rest, as transparent or through Css.alpha, computed as
    // color(srgb 0 0 0 / 0) in Chromium, Firefox and WebKit (verify-c3-measure engine-alpha.mjs).
    for (const fill of [
      { rest: "transparent", [pointed]: "#000000" },
      { rest: Css.alpha("#000000", 0), [pointed]: "#000000" },
    ]) {
      expect(thrown(() => untyped(Surface.decor)({ fill }))).toMatch(
        /^InvalidValue Surface\.decor: fill: .* is not taken\. A decor branched by the pointer is drawn in every branch: an opaque fill/,
      );
    }

    expect(() => Surface.decor({ fill: { rest: "#e5e5e5", [pointed]: "#d4d4d4" } })).not.toThrow();
  });

  it("writes a reveal: hidden where the device hovers and neither the pointer nor the focus is in", () => {
    const actions = Reveal.onHover(Look.make({ opacity: 0 }), {
      focus: Cond.within(row, Cond.focusWithin),
      touch: "shown",
    });

    expect(Sheet.css(actions)).toMatch(
      /@media \(hover:hover\)\{\.\w+:where\(:not\(\.M\w+:focus-within \*\):not\(\.M\w+:hover \*\)\)\{opacity:0\}\}/,
    );

    const self = Reveal.onHover(Look.make({ opacity: 0 }), {
      focus: Cond.focusWithin,
      touch: "shown",
    });

    expect(Sheet.css(self).replaceAll(/\.\w+/g, "&")).toContain(
      "@media (hover:hover){&:where(:not(:focus-within):not(:hover)){opacity:0}}",
    );
  });

  it("refuses a reveal by visibility on the element's own focus, by another key, and by a hover", () => {
    const reveal = untyped(Reveal.onHover);

    expect(
      thrown(() =>
        reveal(Look.make({ visibility: "hidden" }), { focus: Cond.focusWithin, touch: "shown" }),
      ),
    ).toBe(
      "InvalidValue Reveal.onHover: the key \"visibility\" and the element's own focus is not taken. An element hidden by visibility or display takes no pointer and no focus: reveal it on a mark's, Cond.within(mark, Cond.focusWithin).",
    );
    expect(
      thrown(() =>
        reveal(Look.make({ color: "transparent" }), { focus: Cond.focusWithin, touch: "shown" }),
      ),
    ).toBe(
      'InvalidValue Reveal.onHover: the key "color" is not taken. A reveal hides by opacity, visibility or display, each one value with no branches.',
    );
    expect(
      thrown(() => reveal(Look.make({ opacity: 0 }), { focus: Cond.hover, touch: "shown" })),
    ).toMatch(/^InvalidValue Reveal\.onHover: focus: ":hover" is not taken\./);
    expect(
      thrown(() => reveal(Look.make({ opacity: 0 }), { focus: Cond.focusWithin, touch: "hidden" })),
    ).toMatch(/^InvalidValue Reveal\.onHover: touch: "hidden" is not taken\./);
  });
});

// Round c3: the run refused Forced.as inside light-dark() naming a key of its own.
describe("a value by condition inside another value", () => {
  it("is named as what it is", () => {
    expect(
      thrown(() => untyped(Css.lightDark)(Forced.as("#171717", "CanvasText"), "#ededed")),
    ).toBe(
      "InvalidValue Css.lightDark: a value by condition (Forced.as, Motion.calmed or Motion.keyframes), which a field takes and no other value is not taken. It takes a color.",
    );
  });
});

describe("text that zoom doubles", () => {
  // A text size is a size of a type scale: each a scale of one, as the program writes it.
  const scaled = <const V extends Css.Value<"length", string>>(value: V) =>
    // SAFETY: a scale of one size, which `TypeScale.make` reads again when the module runs.
    TypeScale.make({ value: value as never }).value;

  // Round keys1 (correct, mutate.py): neither check below failed a test when it was removed.
  it("refuses, when the module runs, a text size no type scale made", () => {
    const sentence =
      "A text size is a size of a type scale, TypeScale.make(sizes), a token whose default is one, or inherit: the scale checks each size once against what zoom owes a reader (WCAG 2.2 1.4.4).";

    const plain = Token.vars("accessUnscaled", { font: "1rem" });

    for (const fontSize of [
      "1rem",
      "16px",
      Css.fluid("1rem", Css.plus("1rem", "1vw"), "2rem"),
      plain.font,
    ]) {
      expect(thrown(() => make({ fontSize }))).toMatch(/^InvalidValue Look\.make: fontSize: /);
      expect(thrown(() => make({ fontSize }))).toContain(sentence);
    }

    expect(() => [
      Look.make({ fontSize: size("1rem") }),
      Look.make({ fontSize: "inherit" }),
      Look.make({ fontSize: Token.vars("accessScaled", { font: size("1rem") }).font }),
    ]).not.toThrow();
  });

  // A theme gives a token a value of its kind: a token keeps its value from around where no theme
  // sets it, so a theme takes no inherit.
  it("refuses a theme of a sized token that is no size of a scale", () => {
    const sized = Token.vars("accessSizedTheme", { font: size("1rem") });

    expect(thrown(() => untyped(Token.theme)(sized, { font: "0.875rem" }))).toMatch(
      /^InvalidValue Token\.theme.*is a size of a type scale in its default: a theme of it is a size of a type scale too, TypeScale\.make\(sizes\)/,
    );
    expect(() => Token.theme(sized, { font: size("0.875rem") })).not.toThrow();
  });

  // Round c3: 2rem less a pixel scales with zoom in both its terms, and doubles at 200%; a term
  // subtracted beside a length of the viewport keeps the size from it.
  it("takes a subtracted term beside scaled ones alone", () => {
    expect(() => Look.make({ fontSize: scaled(Css.minus("2rem", "1px")) })).not.toThrow();
    expect(thrown(() => make({ fontSize: Css.minus("4vw", "1rem") }))).toMatch(
      /^InvalidValue Look\.make: fontSize: a calculation with a length of the viewport/,
    );
  });

  // Round c2 N24, N34, N35: each drew the same device pixels at 100% and at 500% in Chromium,
  // Firefox and WebKit.
  it("refuses a size the page gives, and a zoom or scale of a share of the viewport", () => {
    expect(thrown(() => make({ fontSize: Css.attrAs("data-size", "length", "1rem") }))).toMatch(
      /^InvalidValue Look\.make: fontSize: a calculation with a length of the viewport or a container, a term against zoom, or a value the page gives, is not taken\./,
    );

    for (const key of ["zoom", "scale"]) {
      expect(thrown(() => make({ [key]: Css.progress("100vw", "0px", "1280px") }))).toBe(
        `InvalidValue Look.make: ${key}: a calculation with a length of the viewport or a container, a term against zoom, or a value the page gives, is not taken. The text it scales may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4): a factor of zoom or scale is a number.`,
      );
    }

    expect(() => [
      Look.make({ zoom: 2, scale: 0.5 }),
      Look.make({ scale: Css.progress("50%", "0%", "100%") }),
    ]).not.toThrow();
  });

  it("refuses a size of the viewport or a container outside Css.fluid, and takes one in it", () => {
    expect(thrown(() => make({ fontSize: "4vw" }))).toBe(
      "InvalidValue Look.make: fontSize: 4vw is not taken. It may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4): a length of the viewport or a container in a text size is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min. A value the page gives, attr(), is none.",
    );
    expect(
      thrown(() => make({ fontSize: { rest: size("1rem"), [Cond.minWidth("40rem")]: "3cqi" } })),
    ).toMatch(/^InvalidValue Look\.make: fontSize: 3cqi is not taken\./);
    // Round c1 Z1: the README's calc(1rem + 1vw) reached 1.95x at 500% in a 5120px window.
    expect(thrown(() => make({ fontSize: Css.plus("1rem", "1vw") }))).toMatch(
      /^InvalidValue Look\.make: fontSize: a calculation with a length of the viewport/,
    );
    expect(() => [
      Look.make({ fontSize: scaled(Css.fluid("1rem", Css.plus("1rem", "1vw"), "2.5rem")) }),
      Look.make({ fontSize: size("1.25rem") }),
    ]).not.toThrow();
  });

  it("holds Css.fluid's bounds to one unit, the largest at most 2.5 times the least", () => {
    const fluid = untyped(Css.fluid);

    expect(thrown(() => fluid("1rem", "4vw", "2.6rem"))).toBe(
      'InvalidValue Css.fluid: "1rem" and "2.6rem" is not taken. Its largest bound is at most 2.5 times its least, and no less than it, so zoom to 500% doubles the size at any width (WCAG 2.2 1.4.4). A wider range is two sizes under a width condition.',
    );
    expect(thrown(() => fluid("1rem", "4vw", "40px"))).toMatch(
      /^InvalidValue Css\.fluid: "1rem" and "40px" is not taken\. It takes two bounds of one unit/,
    );
    expect(thrown(() => fluid("2rem", "4vw", "1rem"))).toMatch(/^InvalidValue Css\.fluid/);
    expect(Sheet.css(Look.make({ fontSize: scaled(Css.fluid("16px", "4cqi", "40px")) }))).toContain(
      "font-size:clamp(16px,4cqi,40px)",
    );
  });

  it("refuses a calculation, a choice and a token of such lengths", () => {
    const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);
    const grows = CustomFunction.make({ s: "length" }, "length", (p) => Css.plus(p.s, "1rem"));

    const calculated =
      "is not taken. It may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4): a length of the viewport or a container in a text size is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min. A value the page gives, attr(), is none.";

    const sizes = Token.consts("accessRunSizes", {
      big: "5vw",
      wide: { rest: "1rem", [Cond.minWidth("40rem")]: "4vw" },
      body: size("1rem"),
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
        `InvalidValue Look.make: fontSize: a calculation with a length of the viewport or a container, a term against zoom, or a value the page gives, ${calculated}`,
      );
    }

    // S10: a term of the viewport beside a rem, which the old rule took, is refused outside
    // Css.fluid too.
    const fluid = Token.consts("accessRunFluid", { body: Css.plus("0.5rem", "1vw") });

    for (const size of [
      Css.plus(sizes.body, "1vw"),
      Css.max("1rem", Css.plus("1rem", "1vw")),
      Css.minus("2rem", "1vw"),
      Css.min("3rem", Css.plus("1rem", "4vw")),
      Css.plus("1vw", "0.875rem"),
      fluid.body,
      CustomFunction.call(passes, { s: Css.plus("1rem", "4vw") }),
      CustomFunction.call(grows, { s: "4vw" }),
    ]) {
      expect(thrown(() => make({ fontSize: size }))).toMatch(
        /^InvalidValue Look\.make: fontSize: /,
      );
    }

    expect(() => [
      Look.make({ fontSize: sizes.body }),
      Look.make({ fontSize: scaled(Css.plus("0.5em", "1rem")) }),
      Look.make({ fontSize: scaled(Css.fluid("0.875rem", Css.plus("1vw", "0.875rem"), "2rem")) }),
      Look.make({
        fontSize: scaled(Css.fluid("1rem", CustomFunction.call(grows, { s: "4vw" }), "2rem")),
      }),
    ]).not.toThrow();
  });

  it("refuses a theme that gives a token that zooms a size that does not", () => {
    const type = Token.vars("accessRunType", { size: "1rem", fluid: "4vw" });

    expect(thrown(() => untyped(Token.theme)(type, { size: "4vw" }))).toBe(
      "InvalidValue Token.theme: accessRunType.size: a length of the viewport or a container, or a term against zoom is not taken. accessRunType.size scales with page zoom in its default: a text size that reads it may not double when the page is zoomed. Bound it by Css.fluid(min, preferred, max).",
    );
    expect(() => [
      Token.theme(type, { size: Css.fluid("1rem", Css.plus("1rem", "1vw"), "2rem") }),
      Token.theme(type, { fluid: "5vw" }),
    ]).not.toThrow();
  });
});

describe("a theme of a token that answers forced colors", () => {
  const theme = untyped(Token.theme);

  it("refuses a theme of a token of Forced.as that gives no answer, and takes one that does", () => {
    const tokens = Token.vars("accessThemed", {
      line: Forced.as("#cccccc", "GrayText"),
      muted: "#666666",
    });

    expect(thrown(() => theme(tokens, { line: "#ff00aa" }))).toBe(
      "InvalidValue Token.theme: accessThemed.line: a value with no answer to forced colors is not taken. accessThemed.line answers forced colors in its default, Forced.as: every theme of it does. Write Forced.as(value, name).",
    );
    expect(() => [
      Token.theme(tokens, { line: Forced.as("#999999", "GrayText") }),
      Token.theme(tokens, { muted: "#ff00aa" }),
    ]).not.toThrow();
  });
});

// Round neon (scratchpad/review/neon): what a style module refuses when it runs, of programs
// that drew text or flashes no reader is owed.
describe("round neon, when a style module runs", () => {
  beforeEach(() => {
    fresh();
  });

  it("refuses a text color of the engine's own color, and takes the color around it", () => {
    // C9: initial drew black text on a dark region at 1.11:1.
    for (const word of ["initial", "revert", "revert-layer", "revert-rule"]) {
      expect(thrown(() => untyped(Look.make)({ color: word }))).toBe(
        `InvalidValue Look.make: color: "${word}" is not taken. A text color of initial or revert draws the engine's own color, which the check does not read: write a color, or inherit or unset for the color around it.`,
      );
      expect(thrown(() => untyped(Look.make)({ WebkitTextFillColor: word }))).toMatch(
        /^InvalidValue Look\.make: WebkitTextFillColor: ".+" is not taken\. A text color of initial/,
      );
      expect(
        thrown(() =>
          untyped(Surface.own)({ label: "accessNeonInk", fill: "transparent", ink: word }),
        ),
      ).toMatch(/^InvalidValue Surface\.own: color: ".+" is not taken\. A text color of initial/);
    }

    expect(() => Look.make({ color: "inherit" })).not.toThrow();
    expect(() => Look.make({ color: "unset" })).not.toThrow();
  });

  it("writes a mask through Surface.mask alone, which states why and lists it", () => {
    expect(thrown(() => untyped(Look.make)({ maskSize: "cover" }))).toBe(
      'InvalidValue Look.make: the key "maskSize" is not taken. It is written by Surface.scrollFade({ axis, size }), which fades a scroller\'s edges by its scroll, or by Surface.mask({ because, ... }), which states that the mask cuts nothing a reader needs: the build reads no other mask, and its report lists the statement.',
    );
    expect(thrown(() => untyped(Surface.mask)({ size: "cover" }))).toMatch(
      /^InvalidValue Surface\.mask/,
    );
    expect(thrown(() => untyped(Surface.mask)({ because: "a mask of nothing" }))).toBe(
      "InvalidValue Surface.mask: no field of a mask is not taken. It takes at least one field of a mask beside because.",
    );
    expect(thrown(() => untyped(Surface.mask)({ because: "a fill", fill: "#000000" }))).toMatch(
      /^InvalidValue Surface\.mask: the key "fill" is not taken\./,
    );

    const css = Sheet.css(
      Surface.mask({ because: "it cuts the edge the next avatar lies over", size: "cover" }),
    );

    expect(css).toContain("mask-size:cover");
    expect(statementsOf(store()).map(({ by, because }) => `${by}: ${because}`)).toContain(
      "Surface.mask: it cuts the edge the next avatar lies over",
    );
  });

  // S5: a mask that changes fades text at a moment the build does not know, unless it follows a
  // scroll, as Surface.scrollFade writes it.
  it("turns the fade and its mask with the writing mode", () => {
    const inline = Sheet.css(
      Surface.scrollFade({ axis: "inline", size: "1rem", writingMode: "vertical-rl" }),
    );

    expect(inline).toContain("writing-mode:vertical-rl");
    expect(inline).toContain("mask-position:0 -1px");
    expect(inline).toContain("linear-gradient(to bottom,");
    expect(inline).toContain("linear-gradient(to top,");
    expect(inline).toContain(":dir(rtl)");

    const block = Sheet.css(
      Surface.scrollFade({ axis: "block", size: "1rem", writingMode: "vertical-rl" }),
    );

    expect(block).toContain("mask-position:-1px 0");
    expect(block).toContain("linear-gradient(to left,");
    expect(block).not.toContain(":dir(rtl)");
    expect(
      Sheet.css(Surface.scrollFade({ axis: "block", size: "1rem", writingMode: "vertical-lr" })),
    ).toContain("linear-gradient(to right,");
  });

  it("changes a mask by Surface.scrollFade's keyframes alone", () => {
    expect(
      thrown(() =>
        untyped(Motion.keyframes)(
          { from: { maskImage: Css.linearGradient("bottom", "#000000", "transparent") } },
          { reduced: "none" },
        ),
      ),
    ).toBe(
      'InvalidValue Motion.keyframes: the key "maskImage" is not taken. A mask that changes is Surface.scrollFade({ axis, size }), which fades a scroller\'s edges by its scroll.',
    );

    const inline = Sheet.css(Surface.scrollFade({ axis: "inline", size: "1.5rem" }));

    // Along the inline axis the fade turns over on a right-to-left element, and only an engine
    // that runs an animation along a scroll draws it; under reduced motion none.
    expect(inline).toContain("@supports (animation-timeline:scroll())");
    expect(inline).toContain("animation-timeline:scroll(self inline)");
    expect(inline).toMatch(/:where\(:dir\(rtl\)\)\{animation-name:k\w+\}/);
    expect(inline).toMatch(
      /@media \(prefers-reduced-motion:reduce\)\{\.\w+\{animation-name:none\}/,
    );
    // Each fade is held to a quarter of the box (round leftovers1: a fade of half the box drew
    // most of its text under 4.5:1 at every middle scroll).
    expect(inline).toContain(
      "0%{mask-image:linear-gradient(to right,#000 calc(100% - min(1.5rem,25%)),transparent calc(100% - 1px))}",
    );
    expect(inline).toContain(
      "100%{mask-image:linear-gradient(to right,transparent 1px,#000 min(1.5rem,25%))}",
    );
    expect(inline).toContain("1%,99%{mask-image:linear-gradient(to right,");
    expect(inline).toContain("mask-position:-1px 0");
    expect(inline).toContain("mask-size:calc(100% + 2px) 100%");

    // The keyframes a right-to-left element runs fade toward the left, and the others toward the
    // right.
    const named = (selector: RegExp): string => {
      const name = selector.exec(inline)?.[1] ?? "";

      return (
        new RegExp(`@keyframes ${name}\\{0%\\{mask-image:linear-gradient\\((to \\w+)`).exec(
          inline,
        )?.[1] ?? ""
      );
    };

    expect(named(/\.\w+\{animation-name:(k\w+)\}/)).toBe("to right");
    expect(named(/:where\(:dir\(rtl\)\)\{animation-name:(k\w+)\}/)).toBe("to left");

    // The element scrolls along its axis, so the reader can bring out what lies under an edge
    // (round leftovers1: on a box of overflow hidden the end edge stayed faded).
    expect(inline).toContain("{overflow-inline:auto}");

    const block = Sheet.css(Surface.scrollFade({ axis: "block", size: "2rem" }));

    expect(block).toContain("animation-timeline:scroll(self)");
    expect(block).not.toContain(":dir(rtl)");
    expect(block).toContain("mask-size:100% calc(100% + 2px)");
    expect(block).toContain("{overflow-block:auto}");

    // It states nothing: the build knows the mask.
    expect(statementsOf(store()).map(({ by }) => by)).not.toContain("Surface.scrollFade");

    expect(thrown(() => untyped(Surface.scrollFade)({ axis: "x", size: "1rem" }))).toBe(
      'InvalidValue Surface.scrollFade: "x" is not taken. Its axis is "inline" or "block".',
    );

    // The size is a length literal of at most 4rem, 4em or 64px, as test/types/scroll-fade.ts
    // holds it in the types.
    const sized = (size: string | number): string =>
      thrown(() => untyped(Surface.scrollFade)({ axis: "block", size }));

    for (const size of ["50%", "12rem", "4.5em", "65px", "2vw", ".5rem", "1.50rem", "red", 16]) {
      expect(sized(size)).toBe(
        `InvalidValue Surface.scrollFade: size: ${JSON.stringify(size)} is not taken. It takes a length literal of at most 4rem, 4em or 64px, as JavaScript prints it, 1.5rem or 24px: a longer fade covers text the reader cannot scroll out of it.`,
      );
    }

    for (const size of ["4rem", "4em", "64px", "0.5rem"]) {
      expect(sized(size)).toBe("nothing");
    }
  });

  // Round keys1 finding 21: a part's animation keys are held as Motion.animate holds its options.
  // A transition ends when its parts' animations end, so a paused one or one along a scroll held
  // the page on its snapshots.
  it("holds a part of a view transition to a run in time that starts at a known moment", () => {
    const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
    let count = 0;

    const part = (
      fields: Readonly<
        Record<string, string | Css.Value<Css.Kind> | Readonly<Record<string, string>>>
      >,
    ) =>
      thrown(() =>
        untyped(ViewTransition.make)(`partTimed${count++}`, {
          group: { animationName: fade, animationDuration: "300ms", ...fields },
        }),
      );

    expect(part({ animationComposition: "add" })).toBe(
      'InvalidValue ViewTransition.make: group.animationComposition: "add" is not taken. A frame added to or accumulated with the part\'s own value draws a value neither states: write the value the frame draws.',
    );
    expect(part({ animationPlayState: "paused" })).toBe(
      'InvalidValue ViewTransition.make: group.animationPlayState: "paused" is not taken. A part of a view transition runs: one that is paused never ends, and holds the transition, and the page, on its snapshots.',
    );
    expect(part({ animationTimeline: Css.scroll() })).toMatch(
      /^InvalidValue ViewTransition\.make: group\.animationTimeline: a value Css made is not taken\. A part of a view transition runs in time/,
    );
    expect(part({ animationRangeStart: "normal" })).toMatch(
      /group\.animationRangeStart: "normal" is not taken\. A part of a view transition runs in time, and takes no range of a timeline\./,
    );

    const delayed =
      "A part of a view transition starts at a moment the build knows, and soon: the page takes no input until the transition ends. Write a time literal from 0s to 1s as JavaScript prints it: 0s, 120ms or 0.5s.";

    const lasting =
      "A part of a view transition ends soon: the page is held on its snapshots, and takes no input, until it ends. Write a time literal from 0s to 1s as JavaScript prints it: 300ms or 0.25s.";

    expect(part({ animationDelay: "-100ms" })).toBe(
      `InvalidValue ViewTransition.make: group.animationDelay: "-100ms" is not taken. ${delayed}`,
    );

    // Round leftovers1: a delay or a run of a day held the page on its snapshots, with input
    // blocked, in Chromium, Firefox and WebKit. And the types refuse a number JavaScript does not
    // print as written (test/types/access.ts), which the run refused only later.
    for (const time of [
      "86400s",
      "1001ms",
      "1.5s",
      ".25s",
      "1e2ms",
      "+0s",
      "0.10s",
      "00s",
      "1.s",
    ]) {
      expect(part({ animationDelay: time })).toBe(
        `InvalidValue ViewTransition.make: group.animationDelay: ${JSON.stringify(time)} is not taken. ${delayed}`,
      );
      expect(part({ animationDuration: time })).toBe(
        `InvalidValue ViewTransition.make: group.animationDuration: ${JSON.stringify(time)} is not taken. ${lasting}`,
      );
    }

    expect(part({ animationDelay: "1s", animationDuration: "1000ms" })).toBe("nothing");
    expect(part({ animationDuration: Css.list("200ms", "2s") })).toMatch(
      /group\.animationDuration: a value Css made is not taken\. A part of a view transition ends soon/,
    );
    // Under reduced motion as at rest: the snapshots inherit the group's run there.
    expect(part({ animationDuration: { rest: "300ms", [Cond.reducedMotion]: "86400s" } })).toMatch(
      /group\.animationDuration: "86400s" is not taken/,
    );
    expect(part({ animationDelay: Css.plus("100ms", "1s") })).toMatch(
      /group\.animationDelay: a value Css made is not taken/,
    );
    // Under reduced motion as at rest.
    expect(part({ animationDelay: { rest: "0s", [Cond.reducedMotion]: "-1s" } })).toMatch(
      /group\.animationDelay: "-1s" is not taken/,
    );

    expect(part({ animationDelay: "120ms", animationPlayState: "running" })).toBe("nothing");
    // A part that retimes the browser's own animation names no keyframes.
    expect(
      thrown(() =>
        ViewTransition.makeClass("partTimedSlow", { group: { animationDuration: "1s" } }),
      ),
    ).toBe("nothing");
  });

  it("holds a part of a view transition to one run of 7 changes at most", () => {
    const flash = Motion.keyframes({
      from: { opacity: 0 },
      "50%": { opacity: 1 },
      to: { opacity: 0 },
    });

    // C11: 0 to 1 to 0 in 100ms, 20 times, was emitted.
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessNeonTwenty", {
          new: { animationName: flash, animationDuration: "100ms", animationIterationCount: 20 },
        }),
      ),
    ).toBe(
      "InvalidValue ViewTransition.make: new.animationIterationCount: 20 is not taken. A part of a view transition plays once, as the document changes once: a count of more repeats its frames as flashes (WCAG 2.2 2.3.1). Leave the count out, or write 1.",
    );

    const stops = Object.fromEntries(
      ["0%", "15%", "30%", "45%", "60%", "75%", "90%"].map((stop, at) => [
        stop,
        { opacity: at % 2 },
      ]),
    );

    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessNeonBlink", {
          old: { animationName: untyped(Motion.keyframes)(stops), animationDuration: "1s" },
        }),
      ),
    ).toMatch(
      /^InvalidValue ViewTransition\.make: old\.animationName: keyframes that change 8 times is not taken\. A part of a view transition changes 7 times at most/,
    );

    expect(() =>
      untyped(ViewTransition.make)("accessNeonStated", {
        old: {
          animationName: untyped(Motion.keyframes)(stops, {
            flashes: Motion.noFlash({ because: "a probe of a statement" }),
          }),
          animationDuration: "1s",
        },
      }),
    ).not.toThrow();

    // Round gemini1: the stated keyframes above answered for the same frames made with no
    // statement, here and on any element.
    expect(
      thrown(() =>
        untyped(ViewTransition.make)("accessNeonTwin", {
          old: { animationName: untyped(Motion.keyframes)(stops), animationDuration: "1s" },
        }),
      ),
    ).toMatch(
      /^InvalidValue ViewTransition\.make: old\.animationName: keyframes that change 8 times/,
    );

    expect(() =>
      ViewTransition.make("accessNeonOnce", {
        new: { animationName: flash, animationDuration: "100ms", animationIterationCount: 1 },
      }),
    ).not.toThrow();
  });
});

describe("an edge under forced colors", () => {
  // M2: Firefox draws Highlight at 2.94:1 on Canvas. An edge lies on an author's fill, which
  // forced colors draw as Canvas, Field or ButtonFace.
  it("is drawn in the system colors 3:1 from each of those fills in every palette", () => {
    const seen = forcedSystemColors.filter((name) =>
      forcedPalettes.every((palette) =>
        ["canvas", "field", "buttonface"].every((fill) => {
          const [r = 0, g = 0, b = 0, a = 1] = palette[name.toLowerCase()] ?? [];
          const [fr = 0, fg = 0, fb = 0, fa = 1] = palette[fill] ?? [];
          const under = over(painted([fr / 255, fg / 255, fb / 255, fa]), painted([1, 1, 1, 1]));

          return worst(over(painted([r / 255, g / 255, b / 255, a]), under), under) >= 3;
        }),
      ),
    );

    expect(seen).toEqual(Forced.edgeColors);
    expect(thrown(() => untyped(Forced.edge)({ color: "Highlight", inside: false }))).toMatch(
      /^InvalidValue Forced\.edge: color: "Highlight" is not taken\. An edge lies on an author's fill/,
    );
  });

  it("checks selection text against Chromium's darker Linux selection background", () => {
    expect(leastForced("SelectedItemText", "SelectedItem")).toBeCloseTo(5.37, 2);
  });

  // Round gemini1: reading Chromium's palettes alone failed no test, as no ring a constructor
  // draws is below 3:1 in Firefox's alone. The reader is held here: Canvas over Highlight is
  // 8.7:1 and more in Chromium, and 2.94:1 in Firefox's.
  it("reads a ring over another pair's fill in Firefox's palette, and a pair's own in Chromium's", () => {
    expect(leastForced("Canvas", "Highlight")).toBeCloseTo(2.94, 2);
    expect(leastForced("HighlightText", "Highlight")).toBeGreaterThan(8);
  });
});
