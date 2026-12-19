// The gallery against the production build: each of its pages in each of the audit's variations
// hydrates the server's HTML as the server sent it, logs no error and passes the audit and
// axe-core, closed and with each thing it opens open. Then what the pages wire: the routes, the
// theme picker, the header's links, a Select and a Dialog.
import type { Locator, Page } from "playwright";

import { it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";
import { describe, expect, inject } from "vitest";

import { families } from "../../src/catalog.ts";
import {
  computed,
  duplicateIds,
  hydration,
  openPopup,
  paths,
  schemes,
  settled,
  useGallery,
} from "./gallery.ts";

const { open, audited } = useGallery();

const untouched = { discarded: [], created: [], patched: [] };

// The picker is beside the page from 72rem, and in the Theme dialog below.
const isPhone = (variation: Audit.Variation) => variation.context.viewport.width < 1152;

// The list a Select shows, once it is past its first frame and done fading in.
const listOf = async (page: Page, canvas: string, name: string) => {
  const list = page.getByRole("listbox");

  await page.locator(canvas).getByRole("combobox", { name }).click();
  await list.and(page.locator(":not([data-starting-style])")).waitFor();
  await settled(list);

  return list;
};

// The popup of the open dialog: the viewport's child. A Select drawn inside a dialog has a popup
// of its own there, which `dialogPopup` would find too.
const popupOf = (page: Page) => page.locator('[data-dialog-portal] > div > [id$="-popup"]');

const dialogOf = (page: Page, canvas: string, name: string) =>
  openPopup(page.locator(canvas).getByRole("button", { name }), popupOf(page));

type Opened = Readonly<{
  path: string;
  name: string;
  open: (page: Page) => Promise<Locator>;
  root: string;
  isOfferedIn?: (variation: Audit.Variation) => boolean;
}>;

// What each page opens: how a user opens it, and the part the audit then covers. A list and a
// dialog are modal, so the audit keeps to them.
const opened: ReadonlyArray<Opened> = [
  {
    path: "/",
    name: "the Region list",
    open: (page) => listOf(page, "#settings", "Region"),
    root: "[popover]:popover-open",
  },
  {
    path: "/",
    name: "the Invite dialog",
    open: (page) => dialogOf(page, "#members", "Invite"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/",
    name: "the Theme dialog",
    open: (page) => openPopup(page.getByRole("button", { name: "Theme" }), popupOf(page)),
    root: "[data-dialog-portal]",
    isOfferedIn: isPhone,
  },
  {
    path: "/dialog",
    name: "the confirmation",
    open: (page) => dialogOf(page, "#demo", "Delete project…"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/dialog",
    name: "the large dialog",
    open: (page) => dialogOf(page, "#widths", "Large"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/dialog",
    name: "the dialog that scrolls",
    open: (page) => dialogOf(page, "#long", "Read the terms"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/dialog",
    name: "the sheet",
    open: (page) => dialogOf(page, "#anatomy", "Open the sheet"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/combobox",
    name: "the city list",
    open: (page) => listOf(page, "#demo", "City"),
    root: "[popover]:popover-open",
  },
  {
    path: "/combobox",
    name: "the list of a field with chips",
    open: (page) => listOf(page, "#several", "Stack"),
    root: "[popover]:popover-open",
  },
  {
    path: "/autocomplete",
    name: "the whole list of tags",
    open: async (page) => {
      await page.locator("#trigger").getByRole("button", { name: "Show the tags" }).click();
      const list = page.getByRole("listbox");

      await list.and(page.locator(":not([data-starting-style])")).waitFor();
      await settled(list);

      return list;
    },
    root: "[popover]:popover-open",
  },
  {
    path: "/select",
    name: "the list over its trigger",
    open: (page) => listOf(page, "#demo", "Fruit"),
    root: "[popover]:popover-open",
  },
  {
    path: "/select",
    name: "the grouped list",
    open: (page) => listOf(page, "#groups", "Time zone"),
    root: "[popover]:popover-open",
  },
  {
    path: "/select",
    name: "the list in a themed region",
    open: (page) => listOf(page, "#themed", "Fruit"),
    root: "[popover]:popover-open",
  },
  {
    path: "/date-picker",
    name: "the due date's calendar",
    open: (page) =>
      openPopup(
        page.locator("#demo").getByRole("button", { name: "Choose the due date" }),
        page.locator("#demo").getByRole("dialog", { name: "Due date" }),
      ),
    root: "[popover]:popover-open",
  },
  {
    path: "/date-picker",
    name: "the large date's calendar",
    open: (page) =>
      openPopup(
        page.locator("#sizes").getByRole("button", { name: "Choose the large date" }),
        page.locator("#sizes").getByRole("dialog", { name: "Large date" }),
      ),
    root: "[popover]:popover-open",
  },
  {
    path: "/alert-dialog",
    name: "the question",
    open: (page) => dialogOf(page, "#demo", "Discard draft…"),
    root: "[data-dialog-portal]",
  },
  {
    path: "/drawer",
    name: "the sheet from the bottom",
    open: (page) =>
      openPopup(
        page.locator("#demo").getByRole("button", { name: "Tip the author" }),
        page.locator("[data-dialog-portal] [data-drawer-popup]"),
      ),
    root: "[data-dialog-portal]",
  },
  {
    path: "/drawer",
    name: "the sheet from the side",
    open: (page) =>
      openPopup(
        page.locator("#side").getByRole("button", { name: "Outline" }),
        page.locator("[data-dialog-portal] [data-drawer-popup]"),
      ),
    root: "[data-dialog-portal]",
  },
  {
    path: "/popover",
    name: "the share popover",
    open: (page) =>
      openPopup(
        page.locator("#demo").getByRole("button", { name: "Share…" }),
        page.locator('[data-dialog-portal] [id$="-popup"]'),
      ),
    root: "[data-dialog-portal]",
  },
  {
    path: "/tooltip",
    name: "a tooltip",
    open: async (page) => {
      // The keyboard's focus shows a tooltip, as the pointer's rest does.
      await page.keyboard.press("Shift");
      await page.locator("#demo button").first().focus();

      const label = page.locator("[popover]:popover-open > div");

      // Past the first frame effect/ui/kit marks, and done fading in: the fade starts once the mark
      // goes, and an audit during it reads the text at the opacity it has then.
      await label.and(page.locator(":not([data-starting-style])")).waitFor();
      await settled(label);
      await expect
        .poll(() => label.evaluate((element) => getComputedStyle(element).opacity))
        .toBe("1");

      return label;
    },
    root: "body",
  },
  {
    path: "/preview-card",
    name: "a preview card",
    open: async (page) => {
      await page.locator("#demo a").first().hover();

      const card = page.locator('[popover] [id$="-popup"]');

      await card.and(page.locator(":not([data-starting-style])")).waitFor();
      await settled(card);

      return card;
    },
    root: "body",
  },
  {
    path: "/toast",
    name: "the toasts, spread",
    open: async (page) => {
      const canvas = page.locator("#demo");

      await canvas.getByRole("button", { name: "Save draft" }).click();
      await canvas.getByRole("button", { name: "Fail to save" }).click();

      const toasts = page.getByRole("region", { name: "Notifications" }).getByRole("dialog");

      // F6 moves the keyboard into the stack, which spreads while focus is in it, as the audit
      // moves focus from toast to toast.
      await page.keyboard.press("F6");
      await page.waitForTimeout(500);

      return toasts;
    },
    root: '[role="region"]',
  },
  {
    path: "/menu",
    name: "the actions",
    open: (page) =>
      openPopup(
        page.locator("#demo").getByRole("button", { name: "Actions" }),
        page.getByRole("menu").filter({ visible: true }).first(),
      ),
    root: "[popover]:popover-open:has([role=menu])",
  },
  {
    path: "/menu",
    name: "the menu with a filter",
    open: (page) =>
      openPopup(
        page.locator("#filter").getByRole("button", { name: "Commands" }),
        page.getByRole("menu").filter({ visible: true }).first(),
      ),
    root: "[popover]:popover-open:has([role=menu])",
  },
  {
    path: "/menubar",
    name: "a menubar's menu",
    open: (page) =>
      openPopup(
        page.locator("#demo").getByRole("menuitem", { name: "File", exact: true }),
        page.getByRole("menu").filter({ visible: true }).first(),
      ),
    root: "[popover]:popover-open:has([role=menu])",
  },
];

// What a component can only learn in its mount, so that the server's HTML cannot hold it. Each
// page is allowed its own and nothing else.
//
// effect/ui/kit's Menubar learns its triggers there, then moves the tab stop from the bar to the
// first of them: a change of `tabindex` alone.
//
// Its ScrollArea measures its viewport there, and only then knows which way the content overflows:
// it draws the scrollbars, their thumbs and the corner, makes the viewport a tab stop and writes
// the overflow on the root, the viewport and the content, as attributes and custom properties.
const scrollAreaPart = /\sdata-(?:has-overflow-[xy]|orientation|scroll-area-corner)=/;

const scrollAreaMeasure =
  /^(?:data-(?:has-)?overflow-[xy](?:-(?:start|end))?: null → ""|tabindex: "-1" → "0"|style: "[^"]*" → "[^"]*--scroll-area-)/;

const learnedOnMount = <
  Changes extends Readonly<{ created: ReadonlyArray<string>; patched: ReadonlyArray<string> }>,
>(
  path: string,
  changes: Changes | undefined,
) => {
  if (changes === undefined) return changes;

  if (path === "/menubar") {
    return {
      ...changes,
      patched: changes.patched.filter((patch) => !patch.startsWith("tabindex:")),
    };
  }

  if (path === "/scroll-area") {
    return {
      ...changes,
      created: changes.created.filter((element) => !scrollAreaPart.test(element)),
      patched: changes.patched.filter((patch) => !scrollAreaMeasure.test(patch)),
    };
  }

  return changes;
};

describe.each(Audit.variations)("in the $name variation", (variation) => {
  it.effect.each(paths)("hydrates %s cleanly and passes the checks", (path, { expect }) =>
    Effect.gen(function* () {
      const { page, errors, findings } = yield* audited(path, variation);

      expect(learnedOnMount(path, yield* Effect.promise(() => hydration(page)))).toEqual(untouched);
      expect(yield* Effect.promise(() => duplicateIds(page))).toEqual([]);
      expect(errors).toEqual([]);
      // The server's document has the theme on <html>, so the first paint is the styled page.
      expect(yield* Effect.promise(() => computed(page.locator("html"), "color-scheme"))).toBe(
        "light dark",
      );
      expect(yield* findings({ root: "body" })).toEqual([]);
    }),
  );

  // What opened is counted again after the audit, which fails the test if it closed before.
  it.effect.each(opened.filter((overlay) => overlay.isOfferedIn?.(variation) ?? true))(
    "passes the checks on $path with $name open",
    (overlay, { expect }) =>
      Effect.gen(function* () {
        const { page, errors, findings } = yield* audited(overlay.path, variation);
        const shown = yield* Effect.promise(() => overlay.open(page));
        const count = yield* Effect.promise(() => shown.count());

        expect(yield* findings({ root: overlay.root, state: overlay.name })).toEqual([]);
        expect(yield* Effect.promise(() => shown.count())).toBe(count);
        expect(count).toBeGreaterThan(0);
        expect(errors).toEqual([]);
      }),
  );
});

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
      const { page, errors, findings } = yield* audited("/no-such-component", light, {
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
