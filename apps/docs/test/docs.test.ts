import { existsSync, globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { preset, toggleGroup, segmentedTabs } from "@kutur-kit/ui/audit";
import { Effect, Layer, Schema } from "effect";
import { chromium, firefox, webkit, type Browser } from "playwright";
import { afterAll, beforeAll } from "vitest";

import { entries, families, anchorOf } from "../../effect-ui-gallery/src/catalog.ts";

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

const files = new URL("../.output/public/", import.meta.url);

// All frames share one compiled bundle. Decode its statements once for the whole suite.
const manifest = await Schema.decodePromise(Schema.fromJsonString(Audit.Manifest))(
  await readFile(
    new URL("../public/examples/.vite/strict-css-statements.json", import.meta.url),
    "utf8",
  ),
);

const previewStatements = Layer.succeed(Audit.Statements)({
  read: Effect.succeed(Audit.StatementsRead.cases.Read.make({ manifest })),
});

const siteStatements = Audit.layerStatementsNone({
  because: "The docs use Sheet.css directly without the Vite compiler.",
});

const open = (
  variation: Audit.Variation,
  path: string,
  // `missing` serves no script file: React never hydrates, and the audits, which run in the
  // page, still can.
  scripts: "normal" | "disabled" | "missing" | "after-paint" = "normal",
  engine: Browser = browser,
) =>
  Effect.gen(function* () {
    const context = yield* Effect.acquireRelease(
      Effect.promise(() =>
        engine.newContext({ ...variation.context, javaScriptEnabled: scripts !== "disabled" }),
      ),
      (current) => Effect.promise(() => current.close()),
    );

    const page = yield* Effect.promise(() => context.newPage());

    const statements = path.startsWith("/examples/") ? previewStatements : siteStatements;

    const host = yield* Layer.build(
      Layer.merge(Audit.layerPlaywright(page, { defaults: [preset] }), statements),
    );

    const errors: string[] = [];

    page.on("pageerror", (error) => errors.push(error.message));
    const gate = Promise.withResolvers<void>();

    yield* Effect.promise(async () => {
      await page.route("https://docs.test/**", async (route) => {
        if (scripts === "after-paint" && route.request().resourceType() === "script")
          await gate.promise;

        const url = new URL(route.request().url());

        if (scripts === "missing" && url.pathname.endsWith(".js")) {
          await route.abort();

          return;
        }

        const file = new URL("." + url.pathname, files);
        const index = new URL(file.href.replace(/\/?$/, "/index.html"));
        const html = new URL(file.href + ".html");
        const target = [index, file, html].find((candidate) => existsSync(candidate));

        if (!target) {
          errors.push(url.pathname);
          await route.abort();

          return;
        }

        await route.fulfill({ path: fileURLToPath(target) });
      });
      page.setDefaultTimeout(10_000);

      if (scripts === "after-paint") {
        await page.goto("https://docs.test" + path, { waitUntil: "commit" });
        await page.waitForFunction(
          () => performance.getEntriesByName("first-contentful-paint").length > 0,
        );
      } else {
        await page.goto("https://docs.test" + path);
      }
    });

    const hydrate = Effect.promise(async () => {
      gate.resolve();
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
    });

    yield* scripts === "after-paint"
      ? Audit.checkHydration(
          {
            root: "body",
            items: "h1, h2, .kit-home header, iframe, .kit-preview + *",
          },
          hydrate,
        ).pipe(Effect.provide(host), Effect.ensuring(Effect.sync(() => gate.resolve())))
      : Effect.promise(() => page.evaluate(() => document.fonts.ready));

    const check = (root = "body") =>
      Effect.gen(function* () {
        const findings = yield* Audit.run({ root }).pipe(Effect.provide(host));

        expect(findings).toEqual([]);
        expect(errors).toEqual([]);
      });

    return { page, check, errors, host, layout: Audit.layout.pipe(Effect.provide(host)) };
  });

it.effect("disables the playground before JavaScript loads", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variations[0], "/docs/guides/storage", "disabled");
    const run = page.getByRole("button", { name: "Run example" });
    expect(yield* Effect.promise(() => run.isDisabled())).toBe(true);
  }),
);

describe.each(Audit.variations)("docs in $name", (variation) => {
  it.effect("audits the homepage and its action sizes", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/");
      const header = page.locator(".kit-home header");

      for (const name of ["Documentation", "GitHub"]) {
        const link = header.getByRole("link", { name, exact: true });
        const box = yield* Effect.promise(() => link.boundingBox());

        expect(box?.height).toBe(variation.context.hasTouch ? 44 : 32);
      }

      yield* check();
    }),
  );

  it.effect("shows the skip link at the first tab stop", () =>
    Effect.gen(function* () {
      const { page } = yield* open(variation, "/docs");

      const visible = yield* Effect.promise(async () => {
        await page.keyboard.press("Tab");

        return page.getByRole("link", { name: "Skip to Content" }).evaluate((link) => {
          const box = link.getBoundingClientRect();

          return (
            document.activeElement === link &&
            link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          );
        });
      });

      expect(visible).toBe(true);
    }),
  );

  it.effect("audits the docs index", () =>
    Effect.gen(function* () {
      const { check } = yield* open(variation, "/docs");
      yield* check();
    }),
  );

  it.effect.each(["permissions", "storage"])("audits the %s playground after a run", (guide) =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs/guides/" + guide);
      yield* Effect.promise(async () => {
        await page.getByRole("button", { name: "Run example" }).click();
        await page.locator("output").filter({ hasText: "Saved" }).waitFor();
      });
      yield* check();
    }),
  );

  it.effect("audits the component reference with a working embedded example", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs/effect-ui/components/actions");
      yield* Effect.promise(async () => {
        const example = page.frameLocator('iframe[title="Button examples"]');
        await example.getByRole("button", { name: "Add one" }).click();
        await example.getByText("Count: 1").waitFor();
      });
      yield* check();
    }),
  );

  // Audit.run reads a single document. Open each frame URL directly to inspect its controls.
  it.effect.each(entries)("audits the $title preview", ({ page: slug, title }) =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/examples/?page=" + slug);
      yield* Effect.promise(() => page.locator("section:visible figcaption code").waitFor());
      expect(yield* Effect.promise(() => page.title())).toBe(title);
      yield* check();
    }),
  );

  it.effect("audits the expanded navigation", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs");
      const mobile = variation.context.viewport.width < 768;
      yield* Effect.promise(async () => {
        if (mobile) await page.getByRole("button", { name: "Open Sidebar" }).click();
        await page.getByRole("button", { name: "Kutur UI", exact: true }).click();
        await page.getByRole("link", { name: "The design system", exact: true }).waitFor();
      });
      yield* check(mobile ? "#nd-sidebar-mobile" : "#nd-sidebar");
    }),
  );

  it.effect("audits search results", () =>
    Effect.gen(function* () {
      const { page, check, host } = yield* open(variation, "/docs");

      const full = yield* Effect.promise(() => page.locator("[data-search-full]").isVisible());
      yield* full
        ? Audit.checkControls({ root: "[data-search-full]" }).pipe(Effect.provide(host))
        : Effect.void;

      const inspect = Effect.gen(function* () {
        const close = page.getByRole("dialog").getByRole("button", { name: /Close Search/ });

        expect(yield* Effect.promise(() => close.innerText())).toMatch(/^Esc\b/);
        yield* Audit.checkControls({
          root: '[role="dialog"]',
          groups: [
            Audit.controlRow({
              root: "[data-search-controls]",
              paint: "pixels",
              optical: { items: "button", minWidthRatio: 0.25, minHeightRatio: 0.2 },
            }),
          ],
        }).pipe(Effect.provide(host));
      });

      yield* Effect.promise(async () => {
        await page.keyboard.press("Control+k");
        await page.locator('[role="dialog"] input').waitFor();
        await page.getByRole("dialog").evaluate(async (node) => {
          await Promise.all(node.getAnimations().map((animation) => animation.finished));
        });
      });
      yield* inspect;
      yield* Effect.promise(async () => {
        await page.locator('[role="dialog"] input').fill("strict-css");
        await page.getByRole("option").first().waitFor();
      });
      yield* inspect;
      yield* check('[role="dialog"]');
      yield* Effect.promise(async () => {
        await page
          .getByRole("dialog")
          .getByRole("button", { name: /Close Search/ })
          .click();
        await page.getByRole("dialog").waitFor({ state: "hidden" });
      });
    }),
  );
});

const routes = globSync("**/*.html", { cwd: files })
  .values()
  .filter((file) => !file.startsWith("examples/"))
  .map((file) => "/" + file.replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, ""))
  .toArray();

it.effect("holds the article in place while the table of contents arrives", () =>
  Effect.gen(function* () {
    // A long article can paint before the parser reaches the table of contents, and so before
    // React hydrates. A page changed by hand and hydrated after it is one that React rebuilds.
    const { page, host } = yield* open(
      Audit.variation("light"),
      "/docs/effect-ui/components/forms",
      "missing",
    );

    const toc = yield* Effect.promise(() =>
      page.locator("#nd-toc").evaluateHandle((node) => {
        node.remove();

        return node;
      }),
    );

    yield* Audit.checkStability(
      { root: "#nd-docs-layout", items: "#nd-page, h1" },
      Effect.promise(() =>
        page.locator("#nd-docs-layout").evaluate((root, node) => {
          root.append(node);
        }, toc),
      ),
    ).pipe(Effect.provide(host));
  }),
);

it.effect.each(["Macintosh", "Windows NT 10.0", "X11; Linux x86_64"])(
  "keeps shortcut keys compact and stable on %s",
  (platform) =>
    Effect.gen(function* () {
      const light = Audit.variation("light");

      const variation = {
        ...light,
        context: { ...light.context, userAgent: "Mozilla/5.0 (" + platform + ")" },
      };

      const { page, layout, host } = yield* open(variation, "/docs", "after-paint");
      const keys = page.locator("[data-search-full] kbd");
      const mac = platform === "Macintosh";
      expect(yield* Effect.promise(() => keys.allInnerTexts())).toEqual([mac ? "⌘" : "Ctrl", "K"]);

      const sizes = yield* Effect.promise(() =>
        keys.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().width)),
      );

      if (mac) expect(sizes[0]).toBe(sizes[1]);
      expect((yield* layout).stability).toEqual({ cls: 0, shifts: [] });
      const audit = Audit.checkControls({ root: "[data-search-full]" }).pipe(Effect.provide(host));
      yield* audit;
      yield* Effect.promise(() =>
        page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        }),
      );
      yield* audit;
      yield* Effect.promise(() =>
        page.evaluate(() => {
          document.documentElement.style.removeProperty("font-size");
        }),
      );
      yield* Effect.promise(async () => {
        await page.keyboard.press(mac ? "Meta+k" : "Control+k");
        await page.getByRole("combobox").waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "hidden" });
      });
    }),
);

describe.each(Audit.variations.filter(({ name }) => name === "light" || name === "touch"))(
  "page layout in $name",
  (variation) => {
    it.effect.each(routes)("stays stable through hydration on %s", (path) =>
      Effect.gen(function* () {
        const { layout, errors } = yield* open(variation, path, "after-paint");
        const report = yield* layout;

        expect(errors).toEqual([]);
        expect(report.overflowX).toBe(0);
        expect(report.stability).toEqual({ cls: 0, shifts: [] });
      }),
    );
  },
);

it.effect("offers the dialog outside its frame and draws a single picker edge", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variation("light"), "/docs/effect-ui/components/overlays");
    const example = page.frameLocator('iframe[title="Dialog examples"]');
    yield* Effect.promise(async () => {
      await example.getByRole("button", { name: "Delete project…" }).click();
      await example.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
      const picker = example.locator("#example");
      expect(
        await picker.evaluate((node) => [
          getComputedStyle(node).borderTopWidth,
          getComputedStyle(node).boxShadow,
        ]),
      ).toEqual(["1px", "none"]);
      const link = page.getByRole("link", { name: "Open Dialog in a full page", exact: true });
      expect(await link.getAttribute("href", { timeout: 2000 })).toBe("/examples/?page=dialog");
      await link.click();
      await page.getByRole("button", { name: "Delete project…" }).click();
      const modal = page.getByRole("dialog");
      await modal.getByRole("button", { name: "Cancel" }).waitFor();
      expect(
        await modal.evaluate(
          (node) =>
            node.scrollHeight <= node.clientHeight && node.ownerDocument.defaultView === window.top,
        ),
      ).toBe(true);
    });
  }),
);

it.effect("separates the hovered and selected segments in the ToggleGroup example", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("dark"), "/examples/?page=toggle-group");
    yield* Effect.promise(() =>
      page.getByRole("button", { name: "Centre", exact: true }).waitFor(),
    );

    yield* Audit.checkGroup({
      ...toggleGroup,
      root: "#demo [role=group]",
      inset: 4,
      labels: "text",
      selectionContrast: 1.1,
      preserve: ["#example", "#demo"],
      baseline: true,
      sequence: [
        { click: "button:nth-of-type(2)", expect: { "aria-pressed": true } },
        { hover: "button:first-of-type" },
        { hover: "button:last-of-type" },
        { click: "button:nth-of-type(2)", expect: { "aria-pressed": false } },
        { hover: "button:first-of-type" },
      ],
    }).pipe(Effect.provide(host));
  }),
);

it.effect("checks segmented tabs through the Kutur UI contract", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=tabs");
    yield* Effect.promise(() => page.locator("#demo [role=tablist]").waitFor());

    const report = yield* Audit.auditGroup({
      ...segmentedTabs,
      count: 4,
      labels: "text",
      labelContrast: 4.5,
      panelContrast: 4.5,
      panelText: ["128 deployments", "41,200 visitors", "No errors", ""],
      root: "#demo [role=tablist]",
      preserve: ["#example", "#demo"],
      baseline: true,
      sequence: [{ click: "[role=tab]:nth-of-type(2)", expect: { "aria-selected": true } }],
    }).pipe(Effect.provide(host));

    expect(report.measurements.filter((entry) => entry.status === "unmeasurable")).toEqual([]);
    expect(
      report.measurements.some(
        (entry) => entry.check === "panelContrast" && entry.status === "checked",
      ),
    ).toBe(true);
  }),
);

it.effect("catches a clipped panel and faint tab text in the built example", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=tabs");
    const root = "#demo [role=tablist]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const check = Audit.checkGroup({
      ...segmentedTabs,
      root,
      states: "rest",
      labelContrast: 4.5,
      report: false,
    }).pipe(Effect.provide(host));

    yield* check;

    for (const [css, rule] of [
      ["#demo [role=tabpanel]{clip-path:inset(50%)}", "PanelRelationship"],
      ["#demo [role=tab][aria-selected=true]{opacity:0!important}", "LabelVisibility"],
      [
        "#demo [role=tab][aria-selected=false]{background:linear-gradient(90deg,black,white)!important;color:rgba(0,0,0,.01)!important;transition:none!important}",
        "LabelContrast",
      ],
    ] as const) {
      const style = yield* Effect.promise(() => page.addStyleTag({ content: css }));
      const failure = yield* Effect.flip(check);
      expect(failure.message).toContain(rule);
      yield* Effect.promise(() =>
        style.evaluate((node) => {
          node.parentNode?.removeChild(node);
        }),
      );
    }

    yield* check;
  }),
);

for (const scheme of ["forced-colors-light", "forced-colors-dark"] as const) {
  for (const [slug, contract] of [
    ["tabs", segmentedTabs],
    ["toggle-group", toggleGroup],
  ] as const) {
    it.effect(`checks visible ${slug} labels under ${scheme}`, () =>
      Effect.gen(function* () {
        const { page, host } = yield* open(Audit.variation(scheme), "/examples/?page=" + slug);
        const root = slug === "tabs" ? "#demo [role=tablist]" : "#demo [role=group]";
        yield* Effect.promise(() => page.locator(root).waitFor());

        const check = Audit.checkGroup({
          ...contract,
          root,
          states: "rest",
          labelContrast: 4.5,
          report: false,
        }).pipe(Effect.provide(host));

        yield* check;
        const state = Audit.run({ root, rules: ["State"] }).pipe(Effect.provide(host));
        expect(yield* state).toEqual([]);
        expect(
          yield* Effect.promise(() =>
            page
              .locator(root + " :is([aria-selected=true],[aria-pressed=true])")
              .first()
              .evaluate((control) => {
                const child = document.createElement("input");
                control.append(child);

                const paint = [
                  getComputedStyle(control).boxShadow,
                  getComputedStyle(child).forcedColorAdjust,
                ];

                child.remove();

                return paint;
              }),
          ),
        ).toEqual(["none", "auto"]);
        yield* Effect.promise(() =>
          page
            .locator(root + " :is([aria-selected=true],[aria-pressed=true])")
            .first()
            .evaluate((control) => {
              const label = document.createElement("span");
              label.style.display = "flex";
              label.append(...control.childNodes);
              control.append(label);
            }),
        );
        yield* check;
        yield* Effect.promise(() =>
          page.addStyleTag({
            content:
              "#demo button[aria-selected=true], #demo button[aria-pressed=true]{color:Highlight!important;background:Highlight!important;forced-color-adjust:none!important}",
          }),
        );
        expect((yield* Effect.flip(check)).message).toContain("LabelContrast");
        yield* Effect.promise(() =>
          page.addStyleTag({
            content:
              "#demo button[aria-selected=true], #demo button[aria-pressed=true]{color:HighlightText!important;forced-color-adjust:auto!important}",
          }),
        );
        expect(yield* state).toContainEqual(
          expect.objectContaining({ reason: Audit.StateReason.cases.InvisibleLabel.make({}) }),
        );
      }),
    );
  }
}

for (const engine of [chromium, firefox, webkit]) {
  it.effect(`keeps long and disabled tabs visible at 320px in ${engine.name()}`, () =>
    Effect.gen(function* () {
      const instance = yield* Effect.acquireRelease(
        Effect.promise(() => engine.launch()),
        (current) => Effect.promise(() => current.close()),
      );

      const { page, host } = yield* open(
        Audit.variation("narrow"),
        "/examples/?page=tabs",
        "normal",
        instance,
      );

      const root = "#demo [role=tablist]";
      const tabs = page.locator(root).getByRole("tab");
      yield* Effect.promise(async () => {
        await tabs.first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          document.documentElement.dir = "rtl";
        });
        await page.waitForFunction(
          () => {
            const tab = document.querySelector("#demo [role=tab][aria-selected=true]");
            const marker = document.querySelector("#demo [role=tablist] > span");

            return (
              tab &&
              marker &&
              Math.abs(tab.getBoundingClientRect().left - marker.getBoundingClientRect().left) <
                0.01
            );
          },
          undefined,
          { timeout: 2000 },
        );
        await page.evaluate(() => {
          document.documentElement.dir = "ltr";
        });
        await tabs.evaluateAll((nodes) => {
          nodes.forEach((node, index) => {
            node.textContent =
              ["Einstellungen", "Auswertungen", "Protokolle", "Abrechnung"][index] ?? "";
          });
          window.dispatchEvent(new Event("resize"));
        });
        await tabs.first().focus();

        for (const label of ["Auswertungen", "Protokolle", "Abrechnung", "Einstellungen"]) {
          await page.keyboard.press("ArrowRight");
          await page.waitForFunction(
            (expected) => {
              const item = document.activeElement;
              const list = item?.closest("[role=tablist]");

              if (!item || !list || item.textContent !== expected) return false;
              const box = item.getBoundingClientRect();
              const parent = list.getBoundingClientRect();
              const start = list.scrollLeft > 0 ? 24 : 0;
              const end = list.scrollLeft + list.clientWidth < list.scrollWidth - 1 ? 24 : 0;

              return (
                box.left >= parent.left + start &&
                box.right <= parent.right - end &&
                getComputedStyle(item).opacity === "1"
              );
            },
            label,
            { timeout: 2500 },
          );
        }
      });
      yield* Audit.checkGroup({ ...segmentedTabs, root, count: 4, states: "rest" }).pipe(
        Effect.provide(host),
      );
      yield* Effect.promise(async () => {
        const list = page.locator(root);
        await tabs.first().focus();
        await list.evaluate((node) => node.scrollTo({ left: 0, behavior: "instant" }));
        await list.hover();
        await page.mouse.wheel(80, 0);
        await expect.poll(() => list.evaluate((node) => node.scrollLeft)).toBeGreaterThan(40);
        expect(await tabs.first().evaluate((tab) => tab === document.activeElement)).toBe(true);
      });
    }),
  );
}

it.effect("operates the segmented tabs by touch at 320px", () =>
  Effect.gen(function* () {
    const touch = Audit.variation("touch");

    const { page, host } = yield* open(
      { ...touch, context: { ...touch.context, viewport: { width: 320, height: 720 } } },
      "/examples/?page=tabs",
    );

    const root = "#demo [role=tablist]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const report = yield* Audit.auditGroup({
      ...segmentedTabs,
      root,
      pointer: "touch",
      count: 4,
      panelText: ["128 deployments", "41,200 visitors", "No errors", ""],
    }).pipe(Effect.provide(host));

    expect(
      report.observations.filter((event) => event.input === "tap" && event.status === "checked")
        .length,
    ).toBeGreaterThanOrEqual(3);
  }),
);

it.effect("operates each toggle by touch and reports each observed tap", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("touch"), "/examples/?page=toggle-group");
    const root = "#demo [role=group]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const report = yield* Audit.auditGroup({
      ...toggleGroup,
      root,
      count: 3,
      pointer: "touch",
    }).pipe(Effect.provide(host));

    expect(
      report.observations
        .filter((event) => event.input === "tap" && event.status === "checked")
        .map((event) => event.target)
        .sort(),
    ).toEqual(report.members.flatMap((member) => [member, member]).sort());
  }),
);

it.effect("keeps ToggleGroup labels visible at intermediate widths and text sizes", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=toggle-group");
    yield* Effect.promise(() => page.locator("#demo [role=group]").waitFor());

    const root = "#demo [role=group]";

    yield* Audit.checkWidths(
      [
        320,
        375,
        479,
        480,
        481,
        767,
        768,
        769,
        1024,
        ...(yield* Audit.breakpoints().pipe(Effect.provide(host))),
      ],
      Audit.checkGroup({
        ...toggleGroup,
        root,
        states: "rest",
        paint: "bounds",
      }),
    ).pipe(Effect.provide(host));
    yield* Audit.checkContainerWidths(
      "#demo",
      [280, 320, 480],
      Audit.checkGroup({ ...toggleGroup, root, states: "rest", paint: "bounds" }),
    ).pipe(Effect.provide(host));
    yield* Audit.checkWidths(
      [320, 375, 768],
      Audit.checkContent({
        root,
        items: toggleGroup.items,
        cases: [
          { text: "" },
          { text: "123456789" },
          { text: "Rechtsbündig" },
          { text: "Left", textScale: 2 },
          { text: "Rechtsbündig", textScale: 2 },
        ],
      }),
    ).pipe(Effect.provide(host));
  }),
);

it.effect("checks ToggleGroup geometry with combined content and device settings", () =>
  Audit.checkScenarios({
    widths: [320, 375, 768],
    schemes: ["light", "dark"],
    directions: ["ltr", "rtl"],
    pointer: ["fine", "coarse"],
    content: ["default", "Rechtsbündig", ""],
    textScales: [1, 2],
    check: (scenario) =>
      Effect.gen(function* () {
        const variation = Audit.variation(scenario.scheme);

        const { page, host } = yield* open(
          {
            ...variation,
            context: {
              ...variation.context,
              hasTouch: scenario.pointer === "coarse",
              viewport: { width: scenario.width, height: 720 },
            },
          },
          "/examples/?page=toggle-group",
        );

        const root = "#demo [role=group]";
        yield* Effect.promise(async () => {
          await page.locator(root).waitFor();
          await page.locator(root).evaluate((node, { direction, content, textScale }) => {
            document.documentElement.dir = direction;

            for (const button of node.querySelectorAll("button")) {
              if (content !== "default") button.textContent = content;
              button.style.fontSize =
                parseFloat(getComputedStyle(button).fontSize) * textScale + "px";
            }
          }, scenario);
          await page.evaluate(() => document.fonts.ready);
        });
        const text = scenario.content;
        yield* Audit.verifyScenario(scenario, {
          root,
          items: toggleGroup.items,
          baseFontSize: 14,
          labels: text === "default" ? ["Left", "Centre", "Right"] : [text, text, text],
        }).pipe(Effect.provide(host));
        yield* Audit.checkGroup({
          ...toggleGroup,
          root,
          states: "rest",
          paint: "bounds",
          inset: scenario.pointer === "coarse" ? 0 : 4,
        }).pipe(Effect.provide(host));
        expect(
          yield* Effect.promise(() =>
            page
              .locator(root)
              .evaluate((node) =>
                [...node.querySelectorAll("button")].every(
                  (button) =>
                    parseFloat(getComputedStyle(button).paddingInlineStart) >= 4 &&
                    parseFloat(getComputedStyle(button).paddingBlockStart) >= 2 &&
                    button.scrollWidth <= button.clientWidth &&
                    button.scrollHeight <= button.clientHeight,
                ),
              ),
          ),
        ).toBe(true);
      }),
  }),
);

const controls =
  "button, input:not([type=hidden], [aria-hidden=true]), select, a[href], textarea, [role=slider], [role=tab], [role=menuitem]";

it.effect.each(entries)("checks the geometry of the $title example", ({ page: slug }) =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=" + slug);
    yield* Effect.promise(() => page.locator("section:visible figcaption code").waitFor());
    const passive = slug === "avatar" || slug === "separator" || slug === "scroll-area";
    const field = slug === "date-picker" || slug === "number-field";

    yield* Audit.checkGeometry({
      root: "#root",
      items: passive ? "section:not([hidden]) > *" : controls,
      allowOverlap: field
        ? {
            selector: "input",
            because: "The field reserves its input caps for the stepper or calendar button.",
          }
        : undefined,
    }).pipe(Effect.provide(host));
  }),
);

const tall = {
  ...Audit.variation("dark"),
  context: { ...Audit.variation("dark").context, viewport: { width: 1463, height: 1040 } },
};

describe.each([tall, Audit.variation("touch")])("lazy previews in $name", (variation) => {
  it.effect.each(families)("keeps $name previews in place while scrolling", (family) =>
    Effect.gen(function* () {
      const { page, host } = yield* open(
        variation,
        "/docs/effect-ui/components/" + anchorOf(family),
        "after-paint",
      );

      yield* Audit.checkStability(
        { root: "main", items: "iframe, .kit-preview + *, h2" },
        Effect.promise(async () => {
          const frames = await page.locator("main iframe").all();
          expect(frames).toHaveLength(family.pages.length);

          for (const frame of frames) {
            await frame.scrollIntoViewIfNeeded();
            await frame
              .contentFrame()
              .locator("#example option")
              .first()
              .waitFor({ state: "attached" });
          }
        }),
      ).pipe(Effect.provide(host));
    }),
  );
});

it.effect("restores the ToggleGroup reading position on reload", () =>
  Effect.gen(function* () {
    const { page } = yield* open(tall, "/docs/effect-ui/components/actions", "after-paint");

    yield* Effect.promise(async () => {
      const title = page.locator("#togglegroup");
      // The router starts tracking a scroll target on its first scroll event.
      await title.evaluate(async (node) => {
        const scrolled = new Promise<void>((resolve) =>
          document.addEventListener("scroll", () => resolve(), { once: true }),
        );

        node.scrollIntoView({ block: "center", behavior: "instant" });
        await scrolled;
      });
      const before = await title.boundingBox();
      await page.reload({ waitUntil: "networkidle" });
      await page
        .frameLocator('iframe[title="ToggleGroup examples"]')
        .getByRole("button", { name: "Centre", exact: true })
        .waitFor();
      const after = await title.boundingBox();
      expect(after?.y).toBe(before?.y);
    });
  }),
);
