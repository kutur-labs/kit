// Runs in Node and opens Chromium, Firefox and WebKit with forced colors or reduced motion
// emulated. Each claim draws what the package writes for a program the build or the types refuse
// (test/compiler/owed.test.ts, test/types/focus.ts, test/types/rules.ts), beside the program that
// answers it, and reads what the engine draws: a refusal is of a failure the reader meets, and
// the answer the package asks for removes it.
//
// WebKit draws no forced colors: emulated, it matches `(forced-colors: active)` and draws every
// author color as written, so the claims of forced colors hold of Chromium and Firefox, and what
// WebKit draws is said beside them.

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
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

const ring = Css.shadow({ spread: "3px", color: "#0068d6" });

describe("a focus shown only in what forced colors drop (SC116)", () => {
  const shadowed = Look.make({
    outlineStyle: "none",
    boxShadow: { rest: "none", [Cond.focusVisible]: ring },
  });

  const outlined = Look.make({
    outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
    outlineWidth: "2px",
    outlineOffset: "2px",
    boxShadow: { rest: "none", [Cond.focusVisible]: ring },
  });

  it.each(["chromium", "firefox"] as const)(
    "is not seen under forced colors in %s, and an outline shows it",
    async (engine) => {
      const refused = await opened(engine, { forcedColors: "active" }, field(shadowed));
      const answered = await opened(engine, { forcedColors: "active" }, field(outlined));

      expect(await focusSeen(refused)).toBe(false);
      expect(await focusSeen(answered)).toBe(true);

      // Without forced colors the shadow is seen: what is lost is forced colors' doing.
      const plain = await opened(engine, { forcedColors: "none" }, field(shadowed));

      expect(await focusSeen(plain)).toBe(true);
    },
  );

  it("is seen in WebKit, which draws no forced colors", async () => {
    const page = await opened("webkit", { forcedColors: "active" }, field(shadowed));

    expect(await focusSeen(page)).toBe(true);
  });
});

describe("a control that removes the browser's focus ring and draws none (Style.on)", () => {
  it.each(["chromium", "firefox", "webkit"] as const)(
    "shows no focus in %s, and a ring under Cond.focusVisible shows it",
    async (engine) => {
      const bare = Look.make({ outlineStyle: "none" });

      const ringed = Look.make({
        outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
        outlineWidth: "2px",
      });

      expect(await focusSeen(await opened(engine, {}, field(bare)))).toBe(false);
      expect(await focusSeen(await opened(engine, {}, field(ringed)))).toBe(true);
    },
  );
});

describe("own colors under forced colors (SC119)", () => {
  // The fill an element draws, as the engine computes it.
  const filled = async (page: Page): Promise<string> =>
    page.locator("#t").evaluate((element) => getComputedStyle(element).backgroundColor);

  it.each(["chromium", "firefox"] as const)(
    "keeps the author's fill over the user's in %s, and a system color answers",
    async (engine) => {
      const authored = Look.merge(
        Surface.decor({ fill: "#0068d6" }),
        Look.make({ forcedColorAdjust: "none" }),
      );

      const answered = Look.merge(
        Surface.decor({ fill: { rest: "#0068d6", [Cond.forcedColors]: Css.system("Canvas") } }),
        Look.make({ forcedColorAdjust: "none" }),
      );

      const auto = Surface.decor({ fill: "#0068d6" });

      const page = (look: Sheet.Made) =>
        opened(engine, { forcedColors: "active" }, drawn(look, "div"));

      const canvas = await (
        await opened(
          engine,
          { forcedColors: "active" },
          '<div id="t" style="background:Canvas">X</div>',
        )
      )
        .locator("#t")
        .evaluate((element) => getComputedStyle(element).backgroundColor);

      expect(await filled(await page(authored))).toBe("rgb(0, 104, 214)");
      expect(await filled(await page(answered))).toBe(canvas);
      // With auto the engine draws the user's color: the author's is replaced.
      expect(await filled(await page(auto))).not.toBe("rgb(0, 104, 214)");
    },
  );

  it.each(["chromium", "firefox"] as const)(
    "draws the colors of keyframes over the user's in %s, and none under forced colors answers",
    async (engine) => {
      // A fill's keys are a Surface's, which no keyframes write (S1, S7): the text's color is
      // drawn by frames as a fill would be.
      const glow = Look.keyframes({ from: { color: "#ffd60a" }, to: { color: "#ffd60a" } });

      const ink = { rest: "#171717", [Cond.forcedColors]: Css.system("CanvasText") } as const;

      const pulsing = Look.make({
        color: ink,
        forcedColorAdjust: "none",
        animationName: glow,
        animationDuration: "100s",
        animationPlayState: "paused",
      });

      const answered = Look.make({
        color: ink,
        forcedColorAdjust: "none",
        animationName: { rest: glow, [Cond.forcedColors]: "none" },
        animationDuration: "100s",
        animationPlayState: "paused",
      });

      const inked = async (page: Page): Promise<string> =>
        page.locator("#t").evaluate((element) => getComputedStyle(element).color);

      const page = (look: Sheet.Made) =>
        opened(engine, { forcedColors: "active" }, drawn(look, "div"));

      expect(await inked(await page(pulsing))).toBe("rgb(255, 214, 10)");
      expect(await inked(await page(answered))).not.toBe("rgb(255, 214, 10)");
    },
  );
});

describe("a transition of a key that moves under reduced motion (SC120)", () => {
  // The transitions that run when the element's scale changes.
  const running = async (page: Page): Promise<number> =>
    page.locator("#t").evaluate((element) => {
      if (!(element instanceof HTMLElement)) return -1;

      element.style.scale = "2";

      return element.getAnimations().length;
    });

  it.each(["chromium", "firefox", "webkit"] as const)(
    "runs in %s, and a duration of 0s there stops it while the fade keeps its time",
    async (engine) => {
      const pop = Look.make({
        transitionProperty: Css.props("opacity", "scale"),
        transitionDuration: "2s",
      });

      const answered = Look.make({
        transitionProperty: Css.props("opacity", "scale"),
        transitionDuration: { rest: "2s", [Cond.reducedMotion]: Css.list("2s", "0s") },
      });

      const page = (look: Sheet.Made) =>
        opened(engine, { reducedMotion: "reduce" }, drawn(look, "div"));

      expect(await running(await page(pop))).toBe(1);
      expect(await running(await page(answered))).toBe(0);
    },
  );
});

describe("a view transition's group under reduced motion (rule 11)", () => {
  // The animations of the group while a transition moves the element.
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
    'moves in %s with no answer, and stops with group: { animationName: { [Cond.reducedMotion]: "none" } }',
    async (engine) => {
      const answered = ViewTransition.make("ownedHero", {
        group: { animationName: { [Cond.reducedMotion]: "none" } },
      });

      const look = Look.make({ viewTransitionName: answered });
      const css = Sheet.css(look);
      const name = /view-transition-name:([\w-]+)/.exec(css)?.[1] ?? "";
      const box = 'style="display:block;inline-size:50px;block-size:50px;background:#0068d6"';

      // What the package writes less the group's answer: the browser's own animation.
      const bare = `<style>#t{view-transition-name:${name}}</style><div id="t" ${box}></div>`;
      const ruled = `<style>${css}</style><div id="t" class="${classOf(look)}" ${box}></div>`;

      expect(await group(await opened(engine, { reducedMotion: "reduce" }, bare))).not.toEqual([]);
      expect(await group(await opened(engine, { reducedMotion: "reduce" }, ruled))).toEqual([]);
    },
  );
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
      const breathe = Look.keyframes({ "50%": { opacity: 0.4 } });

      const fast = Look.make({
        animationName: breathe,
        animationDuration: "200ms",
        animationIterationCount: "infinite",
        animationTimingFunction: "linear",
      });

      const slow = Look.make({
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
  // pixels of the text at 100% and at 500% zoom in a window 1280 pixels wide.
  const zoomed = async (engine: Engine, look: Sheet.Made): Promise<readonly [number, number]> => {
    const sizes: Array<number> = [];

    for (const zoom of [1, 5]) {
      const page = await opened(
        engine,
        { viewport: { width: 1280 / zoom, height: 800 / zoom }, deviceScaleFactor: zoom },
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

  it.each(["chromium", "firefox", "webkit"] as const)(
    "falls short of twice at 500%% in %s, and a larger rem term reaches it",
    async (engine) => {
      const [at, most] = await zoomed(engine, Look.make({ fontSize: Css.plus("1rem", "4vw") }));

      expect(at).toBeCloseTo(67.2, 1);
      expect(most).toBeLessThan(2 * at);

      const [answeredAt, answeredMost] = await zoomed(
        engine,
        Look.make({ fontSize: Css.plus("2rem", "1vw") }),
      );

      expect(answeredMost).toBeGreaterThanOrEqual(2 * answeredAt);
    },
  );
});
