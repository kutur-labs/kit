// Runs in Node: the Playwright host in Chromium, Firefox and WebKit. The package's bundled script
// (dist/audit-page.js, which `test:browser:built` builds first) goes into each document the page
// opens: by navigation, by `setContent`, under a Content-Security-Policy without 'unsafe-eval',
// and not into a frame. The layer's scope takes it out again, and a page without it, or with
// another build's, is refused by name. The program reads the page's pixels through a screenshot
// that Node takes while the run waits on it in the page.

import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Cause, Deferred, Effect, Exit, Fiber, Layer, Predicate, Scope } from "effect";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";

import * as Audit from "../../src/Audit.ts";
import { keyPrefix } from "../../src/internal/audit/protocol.ts";
import { ratio } from "../../src/internal/color.ts";

// The pages here are drawn by hand, with no style module of a build: no statements to read.
const hosted = (page: Audit.PlaywrightPage) =>
  Layer.mergeAll(
    Audit.layerPlaywright(page),
    Audit.layerStatementsNone({ because: "the pages are drawn by hand" }),
  );

const rejected = <A, E, R>(effect: Effect.Effect<A, E, R>, defect: string) =>
  effect.pipe(
    Effect.match({
      onFailure: (failure) => failure,
      onSuccess: () => expect.fail("Audit missed " + defect),
    }),
  );

// Two screenshots compared by their digests, so one that differs prints two lines and not two PNGs.
const sha1 = (png: Uint8Array) => createHash("sha1").update(png).digest("hex");

const engines = { chromium, firefox, webkit } satisfies Record<string, BrowserType>;

const faint = `<div style="background: #fff; forced-color-adjust: none"><button role="checkbox" aria-checked="false" id="terms" aria-label="Terms" style="border: 2px solid #c8c8c8; background: #fff; width: 44px; height: 44px"></button></div>`;

// A panel that scales into place once the page has drawn it.
const moving = `<div id="panel" style="transition: scale 200ms; scale: 0.9">Panel</div><script>requestAnimationFrame(() => requestAnimationFrame(() => { document.querySelector("#panel").style.scale = "1"; document.body.dataset.moved = ""; }));</script>`;

// Once the panel has moved and come to rest.
const moved = `document.body.dataset.moved !== undefined && document.getAnimations().length === 0`;

// Two tabs that differ by their fill alone, which forced colors replace.
const tabs = `<div role="tablist"><button role="tab" id="overview" aria-selected="false" style="border: 0; background: #fff; color: #000">Overview</button><button role="tab" id="notes" aria-selected="true" style="border: 0; background: #000; color: #fff">Notes</button></div>`;

// A field whose 4px #333333 border lies over a backdrop black on its left half and white on its
// right, far down a page that scrolls: computed styles give no color behind it, so the run
// scrolls it into view and reads the screenshot.
const halves = `<div style="height: 1600px"></div><div id="backdrop" style="background: linear-gradient(to right, #000 50%, #fff 50%); padding: 20px; width: 400px; forced-color-adjust: none"><input id="name" aria-label="Name" style="box-sizing: border-box; width: 300px; height: 48px; border: 4px solid #333333; background: transparent; outline: none; border-radius: 0"></div><div style="height: 1600px"></div>`;

// A card whose ring is a box-shadow, around a region that scrolls, above the field of `halves`:
// the run lays the card's text out again for Clipped, then scrolls the card out of view to read
// the field's edge in a screenshot, and back.
const carded = `<div id="card" style="position: relative; width: 384px; height: 224px; margin: 40px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.5); forced-color-adjust: none"><div role="region" aria-label="Notes" tabindex="0" style="height: 100%; overflow: scroll; scrollbar-width: none; border-radius: inherit">${"<p>Builds reuse the cache of the branch they came from.</p>".repeat(8)}</div></div>${halves}`;

// Focus rings read in pixels that pass: a field's white ring on black 2400px down a page that
// goes on below it, a focusable region taller than the viewport, and an inset ring of an oval
// button, each over a gradient. Centred for its screenshot, each ring shows whole, and the area
// asked follows the part the viewport shows and each corner's two radii.
const rings = `<style>:focus-visible { outline: 2px solid #000; outline-offset: 2px; } #far:focus-visible { outline-color: #fff; } #oval:focus-visible { outline: none; box-shadow: inset 0 0 0 2px #000; }</style><div style="forced-color-adjust: none"><div style="padding: 20px; background: linear-gradient(#fff, #fff)"><pre id="code" tabindex="0" style="margin: 0; height: 1500px; background: #fff">code</pre><button id="oval" style="width: 200px; height: 44px; border: 0; border-radius: 50%; background: linear-gradient(#fff, #fff)">Go</button></div><div style="height: 2400px"></div><div style="padding: 20px; background: linear-gradient(#000, #000)"><input id="far" aria-label="Name" style="display: block; box-sizing: border-box; width: 200px; height: 40px; border: 2px solid #fff; border-radius: 0; background: #000"></div><div style="height: 2400px"></div></div>`;

// A button of an author's fill and white text that keeps the engine's own focus ring, on a white
// page: the ring WCAG exempts and the build takes.
const own = `<button id="own" style="background: #1d4ed8; color: #ffffff; border: 0; padding: 12px 16px">First</button>`;

const pages = new Map([
  ["/own", { body: own, csp: undefined }],
  ["/rings", { body: rings, csp: undefined }],
  ["/halves", { body: halves, csp: undefined }],
  ["/carded", { body: carded, csp: undefined }],
  ["/halves-strict", { body: halves, csp: "script-src 'self'" }],
  ["/faint", { body: faint, csp: undefined }],
  ["/tabs", { body: tabs, csp: undefined }],
  ["/empty", { body: "", csp: undefined }],
  ["/moving", { body: moving, csp: undefined }],
  ["/strict", { body: faint, csp: "script-src 'self'" }],
  ["/framed", { body: `${faint}<iframe src="/faint"></iframe>`, csp: undefined }],
]);

const html = (body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Audit</title></head><body>${body}</body></html>`;

let server: Server | undefined;

let origin = "";

beforeAll(async () => {
  server = createServer((request, response) => {
    const found = pages.get(request.url ?? "");

    if (found === undefined) {
      response.statusCode = 404;
      response.end();

      return;
    }

    response.setHeader("Content-Type", "text/html");

    if (found.csp !== undefined) response.setHeader("Content-Security-Policy", found.csp);
    response.end(html(found.body));
  });

  await new Promise<void>((done) => {
    server?.listen(0, "127.0.0.1", done);
  });

  const address = server.address();

  if (address === null || Predicate.isString(address)) throw new Error("The server has no port.");

  origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise((done) => server?.close(done));
});

// The page's program as the host injected it: whether the document holds one, by version.
const programs = (page: Page) =>
  Effect.promise(() =>
    page.evaluate<ReadonlyArray<string>>(
      `Object.getOwnPropertySymbols(globalThis).flatMap((symbol) => symbol.description?.startsWith(${JSON.stringify(keyPrefix)}) ? [symbol.description] : [])`,
    ),
  );

const tagsOf = (findings: ReadonlyArray<Audit.Finding>) =>
  findings.map(({ _tag: rule, at }) => ({ rule, at }));

type Engine = keyof typeof engines;

const tests = (engine: Engine) => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await engines[engine].launch();
  });

  afterAll(async () => {
    await browser?.close();
  });

  // A page of its own for each test, with the host layer built before its first document.
  const opened = (variation: Audit.VariationName = "light") =>
    Effect.acquireRelease(
      Effect.promise(async () => {
        const { context } = Audit.variation(variation);

        if (browser === undefined) throw new Error("No browser.");

        return browser.newPage({
          ...context,
          // Firefox emulates no touch screen.
          hasTouch: engine === "firefox" ? false : context.hasTouch,
        });
      }),
      (page) => Effect.promise(() => page.close()),
    );

  const goto = (page: Page, path: string) => Effect.promise(() => page.goto(`${origin}${path}`));

  describe("component contracts", () => {
    const group = { root: "#bar", items: "button", axis: "row", report: false } as const;

    const fixture = (page: Page, css = "", markup = "", script = "") =>
      Effect.promise(() =>
        page.setContent(
          html(`<style>
        #box {width:340px;container-type:inline-size}
        #bar {display:flex;position:relative;gap:2px;width:fit-content;background:white}
        button {box-sizing:border-box;position:relative;width:80px;height:40px;border:none;padding:0;
          background:white;color:black;border-radius:0;outline:none;font:16px/20px sans-serif}
        [aria-selected=true] {background:#123;color:white}
        ${css}</style><main id="box"><div id="bar" role="tablist">
        <button id="a" role="tab" aria-selected="true">One</button><button id="b" role="tab" aria-selected="false" tabindex="-1">Two</button>${markup}</div></main><section>Reading anchor</section>
        <script>{${script}}</script>`),
        ),
      );

    it.effect("discovers shortcut keys and field rows and reports undeclared controls", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.gen(function* () {
          yield* Effect.promise(() =>
            page.setContent(
              html(`<style>
            button, input {box-sizing:border-box;height:32px}
            #keys, #row, #tools {display:flex;gap:4px;align-items:center}
            kbd {display:grid;place-items:center;min-width:24px;height:24px;font:16px/1 monospace}
          </style>
          <main><button><span id="keys"><kbd id="modifier">Ctrl</kbd><kbd id="key">K</kbd></span></button>
          <div id="row"><input aria-label="Search"><button id="close">Esc</button></div>
          <div id="tools" role="toolbar"><button id="one">A</button><button id="two">B</button></div>
          <p>Press <kbd>A</kbd> or <kbd>B</kbd>.</p></main>
          <div role="group"><button>Outside</button><button>Other</button></div>`),
            ),
          );
          const options = { root: "main" };
          const missing = yield* rejected(Audit.checkControls(options), "undeclared toolbar");
          expect(missing.message).toContain("#tools");
          const report = yield* Audit.auditControls(options);
          expect(report.automatic.map((group) => group.root)).toEqual(["#keys", "#row"]);
          expect(report.uncovered.map((group) => group.root)).toEqual(["#tools"]);
          const tools = Audit.controlRow({ root: "#tools", items: "button" });
          yield* Audit.checkControls({ ...options, groups: [tools] });

          const partial = yield* Audit.auditControls({
            ...options,
            groups: [{ ...tools, items: "#one", count: 1 }],
          });

          expect(partial.uncovered.map((group) => group.root)).toEqual(["#tools"]);
          yield* Effect.promise(() =>
            page.locator("#close").evaluate((el) => (el.style.height = "24px")),
          );
          const short = yield* rejected(Audit.auditControls(options), "short action");
          expect(short.message).toContain("height expected 32px, measured 24px");
          yield* Effect.promise(() =>
            page.locator("#key").evaluate((el) => (el.style.width = "48px")),
          );
          const wide = yield* rejected(Audit.auditControls(options), "stretched keycap");
          expect(wide.message).toContain("Keycap");
        }).pipe(Effect.provide(hosted(page)));
      }),
    );

    it.effect("finds wrapped controls and menu shortcuts without counting a row twice", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.gen(function* () {
          yield* Effect.promise(() =>
            page.setContent(
              html(`
            <style>
              #bar,#compose,#menuKeys {display:flex;gap:4px}
              textarea,button {box-sizing:border-box;height:36px}
              kbd {display:grid;place-items:center;width:22px;height:22px;font:16px/1 monospace}
            </style>
            <main>
              <form id="signup"><label>Email<input></label><label>Name<input></label><button>Join</button></form>
              <div id="bar"><span><button>Save</button></span><div><button>Load</button></div></div>
              <form><div id="compose"><textarea></textarea><button>Send</button></div></form>
              <section id="filters" style="display:grid">
                <div id="byName" style="display:flex"><textarea></textarea><button>Search</button></div>
                <div id="byDate" style="display:flex"><textarea></textarea><button>Filter</button></div>
              </section>
              <div role="menuitem">Save<span id="menuKeys"><kbd>A</kbd><kbd>B</kbd></span></div>
            </main>`),
            ),
          );
          const report = yield* Audit.auditControls({ root: "main" });
          expect(report.uncovered.map((g) => g.root)).toEqual(["#signup", "#bar"]);
          expect(report.automatic.map((g) => g.root).sort()).toEqual([
            "#byDate",
            "#byName",
            "#compose",
            "#menuKeys",
          ]);
          yield* Effect.promise(() =>
            page
              .locator("kbd")
              .first()
              .evaluate((el) => (el.style.width = "23px")),
          );

          const tight = yield* rejected(
            Audit.checkGroup(Audit.keycaps({ root: "#menuKeys", tolerance: 0 })),
            "key width tolerance",
          );

          expect(tight.message).toContain("Keycap");
        }).pipe(Effect.provide(hosted(page)));
      }),
    );

    it.effect("ignores clipped assistive controls without losing visible row members", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>main{display:flex;gap:4px}input,button{box-sizing:border-box;height:32px}
        .sr{zoom:2;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style>
        <main><input class="sr" type="checkbox" id="toggle"><input id="field"><button id="go">Go</button></main>`),
          ),
        );
        const audit = Audit.auditControls({ root: "main" }).pipe(Effect.provide(hosted(page)));
        const report = yield* audit;
        expect(report.automatic[0]?.members).toEqual(["#field", "#go"]);
        expect(report.uncovered).toEqual([]);
        yield* Effect.promise(() =>
          page.locator("#toggle").evaluate((node) => node.removeAttribute("class")),
        );
        const revealed = yield* audit;
        expect(revealed.uncovered[0]?.members).toEqual(["#toggle", "#field", "#go"]);
      }),
    );

    it.effect("reports deeply wrapped actions even beside a covered row", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>section{display:flex;gap:8px}input,button{box-sizing:border-box;height:32px}</style>
          <main>
            <section id="ok"><input><button>Search</button></section>
            <section id="deep"><input id="field"><div><div><button id="action" style="height:48px">Go</button></div></div></section>
          </main>`),
          ),
        );

        const report = yield* Audit.auditControls({ root: "main" }).pipe(
          Effect.provide(hosted(page)),
        );

        expect(report.uncovered.map((g) => g.members)).toEqual([["#field", "#action"]]);

        const failure = yield* rejected(
          Audit.checkControls({
            root: "main",
            groups: [Audit.controlRow({ root: "#deep", items: "input,button" })],
          }).pipe(Effect.provide(hosted(page))),
          "deep action height",
        );

        expect(failure.message).toContain("height expected 32px, measured 48px");
      }),
    );

    it.effect("honors exclusions only for members of the declared contract", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>section{display:flex;gap:8px}input,button{box-sizing:border-box;height:32px}</style>
          <main><section id="row"><input id="field"><button id="go">Go</button><button id="decor" style="height:20px">X</button></section></main>`),
          ),
        );

        const exclude = {
          selector: ":scope > #decor",
          because: "The toolbar overflow control has a separate layout",
        };

        const row = Audit.controlRow({ root: "#row", exclude });

        const report = yield* Audit.auditControls({ root: "main", groups: [row] }).pipe(
          Effect.provide(hosted(page)),
        );

        expect(report.declared[0]?.members).toEqual(["#field", "#go"]);
        expect(report.uncovered).toEqual([]);

        const missing = yield* rejected(
          Audit.checkControls({
            root: "main",
            groups: [{ ...row, items: "input", count: 1 }],
          }).pipe(Effect.provide(hosted(page))),
          "undeclared action",
        );

        expect(missing.message).toContain("#go");
      }),
    );

    it.effect("rejects ambiguous, empty and out-of-scope control inventories", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.gen(function* () {
          yield* Effect.promise(() =>
            page.setContent(
              html(`
            <main><button id="x">A</button><button id="x">B</button></main>
            <aside></aside>`),
            ),
          );
          const duplicate = yield* rejected(Audit.checkControls({ root: "main" }), "duplicate ids");
          expect(duplicate.message).toContain("Ambiguous control selector #x");
          expect(duplicate.message).not.toContain("option geometry");
          const empty = yield* rejected(Audit.checkControls({ root: "aside" }), "empty scope");
          expect(empty.message).toContain("UncoveredControls");

          const outside = yield* rejected(
            Audit.checkControls({ root: "aside", groups: [Audit.controlRow({ root: "main" })] }),
            "outside scope",
          );

          expect(outside.message).toContain("main is outside aside");
          const typo = { root: "aside", group: [] };
          const invalid = yield* rejected(Audit.auditControls(typo), "unknown controls option");
          expect(invalid.message).toContain("group");
        }).pipe(Effect.provide(hosted(page)));
      }),
    );

    if (engine !== "webkit")
      it.effect.each(["forced-colors-light", "forced-colors-dark"] as const)(
        "checks painted keys in %s",
        (scheme) =>
          Effect.gen(function* () {
            const page = yield* opened(scheme);
            yield* Effect.gen(function* () {
              yield* Effect.promise(() =>
                page.setContent(
                  html(`<style>kbd{display:grid;place-items:center;box-sizing:border-box;width:24px;height:24px;font:16px/1 sans-serif;border:1px solid red;background:pink}button{display:flex;gap:4px}</style>
              <button id="keys"><kbd>K</kbd><kbd><span>H</span></kbd></button>`),
                ),
              );
              yield* Effect.promise(() =>
                page.addStyleTag({
                  content:
                    "kbd:first-child:has(> *) {width:48px} kbd:first-child span{font-size:30px}",
                }),
              );
              const check = Audit.checkControls({ root: "#keys" });
              yield* check;
              yield* Effect.promise(() =>
                page.locator("span").evaluate((el) => (el.style.transform = "translateX(5px)")),
              );
              const shifted = yield* rejected(check, "forced color text offset");
              expect(shifted.message).toContain("horizontal ink offset");
            }).pipe(Effect.provide(hosted(page)));
          }),
      );

    if (engine !== "webkit")
      it.effect("keeps the field focused and detects paint crossing it in forced colors", () =>
        Effect.gen(function* () {
          const page = yield* opened("forced-colors-light");
          yield* Effect.promise(async () => {
            await page.setContent(
              html(`<style>main{display:flex;gap:8px;padding:20px}
              input,button{box-sizing:border-box;height:40px;font:16px/1 sans-serif}
              button{position:relative}
              button.cross::before{content:"";position:absolute;left:-20px;top:8px;width:1px;height:17px;background:CanvasText;pointer-events:none}
            </style><main><input value="Find"><button>Esc</button></main>`),
            );
            await page.locator("input").focus();
          });

          const check = Audit.checkGroup(
            Audit.controlRow({ root: "main", paint: "pixels", optical: { items: "button" } }),
          ).pipe(Effect.provide(hosted(page)));

          yield* check;
          yield* Effect.promise(() =>
            page.locator("button").evaluate((el) => el.classList.add("cross")),
          );
          const overlap = yield* rejected(check, "paint inside the focused field");
          expect(overlap.message).toContain("PaintOverlap");
          expect(
            yield* Effect.promise(() =>
              page.locator("input").evaluate((el) => el === document.activeElement),
            ),
          ).toBe(true);
        }),
      );

    it.effect("measures only controls fully inside the declared scrollport", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "#bar{overflow-x:auto;width:120px}button{flex:none}",
          "<button id=c>Extra</button>",
        );

        const report = yield* Audit.auditGroup({
          ...group,
          scrollAxis: "x",
          paint: "pixels",
          optical: {},
        }).pipe(Effect.provide(hosted(page)));

        expect(
          report.measurements.filter((m) => m.check === "optical").map((m) => [m.target, m.status]),
        ).toEqual([
          ["#a", "checked"],
          ["#b", "unmeasurable"],
          ["#c", "unmeasurable"],
        ]);
      }),
    );

    it.effect("isolates icon ink from the SVG background and restores important styles", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>#bar{display:flex}svg{background:white;border:2px solid}</style>
          <div id="bar"><svg width="40" height="40" style="opacity:1!important"><rect x="14" y="14" width="12" height="12" style="opacity:1!important"/></svg></div>`),
          ),
        );

        const check = Audit.checkGroup({
          ...group,
          items: "svg",
          paint: "pixels",
          optical: {},
        }).pipe(Effect.provide(hosted(page)));

        yield* check;
        yield* Effect.promise(() => page.locator("rect").evaluate((r) => r.setAttribute("x", "2")));
        const shifted = yield* rejected(check, "shifted path inside framed svg");
        expect(shifted.message).toContain("horizontal ink offset");
        expect(yield* Effect.promise(() => page.locator("rect").getAttribute("style"))).toBe(
          "opacity:1!important",
        );
      }),
    );

    it.effect("measures the image inside a framed replaced element", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(
              `<div id="bar"><img style="width:40px;height:40px;border:2px solid;background:white;object-position:center!important" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect x='14' y='14' width='12' height='12'/%3E%3C/svg%3E"></div>`,
            ),
          ),
        );

        const check = Audit.checkGroup({
          ...group,
          items: "img",
          paint: "pixels",
          optical: {},
        }).pipe(Effect.provide(hosted(page)));

        yield* check;
        yield* Effect.promise(() =>
          page.locator("img").evaluate((el) => (el.style.objectPosition = "8px 0")),
        );
        const shifted = yield* rejected(check, "off-center image");
        expect(shifted.message).toContain("horizontal ink offset");
      }),
    );

    it.effect("allows narrow shortcut glyphs and rejects stretched icon keys", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>#bar{display:flex;gap:4px}kbd{display:grid;place-items:center;width:22px;height:22px;font:13px/18px sans-serif}</style>
          <button id="bar"><kbd>I</kbd><kbd>-</kbd><kbd>,</kbd><kbd><span id="accent">&#96;</span></kbd><kbd>g</kbd><kbd>y</kbd><kbd id="symbol"><svg width="14" height="14"><rect width="14" height="14"/></svg><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">Command</span></kbd></button>`),
          ),
        );
        const check = Audit.checkControls({ root: "#bar" }).pipe(Effect.provide(hosted(page)));
        yield* check;
        yield* Effect.promise(() =>
          page.locator("#accent").evaluate((el) => (el.style.transform = "translateY(5px)")),
        );
        const moved = yield* rejected(check, "shifted punctuation");
        expect(moved.message).toContain("vertical ink offset");
        yield* Effect.promise(async () => {
          await page.locator("#accent").evaluate((el) => (el.style.transform = "none"));
          await page.locator("#symbol").evaluate((el) => (el.style.width = "48px"));
        });
        const stretched = yield* rejected(check, "stretched icon key");
        expect(stretched.message).toContain("Keycap");
      }),
    );

    it.effect("measures shifted punctuation under nested zoom without currentCSSZoom", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(async () => {
          await page.setContent(
            html(`<style>main{zoom:1.25}button{zoom:1.6;display:flex;gap:4px}kbd{display:grid;place-items:center;width:22px;height:22px;font:13px/18px sans-serif}</style>
          <main><button><kbd><span>&#96;</span></kbd><kbd>,</kbd></button></main>`),
          );
          await page.evaluate(() => {
            Object.defineProperty(Element.prototype, "currentCSSZoom", {
              value: undefined,
              configurable: true,
            });
          });
        });
        const check = Audit.checkControls({ root: "main" }).pipe(Effect.provide(hosted(page)));
        yield* check;
        yield* Effect.promise(() =>
          page.locator("span").evaluate((el) => (el.style.transform = "translateY(4px)")),
        );
        const moved = yield* rejected(check, "punctuation shifted under nested zoom");
        expect(moved.message).toContain("vertical ink offset");
      }),
    );

    it.effect("accounts for the font and CSS zoom of zoomed shortcuts", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>#bar{zoom:2;display:flex;gap:4px}kbd{display:grid;place-items:center;width:22px;height:22px;font:13px/18px sans-serif}</style>
          <button id="bar"><kbd>,</kbd><kbd>~</kbd><kbd>&#96;</kbd><kbd>⌃</kbd><kbd>␣</kbd></button>`),
          ),
        );
        yield* Audit.checkControls({ root: "#bar" }).pipe(Effect.provide(hosted(page)));
      }),
    );

    it.effect.each(
      engine === "webkit" ? (["light"] as const) : (["light", "forced-colors-light"] as const),
    )("checks native action input ink in %s", (scheme) =>
      Effect.gen(function* () {
        const page = yield* opened(scheme);
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>#bar{display:flex;gap:4px}input{box-sizing:border-box;height:36px;font:14px/1 sans-serif;padding:0 12px}</style>
          <div id="bar"><input type="search"><input type="submit" value="Go"></div>`),
          ),
        );

        const check = Audit.checkGroup(
          Audit.controlRow({
            root: "#bar",
            paint: "pixels",
            optical: { items: "input[type=submit]" },
          }),
        ).pipe(Effect.provide(hosted(page)));

        yield* check;
        yield* Effect.promise(() =>
          page.locator("[type=submit]").evaluate((el) => (el.style.paddingLeft = "24px")),
        );
        const moved = yield* rejected(check, "shifted submit label");
        expect(moved.message).toContain("horizontal ink offset");
        expect(yield* Effect.promise(() => page.locator("[type=submit]").inputValue())).toBe("Go");
      }),
    );

    if (engine !== "webkit")
      it.effect("detects shifted ink on native buttons in forced colors", () =>
        Effect.gen(function* () {
          const page = yield* opened("forced-colors-light");
          yield* Effect.promise(() =>
            page.setContent(
              html(`<style>#bar{display:flex}button{width:88px;height:36px;font:14px/1 sans-serif;padding:0 12px}</style>
            <div id="bar"><button>Esc</button></div>`),
            ),
          );

          const check = Audit.checkGroup({ ...group, paint: "pixels", optical: {} }).pipe(
            Effect.provide(hosted(page)),
          );

          yield* check;
          yield* Effect.promise(() =>
            page.locator("button").evaluate((el) => (el.style.paddingLeft = "24px")),
          );
          const moved = yield* rejected(check, "shifted native button");
          expect(moved.message).toContain("horizontal ink offset");
        }),
      );

    if (engine !== "webkit")
      it.effect("keeps the system fill of styled labels in forced colors", () =>
        Effect.gen(function* () {
          const page = yield* opened("forced-colors-light");
          yield* Effect.promise(() =>
            page.setContent(
              html(`<style>#bar{display:flex;gap:4px}button{width:88px;height:36px;font:16px/1 sans-serif;padding:0;background:#2563eb;color:#fff;position:relative}
            #layer{isolation:isolate}#layer b{position:absolute;inset:0;z-index:-1;background:black}#fill{-webkit-text-fill-color:#fff!important}span{background:linear-gradient(blue,purple);background-clip:text;color:transparent}</style>
            <div id="bar"><button id="layer"><b></b>Esc</button><button id="fill">Esc</button><button id="gradient"><span>Esc</span></button></div>`),
            ),
          );

          const inspect = (items: string) =>
            Audit.checkGroup({ ...group, items, paint: "pixels", optical: {} }).pipe(
              Effect.provide(hosted(page)),
            );

          yield* inspect("#layer");
          yield* inspect("#fill");

          yield* engine === "chromium" ? inspect("#gradient") : Effect.void;
          yield* Effect.promise(() =>
            page.locator("#fill").evaluate((el) => (el.style.paddingLeft = "24px")),
          );
          const moved = yield* rejected(inspect("#fill"), "shifted styled button");
          expect(moved.message).toContain("horizontal ink offset");
        }),
      );

    if (engine !== "webkit")
      it.effect("keeps forced colors on pseudo-elements, text shadows and strokes", () =>
        Effect.gen(function* () {
          const page = yield* opened("forced-colors-light");
          yield* Effect.promise(() =>
            page.setContent(
              html(`<style>#bar{display:flex;gap:4px}button{width:88px;height:36px;font:16px/1 sans-serif;padding:0;background:#2563eb;color:#fff;position:relative;isolation:isolate}
            #before::before,#after::after{content:"";position:absolute;inset:0;z-index:-1;background:black}
            #shadow{text-shadow:14px 0 black!important}#stroke{-webkit-text-stroke:2px white}
            </style><div id="bar"><button id="before">Esc</button><button id="after">Esc</button><button id="shadow">Esc</button><button id="stroke">Esc</button></div>`),
            ),
          );

          const inspect = Audit.checkGroup({ ...group, paint: "pixels", optical: {} }).pipe(
            Effect.provide(hosted(page)),
          );

          yield* inspect;
          yield* Effect.promise(() =>
            page.locator("#before").evaluate((el) => (el.style.paddingLeft = "24px")),
          );
          const moved = yield* rejected(inspect, "shifted text above a pseudo-element");
          expect(moved.message).toContain("horizontal ink offset");
        }),
      );

    it.effect("isolates layered ink, strokes and shadows and restores styles", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>
          #bar{display:flex;gap:4px}button{display:grid;place-items:center;width:80px;height:40px;padding:0;font:700 18px/1 sans-serif;background:white}
          @layer app{span{color:transparent;background-clip:text;background-image:linear-gradient(black,#333)!important} .shift{text-shadow:12px 0 black!important}}
          </style><div id="bar"><button><span>GO</span></button><button style="color:transparent;-webkit-text-stroke:1px black!important">GO</button><button id="word">GO</button></div>`),
          ),
        );

        const check = Audit.checkGroup({ ...group, paint: "pixels", optical: {} }).pipe(
          Effect.provide(hosted(page)),
        );

        yield* check;
        expect(yield* Effect.promise(() => page.locator("span").getAttribute("style"))).toBeNull();
        yield* Effect.promise(() =>
          page.locator("#word").evaluate((el) => el.classList.add("shift")),
        );
        const moved = yield* rejected(check, "shifted shadow");
        expect(moved.message).toContain("horizontal ink offset");
      }),
    );

    it.effect("measures ink centering and density inside the painted control", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.gen(function* () {
          yield* Effect.promise(() =>
            page.setContent(
              html(`<style>
            #bar {display:flex;gap:4px}
            button {display:grid;place-items:center;padding:0;width:40px;height:40px;border:2px solid;background:white;color:black;font:20px/1 sans-serif}
          </style>
          <div id="bar"><button id="icon"><svg width="24" height="24" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12"/></svg></button><button id="word"><span>H</span></button></div>`),
            ),
          );

          const options = {
            ...group,
            paint: "pixels",
            optical: { tolerance: 2, minWidthRatio: 0.2, minHeightRatio: 0.2 },
          } as const;

          const report = yield* Audit.auditGroup(options);
          expect(
            report.measurements
              .filter((m) => m.check === "optical" && m.status === "checked")
              .map((m) => m.target),
          ).toEqual(["#icon", "#word"]);
          yield* Effect.promise(() =>
            page.locator("rect").evaluate((r) => r.setAttribute("x", "11")),
          );
          const moved = yield* rejected(Audit.checkGroup(options), "off-center icon ink");
          expect(moved.message).toContain("OpticalCenter");
          yield* Effect.promise(() =>
            page.locator("rect").evaluate((r) => r.setAttribute("x", "6")),
          );
          yield* Effect.promise(() =>
            page.locator("span").evaluate((el) => (el.style.transform = "translateY(-6px)")),
          );
          const raised = yield* rejected(Audit.checkGroup(options), "raised text");
          expect(raised.message).toContain("OpticalCenter");
          yield* Effect.promise(() =>
            page.locator("span").evaluate((el) => (el.style.transform = "none")),
          );
          yield* Effect.promise(() =>
            page.locator("#icon").evaluate((el) => (el.style.width = "100px")),
          );
          const sparse = yield* rejected(Audit.checkGroup(options), "sparse icon");
          expect(sparse.message).toContain("ContentDensity");
          yield* Effect.promise(() =>
            page.locator("rect").evaluate((r) => r.setAttribute("fill", "transparent")),
          );
          const empty = yield* rejected(Audit.checkGroup(options), "missing ink");
          expect(empty.message).toContain("visible ink");
          expect(yield* Effect.promise(() => page.locator("svg").getAttribute("style"))).toBeNull();
        }).pipe(Effect.provide(hosted(page)));
      }),
    );

    it.effect("ignores border colors until a selection border is painted", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({ ...group, distinct: "aria-selected" }).pipe(
          Effect.provide(hosted(page)),
        );

        const same = "#a{color:black;background:white;border:0 solid red}";
        yield* fixture(page, same);
        expect((yield* check).map((issue) => issue._tag)).toContain("StateDistinctness");
        yield* fixture(page, same + "#a{border-bottom-width:2px}");
        expect(yield* check).toEqual([]);
      }),
    );

    it.effect("measures a scrolling well from its border to the actual end items", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({
          ...group,
          scrollAxis: "x",
          inset: 4,
          concentric: true,
        }).pipe(Effect.provide(hosted(page)));

        const css =
          "#bar{width:120px;overflow-x:auto;border-radius:10px;border:2px solid;padding:2px}button{flex:none;border-radius:6px}";

        for (const direction of ["ltr", "rtl"]) {
          yield* fixture(
            page,
            css + "#bar{direction:" + direction + "}",
            "",
            "bar.scrollLeft=" + (direction === "rtl" ? -30 : 30),
          );
          expect(yield* check).toEqual([]);
          yield* fixture(
            page,
            css +
              "#bar{padding:4px;border:none;direction:" +
              direction +
              "}#a{margin-inline-start:16px}",
          );
          expect(
            (yield* check).filter(Predicate.isTagged("Spacing")).map((issue) => issue.actual),
          ).toContain(20);
        }
      }),
    );

    it.effect("compares hover to the same item after scrolling it into view", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const hover = Audit.checkGroup({
          ...group,
          scrollAxis: "x",
          paint: "pixels",
          hoverContrast: 3,
          sequence: [{ hover: "#b" }],
        }).pipe(Effect.provide(hosted(page)));

        const css =
          "body{background:#111}#bar{width:84px;overflow-x:auto;scrollbar-width:none}button{flex:none}";

        yield* fixture(page, css);
        expect((yield* Effect.flip(hover)).message).toContain("StateContrast");
        yield* fixture(page, css + "#b:hover{background:#111;color:white}");
        yield* hover;
      }),
    );

    it.effect("reads composited label ink and reports the estimate", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const run = Audit.auditGroup({ ...group, paint: "pixels", labelContrast: 4.5 }).pipe(
          Effect.provide(hosted(page)),
        );

        yield* fixture(
          page,
          "#a{font:bold 20px sans-serif;background:black;color:white;opacity:.6}",
        );
        expect((yield* run).measurements).toContainEqual(
          expect.objectContaining({ target: "#a", check: "labelContrast", status: "unmeasurable" }),
        );
        yield* fixture(
          page,
          "#a{font:bold 20px sans-serif;background:#333;color:black;opacity:.5}",
        );
        expect((yield* rejected(run, "low composited contrast")).message).toContain(
          "LabelContrast",
        );
      }),
    );

    it.effect("checks exact text and the accessible name of an icon with hidden text", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const run = Audit.auditGroup({
          ...group,
          paint: "pixels",
          labels: [
            { kind: "text", text: "Save" },
            { kind: "icon", text: "Undo" },
          ],
        }).pipe(Effect.provide(hosted(page)));

        const draw = (change: string) =>
          fixture(
            page,
            ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)} svg{clip-path:circle(50%)}",
            "",
            `a.textContent='Save';b.innerHTML='<svg width="12" height="12" aria-hidden="true"><rect width="12" height="12"/></svg><span class="sr">Undo</span>';${change}`,
          );

        yield* draw("");
        yield* run;
        yield* draw(
          "b.innerHTML='<img alt=Undo width=12 height=12 src=\"data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22%3E%3Crect width=%2212%22 height=%2212%22/%3E%3C/svg%3E\">'",
        );
        yield* run;

        for (const change of [
          "a.textContent='Never Save'",
          "a.innerHTML='Save <span style=opacity:0>now</span>'",
          "b.append('Extra')",
          "b.style.opacity='0'",
          "b.lastChild.remove()",
        ]) {
          yield* draw(change);
          expect((yield* rejected(run, change)).message).toContain("LabelVisibility");
        }
      }),
    );

    it.effect("records a sequence by the resolved target and marks unsupported samples", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "#bar{overflow-x:auto;width:80px}button{flex:none}#a:hover{background:#aaa;color:black}",
          "<button disabled id=c>Off</button>",
        );

        const report = yield* Audit.auditGroup({
          ...group,
          scrollAxis: "x",
          paint: "pixels",
          labelContrast: 3,
          selectionContrast: 1.1,
          hoverContrast: 1.1,
          distinct: "aria-selected",
          sequence: [{ hover: "button:first-child" }],
        }).pipe(Effect.provide(hosted(page)));

        expect(
          report.observations.filter((event) => event.input === "hover" && event.target === "#a"),
        ).toEqual([{ target: "#a", input: "hover", status: "checked" }]);
        expect(report.measurements).toContainEqual(
          expect.objectContaining({ target: "#a", check: "hoverContrast", status: "checked" }),
        );

        for (const check of ["labelContrast", "selectionContrast"]) {
          expect(report.measurements).toContainEqual(
            expect.objectContaining({ target: "#b", check, status: "unmeasurable" }),
          );
          expect(report.measurements).toContainEqual(
            expect.objectContaining({ target: "#c", check, status: "skipped" }),
          );
        }
      }),
    );

    it.effect(
      "detects an opaque cover over a panel or label without counting a transparent hit area",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();

          const draw = (target: string, background: string) =>
            fixture(
              page,
              "#cover{position:absolute;pointer-events:none;z-index:5;background:" +
                background +
                "}",
              "",
              `a.setAttribute('aria-controls','first');
           document.querySelector("section").outerHTML='<section id=first role=tabpanel aria-labelledby=a>Saved</section>';
           const box=document.querySelector('${target}').getBoundingClientRect();
           const cover=document.body.appendChild(document.createElement('div'));
           cover.id='cover';
           Object.assign(cover.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})`,
            );

          const run = Audit.checkGroup(
            Audit.tabs({
              root: "#bar",
              activation: "manual",
              states: "rest",
              report: false,
              paint: "bounds",
              labels: "text",
              panelText: ["Saved", ""],
            }),
          ).pipe(Effect.provide(hosted(page)));

          for (const [target, reason] of [
            ["#first", "PanelRelationship"],
            ["#b", "LabelVisibility"],
          ] as const) {
            yield* draw(target, "transparent");
            yield* run;
            yield* draw(target, "black");
            expect((yield* rejected(run, target)).message).toContain(reason);
          }
        }),
    );

    it.effect("requires visible ink throughout a partially covered button label", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({
          ...group,
          paint: "pixels",
          labels: "text",
          labelContrast: 4.5,
        }).pipe(Effect.provide(hosted(page)));

        const draw = (width: number) =>
          fixture(
            page,
            "#b::after{content:'';position:absolute;inset:0 0 0 auto;background:white;pointer-events:none;width:" +
              width +
              "%}",
            "",
            "b.textContent='Settings'",
          );

        yield* draw(0);
        expect(yield* check).toEqual([]);
        yield* draw(50);
        expect((yield* check).map((issue) => issue._tag)).toContain("LabelContrast");
      }),
    );

    it.effect("reads formatted labels across line breaks and boxless wrappers", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({
          ...group,
          paint: "pixels",
          labels: [{ kind: "text", text: "Save now" }, "text"],
          labelContrast: 4.5,
        }).pipe(Effect.provide(hosted(page)));

        for (const label of [
          "Save<br>now",
          "S<span style=display:contents>ave</span> now",
          "Sa&shy;ve n&#8203;ow",
          "&#8294;Save now&#8297;",
        ]) {
          yield* fixture(page, "button{height:60px}", "", "a.innerHTML=" + JSON.stringify(label));
          expect.soft(yield* check, label).toEqual([]);
        }

        yield* fixture(page, "", "", "a.innerHTML='&shy;&#8203;'");
        expect((yield* check).map((issue) => issue._tag)).toContain("LabelVisibility");
      }),
    );

    it.effect(
      "checks responsive labels and clipped backgrounds without counting hidden alternatives",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();

          const check = (paint: "pixels" | "bounds") =>
            Audit.geometry({ ...group, paint, labels: ["text", "text"] }).pipe(
              Effect.provide(hosted(page)),
            );

          const draw = (body: string, css: string) =>
            fixture(page, "#b{width:180px;" + css + "}", "", "b.innerHTML=" + JSON.stringify(body));

          for (const [text, style] of [
            ["Save<span hidden> later</span>", ""],
            ["Save<span style=display:none> later</span>", ""],
            ["S<span style=display:contents>ave</span>", "clip-path:inset(0)"],
            [
              '<span style="position:absolute;inset:0;background:white;z-index:-1"></span>Save',
              "isolation:isolate",
            ],
            [
              "Save",
              "background:linear-gradient(black,#123);background-clip:text;color:transparent",
            ],
            [
              "<span>Save</span>",
              "background:linear-gradient(black,#123);background-clip:text;color:transparent",
            ],
          ] as const) {
            yield* draw(text, style);

            for (const paint of ["bounds", "pixels"] as const)
              expect.soft(yield* check(paint), text + " " + paint).toEqual([]);
          }

          yield* draw(
            "<span>Save</span>",
            "background:transparent;background-clip:text;color:transparent",
          );
          expect((yield* check("bounds")).map((issue) => issue._tag)).toContain("LabelVisibility");
        }),
    );

    it.effect("separates antialiasing and text decorations from low contrast", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({ ...group, paint: "pixels", labelContrast: 4.5 }).pipe(
          Effect.provide(hosted(page)),
        );

        for (const [text, style] of [
          ["Save.", "opacity:.6;font:14px Arial"],
          ["Don't. i|l", "opacity:.6;font:14px Arial"],
          [
            "Typography",
            "text-decoration:underline black;text-decoration-skip-ink:none;font:20px Arial",
          ],
          [
            "<span>Save</span>",
            "background:linear-gradient(black,#123);background-clip:text;color:transparent",
          ],
        ] as const) {
          yield* fixture(
            page,
            "#b{width:180px;" + style + "}",
            "",
            "b.innerHTML=" + JSON.stringify(text),
          );
          expect.soft(yield* check, text).toEqual([]);
        }
      }),
    );

    it.effect("detects covered disabled labels and boxless text", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        for (const paint of ["bounds", "pixels"] as const) {
          const check = Audit.geometry({ ...group, paint, labels: "text" }).pipe(
            Effect.provide(hosted(page)),
          );

          for (const fill of ["transparent", "black"]) {
            yield* fixture(
              page,
              "#cover{position:absolute;inset:0;pointer-events:none;background:" +
                fill +
                ";z-index:5}",
              "",
              "b.disabled=true;b.innerHTML='<span style=display:contents>Save</span><span id=cover></span>'",
            );
            expect
              .soft(
                (yield* check).map((issue) => issue._tag),
                paint + fill,
              )
              .toEqual(fill === "black" ? ["LabelVisibility"] : []);
          }
        }
      }),
    );

    if (engine !== "webkit")
      it.effect("marks narrow forced-color text as an estimate for labels and panels", () =>
        Effect.gen(function* () {
          const page = yield* opened("forced-colors-light");
          yield* fixture(
            page,
            "button,section{font:12px Times;padding-left:12.3px}#a{border:2px solid ButtonBorder}",
            "",
            `a.textContent="Don't";a.setAttribute("aria-controls","first");document.querySelector("section").outerHTML="<section id=first role=tabpanel aria-labelledby=a>Don't</section>"`,
          );

          const report = yield* Audit.auditGroup({
            ...group,
            paint: "pixels",
            panels: true,
            distinct: "aria-selected",
            labelContrast: 4.5,
            panelContrast: 4.5,
            panelText: ["Don't", ""],
          }).pipe(Effect.provide(hosted(page)));

          for (const [target, check] of [
            ["#a", "labelContrast"],
            ["#first", "panelContrast"],
          ]) {
            expect(
              report.measurements.filter((row) => row.target === target && row.check === check),
            ).toEqual([
              expect.objectContaining({
                status: "unmeasurable",
                reason: "System palette. Only peak contrast is available",
              }),
            ]);
          }
        }),
      );

    it.effect("rejects a vanished label even when no glyphs remain to sample", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({ ...group, paint: "pixels", labelContrast: 4.5 }).pipe(
          Effect.provide(hosted(page)),
        );

        yield* fixture(page, "", "", "b.innerHTML='<span>Two</span>'");
        expect(yield* check).toEqual([]);

        for (const style of ["opacity:0", "visibility:hidden", "display:none"]) {
          yield* fixture(page, "#b span{" + style + "}", "", "b.innerHTML='<span>Two</span>'");
          expect
            .soft(
              (yield* check).map((issue) => issue._tag),
              style,
            )
            .toContain("LabelVisibility");
        }
      }),
    );

    it.effect("requires the declared text, icon or screen-reader label for each member", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const run = Audit.auditGroup({
          ...group,
          paint: "pixels",
          labelContrast: 4.5,
          labels: ["text", { kind: "icon", text: "Save" }, { kind: "screen-reader", text: "Undo" }],
        }).pipe(Effect.provide(hosted(page)));

        const draw = (change: string) =>
          fixture(
            page,
            ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}",
            '<button id="c"><span class="sr">Undo</span></button>',
            `b.setAttribute("aria-label","Save");b.innerHTML='<svg width="12" height="12" aria-hidden="true"><rect width="12" height="12"/></svg>';${change}`,
          );

        yield* draw("");
        const report = yield* run;
        expect(report.measurements).toContainEqual(
          expect.objectContaining({ target: "#a", check: "labelContrast", status: "checked" }),
        );
        expect(report.measurements).toContainEqual(
          expect.objectContaining({
            target: "#b",
            check: "labelContrast",
            status: "skipped",
            reason: "No visible text required",
          }),
        );

        for (const change of [
          "a.textContent=''",
          "a.style.opacity='0'",
          "b.removeAttribute('aria-label')",
          "b.setAttribute('aria-label','Open')",
          "b.firstChild.remove()",
          "b.firstChild.innerHTML=''",
          "b.firstChild.style.fill='transparent'",
          "b.firstChild.style.opacity='0'",
          "c.firstChild.hidden=true",
          "c.firstChild.setAttribute('aria-hidden','true')",
          "c.firstChild.className=''",
        ]) {
          yield* draw(change);
          expect((yield* rejected(run, change)).message, change).toContain("LabelVisibility");
        }

        yield* draw("");

        const bad = Audit.checkGroup({ ...group, labels: ["text"] }).pipe(
          Effect.provide(hosted(page)),
        );

        expect((yield* Effect.flip(bad)).message).toContain("one entry per member");
      }),
    );

    it.effect("reports unavailable samples separately from disabled and measured text", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page, "", "<button id=c disabled>Off</button>", "b.textContent=''");

        const report = yield* Audit.auditGroup({
          ...group,
          paint: "pixels",
          labelContrast: 4.5,
        }).pipe(Effect.provide(hosted(page)));

        expect(report.measurements.filter((entry) => entry.check === "labelContrast")).toEqual([
          expect.objectContaining({ target: "#a", state: "rest", status: "checked" }),
          expect.objectContaining({
            target: "#b",
            state: "rest",
            status: "unmeasurable",
            reason: "No text to sample",
          }),
          expect.objectContaining({
            target: "#c",
            state: "rest",
            status: "skipped",
            reason: "Disabled member",
          }),
        ]);
      }),
    );

    it.effect("checks the matched panel fragment across lines, wrappers and ellipses", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const run = Audit.checkGroup(
          Audit.tabs({
            root: "#bar",
            activation: "manual",
            states: "rest",
            paint: "bounds",
            report: false,
            panelText: ["Save now", ""],
          }),
        ).pipe(Effect.provide(hosted(page)));

        const draw = (text: string, css: string) =>
          fixture(
            page,
            "section{font:16px/24px monospace;" + css + "}",
            "",
            `a.setAttribute('aria-controls','first');document.querySelector("section").outerHTML='<section id="first" role="tabpanel" aria-labelledby="a">${text}</section>'`,
          );

        yield* draw("Save <strong>now</strong> later", "width:9ch;height:24px;overflow:hidden");
        yield* run;
        yield* draw("Save  now", "width:5ch");
        yield* run;
        yield* draw("<div>Save</div><div>now</div>", "");
        yield* run;
        yield* draw(
          '<div>Save now</div><div style="width:300px"></div>',
          "width:8ch;overflow:hidden;text-overflow:ellipsis",
        );
        yield* run;
        yield* draw("Save now", "font:16px/1 sans-serif;height:16px;overflow:hidden");
        yield* run;
        yield* draw("Save now", "margin-top:200vh;clip-path:inset(0)");
        yield* run;

        for (const [text, css] of [
          ["Visible Save now", "width:8ch;height:24px;overflow:hidden"],
          ["Save now", "width:5ch;height:24px;overflow:hidden"],
          ["Save now", "width:5ch;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"],
          ["Save now", "clip-path:inset(0 60% 0 0);width:9ch"],
          [
            "Save now please",
            "width:8.5ch;padding-right:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis",
          ],
          ["Save now", "color:transparent"],
          ["Save now", "color:oklch(0 0 0 / 0)"],
          ["Save now", "text-indent:-9999px"],
          [
            "Save now please",
            "width:8.5ch;overflow:hidden;white-space:nowrap;text-overflow:ellipsis",
          ],
          [
            "Save now please",
            "width:8.5ch;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1",
          ],
          ["Before<br>Save now", "height:24px;overflow:auto"],
          ["Save now", "width:5ch;white-space:nowrap;overflow:scroll"],
        ] as const) {
          yield* draw(text, css);
          expect((yield* rejected(run, css)).message, css).toContain('panel contains "Save now"');
        }
      }),
    );

    it.effect("measures panel ink and reports when the expected text is outside the viewport", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const run = Audit.auditGroup(
          Audit.tabs({
            root: "#bar",
            activation: "manual",
            states: "rest",
            report: false,
            paint: "pixels",
            panelText: ["Saved", ""],
            panelContrast: 4.5,
          }),
        ).pipe(Effect.provide(hosted(page)));

        const draw = (css: string) =>
          fixture(
            page,
            "section{background:white;color:black;position:relative;" + css + "}",
            "",
            "a.setAttribute('aria-controls','first');document.querySelector('section').outerHTML='<section id=first role=tabpanel aria-labelledby=a>Saved successfully</section>'",
          );

        yield* draw("");
        expect((yield* run).measurements).toContainEqual(
          expect.objectContaining({ check: "panelContrast", status: "checked" }),
        );

        for (const css of [
          "color:#ccc",
          "}section::after{content:'';position:absolute;inset:0;background:white;pointer-events:none",
        ]) {
          yield* draw(css);
          expect((yield* rejected(run, css)).message).toContain("PanelContrast");
        }

        yield* draw(
          "width:10ch;font:20px/24px monospace}section::after{content:'';position:absolute;inset:0 0 0 3ch;background:white;pointer-events:none",
        );
        expect((yield* rejected(run, "partial occlusion")).message).toContain("PanelContrast");

        for (const position of ["margin-top:200vh", "position:absolute;left:calc(100vw - 3ch)"]) {
          yield* draw(position);

          const readings = (yield* run).measurements.filter(
            (entry) => entry.check === "panelContrast",
          );

          expect(readings).toEqual([
            expect.objectContaining({ target: "#first", status: "unmeasurable" }),
          ]);
        }
      }),
    );

    it.effect("checks every reverse arrow edge in RTL rows and vertical groups", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        for (const orientation of ["horizontal", "vertical"] as const) {
          const vertical = orientation === "vertical";
          const backward = vertical ? "ArrowUp" : "ArrowRight";

          const run = Audit.auditGroup(
            Audit.tabs({
              root: "#bar",
              activation: "automatic",
              orientation,
              paint: "bounds",
              report: false,
            }),
          ).pipe(Effect.provide(hosted(page)));

          const render = (broken: boolean) =>
            fixture(
              page,
              vertical ? "#bar{flex-direction:column}" : "#bar{direction:rtl}",
              '<button role="tab" id="c" tabindex="-1" aria-selected="false">Three</button>',
              `const items=[a,b,c],panel=document.querySelector('section');
            panel.id='panel';panel.setAttribute('role','tabpanel');
            function pick(el){
              for(const item of items){item.tabIndex=item===el?0:-1;item.setAttribute('aria-selected',String(item===el));item.setAttribute('aria-controls','panel')}
              panel.setAttribute('aria-labelledby',el.id)
            }
            pick(a);bar.onclick=e=>pick(e.target);
            bar.onkeydown=e=>{
              if(!e.key.startsWith('Arrow'))return;
              e.preventDefault();
              const reverse=e.key==='${backward}';
              if(${broken}&&reverse&&e.target===b)return;
              const next=items[(items.indexOf(e.target)+(reverse?2:1))%3];
              pick(next);next.focus();
            }`,
            );

          yield* render(false);
          const report = yield* run;
          expect
            .soft(report.observations.filter((o) => o.input === backward).map((o) => o.target))
            .toEqual(["#c", "#b", "#a"]);
          yield* render(true);
          expect((yield* rejected(run, backward)).message).toContain(backward + " focus index");
        }
      }),
    );

    it.effect("distinguishes hidden helper text from transparent labels on gradients", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({ ...group, paint: "pixels", labelContrast: 4.5 }).pipe(
          Effect.provide(hosted(page)),
        );

        yield* fixture(
          page,
          ".sr{position:absolute;left:2px;top:2px;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
          "",
          `const helper = document.createElement("span");
           helper.className = "sr";
           helper.textContent = "Helper";
           const icon = document.createElement("span");
           icon.setAttribute("aria-hidden", "true");
           icon.style.opacity = "0";
           icon.textContent = "X";
           b.prepend(helper, icon)`,
        );
        expect.soft(yield* check).toEqual([]);
        yield* fixture(
          page,
          "#b{background:linear-gradient(90deg,white,black);color:rgba(255,0,0,0);font-size:26px}",
        );
        expect(
          (yield* check).filter(Predicate.isTagged("LabelContrast")).map((issue) => issue.actual),
        ).toContain(1);
      }),
    );

    it.effect("rejects faint ink and local contrast loss on a gradient", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.geometry({ ...group, paint: "pixels", labelContrast: 4.5 }).pipe(
          Effect.provide(hosted(page)),
        );

        const draw = (ink: string, start: string) =>
          fixture(
            page,
            `#b{width:240px;background:linear-gradient(90deg,${start},white);color:${ink};font:24px/1 sans-serif}`,
            "",
            "b.innerHTML='<span>Account settings</span>'",
          );

        yield* draw("black", "#ccc");
        expect(yield* check).toEqual([]);

        // A whole word can fail even when the probe misses the hidden half
        // of a single glyph. Only the right stroke is visible on this split.
        yield* fixture(
          page,
          "#b{font:bold 30px/1 monospace;color:black;background:linear-gradient(90deg,black 50%,white 50%)}",
          "",
          "b.textContent='H'",
        );
        expect(
          (yield* check).filter(Predicate.isTagged("LabelContrast")).map((issue) => issue.actual),
          "half of H is black on black",
        ).toEqual([1]);

        for (const [ink, start] of [
          ["rgba(0,0,0,.01)", "black"],
          ["black", "black"],
          ["black", "black 50%, white 50%"],
        ] as const) {
          yield* draw(ink, start);
          const failures = (yield* check).filter(Predicate.isTagged("LabelContrast"));
          expect
            .soft(
              failures.map((issue) => issue.at),
              ink + " over " + start,
            )
            .toEqual(['span "Account settings"']);
        }
      }),
    );

    it.effect("reports a real one-pixel overlap alongside a clipped sibling", () =>
      Effect.gen(function* () {
        const page = yield* opened("narrow");
        yield* fixture(
          page,
          "#bar{width:300px}button{flex:none}#a{z-index:2}#a::after{content:'';position:absolute;right:-3px;top:10px;width:1px;height:1px;background:black}",
          "<button style='width:200px'>Third</button>",
        );

        const issues = yield* Audit.geometry({ ...group, containment: true, paint: "pixels" }).pipe(
          Effect.provide(hosted(page)),
        );

        expect(issues.map((issue) => issue._tag)).toEqual(
          expect.arrayContaining(["Containment", "PaintOverlap"]),
        );
      }),
    );

    it.effect("reports a member too wide to ever fit the scrollport", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page, "#bar{width:100px;overflow-x:auto}button{flex:none}#a{width:130px}");

        const issues = yield* Audit.geometry({
          ...group,
          scrollAxis: "x",
          paint: "pixels",
          containment: true,
        }).pipe(Effect.provide(hosted(page)));

        expect(issues.some(Predicate.isTagged("Containment"))).toBe(true);
      }),
    );

    it.effect("checks focus within a clipped tab even after pointer focus", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "#bar{width:84px;overflow-x:auto}button{flex:none}",
          "",
          "b.focus({preventScroll:true,focusVisible:false});bar.scrollLeft=0",
        );

        const issues = yield* Audit.geometry({
          ...group,
          scrollAxis: "x",
          focusObscured: true,
        }).pipe(Effect.provide(hosted(page)));

        expect(issues.some(Predicate.isTagged("FocusObscured"))).toBe(true);
      }),
    );

    it.effect("separates coordinate rounding from a real fractional spacing error", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkGroup({ ...group, gap: 2 }).pipe(Effect.provide(hosted(page)));

        const css =
          "#bar{transform:translateX(10.37px);margin-left:40.333px} button{width:73.333px}";

        yield* fixture(page, css);
        yield* check;
        yield* fixture(page, css + "#b{margin-left:0.05px}");
        expect((yield* Effect.flip(check)).message).toContain("Spacing");
      }),
    );

    it.effect("keeps rounded inset rings and reports paint across a gap", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup({ ...group, paint: "pixels", clearGap: true }).pipe(
          Effect.provide(hosted(page)),
        );

        const css =
          "body{margin:0;font:14px/1 Arial} main{padding:40px} #bar{padding:4px;background:#dde;border-radius:9px} #bar button{font:inherit;width:64px;height:32px;border-radius:5px;color:#123;background:white} button:focus-visible{outline:2px solid #06c;outline-offset:-2px}";

        const render = (extra: string) =>
          fixture(
            page,
            css + extra,
            "<button id=c>Item2</button><button>Item3</button><button>Item4</button>",
          ).pipe(Effect.andThen(Effect.promise(() => page.locator("#c").focus())));

        yield* render("");
        yield* check;
        yield* render("#c:focus-visible{outline-offset:2px}");
        expect((yield* Effect.flip(check)).message).toContain("PaintOverlap");
      }),
    );

    it.effect(
      "catches one or two painted pixels crossing into a sibling under a restrictive CSP",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();

          const check = Audit.checkGroup({ ...group, paint: "pixels", report: true }).pipe(
            Effect.provide(hosted(page)),
          );

          const draw = (x: number, height = 1) =>
            fixture(
              page,
              `#a{z-index:1}#a::after{content:'';position:absolute;top:10px;width:1px;height:${height}px;left:` +
                x +
                "px;background:red;pointer-events:none}",
              "",
              `const meta = document.createElement('meta');meta.httpEquiv = 'Content-Security-Policy';meta.content = "img-src 'none'";document.head.append(meta)`,
            );

          yield* draw(79);
          yield* check;

          for (const pixels of [1, 2]) {
            yield* draw(82, pixels);
            const failure = yield* rejected(check, "paint intrusion");
            expect(failure.message).toContain("PaintOverlap");
            expect(failure.message).toContain("measured " + pixels);
            expect(failure).toHaveProperty("screenshot", expect.stringMatching(/^data:image\/png/));
          }
        }),
    );

    it.effect("reports a driver that cannot release the pointer", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page);

        const driver = {
          locator: page.locator.bind(page),
          mouse: {
            move: page.mouse.move.bind(page.mouse),
            down: page.mouse.down.bind(page.mouse),
            up: async () => {
              await page.mouse.up();
              throw new Error("release failed");
            },
          },
        };

        const error = yield* Effect.flip(
          Audit.checkInteractions(driver, group).pipe(Effect.provide(hosted(page))),
        );

        expect(error.message).toContain("release failed");
      }),
    );

    it.effect("restores pointer state and both widths when interrupted during a press", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "button:active{transition:color 0.3s;color:red}",
          "",
          "bar.onclick=()=>bar.dataset.clicked='yes'",
        );
        const original = page.viewportSize();

        const audit = Audit.checkWidths(
          [480],
          Audit.checkContainerWidths("#box", [284], Audit.checkGroup({ ...group, states: "all" })),
        ).pipe(Effect.provide(hosted(page)));

        const fiber = yield* Effect.forkChild(audit);
        yield* Effect.promise(() =>
          page.waitForFunction(() => document.querySelector("button:active") !== null, undefined, {
            timeout: 5000,
          }),
        );
        yield* Fiber.interrupt(fiber);
        expect(page.viewportSize()).toEqual(original);
        expect(
          yield* Effect.promise(() =>
            page.evaluate(() => [
              document.querySelector("#box")?.getBoundingClientRect().width,
              document.querySelector("#bar")?.getAttribute("data-clicked"),
              document.querySelectorAll("button:active,button:hover,button:focus").length,
            ]),
          ),
        ).toEqual([340, null, 0]);
      }),
    );

    it.effect("refuses to credit a touch run that would only measure rest or drive a mouse", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page);

        for (const options of [
          { states: "all" },
          { states: "all", sequence: [{ hover: "#a" }], clickOutcome: "select" },
        ] as const) {
          const failure = yield* Effect.flip(
            Audit.auditGroup({ ...group, ...options, pointer: "touch" }).pipe(
              Effect.provide(hosted(page)),
            ),
          );

          expect(failure.message).toContain("touch");
        }
      }),
    );

    it.effect("checks actual scenario settings before crediting a fixture", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page);

        const scenario = {
          width: page.viewportSize()?.width ?? 0,
          scheme: "light",
          direction: "ltr",
          textScale: 1,
          pointer: "fine",
          content: "default",
        } as const;

        const fixtureOptions = {
          root: "#bar",
          items: "button",
          baseFontSize: 16,
          labels: ["One", "Two"],
        } as const;

        const verify = (changes: Partial<Audit.Scenario>) =>
          Audit.verifyScenario({ ...scenario, ...changes }, fixtureOptions).pipe(
            Effect.provide(hosted(page)),
          );

        yield* verify({});
        yield* Effect.promise(() =>
          page.locator("#b").evaluate((node) => {
            const svg = "http://www.w3.org/2000/svg";
            const icon = document.createElementNS(svg, "svg");
            const title = document.createElementNS(svg, "title");
            title.textContent = "Icon";
            icon.append(title);
            node.replaceChildren(icon, " Two ");
          }),
        );
        yield* verify({});

        for (const [changes, missing] of [
          [{ width: 333 }, "width"],
          [{ direction: "rtl" }, "direction"],
          [{ scheme: "dark" }, "scheme"],
          [{ pointer: "coarse" }, "pointer"],
          [{ textScale: 2 }, "font size"],
        ] as const) {
          expect((yield* Effect.flip(verify(changes))).message).toContain(missing);
        }

        yield* Effect.promise(() =>
          page.locator("#b").evaluate((node) => {
            node.textContent = "One";
          }),
        );
        expect((yield* Effect.flip(verify({}))).message).toContain("content");
      }),
    );

    it.effect("measures clipped focus rings against the visible perimeter", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const run = Audit.run({ rules: ["Focus"] }).pipe(Effect.provide(hosted(page)));

        const css =
          "button:focus-visible{outline:2px solid #0055cc;outline-offset:2px} #bar{gap:12px}";

        yield* fixture(page, css);
        expect(yield* run).toEqual([]);

        yield* fixture(
          page,
          css +
            "button{border:1px solid #555;clip-path:inset(0)}#a{background:white;color:black}button:focus-visible{outline-offset:-2px}",
        );
        expect(yield* run).toEqual([]);
        yield* fixture(
          page,
          css,
          "",
          `bar.removeAttribute("role");b.setAttribute("aria-disabled","true");b.style.cssText="outline:none;pointer-events:none"`,
        );
        expect(yield* run).toEqual([]);
        yield* Effect.promise(() =>
          page.locator("#bar").evaluate((node) => node.setAttribute("role", "tablist")),
        );
        expect((yield* run).map((issue) => issue._tag)).toContain("Focus");

        yield* fixture(
          page,
          css +
            "#bar{clip-path:inset(0)}button{border:1px solid #555}#a{background:white;color:black}button:focus-visible{outline-offset:-2px}",
        );
        expect(yield* run).toEqual([]);

        yield* fixture(
          page,
          css + "#b{pointer-events:none}",
          "",
          "b.setAttribute('aria-disabled','true')",
        );
        expect(yield* run).toEqual([]);
        yield* fixture(
          page,
          css + "#b{pointer-events:none}",
          "",
          "b.setAttribute('aria-disabled','true');document.body.appendChild(document.createElement('header')).style.cssText='position:fixed;inset:0;z-index:10;background:white'",
        );
        expect(
          (yield* run).some(
            (issue) =>
              Predicate.isTagged(issue, "Focus") &&
              issue.at.includes("#b") &&
              Predicate.isTagged(issue.reason, "Covered"),
          ),
        ).toBe(true);

        for (const clip of [
          "button{clip-path:inset(0)}",
          "#bar{overflow:hidden}",
          "#bar{overflow:hidden;border:5px solid white;padding:1px}",
        ]) {
          yield* fixture(page, css + clip);
          expect((yield* run).map((issue) => issue._tag)).toContain("Focus");
        }
      }),
    );

    it.effect("accepts touching edges and rejects a one-pixel obstruction", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkGroup(group).pipe(Effect.provide(hosted(page)));
        yield* fixture(page, "section{position:relative}");
        yield* check;
        yield* fixture(page, "section{position:relative;top:-1px}");
        expect((yield* Effect.flip(check)).message).toContain("HitOwnership");
      }),
    );

    it.effect("checks the whole selection after a click", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page, "", "", "b.onclick=()=>b.setAttribute('aria-selected','true')");

        const failure = yield* Effect.flip(
          Audit.checkGroup({
            ...group,
            selection: "single",
            distinct: "aria-selected",
            clickOutcome: "select",
            sequence: [{ click: "#b" }],
          }).pipe(Effect.provide(hosted(page))),
        );

        expect(failure.message).toContain("SelectionIntegrity");
      }),
    );

    it.effect("rejects a silent required toggle and a multiple toggle that clears a peer", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const render = (handler: string) =>
          fixture(
            page,
            "",
            "",
            `a.setAttribute('aria-pressed','true');b.setAttribute('aria-pressed','false');b.onclick=()=>{${handler}}`,
          );

        const check = (selection: "single" | "multiple") =>
          Audit.checkGroup(
            Audit.toggleGroup({
              root: "#bar",
              selection,
              states: "rest",
              report: false,
              paint: "bounds",
              sequence: [{ click: "#b" }],
            }),
          ).pipe(Effect.provide(hosted(page)));

        yield* render("");
        expect((yield* Effect.flip(check("single"))).message).toContain("InteractionOutcome");
        yield* render(
          "a.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true')",
        );
        expect((yield* Effect.flip(check("multiple"))).message).toContain("SelectionIntegrity");
        yield* render("b.setAttribute('aria-pressed','true')");
        yield* check("multiple");
      }),
    );

    it.effect("detects focus hidden behind an overlay that passes pointer events through", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "section{position:fixed;inset:8px auto auto 8px;width:80px;height:40px;pointer-events:none;background:black}",
        );
        yield* Effect.promise(() => page.locator("#a").focus());

        const findings = yield* Audit.geometry({
          ...group,
          paint: "pixels",
          focusObscured: true,
        }).pipe(Effect.provide(hosted(page)));

        expect(findings.map((issue) => issue._tag)).toContain("FocusObscured");
      }),
    );

    it.effect("requires a selection marker to change visible pixels", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup({
          ...group,
          distinct: "aria-selected",
          indicator: "i",
          paint: "pixels",
        }).pipe(Effect.provide(hosted(page)));

        const css =
          "#a{background:white;color:black} i{position:absolute;inset:36px auto 0 0;width:80px;pointer-events:none}";

        yield* fixture(page, "#a{color:yellow}");
        expect((yield* Effect.flip(check)).message).toContain("IndicatorVisibility");
        yield* fixture(page, css + "i{width:1px;height:1px;background:blue}", "<i></i>");
        expect((yield* Effect.flip(check)).message).toContain("IndicatorVisibility");
        yield* fixture(page, css, "<i></i>");
        expect((yield* Effect.flip(check)).message).toContain("IndicatorVisibility");
        yield* fixture(page, css + "i{background:blue;left:30px}", "<i></i>");
        expect((yield* Effect.flip(check)).message).toContain("IndicatorVisibility");
        yield* fixture(
          page,
          css + "i{left:30px;width:18px;height:2px;background:black}",
          "<i></i>",
        );
        yield* check;
        yield* fixture(
          page,
          css + "#bar{padding-bottom:4px}i{top:auto;bottom:0;height:2px;background:black}",
          "<i></i>",
        );
        yield* check;
        yield* fixture(page, css + "i{background:blue}", "<i></i>");
        yield* check;
        yield* fixture(page, css + "#a{width:79.625px}i{background:blue}", "<i></i>");
        yield* check;
      }),
    );

    it.effect("distinguishes weak rendered fills and verifies hover against rest", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup({
          ...group,
          distinct: "aria-selected",
          selectionContrast: 1.5,
          paint: "pixels",
        }).pipe(Effect.provide(hosted(page)));

        yield* fixture(page, "#a{background:#fafafa}");
        expect((yield* Effect.flip(check)).message).toContain("StateContrast");
        yield* fixture(page, "#b:hover{background:#fafafa}");
        yield* check;

        const hover = Audit.checkGroup({
          ...group,
          paint: "pixels",
          hoverContrast: 1.5,
          sequence: [{ hover: "#b" }],
        }).pipe(Effect.provide(hosted(page)));

        expect((yield* Effect.flip(hover)).message).toContain("StateContrast");
        yield* Effect.promise(() => page.locator("#b").hover());
        expect((yield* Effect.flip(hover)).message).toContain("StateContrast");

        yield* fixture(page, "#b:hover{background:#0055cc}");
        yield* Effect.promise(() => page.locator("#b").hover());
        yield* hover;
      }),
    );

    it.effect("checks mounted panels, their accessible names and the task result", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup(
          Audit.tabs({
            root: "#bar",
            activation: "manual",
            states: "rest",
            paint: "bounds",
            count: 2,
            panelText: ["Start", "Next"],
          }),
        ).pipe(Effect.provide(hosted(page)));

        const render = (extra: string) =>
          fixture(
            page,
            "",
            "",
            `a.setAttribute('aria-controls','first');document.querySelector('section').outerHTML='<div id="first" role="tabpanel" aria-labelledby="a">Start</div><div hidden id="second" role="tabpanel" aria-labelledby="b">Next</div>';${extra}`,
          );

        yield* render("");
        yield* check;

        const relationship = Audit.checkGroup({
          ...group,
          panels: true,
          distinct: "aria-selected",
        }).pipe(Effect.provide(hosted(page)));

        yield* relationship;
        yield* render("a.setAttribute('aria-selected','false')");
        expect((yield* Effect.flip(relationship)).message).toContain("PanelRelationship");

        for (const mutation of [
          "first.hidden=true",
          "first.style.cssText='height:0;overflow:hidden'",
          "first.remove()",
          "first.textContent='Next'",
          "first.setAttribute('aria-labelledby','b')",
          "second.hidden=false",
          "first.removeAttribute('role')",
        ]) {
          yield* render(mutation);
          expect((yield* Effect.flip(check)).message).toContain("PanelRelationship");
        }
      }),
    );

    it.effect(
      "checks deselection on each optional toggle and reads radio state from aria-checked",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();

          const toggles = Audit.checkGroup({
            ...group,
            states: "all",
            clickOutcome: "toggle",
            distinct: "aria-pressed",
            selection: "optional",
          }).pipe(Effect.provide(hosted(page)));

          const setup = `const select=(key,item)=>{for(const node of [a,b])node.setAttribute(key,String(item===node))};`;

          const select =
            setup + `select("aria-pressed",a);bar.onclick=e=>select("aria-pressed",e.target)`;

          yield* fixture(page, "", "", select);
          expect((yield* Effect.flip(toggles)).message).toContain("InteractionOutcome");
          yield* fixture(
            page,
            "",
            "",
            setup + `select("aria-checked",a);bar.onclick=e=>select("aria-checked",e.target)`,
          );
          yield* Audit.checkGroup({
            ...group,
            states: "all",
            clickOutcome: "select",
            distinct: "aria-checked",
            selection: "single",
          }).pipe(Effect.provide(hosted(page)));
        }),
    );

    it.effect("checks both directions across the tablist boundary with real key presses", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.auditGroup(
          Audit.tabs({
            root: "#bar",
            activation: "automatic",
            paint: "bounds",
            report: false,
          }),
        ).pipe(Effect.provide(hosted(page)));

        const render = (mutation: string) =>
          fixture(
            page,
            "",
            "",
            `
          const prior = document.createElement('input');
          document.body.prepend(prior);
          const panel = document.querySelector('section');
          panel.id='panel'; panel.tabIndex=0; panel.setAttribute('role','tabpanel');
          function pick(tab){
            for(const item of [a,b]){
              item.tabIndex = item===tab ? 0 : -1;
              item.setAttribute('aria-selected',String(item===tab));
              item.setAttribute('aria-controls','panel')
            }
            panel.setAttribute('aria-labelledby',tab.id)
          }
          pick(a);
          bar.onclick=e=>pick(e.target);
          bar.onkeydown=e=>{
            if(!e.key.startsWith('Arrow'))return;
            const next=e.target===a?b:a;
            pick(next);next.focus();
          };
          ${mutation}
        `,
          );

        yield* render("");
        const report = yield* check;

        for (const [mutation, reason] of [
          [
            "prior.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();panel.focus()}}",
            "Tab enters",
          ],
          [
            "prior.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();pick(b);b.focus()}}",
            "Tab selection",
          ],
          [
            "panel.onkeydown=e=>{if(e.shiftKey&&e.key==='Tab'){e.preventDefault();prior.focus()}}",
            "Shift+Tab enters",
          ],
          [
            "bar.addEventListener('keydown',e=>{if(e.key==='Tab'&&e.shiftKey)e.preventDefault()})",
            "Shift+Tab leaves",
          ],
          [
            "bar.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey)e.preventDefault()})",
            "Tab leaves",
          ],
        ] as const) {
          yield* render(mutation);
          const failure = yield* rejected(check, reason);
          expect(failure.message, reason).toContain("KeyboardNavigation");
          expect(failure.message, reason).toContain(reason);
          expect(yield* Effect.promise(() => page.locator("html > [tabindex]").count())).toBe(0);
        }

        expect(report.observations).toContainEqual(
          expect.objectContaining({ target: "#bar", input: "direction", status: "skipped" }),
        );
        expect(report.observations).toContainEqual({
          target: "#bar",
          input: "Shift+Tab",
          status: "checked",
        });
      }),
    );

    it.effect("rejects clipped panels and clipped expected content", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup(
          Audit.tabs({
            root: "#bar",
            activation: "manual",
            states: "rest",
            paint: "bounds",
            report: false,
            panelText: ["Start", "Next"],
          }),
        ).pipe(Effect.provide(hosted(page)));

        const render = (css: string) =>
          fixture(
            page,
            css,
            "",
            `
          a.setAttribute("aria-controls","first");
          document.querySelector("section").innerHTML='<div id="first" role="tabpanel" aria-labelledby="a">Welcome <span>Start</span></div>';
        `,
          );

        yield* render("section{overflow:hidden} #first{clip-path:inset(0);pointer-events:none}");
        yield* check;

        for (const css of [
          "#first{clip-path:inset(50%)}",
          "section{clip-path:circle(0)}",
          "section{overflow:hidden;height:0}",
          "#first span{display:inline-block;clip-path:inset(50%)}",
          "#first span{opacity:0}",
        ]) {
          yield* render(css);
          const failure = yield* rejected(check, css);
          expect(failure.message, css).toContain("PanelRelationship");
          expect(failure.message, css).toContain(
            css.includes("span") ? "panel contains" : "controlled panel visible",
          );
        }
      }),
    );

    it.effect("audits real clicks, both manual activation keys and the disabled tab", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.auditGroup(
          Audit.tabs({
            root: "#bar",
            activation: "manual",
            disabledFocus: "include",
            paint: "bounds",
            report: false,
          }),
        ).pipe(Effect.provide(hosted(page)));

        const render = (broken: string) =>
          fixture(
            page,
            "",
            "<button role=tab aria-selected=false tabindex=-1 aria-disabled=true id=c>Off</button>",
            `
          const tabs=[a,b,c];
          function focus(tab){for(const each of tabs)each.tabIndex=each===tab?0:-1; tab.focus()}
          function select(tab){for(const each of tabs)each.setAttribute('aria-selected',String(each===tab));focus(tab);
            const panel=document.querySelector('section'); panel.id='panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);tab.setAttribute('aria-controls',panel.id);panel.textContent=tab.textContent}
          select(a);a.blur();
          bar.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();focus(tabs[(tabs.indexOf(e.target)+(e.key==='ArrowRight'?1:2))%3])}
          if(e.target===a&&e.key===${JSON.stringify(broken)})e.preventDefault()};
          bar.onclick=e=>{if(e.target===c?${broken === "disabled"}:!(e.target===a&&e.detail>0&&${broken === "click"}))select(e.target)};`,
          );

        yield* render("");
        const report = yield* check;
        expect(
          report.observations.filter((event) => event.target === "#c" && event.input === "focus"),
        ).toEqual([{ target: "#c", input: "focus", status: "checked" }]);

        for (const mutation of ["Enter", " ", "disabled", "click"]) {
          yield* render(mutation);
          expect((yield* Effect.flip(check)).message).toMatch(
            /InteractionOutcome|KeyboardNavigation|SelectionIntegrity/,
          );
        }
      }),
    );

    it.effect("drives arrows and verifies automatic selection and focus", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup(
          Audit.tabs({
            root: "#bar",
            activation: "automatic",
            selection: "single",
            orientation: "horizontal",
            report: false,
            paint: "bounds",
          }),
        ).pipe(Effect.provide(hosted(page)));

        const setup = `const panel=document.querySelector("section");panel.id="panel";panel.setAttribute("role","tabpanel");
        function show(next){panel.setAttribute("aria-labelledby",next.id);next.setAttribute("aria-controls","panel")}
        show(a);bar.onclick=e=>{for(const t of [a,b]){t.setAttribute("aria-selected",String(t===e.target));t.tabIndex=t===e.target?0:-1}show(e.target)};`;

        yield* fixture(page, "", "", setup);
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");

        const move =
          setup +
          `bar.onkeydown=e=>{
        if(!e.key.startsWith("Arrow"))return;
        const next=e.target===a?b:a;
        e.target.tabIndex=-1;
        next.tabIndex=0;
        next.focus();
      `;

        const select =
          "e.target.setAttribute('aria-selected','false');next.setAttribute('aria-selected','true');show(next)}";

        yield* fixture(
          page,
          "",
          "",
          move.replace("e.target.tabIndex=-1;", "").replace("next.tabIndex=0;", "") + select,
        );
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");

        yield* fixture(page, "", "", move + "}");
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");
        yield* fixture(page, "", "", move + select + ";a.tabIndex=1;b.tabIndex=0;");
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");
        yield* fixture(page, "", "", move + select);
        yield* check;
      }),
    );

    it.effect("detects focus occlusion and colliding text independently of the button boxes", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const measure = Audit.geometry({
          ...group,
          focusObscured: true,
          textCollision: true,
          baseline: true,
        }).pipe(Effect.provide(hosted(page)));

        yield* fixture(page);
        expect(yield* measure).toEqual([]);
        yield* fixture(
          page,
          "#b{padding-top:12px} i{position:absolute;inset:10px auto auto 22px;width:20px;height:20px;background:black} section{position:fixed;inset:8px auto auto 92px;width:74px;height:40px;background:black}",
          "",
        );
        yield* Effect.promise(() =>
          page.evaluate(() => {
            document.querySelector("button")?.append(document.createElement("i"));
            document.querySelector<HTMLElement>("#b")?.focus();
          }),
        );
        expect(new Set((yield* measure).map((issue) => issue._tag))).toEqual(
          new Set(["FocusObscured", "TextCollision", "BaselineAlignment"]),
        );
      }),
    );

    it.effect(
      "records scroll and surrounding movement without treating deliberate scrolling as layout drift",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* fixture(
            page,
            "body{height:2000px}",
            "",
            "b.onclick=()=>document.querySelector('section').style.marginTop='60px'",
          );
          const move = Effect.promise(() => page.evaluate(() => scrollTo(0, 200)));

          const run = Effect.gen(function* () {
            yield* Audit.checkStability({ root: "body", items: "section" }, move);

            const drift = yield* Audit.stability(
              { root: "body", items: "section", scroll: true },
              Effect.promise(() => page.evaluate(() => scrollTo(0, 0))),
            );

            expect(drift.map((issue) => [issue._tag, issue.expected, issue.actual])).toContainEqual(
              ["ScrollStability", 200, 0],
            );

            const failure = yield* Effect.flip(
              Audit.checkGroup({ ...group, preserve: ["section"], sequence: [{ click: "#b" }] }),
            );

            expect(failure.message).toContain("SurroundingStability");
            expect(failure.message).toContain("60px");
          });

          yield* run.pipe(Effect.provide(hosted(page)));
        }),
    );

    it.effect("ignores ancestor boxes while sampling siblings in a whole subtree", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(page);

        const sample = Audit.stability({ root: "#box", transientOverlap: true }, Effect.void).pipe(
          Effect.provide(hosted(page)),
        );

        expect(yield* sample).toEqual([]);
        yield* fixture(page, "#a{box-shadow:6px 0 black}");
        expect((yield* sample).map((issue) => issue._tag)).toEqual(["TransientOverlap"]);
      }),
    );

    it.effect("reports a shadow crossing a sibling only between animation endpoints", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* fixture(
          page,
          "@keyframes pulse{0%,100%{box-shadow:none} 50%{box-shadow:12px 0 0 black}} #a:hover{animation:pulse 300ms linear;z-index:1}",
        );

        const failed = yield* Effect.flip(
          Audit.checkGroup({ ...group, transientOverlap: true, sequence: [{ hover: "#a" }] }).pipe(
            Effect.provide(hosted(page)),
          ),
        );

        expect(failed.message).toContain("TransientOverlap");
      }),
    );

    it.effect(
      "resizes a parent without changing the viewport and restores it after a failed check",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* fixture(page, "@container(width < 250px){#bar{gap:0}}");
          const before = page.viewportSize();

          const failed = yield* Effect.flip(
            Audit.checkContainerWidths(
              "#box",
              [300, 220],
              Audit.checkGroup({ ...group, gap: 2 }),
            ).pipe(Effect.provide(hosted(page))),
          );

          expect(failed.message).toContain("220px");
          expect(failed.message).toContain("Spacing");
          expect(page.viewportSize()).toEqual(before);
          expect(
            yield* Effect.promise(() =>
              page
                .locator("#box")
                .evaluate((node) => [
                  node.getAttribute("style"),
                  node.getBoundingClientRect().width,
                ]),
            ),
          ).toEqual([null, 340]);
        }),
    );
  });

  it.effect("checks group contracts beyond box intersections", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const render = (css: string) =>
        Effect.promise(() =>
          page.setContent(
            html(`<style>
        #bar{display:flex;width:fit-content;align-items:center;gap:2px;padding:4px;background:white}
        button{box-sizing:border-box;position:relative;flex:none;width:64px;height:34px;background:#ddd;border:0;border-radius:5px;outline:none}
        [aria-pressed=true]{background:#aaa}
        ${css}</style><div id="bar"><button id="a" aria-pressed="true">A</button><button id="b" aria-pressed="false">B</button><button aria-pressed="false">C</button><i></i></div>`),
          ),
        );

      const group = { root: "#bar", items: "button", axis: "row", report: false } as const;

      const run = Effect.gen(function* () {
        yield* render("body{width:96px}");
        const escaped = yield* Audit.geometry({ ...group, containment: true });
        expect(
          escaped.some(
            (issue) => Predicate.isTagged(issue, "Containment") && issue.at.includes("#bar"),
          ),
        ).toBe(true);
        yield* render("#bar{width:128px} #b{height:22px} #a{order:1}");

        const broken = yield* Audit.geometry({
          ...group,
          sizing: "uniform",
          containment: true,
          visualOrder: true,
        });

        expect(new Set(broken.map((issue) => issue._tag))).toEqual(
          new Set(["Containment", "GroupConsistency", "VisualOrder"]),
        );
        yield* render('#a::after{content:"";position:absolute;inset:0 -10px 0 0;z-index:2}');
        const stolen = yield* Audit.geometry({ ...group, hitOwnership: true });
        expect(stolen[0]?._tag).toBe("HitOwnership");
        yield* render(
          '#a::after{content:"";position:absolute;right:-2px;top:6px;bottom:6px;width:2px;background:black}',
        );
        const painted = yield* Audit.geometry({ ...group, paint: "pixels", clearGap: true });
        expect(painted[0]?._tag).toBe("PaintSeparation");
        yield* render("button:hover{background:#aaa}");

        const twin = yield* Effect.flip(
          Audit.checkGroup({ ...group, distinct: "aria-pressed", sequence: [{ hover: "#b" }] }),
        );

        expect(twin.message).toContain("StateDistinctness");

        const inert = yield* Effect.flip(
          Audit.checkGroup({
            ...group,
            sequence: [{ click: "#b", expect: { "aria-pressed": true } }],
          }),
        );

        expect(inert.message).toContain("InteractionOutcome");

        const preset = yield* Effect.flip(
          Audit.checkGroup({ ...group, clickOutcome: "toggle", sequence: [{ click: "#a" }] }),
        );

        expect(preset.message).toContain("InteractionOutcome");

        const outside = yield* Effect.flip(
          Audit.checkGroup({ ...group, sequence: [{ click: "i" }] }),
        );

        expect(outside.message).toContain("group item");
        yield* render("#bar{direction:rtl} #b{width:80px}");
        yield* Audit.checkGroup({
          ...group,
          sizing: "uniform",
          visualOrder: true,
          containment: true,
          hitOwnership: true,
          distinct: "aria-pressed",
          clearGap: true,
          paint: "pixels",
        });
      });

      yield* run.pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  describe.concurrent("popup of a trigger", () => {
    const options = { trigger: "#actions", popup: "#menu" } as const;

    const inMain = (trigger: string) => `<main>${trigger}</main>`;

    // A menu button in plain HTML on a page that scrolls. Its script places the menu, moves the
    // focus and closes the menu on an Escape that the button or the menu hears. A case replaces
    // one of those steps. The body keeps how often the menu opened and how many keys were pressed.
    const menuPage = (
      page: Page,
      { css = "", around = inMain, markup = "", script = "" }: Partial<Fixture>,
    ) =>
      Effect.promise(() =>
        page.setContent(
          html(`<style>body{margin:0} main{height:300vh} #menu{position:fixed;inset:0 auto auto 0;margin:0} ${css}</style>
          ${around('<button id="actions">Actions</button>')}${markup}
          <div id="menu" role="menu" popover="manual"><div id="item" role="menuitem" tabindex="-1">Rename</div></div>
          <script>{
            const { actions, menu, item } = window;
            const { dataset } = document.body;
            const below = () => actions.getBoundingClientRect().bottom;
            const at = (top) => { menu.style.top = top + "px"; };
            const count = (name = "opened") => { dataset[name] = Number(dataset[name] ?? 0) + 1; };
            let place = () => at(Math.min(Math.max(0, below()), innerHeight - menu.offsetHeight));
            let opened = () => {};
            let closed = () => actions.focus({ preventScroll: true });
            const show = () => {
              count();
              menu.showPopover();
              place();
              item.focus({ preventScroll: true });
              opened();
            };
            const hide = () => {
              menu.hidePopover();
              closed();
              count("closed");
            };
            let escape = hide;
            actions.onclick = () => (menu.matches(":popover-open") ? hide() : show());
            for (const node of [actions, menu])
              node.addEventListener("keydown", ({ key }) => {
                if (key === "Escape" && menu.matches(":popover-open")) escape();
              });
            ${script}
            document.addEventListener("keydown", () => count("keys"), true);
          }</script>`),
        ),
      );

    interface Fixture {
      readonly css: string;
      /** The page around the trigger. */
      readonly around: (trigger: string) => string;
      readonly markup: string;
      readonly script: string;
    }

    const follows = "place = () => at(below());";

    // Hides the menu some frames after it was placed, as a component does that observes its trigger.
    const hidesWithTrigger = `
      const hides = (frames) => requestAnimationFrame(() => {
        if (frames > 0) hides(frames - 1);
        else if (below() <= 0) menu.style.display = "none";
        else menu.style.display = "";
      });
      opened = () => { menu.style.display = ""; hides(4); };`;

    // A text field that keeps the focus and names its active option in a list.
    const combobox = {
      markup: `<div id="list" role="listbox" hidden><div id="option" role="option">Plum</div></div>`,
      around: () =>
        inMain(
          `<button id="actions" hidden>Actions</button><input id="field" role="combobox" aria-controls="list" aria-activedescendant="option" aria-label="Fruit">`,
        ),
      script: `
        const { field, list } = window;
        field.onkeydown = ({ key }) => {
          if (key === "ArrowDown") count();
          if (key === "ArrowDown" || key === "Escape") list.hidden = key === "Escape";
        };`,
    };

    const listed = { trigger: "#field", popup: "#list" };

    // The menu in a layer over the window, beside something that shows.
    const portal = {
      markup: `<div id="portal"><p>Beside</p></div>`,
      script: "window.portal.append(menu);",
    };

    // A menu item that is a native checkbox behind a mark drawn in its place.
    const checkbox = `
      item.outerHTML = '<label id="label"><input id="check" type="checkbox"><span>Wrap</span></label>';
      opened = () => window.check.focus({ preventScroll: true });`;

    const scrolledOut = ", with the trigger scrolled out";

    const hidden = (after: string, popup = "#menu") =>
      `PopupVisibility: no part of ${popup} shows in the window after ${after}`;

    const lost = (after: string, on = "nothing") =>
      `KeyboardNavigation: the focus is on ${on} after ${after}`;

    const undrawn = (node: string) => `${node}, which is not drawn,`;

    // A panel beside the trigger, in no top layer.
    const panel = {
      around: (trigger: string) =>
        `<main>${trigger}<div id="box"><div id="list" tabindex="-1" hidden>Plum</div></div></main>`,
      script: `
        const { list } = window;
        actions.onclick = () => { count(); list.hidden = false; list.focus({ preventScroll: true }); };
        list.onkeydown = () => { list.hidden = true; actions.focus(); };`,
      options: { popup: "#list" },
    };

    // A menu that CSS places by its trigger, in the window however far the trigger is scrolled.
    const anchored = "#actions{anchor-name:--a} #menu{position-anchor:--a;left:anchor(left)}";

    const anchoredList =
      "#field{anchor-name:--a} #list{position:fixed;margin:0;top:0;position-anchor:--a;left:anchor(left)}";

    // A field in a dialog, whose list opens in the top layer beside it.
    const modal = {
      css: anchoredList,
      around: () =>
        `<main><button id="actions" hidden>Actions</button><dialog id="sheet"><input id="field" role="combobox" aria-label="Fruit"></dialog></main>`,
      markup: `<div id="list" popover="manual">Plum</div>`,
      script: `
        const { field, list, sheet } = window;
        field.onkeydown = (event) => {
          if (event.key === "ArrowDown") { count(); list.showPopover(); }
          if (event.key === "Escape") { event.preventDefault(); list.hidePopover(); }
        };`,
    };

    const scrolledBox =
      "main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh}";

    // Boxes that only some engines hide or clip away. Firefox 162 hides neither with its anchor nor
    // where it does not fit what is in the top layer, and does so elsewhere in the page.
    const drawn = (css: string, around = (box: string) => box) =>
      `<style>#box{position:fixed;inset:60px auto auto 0;width:50px;height:50px;margin:0;border:0;background:#000;${css}}
        #scroller{height:50px;overflow:auto} #anchor{anchor-name:--a;height:20px} #scroller p{height:500px}</style>
      ${around('<div id="box" popover="manual"></div>')}
      <div id="scroller"><button id="anchor"></button><p></p></div>
      <script>{
        const { anchor, box, scroller } = window;
        if (box.popover) box.showPopover({ source: anchor });
        scroller.scrollTo(0, 400);
      }</script>`;

    const engineHides = {
      withAnchor: drawn("position-anchor:--a;left:anchor(left)"),
      withSource: drawn("position-area:bottom;align-self:end"),
      whereCut: drawn("height:3000px;position-visibility:no-overflow"),
      withoutAnchor: drawn("left:anchor(--absent left,0px);position-visibility:anchors-valid"),
      inClipMargin: drawn(
        "position:absolute;top:20px",
        (box) =>
          `<div style="position:fixed;width:80px;height:10px;overflow:clip;overflow-clip-margin:80px">${box.replace(' popover="manual"', "")}</div>`,
      ),
      inOffsetBox: drawn(
        "",
        (box) =>
          `<div style="position:fixed;width:80px;height:10px;overflow:auto;will-change:offset">${box.replace(' popover="manual"', "")}</div>`,
      ),
    } as const;

    // Whether the engine paints such a box, by its pixels.
    const isPainted = (page: Page, box: string) =>
      Effect.promise(async () => {
        await page.setContent(html(box));
        const shown = await page.screenshot();
        await page.evaluate(() => document.querySelector("#box")?.remove());

        return !shown.equals(await page.screenshot());
      });

    // A wrapper without a box, in which a script draws a list at the trigger.
    const wrapped = {
      markup: `<div id="wrap"></div>`,
      around: () =>
        inMain(
          `<button id="actions" hidden>Actions</button><input id="field" role="combobox" aria-label="Fruit">`,
        ),
      script: `
        const { field, wrap } = window;
        field.onkeydown = (event) => {
          const { key } = event;
          if (key === "Escape") {
            wrap.replaceChildren();
            count("closed");
          }
          if (key !== "ArrowDown") return;
          // The caret keeps the field where the audit scrolled it.
          event.preventDefault();
          count();
          wrap.innerHTML = '<div style="position:fixed">Plum</div>';
          wrap.firstChild.style.top = field.getBoundingClientRect().bottom + "px";
        };`,
      own: { trigger: "#field", popup: "#wrap", key: "ArrowDown" },
    };

    // A list in a fixed box, beside the trigger.
    const boxed = {
      around: (trigger: string) =>
        `<main>${trigger}</main><div id="box"><div id="list" tabindex="-1" hidden>Plum</div></div>`,
      script: panel.script,
      options: { popup: "#list" },
    };

    const fixedBox = "#box{position:fixed;top:200px;left:0;width:400px;height:100px}";

    // A popup that takes no focus, shown and hidden by its attribute.
    const toggled = `
        const { list } = window;
        actions.onclick = () => { count(); list.hidden = false; };
        actions.onkeydown = ({ key }) => { if (key === "Escape") list.hidden = true; };`;

    const tall =
      "#list{position:fixed;inset:0 auto auto 0;width:50px;height:3000px;position-visibility:no-overflow}";

    // A trigger whose shadow root hands the focus to the button in it.
    const delegating = (mode: "open" | "closed") => ({
      around: () => inMain('<x-button id="actions"></x-button>'),
      script: `
        customElements.define("x-button", class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: "${mode}", delegatesFocus: true }).innerHTML =
              '<button style="display:block;height:40px">Actions</button>';
          }
        });
        actions.focus();
        scrollTo(0, 900);`,
    });

    const shadowList = (css: string) => `
      list.attachShadow({ mode: "open" }).innerHTML =
        '<div style="position:fixed;top:0;position-visibility:no-overflow;${css}">Plum</div>';`;

    const sticky = "header{position:sticky;top:0}";

    const headed = (trigger: string) => `<header>${trigger}</header><main></main>`;

    const button = "#actions{display:block;height:40px}";

    // A trigger without a height, which shows by what it holds.
    const flat = {
      css: "#actions{all:unset;display:block;height:0} #label{display:block;height:40px}",
      label: '<button id="actions"><span id="label">Actions</span></button>',
    };

    // Adds rows at the end of a list once a reader comes near it.
    const grows = `
      const grow = () => {
        for (let index = 0; index < 3; index++) {
          const row = document.createElement("p");
          row.style.cssText = "height:200px;margin:0";
          rows.append(row);
        }
      };`;

    // Firefox 162 does not scroll a locked page to a trigger that shows in part.
    const atTop = "scrollTo(0, 0);";

    // Where a trigger 40px high is that no scroll takes out of the window, and how far below the top
    // of the window it then shows.
    const pinned: ReadonlyArray<
      Partial<Fixture> & { readonly name: string; readonly edge?: number }
    > = [
      { name: "in a sticky header", css: sticky, around: headed },
      {
        name: "in a sticky header above a short page",
        css: `${sticky} main{height:200px}`,
        around: headed,
      },
      {
        name: "in a sticky header in a box taller than the page",
        css: `${sticky} main{height:200px} #app{min-height:600px}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
      },
      {
        name: "in a sticky header on a page that starts scrolled",
        css: sticky,
        around: headed,
        script: "scrollTo(0, 400);",
      },
      {
        name: "in a fixed toolbar",
        css: "header{position:fixed;inset:0 0 auto}",
        around: headed,
      },
      { name: "on a page that body locks", css: "body{overflow:hidden}", script: atTop },
      { name: "on a page that html locks", css: "html{overflow:hidden}", script: atTop },
      {
        // WebKit scrolls this window. The audit takes it as locked, as Chromium and Firefox do.
        name: "on a page that html clips",
        css: "html{overflow-y:clip}",
        script: atTop,
      },
      {
        name: "on a page that body locks beside html's own overflow",
        css: "html{overflow-x:hidden} body{overflow:hidden;height:100vh}",
      },
      {
        name: "in the header of an app that fills the window",
        css: "#app{position:absolute;inset:0;display:grid;grid-template-rows:auto 1fr} main{height:auto;overflow:auto}",
        around: (trigger) =>
          `<div id="app"><header>${trigger}</header><main><p>Mail</p></main></div>`,
      },
      {
        name: "in a scroller 30px too short under the header of an app",
        css: "body{overflow:hidden} header{height:50px} main{height:calc(100vh - 50px);overflow:auto} main::after{content:'';display:block;height:calc(100vh - 80px)}",
        around: (trigger) => `<header>Mail</header>${inMain(trigger)}`,
        edge: 80,
      },
      {
        name: "without a height in a sticky header, which shows by its label",
        css: `${sticky} ${flat.css}`,
        around: () => headed(flat.label),
      },
      {
        name: "without a height on a page 30px too short for its label",
        css: `main{height:calc(100vh + 10px)} ${flat.css}`,
        around: () => inMain(flat.label),
        edge: 30,
      },
      {
        name: "that clips a tall mark on a page 30px too short",
        css: "main{height:calc(100vh + 10px)} #actions{overflow:hidden} #label{display:block;height:90px}",
        around: () => inMain(flat.label),
        edge: 30,
      },
      {
        name: "in a sticky sidebar that scrolls it by 10px on a locked page",
        css: "body{overflow:hidden} main{position:sticky;top:20px;height:100px;overflow:auto} main::after{content:'';display:block;height:70px}",
        edge: 30,
      },
      {
        name: "that a script keeps in place",
        script: `addEventListener("scroll", () => { actions.style.translate = "0 " + scrollY + "px"; });`,
      },
      {
        name: "that a script scrolls back to",
        script: `addEventListener("scroll", () => { if (scrollY > 100) scrollTo(0, 0); });`,
      },
      {
        name: "that the page snaps back to",
        css: "html{scroll-snap-type:y mandatory} main{height:300px;scroll-snap-align:start} body{padding-bottom:3000px}",
      },
      {
        name: "in a fixed toolbar on a page that does not scroll",
        css: "header{position:fixed;inset:0 0 auto} main{height:200px}",
        around: headed,
      },
      {
        name: "in a box that is sticky sideways on a page 30px too short",
        css: "main{height:calc(100vh + 10px)} aside{position:sticky;left:0}",
        around: (trigger) => inMain(`<aside>${trigger}</aside>`),
        edge: 30,
      },
      {
        name: "in a fixed header of a transformed app 20px too short",
        css: "#app{transform:translate(0)} header{position:fixed;inset:0 0 auto} main{height:calc(100vh + 20px)}",
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        edge: 20,
      },
      {
        name: "in a fixed scroller 30px too short on a long page",
        css: "header{position:fixed;inset:0 0 auto;height:100px;overflow:auto} header::after{content:'';display:block;height:70px}",
        around: headed,
        edge: 30,
      },
      {
        name: "in a sticky header that would leave with its box on a longer page",
        css: `${sticky} #app{height:300px} main{height:0} body{padding-bottom:calc(100vh - 20px)}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        edge: 20,
      },
      {
        name: "that a box around it scrolls past without moving",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} main::after{content:'';display:block;height:200px} #actions{position:absolute;top:10px}",
        edge: 50,
      },
    ];

    const inWindow = { scrolled: false } as const;

    const cases: ReadonlyArray<
      Partial<Fixture> & {
        readonly name: string;
        readonly options?: Partial<Audit.PopupOptions>;
        readonly findings?: ReadonlyArray<string>;
        /** How often the key opened the popup: twice where the audit makes both visits. */
        readonly opened?: number;
        /** What the engine has to hide for the findings. It passes both visits where it does not. */
        readonly where?: keyof typeof engineHides;
      }
    > = [
      ...pinned.flatMap(({ name, script = "", ...fixture }) => [
        {
          ...fixture,
          name: `a menu that follows a trigger ${name}`,
          script: follows + script,
          options: inWindow,
          opened: 1,
        },
        {
          ...fixture,
          name: `a menu above the window, from a trigger ${name}`,
          script: `place = () => at(-500); ${script}`,
          options: inWindow,
          opened: 1,
          findings: [hidden("Enter")],
        },
      ]),
      { name: "a menu kept in the window" },
      {
        name: "a menu that follows its trigger out of the window",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu hidden with its trigger, and the focus it held",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that opens with the focus on nothing",
        script: "opened = () => item.blur();",
        opened: 1,
        findings: [lost("Enter")],
      },
      ...["body", "documentElement"].map((root) => ({
        name: `a menu that opens with the focus on document.${root}, which counts as on nothing`,
        script: `
          document.${root}.tabIndex = 0;
          opened = () => document.${root}.focus();
          document.addEventListener("keydown", ({ key }) => {
            if (key === "Escape" && !document.activeElement.closest("#actions, #menu")) hide();
          });`,
        opened: 1,
        findings: [lost("Enter")],
      })),
      {
        name: "a menu that opens with the focus on nothing beside a form named body",
        markup: '<form name="body"></form>',
        script: "opened = () => item.blur();",
        opened: 1,
        findings: [lost("Enter")],
      },
      {
        name: "a menu that follows a trigger on a page that body locks beside a form named body",
        css: "body{overflow:hidden}",
        markup: '<form name="body"></form>',
        script: follows,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that closes with the focus on nothing",
        script: "closed = () => document.activeElement.blur();",
        opened: 1,
        findings: [lost("Escape")],
      },
      {
        name: "a menu that opens, takes the focus and gives it back late",
        script: `
          actions.onclick = () => setTimeout(show, 200);
          closed = () => setTimeout(() => actions.focus({ preventScroll: true }), 200);`,
      },
      {
        name: "a menu whose fade a script leaves running once it has closed",
        script: `
          opened = () => menu.getAnimations().forEach((fade) => fade.cancel());
          closed = () => {
            menu.animate([{ opacity: 1 }, { opacity: 0 }], 60_000);
            actions.focus();
          };`,
      },
      {
        name: "a panel hidden by its visibility while a script's fade of it runs on",
        ...panel,
        css: "#list{position:fixed;top:0;visibility:hidden}",
        script: `
          const { list } = window;
          list.hidden = false;
          actions.onclick = () => { count(); list.style.visibility = "visible"; list.focus(); for (const fade of list.getAnimations()) fade.cancel(); };
          list.onkeydown = () => {
            list.style.visibility = "hidden";
            list.animate([{ opacity: 1 }, { opacity: 0 }], 60_000);
            actions.focus();
          };`,
      },
      {
        name: "a menu that Escape does not close",
        script: "escape = () => {};",
        opened: 1,
        findings: ["PopupVisibility: #menu still shows after Escape"],
      },
      {
        name: "a menu that Escape replaces with an open clone",
        script: `escape = () => {
          const clone = menu.cloneNode(true);
          menu.replaceWith(clone);
          clone.showPopover();
          actions.focus();
        };`,
        opened: 1,
        findings: ["PopupVisibility: #menu still shows after Escape"],
      },
      {
        name: "a list drawn anew at each opening",
        options: { popup: "#fresh" },
        script: `actions.onclick = () => {
          count();
          const list = document.createElement("div");
          list.id = "fresh";
          list.tabIndex = -1;
          list.textContent = "Plum";
          list.style.cssText = "position:fixed;top:0";
          list.onkeydown = ({ key }) => {
            if (key !== "Escape") return;
            list.remove();
            actions.focus();
          };
          document.body.append(list);
          list.focus();
        };`,
      },
      {
        name: "a combobox that shows its list",
        ...combobox,
        css: "#list{position:fixed;top:0}",
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a combobox whose field is at opacity 0",
        ...combobox,
        css: "#field{opacity:0} #list{position:fixed;top:0}",
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a combobox whose list is not drawn",
        ...combobox,
        css: "#list{position:fixed;top:0;visibility:hidden}",
        options: { ...listed, key: "ArrowDown" },
        opened: 1,
        findings: [hidden("ArrowDown", "#list")],
      },
      {
        name: "a combobox that keeps its text after Escape, so that a key adds to it at each visit",
        ...combobox,
        css: "#list{position:fixed;top:0}",
        script: `
          const { field, list, option } = window;
          field.oninput = () => {
            count();
            list.hidden = false;
            option.hidden = !"apple".includes(field.value);
          };
          field.onkeydown = ({ key }) => { if (key === "Escape") list.hidden = true; };`,
        options: { ...listed, key: "a" },
        findings: [hidden(`a${scrolledOut}`, "#list")],
      },
      {
        name: "a listbox button that opens with ArrowDown",
        script: `
          actions.onclick = () => {};
          actions.addEventListener("keydown", ({ key }) => { if (key === "ArrowDown") show(); });`,
        options: { key: "ArrowDown" },
      },
      {
        name: "a listbox button that does not open with Enter",
        script: "actions.onclick = () => {};",
        opened: 0,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu in a layer over the window",
        ...portal,
        css: "#portal{position:fixed;inset:0}",
      },
      {
        name: "a menu scaled to nothing in a layer that shows something else",
        ...portal,
        css: "#portal{position:fixed;inset:0} #menu{transform:scale(0)}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a panel in a transparent layer",
        ...panel,
        css: "#box{position:fixed;inset:0;opacity:0}",
        opened: 1,
        findings: [hidden("Enter", "#list"), lost("Enter", undrawn('div#list "Plum"'))],
      },
      {
        name: "a menu in the top layer, which a transparent box around it does not hide",
        ...portal,
        css: "#portal{position:fixed;inset:0;opacity:0}",
      },
      {
        name: "a transparent menu in the top layer",
        css: "#menu{opacity:0}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a modal dialog, which a transparent box around it does not hide",
        around: (trigger) =>
          `<main>${trigger}<div style="opacity:0"><dialog id="sheet"><button>Close</button></dialog></div></main>`,
        script: "actions.onclick = () => { count(); window.sheet.showModal(); };",
        options: { popup: "#sheet" },
      },
      {
        name: "a menu of which half a pixel shows",
        css: "#menu{width:0.5px;border:0;padding:0;overflow:hidden}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a menu of which a pixel shows",
        css: "#menu{width:1px;border:0;padding:0;overflow:hidden}",
      },
      {
        name: "a panel that a box in the window clips away",
        ...panel,
        css: "#box{position:relative;height:30px;overflow:hidden} #list{position:absolute;top:40px}",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a panel that a fixed scroller clips away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto} #list{position:absolute;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a fixed panel that a transformed fixed scroller clips away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;translate:10px} #list{position:fixed;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      ...[
        "contain:layout",
        "content-visibility:auto",
        "transform-style:preserve-3d",
        "offset-path:path('M0 0L10 10')",
        "will-change:opacity,transform",
        "will-change:contain",
        "will-change:transform-style",
        "will-change:-webkit-transform",
      ].map((css) => ({
        ...boxed,
        name: `a fixed panel that a fixed scroller with ${css} clips away`,
        css: `${fixedBox} #box{overflow:auto;${css}} #list{position:fixed;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      })),
      {
        ...boxed,
        name: "a panel that a fixed body clips away where html keeps its own overflow",
        css: "html{overflow:hidden} body{position:fixed;top:200px;width:400px;height:100px;overflow:auto} main{height:100px} #list{position:absolute;top:150px}",
        options: { ...boxed.options, scrolled: false },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a fixed panel out of a fixed scroller that will only fade, which does not clip it",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;contain:size;will-change:opacity} #list{position:fixed;top:400px}`,
      },
      {
        name: "a fixed panel out of the fixed scroller that holds it, which does not clip it",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto} #list{position:fixed;top:400px}`,
      },
      {
        name: "a fixed panel that a fixed scroller with will-change:offset may clip away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;will-change:offset} #list{position:fixed;top:150px}`,
        where: "inOffsetBox",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      ...["display:inline", "display:contents"].map((css) => ({
        ...boxed,
        name: `a fixed panel out of a fixed scroller, in a box with ${css} that no transform applies to`,
        around: (trigger: string) =>
          `<main>${trigger}</main><div id="box"><span style="${css};transform:translate(10px);will-change:transform"><div id="list" tabindex="-1" hidden>Plum</div></span></div>`,
        css: `${fixedBox} #box{overflow:auto} #list{position:fixed;top:400px}`,
      })),
      {
        name: "a panel below a fixed box that clips sideways only",
        ...boxed,
        css: `${fixedBox} #box{overflow-x:clip} #list{position:absolute;top:150px}`,
      },
      {
        name: "a panel in the margin that a fixed box leaves around what it clips",
        ...boxed,
        css: `${fixedBox} #box{overflow:clip;overflow-clip-margin:80px} #list{position:absolute;top:120px}`,
        where: "inClipMargin",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a panel that a fixed box clips away without scrolling",
        ...boxed,
        css: `${fixedBox} #box{overflow:clip} #list{position:absolute;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a menu in the top layer, which a fixed scroller around it does not clip",
        ...portal,
        css: "#portal{position:fixed;inset:0 auto auto 0;width:400px;height:20px;overflow:auto} #menu{top:400px}",
        script: `${portal.script} place = () => at(400);`,
      },
      {
        name: "a panel out of the window in a layer that fills it",
        script: `menu.innerHTML = '<div id="panel" tabindex="-1">Rename</div>';
          opened = () => window.panel.focus({ preventScroll: true });`,
        css: "#menu{width:100vw;height:100vh;border:0;background:none} #panel{position:fixed;top:-500px}",
        options: { popup: "#panel" },
        opened: 1,
        findings: [hidden("Enter", "#panel")],
      },
      {
        name: "a layer that fills the window, named in place of the panel out of it",
        script: `menu.innerHTML = '<div id="panel" tabindex="-1">Rename</div>';
          opened = () => window.panel.focus({ preventScroll: true });`,
        css: "#menu{width:100vw;height:100vh;border:0;background:none} #panel{position:fixed;top:-500px}",
      },
      {
        name: "a menu whose box has no area around an item that shows",
        css: "#menu{width:0;height:0;border:0;padding:0;overflow:visible} #item{width:80px}",
      },
      {
        name: "text directly in a wrapper that has no box, which does not count",
        ...wrapped,
        script: `${wrapped.script}
          field.addEventListener("keydown", ({ key }) => {
            if (key === "ArrowDown") wrap.replaceChildren("Plum");
          });`,
        css: "#wrap{display:contents}",
        options: wrapped.own,
        opened: 1,
        findings: [hidden("ArrowDown", "#wrap")],
      },
      {
        name: "text directly in a panel that has no height, which does not count",
        ...panel,
        css: "#list{position:fixed;top:0;height:0}",
        opened: 1,
        findings: [hidden("Enter", "#list"), lost("Enter", undrawn('div#list "Plum"'))],
      },
      {
        name: "a menu named with a sheet that stays closed",
        markup: `<div id="sheet" popover>Sheet</div>`,
        options: { popup: "#sheet, #menu" },
      },
      {
        name: "a popup that is nowhere on the page",
        options: { popup: "#absent" },
        opened: 1,
        findings: [hidden("Enter", "#absent")],
      },
      {
        name: "a focused menu item at opacity 0",
        css: "#item{opacity:0}",
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a focused menu item scaled to nothing",
        css: "#item{transform:scale(0)}",
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a focused menu item of no size that hides its label",
        css: "#item{width:0;height:0;overflow:hidden}",
        script: `item.innerHTML = "<span>Rename</span>"; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      ...["overflow-x:clip", "contain:paint", "content-visibility:auto"].map((css) => ({
        name: `a focused menu item of no width with ${css}, which hides its label`,
        css: `#item{width:0;height:40px;${css}}`,
        script: `item.innerHTML = "<span>Rename</span>"; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      })),
      {
        // The audit does not follow a child out of a box that clips.
        name: "a focused menu item that clips and holds a fixed label outside of it",
        css: "#item{width:0;height:0;overflow:hidden} #label{position:fixed;top:200px}",
        script: `item.innerHTML = '<span id="label">Rename</span>'; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        // The audit does not follow a child out of a box that clips: this trigger still shows.
        name: "a menu whose trigger clips and holds a fixed label that stays in the window",
        css: "#actions{overflow:hidden} #label{position:fixed;top:100px}",
        around: () => inMain(flat.label),
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a focused menu item of no size around a label that shows",
        css: "#item{width:0;height:0}",
        script: `item.innerHTML = "<span>Rename</span>";`,
      },
      {
        name: "a native checkbox scaled to nothing behind its drawn mark",
        css: "#check{transform:scale(0)}",
        script: checkbox,
      },
      {
        name: "a native checkbox at opacity 0 behind its drawn mark",
        css: "#check{opacity:0}",
        script: checkbox,
      },
      {
        name: "a native checkbox at opacity 0 whose mark is transparent too",
        css: "#check,#label{opacity:0}",
        script: checkbox,
        opened: 1,
        findings: [lost("Enter", undrawn("input#check"))],
      },
      {
        name: "a menu whose trigger holds a transparent tip that stays in the window",
        css: "#label{position:fixed;top:100px;opacity:0}",
        around: () => inMain(flat.label),
      },
      {
        name: "a menu under a trigger below the fold",
        css: "main{padding-top:1500px}",
      },
      {
        name: "a menu that follows a trigger that had the focus out of the window",
        script: `${follows}
          actions.focus();
          scrollTo(0, 900);`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      ...(["open", "closed"] as const).map((mode) => {
        const { around, script } = delegating(mode);

        return {
          name: `a menu that follows a trigger that had the focus in its ${mode} shadow root out of the window`,
          around,
          script: `${follows} ${script}`,
          findings: [hidden(`Enter${scrolledOut}`)],
        };
      }),
      {
        name: "a menu hidden with a trigger that a page scrolls out by its last pixel",
        css: "main{height:calc(100vh + 40px)}",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger at the end of a page that adds rows below it",
        css: "main{height:auto;padding-top:100vh}",
        markup: `<div id="rows"></div><p id="end">More</p>`,
        script: `${follows}
          const { rows, end } = window;
          ${grows}
          new IntersectionObserver(([{ isIntersecting }]) => {
            if (isIntersecting && rows.childElementCount < 60) setTimeout(grow, 300);
          }).observe(end);`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a scroller that grows once the page scrolls",
        css: "body{height:calc(100vh + 30px)} main{height:100px;overflow:auto} #rest{height:60px}",
        around: (trigger) => inMain(`${trigger}<div id="rest"></div>`),
        script: `${follows}
          const { rest } = window;
          addEventListener("scroll", () => { if (scrollY > 0) rest.style.height = "2000px"; });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a full scroller that adds rows after the focus",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} #rest{height:60px}",
        around: (trigger) => inMain(`${trigger}<div id="rest"></div>`),
        script: `${follows}
          const { rest } = window;
          actions.addEventListener("focus", () => setTimeout(() => { rest.style.height = "2000px"; }, 500));`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger fixed in an app that a sticky section carries away",
        css: "body{height:300vh} #tall{height:1500px} section{position:sticky;top:0;height:400px} #app{transform:translate(0);height:400px} header{position:fixed;top:0}",
        around: (trigger) =>
          `<div id="tall"><section><div id="app"><header>${trigger}</header></div></section></div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger fixed in an app whose page adds rows after the focus",
        css: "#app{transform:translate(0);height:400px} header{position:fixed;top:0}",
        around: (trigger) => `<div id="app"><header>${trigger}</header></div><div id="rest"></div>`,
        script: `${follows}
          const { rest } = window;
          actions.addEventListener("focus", () => setTimeout(() => { rest.style.height = "3000px"; }, 500));`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger which a scroll moves to another scroller",
        css: "body{overflow:hidden}",
        around: (trigger) => `<x-shell id="shell">${trigger}</x-shell>`,
        script: `${follows}
          const root = window.shell.attachShadow({ mode: "open" });
          root.innerHTML = \`
            <style>div{height:100px;overflow:auto} p{height:80px;margin:0} div + div p{height:2000px}</style>
            <div><slot></slot><p></p></div>
            <div><slot name="long"></slot><p></p></div>\`;
          root.querySelector("div").onscroll = () => { actions.slot = "long"; };`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu kept in the window, whose trigger leaves its scroller by one pixel",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} main::after{content:'';display:block;height:100px} #actions{margin-top:-39px}",
      },
      {
        name: "a menu that follows a trigger in the sticky header of a list without end",
        css: `${sticky} main{height:200vh}`,
        around: headed,
        markup: `<div id="rows"></div>`,
        script: `${follows}
          const { rows } = window;
          ${grows}
          addEventListener("scroll", () => {
            if (scrollY + innerHeight > document.documentElement.scrollHeight - 100) grow();
          });`,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that follows its trigger out of a scroller drawn at a third of its size",
        css: "body{overflow:hidden} main{height:100vh;overflow:auto;transform:scale(.3);transform-origin:0 0} main::after{content:'';display:block;height:9000px} #item{height:300px}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that scrolls away with the page, which stays while the box in it takes the trigger out",
        css: "body{padding-bottom:300vh} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh} #menu{position:absolute}",
      },
      {
        name: "a menu that follows a sticky header that leaves with a box of a hundred windows",
        css: `${sticky} main{height:10000vh} #app{margin-bottom:300vh}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        // Chromium and Firefox scroll this window. The audit takes it as locked, as WebKit does.
        name: "a menu that follows its trigger in a contained body that hides its overflow",
        css: "body{overflow:hidden;contain:layout}",
        script: follows,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that follows a sticky header that leaves with its box",
        css: `${sticky} main{height:200px} #app{margin-bottom:300vh}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a page that body scrolls",
        css: "html,body{height:100%} html{overflow:hidden} body{overflow:auto}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a page that html clips sideways, where body locks nothing",
        css: "html{overflow-x:clip} body{overflow:hidden}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of an app's own scroller",
        css: "body{overflow:hidden;height:100vh} main{height:100vh;overflow:auto} main::after{content:'';display:block;height:300vh}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu kept in the window of an app's own scroller",
        css: "body{overflow:hidden;height:100vh} main{height:100vh;overflow:auto} main::after{content:'';display:block;height:300vh}",
      },
      {
        name: "a menu hidden with a trigger that a short scroller moves by 60px",
        css: "body{overflow:hidden;height:100vh} main{height:40px;overflow:auto} main::after{content:'';display:block;height:60px} #actions{display:block;height:40px}",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu of which a part shows, as far as a short scroller moves its trigger",
        css: "body{overflow:hidden;height:100vh} main{height:40px;overflow:auto} main::after{content:'';display:block;height:60px} #actions{display:block;height:40px} #item{height:200px}",
        script: follows,
      },
      {
        name: "a menu that stays while a fixed scroller takes its trigger out",
        css: "body{overflow:hidden} main{position:fixed;top:200px;width:400px;height:100px;overflow:auto} main::after{content:'';display:block;height:120px}",
      },
      {
        name: "a menu that follows its trigger out of a scroller on a long page that both scroll smoothly",
        css: "html,main{scroll-behavior:smooth} body{padding-bottom:300vh} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that the browser hides once a scroller clips its anchor away",
        css: `${anchored} ${scrolledBox}`,
        where: "withAnchor",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu hidden with its anchor whose item takes no pointer",
        css: `${anchored} ${scrolledBox} #item{pointer-events:none}`,
        where: "withAnchor",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that stays in the window without its anchor",
        css: `${anchored} ${scrolledBox} #menu{position-visibility:always}`,
      },
      {
        name: "a menu that the browser hides because it does not fit",
        css: "#menu{height:3000px;position-visibility:no-overflow}",
        script: "place = () => {};",
        where: "whereCut",
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu that the browser hides once a scroller clips away the trigger that opened it",
        css: `${scrolledBox} #menu{inset:auto;position-area:bottom;align-self:end}`,
        script: `
          place = () => {};
          menu.showPopover = () => HTMLElement.prototype.showPopover.call(menu, { source: actions });`,
        where: "withSource",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a panel in the page that the browser hides once a scroller clips its anchor away",
        ...boxed,
        css: `${scrolledBox} #actions{anchor-name:--a} #list{position:fixed;top:200px;position-anchor:--a;left:anchor(left)}`,
        findings: [hidden(`Enter${scrolledOut}`, "#list")],
      },
      {
        name: "a menu that the browser hides because the anchor it names is missing",
        css: "#menu{left:anchor(--absent left,0px);position-visibility:anchors-valid}",
        where: "withoutAnchor",
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu that stays in the window though the anchor it names is missing",
        css: "#menu{left:anchor(--absent left,0px);position-visibility:always}",
      },
      {
        name: "an anchored menu under a layer",
        css: `${anchored} #layer{width:100vw;height:100vh}`,
        markup: `<div id="layer" popover="manual">Saved</div>`,
        script: "opened = () => { window.layer.hidePopover(); window.layer.showPopover(); };",
      },
      {
        name: "an anchored menu that takes no pointer",
        css: `${anchored} #menu{pointer-events:none}`,
      },
      {
        name: "an anchored menu cut to its corner",
        css: `${anchored} #menu{width:100px;height:100px;clip-path:polygon(0 0,20px 0,20px 20px,0 20px)}`,
      },
      {
        name: "an anchored text whose middle line is short",
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><span id="text">A<br>B<br>Wide bottom line here</span></div>`,
        css: "#actions{anchor-name:--a} #list{position:fixed;top:0;left:0;width:200px;line-height:60px} #text{position-anchor:--a;background:yellow}",
        script: toggled,
        options: { popup: "#text" },
      },
      {
        name: "a drawing of a ring that the browser would hide where it does not fit",
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><svg id="ring" width="100" height="100"><path fill="blue" fill-rule="evenodd" d="M0,0 H100 V100 H0 Z M20,20 V80 H80 V20 Z"/></svg></div>`,
        css: "#ring{position:fixed;top:0;left:0;position-visibility:no-overflow;pointer-events:none} path{pointer-events:visiblePainted}",
        script: toggled,
        options: { popup: "#ring" },
      },
      {
        name: "an anchored list that is inert",
        ...combobox,
        css: anchoredList,
        script: `${combobox.script} list.inert = true;`,
        options: { ...listed, key: "ArrowDown" },
      },
      {
        ...modal,
        name: "an anchored list above the modal dialog of its trigger",
        script: `${modal.script} sheet.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        name: "a list that the browser hides in the upper one of two modal dialogs",
        css: tall,
        around: (trigger) =>
          `<main><dialog id="below">Below</dialog><dialog id="sheet">${trigger}<div id="list" hidden>Plum</div></dialog></main>`,
        script: `${toggled}
          actions.addEventListener("keydown", (event) => {
            if (event.key === "Escape") event.preventDefault();
          });
          window.below.showModal();
          window.sheet.showModal();`,
        options: { popup: "#list", ...inWindow },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a list that the browser hides in a modal dialog opened from another",
        css: tall,
        around: (trigger) =>
          `<main><dialog id="sheet">${trigger}</dialog><dialog id="above"><div id="list">Plum</div></dialog></main>`,
        script: `
          actions.onclick = () => { count(); window.above.showModal(); };
          window.sheet.showModal();`,
        options: { popup: "#list", ...inWindow },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        ...modal,
        name: "an anchored list above a modal dialog in a shadow root",
        script: `${modal.script}
          const host = document.createElement("div");
          const root = host.attachShadow({ mode: "open" });
          sheet.replaceWith(host);
          host.append(field);
          root.innerHTML = "<dialog><slot></slot></dialog>";
          root.firstChild.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        name: "a list in a shadow root that the browser would hide where it does not fit",
        ...combobox,
        css: "",
        script: `${combobox.script} ${shadowList("")}`,
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a list in a shadow root that the browser hides because it does not fit",
        ...combobox,
        css: "",
        script: `${combobox.script} ${shadowList("height:3000px")}`,
        options: { ...listed, key: "ArrowDown" },
        opened: 1,
        findings: [hidden("ArrowDown", "#list")],
      },
      {
        // The dialog makes the list inert, so that no hit test tells whether the browser hides it.
        ...modal,
        name: "a list beside the modal dialog of its trigger, whether the browser hides it or not",
        css: "#list{position:fixed;margin:0;top:0;height:3000px;position-visibility:no-overflow}",
        script: `${modal.script} sheet.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        // Its box reaches 10px into the window, and none of what it paints does.
        name: "a turned menu whose box crosses the corner of the window",
        css: "#menu{box-sizing:border-box;width:100px;height:100px;left:-110px;rotate:45deg}",
        script: "place = () => at(-110);",
      },
      {
        name: "a focused menu item at opacity 0 in a shadow root",
        script: `
          const root = item.attachShadow({ mode: "open" });
          root.innerHTML = '<div id="inner" tabindex="-1" style="opacity:0">Rename</div>';
          opened = () => root.firstChild.focus({ preventScroll: true });`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#inner "Rename"'))],
      },
      {
        name: "a menu that follows its trigger, a drawing, out of the window",
        around: () =>
          inMain(
            '<svg id="actions" role="button" aria-label="Actions" tabindex="0" height="40"><rect width="40" height="40"/></svg>',
          ),
        script: `${follows}
          actions.addEventListener("keydown", ({ key }) => { if (key === "Enter") show(); });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu on a page whose progress bar the scroll drives",
        css: "@keyframes fill{from{scale:0 1}} #bar{position:fixed;inset:auto 0 0;height:4px;background:blue;animation:fill 1s linear;animation-timeline:scroll()}",
        markup: `<div id="bar"></div>`,
      },
      {
        // The audit scrolls by script, as no reader can here.
        name: "a menu that follows its trigger on a page that takes no wheel",
        script: `${follows}
          addEventListener("wheel", (event) => event.preventDefault(), { passive: false });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu button that opens a new window",
        script: `actions.onclick = () => { count(); open("about:blank"); };`,
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a panel in a transparent wrapper that has no box",
        ...panel,
        css: "#box{display:contents;opacity:0} #list{position:fixed;top:0}",
      },
      {
        name: "a list that a script moves out of the window in a wrapper that has no box",
        ...wrapped,
        script: `${wrapped.script}
          field.addEventListener("keydown", ({ key }) => {
            const { firstChild } = wrap;
            const move = (top) => {
              firstChild.style.top = top + "px";
              if (top > -50) requestAnimationFrame(() => move(top - 20));
            };
            if (key === "ArrowDown") move(150);
          });`,
        options: wrapped.own,
        opened: 1,
        findings: [hidden("ArrowDown", "#wrap")],
      },
      {
        name: "a menu with a mark that turns for ever",
        css: "@keyframes turn{to{transform:rotate(1turn)}} #mark{width:20px;height:10px;animation:turn 1s linear infinite}",
        script: `item.innerHTML = '<div id="mark"></div>';`,
      },
      {
        name: "a menu that opens with Escape and closes with it",
        script: `actions.addEventListener("keydown", ({ key }) => {
          if (key === "Escape") show();
        });`,
        options: { key: "Escape" },
      },
      {
        name: "a menu button that does not open with Escape",
        options: { key: "Escape" },
        opened: 0,
        findings: [hidden("Escape")],
      },
      {
        name: "a menu whose trigger loses the focus when the page scrolls",
        script: `${follows} addEventListener("scroll", () => actions.blur());`,
        options: inWindow,
        opened: 1,
      },
    ];

    it.effect.each(cases)(
      "reads $name",
      ({ options: own, findings = [], opened: times = 2, where, ...fixture }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          const isShown = where !== undefined && (yield* isPainted(page, engineHides[where]));
          const { css = "" } = fixture;
          yield* menuPage(page, { ...fixture, css: `${button} ${css}` });

          const found = yield* Audit.popup({ ...options, ...own }).pipe(
            Effect.provide(hosted(page)),
          );

          expect(found.map(({ _tag, property }) => `${_tag}: ${property}`)).toEqual(
            isShown ? [] : findings,
          );

          const seen = yield* Effect.promise(() =>
            page.evaluate(() => ({
              opened: Number(document.body.dataset["opened"] ?? 0),
              keys: Number(document.body.dataset["keys"] ?? 0),
            })),
          );

          expect(seen.opened).toBe(isShown ? 2 : times);
          expect(seen.keys).toBeGreaterThan(0);
        }),
    );

    it.effect("says in GeometryFailed what the window did not show", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        yield* menuPage(page, {});
        yield* check;

        yield* menuPage(page, { script: hidesWithTrigger });
        const away = yield* rejected(check, "a menu hidden with its trigger");
        expect(away.message).toBe(
          [
            'PopupVisibility (keyboard) button#actions "Actions": no part of #menu shows in the window after Enter, with the trigger scrolled out',
            'KeyboardNavigation (keyboard) button#actions "Actions": the focus is on nothing after Enter, with the trigger scrolled out',
          ].join("\n"),
        );

        yield* menuPage(page, { script: "escape = () => {};" });
        const stuck = yield* rejected(check, "a menu that Escape does not close");
        expect(stuck.message).toBe(
          'PopupVisibility (keyboard) button#actions "Actions": #menu still shows after Escape',
        );
      }),
    );

    // What an audit could leave behind.
    const left = (page: Page) =>
      Effect.promise(() =>
        page.evaluate(() => ({
          open: [...document.querySelectorAll(":popover-open, dialog[open]")].map(({ id }) => id),
          beside: [...document.documentElement.children].map((node) => node.localName),
          height: document.documentElement.scrollHeight - innerHeight,
          scrolled: [...document.querySelectorAll("*")].flatMap((node) => {
            // A field of a form may be named scrollTop.
            const member = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
            const top = Number(member?.get?.call(node));

            return top === 0 ? [] : [`${node.nodeName.toLowerCase()} ${top}`];
          }),
          focus: document.activeElement?.id,
        })),
      );

    // The host's page, with another way to press a key.
    const withKeyboard = (
      page: Page,
      press: (key: string) => Promise<void>,
    ): Audit.PlaywrightPage => ({
      addInitScript: page.addInitScript.bind(page),
      evaluate: page.evaluate.bind(page),
      screenshot: page.screenshot.bind(page),
      keyboard: { press },
    });

    // Interrupts a check that a press of a key holds: the page hears the key after the interruption.
    const interruptedAt = Effect.fn(function* (
      page: Page,
      { own, key, times = 1 }: { own?: Partial<Audit.PopupOptions>; key: string; times?: number },
    ) {
      const pressing = yield* Deferred.make<void>();
      let release = () => {};

      const released = new Promise<void>((resolve) => {
        release = resolve;
      });

      let presses = 0;

      const watched = withKeyboard(page, async (name) => {
        if (name === key) presses++;

        if (name === key && presses === times) {
          Deferred.doneUnsafe(pressing, Effect.void);
          await released;
        }

        await page.keyboard.press(name);
      });

      const fiber = yield* Audit.popup({ ...options, ...own }).pipe(
        Effect.provide(hosted(watched)),
        Effect.forkChild,
      );

      yield* Deferred.await(pressing);

      const interruption = yield* Effect.forkChild(Fiber.interrupt(fiber), {
        startImmediately: true,
      });

      release();
      yield* Fiber.join(interruption);
      const exit = yield* Fiber.await(fiber);
      expect(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)).toBe(true);
    });

    // A scroller that holds what had the focus.
    const scroller = {
      markup: `<div id="box" style="height:100px;overflow:auto"><input id="before" aria-label="Name"><div style="height:300px"></div></div>`,
      script: `
        window.before.focus({ preventScroll: true });
        window.box.scrollTo(0, 7);
        scrollTo({ top: 120, behavior: "instant" });`,
    };

    it.effect("puts back what it changed on a page that scrolls smoothly", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));

        const render = Effect.fn(function* (script: string) {
          yield* menuPage(page, {
            ...scroller,
            css: "html{scroll-behavior:smooth} main{height:100px;padding-top:300px} #box{margin-bottom:300vh}",
            script: scroller.script + script,
          });
          const before = yield* left(page);
          expect(before).toMatchObject({
            open: [],
            scrolled: ["html 120", "div 7"],
            focus: "before",
          });

          return before;
        });

        const passing = yield* render("");
        yield* check;
        expect(yield* left(page)).toEqual(passing);

        const failing = yield* render(follows);
        yield* rejected(check, "a menu that follows its trigger");
        expect(yield* left(page)).toEqual(failing);

        const interrupted = yield* render("");
        yield* interruptedAt(page, { key: "Enter", times: 2 });
        expect(yield* left(page)).toEqual(interrupted);
      }),
    );

    // Fields named as the members of the DOM that would read or scroll their form.
    const fields =
      "assignedSlot checkVisibility children clientHeight clientTop focus getAttribute getBoundingClientRect getClientRects getRootNode id innerText isConnected localName matches parentElement scrollBy scrollHeight scrollLeft scrollTo scrollTop shadowRoot tagName"
        .split(" ")
        .map((name) => `<input type="hidden" name="${name}">`)
        .join("");

    it.effect("reads and puts back forms whose fields have the names of DOM members", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const own = { ...options, popup: "#list" };

        const render = Effect.fn(function* (script: string) {
          yield* menuPage(page, {
            css: `body{overflow:hidden} ${button} #around{height:100px;overflow:auto} #around::after{content:'';display:block;height:300vh} #list{position:fixed;top:0;position-visibility:no-overflow}`,
            around: (trigger) =>
              `<form id="around">${fields}${trigger}</form><form id="list" tabindex="-1" hidden>${fields}Plum</form>`,
            script: `
              const { around, list } = window;
              const focus = () => HTMLElement.prototype.focus.call(list, { preventScroll: true });
              actions.type = "button";
              actions.onclick = () => { count(); list.hidden = false; focus(); };
              list.onkeydown = () => { list.hidden = true; actions.focus({ preventScroll: true }); };
              Element.prototype.scrollTo.call(around, 0, 7);
              ${script}`,
          });
          const before = yield* left(page);
          expect(before.scrolled).toEqual(["form 7"]);

          return before;
        });

        const passing = yield* render("");
        yield* Audit.checkPopup(own).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toEqual(passing);

        const failing = yield* render('list.style.cssText = "opacity:0";');

        const failed = yield* rejected(
          Audit.checkPopup(own).pipe(Effect.provide(hosted(page))),
          "a transparent form",
        );

        expect(failed.name).toContain("GeometryFailed");
        expect(yield* left(page)).toEqual(failing);
      }),
    );

    it.effect("reads and puts back a document whose forms have the names of its members", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup:
            "activeElement body documentElement elementsFromPoint getAnimations getRootNode querySelector querySelectorAll scrollingElement timeline"
              .split(" ")
              .map((name) => `<form name="${name}"></form>`)
              .join(""),
          css: `${button} ${anchored} #menu{position-visibility:no-overflow}`,
          script: "actions.focus(); scrollTo(0, 300);",
        });

        const seen = Effect.promise(() =>
          page.evaluate(() => ({
            top: scrollY,
            isFocused: document.getElementById("actions")?.matches(":focus"),
          })),
        );

        expect(yield* seen).toEqual({ top: 300, isFocused: true });

        const check = (own: Partial<Audit.PopupOptions>) =>
          Audit.checkPopup({ ...options, ...own }).pipe(Effect.provide(hosted(page)));

        yield* check({});
        expect(yield* seen).toEqual({ top: 300, isFocused: true });

        const refused = yield* rejected(check(inWindow), "a trigger that leaves the window");
        expect(refused.message).toContain("can be scrolled out of the window");
        expect(yield* seen).toEqual({ top: 300, isFocused: true });
      }),
    );

    // The box around the trigger no longer scrolls back once the menu has opened twice.
    const frozen = `actions.addEventListener("click", () => {
      if (dataset.opened === "2") main.scrollTo = () => { throw new Error("Frozen"); };
    });`;

    it.effect.each<{
      readonly name: string;
      readonly script: string;
      readonly result: string;
      readonly message: RegExp;
      readonly left?: { readonly scrolled: ReadonlyArray<string>; readonly focus: string };
    }>([
      {
        name: "refuses a page that throws",
        script: frozen,
        result: "AuditError",
        message:
          /^Cannot check the popup\. The page could not be put back: main "Actions" is scrolled to 0, [1-9]\d* instead of 0, 0$/,
      },
      {
        name: "refuses a page that says it was put back",
        script: "main.scrollTo = () => {};",
        result: "AuditError",
        message: /main "Actions" is scrolled to 0, [1-9]\d* instead of 0, 0$/,
      },
      {
        name: "refuses a page that turned off what had the focus",
        script: `closed = () => { actions.focus(); if (dataset.opened === "2") window.before.disabled = true; };`,
        result: "AuditError",
        message:
          /^Cannot check the popup\. The page could not be put back: the focus is on .* instead of input#before "Name"$/,
        left: { scrolled: ["html 120", "div 7"], focus: "actions" },
      },
      {
        name: "refuses a page that sends the focus back to the trigger",
        script: `window.before.addEventListener("focus", () => actions.focus());`,
        result: "AuditError",
        message: /the focus is on button#actions "Actions" instead of input#before "Name"$/,
        left: { scrolled: ["html 120", "div 7"], focus: "actions" },
      },
      {
        name: "refuses a page that became shorter",
        script: `closed = () => {
          actions.focus({ preventScroll: true });
          if (dataset.opened === "2") window.box.lastElementChild.remove();
        };`,
        result: "AuditError",
        message: /: div#box is scrolled to 0, 0 instead of 0, 7$/,
        left: { scrolled: ["html 120"], focus: "before" },
      },
      {
        name: "gives the finding of a page",
        script: `${frozen} opened = () => { if (dataset.opened === "2") at(-500); };`,
        result: "GeometryFailed",
        message: /no part of #menu shows/,
      },
    ])("$name where a part cannot be put back, and puts back the rest", ({ script, ...expected }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup: scroller.markup,
          css: `${button} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh} #box{margin-bottom:300vh}`,
          script: `${scroller.script}
            const main = document.querySelector("main");
            ${script}`,
        });

        const refused = yield* rejected(
          Audit.checkPopup(options).pipe(Effect.provide(hosted(page))),
          "a box that stays scrolled",
        );

        expect(refused.name).toContain(expected.result);
        expect(refused.message).toMatch(expected.message);
        const { scrolled, focus } = yield* left(page);
        expect({ scrolled, focus }).toEqual(
          expected.left ?? {
            scrolled: ["html 120", expect.stringMatching(/^main [1-9]/), "div 7"],
            focus: "before",
          },
        );
      }),
    );

    it.effect(
      "scrolls for five seconds under a fixed header of a list without end, whose rows stay",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            css: "header{position:fixed;inset:0 0 auto} main{height:200vh}",
            around: headed,
            markup: `<div id="rows"></div>`,
            script: `
            const { rows } = window;
            ${grows}
            addEventListener("scroll", () => {
              if (scrollY + innerHeight > document.documentElement.scrollHeight - 100) grow();
            });`,
          });
          const started = performance.now();
          yield* Audit.checkPopup({ ...options, ...inWindow }).pipe(Effect.provide(hosted(page)));
          expect(performance.now() - started).toBeGreaterThan(5000);
          expect(
            yield* Effect.promise(() => page.evaluate(() => document.querySelectorAll("p").length)),
          ).toBeGreaterThan(3);
        }),
    );

    const late = "escape = () => setTimeout(hide, 200);";

    it.effect.each<{
      readonly name: string;
      readonly css?: string;
      readonly script: string;
      readonly markup?: string;
      readonly around?: Fixture["around"];
      readonly own?: Partial<Audit.PopupOptions>;
      readonly findings?: number;
      /** The key at whose press the test interrupts the check. */
      readonly interrupted?: string;
    }>([
      {
        name: "a finding, from a menu that closes late",
        script: follows + late,
        findings: 1,
      },
      {
        name: "a finding, from a menu that closes late, is not drawn and lost the focus",
        script: hidesWithTrigger + late,
        findings: 2,
      },
      {
        name: "a finding, from a menu that opens with the focus on nothing",
        script: "opened = () => item.blur();",
        findings: 1,
      },
      { name: "a finding, from a wrapper that has no box", ...wrapped, findings: 1 },
      {
        name: "a finding, from a list that opens at no size",
        ...combobox,
        script: `${combobox.script}
          list.style.cssText = "position:fixed;transform:scale(0)";
          field.addEventListener("keydown", ({ key }) => { if (key === "Escape") count("closed"); });`,
        own: { ...listed, key: "ArrowDown" },
        findings: 1,
      },
      {
        name: "a finding, from a transparent menu that leaves the focus on its trigger",
        css: "#menu{opacity:0}",
        script: "opened = () => actions.focus({ preventScroll: true });",
        findings: 1,
      },
      {
        name: "a finding, from a menu that opens hidden by its visibility",
        css: "#menu{visibility:hidden}",
        script: "",
        findings: 1,
      },
      {
        name: "a finding, from a transparent menu that is laid out also while it is closed",
        css: "#menu{display:block;opacity:0}",
        script: "opened = () => actions.focus({ preventScroll: true });",
        findings: 1,
      },
      ...[
        {
          name: "in a box that skips its content",
          css: "#holder{content-visibility:hidden} #list{position:fixed;top:80px}",
          open: "list.hidden = false;",
          close: "list.hidden = true;",
        },
        {
          name: "whose rule outweighs its hidden attribute, at opacity 0",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: "list.hidden = false;",
          close: "list.hidden = true;",
        },
        {
          name: "of which only ARIA tells that it is open",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: 'list.ariaHidden = "false"; actions.ariaExpanded = "true";',
          close: 'list.ariaHidden = "true"; actions.ariaExpanded = "false";',
        },
        {
          name: "of which only its trigger tells that it is open",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: 'actions.ariaExpanded = "true";',
          close: "actions.ariaExpanded = null;",
        },
        {
          name: "whose sheet makes it visible at opacity 0",
          css: "#list{display:block;position:fixed;top:80px;visibility:hidden} .open #list{visibility:visible;opacity:0}",
          open: 'holder.className = "open";',
          close: 'holder.className = "";',
        },
        {
          name: "whose sheet makes it visible at no size",
          css: "#list{display:block;position:fixed;top:80px;visibility:hidden} .open #list{visibility:visible;scale:0}",
          open: 'holder.className = "open";',
          close: 'holder.className = "";',
        },
      ].map(({ name, css, open, close }) => ({
        name: `a finding, from a list ${name}`,
        css,
        around: (trigger: string) =>
          `<main>${trigger}</main><div id="holder"><div id="list" hidden>Plum</div></div>`,
        script: `
          const { list, holder } = window;
          actions.onclick = () => { count(); ${open} };
          actions.addEventListener("keydown", ({ key }) => {
            if (key !== "Escape") return;
            ${close}
            count("closed");
          });`,
        own: boxed.options,
        findings: 1,
      })),
      {
        name: "a finding, from a dialog that opens at opacity 0 without the focus",
        css: "#sheet{opacity:0}",
        around: (trigger: string) => inMain(`${trigger}<dialog id="sheet">Plum</dialog>`),
        script: `
          const { sheet } = window;
          actions.onclick = () => { count(); sheet.open = true; };
          actions.addEventListener("keydown", ({ key }) => {
            if (key !== "Escape") return;
            sheet.open = false;
            count("closed");
          });`,
        own: { popup: "#sheet" },
        findings: 1,
      },
      {
        name: "a finding, from a menu that opens with Escape",
        script: `${follows} actions.addEventListener("keydown", ({ key }) => {
          if (key === "Escape") show();
        });`,
        own: { key: "Escape" },
        findings: 1,
      },
      {
        name: "an interruption at the opening of a menu that closes late",
        script: late,
        interrupted: "Enter",
      },
      {
        name: "an interruption before a menu opens",
        script: "actions.onclick = () => setTimeout(show, 300);",
        interrupted: "Enter",
      },
      {
        name: "an interruption while a menu closes",
        script: late,
        interrupted: "Escape",
      },
    ])("leaves nothing to come after $name", ({ findings = 0, interrupted, own, ...fixture }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          ...fixture,
          markup: `${scroller.markup}${fixture.markup ?? ""}`,
          script: scroller.script + fixture.script,
        });
        const before = yield* left(page);

        yield* interrupted === undefined
          ? Audit.popup({ ...options, ...own }).pipe(
              Effect.provide(hosted(page)),
              Effect.map((found) => expect(found).toHaveLength(findings)),
            )
          : interruptedAt(page, { ...(own && { own }), key: interrupted });

        // Once all that the page still had to do is done.
        yield* Effect.promise(() =>
          page.waitForFunction(() => {
            const { opened, closed } = document.body.dataset;

            return opened !== undefined && opened === closed;
          }),
        );
        yield* Effect.promise(() =>
          page.evaluate(async () => {
            await Promise.allSettled(document.getAnimations().map(({ finished }) => finished));

            for (let index = 0; index < 20; index++)
              await new Promise((resolve) => requestAnimationFrame(resolve));
          }),
        );
        expect(yield* left(page)).toEqual(before);
      }),
    );

    it.effect.each([
      { name: "a key that opens nothing", own: {}, result: "GeometryFailed" },
      { name: "a key that no keyboard has", own: { key: "Enterr" }, result: "AuditError" },
    ])("leaves the dialog around the trigger open after $name", ({ own, result }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          around: (trigger) => inMain(`<dialog id="sheet">${trigger}</dialog>`),
          script: "actions.onclick = () => {}; window.sheet.showModal(); actions.focus();",
        });
        const before = yield* left(page);
        expect(before).toMatchObject({ open: ["sheet"], focus: "actions" });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, ...inWindow, ...own }).pipe(Effect.provide(hosted(page))),
          "a menu that does not open",
        );

        expect(refused.name).toContain(result);
        expect(yield* left(page)).toEqual(before);
      }),
    );

    it.effect("leaves the focus on nothing where it was on nothing", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {});
        yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toMatchObject({ open: [], scrolled: [], focus: "" });
      }),
    );

    it.effect.each([
      { direction: "ltr", start: 300, focusVisible: true },
      { direction: "rtl", start: -300, focusVisible: false },
    ])(
      "puts back the sideways offset of a page set $direction and a focus that shows: $focusVisible",
      ({ direction, start, focusVisible }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            css: `html{direction:${direction}} body{width:300vw}`,
            markup: `<button id="before">Name</button>`,
            script: `
              window.before.focus({ preventScroll: true, focusVisible: ${focusVisible} });
              scrollTo(${start}, 0);`,
          });

          const seen = Effect.promise(() =>
            page.evaluate(() => ({
              left: scrollX,
              isFocusVisible: document.querySelector("#before")?.matches(":focus-visible"),
            })),
          );

          expect(yield* seen).toEqual({ left: start, isFocusVisible: focusVisible });
          yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
          expect(yield* seen).toEqual({ left: start, isFocusVisible: focusVisible });
        }),
    );

    // Which root has the focus, and not one that stands for no focus.
    const focusedRoot = (page: Page) =>
      Effect.promise(() =>
        page.evaluate(() => document.querySelector("html:focus, body:focus")?.localName),
      );

    it.effect.each([
      { root: "body", member: "body" },
      { root: "html", member: "documentElement" },
    ])("gives the focus back to $root where it had it, and only there", ({ root, member }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.popup(options).pipe(Effect.provide(hosted(page)));
        yield* menuPage(page, {
          script: `document.${member}.tabIndex = 0; document.${member}.focus();`,
        });
        const before = yield* focusedRoot(page);
        // Firefox 162 takes the focus on html as on nothing.
        expect(root === "html" ? [root, undefined] : [root]).toContain(before);
        expect(yield* check).toEqual([]);
        expect(yield* focusedRoot(page)).toBe(before);

        yield* menuPage(page, {
          script: `document.${member}.tabIndex = 0; closed = () => document.${member}.focus();`,
        });
        expect(yield* focusedRoot(page)).toBeUndefined();
        expect((yield* check).map(({ property }) => property)).toEqual([
          "the focus is on nothing after Escape",
        ]);
        expect(yield* focusedRoot(page)).toBeUndefined();
      }),
    );

    it.effect("waits as long as the page's clock is paused", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() => page.clock.install({ time: 0 }));
        yield* menuPage(page, {});
        yield* Effect.promise(() => page.clock.pauseAt(60_000));

        const fiber = yield* Audit.popup(options).pipe(
          Effect.provide(hosted(page)),
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.promise(() => page.waitForTimeout(500));
        expect(
          yield* Effect.promise(() => page.evaluate(() => document.body.dataset["keys"])),
        ).toBeUndefined();
        yield* Effect.promise(() => page.clock.resume());
        expect(yield* Fiber.join(fiber)).toEqual([]);
      }),
    );

    it.effect("misses a focus that the page moves once the check has ended", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup: scroller.markup,
          script: `${scroller.script}
            closed = () => {
              actions.focus();
              addEventListener("late", () => actions.focus());
            };`,
        });
        yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toMatchObject({ focus: "before" });
        yield* Effect.promise(() => page.evaluate(() => dispatchEvent(new Event("late"))));
        expect(yield* left(page)).toMatchObject({ focus: "actions" });
      }),
    );

    it.effect("leaves no key down where the last of a combination is unknown", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          script: `document.addEventListener("keydown", ({ key, shiftKey, altKey, repeat }) => {
            dataset.last = [key, shiftKey, altKey, repeat].join(" ");
          });`,
        });
        yield* rejected(
          Audit.checkPopup({ ...options, key: "Alt+Shift+Enterr" }).pipe(
            Effect.provide(hosted(page)),
          ),
          "a key that no keyboard has",
        );
        yield* Effect.promise(() => page.keyboard.press("b"));
        expect(
          yield* Effect.promise(() => page.evaluate(() => document.body.dataset["last"])),
        ).toBe("b false false false");
      }),
    );

    it.effect("refuses a document whose window it can neither read nor put back", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        // Without a doctype, body scrolls here beside the window.
        yield* Effect.promise(() =>
          page.setContent(`<style>html{overflow:hidden} body{height:3000px;overflow:auto}</style>
            <button id="actions">Actions</button><div id="menu" popover>Rename</div>
            <script>scrollTo(0, 250);</script>`),
        );

        const seen = Effect.promise(() =>
          page.evaluate(() => ({
            root: document.scrollingElement,
            top: scrollY,
            focus: document.activeElement?.localName,
          })),
        );

        const before = yield* seen;
        expect(before).toEqual({ root: null, top: 250, focus: "body" });

        const refused = yield* rejected(
          Audit.checkPopup(options).pipe(Effect.provide(hosted(page))),
          "a document without a scrolling element",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.message).toBe(
          "Cannot check the popup. The document has no scrolling element. Start it with <!doctype html>.",
        );
        expect(yield* seen).toEqual(before);
      }),
    );

    it.effect("leaves a finished check nothing to put back when its host closes", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const scope = yield* Scope.make();
        const host = yield* Layer.buildWithScope(Audit.layerPlaywright(page), scope);
        yield* menuPage(page, {
          around: (trigger) => `<main>${trigger}<div id="plain">Plain</div></main>`,
        });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, trigger: "#plain" }).pipe(Effect.provide(host)),
          "a trigger that takes no focus",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);

        yield* Effect.promise(() =>
          page.evaluate(() => {
            scrollTo(0, 250);
            document.querySelector<HTMLElement>("#actions")?.focus({ preventScroll: true });
          }),
        );
        const changed = yield* left(page);
        expect(changed).toMatchObject({ scrolled: ["html 250"], focus: "actions" });
        yield* Scope.close(scope, Exit.void);
        expect(yield* left(page)).toEqual(changed);
      }),
    );

    it.effect.each<{
      readonly name: string;
      readonly own?: Partial<Audit.PopupOptions>;
      readonly around?: Fixture["around"];
      readonly script?: string;
      readonly message: RegExp;
    }>([
      {
        name: "a trigger that is nowhere",
        own: { trigger: "#absent" },
        message: /Expected one #absent, found 0/,
      },
      {
        name: "a trigger that is two elements",
        own: { trigger: "button" },
        around: (trigger) => inMain(`${trigger}<button>Other</button>`),
        message: /Expected one button, found 2/,
      },
      {
        name: "a trigger that takes no focus",
        around: (trigger) => inMain(`${trigger}<div id="plain">Plain</div>`),
        own: { trigger: "#plain" },
        message: /div#plain "Plain" did not take the focus/,
      },
      {
        name: "a popup that is no selector",
        own: { popup: "#menu[" },
        message: /selector/,
      },
      {
        name: "a key that no keyboard has",
        own: { key: "Enterr" },
        message: /Unknown key: "Enterr"/,
      },
      {
        name: "a menu that fades for longer than the audit waits",
        script: "opened = () => menu.animate([{ opacity: 0.5 }, { opacity: 1 }], 60_000);",
        message: /come to rest within 5 seconds after Enter: div#menu\[?.* is still animating/,
      },
      {
        name: "a menu that locks the page once it has closed",
        script: `closed = () => { document.body.style.overflow = "hidden"; actions.focus(); };`,
        message:
          /cannot be scrolled out of the window: after the scroll it still shows, down to \d+px below the top of the window\. The first visit changed that\.$/,
      },
      {
        name: "a menu that takes the focus off its trigger at each scroll once it has closed",
        script: `closed = () => {
          actions.focus();
          addEventListener("scroll", () => actions.blur());
        };`,
        message:
          /loses the focus when it is scrolled out of the window\. The first visit changed that\.$/,
      },
      {
        name: "a key that leaves the document",
        around: (trigger) => inMain(`${trigger}<a id="link" href="ORIGIN/own">Next</a>`),
        own: { trigger: "#link" },
        message: /navigation|The document changed/,
      },
    ])("refuses $name", ({ own, around, script = "", message }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          ...scroller,
          around: (trigger) => (around ?? inMain)(trigger).replace("ORIGIN", origin),
          script: scroller.script + script,
        });
        const before = yield* left(page);
        expect(before).toMatchObject({ scrolled: ["html 120", "div 7"], focus: "before" });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, ...own }).pipe(Effect.provide(hosted(page))),
          "what makes the check impossible",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.message).toMatch(message);

        const after = yield* left(page);
        // Another page has nothing to put back.
        expect(page.url() === `${origin}/own` ? before : after).toEqual(before);
      }),
    );

    const kept = (edge = 40, trigger = 'button#actions "Actions"') =>
      `Cannot check the popup. ${trigger} cannot be scrolled out of the window: after the scroll it still shows, down to ${edge}px below the top of the window. Put content below it if the page is too short, or pass "scrolled: false" if the layout keeps it in the window.`;

    const leaves =
      'Cannot check the popup. button#actions "Actions" can be scrolled out of the window, where a reader can still press the key. Remove "scrolled: false".';

    // A trigger that only assistive technology reads, in a header that keeps it in the window.
    const unseen = {
      css: `${sticky} #actions{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0)}`,
      around: headed,
      message:
        'Cannot check the popup. button#actions "Actions" shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Draw a box of that size for it or in it.',
    };

    it.effect.each<
      Partial<Fixture> & {
        readonly name: string;
        readonly scrolled?: boolean;
        readonly message: string;
      }
    >([
      ...pinned.map(({ edge, ...fixture }) => ({ ...fixture, message: kept(edge) })),
      {
        name: "on a page that does not scroll",
        css: "main{height:200px}",
        message: kept(),
      },
      {
        name: "on a page that ends a pixel too early",
        css: "main{height:calc(100vh + 39px)}",
        message: kept(1),
      },
      {
        name: "whose own text is at its end on a locked page",
        css: "body{overflow:hidden} #actions{box-sizing:border-box}",
        around: () =>
          inMain(`<textarea id="actions" aria-label="Notes">${"Plum\n".repeat(50)}</textarea>`),
        script: "actions.setSelectionRange(250, 250); actions.scrollTo(0, 5000);" + atTop,
        message: kept(40, 'textarea#actions "Notes"'),
      },
      {
        name: "on a page 30px too short, with an empty mark that stays in the window",
        css: "main{height:calc(100vh + 10px)} #mark{position:fixed;bottom:0}",
        around: () => inMain('<button id="actions">Actions<i id="mark"></i></button>'),
        message: kept(30),
      },
      { ...unseen, name: "that is visually hidden" },
      { ...unseen, name: "that is visually hidden and said to stay", scrolled: false },
      { ...unseen, name: "at opacity 0", css: "#actions{opacity:0}", around: inMain },
      {
        ...unseen,
        name: "in a transparent box and said to stay",
        css: "main{opacity:0}",
        around: inMain,
        scrolled: false,
      },
      {
        name: "that loses the focus when the page scrolls",
        css: "main{padding-top:50px}",
        script: `addEventListener("scroll", () => actions.blur());`,
        message:
          'Cannot check the popup. button#actions "Actions" loses the focus when it is scrolled out of the window. Keep the focus on it, or pass "scrolled: false".',
      },
      { name: "said to stay on a long page", scrolled: false, message: leaves },
      {
        name: "said to stay on a page that scrolls it out by its last pixel",
        css: "main{height:calc(100vh + 40px)}",
        scrolled: false,
        message: leaves,
      },
      {
        name: "said to stay in a scroller that adds rows soon after its end",
        css: "body{overflow:hidden} main{box-sizing:border-box;height:100vh;padding-top:300px;overflow:auto}",
        around: (trigger) => inMain(`${trigger}<div id="rows"></div>`),
        script: `
          const { rows } = window;
          const main = rows.parentNode;
          ${grows}
          grow();
          main.addEventListener("scroll", () => {
            if (main.scrollTop + main.clientHeight > main.scrollHeight - 10 && rows.childElementCount < 60) setTimeout(grow, 300);
          });`,
        scrolled: false,
        message: leaves,
      },
      {
        name: "said to stay on a page that html clips sideways, where body locks nothing",
        css: "html{overflow-x:clip} body{overflow:hidden}",
        scrolled: false,
        message: leaves,
      },
      {
        name: "said to stay in a scroller that takes it out",
        css: `body{overflow:hidden} ${scrolledBox}`,
        scrolled: false,
        message: leaves,
      },
    ])(
      "refuses a trigger $name before it presses a key",
      ({ css = "", script = "", scrolled, message, ...fixture }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            ...fixture,
            css: `${button} #box{position:fixed;bottom:0} ${css}`,
            markup: scroller.markup,
            script: `${scroller.script} scrollTo(0, 5); ${script}`,
          });
          const before = yield* left(page);
          expect(before.focus).toBe("before");
          expect(before.scrolled).toContain("div 7");

          const refused = yield* rejected(
            Audit.checkPopup({ ...options, scrolled }).pipe(Effect.provide(hosted(page))),
            "a trigger that does not move as it was told",
          );

          expect(refused).toBeInstanceOf(Audit.AuditError);
          expect(refused.message).toBe(message);
          expect(yield* left(page)).toEqual(before);
          expect(
            yield* Effect.promise(() => page.evaluate(() => document.body.dataset["keys"])),
          ).toBeUndefined();
        }),
    );

    it.effect("refuses a driver without a keyboard", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {});

        const deaf: Audit.PlaywrightPage = {
          addInitScript: page.addInitScript.bind(page),
          evaluate: page.evaluate.bind(page),
          screenshot: page.screenshot.bind(page),
        };

        const refused = yield* rejected(
          Audit.checkPopup(options).pipe(Effect.provide(hosted(deaf))),
          "a missing keyboard",
        );

        expect(refused.message).toContain("Playwright keyboard.press");
        expect(yield* left(page)).toMatchObject({ focus: "" });
      }),
    );
  });

  it.effect("reports escape while the long label is still mounted", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      yield* Effect.promise(() =>
        page.setContent(
          html(
            '<div style="width:60px;overflow:hidden"><div id="bar" style="width:fit-content"><button>OK</button></div></div>',
          ),
        ),
      );

      const failed = yield* Effect.flip(
        Audit.checkContent({
          root: "#bar",
          items: "button",
          cases: [{ text: "Rechtsbündig" }],
        }).pipe(Effect.provide(Audit.layerPlaywright(page))),
      );

      expect(failed.message).toContain("Containment");
      expect(yield* Effect.promise(() => page.locator("button").innerText())).toBe("OK");
    }),
  );

  it.effect("detects paint crossing a sibling only after a click and a pointer move", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      yield* Effect.promise(() =>
        page.setContent(
          html(`<style>
        #bar {display:flex;gap:2px;width:fit-content}
        button {position:relative;width:60px;height:40px;border:none;outline:none}
        .chosen:has(+ button:hover)::after {content:"";position:absolute;inset:0 -8px 0 0;background:red;z-index:2}
        </style><div id="bar"><button id="a" onclick="this.classList.toggle('chosen')">A</button><button id="b">B</button></div>`),
        ),
      );

      const group = {
        root: "#bar",
        items: "button",
        axis: "row",
        gap: 2,
        paint: "pixels",
      } as const;

      const run = Effect.gen(function* () {
        yield* Audit.checkGroup(group);

        const failed = yield* Effect.flip(
          Audit.checkGroup({ ...group, sequence: [{ click: "#a" }, { hover: "#b" }] }),
        );

        expect(failed._tag).toBe("GeometryFailed");

        if (Predicate.isTagged(failed, "GeometryFailed")) {
          expect(failed.findings.some((issue) => Predicate.isTagged(issue, "PaintOverlap"))).toBe(
            true,
          );
          expect(failed.screenshot).toMatch(/^data:image\/png;base64,/);
        }

        yield* Audit.checkGroup({ ...group, sequence: [{ click: "#a" }, { hover: "#b" }] });
      });

      yield* run.pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  it.effect("detects intermediate widths, clipped translations and hydration drift", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      yield* Effect.promise(() =>
        page.setContent(
          html(`<style>
        #bar {display:flex;gap:2px} @media(width:501px){#bar{gap:0}}
        @media (20em < width < 40em) {#bar{color:black}}
        button {width:75px;overflow:hidden;white-space:nowrap}
        </style><main id="bar"><button id="a">Save</button><button>Cancel</button></main>`),
        ),
      );
      const original = page.viewportSize();

      const run = Effect.gen(function* () {
        const group = { root: "#bar", items: "button", axis: "row", gap: 2 } as const;

        expect(yield* Audit.breakpoints()).toEqual([319, 320, 321, 500, 501, 502, 639, 640, 641]);

        const failed = yield* Effect.flip(
          Audit.checkWidths([500, 501, 502], Audit.checkGroup(group)),
        );

        expect(failed.message).toContain("501");
        expect(page.viewportSize()).toEqual(original);

        const issue = yield* Effect.flip(
          Audit.checkContent({
            root: "#bar",
            items: "button",
            cases: [{ text: "" }, { text: "Änderungen jetzt speichern", textScale: 2 }],
          }),
        );

        expect(issue.message).toContain("Änderungen");
        expect(yield* Effect.promise(() => page.locator("#a").innerText())).toBe("Save");
        yield* Audit.checkContent({ root: "#bar", items: "button", cases: [{ text: "1234" }] });

        const changed = yield* Effect.flip(
          Audit.checkHydration(
            { root: "main", items: "button" },
            Effect.promise(() =>
              page.locator("#a").evaluate((node) => (node.style.width = "120px")),
            ),
          ),
        );

        expect(changed.message).toContain("width");

        const added = yield* Effect.flip(
          Audit.checkHydration(
            { root: "main", items: "button" },
            Effect.promise(() =>
              page
                .locator("main")
                .evaluate((node) => node.append(document.createElement("button"))),
            ),
          ),
        );

        expect(added.message).toContain("item count");
      });

      yield* run.pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  it.effect("checks the painted edges and corners of sibling controls in each state", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      yield* Effect.gen(function* () {
        yield* Effect.promise(() =>
          page.setContent(
            html(`<style>
          #bar {display:flex; width:fit-content; padding:4px; border-radius:9px}
          button {border:none; width:70px; height:32px; border-radius:3px}
          button:first-child {box-shadow:0 0 0 0.5px black}
          button:last-child:hover {background:black; width:75px}
          button:focus {outline:1px solid; outline-offset:-2px}
        </style><div id="bar"><button>A</button><button>B</button></div>`),
          ),
        );

        const options = {
          root: "#bar",
          items: "button",
          axis: "row",
          gap: 2,
          concentric: true,
        } as const;

        const typo = { ...options, tollerance: 1 };
        expect((yield* Effect.flip(Audit.geometry(typo)))._tag).toBe("AuditError");
        const issues = yield* Audit.interactions(page, options);
        const rules = issues.map((issue) => issue._tag);

        expect(rules).toContain("Concentric");
        expect(rules).toContain("Spacing");
        expect(rules).toContain("PaintOverlap");
        expect(
          issues.some(
            (issue) => Predicate.isTagged(issue, "StateGeometry") && issue.state === "hover",
          ),
        ).toBe(true);
        yield* Effect.promise(() =>
          page.addStyleTag({
            content:
              "#bar{gap:2px}#bar button{border-radius:5px}#bar button:last-child:hover{width:70px}",
          }),
        );
        expect(yield* Audit.interactions(page, options)).toEqual([]);

        yield* Effect.promise(() =>
          page.addStyleTag({ content: "button+button{margin-left:-6px; margin-top:6px}" }),
        );
        const broken = (yield* Audit.geometry(options)).map((issue) => issue._tag);
        expect(broken).toContain("Alignment");
        expect(broken).toContain("Overlap");

        yield* Effect.promise(() =>
          page.setContent(html('<div id="bar"><span>Label</span></div>')),
        );

        const skipped = yield* Effect.flip(
          Audit.interactions(page, { root: "#bar", items: "span" }),
        );

        expect(skipped.message).toContain("focus");
      }).pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  it.effect("catches temporary movement below the fold and ignores page scrolling", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      yield* Effect.gen(function* () {
        yield* Effect.promise(() =>
          page.setContent(
            html(
              '<main style="padding-top:2000px"><div id="slot" style="height:360px"></div><p>After</p></main>',
            ),
          ),
        );
        const options = { root: "main", items: "#slot, p" };

        const shifted = yield* Audit.stability(
          options,
          Effect.promise(() =>
            page.evaluate(async () => {
              const slot = document.getElementById("slot");

              if (!slot) throw new Error("Missing slot");
              slot.style.height = "326px";
              await new Promise<void>((done) =>
                requestAnimationFrame(() => requestAnimationFrame(() => done())),
              );
              slot.style.height = "360px";
            }),
          ),
        );

        expect(shifted.some((issue) => issue.at.includes("#slot") && issue.actual === 326)).toBe(
          true,
        );
        expect(
          shifted.some(
            (issue) => issue.at.includes("After") && issue.expected - issue.actual === 34,
          ),
        ).toBe(true);
        yield* Audit.checkStability(
          options,
          Effect.promise(() => page.evaluate(() => window.scrollTo(0, 1000))),
        );
        expect((yield* Effect.flip(Audit.geometry({ root: "main", items: ".missing" })))._tag).toBe(
          "AuditError",
        );
      }).pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  it.effect("measures small page overflow beside reserved scrollbar gutters", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      const measure = Audit.layout.pipe(Effect.provide(hosted(page)));

      for (const gutter of ["stable", "stable both-edges"]) {
        for (const extra of [0, 5]) {
          yield* Effect.promise(() =>
            page.setContent(
              html(
                `<style>html{scrollbar-gutter:${gutter}}body{margin:0}main{width:calc(100% + ${extra}px);height:10px}</style><main></main>`,
              ),
            ),
          );
          expect((yield* measure).overflowX, gutter).toBe(extra);
        }
      }
    }),
  );

  it.effect("measures shifts and overflow without statements and resets on navigation", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      yield* Effect.gen(function* () {
        yield* goto(page, "/own");
        const initial = yield* Audit.layout;
        expect(initial.overflowX).toBe(0);

        yield* Effect.promise(() =>
          page.evaluate(() => {
            const banner = document.createElement("div");
            banner.style.cssText = "height:100px;width:150vw";
            document.body.prepend(banner);
          }),
        );
        const movedPage = yield* Audit.layout;

        expect(movedPage.overflowX).toBeGreaterThan(0);

        const supported = yield* Effect.promise(() =>
          page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes("layout-shift")),
        );

        if (engine === "chromium") expect(supported).toBe(true);

        if (supported) {
          expect(initial.stability?.cls).toBe(0);
          expect(movedPage.stability?.cls).toBeGreaterThan(0);
          const sources = movedPage.stability?.shifts.flatMap((shift) => shift.sources);
          const button = sources?.find((source) => source.at === 'button#own "First"');
          expect(button?.to.y).toBe((button?.from.y ?? 0) + 100);
        } else {
          expect(movedPage.stability).toBeNull();
        }

        yield* goto(page, "/empty");
        const fresh = yield* Audit.layout;
        expect(fresh.overflowX).toBe(0);
        expect(fresh.stability).toEqual(initial.stability);
      }).pipe(Effect.provide(Audit.layerPlaywright(page)));
    }),
  );

  it.effect("finds what the Vitest host finds, as the same typed findings", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const findings = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");

        return yield* Audit.run();
      }).pipe(Effect.provide(hosted(page)));

      expect(findings).toEqual([
        new Audit.Edge({
          at: 'button#terms "Terms"',
          pseudo: null,
          wcag: ["1.4.11"],
          part: "control",
          reason: Audit.EdgeReason.cases.LowContrast.make({
            contrast: 1.6730922959950039,
            required: 3,
            edge: "#c8c8c8",
            surface: "#ffffff",
            by: "border",
          }),
          message:
            'button#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
        }),
      ]);
    }),
  );

  // Round keys2: Firefox reported Focus/LowContrast and Thin, and WebKit LowContrast, of the
  // engine's ring on such a button: both compute the ring's color as the text's, white on white.
  it.effect("passes the engine's own ring on a button of an author's fill and text", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const findings = yield* Effect.gen(function* () {
        yield* goto(page, "/own");

        return yield* Audit.run({ level: "strict" });
      }).pipe(Effect.provide(hosted(page)));

      expect(tagsOf(findings).filter(({ rule }) => rule === "Focus")).toEqual([]);
    }),
  );

  // WebKit matches (forced-colors: active) when it is emulated, and paints and computes the
  // author's colors still: State would compare those, and find nothing.
  it.effect.each(["forced-colors-light", "forced-colors-dark"] as const)(
    "reads forced colors in %s, or refuses an engine that does not replace them",
    (variation) =>
      Effect.gen(function* () {
        const page = yield* opened(variation);

        const ran = yield* Effect.gen(function* () {
          yield* goto(page, "/tabs");

          return yield* Audit.run({ rules: ["State"] });
        }).pipe(
          Effect.provide(hosted(page)),
          Effect.map((findings) => ({ findings })),
          Effect.catchTag("AuditError", ({ reason }) => Effect.succeed({ reason })),
        );

        const checked = yield* Audit.checkGroup({
          root: "body",
          items: "[role=tab]",
          axis: "row",
          states: "rest",
          paint: "pixels",
        }).pipe(
          Effect.provide(hosted(page)),
          Effect.match({
            onSuccess: () => undefined,
            onFailure: (failure) =>
              Predicate.isTagged(failure, "AuditError") ? failure.reason._tag : failure._tag,
          }),
        );

        yield* engine === "webkit"
          ? Effect.void
          : Effect.gen(function* () {
              const selection = Audit.run({ rules: ["State"] }).pipe(Effect.provide(hosted(page)));

              for (const id of ["#overview", "#notes"]) {
                yield* Effect.promise(() => page.locator(id).hover());
                expect((yield* selection).map((issue) => issue.at)).toEqual([
                  'button#notes "Notes"',
                ]);
              }

              yield* Effect.promise(() =>
                page.addStyleTag({
                  content:
                    "#notes{background:Highlight!important;color:HighlightText!important;forced-color-adjust:none}",
                }),
              );
              expect(yield* selection).toEqual([]);

              yield* Effect.promise(() =>
                page.setContent(
                  html(`<div id="bar" role="tablist" style="display:flex">
          <span hidden></span><button role="tab" aria-selected="true">One</button><button role="tab" aria-selected="false">Two</button></div>`),
                ),
              );

              const issues = yield* Audit.geometry({
                root: "#bar",
                items: "button",
                axis: "row",
                paint: "pixels",
                distinct: "aria-selected",
                indicator: "span",
                selectionContrast: 1.5,
              }).pipe(Effect.provide(hosted(page)));

              expect(issues.filter(Predicate.isTagged("StateContrast"))).toHaveLength(1);
              yield* Effect.promise(() =>
                page.setContent(
                  html(
                    '<button style="forced-color-adjust:none;background:Highlight;color:Highlight"><span style="color:transparent">Missing</span></button>',
                  ),
                ),
              );

              const standalone = yield* Audit.run({ rules: ["State"] }).pipe(
                Effect.provide(hosted(page)),
              );

              expect(
                standalone.some(
                  (issue) =>
                    Predicate.isTagged(issue, "State") &&
                    Predicate.isTagged(issue.reason, "InvisibleLabel"),
                ),
              ).toBe(true);
            });

        expect(checked).toBe(engine === "webkit" ? "ForcedColorsUnemulated" : undefined);
        expect(ran).toEqual(
          engine === "webkit"
            ? {
                reason: Audit.AuditErrorReason.cases.ForcedColorsUnemulated.make({
                  engine: "WebKit",
                }),
              }
            : {
                findings: [
                  new Audit.State({
                    at: 'button#notes "Notes"',
                    pseudo: null,
                    wcag: ["1.4.1", "1.4.11"],
                    state: 'aria-selected="true"',
                    twin: 'button#overview "Overview"',
                    reason: Audit.StateReason.cases.PaintsAlike.make({}),
                    message:
                      'button#notes "Notes" (aria-selected="true") paints the same as button#overview "Overview" under forced colors, so its state disappears when the system replaces colors (WCAG 1.4.1, 1.4.11). Draw the state in a system color, such as Highlight, or with a border or mark.',
                  }),
                ],
              },
        );
      }),
  );

  it.effect("names the page and what was emulated in AuditFailed", () =>
    Effect.gen(function* () {
      const page = yield* opened("narrow");

      const failed = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");

        return yield* Effect.flip(Audit.check());
      }).pipe(Effect.provide(hosted(page)));

      expect(failed).toBeInstanceOf(Audit.AuditFailed);

      expect(failed instanceof Audit.AuditFailed ? failed.page : undefined).toEqual({
        where: `${origin}/faint`,
        scheme: "light",
        reducedMotion: false,
        forcedColors: false,
        pointer: "fine",
        width: 320,
        height: 640,
      });
      expect(failed.message.split("\n")[0]).toBe(
        `${origin}/faint (light, fine pointer, 320×640px):`,
      );
    }),
  );

  // about:blank is in quirks mode, where Chromium and WebKit stretch the empty body over the
  // window: a box with an area, and still nothing rendered.
  it.effect("refuses a page with nothing rendered, as a 404 answers, and about:blank", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const reasons = yield* Effect.gen(function* () {
        yield* goto(page, "/empty");
        const empty = yield* Effect.flip(Audit.run());
        yield* goto(page, "/missing");
        const missing = yield* Effect.flip(Audit.run());
        yield* Effect.promise(() => page.goto("about:blank"));
        const blank = yield* Effect.flip(Audit.run());

        return [empty.reason, missing.reason, blank.reason];
      }).pipe(Effect.provide(hosted(page)));

      expect(reasons).toEqual([
        Audit.AuditErrorReason.cases.NothingRendered.make({ root: "body" }),
        Audit.AuditErrorReason.cases.NothingRendered.make({ root: "body" }),
        Audit.AuditErrorReason.cases.NothingRendered.make({ root: "body" }),
      ]);
    }),
  );

  it.effect("records motion in a document opened after the layer, and in one after that", () =>
    Effect.gen(function* () {
      const page = yield* opened("reduced-motion");

      const found = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");
        const first = yield* Audit.run();
        yield* goto(page, "/moving");
        yield* Effect.promise(() => page.waitForFunction(moved));

        return { first, second: yield* Audit.run() };
      }).pipe(Effect.provide(hosted(page)));

      expect({ first: tagsOf(found.first), second: tagsOf(found.second) }).toEqual({
        first: [{ rule: "Edge", at: 'button#terms "Terms"' }],
        second: [{ rule: "Motion", at: 'div#panel "Panel"' }],
      });
    }),
  );

  it.effect("records motion in content setContent writes into the open document", () =>
    Effect.gen(function* () {
      const page = yield* opened("reduced-motion");

      const findings = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");
        yield* Effect.promise(() => page.setContent(html(moving)));
        yield* Effect.promise(() => page.waitForFunction(moved));

        return yield* Audit.run();
      }).pipe(Effect.provide(hosted(page)));

      expect(tagsOf(findings)).toEqual([{ rule: "Motion", at: 'div#panel "Panel"' }]);
    }),
  );

  it.effect("refuses a run whose document was drawn before the layer was built", () =>
    Effect.gen(function* () {
      const page = yield* opened("reduced-motion");
      yield* goto(page, "/faint");

      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(hosted(page))));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.MotionUnrecorded.make({ by: "startedLate", at: "div" }),
      );
    }),
  );

  // The screenshot is taken through a callback of the run's evaluate, while the run waits for
  // it in the page: in each engine it returns, and the crop is the viewport where the page was
  // scrolled to.
  it.effect.each(["/halves", "/halves-strict"])(
    "reads the seeded colors in a screenshot taken during the run, at %s",
    (path) =>
      Effect.gen(function* () {
        const page = yield* opened();

        const { findings, scrolled } = yield* Effect.gen(function* () {
          yield* goto(page, path);
          const read = yield* Audit.run({ rules: ["Edge"] });

          return {
            findings: read,
            scrolled: yield* Effect.promise(() => page.evaluate<number>("scrollY")),
          };
        }).pipe(Effect.provide(hosted(page)));

        expect(findings.map(({ reason }) => reason)).toEqual([
          Audit.EdgeReason.cases.Sampled.make({
            contrast: ratio([0x33 / 255, 0x33 / 255, 0x33 / 255, 1], [0, 0, 0, 1]),
            required: 3,
            edge: "#333333",
            backdrop: "#000000",
            over: "div#backdrop",
          }),
        ]);
        expect(scrolled).toBe(0);
      }),
  );

  // The capture is taken straight after the run, which has just scrolled the page back; the
  // screenshot it is held to is taken two frames later, of the page at rest. Chromium drew the
  // card without its shadow in the first frame after the scroll back, in about half of the pages
  // a browser opened after its first, so the test opens several.
  it.effect("captures the page as it shows at rest, after a run that scrolled it away", () =>
    Effect.gen(function* () {
      const captures = yield* Effect.forEach([1, 2, 3, 4], () =>
        Effect.gen(function* () {
          const page = yield* opened();

          return yield* Effect.gen(function* () {
            yield* goto(page, "/carded");
            const taken = yield* Audit.snapshot("carded", { rules: ["Clipped", "Edge"] });
            const captured = (yield* Audit.MemoryArtifacts).get(taken.key)?.pagePng;

            yield* Effect.promise(() =>
              page.evaluate(
                "new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)))",
              ),
            );

            const atRest = yield* Effect.promise(() =>
              page.screenshot({ scale: "css", animations: "disabled" }),
            );

            return {
              captured: Predicate.isNullish(captured) ? "no capture" : sha1(captured),
              atRest: sha1(atRest),
            };
          }).pipe(
            Effect.provide(
              Layer.merge(hosted(page), Audit.layerArtifactsMemory({ capture: "page" })),
            ),
          );
        }),
      );

      expect(captures.map(({ captured }) => captured)).toEqual(
        captures.map(({ atRest }) => atRest),
      );
    }),
  );

  it.effect.each(["light", "dark"] as const)(
    "passes focus rings read whole in pixels, far down, taller than the viewport and oval, in %s",
    (variation) =>
      Effect.gen(function* () {
        const page = yield* opened(variation);

        const findings = yield* Effect.gen(function* () {
          yield* goto(page, "/rings");

          return yield* Audit.run({ rules: ["Focus"] });
        }).pipe(Effect.provide(hosted(page)));

        expect(tagsOf(findings)).toEqual([]);
      }),
  );

  it.effect("refuses a second host for a page one serves, and serves it once that one closed", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      const scope = yield* Scope.make();
      yield* Layer.buildWithScope(Audit.layerPlaywright(page), scope);
      yield* goto(page, "/faint");

      const second = yield* Effect.scoped(
        Layer.build(Audit.layerPlaywright(page, { defaults: [{ level: "AA" }] })),
      ).pipe(Effect.flip);

      yield* Scope.close(scope, Exit.void);

      const findings = yield* Audit.run().pipe(Effect.provide(hosted(page)));

      expect(second.reason).toEqual(
        Audit.AuditErrorReason.cases.SecondHost.make({ host: "playwright" }),
      );
      expect(tagsOf(findings)).toEqual([{ rule: "Edge", at: 'button#terms "Terms"' }]);
    }),
  );

  it.effect("runs under a Content-Security-Policy without 'unsafe-eval'", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const findings = yield* Effect.gen(function* () {
        yield* goto(page, "/strict");

        return yield* Audit.run();
      }).pipe(Effect.provide(hosted(page)));

      expect(tagsOf(findings)).toEqual([{ rule: "Edge", at: 'button#terms "Terms"' }]);
    }),
  );

  it.effect("puts the program in the top document and not in a frame", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const found = yield* Effect.gen(function* () {
        yield* goto(page, "/framed");
        const frames = page.frames().filter((each) => each !== page.mainFrame());

        return {
          frames: frames.length,
          top: yield* programs(page),
          frame: yield* Effect.promise(async () =>
            frames[0]?.evaluate<number>(
              `Object.getOwnPropertySymbols(globalThis).filter((symbol) => symbol.description?.startsWith(${JSON.stringify(keyPrefix)})).length`,
            ),
          ),
        };
      }).pipe(Effect.provide(hosted(page)));

      expect(found.frames).toBe(1);
      expect(found.top).toHaveLength(1);
      expect(found.frame).toBe(0);
    }),
  );

  it.effect("takes the program out of later documents when its scope closes", () =>
    Effect.gen(function* () {
      const page = yield* opened();
      const scope = yield* Scope.make();
      yield* Layer.buildWithScope(Audit.layerPlaywright(page), scope);
      yield* goto(page, "/faint");
      const held = yield* programs(page);
      yield* Scope.close(scope, Exit.void);
      yield* goto(page, "/faint");

      expect({ held, after: yield* programs(page) }).toEqual({
        held: [expect.stringMatching(/^@kutur-kit\/strict-css\/audit@/)],
        after: [],
      });
    }),
  );

  it.effect("refuses a document with no program, and one with another build's, by name", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const refused = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");
        const [key = ""] = yield* programs(page);
        const remove = `delete globalThis[Symbol.for(${JSON.stringify(key)})]`;
        yield* Effect.promise(() => page.evaluate(remove));
        const missing = yield* Effect.flip(Audit.run());
        yield* Effect.promise(() =>
          page.evaluate(
            `globalThis[Symbol.for(${JSON.stringify(`${keyPrefix}0.0.0+other`)})] = {}`,
          ),
        );
        const other = yield* Effect.flip(Audit.run());

        return { key, missing: missing.reason, other: other.reason };
      }).pipe(Effect.provide(hosted(page)));

      expect(refused).toEqual({
        key: refused.key,
        missing: Audit.AuditErrorReason.cases.NotInstalled.make({ host: "playwright" }),
        other: Audit.AuditErrorReason.cases.ScriptMismatch.make({
          host: refused.key.slice(keyPrefix.length),
          page: ["0.0.0+other"],
        }),
      });
      expect(refused.key).toMatch(/^@kutur-kit\/strict-css\/audit@\d+\.\d+\.\d+.*\+[0-9a-f]{16}$/);
    }),
  );

  it.effect("fails with HostFailed when the page closes under a run", () =>
    Effect.gen(function* () {
      const page = yield* opened();

      const error = yield* Effect.gen(function* () {
        yield* goto(page, "/faint");
        yield* Effect.promise(() => page.close());

        return yield* Effect.flip(Audit.run());
      }).pipe(Effect.provide(hosted(page)));

      expect(Audit.AuditErrorReason.guards.HostFailed(error.reason)).toBe(true);
      expect(Audit.AuditErrorReason.guards.HostFailed(error.reason) && error.reason.host).toBe(
        "playwright",
      );
    }),
  );
};

// One engine's tests, under its name. A test file of each engine calls this, so Vitest runs the
// three at once, each in a worker of its own: in one file they ran one after another, and took
// as long as every other test of the package together. The hooks above become the calling
// file's, which starts a server of its own.
export const hosts = (engine: Engine) => {
  describe(engine, () => {
    tests(engine);
  });
};
