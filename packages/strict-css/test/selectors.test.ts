// The pseudo-elements and the conditions of selectors beside the ones every engine shares: the
// rules each is written as, the names it is held to, and what it refuses. A look is drawn and
// its stylesheet read back, with the class left out: `&` stands for it.
import { afterEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Highlight from "../src/Highlight.ts";
import { holdTo } from "../src/internal/baseline.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as ShadowPart from "../src/ShadowPart.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

// The rules of a look, the class as `&`, a mark as `MARK` and a transition's hashed name as `VT`.
const rulesOf = (look: Look.Any): string => {
  const css = Sheet.css(look);
  const name = classOf(look);
  const start = css.indexOf(`.${name}`);

  return css
    .slice(start, css.indexOf("}}", start) + 1)
    .replaceAll(`.${name}`, "&")
    .replaceAll(/M[a-z]{5}0/g, "MARK");
};

const make = untyped(Look.make);

describe("a pseudo-element the engines read under names of their own", () => {
  it("is a rule for each name, never a list of them", () => {
    const thumb = Look.make({ "::slider-thumb": Surface.decor({ fill: "#102030" }) });

    expect(rulesOf(thumb)).toBe(
      "&::-webkit-slider-thumb{background-color:#102030}&::-moz-range-thumb{background-color:#102030}",
    );
  });

  it("keeps one rule a name where two classes declare the same, and no list of two names", () => {
    const one = Look.make({ "::slider-track": { blockSize: "4px" } });

    const two = Look.make({
      "::slider-track": { blockSize: { rest: "4px", [Cond.active]: "6px" } },
    });

    const css = Sheet.css(one, two);
    const [first, second] = [classOf(one), classOf(two)].sort();

    expect(css).toContain(
      `.${first}::-webkit-slider-runnable-track,.${second}::-webkit-slider-runnable-track{block-size:4px}`,
    );
    expect(css).toContain(
      `.${first}::-moz-range-track,.${second}::-moz-range-track{block-size:4px}`,
    );
    expect(css).not.toMatch(/-webkit-slider-runnable-track,[^{]*-moz-range-track/);
  });

  it("writes a branch under each name", () => {
    const fill = Look.make({
      "::slider-fill": Surface.decor({ fill: { rest: "#000000", [Cond.hover]: "#ffffff" } }),
    });

    expect(rulesOf(fill)).toBe(
      "&::-moz-range-progress{background-color:#000}&:where(:hover)::-moz-range-progress{background-color:#fff}",
    );
  });

  it.each([
    ["::scrollbar", "::-webkit-scrollbar"],
    ["::scrollbar-thumb", "::-webkit-scrollbar-thumb"],
    ["::scrollbar-track", "::-webkit-scrollbar-track"],
    ["::scrollbar-track-piece", "::-webkit-scrollbar-track-piece"],
    ["::scrollbar-button", "::-webkit-scrollbar-button"],
    ["::scrollbar-corner", "::-webkit-scrollbar-corner"],
    ["::resizer", "::-webkit-resizer"],
  ])("writes %s as %s", (key, written) => {
    expect(rulesOf(make({ [key]: Surface.decor({ fill: "#102030" }) }))).toBe(
      `&${written}{background-color:#102030}`,
    );
  });

  it.each([
    [
      "::-webkit-slider-thumb",
      "Write ::slider-thumb: the stylesheet writes each engine's name of it.",
    ],
    [
      "::-moz-range-progress",
      "Write ::slider-fill: the stylesheet writes each engine's name of it.",
    ],
    ["::-webkit-scrollbar", "Write ::scrollbar: the stylesheet writes the engines' name of it."],
    ["::-webkit-input-placeholder", "A legacy name: write ::placeholder."],
    ["::scroll-button(left)", "A physical side: write ::scroll-button(inline-start)."],
    [
      "::scroll-button(*)",
      "Every button at once: write each of the four, so that no button has a key twice.",
    ],
  ])("refuses %s with the key to write", (key, sentence) => {
    expect(said(() => make({ [key]: { color: "#000000" } }))).toBe(
      `Look.make: the key ${JSON.stringify(key)} is not taken. ${sentence}`,
    );
  });

  it("refuses a pseudo-element of no engine", () => {
    expect(said(() => make({ "::slider-thumbs": { color: "#000000" } }))).toMatch(
      /^Look\.make: the key "::slider-thumbs" is not taken\. It is no pseudo-element a look draws: ::before, /,
    );
  });
});

describe("a pseudo-element Chromium reads", () => {
  it.each([
    [
      "::scroll-marker",
      Look.make({ "::scroll-marker": { content: Css.content([Css.str("•")], { alt: "Slide" }) } }),
      'content:"•"/"Slide"',
    ],
    [
      "::scroll-marker-group",
      Look.make({ "::scroll-marker-group": { display: "flex" } }),
      "display:flex",
    ],
    [
      "::scroll-button(inline-start)",
      Look.make({
        "::scroll-button(inline-start)": { content: Css.content([Css.str("‹")], { alt: "Back" }) },
      }),
      'content:"‹"/"Back"',
    ],
    [
      "::scroll-button(block-end)",
      Look.make({ "::scroll-button(block-end)": { opacity: 0.5 } }),
      "opacity:.5",
    ],
    [
      "::column",
      Look.make({ "::column": { scrollSnapAlign: "center" } }),
      "scroll-snap-align:center",
    ],
    [
      "::search-text",
      Look.make({ "::search-text": { textDecorationLine: "underline" } }),
      "text-decoration-line:underline",
    ],
    [
      "::picker(select)",
      Look.make({ "::picker(select)": { appearance: "base-select" } }),
      "appearance:base-select",
    ],
  ])("writes %s as itself", (key, look, declaration) => {
    expect(rulesOf(look)).toBe(`&${key}{${declaration}}`);
  });

  it("is held to the build's baseline", () => {
    holdTo(2);

    expect(said(() => Look.make({ "::scroll-marker": { color: "#102030" } }))).toMatch(
      /^Look\.make: the key "::scroll-marker" is not taken\. Chromium alone reads it, and this build takes what 2 of the 3 engines read: the option engines\.$/,
    );
    expect(said(() => Look.make({ "::scrollbar": { inlineSize: "8px" } }))).toBe("nothing");

    holdTo(3);

    expect(said(() => Look.make({ "::scrollbar": { inlineSize: "8px" } }))).toMatch(
      /Chromium and WebKit alone read it/,
    );
    expect(said(() => Look.make({ "::slider-thumb": { inlineSize: "8px" } }))).toBe("nothing");
  });

  afterEach(() => {
    holdTo(0);
  });

  it("takes the keys the engine applies, and refuses the rest", () => {
    expect(said(() => make({ "::search-text": { paddingBlock: "1px" } }))).toMatch(
      /^Look\.make: ::search-text: the key "paddingBlock" is not taken\. No browser applies it to ::search-text: /,
    );
  });
});

describe("a highlight", () => {
  it("is a name a script registers, and the key that draws it", () => {
    const hit = Highlight.make("search-hit");
    const key = Highlight.pseudoElement(hit);

    expect(hit).toBe("search-hit");
    expect(key).toBe("::highlight(search-hit)");
    expect(rulesOf(Look.make({ [key]: Surface.decor({ fill: "#fde047" }) }))).toBe(
      "&::highlight(search-hit){background-color:#fde047}",
    );
  });

  it("refuses a name that is none, in the constructor and in a key typed by hand", () => {
    expect(
      ["1hit", "none", "a b", "", "a.b"].map((name) => said(() => untyped(Highlight.make)(name))),
    ).toEqual(
      ["1hit", "none", "a b", "", "a.b"].map(
        (name) =>
          `Highlight.make: ${JSON.stringify(name)} is not taken. It takes a name of at most 256 characters in letters, digits, - and _, that starts with no digit and is no keyword of CSS.`,
      ),
    );
    expect(said(() => make({ "::highlight(a b)": { color: "#000000" } }))).toBe(
      'Look.make: ::highlight(a b): "a b" is not taken. It takes a name of at most 256 characters in letters, digits, - and _, that starts with no digit and is no keyword of CSS.',
    );
  });

  it("takes the keys a highlight draws, and refuses the rest", () => {
    expect(said(() => make({ "::highlight(hit)": { fontWeight: 700 } }))).toMatch(
      /^Look\.make: ::highlight\(hit\): the key "fontWeight" is not taken\. No browser applies it to ::highlight\(hit\): /,
    );
  });

  it("is left to no caller by a contract", () => {
    expect(
      said(() =>
        untyped(Part.make)("k", Part.noFacts, { deny: [], pseudos: ["::highlight(hit)"] }),
      ),
    ).toMatch(/^Part\.make: "::highlight\(hit\)" is not taken\. It takes one of ::before, /);
  });
});

describe("a part of a shadow tree", () => {
  it("is a name the element writes, and the key that draws it", () => {
    const label = ShadowPart.make("label");

    expect(label).toBe("label");
    expect(
      rulesOf(
        Look.make({
          [ShadowPart.pseudoElement(label)]: {
            color: { rest: "#000000", [Cond.hover]: "#ffffff" },
          },
        }),
      ),
    ).toBe("&::part(label){color:#000}&:where(:hover)::part(label){color:#fff}");
  });

  it("takes every key a look sets", () => {
    expect(said(() => Look.make({ "::part(box)": { paddingBlock: "1px", display: "grid" } }))).toBe(
      "nothing",
    );
  });
});

describe("a view transition's pseudo-elements", () => {
  it("are keys of a look, under the transition's name in the stylesheet", () => {
    const hero = ViewTransition.make("selectorsHero", { group: { animationDuration: "1s" } });

    const key = ViewTransition.pseudoElement(hero, "old");

    const look = Look.make({
      [key]: {
        animationDuration: { rest: "300ms", [Cond.activeViewTransitionType("slide")]: "1s" },
      },
    });

    const css = Sheet.css(look);

    expect(key).toBe("::view-transition-old(selectorsHero)");
    expect(rulesOf(look).replaceAll(/\(v[0-9a-z]{6}\)/g, "(VT)")).toBe(
      "&::view-transition-old(VT){animation-duration:300ms}&:where(:active-view-transition-type(slide),:active-view-transition-type(slide) *)::view-transition-old(VT){animation-duration:1s}",
    );
    // The transition's own name is the one its rule and the key are written under.
    expect(css).toMatch(/::view-transition-old\((v[0-9a-z]{6})\)\{animation-duration:300ms\}/);
  });

  it("name an exposed transition and a class as they are", () => {
    const shown = ViewTransition.exposed("selectorsShown", { group: { animationDuration: "1s" } });

    const slow = ViewTransition.makeClass("selectorsSlow", { group: { animationDuration: "1s" } });

    expect(
      rulesOf(Look.make({ [ViewTransition.pseudoElement(shown, "group")]: { zIndex: 1 } })),
    ).toBe("&::view-transition-group(selectorsShown){z-index:1}");
    expect(
      rulesOf(Look.make({ [ViewTransition.pseudoElement(slow, "imagePair")]: { zIndex: 1 } })),
    ).toMatch(/^&::view-transition-image-pair\(\*\.w[0-9a-z]{6}\)\{z-index:1\}$/);
    expect(ViewTransition.pseudoElement(slow, "new")).toBe(
      "::view-transition-new(*.selectorsSlow)",
    );
  });

  it("refuses a transition nobody made, and one made twice under one name", () => {
    expect(said(() => make({ "::view-transition-new(selectorsNone)": { zIndex: 1 } }))).toBe(
      'Look.make: the key "::view-transition-new(selectorsNone)" is not taken. No view transition is named "selectorsNone": the key is made from the transition, by ViewTransition.pseudoElement.',
    );

    ViewTransition.make("selectorsTwice", { group: { animationDuration: "1s" } });
    ViewTransition.exposed("selectorsTwice", { group: { animationDuration: "1s" } });

    expect(said(() => make({ "::view-transition-new(selectorsTwice)": { zIndex: 1 } }))).toBe(
      'Look.make: the key "::view-transition-new(selectorsTwice)" is not taken. ViewTransition.make and ViewTransition.exposed both made a transition named "selectorsTwice": give one another name.',
    );
    expect(said(() => make({ "::view-transition-old(*)": { zIndex: 1 } }))).toBe(
      'Look.make: the key "::view-transition-old(*)" is not taken. Every transition at once: write a class of ViewTransition.makeClass, or a transition.',
    );
  });

  it("takes a transition of a name in letters, digits, - and _ alone", () => {
    const dotted = ViewTransition.make("selectors.dotted", { group: { animationDuration: "1s" } });

    expect(said(() => untyped(ViewTransition.pseudoElement)(dotted, "old"))).toBe(
      'ViewTransition.pseudoElement: "selectors.dotted" is not taken. It takes a name of at most 256 characters in letters, digits, - and _, that starts with no digit and is no keyword of CSS.',
    );
    expect(said(() => untyped(ViewTransition.pseudoElement)({}, "old"))).toMatch(
      /^ViewTransition\.pseudoElement: an object of no key is not taken\. It takes a transition or a class this module made/,
    );
  });

  it("writes the root's own", () => {
    expect(rulesOf(Look.make({ "::view-transition": { position: "fixed" } }))).toBe(
      "&::view-transition{position:fixed}",
    );
  });
});

describe("a condition of a selector", () => {
  const ruleOf = (cond: string): string =>
    rulesOf(make({ opacity: { rest: 1, [cond]: 0 } })).replace("&{opacity:1}", "");

  it.each([
    [Cond.state("busy"), "&:where(:state(busy)){opacity:0}"],
    [Cond.not(Cond.state("busy")), "&:where(:not(:state(busy))){opacity:0}"],
    [Cond.targetCurrent, "&:where(:target-current){opacity:0}"],
    [Cond.targetBefore, "&:where(:target-before){opacity:0}"],
    [Cond.targetAfter, "&:where(:target-after){opacity:0}"],
    [
      Cond.activeViewTransition,
      "&:where(:active-view-transition,:active-view-transition *){opacity:0}",
    ],
    [
      Cond.not(Cond.activeViewTransition),
      "&:where(:not(:active-view-transition,:active-view-transition *)){opacity:0}",
    ],
    [
      Cond.activeViewTransitionType("slide"),
      "&:where(:active-view-transition-type(slide),:active-view-transition-type(slide) *){opacity:0}",
    ],
  ])("writes %s", (cond, rule) => {
    expect(ruleOf(cond)).toBe(rule);
  });

  it("refuses a name that is a keyword, typed by hand too", () => {
    expect(said(() => untyped(Cond.state)("none"))).toMatch(/^Cond\.state: "none" is not taken\./);
    expect(said(() => ruleOf(":state(none)"))).toBe(
      'a condition: ":state(none)" is not taken. A name is no keyword of CSS.',
    );
    expect(said(() => ruleOf(":active-view-transition-type(auto)"))).toBe(
      'a condition: ":active-view-transition-type(auto)" is not taken. A name is no keyword of CSS.',
    );
  });

  it("holds a type of a transition to be a transition", () => {
    expect(
      said(() =>
        ruleOf(
          untyped(Cond.and)(
            Cond.activeViewTransitionType("slide"),
            Cond.not(Cond.activeViewTransition),
          ),
        ),
      ),
    ).toMatch(/holds for no element/);
  });

  it("holds the three places of a scroll marker apart", () => {
    expect(
      said(() =>
        Look.make({ opacity: { rest: 1, [Cond.targetCurrent]: 0, [Cond.targetAfter]: 0.5 } }),
      ),
    ).toBe("nothing");
    expect(said(() => ruleOf(untyped(Cond.and)(Cond.targetCurrent, Cond.targetBefore)))).toMatch(
      /holds for no element/,
    );
  });
});

describe("a state of a pseudo-element's own", () => {
  afterEach(() => {
    holdTo(0);
  });

  it("is written after the pseudo-element, under it alone", () => {
    const look = Look.make({
      "::scroll-marker": {
        content: Css.content([Css.str("•")], { alt: "Slide" }),
        color: { rest: "#000000", [Cond.targetCurrent]: "#ffffff", [Cond.targetBefore]: "#808080" },
        opacity: { rest: 1, [Cond.not(Cond.targetCurrent)]: 0.5 },
      },
      "::scroll-button(inline-end)": {
        content: Css.content([Css.str("›")], { alt: "Next" }),
        color: { rest: "#000000", [Cond.and(Cond.disabled, Cond.hover)]: "#404040" },
      },
      color: { rest: "#000000", [Cond.targetCurrent]: "#ffffff" },
    });

    const css = Sheet.css(look);

    expect(css).toMatch(/\.[\w]+::scroll-marker:target-current\{color:#fff\}/);
    expect(css).toMatch(/\.[\w]+::scroll-marker:target-before\{color:#808080\}/);
    expect(css).toMatch(/\.[\w]+::scroll-marker:not\(:target-current\)\{opacity:\.5\}/);
    expect(css).toMatch(
      /\.[\w]+:where\(:hover\)::scroll-button\(inline-end\):disabled\{color:#404040\}/,
    );
    // Of the element itself, a marker that is a link.
    expect(css).toMatch(/\.[\w]+:where\(:target-current\)\{color:#fff\}/);
  });

  // `::cue:past` is no selector: a part of a caption is read before or after the current one by
  // the argument of `::cue()`.
  it("is the argument of a cue: its part read before or after the current one", () => {
    const look = Look.make({
      "::cue": {
        color: { rest: "#ffffff", [Cond.past]: "#808080", [Cond.future]: "#c0c0c0" },
        textDecorationLine: {
          rest: "none",
          [Cond.and(Cond.not(Cond.past), Cond.hover)]: "underline",
        },
      },
    });

    const css = Sheet.css(look);

    expect(css).toMatch(/\.[\w]+::cue\{color:#fff\}/);
    expect(css).toMatch(/\.[\w]+::cue\(:past\)\{color:#808080\}/);
    expect(css).toMatch(/\.[\w]+::cue\(:future\)\{color:#c0c0c0\}/);
    expect(css).toMatch(
      /\.[\w]+:where\(:hover\)::cue\(:not\(:past\)\)\{text-decoration-line:underline\}/,
    );
    expect(css).not.toMatch(/::cue:/);
  });

  it("writes the part of a caption read now as the argument, held to Chromium", () => {
    const now = { "::cue": { color: { rest: "#ffffff", [Cond.current]: "#ffff00" } } } as const;

    expect(Sheet.css(Look.make(now))).toMatch(/\.[\w]+::cue\(:current\)\{color:#ff0\}/);

    holdTo(2);

    expect(said(() => Look.make(now))).toMatch(/Chromium alone reads it/);
  });

  it("holds the argument of a cue to the engines that read it", () => {
    holdTo(3);

    expect(said(() => Look.make({ "::cue": { color: "#ffffff" } }))).toBe("nothing");
    expect(
      said(() => Look.make({ "::cue": { color: { rest: "#ffffff", [Cond.past]: "#808080" } } })),
    ).toMatch(
      /Chromium and WebKit alone read it, and this build takes what 3 of the 3 engines read/,
    );

    holdTo(2);

    expect(
      said(() => Look.make({ "::cue": { color: { rest: "#ffffff", [Cond.past]: "#808080" } } })),
    ).toBe("nothing");
  });
});

describe("a place among the marked children", () => {
  const rowMark = Cond.mark("selectorsRow");
  const cellMark = Cond.mark("selectorsCell");

  it("counts the children that have the mark", () => {
    expect(
      rulesOf(Look.make({ opacity: { rest: 1, [Cond.nth(2, 1, rowMark)]: 0.5 } })).replace(
        "&{opacity:1}",
        "",
      ),
    ).toBe("&:where(:nth-child(2n+1 of .MARK)){opacity:.5}");
    expect(
      rulesOf(Look.make({ opacity: { rest: 1, [Cond.nthLast(3, -1, rowMark)]: 0.5 } })).replace(
        "&{opacity:1}",
        "",
      ),
    ).toBe("&:where(:nth-last-child(3n-1 of .MARK)){opacity:.5}");
  });

  it("compares two places of one mark exactly, and of two marks or of all children not at all", () => {
    const branch = (cond: string): string => said(() => make({ opacity: { rest: 1, [cond]: 0 } }));

    expect(branch(untyped(Cond.and)(Cond.nth(2, 1, rowMark), Cond.nth(2, 0, rowMark)))).toMatch(
      /two places among the children that no child is at both of/,
    );
    expect(branch(Cond.and(Cond.nth(2, 1, rowMark), Cond.nth(2, 0, cellMark)))).toBe("nothing");
    expect(branch(Cond.and(Cond.nth(2, 1, rowMark), Cond.even))).toBe("nothing");
  });

  it("refuses a mark nobody made", () => {
    expect(
      said(() => make({ opacity: { rest: 1, [":nth-child(2n+1 of ~selectorsNobody)"]: 0 } })),
    ).toMatch(
      /^a condition: ":nth-child\(2n\+1 of ~selectorsNobody\)" is not taken\. No mark is named "selectorsNobody"/,
    );
  });
});

describe("two languages", () => {
  it("never hold at once, where neither is a dialect of the other", () => {
    const branch = (cond: string): string => said(() => make({ opacity: { rest: 1, [cond]: 0 } }));

    expect(branch(untyped(Cond.and)(Cond.lang("en"), Cond.lang("fr")))).toMatch(
      /in two languages, and an element is in one/,
    );
    expect(branch(untyped(Cond.and)(Cond.lang("EN"), Cond.lang("de-DE")))).toMatch(
      /in two languages, and an element is in one/,
    );
    expect(
      said(() =>
        Look.make({
          quotes: { rest: "auto", [Cond.lang("en")]: "none", [Cond.lang("fr")]: "auto" },
        }),
      ),
    ).toBe("nothing");
  });

  it("can both hold where one is of the other's language", () => {
    expect(
      [
        Cond.and(Cond.lang("en"), Cond.lang("en-GB")),
        Cond.and(Cond.lang("en"), Cond.lang("en_US")),
        Cond.and(Cond.lang("de-DE"), Cond.lang("de-Latn")),
        Cond.and(Cond.lang("zh-TW"), Cond.lang("zh-Hant")),
      ].map((cond) => thrown(() => make({ opacity: { rest: 1, [cond]: 0 } }))),
    ).toEqual(["nothing", "nothing", "nothing", "nothing"]);
    expect(
      said(() => make({ opacity: { rest: 1, [Cond.lang("en")]: 0, [Cond.lang("en-GB")]: 0.5 } })),
    ).toMatch(/can both hold/);
  });
});

describe("a contract's pseudo-elements", () => {
  it("leaves a caller one written with letters of its own", () => {
    const contract = Part.make("contract", Part.noFacts, {
      allow: [],
      pseudos: ["::scrollbar-thumb"],
    });

    expect(
      said(() =>
        Part.override(
          contract,
          Look.make({ "::scrollbar-thumb": Surface.decor({ fill: "#102030" }) }),
        ),
      ),
    ).toBe("nothing");
    expect(
      said(() =>
        untyped(Part.override)(
          contract,
          Look.make({ "::scrollbar-track": Surface.decor({ fill: "#102030" }) }),
        ),
      ),
    ).toMatch(/^Part\.override: /);
  });
});
