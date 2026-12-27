// The gallery's pages against the production build, in one of the audit's variations: each
// hydrates the server's HTML as the server sent it, logs no error and passes the audit and
// axe-core, closed and with each thing it opens open.
//
// Vitest runs a file's tests one after another and its files side by side, and the seven
// variations in one file were nearly all of the suite's time. So each has two files of its own:
// pages-<name>.test.ts calls `pagesIn` for the closed pages and popups-<name>.test.ts `popupsIn`
// for what they open. pages.test.ts holds those files to `Audit.variations`, and ../parts.ts says
// which of CI's two runners has each. The report is the same either way: `Audit.report`, which
// joins the files' snapshots and then the runners' reports, orders them by key, which names the
// page and the variation and no file.
import type { Locator, Page } from "playwright";

import { it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";
import { describe, expect } from "vitest";

import {
  auditName,
  computed,
  duplicateIds,
  hydration,
  openPopup,
  paths,
  settled,
  useGallery,
} from "./gallery.ts";

const untouched = { discarded: [], created: [], patched: [] };

// The picker is beside the page from 72rem, and in the Theme dialog below.
const isPhone = (variation: Audit.Variation) => variation.context.viewport.width < 1152;

// The list a Select shows, once it is past its first frame and done fading in.
export const listOf = async (page: Page, canvas: string, name: string) => {
  const list = page.getByRole("listbox");

  await page.locator(canvas).getByRole("combobox", { name }).click();
  await list.and(page.locator(":not([data-starting-style])")).waitFor();
  await settled(list);

  return list;
};

// The popup of the open dialog: the viewport's child. A Select drawn inside a dialog has a popup
// of its own there, which `dialogPopup` would find too.
export const popupOf = (page: Page) => page.locator('[data-dialog-portal] > div > [id$="-popup"]');

export const dialogOf = (page: Page, canvas: string, name: string) =>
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

/** A path that names no page: pages.test.ts audits the answer, in the light variation. */
export const unknownPath = "/no-such-component";

const offeredIn = (variation: Audit.Variation) =>
  opened.filter(({ isOfferedIn }) => isOfferedIn?.(variation) ?? true);

/**
 * The audits that a kept report of the whole suite holds: the name and the variation of each.
 * ../join.ts looks for them in the reports of the suite's parts.
 */
export const audits: ReadonlyArray<Readonly<{ name: string; variation: Audit.VariationName }>> = [
  { name: auditName(unknownPath), variation: "light" },
  ...Audit.variations.flatMap((variation) =>
    [
      ...paths.map((path) => auditName(path)),
      ...offeredIn(variation).map(({ path, name }) => auditName(path, name)),
    ].map((name) => ({ name, variation: variation.name })),
  ),
];

/** The tests of every page in the variation with this name, for the file that calls it. */
export const pagesIn = (name: Audit.VariationName) => {
  const variation = Audit.variation(name);
  const { audited } = useGallery();

  describe(`in the ${name} variation`, () => {
    it.effect.each(paths)("hydrates %s cleanly and passes the checks", (path, { expect }) =>
      Effect.gen(function* () {
        const { page, errors, findings } = yield* audited(path, variation);

        expect(learnedOnMount(path, yield* Effect.promise(() => hydration(page)))).toEqual(
          untouched,
        );
        expect(yield* Effect.promise(() => duplicateIds(page))).toEqual([]);
        expect(errors).toEqual([]);
        // The server's document has the theme on <html>, so the first paint is the styled page.
        expect(yield* Effect.promise(() => computed(page.locator("html"), "color-scheme"))).toBe(
          "light dark",
        );
        expect(yield* findings({ root: "body" })).toEqual([]);
      }),
    );
  });
};

/** The tests of what the pages open, in the variation with this name. */
export const popupsIn = (name: Audit.VariationName) => {
  const variation = Audit.variation(name);
  const { audited } = useGallery();

  describe(`in the ${name} variation`, () => {
    // What opened is counted again after the audit, which fails the test if it closed before.
    it.effect.each(offeredIn(variation))(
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
};
