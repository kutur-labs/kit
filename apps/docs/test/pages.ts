// The docs' pages in one of the audit's variations: each passes the audit as it loads and with
// what it opens open. Each variation has a file of its own, pages-<name>.test.ts, which calls
// `pagesIn`, so one run of Vitest takes the variations side by side; pages.test.ts holds those
// files to `Audit.variations`.
import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

import { entries } from "../../effect-ui-gallery/src/catalog.ts";
import { useDocs } from "./docs.ts";

export const pagesIn = (name: Audit.VariationName) => {
  const variation = Audit.variation(name);
  const { open } = useDocs();

  describe("docs in " + name, () => {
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
              link.contains(
                document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
              )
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
        const result = page.getByRole("status", { name: "Result" });

        // A screen reader says what changes in a live region that was there before. A region
        // that comes with its text may stay unsaid.
        const isSameRegion = yield* Effect.promise(async () => {
          const region = await result.elementHandle();
          await page.getByRole("button", { name: "Run example" }).click();
          await result.filter({ hasText: "Saved" }).waitFor();

          return result.evaluate((node, before) => node === before, region);
        });

        expect(isSameRegion).toBe(true);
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

    // The previews of overlays alone link to a page of their own.
    it.effect("audits the component reference with links to full-page examples", () =>
      Effect.gen(function* () {
        const { page, check } = yield* open(variation, "/docs/effect-ui/components/overlays");
        const links = page.getByRole("link", { name: /^Open .+ in a full page$/ });

        yield* Effect.promise(() => links.first().waitFor());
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
          ? Audit.checkGroup({
              root: "[data-search-full]",
              items: "kbd",
              axis: "row",
              sizing: "uniform",
              hitOwnership: false,
            }).pipe(Effect.provide(host))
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
};
