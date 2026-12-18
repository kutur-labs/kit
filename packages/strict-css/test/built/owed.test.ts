// Runs in Node and opens Chromium, Firefox and WebKit with forced colors or reduced motion
// emulated. Each claim draws what a constructor of Focus, Forced, Motion or Reveal writes, and
// reads what the engine draws: the constructor's output is the program the build reads, and what
// it draws is what the reader meets.
//
// WebKit draws no forced colors: emulated, it matches `(forced-colors: active)` and draws every
// author color as written, so the claims of forced colors hold of Chromium and Firefox, and what
// WebKit draws is said beside them.

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Focus from "../../src/Focus.ts";
import * as Forced from "../../src/Forced.ts";
import { hashed, render } from "../../src/internal/emit.ts";
import { store } from "../../src/internal/registry.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
import { animated, looked, scaled } from "../animated.ts";
import { classOf } from "../untyped.ts";

const engines = { chromium, firefox, webkit } satisfies Record<string, BrowserType>;

type Engine = keyof typeof engines;

const browsers = new Map<Engine, Browser>();

beforeAll(async () => {
  for (const name of ["chromium", "firefox", "webkit"] as const) {
    browsers.set(name, await engines[name].launch());
  }
});

afterAll(async () => {
  for (const browser of browsers.values()) await browser.close();
});

const opened = async (
  engine: Engine,
  options: Parameters<Browser["newPage"]>[0],
  html: string,
): Promise<Page> => {
  const page = await (browsers.get(engine) ?? expect.fail("No browser.")).newPage(options);

  await page.setContent(`<!doctype html><body style="margin:0;background:#fff">${html}`);

  return page;
};

// An element drawn with a look, under the stylesheet the package writes for it.
const drawn = (look: Sheet.Made, tag: string, inside = "X"): string =>
  `<style>${Sheet.css(look)}</style><input id="before"><${tag} id="t" class="${classOf(look)}" style="font:16px sans-serif">${inside}</${tag}>`;

// An element a part gives a tabindex, drawn with a look: the keyboard reaches it in every engine,
// where WebKit's Tab passes over a button, and it draws no ring or caret of a control's own.
const field = (look: Sheet.Made): string =>
  `<style>${Sheet.css(look)}</style><input id="before"><div id="t" tabindex="0" class="${classOf(look)}" style="font:16px sans-serif;inline-size:60px">X</div>`;

// Whether the element looks the same focused by the keyboard as at rest: a screenshot of each.
const focusSeen = async (page: Page): Promise<boolean> => {
  const target = page.locator("#t");
  const box = (await target.boundingBox()) ?? expect.fail("No box.");
  const clip = { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 };
  const rest = await page.screenshot({ clip });

  await page.focus("#before");
  await page.keyboard.press("Tab");

  expect(await target.evaluate((element) => element.matches(":focus-visible"))).toBe(true);

  return !rest.equals(await page.screenshot({ clip }));
};

// The computed value of a property of the element `selector` matches, or of a probe.
const computed = async (page: Page, selector: string, property: string): Promise<string> =>
  page
    .locator(selector)
    .evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property);

// What a system color computes to in a page: a probe of it.
const systemColor = async (page: Page, name: string): Promise<string> =>
  page.evaluate((color) => {
    const probe = document.createElement("div");

    probe.style.color = color;
    document.body.append(probe);

    const found = getComputedStyle(probe).color;

    probe.remove();

    return found;
  }, name);

// A look drawn on an element the keyboard reaches, inside a parent drawn with another.
const nested = (parent: Sheet.Made, child: Sheet.Made, inside = "X"): string =>
  `<style>${Sheet.css(parent, child)}</style><input id="before"><div id="p" class="${classOf(parent)}" style="padding:8px"><div id="t" tabindex="0" class="${classOf(child)}" style="font:16px sans-serif;inline-size:60px">${inside}</div></div>`;

const focusColor = "#0068d6";

describe("Focus constructors under forced colors (F1, F4)", () => {
  const plain = Surface.own({ label: "builtPlain", fill: "#ffffff", ink: "#171717" });

  const highlighted = Surface.own({
    label: "builtHighlighted",
    fill: "#e6f0fb",
    ink: "#171717",
    forced: Forced.pair("highlight"),
  });

  it.each(["chromium", "firefox"] as const)(
    "draws a ring outside the box in CanvasText in %s, on a highlighted element too",
    async (engine) => {
      const outside = Look.merge(
        highlighted,
        Focus.ring({ color: focusColor, width: "2px", gap: "2px" }),
      );

      const page = await opened(engine, { forcedColors: "active" }, field(outside));

      expect(await focusSeen(page)).toBe(true);
      // The re-probe: an author outline takes the element's own forced text, HighlightText, which
      // is white on the white Canvas. The constructor writes CanvasText.
      expect(await computed(page, "#t", "outline-color")).toBe(
        await systemColor(page, "CanvasText"),
      );
      expect(await computed(page, "#t", "color")).toBe(await systemColor(page, "HighlightText"));
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "draws a ring inside the box in the text of the element's own pair in %s",
    async (engine) => {
      const inside = Look.merge(
        highlighted,
        Focus.inside({ color: focusColor, width: "2px", forced: "HighlightText" }),
      );

      const page = await opened(engine, { forcedColors: "active" }, field(inside));

      expect(await focusSeen(page)).toBe(true);
      expect(await computed(page, "#t", "outline-color")).toBe(
        await systemColor(page, "HighlightText"),
      );
      expect(await computed(page, "#t", "outline-offset")).toBe("-2px");
    },
  );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "draws a ring by the constructor's color where forced colors are off in %s",
    async (engine) => {
      const outside = Look.merge(
        plain,
        Focus.ring({ color: focusColor, width: "2px", gap: "2px" }),
      );

      const page = await opened(engine, {}, field(outside));

      expect(await computed(page, "#t", "outline-style")).toBe("none");
      expect(await focusSeen(page)).toBe(true);
      expect(await computed(page, "#t", "outline-color")).toBe("rgb(0, 104, 214)");
      expect(await computed(page, "#t", "outline-offset")).toBe("2px");
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "draws an edge at rest under forced colors in %s, and the ring in its place under focus",
    async (engine) => {
      const edged = Look.merge(
        plain,
        Focus.ring({
          color: focusColor,
          width: "2px",
          gap: "2px",
          edge: Forced.edge({ color: "ButtonBorder", inside: true }),
        }),
      );

      const page = await opened(engine, { forcedColors: "active" }, field(edged));

      expect(await computed(page, "#t", "outline-style")).toBe("solid");
      expect(await computed(page, "#t", "outline-width")).toBe("1px");
      expect(await computed(page, "#t", "outline-offset")).toBe("-1px");

      await page.focus("#before");
      await page.keyboard.press("Tab");

      expect(await computed(page, "#t", "outline-width")).toBe("2px");
      expect(await computed(page, "#t", "outline-offset")).toBe("2px");
      expect(await computed(page, "#t", "outline-color")).toBe(
        await systemColor(page, "CanvasText"),
      );
    },
  );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "draws a container's ring while focus is inside it in %s, where the element delegates its own",
    async (engine) => {
      const frame = Look.merge(
        plain,
        Focus.within({ color: focusColor, width: "2px", gap: "2px", when: "focus-within" }),
      );

      const input = Look.merge(Surface.clear, Look.make({ color: "inherit" }), Focus.delegated);
      const page = await opened(engine, {}, nested(frame, input));

      expect(await computed(page, "#p", "outline-style")).toBe("none");

      await page.focus("#before");
      await page.keyboard.press("Tab");

      expect(await computed(page, "#t", "outline-style")).toBe("none");
      expect(await computed(page, "#p", "outline-style")).toBe("solid");
      expect(await computed(page, "#p", "outline-color")).toBe("rgb(0, 104, 214)");
    },
  );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "draws a ring of two colors over a dark and a light backdrop alike in %s (C40)",
    async (engine) => {
      const haloed = Look.merge(
        Surface.own({ label: "builtHalo", fill: "#777777", ink: "#ffffff" }),
        Focus.ring({ color: "#0b0b0b", halo: "#ffffff", width: "2px", gap: "2px" }),
      );

      for (const backdrop of ["#000000", "#ffffff"]) {
        const page = await opened(
          engine,
          {},
          `<div style="background:${backdrop};padding:16px">${field(haloed)}</div>`,
        );

        expect(await focusSeen(page)).toBe(true);
      }
    },
  );
});

describe("Forced.as and a surface's pair under forced colors (X1, X3)", () => {
  it.each(["chromium", "firefox"] as const)(
    "uses the highlight palette on hover and inside colored labels in %s",
    async (engine) => {
      const pair = Surface.own({
        label: "builtPairHover",
        fill: "#0068d6",
        ink: "#ffffff",
        forced: Forced.pair("highlight"),
      });

      const decoration = looked({
        borderStyle: "solid",
        borderWidth: "4px",
        borderColor: { rest: "#00ff00", [Cond.hover]: "#00ff01" },
        textDecorationLine: "underline",
        textDecorationColor: { rest: "#00ff00", [Cond.hover]: "#00ff01" },
      });

      const label = looked({ color: "#b00020" });
      const muted = looked({ color: Forced.as("#b00020", "currentColor") });

      for (const naming of [{ ...hashed }, hashed]) {
        const page = await opened(
          engine,
          { forcedColors: "active" },
          `<style>${render(store(), naming)}</style><div id="p" class="${classOf(pair)} ${classOf(decoration)}">
          <span id="t" class="${classOf(label)}" style="display:flex">Label</span>
          <span id="status" role="status" style="display:block;column-rule-color:#00ff00">Label</span>
          <span id="raw" style="color:#b00020;-webkit-text-fill-color:#b00020">Label</span>
          <span id="muted" role="presentation" class="${classOf(muted)}" style="display:flex">Label</span>
          <svg width="20" height="20" fill="none" stroke="currentColor">
            <rect id="solid" width="10" height="10" fill="#b00020"/>
            <path id="line" d="M0 0L10 10"/>
          </svg>
          <button id="child">Action</button></div>`,
        );

        await page.hover("#p");

        const ink = await systemColor(page, "HighlightText");

        expect(await computed(page, "#p", "border-top-color")).toBe(ink);
        expect(await computed(page, "#p", "text-decoration-color")).toBe(ink);
        expect(await computed(page, "#t", "color")).toBe(ink);
        expect(await computed(page, "#raw", "color")).toBe(ink);
        expect.soft(await computed(page, "#status", "forced-color-adjust")).toBe("none");
        expect.soft(await computed(page, "#status", "column-rule-color")).toBe(ink);
        expect.soft(await computed(page, "#raw", "-webkit-text-fill-color")).toBe(ink);
        expect.soft(await computed(page, "#muted", "forced-color-adjust")).toBe("none");
        expect.soft(await computed(page, "#solid", "fill")).toBe(ink);
        expect.soft(await computed(page, "#line", "fill")).toBe("none");
        expect.soft(await computed(page, "#line", "stroke")).toBe(ink);
        expect(await computed(page, "#child", "forced-color-adjust")).toBe("auto");
        await page.close();
      }
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "limits label resets to the matching media query and respects a named border in %s",
    async (engine) => {
      const pair = Surface.own({
        label: "builtPairMedia",
        fill: "#0068d6",
        ink: "#ffffff",
        forced: { rest: Forced.pair("canvas"), [Cond.minWidth("50rem")]: Forced.pair("highlight") },
      });

      const line = looked({
        borderStyle: "solid",
        borderWidth: "2px",
        borderColor: Forced.as("#cccccc", "GrayText"),
      });

      const page = await opened(
        engine,
        { forcedColors: "active", viewport: { width: 640, height: 480 } },
        `<style>${Sheet.css(pair, line)}</style><div id="p" class="${classOf(pair)} ${classOf(line)}">
          <span id="t" style="background-image:url(data:,icon)">Label</span></div>`,
      );

      expect.soft(await computed(page, "#t", "background-image")).toContain("data:,icon");
      await page.setViewportSize({ width: 960, height: 480 });
      expect(await computed(page, "#t", "background-image")).toBe("none");
      expect(await computed(page, "#p", "border-top-color")).toBe(
        await systemColor(page, "GrayText"),
      );
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "draws Forced.as as its name in %s, and the author's value where forced colors are off",
    async (engine) => {
      const line = Look.make({
        borderStyle: "solid",
        borderWidth: "2px",
        borderColor: Forced.as("#cccccc", "GrayText"),
      });

      const forcedPage = await opened(engine, { forcedColors: "active" }, drawn(line, "div"));

      expect(await computed(forcedPage, "#t", "border-top-color")).toBe(
        await systemColor(forcedPage, "GrayText"),
      );

      const page = await opened(engine, {}, drawn(line, "div"));

      expect(await computed(page, "#t", "border-top-color")).toBe("rgb(204, 204, 204)");
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "draws a pair's text and fill in %s, and text in it that sets no color inherits the pair's",
    async (engine) => {
      const item = Surface.own({
        label: "builtPairItem",
        fill: "#e6f0fb",
        ink: "#171717",
        forced: Forced.pair("highlight"),
      });

      const mark = Look.make({ on: [item], display: "block" });
      const page = await opened(engine, { forcedColors: "active" }, nested(item, mark));

      expect(await computed(page, "#p", "background-color")).toBe(
        await systemColor(page, "Highlight"),
      );
      expect(await computed(page, "#t", "color")).toBe(await systemColor(page, "HighlightText"));
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "keeps a row's own colors under Forced.keep in %s, and replaces them where it keeps none",
    async (engine) => {
      const swatch = Surface.decor({ fill: "#0068d6" });
      const kept = Look.merge(Forced.keep({ because: "a swatch shows its own color" }), swatch);

      const fill = async (look: Sheet.Made) =>
        computed(
          await opened(engine, { forcedColors: "active" }, drawn(look, "div")),
          "#t",
          "background-color",
        );

      expect(await fill(kept)).toBe("rgb(0, 104, 214)");
      expect(await fill(swatch)).not.toBe("rgb(0, 104, 214)");
    },
  );
});

describe("Motion under reduced motion (M1, M2, M3, M4)", () => {
  // The transitions that run when the element's scale and opacity change.
  const running = async (page: Page): Promise<ReadonlyArray<string>> =>
    page.locator("#t").evaluate((element) => {
      if (!(element instanceof HTMLElement)) return ["no element"];

      element.style.scale = "2";
      element.style.opacity = "0.5";

      return element
        .getAnimations()
        .map((animation) =>
          animation instanceof CSSTransition ? animation.transitionProperty : "?",
        )
        .sort();
    });

  it.each(["chromium", "firefox", "webkit"] as const)(
    "stops a move under reduced motion in %s, and keeps a fade",
    async (engine) => {
      const pop = Motion.transitions(
        Motion.fade("opacity", "2s"),
        Motion.move("scale", Motion.calmed("2s")),
      );

      const reduced = await opened(engine, { reducedMotion: "reduce" }, drawn(pop, "div"));
      const moving = await opened(engine, { reducedMotion: "no-preference" }, drawn(pop, "div"));

      expect(await running(reduced)).toEqual(["opacity"]);
      expect(await running(moving)).toEqual(["opacity", "scale"]);
    },
  );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "plays keyframes' answer under reduced motion in %s",
    async (engine) => {
      const slide = { from: { translate: "40px" } } as const;
      const fade = Motion.keyframes({ from: { opacity: 0 } });

      const look = animated({
        animationName: Motion.keyframes(slide, { reduced: fade }),
        animationDuration: "100s",
      });

      const names = /\{animation-name:(\w+)\}.*\{animation-name:(\w+)\}/.exec(Sheet.css(look));
      const reduced = await opened(engine, { reducedMotion: "reduce" }, drawn(look, "div"));
      const moving = await opened(engine, { reducedMotion: "no-preference" }, drawn(look, "div"));

      expect(await computed(moving, "#t", "animation-name")).toBe(names?.[1]);
      expect(await computed(reduced, "#t", "animation-name")).toBe(names?.[2]);
    },
  );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "scrolls smoothly only where motion is welcome in %s",
    async (engine) => {
      const look = Look.merge(Motion.smoothScroll, Look.make({ overflowBlock: "auto" }));

      const reduced = await opened(engine, { reducedMotion: "reduce" }, drawn(look, "div"));
      const moving = await opened(engine, { reducedMotion: "no-preference" }, drawn(look, "div"));

      expect(await computed(reduced, "#t", "scroll-behavior")).toBe("auto");
      expect(await computed(moving, "#t", "scroll-behavior")).toBe("smooth");
    },
  );

  // The animations of the groups while a transition moves the element.
  const group = async (page: Page): Promise<ReadonlyArray<string>> =>
    page.evaluate(async () => {
      const hero = document.getElementById("t");

      if (hero === null) return ["no element"];

      const transition = document.startViewTransition(() => {
        hero.style.marginInlineStart = "300px";
      });

      await transition.ready;

      const names = document
        .getAnimations()
        .filter((animation) => {
          const effect = animation.effect;

          return (
            effect instanceof KeyframeEffect &&
            effect.pseudoElement?.startsWith("::view-transition-group(") === true &&
            effect.pseudoElement !== "::view-transition-group(root)"
          );
        })
        .map((animation) => (animation instanceof CSSAnimation ? animation.animationName : "?"));

      await transition.finished;

      return names;
    });

  it.each(["chromium", "firefox", "webkit"] as const)(
    "stops a named group and a match-element one under reduced motion in %s",
    async (engine) => {
      const box = 'style="display:block;inline-size:50px;block-size:50px;background:#0068d6"';
      const hero = ViewTransition.make("builtHero", { group: { animationDuration: "300ms" } });

      // `auto` made no group of a same-document transition in Chromium and Firefox: the two that
      // do are drawn here.
      const looks = [
        Look.make({ viewTransitionName: hero }),
        Look.make({ viewTransitionName: "match-element" }),
      ];

      for (const look of looks) {
        const html = `<style>${Sheet.css(look)}</style><div id="t" class="${classOf(look)}" ${box}></div>`;

        expect(await group(await opened(engine, { reducedMotion: "reduce" }, html))).toEqual([]);
        expect(
          await group(await opened(engine, { reducedMotion: "no-preference" }, html)),
        ).not.toEqual([]);
      }
    },
  );
});

describe("Reveal.onHover (owner's answer 5)", () => {
  const row = Cond.mark("builtRevealRow");

  const actions = Reveal.onHover(Look.make({ opacity: 0 }), {
    focus: Cond.within(row, Cond.focusWithin),
    touch: "shown",
  });

  const html = (): string => {
    const css = Sheet.css(Look.make({ mark: row, display: "block" }), actions);
    const mark = /\.(M\w+)/.exec(css)?.[1] ?? "";

    return `<style>${css}</style><input id="before"><div id="p" class="${mark}" style="padding:8px"><input id="f" aria-label="Name"><span id="t" class="${classOf(actions)}">Actions</span></div>`;
  };

  it.each(["chromium", "firefox", "webkit"] as const)(
    "hides an element until the pointer is over its mark or the focus is in it, in %s",
    async (engine) => {
      const page = await opened(engine, {}, html());

      expect(await computed(page, "#t", "opacity")).toBe("0");

      await page.focus("#before");
      await page.keyboard.press("Tab");

      expect(await computed(page, "#t", "opacity")).toBe("1");

      await page.focus("#before");
      await page.hover("#p");

      expect(await computed(page, "#t", "opacity")).toBe("1");
    },
  );

  it("shows it where the device cannot hover", async () => {
    const page = await opened("chromium", { hasTouch: true, isMobile: true }, html());

    expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
    expect(await computed(page, "#t", "opacity")).toBe("1");
  });
});

describe("an animation that flashes (SC117)", () => {
  // How many times the opacity turns back in one second, sampled each frame.
  const turns = async (page: Page): Promise<number> =>
    page.locator("#t").evaluate(
      (element) =>
        new Promise<number>((resolve) => {
          const seen: Array<number> = [];
          const start = performance.now();

          const frame = (now: number) => {
            seen.push(Number(getComputedStyle(element).opacity));

            if (now - start < 1000) {
              requestAnimationFrame(frame);

              return;
            }

            let count = 0;
            let last = 0;

            for (let index = 1; index < seen.length; index += 1) {
              const direction = Math.sign((seen[index] ?? 0) - (seen[index - 1] ?? 0));

              if (direction !== 0 && direction !== last) count += 1;

              if (direction !== 0) last = direction;
            }

            resolve(count);
          };

          requestAnimationFrame(frame);
        }),
    );

  it.each(["chromium", "firefox", "webkit"] as const)(
    "turns its opacity more than 6 times a second in %s at 200ms, and fewer at 1.6s",
    async (engine) => {
      const breathe = Motion.keyframes({ "50%": { opacity: 0.4 } });

      const fast = animated({
        animationName: breathe,
        animationDuration: "200ms",
        animationIterationCount: "infinite",
        animationTimingFunction: "linear",
      });

      const slow = animated({
        animationName: breathe,
        animationDuration: "1.6s",
        animationIterationCount: "infinite",
        animationTimingFunction: "linear",
      });

      // Each flash is two changes, so more than 3 flashes are more than 6 changes.
      expect(await turns(await opened(engine, {}, drawn(fast, "div")))).toBeGreaterThan(6);
      expect(await turns(await opened(engine, {}, drawn(slow, "div")))).toBeLessThanOrEqual(3);
    },
  );
});

describe("a text size zoom does not double (SC118)", () => {
  // Page zoom z is a viewport of 1/z the CSS pixels at z device pixels for each: the device
  // pixels of the text at 100% and at 500% zoom in a window `width` pixels wide.
  const zoomed = async (
    engine: Engine,
    look: Sheet.Made,
    width = 1280,
  ): Promise<readonly [number, number]> => {
    const sizes: Array<number> = [];

    for (const zoom of [1, 5]) {
      const page = await opened(
        engine,
        { viewport: { width: width / zoom, height: 800 / zoom }, deviceScaleFactor: zoom },
        drawn(look, "p"),
      );

      const css = await page.locator("#t").evaluate((element) => {
        const own = element.getAttribute("style") ?? "";

        element.setAttribute("style", own.replace(/font:[^;]*/, ""));

        return Number.parseFloat(getComputedStyle(element).fontSize);
      });

      sizes.push(css * zoom);
    }

    return [sizes[0] ?? 0, sizes[1] ?? 0];
  };

  // S10: a length of the viewport in a text size is Css.fluid's middle term. calc(1rem + 1vw)
  // reached 1.95 times its size at 500% in a window 5120px wide (round c1 Z1).
  it.each(["chromium", "firefox", "webkit"] as const)(
    "doubles a Css.fluid size zoomed to five times in %s, in a narrow window and a wide one",
    async (engine) => {
      const fluid = Look.make({
        fontSize: scaled(Css.fluid("1rem", Css.plus("1rem", "4vw"), "2.5rem")),
      });

      for (const width of [320, 1280, 5120]) {
        const [at, most] = await zoomed(engine, fluid, width);

        expect(most).toBeGreaterThanOrEqual(2 * at - 0.5);
      }
    },
  );
});
