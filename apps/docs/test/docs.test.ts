import { existsSync, globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { preset, toggleGroup, segmentedTabs } from "@kutur-kit/ui/audit";
import { Effect, Layer, Schema } from "effect";
import { chromium, type Browser } from "playwright";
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
  scripts: "normal" | "disabled" | "after-paint" = "normal",
) =>
  Effect.gen(function* () {
    const context = yield* Effect.acquireRelease(
      Effect.promise(() =>
        browser.newContext({ ...variation.context, javaScriptEnabled: scripts !== "disabled" }),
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
      const { page, check } = yield* open(variation, "/docs");
      yield* Effect.promise(async () => {
        await page.keyboard.press("Control+k");
        await page.locator('[role="dialog"] input').fill("strict-css");
        await page.getByRole("option").first().waitFor();
      });
      yield* check('[role="dialog"]');
    }),
  );
});

const routes = globSync("**/*.html", { cwd: files })
  .values()
  .filter((file) => !file.startsWith("examples/"))
  .map((file) => "/" + file.replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, ""))
  .toArray();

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
    yield* Audit.checkGroup({
      ...segmentedTabs,
      root: "#demo [role=tablist]",
      preserve: ["#example", "#demo"],
      baseline: true,
      sequence: [{ click: "[role=tab]:nth-of-type(2)", expect: { "aria-selected": true } }],
    }).pipe(Effect.provide(host));
  }),
);

it.effect("checks the selected tab when forced colors replace the sliding marker", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(
      Audit.variation("forced-colors-light"),
      "/examples/?page=tabs",
    );

    const root = "#demo [role=tablist]";
    yield* Effect.promise(() => page.locator(root).waitFor());
    yield* Audit.checkGroup({ ...segmentedTabs, root, states: "rest" }).pipe(Effect.provide(host));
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
