// What the gallery's pages wire, against the production build: the routes, the theme picker,
// the header's links, a Select and a Dialog. Each page's audit in each variation is
// pages-<name>.test.ts and popups-<name>.test.ts.
import type { Page } from "playwright";

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";
import { describe, expect, inject } from "vitest";

import { families } from "../../src/catalog.ts";
import { computed, hydration, paths, schemes, useGallery } from "./gallery.ts";
import { dialogOf, listOf, popupOf, unknownPath } from "./pages.ts";

const { open, audited } = useGallery();

const untouched = { discarded: [], created: [], patched: [] };

describe.each(schemes)("the gallery in the $name scheme", (scheme) => {
  const picker = (page: Page, group: string, name: string) =>
    page
      .getByRole("complementary")
      .getByRole("group", { name: group })
      .getByRole("button", { name, exact: true });

  it("themes the page, and what the top layer holds, from the picker", async () => {
    const { page, errors } = await open("/", scheme);
    const solid = page.locator("#buttons").getByRole("button", { name: "Solid" });
    const neutral = solid.nth(0);
    const accent = solid.nth(1);
    const before = await computed(accent, "background-color");

    // Where the browser draws squircles, a corner is one at 3/2 of its radius.
    const smooth = await page.evaluate(() => CSS.supports("corner-shape: squircle"));
    const corner = (radius: number) => `${smooth ? radius * 1.5 : radius}px`;

    // The page starts with the package's own radius and density, which the picker marks.
    expect(await picker(page, "Radius", "6").getAttribute("aria-pressed")).toBe("true");
    expect(await picker(page, "Density", "Compact").getAttribute("aria-pressed")).toBe("true");
    const height = await computed(neutral, "height");
    const round = await computed(neutral, "border-radius");

    await picker(page, "Accent", "Violet").click();
    await picker(page, "Radius", "16").click();
    await picker(page, "Density", "Regular").click();
    // A medium control is 36px at a density of 1, and it takes the radius.
    await expect.poll(() => computed(neutral, "height")).toBe("36px");
    expect(await computed(neutral, "border-radius")).toBe(corner(16));
    // Both are other than the page started with.
    expect([height, round]).not.toContain("36px");
    expect([height, round]).not.toContain(corner(16));
    expect(await computed(accent, "background-color")).not.toBe(before);

    // The focus ring is the accent's: an outline in the accent's color.
    await neutral.evaluate((button) => {
      if (button instanceof HTMLElement) button.focus({ focusVisible: true });
    });
    expect(await computed(neutral, "outline-style")).toBe("solid");
    expect(await computed(neutral, "outline-color")).toBe(
      await computed(accent, "background-color"),
    );

    // Each scheme has a page color of its own, whatever the system's.
    await picker(page, "Scheme", "Dark").click();
    const dark = await computed(page.locator("html"), "background-color");

    await picker(page, "Scheme", "Light").click();
    expect(await computed(page.locator("html"), "background-color")).not.toBe(dark);

    // A dialog is in the top layer and takes the theme: a modal surface is 5/3 of the radius.
    const popup = await dialogOf(page, "#members", "Invite");

    expect(Number.parseFloat(await computed(popup, "border-radius"))).toBeCloseTo(
      Number.parseFloat(corner(80 / 3)),
      1,
    );
    // The page's color, here in the light scheme the picker left.
    expect(await computed(popup, "background-color")).toBe(
      await computed(page.locator("html"), "background-color"),
    );
    expect(errors).toEqual([]);
  });

  it("keeps the theme from page to page, and loads no document", async () => {
    const { page } = await open("/", scheme);

    await picker(page, "Radius", "0").click();
    expect(
      await computed(
        page.getByRole("complementary").getByRole("group", { name: "Radius" }),
        "border-radius",
      ),
    ).toBe("0px");
    await page.evaluate(() => {
      document.documentElement.dataset["kept"] = "";
    });
    await page
      .getByRole("navigation", { name: "Pages" })
      .getByRole("link", { name: "Button" })
      .click();
    await page.getByRole("heading", { name: "Button", level: 1 }).waitFor();

    expect(await page.title()).toBe("Button · @kutur-kit/ui");
    expect(await computed(page.locator("#demo button").first(), "border-radius")).toBe("0px");
    // The mark is still on the document, so the Router followed the link in place.
    expect(await page.locator("html").getAttribute("data-kept")).toBe("");
  });

  it("picks from a Select, and confirms in a Dialog", async () => {
    const { page, errors } = await open("/select", scheme);
    const fruit = page.locator("#placement").getByRole("combobox", { name: "Fruit" });

    await expect.poll(() => fruit.textContent()).toBe("Cherry");
    const list = await listOf(page, "#placement", "Fruit");
    const first = list.getByRole("option").first();

    const inset = await first.evaluate((node) => {
      const parent = node.closest('[role="listbox"]');

      if (!parent) throw new Error("Missing listbox");

      return node.getBoundingClientRect().left - parent.getBoundingClientRect().left;
    });

    expect(parseFloat(await computed(first, "border-top-left-radius"))).toBeCloseTo(
      Math.max(0, parseFloat(await computed(list, "border-top-left-radius")) - inset),
    );
    await page.getByRole("option", { name: "Plum" }).click();
    await expect.poll(() => fruit.textContent()).toBe("Plum");
    await expect.poll(() => page.getByRole("listbox").isVisible()).toBe(false);
    // A disabled item is not picked.
    await listOf(page, "#placement", "Fruit");
    await page.getByRole("option", { name: "Quince" }).click({ force: true });
    await page.keyboard.press("Escape");
    await expect.poll(() => fruit.textContent()).toBe("Plum");

    await page
      .getByRole("navigation", { name: "Pages" })
      .getByRole("link", { name: "Dialog", exact: true })
      .click();
    await page.getByRole("heading", { name: "Dialog", level: 1 }).waitFor();

    const status = page.locator("#demo output");

    expect(await status.textContent()).toBe("Nothing deleted.");
    await dialogOf(page, "#demo", "Delete project…");
    await page.getByRole("button", { name: "Cancel" }).click();
    await popupOf(page).waitFor({ state: "detached" });
    expect(await status.textContent()).toBe("Nothing deleted.");

    await dialogOf(page, "#demo", "Delete project…");
    await page.getByRole("button", { name: "Delete project", exact: true }).click();
    await popupOf(page).waitFor({ state: "detached" });
    expect(await status.textContent()).toBe("Project deleted.");
    expect(errors).toEqual([]);
  });
});

describe("the audit of every page", () => {
  // A variation with no file is audited by nothing, and no test fails for it.
  it("has two files for each of the audit's variations, which run its pages and its popups", () => {
    const files = readdirSync(import.meta.dirname).filter((file) =>
      /^(?:pages|popups)-.+\.test\.ts$/.test(file),
    );

    // By file, since a directory lists its files in no order.
    expect(
      Object.fromEntries(
        files.map((file) => [
          file,
          /^\w+In\(".+"\);$/m.exec(readFileSync(join(import.meta.dirname, file), "utf8"))?.[0] ??
            "",
        ]),
      ),
    ).toEqual(
      Object.fromEntries(
        Audit.variations.flatMap(({ name }) => [
          [`pages-${name}.test.ts`, `pagesIn("${name}");`],
          [`popups-${name}.test.ts`, `popupsIn("${name}");`],
        ]),
      ),
    );
  });
});

describe("the routes", () => {
  const light = Audit.variation("light");

  it("has a page at every path its links name", async () => {
    const { page } = await open("/", light);

    const hrefs = await page
      .getByRole("navigation", { name: "Pages" })
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));

    expect([...hrefs].sort()).toEqual([...paths].sort());
  });

  it("indexes every component on the overview, under its family", async () => {
    const { page } = await open("/", light);

    for (const family of families) {
      const hrefs = await page
        .getByRole("main")
        .getByRole("region", { name: family.name, exact: true })
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));

      expect(hrefs, family.name).toEqual(family.pages.map((entry) => `/${entry.page}`));
    }
  });

  it.effect("answers a path that names no page with 404 and a page that says so", () =>
    Effect.gen(function* () {
      const { page, errors, findings } = yield* audited(unknownPath, light, {
        status: 404,
      });

      expect(
        yield* Effect.promise(() => page.getByRole("heading", { level: 1 }).textContent()),
      ).toBe("Not found");
      expect(yield* Effect.promise(() => hydration(page))).toEqual(untouched);
      expect(yield* findings({ root: "main" })).toEqual([]);
      // The browser logs the 404 itself.
      expect(errors.filter((error) => !error.includes("404"))).toEqual([]);

      yield* Effect.promise(() =>
        page.getByRole("main").getByRole("link", { name: "Overview" }).click(),
      );
      yield* Effect.promise(() =>
        page.getByRole("heading", { name: "Effect UI's components", level: 1 }).waitFor(),
      );
    }),
  );

  it("redirects a path with a trailing slash to the page's own", async () => {
    const { page } = await open("/", light);

    const response = await page.request.get(new URL("/button/", inject("galleryUrl")).href, {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(301);
    expect(response.headers()["location"]).toBe("/button");
  });
});
