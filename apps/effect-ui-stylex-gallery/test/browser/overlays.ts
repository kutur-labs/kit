// What each page opens, declared once: pages.test.ts audits every page closed and then with each
// of these open, in every variation the core ships, and checks that what opened stayed open
// through the audit.
import type { Variation } from "@kutur-kit/effect-ui-stylex/testing";
import type { Locator, Page } from "playwright";

import { dialogPopup, openPopup, settled } from "./gallery.ts";

/**
 * Something a page opens: how a user opens it, resolving with what it opened, and the part the
 * audit then covers.
 */
export type Overlay = Readonly<{
  name: string;
  open: (page: Page) => Promise<Locator>;
  root: string;
  /** Whether the page offers it in a variation; in every variation unless given. */
  isOfferedIn?: (variation: Variation) => boolean;
}>;

// The header's Components dialog replaces the sidebar below media.stylex.ts's wide, 64rem.
const isPhone = (variation: Variation) => variation.viewport.width < 1024;

/** By page path; a page left out opens nothing. */
export const overlays = {
  "/": [
    {
      name: "the Components dialog",
      open: (page) =>
        openPopup(page.getByRole("button", { name: "Components" }), dialogPopup(page)),
      root: "dialog",
      isOfferedIn: isPhone,
    },
  ],
  "/alert-dialog": [
    {
      name: "the alert dialog",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Discard draft" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
  ],
  "/date-picker": [
    {
      name: "the calendar",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Choose the due date" }),
          page.locator("#demo").getByRole("dialog", { name: "Due date" }),
        ),
      // The positioner, the popover around the popup.
      root: "#demo [popover]",
    },
  ],
  "/dialog": [
    {
      name: "the dialog",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Delete draft" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
  ],
  "/menubar": [
    {
      name: "the File menu",
      open: (page) =>
        openPopup(
          page.locator("#demo [data-menubar-trigger]").filter({ hasText: "File" }),
          page.locator("#demo [data-menu-popup][data-open]"),
        ),
      // The closed menus of the bar stay in the page, so the root names the open one.
      root: "#demo [data-menu-popup][data-open]",
    },
    {
      name: "the Edit menu beside the vertical bar",
      open: (page) =>
        openPopup(
          page.locator("#vertical [data-menubar-trigger]").filter({ hasText: "Edit" }),
          page.locator("#vertical [data-menu-popup][data-open]"),
        ),
      root: "#vertical [data-menu-popup][data-open]",
    },
  ],
  "/popover": [
    {
      name: "the popover",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Details" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
    {
      name: "the inverted popover",
      open: (page) =>
        openPopup(
          page.locator("#inverted").getByRole("button", { name: "Details" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
  ],
  "/preview-card": [
    {
      name: "the card",
      // A press would follow the link, so the pointer rests on it until the card is in place.
      open: async (page) => {
        const popup = page.locator('[id$="PreviewCard_2j_dialog_2l_-popup"]');

        await page.locator("#demo").getByRole("link", { name: "dialog" }).hover();
        await popup.and(page.locator(":not([data-starting-style])")).waitFor();
        await settled(popup);

        return popup;
      },
      root: '[id$="PreviewCard_2j_dialog_2l_-popup"]',
    },
  ],
  "/select": [
    {
      name: "the select over its trigger",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("combobox", { name: "Language" }),
          page.locator("#demo").getByRole("listbox"),
        ),
      root: "#demo [popover]",
    },
    {
      name: "the select under its trigger",
      open: (page) =>
        openPopup(
          page.locator("#size").getByRole("combobox", { name: "Edition" }),
          page.locator("#size").getByRole("listbox"),
        ),
      root: "#size [popover]",
    },
  ],
  "/menu": [
    {
      name: "the menu",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Actions" }),
          page.locator("#demo [data-menu-popup]:not([data-nested])"),
        ),
      root: "#demo [popover]",
    },
    {
      name: "the menu with its submenu",
      open: async (page) => {
        const menu = await openPopup(
          page.locator("#demo").getByRole("button", { name: "Actions" }),
          page.locator("#demo [data-menu-popup]:not([data-nested])"),
        );

        return openPopup(
          menu.getByRole("menuitem", { name: "Share" }),
          page.locator("#demo [data-menu-popup][data-nested]"),
        );
      },
      // The submenu alone: on a narrow screen it lies over the menu that opened it, whose items
      // the entry above covers.
      root: "#demo [popover] [popover]",
    },
    {
      name: "the menu with a filter",
      open: (page) =>
        openPopup(
          page.locator("#filter").getByRole("button", { name: "Commands" }),
          page.locator("#filter [data-menu-popup]"),
        ),
      root: "#filter [popover]",
    },
    {
      name: "the context menu",
      open: async (page) => {
        const popup = page.locator("#context [data-menu-popup]");

        await page.locator("#context [data-menu-context]").click({ button: "right" });
        await popup.and(page.locator("[data-open]:not([data-starting-style])")).waitFor();
        await settled(popup);

        return popup;
      },
      root: "#context [popover]",
    },
  ],
  "/combobox": [
    {
      name: "the combobox's list",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("combobox", { name: "City" }),
          page.locator("#demo [role=listbox]").locator(".."),
        ),
      root: "#demo [popover]",
    },
    {
      name: "the list of a combobox with chips",
      open: (page) =>
        openPopup(
          page.locator("#several").getByRole("combobox", { name: "Fairs" }),
          page.locator("#several [role=listbox]").locator(".."),
        ),
      root: "#several [popover]",
    },
  ],
  "/autocomplete": [
    {
      name: "the autocomplete's suggestions",
      open: (page) =>
        openPopup(
          page.locator("#trigger").getByRole("button", { name: "Show tags" }),
          page.locator("#trigger [role=listbox]").locator(".."),
        ),
      root: "#trigger [popover]",
    },
  ],
  "/drawer": [
    {
      name: "the drawer at the bottom",
      open: (page) =>
        openPopup(
          page.locator("#demo").getByRole("button", { name: "Filters" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
    {
      name: "the drawer at the side",
      open: (page) =>
        openPopup(
          page.locator("#side").getByRole("button", { name: "Outline" }),
          dialogPopup(page),
        ),
      root: "dialog",
    },
  ],
  "/toast": [
    {
      // The toast of a failed save stays until closed, so it outlasts the audit.
      name: "a toast",
      open: async (page) => {
        const toast = page.getByRole("dialog", { name: "The draft could not be saved" });

        await page.locator("#demo").getByRole("button", { name: "Fail to save" }).click();
        // @effect/ui-kit measures a toast and then lets it in, which cancels the transition its
        // first frame started: `settled` would fail with that one.
        await toast.and(page.locator(":not([data-starting-style])")).waitFor();
        await toast.evaluate(async (element) => {
          await Promise.allSettled(element.getAnimations().map(({ finished }) => finished));
        });

        return toast;
      },
      root: "main [popover]",
    },
  ],
  "/tooltip": [
    {
      name: "the tooltip",
      // The pointer rests on the button until the tooltip is in place. Its popover stays in the
      // page while closed, as the other buttons' do, so the root names the one that shows.
      open: async (page) => {
        const shown = page.locator("#demo [popover]:popover-open");

        await page.locator("#demo").getByRole("button", { name: "Bold" }).hover();
        await shown.waitFor();
        await settled(shown.locator('[role="tooltip"]'));

        return shown;
      },
      root: "#demo [popover]:popover-open",
    },
  ],
} satisfies Readonly<Record<string, ReadonlyArray<Overlay>>>;
