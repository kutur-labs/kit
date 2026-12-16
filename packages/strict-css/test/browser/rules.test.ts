// Runs in Chromium, Firefox and WebKit: what each rule a value names does in the engine. A
// family's faces are in the document's fonts, a counter style writes its symbols, a fallback
// moves an anchored element that overflows, a page's rule and its margin boxes are kept, and a
// view transition's pseudo-elements take their rules. What an engine does not read is said by
// name below, so a skipped check is one the test knows of.
import { describe, expect, it } from "vitest";

import answers from "../../scripts/engines.json" with { type: "json" };
import * as Cond from "../../src/Cond.ts";
import * as CounterStyle from "../../src/CounterStyle.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as FontFace from "../../src/FontFace.ts";
import * as FontFeatures from "../../src/FontFeatures.ts";
import * as FontPalette from "../../src/FontPalette.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Page from "../../src/Page.ts";
import * as PositionTry from "../../src/PositionTry.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
import { animated, size } from "../animated.ts";
import { classOf } from "../untyped.ts";

const engine = /firefox/i.test(navigator.userAgent)
  ? "firefox"
  : /chrome/i.test(navigator.userAgent)
    ? "chromium"
    : "webkit";

const drawnWith = (css: string): HTMLStyleElement => {
  const sheet = document.createElement("style");

  sheet.textContent = css;
  document.head.append(sheet);

  return sheet;
};

const boxOf = (className: string, tag = "div", text = ""): HTMLElement => {
  const box = document.createElement(tag);

  box.className = className;
  box.textContent = text;
  document.body.append(box);

  return box;
};

// The rules of a stylesheet the engine kept, by their constructor's name.
const keptIn = (sheet: HTMLStyleElement): ReadonlyArray<CSSRule> =>
  Array.from(sheet.sheet?.cssRules ?? []);

const named = (rule: CSSRule): string => rule.constructor.name;

describe("FontFace", () => {
  it("puts each face in the document's fonts under the name the look's font-family reads", () => {
    const inter = FontFace.family(
      FontFace.make({
        sources: [
          FontFace.local("Arial"),
          FontFace.source(Css.url("/browser-inter.woff2"), { format: "woff2" }),
        ],
        weight: [100, 900],
        display: "swap",
        unicodeRange: ["U+0000-00FF"],
      }),
      FontFace.make({
        sources: [FontFace.source(Css.url("/browser-inter-italic.woff2"), { format: "woff2" })],
        weight: 400,
        style: "italic",
      }),
    );

    const look = Look.make({ fontFamily: Css.fontStack(inter, "monospace") });
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      const [name = ""] = getComputedStyle(box)
        .fontFamily.split(",")
        .map((part) => part.trim());

      const faces = Array.from(document.fonts)
        .filter((face) => face.family.replaceAll('"', "") === name.replaceAll('"', ""))
        .map((face) => [face.weight, face.style, face.display, face.unicodeRange.toUpperCase()]);

      expect(name).toMatch(/^"?f[\da-z]{6}"?$/);
      expect(faces).toEqual([
        ["100 900", "normal", "swap", "U+0-FF"],
        ["400", "italic", "auto", "U+0-10FFFF"],
      ]);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("CounterStyle", () => {
  it("writes its symbols where a counter is drawn with it, and in a list's markers", () => {
    const wide = CounterStyle.make({ system: "cyclic", symbols: ["WWWWWWWW"], suffix: "" });

    const counted = Look.make({
      display: "inline-block",
      fontFamily: Css.fontStack("monospace"),
      "::before": {
        content: Css.content([Css.counter(Css.ident("browserItem"), { style: wide })]),
      },
    });

    const plain = Look.make({ display: "inline-block", fontFamily: Css.fontStack("monospace") });
    const listed = Look.make({ listStyleType: wide });
    const sheet = drawnWith(Sheet.css(counted, plain, listed));
    const drawn = boxOf(classOf(counted));
    const text = boxOf(classOf(plain), "div", "WWWWWWWW");
    const item = boxOf(classOf(listed), "li", "x");

    try {
      // The counter is written with the style's symbol: as wide as the same text.
      expect(drawn.getBoundingClientRect().width).toBeGreaterThan(20);
      expect(drawn.getBoundingClientRect().width).toBeCloseTo(
        text.getBoundingClientRect().width,
        2,
      );
      expect(keptIn(sheet).map(named)).toContain("CSSCounterStyleRule");
      expect(getComputedStyle(item).listStyleType).toMatch(/^c[\da-z]{6}$/);
    } finally {
      sheet.remove();
      drawn.remove();
      text.remove();
      item.remove();
    }
  });
});

describe("PositionTry", () => {
  // Every engine pinned reads anchor positioning; one that did not would fail here by name.
  it("is read by the engine", () => {
    expect(CSS.supports("position-try-fallbacks", "flip-block")).toBe(true);
  });

  it("moves an anchored element that overflows to where the fallback places it", () => {
    const above = PositionTry.make({ positionArea: "block-start", marginBlockEnd: "3px" });

    const anchor = Look.make({
      anchorName: Css.anchorName("browserAnchor"),
      position: "fixed",
      insetBlockEnd: "0px",
      insetInlineStart: "40px",
      inlineSize: "40px",
      blockSize: "20px",
    });

    const popup = Look.make({
      position: "fixed",
      positionAnchor: Css.anchorName("browserAnchor"),
      positionArea: "block-end",
      positionTryFallbacks: above,
      inlineSize: "30px",
      blockSize: "30px",
    });

    const sheet = drawnWith(Sheet.css(anchor, popup));
    const anchored = boxOf(classOf(anchor));
    const placed = boxOf(classOf(popup));

    try {
      const at = anchored.getBoundingClientRect();
      const drawn = placed.getBoundingClientRect();

      // Below the anchor it is outside the viewport: the fallback draws it above, with its margin.
      expect(Math.round(at.top - drawn.bottom)).toBe(3);
      expect(keptIn(sheet).map(named)).toContain("CSSPositionTryRule");
    } finally {
      sheet.remove();
      anchored.remove();
      placed.remove();
    }
  });
});

describe("Page", () => {
  // What each engine keeps of a page's rule: its margin boxes as rules inside it, and the
  // name an element's `page` computes to. WebKit reads the property and computes no value.
  const reads = {
    chromium: { boxes: true, computed: true },
    firefox: { boxes: false, computed: true },
    webkit: { boxes: false, computed: false },
  }[engine];

  it("keeps the page's rule under the name the element's page reads, with what the engine reads of it", () => {
    const paper = Page.make({
      size: ["a4", "landscape"],
      margins: { top: "20mm", left: "15mm" },
      boxes: { "bottom-center": { content: Css.str("page"), fontSize: size("10px") } },
      first: { margins: { top: "40mm" } },
    });

    const look = Look.make({ page: paper });
    const css = Sheet.css(look);
    const sheet = drawnWith(css);
    const box = boxOf(classOf(look));
    const name = /page:(\w+)/.exec(css)?.[1] ?? "";

    try {
      const pages = keptIn(sheet).filter(
        (rule): rule is CSSPageRule => rule instanceof CSSPageRule,
      );

      expect(pages.map((rule) => rule.selectorText)).toEqual([name, `${name}:first`]);
      expect(pages.map((rule) => rule.style.marginTop)).toEqual(["20mm", "40mm"]);
      expect(pages[0]?.style.marginLeft).toBe("15mm");
      expect(CSS.supports("page", "auto")).toBe(true);
      expect(getComputedStyle(box).getPropertyValue("page")).toBe(reads.computed ? name : "");
      expect(pages[0]?.style.getPropertyValue("size")).toBe("a4 landscape");
      expect(
        Array.from(pages[0]?.cssRules ?? []).map((rule) => rule.cssText.replaceAll(/\s+/g, " ")),
      ).toEqual(reads.boxes ? ['@bottom-center { content: "page"; font-size: 10px; }'] : []);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("ViewTransition", () => {
  it("is read by the engine", () => {
    expect(CSS.supports("view-transition-name", "thing")).toBe(true);
  });

  it("names the element's snapshot, and draws its pseudo-elements with the transition's rules", async () => {
    const hero = ViewTransition.make("browserHero", {
      group: { animationDuration: "0.7s" },
      old: { animationName: "none", opacity: 0.25 },
    });

    const look = Look.make({ viewTransitionName: hero, inlineSize: "20px", blockSize: "20px" });
    const css = Sheet.css(look);
    const sheet = drawnWith(css);
    const box = boxOf(classOf(look));
    const name = /view-transition-name:(\w+)/.exec(css)?.[1] ?? "";

    try {
      expect(getComputedStyle(box).getPropertyValue("view-transition-name")).toBe(name);
      expect(
        keptIn(sheet).flatMap((rule) => (rule instanceof CSSStyleRule ? [rule.selectorText] : [])),
      ).toEqual(
        expect.arrayContaining([
          `::view-transition-group(${name})`,
          `::view-transition-old(${name})`,
        ]),
      );

      const transition = document.startViewTransition(() => {
        box.style.blockSize = "40px";
      });

      await transition.ready;

      const root = document.documentElement;

      expect(getComputedStyle(root, `::view-transition-group(${name})`).animationDuration).toBe(
        "0.7s",
      );
      expect(getComputedStyle(root, `::view-transition-old(${name})`).opacity).toBe("0.25");

      transition.skipTransition();
      await transition.finished;
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("ViewTransition.exposed and ViewTransition.makeClass", () => {
  it("names a snapshot by the name given, and draws a class's parts for each element of the class", async () => {
    const card = ViewTransition.exposed("browserCard", {
      old: { opacity: 0.5 },
    });

    const slow = ViewTransition.makeClass("browserSlow", { group: { animationDuration: "0.9s" } });

    const look = Look.make({
      viewTransitionName: card,
      viewTransitionClass: slow,
      inlineSize: "20px",
      blockSize: "20px",
    });

    const css = Sheet.css(look);
    const sheet = drawnWith(css);
    const box = boxOf(classOf(look));
    const kind = /view-transition-class:(\w+)/.exec(css)?.[1] ?? "";

    try {
      expect(getComputedStyle(box).getPropertyValue("view-transition-name")).toBe("browserCard");
      expect(getComputedStyle(box).getPropertyValue("view-transition-class")).toBe(kind);

      const transition = document.startViewTransition(() => {
        box.style.blockSize = "40px";
      });

      await transition.ready;

      const root = document.documentElement;

      expect(getComputedStyle(root, "::view-transition-old(browserCard)").opacity).toBe("0.5");
      expect(getComputedStyle(root, "::view-transition-group(browserCard)").animationDuration).toBe(
        "0.9s",
      );

      transition.skipTransition();
      await transition.finished;
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a language and a direction", () => {
  it("draws by the element's language and the direction of its text", () => {
    const look = Look.make({
      color: { rest: "#000000", [Cond.lang("en")]: "#0000ff" },
      columnRuleStyle: { rest: "none", [Cond.ltr]: "solid", [Cond.rtl]: "dashed" },
    });

    const sheet = drawnWith(Sheet.css(look));
    const english = boxOf(classOf(look));
    const arabic = boxOf(classOf(look));

    english.lang = "en-GB";
    arabic.lang = "ar";
    arabic.dir = "rtl";

    try {
      expect(getComputedStyle(english).color).toBe("rgb(0, 0, 255)");
      expect(getComputedStyle(english).columnRuleStyle).toBe("solid");
      expect(getComputedStyle(arabic).color).toBe("rgb(0, 0, 0)");
      expect(getComputedStyle(arabic).columnRuleStyle).toBe("dashed");
    } finally {
      sheet.remove();
      english.remove();
      arabic.remove();
    }
  });
});

describe("a palette of a color font", () => {
  it("is a rule the engine keeps, and the value of fontPalette", () => {
    const family = FontFace.family(FontFace.make({ sources: [FontFace.local("Browser Emoji")] }));
    const palette = FontPalette.make(family, { base: 1, colors: [[0, "#ff0000"]] });
    const look = Look.make({ fontFamily: family, fontPalette: palette });
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      const rules = [...(sheet.sheet?.cssRules ?? [])].map((rule) => rule.cssText);
      const said = getComputedStyle(box).fontPalette;

      expect(said).toMatch(/^--q[\da-z]{6}$/);
      expect(rules.filter((rule) => rule.startsWith(`@font-palette-values ${said}`))).toHaveLength(
        1,
      );
      expect(rules.join("")).toMatch(/base-palette: 1;/);
      expect(rules.join("")).toMatch(/override-colors: 0 (?:#ff0000|rgb\(255, 0, 0\))/);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("named alternates of a family", () => {
  it("is a rule the engine keeps under the family, and the value of fontVariantAlternates", () => {
    const family = FontFace.family(FontFace.make({ sources: [FontFace.local("Browser Swash")] }));

    const features = FontFeatures.make(family, {
      swash: { flourish: 1 },
      styleset: { rounded: [3, 5] },
      characterVariant: { zero: [2, 1] },
    });

    const look = Look.make({
      fontFamily: family,
      fontVariantAlternates: FontFeatures.alternates(features, {
        swash: "flourish",
        styleset: ["rounded"],
        characterVariant: ["zero"],
      }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      const rules = keptIn(sheet)
        .map((rule) => rule.cssText.replaceAll(/\s/g, ""))
        .filter((rule) => rule.startsWith("@font-feature-values"));

      const [name = ""] = getComputedStyle(box).fontFamily.split(",");

      expect(rules).toHaveLength(1);
      expect(rules[0]).toContain(`@font-feature-values${name.replaceAll('"', "")}{`);
      expect(rules[0]).toContain("@swash{flourish:1;}");
      expect(rules[0]).toContain("@styleset{rounded:35;}");
      expect(rules[0]).toContain("@character-variant{zero:21;}");
      // The engines write the functions of the computed value in orders of their own.
      expect(getComputedStyle(box).fontVariantAlternates.split(" ").sort()).toEqual([
        "character-variant(zero)",
        "styleset(rounded)",
        "swash(flourish)",
      ]);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a custom function", () => {
  const descriptors: Readonly<Record<string, string>> = answers.descriptors;
  const reads = (descriptors["@function|result|1px"] ?? "").split(" ").includes(engine);

  it("computes its result from the arguments of a call, where the engine reads it", () => {
    const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
      Css.times(p.size, p.steps),
    );

    const ink = CustomFunction.make({ ink: "color" }, "color", (p) => p.ink);

    const look = Look.make({
      display: "block",
      inlineSize: CustomFunction.call(gutter, { size: "10px", steps: 3 }),
      color: CustomFunction.call(ink, { ink: "#405060" }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look), "div", "text");

    try {
      expect(keptIn(sheet).some((rule) => rule.cssText.startsWith("@function"))).toBe(reads);
      expect(box.getBoundingClientRect().width === 30).toBe(reads);
      expect(getComputedStyle(box).color === "rgb(64, 80, 96)").toBe(reads);
    } finally {
      sheet.remove();
      box.remove();
    }
  });

  it("computes with a parameter's default where a call leaves the argument out", () => {
    const gutter = CustomFunction.make(
      { size: "length", steps: { kind: "number", otherwise: 4 } },
      "length",
      (p) => Css.times(p.size, p.steps),
    );

    const look = Look.make({
      display: "block",
      inlineSize: CustomFunction.call(gutter, { size: "10px" }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look), "div", "text");

    const defaults = (descriptors["@function|default|<length-percentage>: 2px"] ?? "")
      .split(" ")
      .includes(engine);

    try {
      expect(box.getBoundingClientRect().width === 40).toBe(reads && defaults);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a name beyond letters and digits", () => {
  it.each([
    ["été", Look.make({ containerName: Css.ident("été") })],
    ["1a", Look.make({ containerName: Css.ident("1a") })],
    ["a.b", Look.make({ containerName: Css.ident("a.b") })],
    ["--a", Look.make({ containerName: Css.ident("--a") })],
  ] as const)("names a container %s, which the engine reads", (_, look) => {
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      expect(getComputedStyle(box).containerName).not.toBe("none");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("overflow by the flow", () => {
  // In a vertical writing mode the inline axis is the vertical one: `overflowInline` hides what
  // runs over the bottom, where `overflow-x` would hide what runs over the side.
  it("hides the inline axis, which is the vertical one in vertical-rl", () => {
    const look = Look.make({ overflowInline: "hidden", overflowBlock: "scroll" });
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    box.style.writingMode = "vertical-rl";

    try {
      expect(getComputedStyle(box).overflowY).toBe("hidden");
      expect(getComputedStyle(box).overflowX).toBe("scroll");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("the language and the order of a text in the prefixed keys", () => {
  it.runIf(CSS.supports("-webkit-locale", "auto"))(
    "writes -webkit-locale and -webkit-rtl-ordering",
    () => {
      const look = Look.make({ locale: Css.str("tr"), rtlOrdering: "logical" });
      const sheet = drawnWith(Sheet.css(look));
      const box = boxOf(classOf(look));

      try {
        // Chromium computes the string, WebKit the language in it.
        expect(['"tr"', "tr"]).toContain(getComputedStyle(box).getPropertyValue("-webkit-locale"));
        expect(getComputedStyle(box).getPropertyValue("-webkit-rtl-ordering")).toBe("logical");
      } finally {
        sheet.remove();
        box.remove();
      }
    },
  );
});

// Every engine reads each tag in a selector. Which elements it matches is the engine's: a private
// tag of one letter matches in Chromium and WebKit, and one in an underscore in WebKit alone.
describe("a language tag beyond BCP 47's", () => {
  const matching = {
    x: ["chromium", "webkit"],
    "i-klingon": ["chromium", "firefox", "webkit"],
    en_US: ["webkit"],
  } as const satisfies Readonly<Record<string, ReadonlyArray<typeof engine>>>;

  it.each([
    ["x", Look.make({ color: { rest: "#000000", [Cond.lang("x")]: "#0000ff" } })],
    ["i-klingon", Look.make({ color: { rest: "#000000", [Cond.lang("i-klingon")]: "#0000ff" } })],
    ["en_US", Look.make({ color: { rest: "#000000", [Cond.lang("en_US")]: "#0000ff" } })],
  ] as const)("reads :lang(%s), and matches it where the engine does", (tag, look) => {
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));
    const other = boxOf(classOf(look));

    box.lang = tag;
    other.lang = "fr";

    try {
      expect(CSS.supports(`selector(:lang(${tag}))`)).toBe(true);
      expect(getComputedStyle(box).color).toBe(
        matching[tag].some((one) => one === engine) ? "rgb(0, 0, 255)" : "rgb(0, 0, 0)",
      );
      expect(getComputedStyle(other).color).toBe("rgb(0, 0, 0)");
    } finally {
      sheet.remove();
      box.remove();
      other.remove();
    }
  });
});

describe("lists a browser reads side by side", () => {
  it("runs two animations of one element, each with its own duration", () => {
    const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
    const grow = Motion.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

    const look = Look.merge(
      Surface.decor({
        image: Css.list(Css.url("/a.png"), Css.url("/b.png")),
        size: Css.list("cover", Css.xy("10px", "20px")),
      }),
      animated({
        animationName: Css.list(fade, grow),
        animationDuration: Css.list("5s", "9s"),
        animationPlayState: "paused",
      }),
    );

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      const running = box
        .getAnimations()
        .map((animation) => animation.effect?.getTiming().duration);

      expect(running).toEqual([5000, 9000]);
      expect(getComputedStyle(box).backgroundSize).toBe("cover, 10px 20px");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("Token.registered", () => {
  // A registered token is computed where it is set: `1rem` is a length in pixels, and an angle
  // in turns is one in degrees. An unregistered one is the text it was given.
  it("is computed under the syntax of its kind, and inherited as computed", () => {
    const sized = Token.registered("browserRegistered", { gap: "1rem", turn: "0.25turn" });
    const plain = Token.vars("browserUnregistered", { gap: "1rem" });
    const look = Look.make({ rowGap: sized.gap, rotate: sized.turn, columnGap: plain.gap });
    const css = Sheet.css(look);
    const sheet = drawnWith(css);
    const box = boxOf(classOf(look));
    const nameOf = (read: RegExp): string => read.exec(css)?.[1] ?? "none";

    try {
      const style = getComputedStyle(box);

      expect([
        style.getPropertyValue(nameOf(/row-gap:var\((--x\w+)\)/)),
        style.getPropertyValue(nameOf(/rotate:var\((--x\w+)\)/)),
        style.getPropertyValue(nameOf(/column-gap:var\((--x\w+)\)/)).trim(),
      ]).toEqual(["16px", "90deg", "1rem"]);
    } finally {
      sheet.remove();
      box.remove();
    }
  });

  it("drops a value of another syntax, so the element keeps the one it inherits", () => {
    const sized = Token.registered("browserRegisteredDropped", { gap: "2px" });
    const look = Look.make({ rowGap: sized.gap });
    // A value the types refuse, as a stylesheet from elsewhere could set it.
    const css = Sheet.css(look);
    const name = /row-gap:var\((--x\w+)\)/.exec(css)?.[1] ?? "none";
    const sheet = drawnWith(`${css}.browserRegisteredDropped{${name}:red}`);
    const box = boxOf(`${classOf(look)} browserRegisteredDropped`);

    try {
      expect(getComputedStyle(box).rowGap).toBe("2px");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});
