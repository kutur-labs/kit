// What a page of the docs does while it loads: before its scripts run, through hydration, as
// its previews arrive and on a reload.
import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

import { families, anchorOf } from "../../effect-ui-gallery/src/catalog.ts";
import { routes, useDocs } from "./docs.ts";

const { open } = useDocs();

it.effect("disables the playground before JavaScript loads", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variations[0], "/docs/guides/storage", "disabled");
    const run = page.getByRole("button", { name: "Run example" });
    expect(yield* Effect.promise(() => run.isDisabled())).toBe(true);
  }),
);

it.effect.each([
  // Each width is the narrowest at which Fumadocs gives the part a column.
  { part: "sidebar", selector: "[data-sidebar-placeholder]", width: 768 },
  { part: "table of contents", selector: "#nd-toc", width: 1280 },
])("holds the article in place while the $part arrives", ({ selector, width }) =>
  Effect.gen(function* () {
    // The browser can draw the article before the column beside it reaches its final width. To
    // imitate that, the case takes the part out and puts it back after the article. The sidebar
    // goes there too, though the server sends it before the article.
    const light = Audit.variation("light");

    const variation = {
      ...light,
      context: { ...light.context, viewport: { ...light.context.viewport, width } },
    };

    // Keep hydration off while the server markup is rearranged.
    const { page, host } = yield* open(variation, "/docs/effect-ui/components/forms", "missing");
    const root = page.locator("#nd-docs-layout");

    // The sidebar's column can open and close in a transition. getAnimations brings the styles up
    // to date first, so it also lists the transition that the change just before it starts.
    const settle = () =>
      root.evaluate(async (node) => {
        await Promise.all(node.getAnimations().map((animation) => animation.finished));
      });

    const late = yield* Effect.promise(async () => {
      const part = await page.locator(selector).evaluateHandle((node) => {
        node.remove();

        return node;
      });

      await settle();

      return part;
    });

    yield* Audit.checkStability(
      { root: "#nd-docs-layout", items: "#nd-page, h1" },
      Effect.promise(async () => {
        await root.evaluate((node, part) => {
          node.append(part);
        }, late);
        await settle();
      }),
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
      const audit = Audit.checkGroup({
        root: "[data-search-full]",
        items: "kbd",
        axis: "row",
        sizing: "uniform",
        hitOwnership: false,
      }).pipe(Effect.provide(host));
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
