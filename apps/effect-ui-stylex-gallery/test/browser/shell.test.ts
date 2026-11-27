// The header, sidebar and Components dialog around every page, and the routes: the server answers
// each path with its page and status, and the hydrated app then follows links itself.
import type { Locator, Page } from "playwright";

import { describe, expect, inject, it } from "vitest";

import {
  computed,
  contrast,
  dialogPopup,
  hydration,
  openPopup,
  rgba,
  slugs,
  useGallery,
  variationNamed,
} from "./gallery.ts";

const { open } = useGallery();

const light = variationNamed("light");

const header = (page: Page) => page.locator("body header").first();

const sidebar = (page: Page) => page.locator("#sidebar");

const bottom = async (locator: Locator) => {
  const box = await locator.boundingBox();

  return (box?.y ?? 0) + (box?.height ?? 0);
};

describe("the routes", () => {
  it("follows a link without loading another document, and Back returns", async () => {
    const { page, errors } = await open("/button", light);
    const documents: Array<string> = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document") documents.push(request.url());
    });

    // The demo's own state is the page's, which a new document would start over.
    await page.locator("#demo").getByRole("button", { name: "Add one" }).click();
    await sidebar(page).getByRole("link", { name: "Switch" }).click();
    await page.getByRole("heading", { name: "Switch", level: 1 }).waitFor();

    expect(new URL(page.url()).pathname).toBe("/switch");
    expect(await page.title()).toBe("Switch · @kutur-kit/effect-ui-stylex gallery");
    expect(await sidebar(page).locator('[aria-current="page"]').allTextContents()).toEqual([
      "Switch",
    ]);

    await page.goBack();
    await page.getByRole("heading", { name: "Button", level: 1 }).waitFor();

    expect(documents).toEqual([]);
    expect(errors).toEqual([]);
  });

  it("answers a path that names no component with 404 and a page that says so", async () => {
    const { page, errors } = await open("/no-such-component", light, { status: 404 });

    expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Not found");
    expect(await hydration(page)).toEqual({ discarded: [], created: [], patched: [] });
    // The browser logs the 404 itself.
    expect(errors.filter((error) => !error.includes("404"))).toEqual([]);

    await page.getByRole("link", { name: "All components" }).click();
    await page.getByRole("heading", { name: "Components", level: 1 }).waitFor();
  });

  it("redirects a path with a trailing slash to the page's own", async () => {
    const { page } = await open("/", light);

    const response = await page.request.get(new URL("/button/", inject("galleryUrl")).href, {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(301);
    expect(response.headers()["location"]).toBe("/button");
  });
});

describe("the scheme switch", () => {
  const surface = async (page: Page) =>
    rgba(page, await computed(page.locator("#demo"), "background-color"));

  const text = async (page: Page) => rgba(page, await computed(page.locator("#demo"), "color"));

  const white = [255, 255, 255, 1] as const;

  // A light surface is nearer white than its text is, and a dark one further.
  const isLight = async (page: Page) =>
    contrast(await surface(page), white) < contrast(await text(page), white);

  it.each([
    { from: "light", choose: "Dark", light: false },
    { from: "dark", choose: "Light", light: true },
  ] as const)(
    "turns a $from page to $choose, the open dialog with it, and System turns it back",
    async ({ from, choose, light: becomesLight }) => {
      const { page } = await open("/dialog", variationNamed(from));

      expect(await isLight(page)).toBe(!becomesLight);

      await page.getByRole("button", { name: choose }).click();
      await expect.poll(() => isLight(page)).toBe(becomesLight);
      expect(await computed(page.locator("html"), "color-scheme")).toBe(choose.toLowerCase());

      // The dialog's popup is in the top layer, outside the app's root.
      const popup = await openPopup(
        page.locator("#demo").getByRole("button", { name: "Delete draft" }),
        dialogPopup(page),
      );

      expect(await computed(popup, "background-color")).toBe(
        await computed(page.locator("#demo"), "background-color"),
      );
      await page.keyboard.press("Escape");
      await popup.waitFor({ state: "detached" });

      await page.getByRole("button", { name: "System" }).click();
      await expect.poll(() => isLight(page)).toBe(!becomesLight);
    },
  );

  it("keeps the chosen scheme on the next page", async () => {
    const { page } = await open("/button", light);

    await page.getByRole("button", { name: "Dark" }).click();
    // By the whole name: AlertDialog is a link there too.
    await sidebar(page).getByRole("link", { name: "Dialog", exact: true }).click();
    await page.getByRole("heading", { name: "Dialog", level: 1 }).waitFor();

    expect(await isLight(page)).toBe(false);
    expect(await page.getByRole("button", { name: "Dark" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });
});

describe("the sidebar", () => {
  it("links every page and marks the current one alone", async () => {
    const { page } = await open("/tabs", light);
    const links = sidebar(page).getByRole("navigation", { name: "Components" }).getByRole("link");

    expect(await links.count()).toBe(slugs.length);
    expect(await links.and(page.locator('[aria-current="page"]')).allTextContents()).toEqual([
      "Tabs",
    ]);
    expect(
      await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href"))),
    ).toEqual(expect.arrayContaining(slugs.map((slug) => `/${slug}`)));
  });

  // A finger makes the header's controls taller, and the stuck sidebar starts below them.
  it("sticks where the header ends, under a coarse pointer too", async () => {
    for (const hasTouch of [false, true]) {
      const { page } = await open("/button", { ...light, hasTouch });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

      expect(await page.evaluate(() => window.scrollY), `hasTouch: ${hasTouch}`).toBeGreaterThan(0);
      expect((await sidebar(page).boundingBox())?.y, `hasTouch: ${hasTouch}`).toBe(
        await bottom(header(page)),
      );
    }
  });

  // @effect/ui-kit's NavigationMenu, whose mount listens on the list.
  it("moves focus between the links with Down and Up", async () => {
    const { page } = await open("/", light);
    const links = sidebar(page).getByRole("link");

    await links.nth(0).focus();
    await page.keyboard.press("ArrowDown");
    expect(await links.nth(1).evaluate((link) => link === document.activeElement)).toBe(true);
    await page.keyboard.press("ArrowUp");
    expect(await links.nth(0).evaluate((link) => link === document.activeElement)).toBe(true);
  });
});

// Site navigation, so links a keyboard tabs through rather than a menu of actions.
describe("the Components dialog, on a phone", () => {
  const phone = variationNamed("narrow");

  it("replaces the sidebar, links every page and marks the current one alone", async () => {
    const { page } = await open("/tabs", phone);

    expect(await sidebar(page).isHidden()).toBe(true);

    const popup = await openPopup(
      page.getByRole("button", { name: "Components" }),
      dialogPopup(page),
    );

    const links = popup.getByRole("navigation", { name: "All components" }).getByRole("link");

    expect(await links.count()).toBe(slugs.length);
    expect(await links.and(page.locator('[aria-current="page"]')).allTextContents()).toEqual([
      "Tabs",
    ]);
  });

  it("closes once a link in it is followed", async () => {
    const { page } = await open("/tabs", phone);

    const popup = await openPopup(
      page.getByRole("button", { name: "Components" }),
      dialogPopup(page),
    );

    await popup.getByRole("link", { name: "Button" }).click();
    await page.getByRole("heading", { name: "Button", level: 1 }).waitFor();
    await popup.waitFor({ state: "detached" });

    // The page behind is live again.
    await page.locator("#demo").getByRole("button", { name: "Add one" }).click();
    await expect.poll(() => page.locator("#demo output").textContent()).toBe("Count: 1");
  });

  it("is not offered where the sidebar fits", async () => {
    const { page } = await open("/tabs", light);

    expect(await page.getByRole("button", { name: "Components" }).isHidden()).toBe(true);
    expect(await sidebar(page).isVisible()).toBe(true);
  });
});

describe("the sticky header", () => {
  // WCAG 2.4.11: what a scroll brings to the top of the viewport stops below the header, with room
  // for the focus ring, which the theme draws 4px outside a control. A finger makes the header
  // taller, so the scroll padding follows the header's height rather than a fixed length. Chromium
  // centres an element it focuses, which no padding moves under the header, so the control is
  // scrolled to its start, as a link to a fragment scrolls.
  it("stops a scroll to a control 0.5rem below it, under a coarse pointer too", async () => {
    for (const hasTouch of [false, true]) {
      const { page } = await open("/button", {
        ...light,
        hasTouch,
        viewport: { width: 1280, height: 420 },
      });

      const control = page.locator("#primary button");
      await control.evaluate((element) => element.scrollIntoView());

      expect((await control.boundingBox())?.y, `hasTouch: ${hasTouch}`).toBe(
        (await bottom(header(page))) + 8,
      );
    }
  });
});
