// Runs in Node: the Playwright host in Chromium, Firefox and WebKit. The package's bundled script
// (dist/audit-page.js, which `test:browser:built` builds first) goes into each document the page
// opens: by navigation, by `setContent`, under a Content-Security-Policy without 'unsafe-eval',
// and not into a frame. The layer's scope takes it out again, and a page without it, or with
// another build's, is refused by name. The program reads the page's pixels through a screenshot
// that Node takes while the run waits on it in the page.

import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Effect, Exit, Fiber, Layer, Predicate, Scope } from "effect";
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

    // A menu button in plain HTML. Its script places the menu, moves the focus and closes the menu
    // on an Escape that the button or the menu hears. A case replaces one of those steps.
    const popup = (page: Page, { css = "", markup = "", script = "" }) =>
      Effect.promise(() =>
        page.setContent(
          html(`<style>body{margin:0} #bar{display:flex;gap:8px} button,input{outline:none} #menu{position:fixed;inset:0 auto auto 0;margin:0} ${css}</style>
          <main><div id="bar"><button id="actions" aria-haspopup="menu" aria-expanded="false" aria-controls="menu">Actions</button>${markup}</div></main>
          <div id="menu" role="menu" popover="manual"><div id="item" role="menuitem" tabindex="-1">Rename</div></div>
          <script>{
            const { actions, menu, item } = window;
            const below = () => actions.getBoundingClientRect().bottom;
            const at = (top) => { menu.style.top = top + "px"; };
            let place = () => at(Math.min(Math.max(0, below()), innerHeight - menu.offsetHeight));
            let opened = () => {};
            let closed = () => actions.focus({ preventScroll: true });
            const show = () => {
              document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
              menu.style.visibility = "visible";
              menu.showPopover();
              actions.setAttribute("aria-expanded", "true");
              place();
              item.focus({ preventScroll: true });
              opened();
            };
            const hide = () => {
              menu.hidePopover();
              actions.setAttribute("aria-expanded", "false");
              closed();
            };
            let escape = hide;
            actions.onclick = () => (menu.matches(":popover-open") ? hide() : show());
            for (const node of [actions, menu])
              node.addEventListener("keydown", (event) => { if (event.key === "Escape" && menu.matches(":popover-open")) escape(); });
            ${script}
          }</script>`),
        ),
      );

    const actions = { root: "#bar", items: "#actions", axis: "row", report: false } as const;

    // What an audit leaves of its visits: a popup, room to scroll, scroll offsets and the focus.
    const left = (page: Page) =>
      Effect.promise(() =>
        page.evaluate(() => ({
          open: [
            ...document.querySelectorAll("[popover], dialog, [role=dialog], [role=listbox]"),
          ].flatMap((node) => (node.checkVisibility() ? [node.id] : [])),
          room: document.querySelectorAll("[data-kutur-audit-room]").length,
          scrolled: [...document.querySelectorAll("*")].flatMap((node) =>
            node.scrollTop === 0 ? [] : [`${node.localName} ${node.scrollTop}`],
          ),
          focus: document.activeElement?.localName,
        })),
      );

    const untouched = { open: [], room: 0, scrolled: [], focus: "body" };

    const away = ", with the trigger scrolled out";

    // Hides the menu some frames after it was placed, as a component does that observes its trigger.
    const hidesWithTrigger = `
      const hides = (frames) => requestAnimationFrame(() => {
        if (frames > 0) hides(frames - 1);
        else if (below() < 0) menu.style.visibility = "hidden";
      });
      opened = () => hides(4);`;

    // A text field that keeps the focus and names its active option.
    const combobox = (
      css: string,
      list = `<div id="list" role="listbox" hidden><div id="option" role="option" aria-selected="true">Plum</div></div>`,
    ) => ({
      items: "#field",
      css,
      markup: `<input id="field" role="combobox" aria-expanded="false" aria-controls="list" aria-activedescendant="option" aria-label="Fruit">${list}`,
      script: `
        const { field, list } = window;
        const expand = (open) => {
          list.hidden = !open;
          field.setAttribute("aria-expanded", String(open));
        };
        field.onkeydown = ({ key }) => {
          if (key === "ArrowDown") {
            document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
            expand(true);
          }
          if (key === "Escape") expand(false);
        };`,
    });

    const staleCombobox = {
      ...combobox("#list{position:fixed;top:-500px}"),
      script: `
        const { field, list } = window;
        field.onkeydown = ({ key }) => {
          if (key === "ArrowDown") document.body.dataset.opened = 1;
          list.hidden = key !== "ArrowDown";
        };`,
    };

    // A dialog that waits beside the window while it is closed. Its trigger names it nowhere, and
    // the focus moves into it.
    const drawer = ({ tag = "div", hides = "", shows = "" } = {}) => ({
      css: `#drawer{display:block;position:fixed;inset:0 0 0 auto;width:300px;margin:0;translate:100% 0} #drawer.on{translate:0}`,
      markup: `<${tag} id="drawer" role="dialog"><button id="done">Done</button></${tag}>`,
      script: `
        const { drawer, done } = window;
        const slide = (open) => {
          drawer.classList.toggle("on", open);
          if (open) { ${shows} } else { ${hides} }
          actions.setAttribute("aria-expanded", String(open));
        };
        slide(false);
        actions.removeAttribute("aria-controls");
        actions.onclick = ({ detail }) => {
          if (detail !== 0) return;
          document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
          slide(true);
          done.focus();
        };
        document.addEventListener("keydown", ({ key }) => {
          if (key !== "Escape" || !drawer.matches(".on")) return;
          slide(false);
          actions.focus({ preventScroll: true });
        });`,
    });

    const inertDrawer = drawer({ hides: "drawer.inert = true;", shows: "drawer.inert = false;" });

    // A list that its trigger names and states nothing of. `focusing` moves the focus into it.
    const unstated = (key: string, focusing = "") => `
      const { trigger, list } = window;
      trigger.onkeydown = ({ key }) => {
        if (key !== "${key}") return;
        document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
        list.hidden = false;
        ${focusing}
      };
      document.addEventListener("keydown", ({ key }) => {
        if (key !== "Escape" || list.hidden) return;
        list.hidden = true;
        trigger.focus();
      });`;

    // What the focus shows beside the menu, and a blur hides unless it `stays`.
    const hinted = (shown: string, stays = false) => `
      const hint = ${shown};
      actions.onfocus = () => hint.showPopover();
      ${stays ? "" : "actions.onblur = () => hint.hidePopover();"}`;

    // A tooltip component: the popover is in one shadow root, the tooltip in another and the text
    // in the page.
    const slottedHint = `(() => {
        const tip = document.createElement("x-tip");
        tip.attachShadow({ mode: "open" }).innerHTML = "<x-box><div role='tooltip'><slot></slot></div></x-box>";
        const box = tip.shadowRoot.firstElementChild;
        box.attachShadow({ mode: "open" }).innerHTML = "<style>i{width:4px}</style><div popover='manual'><slot></slot><i></i></div>";
        tip.textContent = "Hint";
        document.body.append(tip);
        return box.shadowRoot.querySelector("[popover]");
      })()`;

    // A header that hides when the page scrolls down and comes back when it scrolls up.
    const header = (css: string, turn = "") => ({
      css: `body{height:3000px} main{position:fixed;inset:0 0 auto} ${css}`,
      script: `
        const main = document.querySelector("main");
        let last = 0;
        addEventListener("scroll", () => {
          const isOff = scrollY > last;
          last = scrollY;
          const turn = () => main.classList.toggle("off", isOff);
          ${turn === "" ? "turn();" : turn}
        });`,
    });

    // A page that moves back while a dialog beside it is open.
    const receding = (transition: string) => ({
      css: `main{transition:${transition}} main.off{scale:0.9;transition:none}`,
      script: `
        const main = document.querySelector("main");
        // The last visit alone, so that the page is where it was when that visit begins.
        opened = () => main.classList.toggle("off", document.body.dataset.opened === "2");
        closed = () => {
          main.classList.remove("off");
          actions.focus({ preventScroll: true });
        };`,
    });

    const clipped =
      "#box{position:relative;height:30px;overflow:hidden} #list{position:absolute;top:40px}";

    const cases: ReadonlyArray<{
      readonly name: string;
      readonly items?: string;
      readonly css?: string;
      readonly markup?: string;
      readonly script?: string;
      /** How often the popup opened: a finding ends the visit. */
      readonly times: number;
      readonly findings: ReadonlyArray<string>;
      /** What the page draws at rest. */
      readonly open?: ReadonlyArray<string>;
    }> = [
      { name: "a menu kept in the window", times: 2, findings: [] },
      {
        name: "a menu that follows its trigger out of the window",
        script: "place = () => at(below());",
        times: 2,
        findings: [`PopupVisibility: Enter opens div#menu inside the window${away}`],
      },
      {
        name: "a menu hidden with its trigger, and the focus it held",
        script: hidesWithTrigger,
        times: 2,
        findings: [
          `PopupVisibility: Enter opens div#menu visibly${away}`,
          `KeyboardNavigation: Enter keeps the focus on a drawn element${away}`,
        ],
      },
      {
        name: "a menu that opens with the focus on nothing",
        script: "opened = () => item.blur();",
        times: 1,
        findings: ["KeyboardNavigation: Enter keeps the focus on a drawn element"],
      },
      {
        name: "a menu that closes with the focus on nothing",
        script: "closed = () => document.activeElement.blur();",
        times: 1,
        findings: ["KeyboardNavigation: Escape keeps the focus on a drawn element"],
      },
      {
        name: "a list in the window, whose field out of it keeps the focus",
        ...combobox("#list{position:fixed;top:0}"),
        times: 2,
        findings: [],
      },
      {
        name: "a hidden list, whose field keeps the focus",
        ...combobox("#list{position:fixed;top:0;visibility:hidden}"),
        times: 1,
        findings: ["PopupVisibility: ArrowDown opens div#list visibly"],
      },
      {
        name: "a native popover, placed out of the window, that states no aria-expanded",
        items: "#native",
        css: "#tip{inset:auto;top:-400px}",
        markup: `<button id="native" popovertarget="tip">Tip</button><div id="tip" popover>Tip</div>`,
        script: `window.tip.onbeforetoggle = ({ newState }) => { if (newState === "open") document.body.dataset.opened = 1; };`,
        times: 1,
        findings: ["PopupVisibility: Enter opens div#tip inside the window"],
      },
      {
        name: "a native popover that is open and hidden, and states no aria-expanded",
        items: "#native",
        css: "#tip{visibility:hidden}",
        markup: `<button id="native" popovertarget="tip">Tip</button><div id="tip" popover>Tip</div>`,
        script: `window.tip.onbeforetoggle = ({ newState }) => { if (newState === "open") document.body.dataset.opened = 1; };`,
        times: 1,
        findings: ["PopupVisibility: Enter opens div#tip visibly"],
      },
      {
        name: "a menu under a trigger below the fold, which the focus brings to the middle",
        css: "main{padding:1500px 0 100vh}",
        script: "place = () => at(Math.max(0, below()));",
        times: 2,
        findings: [],
      },
      {
        name: "a menu out of the window, on a page with the focus in another dialog",
        markup: `<div id="beside" role="dialog"><input id="other" aria-label="Other"></div>`,
        script: `actions.removeAttribute("aria-controls");
          opened = () => actions.setAttribute("aria-controls", "menu");
          closed = () => {
            actions.removeAttribute("aria-controls");
            actions.focus({ preventScroll: true });
          };
          place = () => at(-900);
          window.other.focus();`,
        times: 1,
        findings: ["PopupVisibility: Enter opens div#menu inside the window"],
        open: ["beside"],
      },
      {
        name: "a menu that starts at the bottom edge of the window, where its trigger is",
        css: "main{padding:690px 0 2000px}",
        script: "place = () => at(Math.max(0, below() + 12));",
        times: 1,
        findings: ["PopupVisibility: Enter opens div#menu inside the window"],
      },
      {
        name: "a menu beside a grid that hovering scrolls into the window",
        css: "main{padding:1500px 0 100vh}",
        markup: `<div id="grid" role="grid">Cells</div>`,
        times: 2,
        findings: [],
      },
      {
        name: "a menu beside a popover that is open and hidden",
        css: "#hidden{visibility:hidden}",
        markup: `<div id="hidden" popover="manual">Hidden</div>`,
        script: "window.hidden.showPopover();",
        times: 2,
        findings: [],
        open: ["hidden"],
      },
      {
        name: "a drawer that waits beside the window and is inert",
        ...inertDrawer,
        times: 2,
        findings: [],
        open: ["drawer"],
      },
      {
        name: "a drawn dialog that waits beside the window and that the browser holds closed",
        ...drawer({ tag: "dialog", hides: "drawer.close();", shows: "drawer.show();" }),
        times: 2,
        findings: [],
        open: ["drawer"],
      },
      {
        name: "a list that a box clips away, whose field states no aria-expanded",
        items: "#trigger",
        css: clipped,
        markup: `<div id="box"><input id="trigger" role="combobox" aria-controls="list" aria-label="Fruit"><div id="list" role="listbox" hidden>Plum</div></div>`,
        script: unstated("ArrowDown"),
        times: 1,
        findings: ["PopupVisibility: ArrowDown opens div#list inside the window"],
      },
      {
        name: "a list that a box clips away with the focus, whose button states no aria-expanded",
        items: "#trigger",
        css: clipped,
        markup: `<div id="box"><button id="trigger" aria-haspopup="listbox" aria-controls="list">Fruit</button><div id="list" role="listbox" tabindex="-1" hidden>Plum</div></div>`,
        script: unstated("Enter", "list.focus({ preventScroll: true });"),
        times: 1,
        findings: ["PopupVisibility: Enter opens div#list inside the window"],
      },
      {
        name: "a list that waits in a box collapsed to nothing",
        items: "#trigger",
        css: "#box{position:fixed;top:0;height:0;overflow:hidden} #box.on{height:auto} #list{position:relative}",
        markup: `<input id="trigger" role="combobox" aria-controls="list" aria-label="Fruit"><div id="box"><div id="list" role="listbox">Plum</div></div>`,
        script: `
          const { trigger, box } = window;
          trigger.onkeydown = ({ key }) => {
            if (key === "ArrowDown") document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
            box.classList.toggle("on", key === "ArrowDown");
          };`,
        times: 2,
        findings: [],
        open: ["list"],
      },
      {
        name: "a list out of the window whose place leaves the collapsed box around it",
        items: "#trigger",
        css: "body{height:0;overflow:hidden} #box{height:0;overflow:hidden} #list{position:absolute;top:-500px}",
        markup: `<input id="trigger" role="combobox" aria-controls="list" aria-label="Fruit"><div id="box"><div id="list" role="listbox" hidden>Plum</div></div>`,
        script: unstated("ArrowDown"),
        times: 1,
        findings: ["PopupVisibility: ArrowDown opens div#list inside the window"],
      },
      {
        name: "a menu beside a tooltip that hovering leaves open",
        markup: `<div id="tip" popover="manual" role="tooltip">Tip</div>`,
        script: "actions.onmouseenter = () => window.tip.showPopover();",
        times: 2,
        findings: [],
        open: ["tip"],
      },
      {
        name: "a menu out of the window beside a tooltip in a popover that the focus shows",
        markup: `<div id="hint" popover="manual"><div role="tooltip">Hint</div></div>`,
        script: `${hinted("window.hint")} place = () => at(-900);`,
        times: 1,
        findings: ["PopupVisibility: Enter opens div#menu inside the window"],
      },
      {
        name: "a menu out of the window beside a tooltip in shadow roots that the focus shows",
        script: `${hinted(slottedHint)} place = () => at(-900);`,
        times: 1,
        findings: ["PopupVisibility: Enter opens div#menu inside the window"],
      },
      {
        name: "a menu beside a tooltip in a popover that the focus leaves open",
        markup: `<div id="hint" popover="manual"><div role="tooltip">Hint</div></div>`,
        script: hinted("window.hint", true),
        times: 2,
        findings: [],
        open: ["hint"],
      },
      {
        name: "a menu beside a tooltip in shadow roots that the focus leaves open",
        script: hinted(slottedHint, true),
        times: 2,
        findings: [],
      },
      {
        name: "a menu beside a popover that describes its trigger and that the focus leaves open",
        markup: `<div id="hint" popover="manual">Hint</div>`,
        script: `actions.setAttribute("aria-describedby", "hint"); ${hinted("window.hint", true)}`,
        times: 2,
        findings: [],
        open: ["hint"],
      },
      {
        name: "a menu found by the focus, taller than the window and faded in late",
        css: "#item{height:300vh}",
        script: `actions.removeAttribute("aria-controls");
          opened = () => menu.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 50, delay: 250, fill: "backwards" });`,
        times: 2,
        findings: [],
      },
      {
        name: "an empty list beside the text that says so",
        ...combobox(
          "#around{position:fixed;top:0}",
          `<div id="around"><div id="list" role="listbox" hidden></div>No fruit</div>`,
        ),
        times: 2,
        findings: [],
      },
      {
        name: "a list without a box of its own",
        ...combobox("#list:not([hidden]){display:contents} #option{position:fixed;top:0}"),
        times: 2,
        findings: [],
      },
      {
        name: "a menu out of the window that hears Escape on itself alone",
        script: `place = () => at(below()); escape = () => { if (item.matches(":focus")) hide(); };`,
        times: 2,
        findings: [`PopupVisibility: Enter opens div#menu inside the window${away}`],
      },
      {
        name: "a menu whose trigger always states aria-expanded=false",
        script: `opened = () => actions.setAttribute("aria-expanded", "false");`,
        times: 2,
        findings: [],
      },
      {
        name: "a list out of the window whose field always states aria-expanded=false",
        ...staleCombobox,
        times: 1,
        findings: ["PopupVisibility: ArrowDown opens div#list inside the window"],
      },
      {
        name: "a list out of the window that the focus opens and leaves open",
        ...combobox("#list{position:fixed;top:-500px}"),
        script: `${combobox("").script} field.onfocus = () => expand(true);`,
        times: 1,
        findings: ["PopupVisibility: ArrowDown opens div#list inside the window"],
      },
      {
        name: "a list without an option until the key, whose empty box is always drawn",
        ...combobox("#list{position:fixed;top:0}"),
        script: `
          const { field, list, option } = window;
          list.hidden = false;
          option.remove();
          field.onkeydown = ({ key }) => {
            if (key === "ArrowDown") {
              document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
              list.append(option);
            }
            if (key === "Escape") option.remove();
            field.setAttribute("aria-expanded", String(option.isConnected));
          };`,
        times: 2,
        findings: [],
        open: ["list"],
      },
      {
        name: "a modal dialog that puts the focus into a shadow root",
        items: "#ask",
        markup: `<button id="ask" aria-haspopup="dialog">Ask</button><dialog id="question"><x-field></x-field></dialog>`,
        script: `
          customElements.define("x-field", class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: "open" }).innerHTML = "<input aria-label='Name'>";
            }
          });
          window.ask.onclick = () => {
            document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
            window.question.showModal();
          };`,
        times: 2,
        findings: [],
      },
      {
        name: "a menu mounted some time after its trigger states that it is open",
        script: `
          menu.remove();
          closed = () => {
            menu.remove();
            actions.focus({ preventScroll: true });
          };
          actions.onclick = () => {
            actions.setAttribute("aria-expanded", "true");
            setTimeout(() => {
              document.body.append(menu);
              show();
            }, 300);
          };`,
        times: 2,
        findings: [],
      },
      {
        name: "a list shown some time after its field states that it is open",
        ...combobox("#list{position:fixed;top:0}"),
        script: `
          const { field, list } = window;
          field.onkeydown = ({ key }) => {
            if (key === "ArrowDown") {
              document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
              setTimeout(() => { list.hidden = false; }, 300);
            }
            if (key === "Escape") list.hidden = true;
            field.setAttribute("aria-expanded", String(key === "ArrowDown"));
          };`,
        times: 2,
        findings: [],
      },
      {
        name: "a menu that closes on scroll, on a page that scrolls smoothly",
        css: "html{scroll-behavior:smooth} main{padding:3000px 0 200vh}",
        script: `addEventListener("scroll", () => { if (menu.matches(":popover-open")) hide(); });`,
        times: 2,
        findings: [],
      },
      {
        name: "a list inserted before a field that has no id",
        items: "[role=combobox]",
        css: "#list{position:fixed;top:0}",
        markup: `<input role="combobox" aria-expanded="false" aria-controls="list" aria-label="Fruit">`,
        script: `
          const field = document.querySelector("[role=combobox]");
          const list = document.createElement("div");
          list.id = "list";
          list.role = "listbox";
          list.textContent = "Plum";
          field.onkeydown = ({ key }) => {
            if (key === "ArrowDown") {
              document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
              field.before(list);
            }
            if (key === "Escape") list.remove();
            field.setAttribute("aria-expanded", String(list.isConnected));
          };`,
        times: 2,
        findings: [],
      },
      {
        name: "a menu of a header that slides away on scroll",
        ...header("main{transition:transform 200ms} main.off{transform:translateY(-100%)}"),
        times: 2,
        findings: [],
      },
      {
        name: "a menu of a header that comes back some time after the scroll",
        ...header("main.off{transform:translateY(-100%)}", "setTimeout(turn, 300);"),
        times: 2,
        findings: [],
      },
      {
        name: "a menu placed once under a header that slides away for a second",
        ...header(
          "main{padding-top:100px;transition:transform 1s linear} main.off{transform:translateY(-400px)}",
        ),
        script: `${header("").script} place = () => at(below());`,
        times: 2,
        findings: [`PopupVisibility: Enter opens div#menu inside the window${away}`],
      },
      {
        name: "a menu that leaves the page behind it to scale back",
        ...receding("scale 300ms"),
        times: 2,
        findings: [],
      },
      {
        name: "a menu that leaves the page behind it to scale back after more than a second",
        ...receding("scale 300ms 1200ms"),
        times: 2,
        findings: [],
      },
      {
        name: "a menu that its trigger does not name, inside a dialog that stays open beside it",
        markup: `<div id="beside" role="dialog">Beside</div>`,
        script: `actions.removeAttribute("aria-controls"); window.beside.append(menu);`,
        times: 2,
        findings: [],
        open: ["beside"],
      },
      {
        name: "a dialog that shows in part, with the focus in a grid out of the window",
        items: "#ask",
        css: "#dates{position:fixed;top:600px} h2{height:200px;margin:0}",
        markup: `<button id="ask" aria-haspopup="dialog">Ask</button><div id="dates" role="dialog" hidden><h2>May</h2><div id="days" role="grid" tabindex="-1">1</div></div>`,
        script: `
          const { ask, dates, days } = window;
          ask.onclick = () => {
            document.body.dataset.opened = Number(document.body.dataset.opened ?? 0) + 1;
            dates.hidden = false;
            days.focus();
          };
          dates.onkeydown = ({ key }) => {
            if (key !== "Escape") return;
            dates.hidden = true;
            ask.focus({ preventScroll: true });
          };`,
        times: 2,
        findings: [],
      },
      {
        name: "a trigger drawn anew with its id when its menu opens",
        script: `opened = () => {
          const drawn = actions.cloneNode(true);
          actions.replaceWith(drawn);
          closed = () => {
            drawn.replaceWith(actions);
            actions.focus({ preventScroll: true });
          };
        };`,
        times: 2,
        findings: [],
      },
    ];

    it.effect.each(cases)("reads the popup an item opens by its key: $name", (each) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* popup(page, each);

        const found = yield* Audit.interactions(page, {
          ...actions,
          items: each.items ?? "#actions",
        }).pipe(Effect.provide(hosted(page)));

        expect(found.map((issue) => `${issue._tag}: ${issue.property}`)).toEqual(each.findings);
        expect(yield* Effect.promise(() => page.locator("body").getAttribute("data-opened"))).toBe(
          String(each.times),
        );
        // The states that follow scroll the item into view.
        const { scrolled: _, ...after } = yield* left(page);
        expect(after).toEqual({ open: each.open ?? [], room: 0, focus: "body" });
      }),
    );

    it.effect.each([
      {
        name: "no key opens the popup",
        script: "actions.onclick = null;",
        message: "#actions did not open its popup on Enter",
      },
      {
        name: "the key opens a popup that nothing tells of",
        script: `actions.removeAttribute("aria-controls");
          opened = () => {
            actions.removeAttribute("aria-expanded");
            actions.focus();
          };`,
        message: "#actions did not open its popup on Enter",
      },
      {
        name: "Escape does not close the popup",
        script: "escape = () => {};",
        message: "#actions did not close its popup on Escape",
        open: ["menu"],
      },
      {
        name: "Escape leaves the popup drawn and states that it closed",
        script: `escape = () => { actions.setAttribute("aria-expanded", "false"); closed(); };`,
        message: "#actions did not close its popup on Escape",
        open: ["menu"],
      },
      {
        name: "Escape takes the focus out of a popup that nothing else names, and leaves it drawn",
        script: `actions.removeAttribute("aria-controls");
          escape = () => { actions.setAttribute("aria-expanded", "false"); closed(); };`,
        message: "#actions did not close its popup on Escape",
        open: ["menu"],
      },
      {
        name: "nothing names the open popup",
        script: `actions.removeAttribute("aria-controls"); opened = () => actions.focus();`,
        message: `#actions states aria-expanded="true" after Enter and names no popup in the page`,
      },
      {
        name: "the trigger names only the element around it",
        script: `actions.removeAttribute("aria-controls");
          actions.parentElement.id = "around";
          actions.onclick = () => {
            actions.setAttribute("aria-controls", "around");
            actions.setAttribute("aria-expanded", "true");
          };`,
        root: "main",
        message: "or only an element around itself",
      },
      {
        name: "Escape does not close a popup that the focus opened before the key",
        script: `actions.onfocus = () => {
            menu.showPopover();
            actions.setAttribute("aria-expanded", "true");
          };
          escape = () => {};`,
        message: "#actions did not close its popup on Escape",
        open: ["menu"],
      },
      {
        name: "Escape does not close another popup that the focus opened before the key",
        markup: `<div id="card" popover="manual">Card</div>`,
        script: hinted("window.card", true),
        message: "#actions did not close on Escape each popup that its focus or key opened",
        open: ["card"],
      },
      {
        name: "the focus opens the popup and moves into it",
        script: "actions.onfocus = show; closed = () => {};",
        message: "#actions did not keep the focus before the key",
      },
      {
        name: "the trigger is an element that takes no focus",
        script: `actions.outerHTML = '<div id="actions" role="combobox" aria-expanded="false">Fruit</div>';`,
        message: "#actions did not keep the focus before the key",
      },
      {
        name: "the trigger loses the focus when the page scrolls",
        script: 'addEventListener("scroll", () => actions.blur());',
        message: "#actions did not keep the focus when the page scrolled",
      },
      {
        name: "Escape does not close the popup that the mouse button opened",
        script: `let hasPressed = false;
          actions.onmousedown = () => { hasPressed = true; show(); };
          escape = () => { if (!hasPressed) hide(); };`,
        message: "#actions did not close on Escape the popup that the mouse or focus opened",
        open: ["menu"],
      },
      {
        name: "a closed drawer beside the window is neither hidden nor inert",
        ...drawer(),
        message:
          "#actions did not close its popup on Escape. A closed popup that is still drawn counts as open unless it is inert",
        open: ["drawer"],
      },
      {
        name: "the mouse button opens such a drawer, which has aria-hidden while it is closed",
        ...drawer(),
        script: `${drawer({ hides: `drawer.ariaHidden = "true";`, shows: `drawer.ariaHidden = "false";` }).script}
          actions.tabIndex = -1;
          actions.onmousedown = () => slide(true);`,
        message: "#actions did not close on Escape the popup that the mouse or focus opened",
        open: ["drawer"],
      },
      {
        name: "the popup moves for longer than the audit waits",
        script: "opened = () => item.animate([{ opacity: 0.5 }, { opacity: 1 }], 20000);",
        message: "The popup of #actions could not be read after Enter",
      },
      {
        name: "the popup sets the group in motion for good",
        script: `closed = () => {
            actions.focus({ preventScroll: true });
            actions.animate([{ translate: "0" }, { translate: "0 9px" }], { duration: 400, iterations: Infinity });
          };`,
        message: "The group of #actions still moves after 5 seconds",
      },
      {
        name: "the key removes the trigger",
        script: "opened = () => actions.remove();",
        message: "The popup of #actions could not be read after Enter",
      },
    ])(
      "fails as an unreachable state where $name",
      ({ message, root = "#bar", open = [], ...content }) =>
        Effect.gen(function* () {
          const page = yield* opened();

          const check = Audit.checkInteractions(page, { ...actions, root }).pipe(
            Effect.provide(hosted(page)),
          );

          yield* popup(page, content);
          const error = yield* rejected(check, message);
          expect(error._tag).toBe("AuditError");
          expect(error.message).toContain(message);
          expect(yield* left(page)).toEqual({ ...untouched, open });
          yield* popup(page, {});
          yield* check;
        }),
    );

    it.effect("fails as an unreachable state where the key opens another document", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* popup(page, {
          script: `actions.onclick = () => { location.href = "${origin}/own"; };`,
        });

        const error = yield* rejected(
          Audit.checkInteractions(page, actions).pipe(Effect.provide(hosted(page))),
          "a trigger that navigates",
        );

        expect(error.message).toContain("The popup of #actions could not be read after Enter");
      }),
    );

    it.effect.each([
      // `times` counts the visits by key and the states that open the popup.
      { name: "the mouse button", script: "actions.onmousedown = show;", times: 3 },
      {
        name: "the mouse button, on a trigger out of the tab order,",
        script: "actions.tabIndex = -1; actions.onmousedown = show;",
        times: 1,
        observed: { status: "skipped", reason: "The trigger is out of the tab order" },
      },
      {
        name: "the mouse button, on a trigger that does not name it,",
        script: `actions.removeAttribute("aria-controls");
          opened = () => actions.removeAttribute("aria-expanded");
          actions.onmousedown = show;`,
        times: 3,
      },
      {
        name: "the mouse button, some time after its trigger states that it is open,",
        script: `actions.onmousedown = () => {
            actions.setAttribute("aria-expanded", "true");
            setTimeout(show, 300);
          };`,
        times: 3,
      },
      {
        name: "the mouse button, as a modal dialog that the trigger does not name,",
        script: `actions.removeAttribute("aria-controls");
          actions.removeAttribute("aria-expanded");
          const dialog = document.createElement("dialog");
          dialog.innerHTML = "<button>Done</button>";
          dialog.id = "dialog";
          document.body.append(dialog);
          actions.onclick = ({ detail }) => { if (detail === 0) dialog.showModal(); };
          actions.onmousedown = () => dialog.showModal();
          dialog.ontoggle = menu.ontoggle;`,
        times: 3,
        // Its backdrop covers the items while the mouse button is down.
        group: { containment: false, focusObscured: false, hitOwnership: false },
      },
      {
        name: "the mouse button, as an inert drawer that the trigger does not name,",
        css: inertDrawer.css,
        markup: inertDrawer.markup,
        script: `${inertDrawer.script}
          actions.tabIndex = -1;
          actions.onmousedown = () => {
            menu.ontoggle({ newState: "open" });
            slide(true);
            actions.removeAttribute("aria-expanded");
          };`,
        times: 1,
        open: ["drawer"],
        observed: { status: "skipped", reason: "The trigger is out of the tab order" },
      },
      {
        name: "the mouse button, as a popover of buttons with tooltips that the trigger does not name,",
        markup: `<div id="panel" popover="manual"><button aria-label="Bold"></button><div role="tooltip" hidden>Bold</div></div>`,
        script: `actions.removeAttribute("aria-controls");
          actions.tabIndex = -1;
          const { panel } = window;
          panel.ontoggle = menu.ontoggle;
          actions.onmousedown = () => panel.showPopover();
          document.addEventListener("keydown", ({ key }) => { if (key === "Escape") panel.hidePopover(); });`,
        times: 1,
        observed: { status: "skipped", reason: "The trigger is out of the tab order" },
      },
      {
        name: "the focus, beside the one the trigger names,",
        markup: `<div id="card" popover="manual">Card</div>`,
        script: `const { card } = window;
          card.ontoggle = menu.ontoggle;
          actions.onfocus = () => card.showPopover();
          document.addEventListener("keydown", ({ key }) => { if (key === "Escape" && !menu.matches(":popover-open")) card.hidePopover(); });`,
        // The menu and the card of two visits by key, and the card of two states.
        times: engine === "webkit" ? 5 : 6,
      },
      { name: "the mouse over it", script: "actions.onmouseenter = show;", times: 4 },
      {
        name: "the mouse over it, on a page with the focus in another dialog,",
        script: `const beside = document.createElement("div");
          beside.id = "beside";
          beside.role = "dialog";
          beside.innerHTML = "<input aria-label='Other'>";
          document.body.append(beside);
          actions.removeAttribute("aria-controls");
          actions.tabIndex = -1;
          actions.onmouseenter = show;
          beside.firstElementChild.focus();`,
        times: 2,
        open: ["beside"],
        observed: { status: "skipped", reason: "The trigger is out of the tab order" },
      },
      {
        name: "the focus",
        script: `actions.onfocus = () => {
          if (!menu.matches(":popover-open")) menu.showPopover();
          place();
          actions.setAttribute("aria-expanded", "true");
        };`,
        // A press on a button does not focus it in WebKit.
        times: engine === "webkit" ? 2 : 3,
        observed: { status: "skipped", reason: "The focus opens the popup before the key" },
      },
    ])(
      "closes a popup that $name opens before it reads the next item",
      ({
        css = "",
        markup = "",
        script,
        times,
        group = {},
        open = [],
        observed = { status: "checked" },
      }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* popup(page, {
            css,
            markup: `<button id="next">Next</button>${markup}`,
            // A press with the mouse is no click by key.
            script: `actions.onclick = ({ detail }) => { if (detail === 0) show(); };
              let toggled = 0;
              menu.ontoggle = ({ newState }) => { if (newState === "open") document.body.dataset.toggled = ++toggled; };
              window.next.onmouseenter = () => { document.body.dataset.next = document.querySelector(":popover-open, :modal, .on") ? "under a popup" : "alone"; };
              ${script}`,
          });

          const { observations } = yield* Audit.auditGroup({
            ...actions,
            ...group,
            items: "#bar > button",
            states: "all",
          }).pipe(Effect.provide(hosted(page)));

          expect(observations.find(({ input }) => input === "Enter")).toMatchObject(observed);
          expect(yield* Effect.promise(() => page.locator("body").getAttribute("data-next"))).toBe(
            "alone",
          );
          const { scrolled: _, ...after } = yield* left(page);
          expect(after).toEqual({ open, room: 0, focus: "body" });
          expect(
            yield* Effect.promise(() => page.locator("body").getAttribute("data-toggled")),
          ).toBe(String(times));
        }),
    );

    it.effect("presses keys on the items that declare a popup, and needs a keyboard for them", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* popup(page, {
          markup: `<button id="plain">Plain</button><button id="more" aria-expanded="false">More</button><button id="no" aria-haspopup="false">No</button><button id="shut" popovertarget="menu" popovertargetaction="hide">Shut</button><select id="native" aria-haspopup="listbox" aria-label="Size" onmousedown="event.preventDefault()"><option>Small</option></select><input id="field" role="combobox" aria-expanded="false" aria-label="Fruit" value="Plum">`,
          script: `document.body.dataset.keys = ""; document.addEventListener("keydown", ({ key, target }) => { document.body.dataset.keys += target.id + " " + key + "\\n"; }, true);`,
        });

        const group = { ...actions, items: "button, select, input", states: "all" } as const;
        const audit = yield* Audit.auditGroup(group).pipe(Effect.provide(hosted(page)));

        expect(
          yield* Effect.promise(() =>
            page.evaluate(() => [
              document.body.dataset["keys"]?.trim().split("\n"),
              document.querySelector("input")?.value,
            ]),
          ),
        ).toEqual([
          ["actions Enter", "item Escape", "actions Enter", "item Escape", "field ArrowDown"],
          "Plum",
        ]);
        expect(audit.observations.filter(({ input }) => input === "ArrowDown")).toEqual([
          {
            target: "#field",
            input: "ArrowDown",
            status: "skipped",
            reason: "The key opened no popup",
          },
        ]);

        const driver = { locator: page.locator.bind(page), mouse: page.mouse };

        const drive = (items: string) =>
          Audit.checkInteractions(driver, { ...actions, items }).pipe(Effect.provide(hosted(page)));

        yield* drive("#plain");
        expect((yield* Effect.flip(drive("#actions"))).message).toContain("keyboard.press");
      }),
    );

    it.effect("records the triggers it could not read, or not scroll out of the window", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const run = { target: "#actions", input: "Enter" };
        const checked = { ...run, status: "checked" };
        const skipped = (reason: string) => ({ ...run, status: "skipped", reason });

        // Draws the bar in a box of a shadow root.
        const slotted = (role: string, script: string) => `
          const shell = document.createElement("div");
          shell.attachShadow({ mode: "open" }).innerHTML = "<div role='${role}'><slot></slot></div>";
          const box = shell.shadowRoot.firstElementChild;
          document.querySelector("main").append(shell);
          shell.append(window.bar);
          ${script}`;

        const held = [checked, skipped("Nothing scrolls the trigger out of the window")];

        for (const [change, expected, open] of [
          [{}, [checked, checked], []],
          [{ css: "#bar{position:fixed}" }, held, []],
          [{ css: "html{overflow:hidden}" }, held, []],
          [
            {
              css: "html{overflow:hidden} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300px}",
            },
            [checked, checked],
            [],
          ],
          [{ script: "show();" }, [skipped("The popup is open before the key")], ["menu"]],
          [
            {
              markup: `<div id="card" popover="manual">Card</div>`,
              script: `actions.removeAttribute("aria-controls"); ${hinted("window.card")}`,
            },
            [skipped("The focus opens a popup before the key, and the trigger names none")],
            [],
          ],
          [
            { script: "actions.tabIndex = -1;" },
            [skipped("The trigger is out of the tab order")],
            [],
          ],
          [
            {
              script: `actions.tabIndex = -1; actions.parentElement.setAttribute("role", "toolbar");`,
            },
            [checked, checked],
            [],
          ],
          ...["change();", "requestAnimationFrame(change);", "setTimeout(change, 20);"].map(
            (render) =>
              [
                {
                  css: "main{height:3000px} #bar{height:30px}",
                  // A list that draws the rows in and near the window alone.
                  script: `const row = actions.parentElement;
                    const change = () => {
                      const { bottom } = row.getBoundingClientRect();
                      if (bottom < -100) actions.remove();
                      else if (!actions.isConnected) row.append(actions);
                    };
                    addEventListener("scroll", () => { ${render} });`,
                },
                [
                  checked,
                  skipped("The page removes the trigger when it scrolls out of the window"),
                ],
                [],
              ] as const,
          ),
          [
            {
              script: `actions.parentElement.setAttribute("role", "menu"); actions.onmouseenter = show;`,
            },
            [skipped("The trigger is inside an open menu")],
            ["menu"],
          ],
          [
            { script: slotted("menu", `box.popover = "auto"; box.showPopover();`) },
            [skipped("The trigger is inside an open menu")],
            [],
          ],
          [{ script: slotted("toolbar", "actions.tabIndex = -1;") }, [checked, checked], []],
        ] as const) {
          yield* popup(page, change);

          const { observations } = yield* Audit.auditGroup({
            ...actions,
            states: "all",
            containment: false,
          }).pipe(Effect.provide(hosted(page)));

          expect(
            observations.filter(({ input }) => input === "Enter"),
            JSON.stringify(change),
          ).toEqual(expected);
          // The audit closes no popup that was open before it, nor one of an open menu.
          expect((yield* left(page)).open, JSON.stringify(change)).toEqual(open);
          // The menu around a trigger draws it only while it is open.
          expect(
            yield* Effect.promise(() => page.locator("#actions").isVisible()),
            JSON.stringify(change),
          ).toBe(true);
        }
      }),
    );

    it.effect("restores the scroll, the focus and the popup on every exit", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkInteractions(page, actions).pipe(Effect.provide(hosted(page)));

        const render = (script: string, box = "") =>
          popup(page, {
            css: "main{padding:300px 0 200vh} #box{width:100px;height:100px;overflow:auto} #box::before,#box::after{content:'';display:block;height:300px}",
            markup: `<div id="box">${box}</div>`,
            script: `scrollTo(0, 120); window.box.scrollTo(0, 7);${script}`,
          });

        const restored = Effect.gen(function* () {
          expect(yield* left(page)).toEqual({ ...untouched, scrolled: ["html 120", "div 7"] });
          expect(
            yield* Effect.promise(() => page.locator("body").getAttribute("data-opened")),
          ).not.toBeNull();
        });

        yield* render("");
        yield* check;
        yield* restored;

        // The focus scrolls a box that holds the popup and not the trigger.
        yield* render(
          `const { panel, done } = window;
          actions.setAttribute("aria-controls", "panel");
          const toggle = (open) => {
            panel.hidden = !open;
            actions.setAttribute("aria-expanded", String(open));
            (open ? done : actions).focus();
          };
          actions.onclick = () => { document.body.dataset.opened = 1; toggle(true); };
          panel.onkeydown = ({ key }) => { if (key === "Escape") toggle(false); };`,
          `<div id="panel" role="dialog" hidden><button id="done">Done</button></div>`,
        );
        yield* check;
        yield* restored;

        yield* render(hidesWithTrigger);
        yield* rejected(check, "a menu hidden with its trigger");
        yield* restored;

        yield* render(`actions.removeAttribute("aria-controls"); opened = () => actions.focus();`);
        yield* rejected(check, "a menu that nothing names");
        yield* restored;

        // The fade holds the audit at the open menu while the test interrupts it.
        yield* render("opened = () => menu.animate([{ opacity: 0.5 }, { opacity: 1 }], 2000);");
        const fiber = yield* Effect.forkChild(check);
        yield* Effect.promise(() =>
          page.waitForFunction(() => document.querySelector("#menu:popover-open"), undefined, {
            timeout: 5000,
          }),
        );
        yield* Fiber.interrupt(fiber);
        yield* restored;

        yield* render("actions.onmousedown = () => { show(); actions.dataset.pressed = ''; };");
        const pressing = yield* Effect.forkChild(check);
        yield* Effect.promise(() =>
          page.waitForFunction(() => document.querySelector("#actions[data-pressed]"), undefined, {
            timeout: 20_000,
          }),
        );
        yield* Fiber.interrupt(pressing);
        yield* restored;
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
