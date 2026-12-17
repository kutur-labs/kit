// Runs in Node: the Playwright host in Chromium, Firefox and WebKit. The package's bundled script
// (dist/audit-page.js, which `test:browser` builds first) goes into each document the page opens:
// by navigation, by `setContent`, under a Content-Security-Policy without 'unsafe-eval', and not
// into a frame. The layer's scope takes it out again, and a page without it, or with another
// build's, is refused by name. The program reads the page's pixels through a screenshot that
// Node takes while the run waits on it in the page.

import { createServer, type Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Effect, Exit, Layer, Predicate, Scope } from "effect";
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

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (engine) => {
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
        <script>${script}</script>`),
        ),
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

        yield* fixture(page, css, "<i></i>");
        expect((yield* Effect.flip(check)).message).toContain("IndicatorVisibility");
        yield* fixture(page, css + "i{background:blue}", "<i></i>");
        yield* check;
      }),
    );

    it.effect("distinguishes weak rendered fills and verifies hover against rest", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        const check = Audit.checkGroup({
          ...group,
          distinct: "aria-selected",
          stateContrast: 1.5,
          paint: "pixels",
        }).pipe(Effect.provide(hosted(page)));

        yield* fixture(page, "#a{background:#fafafa}");
        expect((yield* Effect.flip(check)).message).toContain("StateContrast");
        yield* fixture(page, "#b:hover{background:#fafafa}");
        yield* check;

        const failure = yield* Effect.flip(
          Audit.checkGroup({
            ...group,
            paint: "pixels",
            stateContrast: 1.5,
            sequence: [{ hover: "#b" }],
          }).pipe(Effect.provide(hosted(page))),
        );

        expect(failure.message).toContain("StateContrast");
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

        yield* fixture(page);
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");

        const move = `bar.onkeydown=e=>{
        if(!e.key.startsWith("Arrow"))return;
        const next=e.target===a?b:a;
        e.target.tabIndex=-1;
        next.tabIndex=0;
        next.focus();
      `;

        const select =
          "e.target.setAttribute('aria-selected','false');next.setAttribute('aria-selected','true')}";

        yield* fixture(
          page,
          "",
          "",
          move.replace("e.target.tabIndex=-1;", "").replace("next.tabIndex=0;", "") + select,
        );
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");

        yield* fixture(page, "", "", move + "}");
        expect((yield* Effect.flip(check)).message).toContain("KeyboardNavigation");
        yield* fixture(page, "", "", "a.tabIndex=1;b.tabIndex=0;" + move + select);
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
      });
      expect(failed.message.split("\n")[0]).toBe(
        `${origin}/faint (light, fine pointer, 320px wide):`,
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
});
