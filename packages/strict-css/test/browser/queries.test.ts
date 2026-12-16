// Runs in Chromium, Firefox and WebKit: the queries of the page, of a container and of the
// browser, and a scope, drawn in the engine. Each is checked by the style the engine computes.
// What one engine reads and another does not is said by name below, so a check that differs by
// engine is one the test knows of.
import { describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Token from "../../src/Token.ts";
import { classOf, untyped } from "../untyped.ts";
import { webkitGtk } from "./platform.ts";

const engine = server.browser;

const drawnWith = (css: string): HTMLStyleElement => {
  const sheet = document.createElement("style");

  sheet.textContent = css;
  document.head.append(sheet);

  return sheet;
};

const element = (className: string, parent: HTMLElement = document.body): HTMLElement => {
  const made = document.createElement("div");

  made.className = className;
  made.textContent = "x";
  parent.append(made);

  return made;
};

// One branch under a condition the table of a test gives, whose literal type `it.each` widens.
const branched = (cond: string): Look.Any => untyped(Look.make)({ zIndex: { rest: 1, [cond]: 2 } });

const zOf = (drawn: HTMLElement): string => getComputedStyle(drawn).zIndex;

// A frame, in which an engine lays out what was added and finds a scroll state.
const frame = (): Promise<void> =>
  new Promise((done) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        done();
      });
    });
  });

describe("a query of the page", () => {
  // Each branch sets its own z-index: the engine draws the branch where it reads the query and
  // the query holds in the page the test runs in.
  it.each([
    ["a least width, in the range syntax", Cond.minWidth("1px"), true],
    ["under a width no viewport has", Cond.not(Cond.minWidth("100000px")), true],
    ["a least height", Cond.minHeight("1px"), true],
    ["a least ratio no viewport has", Cond.minAspectRatio(1000, 1), false],
    ["under it", Cond.not(Cond.minAspectRatio(1000, 1)), true],
    ["a least density", Cond.minResolution("0.5dppx"), true],
    ["a color screen", Cond.minColor(1), true],
    ["a table of colors", Cond.not(Cond.minColorIndex(1)), true],
    ["a monochrome screen", Cond.not(Cond.minMonochrome(1)), true],
    ["no grid of characters", Cond.not(Cond.grid), true],
    ["a page that scrolls in its block axis", Cond.overflowBlock("scroll"), true],
    ["and in its inline axis", Cond.overflowInline("scroll"), true],
    ["no paged media", Cond.not(Cond.overflowBlock("paged")), true],
    ["a screen that updates fast", Cond.update("fast"), true],
    ["no interlaced screen", Cond.not(Cond.scan("interlace")), true],
    // A feature one engine reads: a query of it holds nowhere else, and neither does its negation.
    ["a standard video plane", Cond.videoDynamicRange("standard"), engine === "firefox"],
    ["one horizontal segment", Cond.viewportSegments("horizontal", 1), engine === "chromium"],
  ])("draws %s where it holds", (_, cond, drawn) => {
    const look = branched(cond);
    const sheet = drawnWith(Sheet.css(look));
    const box = element(classOf(look));

    try {
      expect(zOf(box)).toBe(drawn ? "2" : "1");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

// Rules under two queries are written inside the block of the query the rules beside them share
// (test/look.test.ts): each branch is still drawn where its queries hold, and the one that says
// more after the one it says more than.
describe("rules under queries written inside one block", () => {
  it("draws each branch where its queries hold, the deeper one over the other", () => {
    const wide = Cond.minWidth("1px");
    const narrow = Cond.not(Cond.minWidth("100000px"));
    const never = Cond.minAspectRatio(1000, 1);

    const deep = Look.make({ zIndex: { rest: 1, [wide]: { rest: 2, [narrow]: 3 } } });
    const shallow = Look.make({ order: { rest: 1, [wide]: { rest: 2, [never]: 3 } } });
    const sheet = drawnWith(Sheet.css(deep, shallow));
    const box = element(`${classOf(deep)} ${classOf(shallow)}`);

    try {
      expect([zOf(box), getComputedStyle(box).order]).toEqual(["3", "2"]);
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

// A dark region of a light page: `Css.lightDark` follows the region's `colorScheme`, and
// `Cond.dark` the system's setting, light where the test runs. So a color by scheme is
// `Css.lightDark` alone, and a color under `Cond.dark` is refused (test/look.test.ts).
describe("a dark region of a light page", () => {
  it("draws the dark color of Css.lightDark, where Cond.dark does not hold", () => {
    const ink = Look.make({ color: Css.lightDark("#000000", "#ffffff") });
    const dimmed = Look.make({ opacity: { rest: 1, [Cond.dark]: 0.5 } });
    const sheet = drawnWith(Sheet.css(ink, dimmed));
    const region = element("");

    region.style.colorScheme = "dark";

    const box = element(`${classOf(ink)} ${classOf(dimmed)}`, region);

    try {
      expect(matchMedia("(prefers-color-scheme: dark)").matches).toBe(false);
      expect([getComputedStyle(box).color, getComputedStyle(box).opacity]).toEqual([
        "rgb(255, 255, 255)",
        "1",
      ]);
    } finally {
      sheet.remove();
      region.remove();
    }
  });
});

describe("a query of the browser", () => {
  it.each([
    [
      "a pseudo-class Chromium reads",
      Cond.supportsSelector(Cond.targetCurrent),
      engine === "chromium",
    ],
    ["its negation", Cond.not(Cond.supportsSelector(Cond.targetCurrent)), engine !== "chromium"],
    ["a pseudo-class every engine reads", Cond.supportsSelector(Cond.focusVisible), true],
    ["fonts with variations", Cond.supportsFontTech("variations"), true],
    [
      "color fonts of COLRv1",
      Cond.supportsFontTech("color-COLRv1"),
      engine !== "webkit" || webkitGtk,
    ],
    ["WOFF2 files", Cond.supportsFontFormat("woff2"), true],
    ["collections", Cond.supportsFontFormat("collection"), engine === "chromium"],
  ])("draws %s where the engine says it reads it", (_, cond, drawn) => {
    const look = branched(cond);
    const sheet = drawnWith(Sheet.css(look));
    const box = element(classOf(look));

    try {
      expect(zOf(box)).toBe(drawn ? "2" : "1");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a query of a container", () => {
  const box = Cond.mark("queriesBrowserBox");

  // A size container 200px wide and 100px tall: wider than tall, at least 6rem tall.
  const container = Look.make({
    mark: box,
    containerType: "size",
    inlineSize: "200px",
    blockSize: "100px",
  });

  it.each([
    ["a least inline size it has", Cond.minInlineSize(box, "150px"), true],
    ["a least block size it has", Cond.minBlockSize(box, "80px"), true],
    ["a least block size it lacks", Cond.minBlockSize(box, "120px"), false],
    ["a least ratio it has", Cond.minContainerAspectRatio(box, 2, 1), true],
    ["a least ratio it lacks", Cond.minContainerAspectRatio(box, 3, 1), false],
    ["a portrait box, which it is not", Cond.containerPortrait(box), false],
    ["a landscape one", Cond.not(Cond.containerPortrait(box)), true],
  ])("draws %s where it holds", (_, cond, drawn) => {
    const look = branched(cond);
    const sheet = drawnWith(Sheet.css(container, look));
    const outer = element(classOf(container));
    const inner = element(classOf(look), outer);

    try {
      expect(zOf(inner)).toBe(drawn ? "2" : "1");
    } finally {
      sheet.remove();
      outer.remove();
    }
  });

  it("reads a token of the marked element, as a theme writes it", () => {
    const tone = Token.vars("queriesBrowserTone", { ink: "#000000", gap: "1rem" });
    const card = Cond.mark("queriesBrowserCard");
    const marked = Look.make({ mark: card });
    const accented = Token.theme(tone, { ink: "#0068d6", gap: "0.5rem" });

    const look = Look.make({
      zIndex: {
        rest: 1,
        [Cond.token(card, tone.ink, "#0068d6")]: 2,
        [Cond.token(card, tone.ink, "#ffffff")]: 3,
      },
      order: { rest: 1, [Cond.token(card, tone.gap, "0.5rem")]: 2 },
    });

    const sheet = drawnWith(Sheet.css(marked, accented, look));
    const themed = element(`${classOf(marked)} ${classOf(accented)}`);
    const plain = element(classOf(marked));
    const inside = element(classOf(look), themed);
    const outside = element(classOf(look), plain);

    try {
      expect([zOf(inside), getComputedStyle(inside).order]).toEqual(["2", "2"]);
      // Unthemed, the token is its default, which no branch names.
      expect([zOf(outside), getComputedStyle(outside).order]).toEqual(["1", "1"]);
    } finally {
      sheet.remove();
      themed.remove();
      plain.remove();
    }
  });

  it("draws a scroll state where Chromium reads it", async () => {
    const scroller = Cond.mark("queriesBrowserScroller");

    const outer = Look.make({
      mark: scroller,
      containerType: "scroll-state",
      blockSize: "50px",
      overflowBlock: "auto",
    });

    const look = Look.make({
      zIndex: {
        rest: 1,
        [Cond.scrollable(scroller)]: 2,
        [Cond.scrollable(scroller, "block")]: 3,
        [Cond.scrollable(scroller, "block-end")]: 4,
      },
      blockSize: "200px",
    });

    const sheet = drawnWith(Sheet.css(outer, look));
    const box = element(classOf(outer));
    const inner = element(classOf(look), box);

    try {
      await frame();

      // It can be scrolled down, and not up: the state at the block's end says the most.
      expect(zOf(inner)).toBe(engine === "chromium" ? "4" : "1");
    } finally {
      sheet.remove();
      box.remove();
    }
  });
});

describe("a scope", () => {
  const root = Cond.mark("queriesBrowserRoot");
  const limit = Cond.mark("queriesBrowserLimit");

  it("draws inside the root and outside each limit in it, and again under a root in a limit", () => {
    const rootLook = Look.make({ mark: root });
    const limitLook = Look.make({ mark: limit });
    const look = Look.make({ zIndex: { rest: 1, [Cond.scope(root, limit)]: 2 } });
    const sheet = drawnWith(Sheet.css(rootLook, limitLook, look));

    // root > [between, limit > [inLimit, root > [deep]]], and the root and the limit are styled
    // elements themselves.
    const outer = element(`${classOf(rootLook)} ${classOf(look)}`);
    const between = element(classOf(look), outer);
    const fence = element(`${classOf(limitLook)} ${classOf(look)}`, outer);
    const inLimit = element(classOf(look), fence);
    const again = element(classOf(rootLook), fence);
    const deep = element(classOf(look), again);
    const away = element(classOf(look));

    try {
      expect([outer, between, fence, inLimit, deep, away].map(zOf)).toEqual([
        "1",
        "2",
        "1",
        "1",
        "2",
        "1",
      ]);
    } finally {
      sheet.remove();
      outer.remove();
      away.remove();
    }
  });

  // Proximity decides between two scoped rules of one specificity: the one of the nearer root.
  // The types refuse two branches of two scopes that can both hold, so a look never leaves this
  // to proximity; a branch that says more than a scope is in that scope, so it is as near.
  it("writes a branch that says more than a scope after it, in the same scope", () => {
    const rootLook = Look.make({ mark: root });

    const look = Look.make({
      zIndex: {
        rest: 1,
        [Cond.scope(root, limit)]: { rest: 2, [Cond.not(Cond.empty)]: 3 },
      },
    });

    const sheet = drawnWith(Sheet.css(rootLook, look));
    const outer = element(classOf(rootLook));
    const middle = element(classOf(rootLook), outer);
    const inner = element(classOf(look), middle);

    try {
      expect(zOf(inner)).toBe("3");
    } finally {
      sheet.remove();
      outer.remove();
    }
  });
});
