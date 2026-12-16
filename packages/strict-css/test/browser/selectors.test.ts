// Runs in Chromium, Firefox and WebKit: the pseudo-elements and the conditions of selectors that
// not every engine shares, drawn in the engine. Each is checked by the style the engine computes
// where it computes one for the pseudo-element, and otherwise by the rules it kept: a rule of a
// pseudo-element an engine does not read is dropped by it, and no other rule with it. What an
// engine does not read is said by name, from scripts/engines.json.
import { describe, expect, it } from "vitest";

import answers from "../../scripts/engines.json" with { type: "json" };
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Highlight from "../../src/Highlight.ts";
import * as Look from "../../src/Look.ts";
import * as ShadowPart from "../../src/ShadowPart.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
import { classOf, untyped } from "../untyped.ts";

// The content a scroll marker and a scroll button need to be drawn.
const marker = Css.content([Css.str("•")], { alt: "Slide" });

const engine = /firefox/i.test(navigator.userAgent)
  ? "firefox"
  : /chrome/i.test(navigator.userAgent)
    ? "chromium"
    : "webkit";

const reads = (pseudo: string): boolean => {
  const engines: Readonly<Record<string, string>> = answers.pseudoReads;
  const held = engines[pseudo];

  return held === undefined || held.split(" ").includes(engine);
};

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

// The selectors of the rules a stylesheet the engine kept, in layers too.
const selectorsIn = (sheet: HTMLStyleElement): ReadonlyArray<string> => {
  const all = (rules: CSSRuleList | undefined): ReadonlyArray<string> =>
    Array.from(rules ?? []).flatMap((rule) =>
      rule instanceof CSSStyleRule
        ? [rule.selectorText]
        : rule instanceof CSSGroupingRule
          ? all(rule.cssRules)
          : [],
    );

  return all(sheet.sheet?.cssRules);
};

describe("a pseudo-element written under each engine's name", () => {
  it("is kept by each engine that reads one of its names, and the rules beside it are too", () => {
    const look = Look.make({
      color: "#102030",
      "::slider-thumb": Surface.decor({ fill: "#405060" }),
      "::slider-track": Surface.decor({ fill: "#708090" }),
      "::slider-fill": Surface.decor({ fill: "#a0b0c0" }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const range = boxOf(classOf(look), "input");

    range.setAttribute("type", "range");

    try {
      const kept = selectorsIn(sheet).join(" ");

      // Firefox keeps a rule of a `-webkit-` pseudo-element it does not read; Chromium and
      // WebKit drop each `-moz-` one, and keep the rest of the sheet.
      expect(kept.includes("::-webkit-slider-thumb")).toBe(true);
      expect(kept.includes("::-moz-range-thumb")).toBe(engine === "firefox");
      expect(kept.includes("::-moz-range-progress")).toBe(engine === "firefox");
      expect(getComputedStyle(range).color).toBe("rgb(16, 32, 48)");

      // Firefox computes a style for its own; Chromium and WebKit compute none for theirs.
      if (engine === "firefox") {
        expect(getComputedStyle(range, "::-moz-range-thumb").backgroundColor).toBe(
          "rgb(64, 80, 96)",
        );
        expect(getComputedStyle(range, "::-moz-range-progress").backgroundColor).toBe(
          "rgb(160, 176, 192)",
        );
      }
    } finally {
      sheet.remove();
      range.remove();
    }
  });

  it("draws a scrollbar where the engine reads `::-webkit-scrollbar`", () => {
    const look = Look.make({
      overflowBlock: "scroll",
      blockSize: "50px",
      inlineSize: "100px",
      "::scrollbar": { inlineSize: "23px", blockSize: "23px" },
      "::scrollbar-thumb": Surface.decor({ fill: "#102030" }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look), "div", "text ".repeat(200));

    try {
      expect(reads("::scrollbar")).toBe(engine !== "firefox");

      if (engine === "firefox") {
        // Firefox keeps the rule and draws its own scrollbar.
        expect(selectorsIn(sheet).join(" ")).toContain("::-webkit-scrollbar");
      } else {
        // Headless Chromium draws no scrollbar, and computes the style it would draw with.
        expect(getComputedStyle(box, "::-webkit-scrollbar").width).toBe("23px");
        expect(getComputedStyle(box, "::-webkit-scrollbar-thumb").backgroundColor).toBe(
          "rgb(16, 32, 48)",
        );
      }
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a pseudo-element of Chromium alone, or of Chromium and WebKit", () => {
  it.each([
    [
      "::scroll-marker",
      Look.make({ color: "#102030", "::scroll-marker": { color: "#405060", content: marker } }),
      true,
    ],
    [
      "::scroll-marker-group",
      Look.make({ color: "#102030", "::scroll-marker-group": { color: "#405060" } }),
      false,
    ],
    [
      "::scroll-button(inline-start)",
      Look.make({
        color: "#102030",
        "::scroll-button(inline-start)": { color: "#405060", content: marker },
      }),
      false,
    ],
    ["::column", Look.make({ color: "#102030", "::column": { color: "#405060" } }), false],
    [
      "::search-text",
      // Found text takes its color from a Surface's look alone (round c3 K2b).
      Look.make({
        color: "#102030",
        "::search-text": Surface.own({
          label: "selectorsFound",
          fill: "#ffffff",
          ink: "#405060",
        }),
      }),
      false,
    ],
    [
      "::picker(select)",
      Look.make({
        color: "#102030",
        "::picker(select)": Surface.own({
          label: "selectorsPicker",
          fill: "#ffffff",
          ink: "#405060",
        }),
      }),
      false,
    ],
  ] as const)(
    "%s is drawn where the engine reads it, and dropped alone elsewhere",
    (pseudo, look, child) => {
      const around = "overflow:auto;scroll-marker-group:after";
      const sheet = drawnWith(Sheet.css(look));
      const tag = pseudo === "::picker(select)" ? "select" : "div";
      const parent = document.createElement("div");
      const box = document.createElement(tag);

      box.className = classOf(look);
      box.textContent = "text";
      parent.append(box);
      document.body.append(parent);

      if (child) parent.style.cssText = around;
      else box.style.cssText = "overflow:auto;scroll-marker-group:after;columns:2;block-size:2em";

      if (tag === "select") {
        const option = document.createElement("option");

        option.textContent = "a";
        box.replaceChildren(option);
        box.style.cssText = "appearance:base-select";
      }

      try {
        expect(getComputedStyle(box).color).toBe("rgb(16, 32, 48)");
        expect(selectorsIn(sheet).some((selector) => selector.endsWith(pseudo))).toBe(
          reads(pseudo),
        );

        if (reads(pseudo)) {
          expect(getComputedStyle(box, pseudo).color).toBe("rgb(64, 80, 96)");
        }
      } finally {
        sheet.remove();
        parent.remove();
      }
    },
  );
});

describe("a scroll marker's own state", () => {
  it("draws the current marker where the engine reads it", async () => {
    const item = Look.make({
      inlineSize: "100px",
      blockSize: "20px",
      "::scroll-marker": {
        content: marker,
        color: { rest: "#102030", [Cond.targetCurrent]: "#405060" },
      },
    });

    const sheet = drawnWith(Sheet.css(item));
    const scroller = document.createElement("div");

    scroller.style.cssText =
      "overflow:auto;scroll-marker-group:after;inline-size:100px;block-size:20px;display:flex";

    const items = [0, 1, 2].map(() => {
      const child = document.createElement("div");

      child.className = classOf(item);
      child.style.flexShrink = "0";
      scroller.append(child);

      return child;
    });

    document.body.append(scroller);

    // The current marker is found when the scroller is laid out, in a frame after it is added.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);

    try {
      expect(
        selectorsIn(sheet).some((selector) => selector.endsWith("::scroll-marker:target-current")),
      ).toBe(reads("::scroll-marker"));

      if (reads("::scroll-marker")) {
        expect(items.map((child) => getComputedStyle(child, "::scroll-marker").color)).toEqual([
          "rgb(64, 80, 96)",
          "rgb(16, 32, 48)",
          "rgb(16, 32, 48)",
        ]);
      }
    } finally {
      sheet.remove();
      scroller.remove();
    }
  });
});

describe("a highlight", () => {
  it("draws the ranges a script registers under its name", () => {
    const hit = Highlight.make("browserHit");

    // A highlight's text is a Surface's ink, read on the surface's fill.
    const look = Look.make({
      [Highlight.pseudoElement(hit)]: Surface.own({
        label: "browserHit",
        fill: "#ffffff",
        ink: "#102030",
      }),
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look), "p", "found");
    const range = document.createRange();

    range.selectNodeContents(box);
    CSS.highlights.set(hit, new globalThis.Highlight(range));

    try {
      expect(getComputedStyle(box, "::highlight(browserHit)").color).toBe("rgb(16, 32, 48)");
    } finally {
      CSS.highlights.delete(hit);
      sheet.remove();
      box.remove();
    }
  });
});

describe("a part of a shadow tree", () => {
  it("draws the element of the shadow tree its name is written on, by the host's state", () => {
    const label = ShadowPart.make("browserLabel");

    const look = Look.make({
      [ShadowPart.pseudoElement(label)]: {
        color: { rest: "#102030", [Cond.state("browserOpen")]: "#405060" },
        paddingBlockStart: "3px",
      },
    });

    const tag = "browser-labelled";

    if (customElements.get(tag) === undefined) {
      customElements.define(
        tag,
        class extends HTMLElement {
          readonly internals = this.attachInternals();

          constructor() {
            super();
            const part = document.createElement("span");

            part.setAttribute("part", label);
            part.textContent = "text";
            this.attachShadow({ mode: "open" }).append(part);
          }
        },
      );
    }

    const sheet = drawnWith(Sheet.css(look));
    const host = boxOf(classOf(look), tag);
    const inner = host.shadowRoot?.querySelector("span");

    try {
      expect(inner).not.toBeNull();
      expect(getComputedStyle(inner ?? host).color).toBe("rgb(16, 32, 48)");
      expect(getComputedStyle(inner ?? host).paddingTop).toBe("3px");

      // SAFETY: the element of the tag defined above.
      (host as HTMLElement & { readonly internals: ElementInternals }).internals.states.add(
        "browserOpen",
      );

      expect(getComputedStyle(inner ?? host).color).toBe("rgb(64, 80, 96)");
    } finally {
      sheet.remove();
      host.remove();
    }
  });
});

describe("a view transition's pseudo-elements in a look of the root", () => {
  it("draws a transition's part, and by the transition's type", async () => {
    const hero = ViewTransition.make("browserSelectorsHero", {
      group: { animationDuration: "1s" },
    });

    const card = Look.make({ viewTransitionName: hero, inlineSize: "20px", blockSize: "20px" });

    const root = Look.make({
      [ViewTransition.pseudoElement(hero, "old")]: {
        opacity: { rest: 0.25, [Cond.activeViewTransitionType("browserSlide")]: 0.75 },
      },
      "::view-transition": { zIndex: 7 },
    });

    const css = Sheet.css(card, root);
    const sheet = drawnWith(css);
    const box = boxOf(classOf(card));
    const html = document.documentElement;
    const name = getComputedStyle(box).getPropertyValue("view-transition-name");

    html.classList.add(...classOf(root).split(" "));

    try {
      const plain = document.startViewTransition(() => {
        box.style.blockSize = "40px";
      });

      await plain.ready;

      expect(html.matches(":active-view-transition")).toBe(true);
      expect(getComputedStyle(html, `::view-transition-old(${name})`).opacity).toBe("0.25");
      expect(getComputedStyle(html, "::view-transition").zIndex).toBe("7");

      plain.skipTransition();
      await plain.finished;

      const typed = document.startViewTransition({
        update: () => {
          box.style.blockSize = "20px";
        },
        types: ["browserSlide"],
      });

      await typed.ready;

      expect(getComputedStyle(html, `::view-transition-old(${name})`).opacity).toBe("0.75");

      typed.skipTransition();
      await typed.finished;
    } finally {
      html.classList.remove(...classOf(root).split(" "));
      sheet.remove();
      box.remove();
    }
  });

  it("holds while the page is in a transition, on an element inside the root", async () => {
    const look = Look.make({
      opacity: { rest: 1, [Cond.activeViewTransition]: 0.5 },
      zIndex: { rest: 0, [Cond.not(Cond.activeViewTransition)]: 3 },
    });

    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look));

    try {
      expect(getComputedStyle(box).opacity).toBe("1");
      expect(getComputedStyle(box).zIndex).toBe("3");

      const transition = document.startViewTransition(() => undefined);

      await transition.ready;

      expect(getComputedStyle(box).opacity).toBe("0.5");
      expect(getComputedStyle(box).zIndex).toBe("0");

      transition.skipTransition();
      await transition.finished;
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a condition of a custom element and of marked children", () => {
  it("reads a custom element's state", () => {
    const tag = "browser-stated";

    if (customElements.get(tag) === undefined) {
      customElements.define(
        tag,
        class extends HTMLElement {
          readonly internals = this.attachInternals();
        },
      );
    }

    const look = Look.make({ opacity: { rest: 1, [Cond.state("browserBusy")]: 0.5 } });
    const sheet = drawnWith(Sheet.css(look));
    const box = boxOf(classOf(look), tag);

    try {
      expect(getComputedStyle(box).opacity).toBe("1");

      // SAFETY: the element of the tag defined above.
      (box as HTMLElement & { readonly internals: ElementInternals }).internals.states.add(
        "browserBusy",
      );

      expect(getComputedStyle(box).opacity).toBe("0.5");
    } finally {
      sheet.remove();
      box.remove();
    }
  });

  it("counts places among the children that have a mark", () => {
    const row = Cond.mark("browserSelectorsRow");
    const marked = Look.make({ mark: row, zIndex: 1 });
    const look = Look.make({ opacity: { rest: 1, [Cond.nth(2, 1, row)]: 0.5 } });
    const sheet = drawnWith(Sheet.css(marked, look));
    const parent = document.createElement("div");

    // Of five children, the second and the fourth are no rows: the rows are the first, the
    // third and the fifth, and the odd rows of them the first and the fifth.
    const children = [true, false, true, false, true].map((isRow) => {
      const child = document.createElement("div");

      child.className = isRow ? `${classOf(marked)} ${classOf(look)}` : classOf(look);
      parent.append(child);

      return child;
    });

    document.body.append(parent);

    try {
      expect(children.map((child) => getComputedStyle(child).opacity)).toEqual([
        "0.5",
        "1",
        "1",
        "1",
        "0.5",
      ]);
    } finally {
      sheet.remove();
      parent.remove();
    }
  });
});

describe("two languages", () => {
  // Tags whose languages differ, and tags of one language: of every element below, none matches
  // both of the first and some match both of the second.
  const tags = [
    "en",
    "en-GB",
    "en-US",
    "en_US",
    "fr",
    "fr-CA",
    "de-DE",
    "de-Latn",
    "de-Latn-DE",
    "x",
    "x-en",
    "i-klingon",
    "zh-Hant-TW",
    "zh-TW",
    "EN",
  ];

  const matchedBy = (range: string): ReadonlySet<string> =>
    new Set(
      tags.filter((tag) => {
        const element = document.createElement("div");

        element.lang = tag;
        document.body.append(element);

        const matched = element.matches(`:lang(${range})`);

        element.remove();

        return matched;
      }),
    );

  it.each([
    ["en", "fr"],
    ["en-GB", "fr-CA"],
    ["de-DE", "en-US"],
    ["x", "en"],
    ["i-klingon", "x"],
    ["zh-TW", "en"],
    ["en_US", "fr"],
  ])("%s and %s, of two languages, match no element both", (first, second) => {
    const both = [...matchedBy(first)].filter((tag) => matchedBy(second).has(tag));

    expect(both).toEqual([]);
  });

  it("are drawn as branches of one field with no nesting", () => {
    const look = Look.make({
      zIndex: { rest: 0, [Cond.lang("en")]: 1, [Cond.lang("fr")]: 2, [Cond.lang("de")]: 3 },
    });

    const sheet = drawnWith(Sheet.css(look));

    const boxes = ["en-GB", "fr", "de-DE", "es"].map((tag) => {
      const box = boxOf(classOf(look));

      box.lang = tag;

      return box;
    });

    try {
      expect(boxes.map((box) => getComputedStyle(box).zIndex)).toEqual(["1", "2", "3", "0"]);
    } finally {
      sheet.remove();

      for (const box of boxes) box.remove();
    }
  });

  it("of one language can both hold, as the types and the run say", () => {
    expect(matchedBy("en").has("en-GB") && matchedBy("en-GB").has("en-GB")).toBe(true);

    // Firefox and WebKit match a tag's subtags in order with others between them.
    expect(matchedBy("de-DE").has("de-Latn-DE") && matchedBy("de-Latn").has("de-Latn-DE")).toBe(
      engine !== "chromium",
    );
  });
});

// The selectors a stage wrote from what the engines read: each is drawn where the engine reads
// it (scripts/engines.json, `inventory`), and dropped alone where it does not.
const readsForm = (id: string): boolean => {
  const engines: Readonly<Record<string, string>> = answers.inventory;
  const held = engines[id];

  return held === undefined || held.split(" ").includes(engine);
};

const frames = async (count: number): Promise<void> => {
  for (let left = count; left > 0; left -= 1) await new Promise(requestAnimationFrame);
};

describe("a heading by its levels", () => {
  it("is drawn where the engine reads :heading, by the level that says most", () => {
    const look = Look.make({
      color: {
        rest: "#102030",
        [Cond.heading]: "#405060",
        [Cond.headingLevel(2, 3)]: "#708090",
        [Cond.headingLevel(3)]: "#a0b0c0",
      },
    });

    const sheet = drawnWith(Sheet.css(look));
    const boxes = ["h1", "h2", "h3", "p"].map((tag) => boxOf(classOf(look), tag, "text"));

    try {
      expect(boxes.map((box) => getComputedStyle(box).color)).toEqual(
        readsForm("selector|:heading()")
          ? ["rgb(64, 80, 96)", "rgb(112, 128, 144)", "rgb(160, 176, 192)", "rgb(16, 32, 48)"]
          : ["rgb(16, 32, 48)", "rgb(16, 32, 48)", "rgb(16, 32, 48)", "rgb(16, 32, 48)"],
      );
    } finally {
      sheet.remove();

      for (const box of boxes) box.remove();
    }
  });
});

describe("an interest shown", () => {
  it("draws the element that shows it and the one it is in, where the engine reads them", async () => {
    const source = Look.make({
      interestDelayStart: "0s",
      color: { rest: "#102030", [Cond.interestSource]: "#405060" },
    });

    const target = Look.make({ color: { rest: "#102030", [Cond.interestTarget]: "#708090" } });

    const sheet = drawnWith(Sheet.css(source) + Sheet.css(target));
    const button = boxOf(classOf(source), "button", "b");
    const shown = boxOf(classOf(target), "div", "t");

    shown.id = "selectorsInterest";
    shown.setAttribute("popover", "");
    button.setAttribute("interestfor", "selectorsInterest");

    try {
      button.focus();
      await frames(20);

      expect([getComputedStyle(button).color, getComputedStyle(shown).color]).toEqual(
        readsForm("selector|:interest-source")
          ? ["rgb(64, 80, 96)", "rgb(112, 128, 144)"]
          : ["rgb(16, 32, 48)", "rgb(16, 32, 48)"],
      );
    } finally {
      button.blur();
      sheet.remove();
      button.remove();
      shown.remove();
    }
  });
});

describe("a state no page of a test reaches", () => {
  it.each([
    ["selector|:navigation-source", Cond.navigationSource, ":navigation-source"],
    ["selector|:xr-overlay", Cond.xrOverlay, ":xr-overlay"],
  ] as const)(
    "%s is kept where the engine reads it, and draws no element here",
    (id, cond, text) => {
      // One branch under each condition, whose literal type the table widens.
      const look: Look.Any = untyped(Look.make)({ color: { rest: "#102030", [cond]: "#405060" } });
      const sheet = drawnWith(Sheet.css(look));
      const box = boxOf(classOf(look), "div", "text");

      try {
        expect(getComputedStyle(box).color).toBe("rgb(16, 32, 48)");

        // `:where()` forgives a selector an engine does not read: the rule is kept, and matches
        // no element there.
        if (readsForm(id)) {
          expect(selectorsIn(sheet).some((selector) => selector.includes(text))).toBe(true);
        }
      } finally {
        sheet.remove();
        box.remove();
      }
    },
  );

  it("keeps a part of a cue before or after the current one where the engine reads ::cue()", () => {
    const look = Look.make({
      "::cue": { color: { rest: "#102030", [Cond.past]: "#405060", [Cond.future]: "#708090" } },
    });

    const sheet = drawnWith(Sheet.css(look));

    try {
      const kept = selectorsIn(sheet);

      expect(kept.some((selector) => selector.endsWith("::cue"))).toBe(reads("::cue"));
      expect(kept.filter((selector) => /::cue\(:(?:past|future)\)$/.test(selector))).toHaveLength(
        readsForm("selector|::cue()") ? 2 : 0,
      );
    } finally {
      sheet.remove();
    }
  });

  // `:current` is a state of a cue: no element outside `::cue` is in one, so a look asks it there.
  it("keeps the current part of a cue where the engine reads ::cue() and :current", () => {
    const look = Look.make({ "::cue": { color: { rest: "#102030", [Cond.current]: "#405060" } } });
    const sheet = drawnWith(Sheet.css(look));

    try {
      expect(selectorsIn(sheet).some((selector) => selector.endsWith("::cue(:current)"))).toBe(
        readsForm("selector|::cue()") && readsForm("selector|:current"),
      );
    } finally {
      sheet.remove();
    }
  });
});

describe("a pseudo-element of a link that shows interest and of a field", () => {
  it.each([
    ["::interest-button", "a"],
    ["::field-content", "select"],
  ] as const)(
    "%s is drawn where the engine reads it, and dropped alone elsewhere",
    (pseudo, tag) => {
      const look: Look.Any = untyped(Look.make)({
        color: "#102030",
        [pseudo]: { color: "#405060" },
      });

      const sheet = drawnWith(Sheet.css(look));
      const box = boxOf(classOf(look), tag, tag === "a" ? "text" : "");
      const shown = document.createElement("div");

      shown.id = "selectorsShown";
      shown.setAttribute("popover", "");
      document.body.append(shown);

      if (tag === "a") {
        box.setAttribute("href", "#");
        box.setAttribute("interestfor", "selectorsShown");
      } else {
        const option = document.createElement("option");

        option.textContent = "text";
        box.replaceChildren(option);
      }

      try {
        expect(getComputedStyle(box).color).toBe("rgb(16, 32, 48)");
        expect(selectorsIn(sheet).some((selector) => selector.endsWith(pseudo))).toBe(
          reads(pseudo),
        );

        // WebKit computes no style of its own for `::field-content` and draws it: the engine step
        // holds that by its pictures (scripts/engine-drawn.ts).
        if (reads(pseudo) && pseudo === "::interest-button") {
          expect(getComputedStyle(box, pseudo).color).toBe("rgb(64, 80, 96)");
        }
      } finally {
        sheet.remove();
        box.remove();
        shown.remove();
      }
    },
  );
});

// `:read-write` is left out as a second spelling: each engine matches it exactly where it
// matches no `:read-only`, which `Cond.not(Cond.readOnly)` writes.
describe("a control that can be edited", () => {
  it("is every element that is not read-only, in each engine", () => {
    const look = Look.make({ color: { rest: "#102030", [Cond.not(Cond.readOnly)]: "#405060" } });
    const sheet = drawnWith(Sheet.css(look));

    const made = [
      ["input", {}],
      ["input", { readonly: "" }],
      ["input", { disabled: "" }],
      ["input", { type: "checkbox" }],
      ["input", { type: "range" }],
      ["input", { type: "date" }],
      ["input", { type: "hidden" }],
      ["textarea", {}],
      ["textarea", { readonly: "" }],
      ["textarea", { disabled: "" }],
      ["select", {}],
      ["button", {}],
      ["div", {}],
      ["div", { contenteditable: "" }],
      ["div", { contenteditable: "plaintext-only" }],
      ["p", { contenteditable: "false" }],
    ] as const;

    const boxes = made.map(([tag, attributes]) => {
      const box = boxOf(classOf(look), tag);

      for (const [name, value] of Object.entries(attributes)) box.setAttribute(name, value);

      return box;
    });

    try {
      expect(boxes.map((box) => box.matches(":read-write"))).toEqual(
        boxes.map((box) => !box.matches(":read-only")),
      );
      expect(boxes.map((box) => getComputedStyle(box).color === "rgb(64, 80, 96)")).toEqual(
        boxes.map((box) => box.matches(":read-write")),
      );
      expect(boxes.filter((box) => box.matches(":read-write")).length).toBeGreaterThan(3);
    } finally {
      sheet.remove();

      for (const box of boxes) box.remove();
    }
  });
});
