// Runs in Chromium, once per variation: the core's audit of the themed components as a page draws
// them, in light and dark, under reduced motion and forced colors, at 320px and under a finger.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { audit, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import { Effect, type Scope } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { hairline } from "../../src/testing.ts";
import { Account } from "../app/account.ts";
import { Actions, Commands, FileRow } from "../app/actions.ts";
import { Article } from "../app/article.ts";
import { Booking } from "../app/booking.ts";
import { Draft } from "../app/discard.ts";
import { Editor } from "../app/editor.ts";
import { Faq } from "../app/faq.ts";
import { Filters } from "../app/filters.ts";
import { Formatting } from "../app/formatting.ts";
import { Language } from "../app/language.ts";
import { Log } from "../app/log.ts";
import { Notifications } from "../app/notifications.ts";
import { Pantry } from "../app/pantry.ts";
import { Preferences } from "../app/preferences.ts";
import { Project } from "../app/project.ts";
import { Settings } from "../app/settings.ts";
import { Share } from "../app/share.ts";
import { SiteNav } from "../app/site-nav.ts";
import { Stay } from "../app/stay.ts";
import { Tags } from "../app/tags.ts";
import { Trip } from "../app/trip.ts";
import { Usage } from "../app/usage.ts";
import { Workspace } from "../app/workspace.ts";
import { container, media, unringed } from "./page.ts";

recordMotion();

// Each test, then the theme's focus ring on every tab stop of the page it left: the audit asks
// for a visible focus, which the browser's own ring gives a part the theme forgot.
const audited = <E>(name: string, test: () => Effect.Effect<void, E, Scope.Scope>) =>
  it.live(name, () =>
    Effect.gen(function* () {
      yield* test();
      expect(yield* unringed).toEqual([]);
    }),
  );

// As the README's Setup has it at :root, so the colors follow each variation's scheme.
document.documentElement.style.colorScheme = "light dark";

for (const orientation of ["horizontal", "vertical"] as const) {
  audited(`${orientation} Tabs with a Switch and Buttons pass the audit`, () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Settings, { orientation, indicator: true }, root);

      // The look has loaded, so the audit measures it and not bare markup: the list draws its edge.
      const list = page.getByRole("tablist").element();
      const edge = orientation === "horizontal" ? "borderBottomWidth" : "borderRightWidth";

      expect(getComputedStyle(list)[edge]).toBe("1px");
      expect(yield* Effect.promise(() => audit())).toEqual([]);

      // The second tab's panel, and the switch turned on.
      yield* Effect.promise(() => page.getByRole("tab", { name: "Members" }).click());
      yield* Effect.promise(() =>
        expect.element(page.getByText("Nobody else is here yet.")).toBeVisible(),
      );
      expect(yield* Effect.promise(() => audit())).toEqual([]);

      yield* Effect.promise(() => page.getByRole("tab", { name: "General" }).click());
      yield* Effect.promise(() => page.getByRole("switch").first().click());
      yield* Effect.promise(() =>
        expect.element(page.getByRole("switch").first()).toHaveAttribute("data-checked"),
      );
      expect(yield* Effect.promise(() => audit())).toEqual([]);
    }),
  );
}

audited("a Dialog passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Project, {}, yield* container());

    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    expect(getComputedStyle(trigger).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("heading", { name: "Delete the project?" })).toBeVisible(),
    );

    // `root` keeps the audit to the dialog, which covers the page behind it.
    expect(yield* Effect.promise(() => audit({ root: "dialog" }))).toEqual([]);
  }),
);

for (const aligned of [false, true]) {
  audited(
    `a Select passes the audit, closed and open ${aligned ? "over" : "under"} its trigger`,
    () =>
      Effect.gen(function* () {
        // A list that fits its popup. The audit scrolls each item to the middle and measures within
        // one task, and @effect/ui-kit takes a scroll arrow away a frame after the list reaches its
        // end, so the audit would find the last item of a scrolling list under an arrow.
        yield* BrowserHost.mountEffect(
          Language,
          { aligned, disabled: false, short: true, initialLanguage: "hi" },
          yield* container(),
        );

        const trigger = page.getByRole("combobox", { name: "Language" });

        expect(getComputedStyle(trigger.element()).borderTopWidth).toBe("1px");
        expect(yield* Effect.promise(() => audit())).toEqual([]);

        // Opened from the keyboard, the selected item has focus and shows its ring.
        trigger.element().focus();
        yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
        yield* Effect.promise(() =>
          expect.element(page.getByRole("option", { name: "Hindi" })).toHaveFocus(),
        );

        // Over its trigger, the popup covers it, and focus is in the popup: `root` keeps the audit
        // to the popup.
        expect(yield* Effect.promise(() => audit(aligned ? { root: "[popover]" } : {}))).toEqual(
          [],
        );
      }),
  );
}

const accounts = [
  { name: "at rest", props: { locked: false, readOnly: false, validated: false } },
  { name: "invalid and read-only", props: { locked: false, readOnly: true, validated: true } },
  { name: "locked", props: { locked: true, readOnly: false, validated: false } },
];

for (const { name, props } of accounts) {
  audited(`a form of fields, a number, a code and a file drop passes the audit ${name}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Account, props, yield* container());

      // The look has loaded: the zone draws its dashed edge.
      expect(getComputedStyle(page.getByTestId("zone").element()).borderTopStyle).toBe("dashed");
      // The fields rest at a hairline on their own fill, which the theme's `hairline` names.
      expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
    }),
  );
}

const preferences = [
  { name: "at rest", props: { disabled: false, readOnly: false, validated: false } },
  { name: "invalid", props: { disabled: false, readOnly: false, validated: true } },
  { name: "read-only", props: { disabled: false, readOnly: true, validated: false } },
  { name: "disabled", props: { disabled: true, readOnly: false, validated: false } },
];

for (const { name, props } of preferences) {
  audited(`checkboxes and radios in fields pass the audit ${name}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Preferences,
        { ...props, keepMounted: false },
        yield* container(),
      );

      // The look has loaded: a radio is a ring.
      expect(getComputedStyle(page.getByRole("radio").first().element()).borderTopWidth).toBe(
        "1px",
      );
      expect(yield* Effect.promise(() => audit())).toEqual([]);
    }),
  );
}

audited("a ticked checkbox and a picked radio pass the audit", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Preferences,
      { disabled: false, readOnly: false, validated: false, keepMounted: false },
      yield* container(),
    );

    yield* Effect.promise(() => page.getByRole("checkbox", { name: "Everything" }).click());
    yield* Effect.promise(() => page.getByRole("radio", { name: "Team" }).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("radio", { name: "Team" })).toHaveAttribute("data-checked"),
    );
    yield* Effect.promise(() =>
      expect
        .element(page.getByRole("checkbox", { name: "Offers" }))
        .toHaveAttribute("data-checked"),
    );
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

for (const orientation of ["horizontal", "vertical"] as const) {
  audited(`a ${orientation} Toolbar of toggles, buttons and an input passes the audit`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Editor, { orientation, disabled: false }, yield* container());

      // The look has loaded: a toggle is a button with an edge.
      const bold = page.getByRole("button", { name: "Bold" });

      expect(getComputedStyle(bold.element()).borderTopWidth).toBe("1px");
      expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);

      // A pressed toggle and a pressed item of each group.
      yield* Effect.promise(() => bold.click());
      yield* Effect.promise(() => page.getByRole("button", { name: "Centre" }).click());
      yield* Effect.promise(() => page.getByRole("button", { name: "Preview" }).click());
      yield* Effect.promise(() =>
        expect
          .element(page.getByRole("button", { name: "Preview" }))
          .toHaveAttribute("data-pressed"),
      );
      expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
    }),
  );
}

audited("a disabled Toolbar passes the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { orientation: "horizontal", disabled: true }, root);

    expect(getComputedStyle(root.querySelector("[role=toolbar] button") ?? root).opacity).toBe(
      "0.5",
    );
    expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
  }),
);

for (const { orientation, uploaded } of [
  { orientation: "horizontal", uploaded: 30 },
  { orientation: "vertical", uploaded: null },
] as const) {
  audited(`a Meter, a Progress, ${orientation} Sliders and Avatars pass the audit`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Usage, { orientation, uploaded }, yield* container());

      // The look has loaded: the meter's track has a height, and the picture shows.
      const track = page.getByRole("meter").element().querySelector(":scope > div");

      expect(track?.getBoundingClientRect().height).toBeGreaterThan(0);
      yield* Effect.promise(() =>
        expect.element(page.getByRole("img", { name: "Ada Lovelace" })).toBeVisible(),
      );
      expect(yield* Effect.promise(() => audit())).toEqual([]);
    }),
  );
}

for (const orientation of ["vertical", "horizontal"] as const) {
  audited(`a Collapsible and a ${orientation} Accordion pass the audit, closed and open`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Faq,
        { orientation, hiddenUntilFound: false },
        yield* container(),
      );

      // The look has loaded: an item ends in a hairline.
      const item = page.getByRole("heading", { name: "Can I return an item?" }).element();

      expect(getComputedStyle(item.parentElement ?? item).borderBottomWidth).toBe("1px");
      expect(yield* Effect.promise(() => audit())).toEqual([]);

      yield* Effect.promise(() => page.getByRole("button", { name: "Shipping details" }).click());
      yield* Effect.promise(() =>
        page.getByRole("button", { name: "Can I return an item?" }).click(),
      );
      yield* Effect.promise(() =>
        expect.element(page.getByText("Within thirty days.")).toBeVisible(),
      );
      expect(yield* Effect.promise(() => audit())).toEqual([]);
    }),
  );
}

audited("panels hidden until found pass the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { orientation: "vertical", hiddenUntilFound: true }, root);

    expect(root.querySelectorAll("[hidden=until-found]").length).toBeGreaterThan(0);
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a ScrollArea and a VirtualList pass the audit, at rest and scrolled", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Log, {}, root);

    // The look has loaded, and @effect/ui-kit has measured the area: both scrollbars are drawn.
    const notes = root.querySelector("[aria-label='Release notes']") ?? root;

    yield* Effect.promise(() =>
      expect
        .poll(() => notes.parentElement?.querySelectorAll(":scope > [data-orientation]").length)
        .toBe(2),
    );
    expect(
      getComputedStyle(root.querySelector("[aria-label=Requests]") ?? root).borderTopWidth,
    ).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    // As a key press scrolls the area, which shows its scrollbar while it does.
    notes.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    notes.scrollTo({ top: 40 });
    root.querySelector("[aria-label=Requests]")?.scrollTo({ top: 4000 });
    yield* Effect.promise(() => expect.element(page.getByText("Request 130")).toBeVisible());
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

for (const multiple of [false, true]) {
  audited(
    `a Combobox ${multiple ? "with chips" : "with one value"} passes the audit, closed, open and without a match`,
    () =>
      Effect.gen(function* () {
        yield* BrowserHost.mountEffect(
          Pantry,
          { multiple, disabled: false, readOnly: false, initialFood: ["banana"] },
          yield* container(),
        );

        const input = page.getByRole("combobox", { name: "Food" });

        expect(getComputedStyle(input.element()).borderTopWidth).toBe("1px");
        expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);

        // Open, with an item highlighted under the pointer.
        yield* Effect.promise(() => input.click());
        yield* Effect.promise(() => page.getByRole("option", { name: "Grape" }).hover());
        yield* Effect.promise(() =>
          expect
            .element(page.getByRole("option", { name: "Grape" }))
            .toHaveAttribute("data-highlighted"),
        );
        expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);

        yield* Effect.promise(() => input.fill("zzz"));
        yield* Effect.promise(() =>
          expect.element(page.getByText("Nothing matches.")).toBeVisible(),
        );
        expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
      }),
  );
}

audited("an Autocomplete passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Tags, { trigger: true }, yield* container());

    const input = page.getByRole("combobox", { name: "Tag" });

    expect(getComputedStyle(input.element()).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);

    // Open on the tags that match, with one highlighted under the pointer.
    yield* Effect.promise(() => input.fill("s"));
    yield* Effect.promise(() => page.getByRole("option", { name: "stream" }).hover());
    yield* Effect.promise(() =>
      expect
        .element(page.getByRole("option", { name: "stream" }))
        .toHaveAttribute("data-highlighted"),
    );
    expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
  }),
);

audited("an AlertDialog passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Draft, {}, yield* container());

    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Discard draft" }).element();

    expect(getComputedStyle(trigger).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("heading", { name: "Discard the draft?" })).toBeVisible(),
    );

    // `root` keeps the audit to the dialog, which covers the page behind it.
    expect(yield* Effect.promise(() => audit({ root: "dialog" }))).toEqual([]);
  }),
);

for (const swipeDirection of ["down", "left"] as const) {
  audited(`a Drawer that swipes ${swipeDirection} passes the audit, closed and open`, () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Filters, { swipeDirection, resizable: false }, root);

      // Found before the drawer opens, which hides the page behind it from role queries.
      const trigger = page.getByRole("button", { name: "Filters" }).element();

      expect(getComputedStyle(trigger).borderTopWidth).toBe("1px");
      expect(yield* Effect.promise(() => audit())).toEqual([]);

      yield* Effect.promise(() => page.elementLocator(trigger).click());
      yield* Effect.promise(() =>
        expect.element(page.getByRole("heading", { name: "Filters" })).toBeVisible(),
      );

      expect(yield* Effect.promise(() => audit({ root: "dialog" }))).toEqual([]);
    }),
  );
}

audited("a Popover passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: false }, yield* container());

    const trigger = page.getByRole("button", { name: "Share" });

    expect(getComputedStyle(trigger.element()).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("heading", { name: "Share this page" })).toBeVisible(),
    );
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a PreviewCard passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Article, {}, yield* container());

    const link = page.getByRole("link", { name: "typography" });

    expect(getComputedStyle(link.element()).textDecorationLine).toBe("underline");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => link.hover());
    yield* Effect.promise(() =>
      expect.element(page.getByText("The art of arranging type.")).toBeVisible(),
    );
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a Tooltip passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Formatting, { side: "bottom" }, yield* container());

    const trigger = page.getByRole("button", { name: "Bold" });

    expect(getComputedStyle(trigger.element()).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => trigger.hover());

    const tip = page.getByText("Make the selection bold");

    yield* Effect.promise(() => expect.element(tip).toBeVisible());
    // The look has reached the popup too: it is a panel with padding of its own.
    expect(getComputedStyle(tip.element()).paddingInlineStart).toBe("8px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a stack of toasts passes the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* Effect.promise(() => page.getByRole("button", { name: "Save" }).click());
    yield* Effect.promise(() => page.getByRole("button", { name: "Publish" }).click());
    yield* Effect.promise(() =>
      expect.poll(() => root.querySelectorAll("[data-toast-root]").length).toBe(2),
    );

    // The look has loaded: a toast sits in the corner, and is no block in the page's flow.
    expect(getComputedStyle(root.querySelector("[data-toast-root]") ?? root).position).toBe(
      "absolute",
    );
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a Calendar passes the audit, with a day picked", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Booking, { disabled: false }, yield* container());

    const picked = page.getByRole("button", { name: "Thursday, 12 November 2026" });

    // The look has loaded: a day has no edge of its own.
    expect(getComputedStyle(picked.element()).borderTopStyle).toBe("none");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => picked.click());
    yield* Effect.promise(() => expect.element(picked).toHaveAttribute("data-selected"));
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

audited("a RangeCalendar passes the audit, with a range and while another is picked", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Stay, {}, yield* container());

    const anchor = page.getByRole("button", { name: "Tuesday, 24 November 2026" });

    expect(getComputedStyle(anchor.element()).borderTopStyle).toBe("none");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => anchor.click());
    yield* Effect.promise(() => expect.element(anchor).toHaveAttribute("data-range-start"));
    expect(yield* Effect.promise(() => audit())).toEqual([]);
  }),
);

for (const { name, props } of [
  { name: "at rest", props: { locked: false, disabled: false } },
  { name: "read-only", props: { locked: true, disabled: false } },
  { name: "disabled", props: { locked: false, disabled: true } },
]) {
  audited(`a DateField and a DatePicker pass the audit ${name}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Trip, props, yield* container());

      const field = page.getByRole("textbox", { name: "Return" }).element();

      // The look has loaded: the input is a field with an edge.
      expect(getComputedStyle(field).borderTopWidth).toBe("1px");
      expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
    }),
  );
}

audited("a DatePicker passes the audit with its calendar open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: false }, yield* container());
    yield* Effect.promise(() =>
      page.getByRole("button", { name: "Choose the departure date" }).click(),
    );
    yield* Effect.promise(() => expect.element(page.getByRole("grid")).toBeVisible());
    // The popup covers the field under the picker's: `root` keeps the audit to the popup.
    expect(yield* Effect.promise(() => audit({ root: "[popover]" }))).toEqual([]);
  }),
);

audited("a Menu passes the audit, closed and open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Actions,
      { disabled: false, detachedOpen: false },
      yield* container(),
    );

    const trigger = page.getByRole("button", { name: "Edit" });

    expect(getComputedStyle(trigger.element()).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit())).toEqual([]);

    // Opened from the keyboard, the first item has focus and shows its ring.
    trigger.element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() =>
      expect.poll(() => document.activeElement?.getAttribute("role")).toBe("menuitem"),
    );

    // A modal menu covers the page around it: `root` keeps the audit to the menu.
    expect(yield* Effect.promise(() => audit({ root: "[popover]" }))).toEqual([]);
  }),
);

audited("a Menu with a filter passes the audit, open", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(
      Commands,
      { disabled: false, initialOpen: true, initialQuery: "s" },
      root,
    );
    yield* Effect.promise(() =>
      expect.poll(() => root.querySelector("input")?.checkVisibility()).toBe(true),
    );

    expect(getComputedStyle(root.querySelector("input") ?? root).borderTopWidth).toBe("1px");
    expect(yield* Effect.promise(() => audit({ root: "[popover]", hairline }))).toEqual([]);
  }),
);

audited("a ContextMenu passes the audit, closed and open", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(FileRow, {}, root);

    const area = page.getByText("report.pdf");

    expect(yield* Effect.promise(() => audit())).toEqual([]);

    yield* Effect.promise(() => area.click({ button: "right" }));
    yield* Effect.promise(() =>
      expect.poll(() => root.querySelector("[role=menuitem]")?.checkVisibility()).toBe(true),
    );
    expect(
      getComputedStyle(root.querySelector("[role=menu]") ?? root).borderTopLeftRadius,
    ).not.toBe("0px");
    expect(yield* Effect.promise(() => audit({ root: "[popover]" }))).toEqual([]);
  }),
);

for (const orientation of ["horizontal", "vertical"] as const) {
  audited(`a ${orientation} Menubar passes the audit, closed and with a menu open`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Workspace, { orientation }, yield* container());

      const file = page.getByRole("menuitem", { name: "File" });

      // The look has loaded: an item of the bar has no shadow, where a bare button has none
      // either but is no flex item of a bar.
      expect(getComputedStyle(page.getByRole("menubar").element()).display).toBe("flex");
      expect(yield* Effect.promise(() => audit())).toEqual([]);

      yield* Effect.promise(() => file.click());
      yield* Effect.promise(() => expect.element(file).toHaveAttribute("aria-expanded", "true"));
      // A modal menu covers the page around the bar: `root` keeps the audit to the bar.
      expect(yield* Effect.promise(() => audit({ root: "[role=menubar]" }))).toEqual([]);
    }),
  );

  audited(`a ${orientation} NavigationMenu passes the audit`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(SiteNav, { orientation, path: "#docs" }, yield* container());

      expect(getComputedStyle(page.getByRole("list").element()).listStyleType).toBe("none");
      expect(yield* Effect.promise(() => audit())).toEqual([]);
    }),
  );
}

// What `hairline` names, on inputs an app draws itself at the theme's resting edge and fill. A
// text field may rest there. A control the app draws in place of the browser's own has no text
// to mark it and no hover a finger gives it, so it still needs its 3:1 edge.
const drawn = (type: string) =>
  Effect.gen(function* () {
    const root = yield* container();

    root.innerHTML = `<div style="padding: 16px; background: #ffffff; color-scheme: light"><input type="${type}" aria-label="Drawn by the app" style="appearance: none; box-sizing: border-box; inline-size: 44px; block-size: 44px; margin: 0; border: 1px solid #e5e5e5; background: #f2f2f2"></div>`;

    return (yield* Effect.promise(() => audit({ hairline }))).map(({ rule }) => rule);
  });

// Forced colors draw every edge in a color of the system's, which passes whatever `hairline` says.
it.live.runIf(!media.forcedColors)(
  "hairline lets a text field rest at a faint edge on a fill",
  () =>
    Effect.gen(function* () {
      expect(yield* drawn("text")).toEqual([]);
    }),
);

for (const type of ["checkbox", "radio", "range", "color", "file"]) {
  it.live.runIf(!media.forcedColors)(
    `hairline leaves out a ${type} input that the app draws itself`,
    () =>
      Effect.gen(function* () {
        expect(yield* drawn(type)).toEqual(["edge"]);
      }),
  );
}
